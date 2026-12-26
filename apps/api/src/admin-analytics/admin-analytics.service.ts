import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CoachingStatus, DocumentStatus, EvaluationStatus, NotificationType, OrganizationStatus, PracticeSessionStatus, RoleName, UserStatus } from '@prisma/client';
import { createHash } from 'node:crypto';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminAnalyticsService {
  private readonly storage: S3Client;
  private readonly bucket: string;

  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService, private readonly audit: AuditService, config: ConfigService) {
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    const endpoint = config.get<string>('S3_ENDPOINT', 'http://localhost:9000');
    this.storage = new S3Client({
      endpoint: config.get<string>('S3_PUBLIC_ENDPOINT', endpoint),
      region: config.get<string>('S3_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: { accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'), secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY') },
    });
  }

  async overview() {
    const [activeLearners, completedSessions, documentsProcessed, evaluationsSucceeded, average, mediaCaptures, mediaAnalyzed, coachingSessions, coachingReady, aiRuns, aiFailures, aiTelemetry] = await Promise.all([
      this.prisma.user.count({ where: { status: UserStatus.ACTIVE, roles: { some: { role: RoleName.LEARNER } } } }),
      this.prisma.practiceSession.count({ where: { status: PracticeSessionStatus.COMPLETED } }),
      this.prisma.document.count({ where: { extractionStatus: DocumentStatus.READY } }),
      this.prisma.practiceEvaluation.count({ where: { status: EvaluationStatus.SUCCEEDED } }),
      this.prisma.practiceEvaluation.aggregate({ where: { status: EvaluationStatus.SUCCEEDED }, _avg: { score: true } }),
      this.prisma.mediaCapture.count(),
      this.prisma.mediaCapture.count({ where: { status: 'ANALYZED' } }),
      this.prisma.practiceSession.count({ where: { coachingStatus: { not: CoachingStatus.PENDING } } }),
      this.prisma.practiceSession.count({ where: { coachingStatus: CoachingStatus.READY } }),
      this.prisma.aiRun.count(),
      this.prisma.aiRun.count({ where: { status: 'FAILED' } }),
      this.prisma.aiRun.aggregate({ _avg: { latencyMs: true }, _sum: { estimatedCostMicros: true } }),
    ]);
    return {
      activeLearners,
      completedSessions,
      documentsProcessed,
      evaluationsSucceeded,
      mediaCaptures,
      mediaAnalyzed,
      coachingSessions,
      coachingReady,
      averageScore: average._avg.score === null ? null : Math.round(average._avg.score * 10) / 10,
      aiRuns,
      aiFailures,
      aiAverageLatencyMs: aiTelemetry._avg.latencyMs === null ? null : Math.round(aiTelemetry._avg.latencyMs),
      aiCostMicros: aiTelemetry._sum.estimatedCostMicros ?? 0,
    };
  }

  async activity(days = 30) {
    const normalizedDays = Math.min(Math.max(days, 1), 90);
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - normalizedDays + 1);
    const sessions = await this.prisma.practiceSession.findMany({
      where: { updatedAt: { gte: start } },
      select: { status: true, updatedAt: true, evaluation: { select: { status: true, score: true } } },
    });
    const points = new Map<string, { completedSessions: number; evaluationsSucceeded: number; scores: number[] }>();
    for (let offset = 0; offset < normalizedDays; offset += 1) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + offset);
      points.set(date.toISOString().slice(0, 10), { completedSessions: 0, evaluationsSucceeded: 0, scores: [] });
    }
    for (const session of sessions) {
      const point = points.get(session.updatedAt.toISOString().slice(0, 10));
      if (!point) continue;
      if (session.status === PracticeSessionStatus.COMPLETED) point.completedSessions += 1;
      if (session.evaluation?.status === EvaluationStatus.SUCCEEDED) {
        point.evaluationsSucceeded += 1;
        if (typeof session.evaluation.score === 'number') point.scores.push(session.evaluation.score);
      }
    }
    return [...points.entries()].map(([date, point]) => ({
      date,
      completedSessions: point.completedSessions,
      evaluationsSucceeded: point.evaluationsSucceeded,
      averageScore: point.scores.length ? Math.round((point.scores.reduce((sum, score) => sum + score, 0) / point.scores.length) * 10) / 10 : null,
    }));
  }

  async exportOverviewCsv(days = 30) {
    const rows = await this.activity(days);
    return ['date,completedSessions,evaluationsSucceeded,averageScore', ...rows.map((row) => [row.date, row.completedSessions, row.evaluationsSucceeded, row.averageScore ?? ''].join(','))].join('\n') + '\n';
  }

  async learners(search?: string, limit = 50) {
    const normalizedLimit = Math.min(Math.max(limit, 1), 100);
    const learners = await this.prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        roles: { some: { role: RoleName.LEARNER } },
        ...(search
          ? { OR: [{ displayName: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: normalizedLimit,
      include: {
        practiceSessions: {
          select: {
            status: true,
            coachingStatus: true,
            createdAt: true,
            updatedAt: true,
            evaluation: { select: { status: true, score: true } },
          },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        },
        mediaCaptures: {
          select: {
            status: true,
            analysis: true,
          },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        },
      },
    });

    return learners.map((learner) => {
      const completed = learner.practiceSessions.filter((session) => session.status === PracticeSessionStatus.COMPLETED);
      const coachingStatuses = learner.practiceSessions.map((session) => session.coachingStatus);
      const coachingStatus = coachingStatuses.includes(CoachingStatus.READY)
        ? CoachingStatus.READY
        : coachingStatuses.includes(CoachingStatus.INSUFFICIENT_DATA)
          ? CoachingStatus.INSUFFICIENT_DATA
          : CoachingStatus.PENDING;
      const evaluations = completed
        .map((session) => session.evaluation)
        .filter((evaluation): evaluation is { status: EvaluationStatus; score: number | null } => evaluation?.status === EvaluationStatus.SUCCEEDED && evaluation.score !== null);
      const scores = evaluations.map((evaluation) => evaluation.score as number);
      const analyzedMedia = learner.mediaCaptures.filter((capture) => capture.status === 'ANALYZED').length;
      const readyMedia = learner.mediaCaptures.filter((capture) => {
        if (!capture.analysis || typeof capture.analysis !== 'object' || Array.isArray(capture.analysis)) return false;
        return (capture.analysis as { status?: unknown }).status === 'READY';
      }).length;
      return {
        id: learner.id,
        displayName: learner.displayName,
        email: learner.email,
        createdAt: learner.createdAt,
        lastActiveAt: learner.practiceSessions[0]?.updatedAt ?? learner.updatedAt,
        sessions: learner.practiceSessions.length,
        completedSessions: completed.length,
        averageScore: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null,
        bestScore: scores.length ? Math.max(...scores) : null,
        confidence: scores.length >= 3 ? 0.9 : scores.length === 2 ? 0.78 : scores.length === 1 ? 0.62 : 0,
        mediaCaptures: learner.mediaCaptures.length,
        analyzedMedia,
        mediaReadiness: coachingStatus !== CoachingStatus.PENDING
          ? coachingStatus
          : readyMedia > 0 ? 'READY' : analyzedMedia > 0 ? 'INSUFFICIENT_DATA' : 'PENDING',
        coachingStatus,
      };
    });
  }

  async exportLearnersCsv(search?: string, limit = 100) {
    const items = await this.learners(search, Math.min(limit, 100));
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = ['displayName', 'email', 'createdAt', 'lastActiveAt', 'sessions', 'completedSessions', 'averageScore', 'bestScore', 'confidence', 'mediaCaptures', 'analyzedMedia', 'mediaReadiness', 'coachingStatus'];
    const rows = items.map((item) => [
      item.displayName, item.email, item.createdAt.toISOString(), item.lastActiveAt.toISOString(), item.sessions,
      item.completedSessions, item.averageScore, item.bestScore, item.confidence, item.mediaCaptures,
      item.analyzedMedia, item.mediaReadiness, item.coachingStatus,
    ].map(escape).join(','));
    return [header.join(','), ...rows].join('\n');
  }

  async exportResearchDataset(actorId: string, limit = 5000) {
    const consentedSettings = await this.prisma.userSettings.findMany({
      where: { researchDataConsent: true },
      select: { userId: true, researchConsentVersion: true, researchConsentedAt: true },
    });
    const settingsByUser = new Map(consentedSettings.map((settings) => [settings.userId, settings]));
    if (!consentedSettings.length) {
      await this.audit.record({ actorId, action: 'admin.ai_dataset.exported', result: 'SUCCESS', metadata: { datasetVersion: 'research.v1', sessions: 0, examples: 0 } });
      return `${JSON.stringify({ type: 'manifest', datasetVersion: 'research.v1', generatedAt: new Date().toISOString(), sessions: 0, examples: 0 })}\n`;
    }
    const sessions = await this.prisma.practiceSession.findMany({
      where: { ownerId: { in: consentedSettings.map((settings) => settings.userId) }, status: PracticeSessionStatus.COMPLETED },
      orderBy: { completedAt: 'asc' },
      take: Math.min(Math.max(limit, 1), 5000),
      include: {
        answers: { orderBy: { question: { order: 'asc' } }, include: { question: { select: { prompt: true, category: true, difficulty: true, order: true } } } },
        evaluation: { select: { score: true, feedback: true, status: true } },
        questionSet: { select: { mode: true } },
        mediaCaptures: { where: { status: 'ANALYZED' }, select: { modality: true, analysis: true, consentVersion: true, consentedAt: true } },
      },
    });
    const rows: string[] = [];
    for (const session of sessions) {
      const consent = settingsByUser.get(session.ownerId);
      const learnerRef = createHash('sha256').update(session.ownerId).digest('hex').slice(0, 16);
      for (const answer of session.answers) {
        rows.push(JSON.stringify({
          type: 'answer',
          exampleId: `${session.id}:${answer.questionId}`,
          learnerRef,
          mode: session.questionSet.mode,
          prompt: answer.question.prompt,
          category: answer.question.category,
          difficulty: answer.question.difficulty,
          response: answer.response,
          score: session.evaluation?.status === EvaluationStatus.SUCCEEDED ? session.evaluation.score : null,
          evaluation: session.evaluation?.feedback ?? null,
          consentVersion: consent?.researchConsentVersion ?? 'research-consent.v1',
          consentedAt: consent?.researchConsentedAt?.toISOString() ?? null,
        }));
      }
      for (const capture of session.mediaCaptures) {
        rows.push(JSON.stringify({
          type: 'media_features',
          exampleId: `${session.id}:${capture.modality}`,
          learnerRef,
          mode: session.questionSet.mode,
          modality: capture.modality,
          analysis: capture.analysis,
          mediaConsentVersion: capture.consentVersion,
          mediaConsentedAt: capture.consentedAt.toISOString(),
          researchConsentVersion: consent?.researchConsentVersion ?? 'research-consent.v1',
        }));
      }
    }
    const manifest = JSON.stringify({ type: 'manifest', datasetVersion: 'research.v1', generatedAt: new Date().toISOString(), sessions: sessions.length, examples: rows.length, rawMediaIncluded: false, anonymization: 'sha256-user-ref-v1' });
    await this.audit.record({ actorId, action: 'admin.ai_dataset.exported', result: 'SUCCESS', metadata: { datasetVersion: 'research.v1', sessions: sessions.length, examples: rows.length, rawMediaIncluded: false } });
    return [manifest, ...rows].join('\n') + '\n';
  }

  async exportMediaLabelQueue(actorId: string, limit = 100) {
    const consentedSettings = await this.prisma.userSettings.findMany({
      where: { researchDataConsent: true },
      select: { userId: true },
    });
    const learnerIds = consentedSettings.map((settings) => settings.userId);
    const captures = learnerIds.length
      ? await this.prisma.mediaCapture.findMany({
        where: { ownerId: { in: learnerIds }, status: 'ANALYZED', retainRawMedia: true, session: { status: PracticeSessionStatus.COMPLETED } },
        orderBy: { createdAt: 'asc' },
        take: Math.min(Math.max(limit, 1), 500),
        select: { id: true, ownerId: true, modality: true, mime: true, size: true, objectKey: true, consentVersion: true, consentedAt: true },
      })
      : [];
    const rows = [JSON.stringify({
      type: 'manifest',
      datasetVersion: 'media-label-queue.v1',
      task: 'consented_interview_media_quality',
      rawMediaIncluded: true,
      signedUrlExpiresInSeconds: 900,
      labelSchemaVersion: 'media-labels.v1',
    })];
    for (const capture of captures) {
      const mediaUrl = await getSignedUrl(this.storage, new GetObjectCommand({ Bucket: this.bucket, Key: capture.objectKey, ResponseContentDisposition: 'inline' }), { expiresIn: 900 });
      rows.push(JSON.stringify({
        type: 'media_label_task',
        datasetVersion: 'media-label-queue.v1',
        exampleId: capture.id,
        learnerRef: createHash('sha256').update(capture.ownerId).digest('hex').slice(0, 16),
        modality: capture.modality,
        mime: capture.mime,
        size: capture.size,
        mediaUrl,
        mediaConsentVersion: capture.consentVersion,
        mediaConsentedAt: capture.consentedAt.toISOString(),
        features: {},
      }));
    }
    await this.audit.record({ actorId, action: 'admin.ai_media_label_queue.exported', result: 'SUCCESS', metadata: { datasetVersion: 'media-label-queue.v1', captures: captures.length, signedUrlExpiresInSeconds: 900 } });
    return rows.join('\n') + '\n';
  }

  async leaderboard(limit = 20) {
    const learners = await this.learners(undefined, 100);
    return learners
      .filter((learner) => learner.averageScore !== null)
      .sort((left, right) => (right.averageScore ?? 0) - (left.averageScore ?? 0))
      .slice(0, Math.min(Math.max(limit, 1), 100))
      .map((learner, index) => ({ rank: index + 1, ...learner }));
  }

  async publicLeaderboard(limit = 50, search?: string) {
    const learners = await this.learners(search, 100);
    return learners
      .filter((learner): learner is typeof learner & { averageScore: number } => learner.averageScore !== null)
      .sort((left, right) => (right.averageScore ?? 0) - (left.averageScore ?? 0))
      .slice(0, Math.min(Math.max(limit, 1), 100))
      .map((learner, index) => ({
        rank: index + 1,
        id: learner.id,
        displayName: learner.displayName,
        averageScore: learner.averageScore,
        completedSessions: learner.completedSessions,
      }));
  }

  async publicLearnerProfile(id: string) {
    const learner = await this.prisma.user.findFirst({
      where: { id, status: UserStatus.ACTIVE, roles: { some: { role: RoleName.LEARNER } } },
      select: {
        id: true,
        displayName: true,
        email: true,
        bio: true,
        settings: { select: { publicEmail: true, publicBio: true, publicCv: true } },
        documents: {
          where: { kind: 'CV', extractionStatus: DocumentStatus.READY },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, filename: true, extractedText: true, updatedAt: true },
        },
      },
    });
    if (!learner) throw new NotFoundException({ code: 'LEARNER_NOT_FOUND', message: 'Public learner profile not found' });
    const ranking = await this.publicLeaderboard(100);
    const entry = ranking.find((item) => item.id === id);
    return {
      id: learner.id,
      displayName: learner.displayName,
      email: ((learner.settings?.publicEmail) ?? true) ? learner.email : null,
      bio: ((learner.settings?.publicBio) ?? true) ? learner.bio : null,
      rank: entry?.rank ?? null,
      averageScore: entry?.averageScore ?? null,
      completedSessions: entry?.completedSessions ?? 0,
      cv: (learner.settings?.publicCv ?? true) && learner.documents[0]
        ? { ...learner.documents[0], extractedText: learner.documents[0].extractedText?.slice(0, 12000) ?? null }
        : null,
    };
  }

  organizations(status?: OrganizationStatus, limit = 50) {
    return this.prisma.organization.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
      select: { id: true, name: true, slug: true, description: true, status: true, createdAt: true, updatedAt: true, _count: { select: { members: true, opportunities: true } } },
    });
  }

  async updateOrganizationStatus(actorId: string, id: string, status: OrganizationStatus) {
    const existing = await this.prisma.organization.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException({ code: 'ORGANIZATION_NOT_FOUND', message: 'Organization not found' });
    const organization = await this.prisma.organization.update({ where: { id }, data: { status }, select: { id: true, name: true, slug: true, description: true, status: true, createdAt: true, updatedAt: true, members: { select: { userId: true } } } });
    await this.notifications.createMany(organization.members.map((member) => ({
      userId: member.userId,
      type: NotificationType.ORGANIZATION_STATUS,
      title: 'Organization verification updated',
      body: `${organization.name} is now ${status.toLowerCase()}.`,
      data: { organizationId: id, status },
    })));
    await this.audit.record({ actorId, action: 'admin.organization.status_updated', target: id, result: 'SUCCESS', metadata: { status } });
    const { members, ...safeOrganization } = organization;
    void members;
    return safeOrganization;
  }
}
