import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ApplicationStatus, CvAssessmentStatus, NotificationType, OpportunityStatus, Prisma, RoleName } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOpportunityDto } from './dto/update-opportunity.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { RealtimeService } from '../realtime/realtime.service';
import { JobsService } from '../jobs/jobs.service';

@Injectable()
export class RecruiterService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService, private readonly audit: AuditService, private readonly realtime: RealtimeService, private readonly jobs: JobsService) {}

  private summarizePracticeFeedback(feedback: Prisma.JsonValue | null) {
    if (!feedback || typeof feedback !== 'object' || Array.isArray(feedback)) return null;
    const value = feedback as Record<string, unknown>;
    const readText = (key: string) => typeof value[key] === 'string' ? String(value[key]).slice(0, 600) : null;
    const readList = (key: string) => Array.isArray(value[key])
      ? value[key]
        .filter((item): item is string => typeof item === 'string')
        .filter((item) => !/(?:expression(?:-range| variation)|facial expression|biên độ biểu cảm|biểu cảm quan sát được|nét mặt)/i.test(item))
        .slice(0, 4)
        .map((item) => item.slice(0, 300))
      : [];
    const summary = readText('summary') ?? readText('overall') ?? readText('feedback');
    const strengths = readList('strengths');
    const improvements = readList('improvements').length ? readList('improvements') : readList('recommendations');
    if (!summary && !strengths.length && !improvements.length) return null;
    return { summary, strengths, improvements };
  }

  private calculateCompatibility(input: {
    requiredSkills: string[];
    preferredSkills: string[];
    title: string;
    description: string;
    cvText: string;
    requiredWeight?: number;
    preferredWeight?: number;
    contextWeight?: number;
  }) {
    const weights = {
      requiredSkills: input.requiredWeight ?? 70,
      preferredSkills: input.preferredWeight ?? 20,
      roleContext: input.contextWeight ?? 10,
    };
    const text = input.cvText.toLowerCase();
    const matches = (skills: string[]) => skills.filter((skill) => text.includes(skill.toLowerCase()));
    const matchedRequiredSkills = matches(input.requiredSkills);
    const matchedPreferredSkills = matches(input.preferredSkills);
    const requiredRatio = input.requiredSkills.length ? matchedRequiredSkills.length / input.requiredSkills.length : 0;
    const preferredRatio = input.preferredSkills.length ? matchedPreferredSkills.length / input.preferredSkills.length : 0;
    const contextTerms = `${input.title} ${input.description}`.toLowerCase().split(/[^a-z0-9+#.]+/).filter((term) => term.length >= 4);
    const contextMatches = [...new Set(contextTerms)].filter((term) => text.includes(term)).length;
    const contextRatio = contextTerms.length ? Math.min(contextMatches / Math.min(contextTerms.length, 20), 1) : 0;
    const requiredPoints = Math.round(requiredRatio * weights.requiredSkills * 100) / 100;
    const preferredPoints = Math.round(preferredRatio * weights.preferredSkills * 100) / 100;
    const contextPoints = Math.round(contextRatio * weights.roleContext * 100) / 100;
    return {
      score: Math.round((requiredPoints + preferredPoints + contextPoints) * 100) / 100,
      matchedRequiredSkills,
      missingRequiredSkills: input.requiredSkills.filter((skill) => !matchedRequiredSkills.includes(skill)),
      matchedPreferredSkills,
      scoreBreakdown: {
        requiredSkills: requiredPoints,
        preferredSkills: preferredPoints,
        roleContext: contextPoints,
        weights,
      },
    };
  }

  private resolveScoringConfig(input: Pick<CreateOpportunityDto, 'requiredWeight' | 'preferredWeight' | 'contextWeight' | 'matchThreshold'>) {
    const config = {
      requiredWeight: input.requiredWeight ?? 70,
      preferredWeight: input.preferredWeight ?? 20,
      contextWeight: input.contextWeight ?? 10,
      matchThreshold: input.matchThreshold ?? 60,
    };
    const total = config.requiredWeight + config.preferredWeight + config.contextWeight;
    if (total !== 100) {
      throw new BadRequestException({
        code: 'INVALID_SCORING_WEIGHTS',
        message: 'requiredWeight, preferredWeight and contextWeight must total 100',
      });
    }
    return config;
  }

  async createOrganization(userId: string, input: CreateOrganizationDto) {
    const slug = input.slug ?? input.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    try {
      const organization = await this.prisma.organization.create({
        data: {
          name: input.name.trim(),
          slug,
          description: input.description?.trim(),
          members: { create: { userId } },
        },
        include: { members: { select: { userId: true } } },
      });
      await this.audit.record({ actorId: userId, action: 'recruiter.organization.created', target: organization.id, result: 'SUCCESS', metadata: { slug: organization.slug } });
      return organization;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'ORGANIZATION_SLUG_EXISTS', message: 'An organization with this slug already exists' });
      }
      throw error;
    }
  }

  organizations(userId: string) {
    return this.prisma.organization.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, slug: true, description: true, status: true, createdAt: true, updatedAt: true },
    });
  }

  async updateOrganization(userId: string, id: string, input: UpdateOrganizationDto) {
    const membership = await this.prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId } } });
    if (!membership) throw new ForbiddenException({ code: 'ORGANIZATION_ACCESS_REQUIRED', message: 'You are not a member of this organization' });
    const organization = await this.prisma.organization.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() || null } : {}),
      },
      select: { id: true, name: true, slug: true, description: true, status: true, createdAt: true, updatedAt: true },
    });
    await this.audit.record({ actorId: userId, action: 'recruiter.organization.updated', target: id, result: 'SUCCESS' });
    return organization;
  }

  async createOpportunity(userId: string, input: CreateOpportunityDto) {
    const membership = await this.prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: input.organizationId, userId } } });
    if (!membership) throw new ForbiddenException({ code: 'ORGANIZATION_ACCESS_REQUIRED', message: 'You are not a member of this organization' });
    const scoring = this.resolveScoringConfig(input);
    const opportunity = await this.prisma.opportunity.create({
      data: {
        organizationId: input.organizationId,
        createdById: userId,
        title: input.title.trim(),
        description: input.description.trim(),
        location: input.location?.trim(),
        workplace: input.workplace?.trim(),
        requiredSkills: input.requiredSkills?.map((skill) => skill.trim()).filter(Boolean) ?? [],
        preferredSkills: input.preferredSkills?.map((skill) => skill.trim()).filter(Boolean) ?? [],
        requiredWeight: scoring.requiredWeight,
        preferredWeight: scoring.preferredWeight,
        contextWeight: scoring.contextWeight,
        matchThreshold: scoring.matchThreshold,
      },
      include: { organization: { select: { id: true, name: true, slug: true, status: true } } },
    });
    if (opportunity.status === OpportunityStatus.PUBLISHED) {
      this.realtime.publishGlobal('opportunity.created', { opportunityId: opportunity.id, status: opportunity.status });
    }
    return opportunity;
  }

  async updateOpportunity(userId: string, id: string, input: UpdateOpportunityDto) {
    const opportunity = await this.prisma.opportunity.findFirst({
      where: { id, organization: { members: { some: { userId } } } },
      select: { id: true, status: true, requiredWeight: true, preferredWeight: true, contextWeight: true, matchThreshold: true },
    });
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Opportunity not found' });
    if (opportunity.status === OpportunityStatus.CLOSED) {
      throw new BadRequestException({ code: 'OPPORTUNITY_CLOSED', message: 'Closed opportunities cannot be edited' });
    }
    const scoring = this.resolveScoringConfig({
      requiredWeight: input.requiredWeight ?? opportunity.requiredWeight,
      preferredWeight: input.preferredWeight ?? opportunity.preferredWeight,
      contextWeight: input.contextWeight ?? opportunity.contextWeight,
      matchThreshold: input.matchThreshold ?? opportunity.matchThreshold,
    });
    const updated = await this.prisma.opportunity.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() } : {}),
        ...(input.location !== undefined ? { location: input.location.trim() || null } : {}),
        ...(input.workplace !== undefined ? { workplace: input.workplace.trim() || null } : {}),
        ...(input.requiredSkills !== undefined ? { requiredSkills: input.requiredSkills.map((skill) => skill.trim()).filter(Boolean) } : {}),
        ...(input.preferredSkills !== undefined ? { preferredSkills: input.preferredSkills.map((skill) => skill.trim()).filter(Boolean) } : {}),
        requiredWeight: scoring.requiredWeight,
        preferredWeight: scoring.preferredWeight,
        contextWeight: scoring.contextWeight,
        matchThreshold: scoring.matchThreshold,
      },
      include: { organization: { select: { id: true, name: true, slug: true, status: true } } },
    });
    await this.audit.record({ actorId: userId, action: 'recruiter.opportunity.updated', target: id, result: 'SUCCESS', metadata: { status: updated.status } });
    if (updated.status === OpportunityStatus.PUBLISHED) {
      this.realtime.publishGlobal('opportunity.updated', { opportunityId: updated.id, status: updated.status });
    }
    return updated;
  }

  opportunities(userId: string, filters: { search?: string; status?: string } = {}) {
    return this.prisma.opportunity.findMany({
      where: {
        organization: { members: { some: { userId } } },
        ...(filters.status && ['DRAFT', 'PUBLISHED', 'CLOSED'].includes(filters.status) ? { status: filters.status as OpportunityStatus } : {}),
        ...(filters.search?.trim() ? { OR: [{ title: { contains: filters.search.trim(), mode: 'insensitive' } }, { description: { contains: filters.search.trim(), mode: 'insensitive' } }] } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: { organization: { select: { id: true, name: true, slug: true, status: true } } },
    });
  }

  async publishOpportunity(userId: string, id: string) {
    const opportunity = await this.prisma.opportunity.findFirst({ where: { id, organization: { members: { some: { userId } } } }, include: { organization: { select: { status: true } } } });
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Opportunity not found' });
    if (opportunity.organization.status !== 'VERIFIED') throw new ForbiddenException({ code: 'ORGANIZATION_NOT_VERIFIED', message: 'University verification is required before publishing this opportunity' });
    const published = await this.prisma.opportunity.update({
      where: { id },
      data: { status: OpportunityStatus.PUBLISHED, publishedAt: new Date() },
      include: { organization: { select: { id: true, name: true, slug: true, status: true } } },
    });
    await this.audit.record({ actorId: userId, action: 'recruiter.opportunity.published', target: id, result: 'SUCCESS' });
    this.realtime.publishGlobal('opportunity.published', { opportunityId: published.id, status: published.status });
    return published;
  }

  async closeOpportunity(userId: string, id: string) {
    const opportunity = await this.prisma.opportunity.findFirst({
      where: { id, organization: { members: { some: { userId } } } },
      select: { id: true, status: true },
    });
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Opportunity not found' });
    if (opportunity.status === OpportunityStatus.CLOSED) return this.prisma.opportunity.findUnique({ where: { id }, include: { organization: { select: { id: true, name: true, slug: true, status: true } } } });
    const closed = await this.prisma.opportunity.update({
      where: { id },
      data: { status: OpportunityStatus.CLOSED },
      include: { organization: { select: { id: true, name: true, slug: true, status: true } } },
    });
    await this.audit.record({ actorId: userId, action: 'recruiter.opportunity.closed', target: id, result: 'SUCCESS' });
    this.realtime.publishGlobal('opportunity.closed', { opportunityId: closed.id, status: closed.status });
    return closed;
  }

  async applications(userId: string, opportunityId: string) {
    const opportunity = await this.prisma.opportunity.findFirst({
      where: { id: opportunityId, organization: { members: { some: { userId } } } },
      select: { id: true, title: true, description: true, requiredSkills: true, preferredSkills: true, requiredWeight: true, preferredWeight: true, contextWeight: true, matchThreshold: true },
    });
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Opportunity not found' });

    const applications = await this.prisma.opportunityApplication.findMany({
      where: { opportunityId },
      orderBy: { createdAt: 'desc' },
      include: {
        learner: {
          select: {
            id: true,
            displayName: true,
            email: true,
            bio: true,
            settings: { select: { publicEmail: true, publicBio: true, publicCv: true } },
            practiceSessions: {
              where: { status: 'COMPLETED' },
              orderBy: { completedAt: 'desc' },
              select: {
                id: true,
                completedAt: true,
                updatedAt: true,
                questionSet: { select: { mode: true, title: true, durationSeconds: true } },
                evaluation: { select: { score: true, status: true, feedback: true, completedAt: true } },
                mediaCaptures: { select: { modality: true, status: true, analysis: true } },
              },
            },
            documents: {
              where: { kind: 'CV', extractionStatus: 'READY' },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { id: true, filename: true, extractedText: true, updatedAt: true },
            },
          },
        },
      },
    });

    const documentIds = applications.flatMap((application) => application.learner.documents.map((document) => document.id));
    const assessments = documentIds.length ? await this.prisma.cvMatchAssessment.findMany({
      where: { opportunityId, documentId: { in: documentIds }, status: CvAssessmentStatus.SUCCEEDED },
      orderBy: { updatedAt: 'desc' },
    }) : [];
    const cachedCompatibility = new Map<string, typeof assessments[number]>();
    for (const assessment of assessments) if (!cachedCompatibility.has(assessment.documentId)) cachedCompatibility.set(assessment.documentId, assessment);

    const ranked = applications.map(({ learner, ...application }) => {
      const scores = learner.practiceSessions
        .map((session) => session.evaluation?.score)
        .filter((score): score is number => typeof score === 'number');
      const cv = learner.documents[0] ?? null;
      const cached = cv ? cachedCompatibility.get(cv.id) : undefined;
      const compatibility = cv
        ? cached?.score != null
          ? {
              score: cached.score,
              matchedRequiredSkills: cached.matchedRequiredSkills,
              missingRequiredSkills: cached.missingRequiredSkills,
              matchedPreferredSkills: cached.matchedPreferredSkills,
              scoreBreakdown: cached.scoreBreakdown && typeof cached.scoreBreakdown === 'object' && !Array.isArray(cached.scoreBreakdown)
                ? cached.scoreBreakdown as { requiredSkills: number; preferredSkills: number; roleContext: number; weights: { requiredSkills: number; preferredSkills: number; roleContext: number } }
                : null,
            }
          : this.calculateCompatibility({ requiredSkills: opportunity.requiredSkills, preferredSkills: opportunity.preferredSkills, title: opportunity.title, description: opportunity.description, cvText: cv.extractedText ?? '', requiredWeight: opportunity.requiredWeight, preferredWeight: opportunity.preferredWeight, contextWeight: opportunity.contextWeight })
        : null;
      const practiceEvidence = learner.practiceSessions.slice(0, 10).map((session) => ({
        sessionId: session.id,
        mode: session.questionSet.mode,
        title: session.questionSet.title,
        durationSeconds: session.questionSet.durationSeconds,
        completedAt: session.completedAt?.toISOString() ?? session.updatedAt.toISOString(),
        score: session.evaluation?.score ?? null,
        evaluationStatus: session.evaluation?.status ?? null,
        evaluatedAt: session.evaluation?.completedAt?.toISOString() ?? null,
        feedback: this.summarizePracticeFeedback(session.evaluation?.feedback ?? null),
        media: session.mediaCaptures.map((capture) => {
          const analysis = capture.analysis && typeof capture.analysis === 'object' && !Array.isArray(capture.analysis)
            ? capture.analysis as Record<string, unknown>
            : null;
          return {
            modality: capture.modality,
            status: capture.status,
            analysisStatus: typeof analysis?.status === 'string' ? analysis.status : null,
            confidence: typeof analysis?.confidence === 'number' ? analysis.confidence : null,
          };
        }),
      }));
      const showEmail = learner.settings?.publicEmail ?? true;
      const showBio = learner.settings?.publicBio ?? true;
      const showCv = learner.settings?.publicCv ?? true;
      return {
        ...application,
        learner: { id: learner.id, displayName: learner.displayName, email: showEmail ? learner.email : null, bio: showBio ? learner.bio : null },
        practiceSummary: {
          completedSessions: learner.practiceSessions.length,
          evaluatedSessions: scores.length,
          averageScore: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null,
          bestScore: scores.length ? Math.max(...scores) : null,
        },
        readinessScore: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null,
        practiceEvidence,
        compatibilityScore: compatibility?.score ?? null,
        scoreBreakdown: compatibility?.scoreBreakdown ?? null,
        matchingSkills: compatibility?.matchedRequiredSkills ?? [],
        requiredSkills: opportunity.requiredSkills,
        matchThreshold: opportunity.matchThreshold,
        cv: cv && showCv ? { id: cv.id, filename: cv.filename, extractedText: cv.extractedText?.slice(0, 12000) ?? null, updatedAt: cv.updatedAt } : null,
      };
    });
    return ranked
      .sort((left, right) => (right.compatibilityScore ?? -1) - (left.compatibilityScore ?? -1) || (right.readinessScore ?? -1) - (left.readinessScore ?? -1) || new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime())
      .map((application, index) => ({ rank: index + 1, ...application }));
  }

  async updateApplicationStatus(userId: string, applicationId: string, status: ApplicationStatus) {
    const application = await this.prisma.opportunityApplication.findFirst({
      where: { id: applicationId, opportunity: { organization: { members: { some: { userId } } } } },
      select: { id: true },
    });
    if (!application) throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Application not found' });
    const updated = await this.prisma.opportunityApplication.update({ where: { id: applicationId }, data: { status }, select: { id: true, learnerId: true, opportunityId: true, status: true, createdAt: true, updatedAt: true } });
    const members = await this.prisma.organizationMember.findMany({ where: { organization: { opportunities: { some: { id: updated.opportunityId } } } }, select: { userId: true } });
    const recipients = new Set([updated.learnerId, ...members.map((member) => member.userId)]);
    for (const recipientId of recipients) {
      this.realtime.publishForUser(recipientId, 'application.updated', { application: updated });
    }
    await this.notifications.create({ userId: updated.learnerId, type: NotificationType.APPLICATION_STATUS, title: 'Application updated', body: `Your application status is now ${status.toLowerCase()}.`, data: { applicationId, opportunityId: updated.opportunityId, status } });
    await this.audit.record({ actorId: userId, action: 'recruiter.application.status_updated', target: applicationId, result: 'SUCCESS', metadata: { status } });
    return updated;
  }

  async inviteToInterview(userId: string, applicationId: string) {
    const application = await this.prisma.opportunityApplication.findFirst({
      where: { id: applicationId, opportunity: { organization: { members: { some: { userId } } } } },
      select: { id: true, learnerId: true, opportunityId: true, status: true, opportunity: { select: { title: true, matchThreshold: true } } },
    });
    if (!application) throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Application not found' });
    if (application.status === ApplicationStatus.REJECTED || application.status === ApplicationStatus.WITHDRAWN) {
      throw new BadRequestException({ code: 'APPLICATION_NOT_ACTIVE', message: 'Only active applications can receive an interview invitation' });
    }
    const updated = await this.prisma.opportunityApplication.update({
      where: { id: application.id },
      data: { status: ApplicationStatus.SHORTLISTED },
      select: { id: true, learnerId: true, opportunityId: true, status: true, createdAt: true, updatedAt: true },
    });
    const members = await this.prisma.organizationMember.findMany({ where: { organization: { opportunities: { some: { id: updated.opportunityId } } } }, select: { userId: true } });
    const recipients = new Set([updated.learnerId, ...members.map((member) => member.userId)]);
    for (const recipientId of recipients) {
      this.realtime.publishForUser(recipientId, 'application.invited', { application: updated });
    }
    await this.notifications.create({
      userId: updated.learnerId,
      type: NotificationType.APPLICATION_STATUS,
      title: 'Interview invitation',
      body: `You have been invited to continue with an interview for ${application.opportunity.title}.`,
      data: { action: 'INTERVIEW_INVITE', applicationId: updated.id, opportunityId: updated.opportunityId, threshold: application.opportunity.matchThreshold },
    });
    await this.audit.record({ actorId: userId, action: 'recruiter.application.interview_invited', target: applicationId, result: 'SUCCESS', metadata: { opportunityId: updated.opportunityId } });
    return updated;
  }

  publicOpportunities(limit = 50, search?: string) {
    return this.prisma.opportunity.findMany({
      where: {
        status: OpportunityStatus.PUBLISHED,
        ...(search?.trim() ? { OR: [{ title: { contains: search.trim(), mode: 'insensitive' } }, { description: { contains: search.trim(), mode: 'insensitive' } }, { location: { contains: search.trim(), mode: 'insensitive' } }] } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        workplace: true,
        requiredSkills: true,
        preferredSkills: true,
        requiredWeight: true,
        preferredWeight: true,
        contextWeight: true,
        matchThreshold: true,
        publishedAt: true,
        organization: { select: { id: true, name: true, slug: true, status: true } },
      },
    });
  }

  async apply(userId: string, opportunityId: string) {
    const opportunity = await this.prisma.opportunity.findFirst({ where: { id: opportunityId, status: OpportunityStatus.PUBLISHED } });
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Published opportunity not found' });
    const learner = await this.prisma.userRole.findUnique({ where: { userId_role: { userId, role: RoleName.LEARNER } } });
    if (!learner) throw new ForbiddenException({ code: 'LEARNER_ROLE_REQUIRED', message: 'Only learners can apply to opportunities' });
    try {
      const application = await this.prisma.opportunityApplication.create({
        data: { opportunityId, learnerId: userId },
        select: { id: true, opportunityId: true, learnerId: true, status: true, createdAt: true, updatedAt: true },
      });
      const recruiters = await this.prisma.organizationMember.findMany({ where: { organizationId: opportunity.organizationId, userId: { not: userId } }, select: { userId: true } });
      for (const recruiter of recruiters) {
        this.realtime.publishForUser(recruiter.userId, 'application.created', {
          application: { id: application.id, opportunityId: application.opportunityId, status: application.status },
        });
      }
      await this.notifications.createMany(recruiters.map((recruiter) => ({
        userId: recruiter.userId,
        type: NotificationType.SYSTEM,
        title: 'New candidate application',
        body: 'A learner has applied to one of your published opportunities.',
        data: { applicationId: application.id, opportunityId },
      })));
      await this.audit.record({ actorId: userId, action: 'learner.application.created', target: application.id, result: 'SUCCESS', metadata: { opportunityId } });
      return application;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'ALREADY_APPLIED', message: 'You have already applied to this opportunity' });
      }
      throw error;
    }
  }

  learnerApplications(userId: string) {
    return this.prisma.opportunityApplication.findMany({
      where: { learnerId: userId },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        opportunityId: true,
        learnerId: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        opportunity: {
          select: {
            id: true,
            title: true,
            organization: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  async matchCv(userId: string, opportunityId: string, documentId: string) {
    const [opportunity, document, settings] = await Promise.all([
      this.prisma.opportunity.findFirst({ where: { id: opportunityId, status: OpportunityStatus.PUBLISHED }, select: { id: true, title: true, description: true, requiredSkills: true, preferredSkills: true, requiredWeight: true, preferredWeight: true, contextWeight: true, matchThreshold: true, organization: { select: { id: true, name: true } } } }),
      this.prisma.document.findFirst({ where: { id: documentId, ownerId: userId, kind: 'CV', extractionStatus: 'READY' }, select: { id: true, filename: true, extractionStatus: true, extractedText: true, updatedAt: true } }),
      this.prisma.userSettings.findUnique({ where: { userId }, select: { geminiTextConsent: true, geminiTextConsentVersion: true } }),
    ]);
    if (!opportunity) throw new NotFoundException({ code: 'OPPORTUNITY_NOT_FOUND', message: 'Published opportunity not found' });
    if (!document?.extractedText?.trim()) throw new NotFoundException({ code: 'CV_NOT_READY', message: 'Upload and finish processing a CV before matching' });
    const useGemini = (process.env.AI_PROVIDER ?? 'local-v1') === 'gemini' && settings?.geminiTextConsent === true && settings.geminiTextConsentVersion === 'external-text-ai.v1';
    const assessmentVersion = createHash('sha256').update(JSON.stringify({
      documentUpdatedAt: document.updatedAt.toISOString(),
      title: opportunity.title,
      description: opportunity.description,
      requiredSkills: opportunity.requiredSkills,
      preferredSkills: opportunity.preferredSkills,
      weights: [opportunity.requiredWeight, opportunity.preferredWeight, opportunity.contextWeight],
      promptVersion: 'cv-match.evidence.v1',
      provider: useGemini ? 'gemini' : 'local-v1',
      model: process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
    })).digest('hex');
    let assessment = await this.prisma.cvMatchAssessment.findUnique({ where: { documentId_opportunityId_assessmentVersion: { documentId, opportunityId, assessmentVersion } } });
    if (assessment?.status === CvAssessmentStatus.SUCCEEDED || assessment?.status === CvAssessmentStatus.QUEUED || assessment?.status === CvAssessmentStatus.RUNNING) {
      return this.formatCvMatchResult(assessment, document, opportunity);
    }
    if (assessment) {
      assessment = await this.prisma.cvMatchAssessment.update({ where: { id: assessment.id }, data: { status: CvAssessmentStatus.QUEUED, errorCode: null } });
    } else {
      try {
        assessment = await this.prisma.cvMatchAssessment.create({ data: { ownerId: userId, documentId, opportunityId, assessmentVersion, status: CvAssessmentStatus.QUEUED } });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        assessment = await this.prisma.cvMatchAssessment.findUnique({ where: { documentId_opportunityId_assessmentVersion: { documentId, opportunityId, assessmentVersion } } });
        if (!assessment) throw error;
      }
    }
    if (assessment.status === CvAssessmentStatus.QUEUED) {
      try {
        await this.jobs.enqueueCvMatch(
          { assessmentId: assessment.id, ownerId: userId, documentId, opportunityId },
          String(assessment.updatedAt.getTime()),
        );
      } catch {
        await this.prisma.cvMatchAssessment.update({ where: { id: assessment.id }, data: { status: CvAssessmentStatus.FAILED, errorCode: 'CV_MATCH_QUEUE_UNAVAILABLE' } });
        throw new ConflictException({ code: 'CV_MATCH_QUEUE_UNAVAILABLE', message: 'CV assessment could not be queued. Please retry.' });
      }
    }
    return this.formatCvMatchResult(assessment, document, opportunity);
  }

  async matchCvStatus(userId: string, opportunityId: string, assessmentId: string) {
    const [opportunity, assessment] = await Promise.all([
      this.prisma.opportunity.findFirst({ where: { id: opportunityId, status: OpportunityStatus.PUBLISHED }, select: { id: true, title: true, matchThreshold: true, requiredWeight: true, preferredWeight: true, contextWeight: true, organization: { select: { id: true, name: true } } } }),
      this.prisma.cvMatchAssessment.findFirst({ where: { id: assessmentId, opportunityId, ownerId: userId }, include: { document: { select: { id: true, filename: true, extractionStatus: true } } } }),
    ]);
    if (!opportunity || !assessment) throw new NotFoundException({ code: 'CV_ASSESSMENT_NOT_FOUND', message: 'CV assessment not found' });
    return this.formatCvMatchResult(assessment, assessment.document, opportunity);
  }

  private formatCvMatchResult(
    assessment: { id: string; status: CvAssessmentStatus; score: number | null; matchedRequiredSkills: string[]; missingRequiredSkills: string[]; matchedPreferredSkills: string[]; scoreBreakdown: Prisma.JsonValue | null; evidence: Prisma.JsonValue | null; errorCode: string | null },
    document: { id: string; filename: string; extractionStatus: string },
    opportunity: { id: string; title: string; matchThreshold: number; requiredWeight: number; preferredWeight: number; contextWeight: number; organization: { id: string; name: string } },
  ) {
    const breakdown = assessment.scoreBreakdown && typeof assessment.scoreBreakdown === 'object' && !Array.isArray(assessment.scoreBreakdown)
      ? assessment.scoreBreakdown as { requiredSkills?: number; preferredSkills?: number; roleContext?: number; weights?: { requiredSkills?: number; preferredSkills?: number; roleContext?: number } }
      : null;
    const evidence = assessment.evidence && typeof assessment.evidence === 'object' && !Array.isArray(assessment.evidence)
      ? assessment.evidence as Record<string, unknown>
      : {};
    const readEvidence = (key: 'required' | 'preferred') => Array.isArray(evidence[key])
      ? evidence[key].flatMap((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
        const candidate = item as Record<string, unknown>;
        return typeof candidate.skill === 'string' && typeof candidate.excerpt === 'string'
          ? [{ skill: candidate.skill, excerpt: candidate.excerpt }]
          : [];
      })
      : [];
    return {
      assessmentId: assessment.id,
      status: assessment.status,
      errorCode: assessment.errorCode,
      document: { id: document.id, filename: document.filename, extractionStatus: document.extractionStatus },
      opportunity: { id: opportunity.id, title: opportunity.title, organization: opportunity.organization },
      score: assessment.score,
      threshold: opportunity.matchThreshold,
      eligibleForInterview: assessment.score != null && assessment.score >= opportunity.matchThreshold,
      matchedRequiredSkills: assessment.matchedRequiredSkills,
      missingRequiredSkills: assessment.missingRequiredSkills,
      matchedPreferredSkills: assessment.matchedPreferredSkills,
      evidence: { required: readEvidence('required'), preferred: readEvidence('preferred') },
      scoreBreakdown: breakdown ?? { requiredSkills: null, preferredSkills: null, roleContext: null, weights: { requiredSkills: opportunity.requiredWeight, preferredSkills: opportunity.preferredWeight, roleContext: opportunity.contextWeight } },
      weights: breakdown?.weights ?? { requiredSkills: opportunity.requiredWeight, preferredSkills: opportunity.preferredWeight, roleContext: opportunity.contextWeight },
      methodology: `required skills ${opportunity.requiredWeight}% · preferred skills ${opportunity.preferredWeight}% · role context ${opportunity.contextWeight}%`,
    };
  }
}
