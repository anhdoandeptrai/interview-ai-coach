import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PracticeSessionStatus, Prisma, QuestionSetStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { SaveAnswerDto } from './dto/save-answer.dto';

const sessionInclude = {
  questionSet: { include: { questions: { orderBy: { order: 'asc' as const } } } },
  answers: { orderBy: { updatedAt: 'asc' as const } },
  evaluation: true,
  aiRuns: {
    orderBy: { createdAt: 'desc' as const },
    take: 10,
    select: {
      id: true,
      jobName: true,
      status: true,
      provider: true,
      model: true,
      promptVersion: true,
      errorCode: true,
      latencyMs: true,
      createdAt: true,
      completedAt: true,
    },
  },
} as const;

@Injectable()
export class PracticeService {
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly config: ConfigService) {}

  list(ownerId: string) {
    return this.prisma.practiceSession.findMany({ where: { ownerId }, include: sessionInclude, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  async start(ownerId: string, questionSetId: string) {
    const questionSet = await this.prisma.questionSet.findFirst({ where: { id: questionSetId, ownerId, status: QuestionSetStatus.PUBLISHED }, include: { questions: true } });
    if (!questionSet) throw new NotFoundException({ code: 'QUESTION_SET_NOT_FOUND', message: 'Published question set not found' });
    return this.prisma.practiceSession.create({ data: { ownerId, questionSetId }, include: sessionInclude });
  }

  async get(ownerId: string, id: string) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id, ownerId }, include: sessionInclude });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    return session;
  }

  async coaching(ownerId: string, id: string) {
    const session = await this.get(ownerId, id);
    const media = await this.prisma.mediaCapture.findMany({ where: { ownerId, sessionId: id }, select: { modality: true, status: true, analysis: true } });
    const evaluation = session.evaluation;
    const feedback = evaluation?.feedback && typeof evaluation.feedback === 'object' && !Array.isArray(evaluation.feedback)
      ? evaluation.feedback as Prisma.JsonObject
      : {};
    const list = (value: Prisma.JsonValue | undefined) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    const breakdown = Array.isArray(feedback.breakdown) ? feedback.breakdown : [];
    const strengths = list(feedback.strengths);
    const focusAreas = list(feedback.improvements);
    const analysisFor = (modality: 'AUDIO' | 'VIDEO') => {
      const capture = [...media]
        .reverse()
        .find((item) => item.modality === modality && item.analysis && typeof item.analysis === 'object' && !Array.isArray(item.analysis));
      if (!capture?.analysis || typeof capture.analysis !== 'object' || Array.isArray(capture.analysis)) return null;
      const analysis = capture.analysis as Prisma.JsonObject;
      const numberOrNull = (value: Prisma.JsonValue | undefined) => typeof value === 'number' ? value : null;
      const nested = (key: string) => analysis[key] && typeof analysis[key] === 'object' && !Array.isArray(analysis[key]) ? analysis[key] as Prisma.JsonObject : {};
      const base = {
        status: typeof analysis.status === 'string' ? analysis.status : 'FAILED',
        reason: typeof analysis.reason === 'string' ? analysis.reason : 'Media analysis is unavailable.',
        featureSetVersion: typeof analysis.featureSetVersion === 'string' ? analysis.featureSetVersion : 'unknown',
        confidence: numberOrNull(analysis.confidence) ?? 0,
      };
      return modality === 'AUDIO'
        ? { ...base, speakingRateWpm: numberOrNull(nested('voice').speakingRateWpm), pauseRatio: numberOrNull(nested('voice').pauseRatio), fillerRate: numberOrNull(nested('voice').fillerRate) }
        : { ...base, eyeContactRatio: numberOrNull(nested('nonVerbal').eyeContactRatio), headPoseStability: numberOrNull(nested('nonVerbal').headPoseStability), expressionRange: numberOrNull(nested('nonVerbal').expressionRange) };
    };
    const ready = evaluation?.status === 'SUCCEEDED';
    const modalityStatus = (modality: 'AUDIO' | 'VIDEO') => {
      const captures = media.filter((capture) => capture.modality === modality);
      if (!captures.length) return 'INSUFFICIENT_DATA';
      if (captures.some((capture) => capture.analysis && typeof capture.analysis === 'object' && !Array.isArray(capture.analysis) && (capture.analysis as Prisma.JsonObject).status === 'READY')) return 'READY';
      if (captures.some((capture) => ['UPLOADED', 'ANALYZING'].includes(capture.status))) return 'PENDING';
      return 'INSUFFICIENT_DATA';
    };
    return {
      sessionId: session.id,
      status: evaluation?.status === 'FAILED' ? 'FAILED' : ready ? 'READY' : 'PENDING',
      score: ready ? evaluation.score : null,
      scoreVersion: typeof feedback.scoreVersion === 'string' ? feedback.scoreVersion : null,
      dimensions: breakdown,
      strengths,
      focusAreas,
      nextActions: focusAreas.length ? focusAreas : ['Complete the practice session to unlock personalized coaching.'],
        modalities: {
        content: ready ? 'READY' : 'PENDING',
        voice: modalityStatus('AUDIO'),
          nonVerbal: modalityStatus('VIDEO'),
        },
        mediaInsights: {
          voice: analysisFor('AUDIO'),
          nonVerbal: analysisFor('VIDEO'),
        },
      };
  }

  async saveAnswer(ownerId: string, sessionId: string, questionId: string, input: SaveAnswerDto) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id: sessionId, ownerId }, include: { questionSet: { include: { questions: { where: { id: questionId } } } } } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status !== PracticeSessionStatus.IN_PROGRESS) throw new ConflictException({ code: 'SESSION_NOT_ACTIVE', message: 'Completed sessions cannot be changed' });
    if (session.questionSet.questions.length === 0) throw new NotFoundException({ code: 'QUESTION_NOT_FOUND', message: 'Question does not belong to this session' });

    return this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.answerMutation.findUnique({ where: { sessionId_idempotencyKey: { sessionId, idempotencyKey: input.idempotencyKey } } });
      if (duplicate) return duplicate.response;

      const existing = await tx.sessionAnswer.findUnique({ where: { sessionId_questionId: { sessionId, questionId } } });
      if (existing && existing.revision !== input.revision) throw new ConflictException({ code: 'ANSWER_REVISION_CONFLICT', message: 'Answer is stale; reload the session before saving again', details: { expectedRevision: existing.revision } });
      const question = session.questionSet.questions[0];
      const answer = existing
        ? await tx.sessionAnswer.update({ where: { id: existing.id }, data: { response: input.response.trim(), revision: { increment: 1 }, answeredAt: new Date() } })
        : await tx.sessionAnswer.create({ data: { sessionId, questionId, response: input.response.trim(), revision: 1 } });
      const nextSession = await tx.practiceSession.update({ where: { id: sessionId }, data: { currentQuestionOrder: Math.max(session.currentQuestionOrder, question.order + 1) } });
      const response = { answer: { id: answer.id, questionId: answer.questionId, response: answer.response, revision: answer.revision, answeredAt: answer.answeredAt.toISOString() }, session: { id: nextSession.id, status: nextSession.status, currentQuestionOrder: nextSession.currentQuestionOrder } };
      await tx.answerMutation.create({ data: { sessionId, answerId: answer.id, idempotencyKey: input.idempotencyKey, response } });
      return response;
    });
  }

  async complete(ownerId: string, id: string) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id, ownerId } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status === PracticeSessionStatus.CANCELLED) throw new ConflictException({ code: 'SESSION_CANCELLED', message: 'Cancelled sessions cannot be completed' });
    if (session.status === PracticeSessionStatus.COMPLETED) return this.get(ownerId, id);
    await this.prisma.practiceSession.update({ where: { id }, data: { status: PracticeSessionStatus.COMPLETED, completedAt: new Date() } });
    return this.get(ownerId, id);
  }

  async evaluate(ownerId: string, id: string) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id, ownerId }, include: { evaluation: true } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status !== PracticeSessionStatus.COMPLETED) throw new ConflictException({ code: 'SESSION_NOT_COMPLETED', message: 'Complete the practice session before requesting evaluation' });
    if (session.evaluation && ['QUEUED', 'RUNNING', 'SUCCEEDED'].includes(session.evaluation.status)) return this.get(ownerId, id);
    const evaluation = session.evaluation
      ? await this.prisma.practiceEvaluation.update({ where: { id: session.evaluation.id }, data: { status: 'QUEUED', errorCode: null, score: null, feedback: Prisma.JsonNull, completedAt: null } })
      : await this.prisma.practiceEvaluation.create({ data: { ownerId, sessionId: id } });
    const aiRun = await this.prisma.aiRun.create({ data: { ownerId, practiceSessionId: id, jobName: 'session.evaluate', provider: this.config.get<string>('AI_PROVIDER', 'unset'), promptVersion: 'answer-evaluation.v1' } });
    try {
      await this.jobs.enqueueSessionEvaluation({ sessionId: id, ownerId, evaluationId: evaluation.id, aiRunId: aiRun.id });
    } catch {
      await this.prisma.practiceEvaluation.update({ where: { id: evaluation.id }, data: { status: 'FAILED', errorCode: 'EVALUATION_QUEUE_UNAVAILABLE' } });
      throw new Error('Evaluation job could not be queued');
    }
    return this.get(ownerId, id);
  }
}
