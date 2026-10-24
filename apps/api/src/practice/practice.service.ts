import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CoachingStatus, PracticeChatTurnStatus, PracticeSessionStatus, Prisma, QuestionSetStatus } from '@prisma/client';
import { callGeminiConversation, minimizePersonalData } from '@interview/ai-provider';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { SaveAnswerDto } from './dto/save-answer.dto';
import { FacialExpressionDistributionDto, SaveCoachingSummaryDto } from './dto/save-coaching-summary.dto';
import { SendPracticeChatMessageDto } from './dto/send-practice-chat-message.dto';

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

const facialExpressionLabels = ['angry', 'disgust', 'fear', 'happy', 'sad', 'surprise', 'neutral'] as const;

function validateChatReply(value: string) {
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (!text || text.length > 4000) throw new Error('GEMINI_INVALID_CHAT_OUTPUT');
  return text;
}

export function isNormalizedFacialExpressionDistribution(distribution: FacialExpressionDistributionDto) {
  const values = facialExpressionLabels.map((label) => distribution[label]);
  if (Object.keys(distribution).length !== facialExpressionLabels.length ||
    values.some((value) => typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)) return false;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.abs(total - 1) <= 0.02;
}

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

  private async getCompletedChatContext(ownerId: string, sessionId: string) {
    const session = await this.prisma.practiceSession.findFirst({
      where: { id: sessionId, ownerId },
      include: {
        owner: { select: { displayName: true } },
        questionSet: { select: { title: true, mode: true, language: true } },
        answers: { include: { question: { select: { prompt: true } } }, orderBy: { updatedAt: 'asc' } },
        evaluation: { select: { status: true, score: true, feedback: true } },
      },
    });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status !== PracticeSessionStatus.COMPLETED) throw new ConflictException({ code: 'PRACTICE_NOT_COMPLETED', message: 'Post-practice chat is available after the practice session is completed' });
    if (session.evaluation?.status !== 'SUCCEEDED') throw new ConflictException({ code: 'PRACTICE_EVALUATION_NOT_READY', message: 'Post-practice chat is available after the score is ready' });
    return session;
  }

  private mapChatTurns(turns: Array<{ id: string; userMessage: string; assistantMessage: string | null; createdAt: Date }>) {
    return turns.flatMap((turn) => [
      { id: `${turn.id}:user`, role: 'user' as const, text: turn.userMessage, createdAt: turn.createdAt.toISOString() },
      ...(turn.assistantMessage ? [{ id: `${turn.id}:assistant`, role: 'assistant' as const, text: turn.assistantMessage, createdAt: turn.createdAt.toISOString() }] : []),
    ]);
  }

  private async localPracticeCoachReply(sessionId: string, ownerId: string, message: string) {
    const session = await this.getCompletedChatContext(ownerId, sessionId);
    const feedback = session.evaluation?.feedback && typeof session.evaluation.feedback === 'object' && !Array.isArray(session.evaluation.feedback)
      ? session.evaluation.feedback as Prisma.JsonObject
      : {};
    const isEnglish = session.questionSet.language === 'en';
    const summary = typeof feedback.summary === 'string'
      ? feedback.summary
      : isEnglish ? 'You completed the practice session.' : 'Bạn đã hoàn thành buổi luyện.';
    const improvements = Array.isArray(feedback.improvements) ? feedback.improvements.filter((item): item is string => typeof item === 'string') : [];
    const strengths = Array.isArray(feedback.strengths) ? feedback.strengths.filter((item): item is string => typeof item === 'string') : [];
    const focus = improvements[0]
      ? isEnglish ? ` A useful next improvement: ${improvements[0]}` : ` Điểm nên thử cải thiện tiếp theo: ${improvements[0]}`
      : '';
    const strength = strengths[0]
      ? isEnglish ? ` One observed strength: ${strengths[0]}` : ` Một điểm mạnh đã ghi nhận: ${strengths[0]}`
      : '';
    const asksForWeakness = /(cải thiện|yếu|thiếu|chưa tốt|improve|weak|better)/i.test(message);
    const nextStep = isEnglish
      ? ' For this point, choose one answer from the session and add a concrete example or outcome.'
      : ' Với câu hỏi của bạn, hãy chọn một câu trả lời trong buổi luyện và thử bổ sung ví dụ hoặc kết quả cụ thể cho mục này.';
    return `${summary}${strength}${focus}${asksForWeakness && improvements[0] ? nextStep : ''}`.slice(0, 4000);
  }

  async chatMessages(ownerId: string, sessionId: string) {
    await this.getCompletedChatContext(ownerId, sessionId);
    const thread = await this.prisma.practiceChatThread.findUnique({
      where: { sessionId },
      include: { turns: { orderBy: { createdAt: 'asc' }, take: 100 } },
    });
    return {
      sessionId,
      messages: thread ? this.mapChatTurns(thread.turns) : [],
      turns: thread?.turns.map(({ id, status, errorCode, createdAt }) => ({ id, status, errorCode, createdAt })) ?? [],
    };
  }

  async sendChatMessage(ownerId: string, sessionId: string, input: SendPracticeChatMessageDto) {
    const session = await this.getCompletedChatContext(ownerId, sessionId);
    const message = input.message.trim();
    if (!message) throw new BadRequestException({ code: 'CHAT_MESSAGE_EMPTY', message: 'Message cannot be empty' });
    const thread = await this.prisma.practiceChatThread.upsert({ where: { sessionId }, create: { sessionId, ownerId }, update: {} });
    const turnWhere = { threadId_idempotencyKey: { threadId: thread.id, idempotencyKey: input.idempotencyKey } };
    let turn = await this.prisma.practiceChatTurn.findUnique({ where: turnWhere });
    if (turn && turn.userMessage !== message) throw new ConflictException({ code: 'CHAT_IDEMPOTENCY_KEY_REUSED', message: 'An idempotency key cannot be reused for a different message' });
    if (turn?.status === PracticeChatTurnStatus.SUCCEEDED) return { ...turn, messages: this.mapChatTurns([turn]) };
    if (turn?.status === PracticeChatTurnStatus.PROCESSING) throw new ConflictException({ code: 'CHAT_TURN_PROCESSING', message: 'This message is already being processed' });
    if (turn) {
      turn = await this.prisma.practiceChatTurn.update({ where: { id: turn.id }, data: { userMessage: message, assistantMessage: null, status: PracticeChatTurnStatus.PROCESSING, errorCode: null } });
    } else {
      try {
        turn = await this.prisma.practiceChatTurn.create({ data: { threadId: thread.id, idempotencyKey: input.idempotencyKey, userMessage: message } });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        const existing = await this.prisma.practiceChatTurn.findUnique({ where: turnWhere });
        if (existing?.status === PracticeChatTurnStatus.SUCCEEDED) return { ...existing, messages: this.mapChatTurns([existing]) };
        throw new ConflictException({ code: 'CHAT_TURN_PROCESSING', message: 'This message is already being processed' });
      }
    }

    try {
      const priorTurns = await this.prisma.practiceChatTurn.findMany({
        where: { threadId: thread.id, status: PracticeChatTurnStatus.SUCCEEDED, id: { not: turn.id } },
        orderBy: { createdAt: 'desc' }, take: 10,
      });
      const userSettings = await this.prisma.userSettings.findUnique({ where: { userId: ownerId }, select: { geminiTextConsent: true, geminiTextConsentVersion: true } });
      let answer: string;
      let provider = 'local-v1';
      let model = 'local-practice-coach.v1';
      let inputTokens = 0;
      let outputTokens = 0;
      let latencyMs = 0;
      if (this.config.get<string>('AI_PROVIDER', 'local-v1') === 'gemini' && userSettings?.geminiTextConsent === true && userSettings.geminiTextConsentVersion === 'external-text-ai.v1') {
        const feedback = session.evaluation?.feedback && typeof session.evaluation.feedback === 'object' && !Array.isArray(session.evaluation.feedback)
          ? session.evaluation.feedback as Prisma.JsonObject
          : {};
        const recentAnswers = session.answers.slice(-8).map((item) => `${item.question.prompt.slice(0, 500)}\n${item.response.slice(0, 1200)}`).join('\n\n');
        const isEnglish = session.questionSet.language === 'en';
        const context = minimizePersonalData([
          isEnglish
            ? `Practice mode ${session.questionSet.mode.toLowerCase()}: ${session.questionSet.title}. Score: ${session.evaluation?.score ?? 'not available'}/100.`
            : `Buổi luyện ${session.questionSet.mode.toLowerCase()}: ${session.questionSet.title}. Điểm: ${session.evaluation?.score ?? 'chưa có'}/100.`,
          typeof feedback.summary === 'string' ? `${isEnglish ? 'Feedback' : 'Nhận xét'}: ${feedback.summary}` : '',
          `${isEnglish ? 'Recent answers' : 'Câu trả lời gần nhất'}:\n${recentAnswers}`,
        ].filter(Boolean).join('\n\n'), [session.owner.displayName]);
        const remote = await callGeminiConversation({
          instructions: `${session.questionSet.language === 'en' ? 'You are an interview and presentation coach. Reply in English.' : 'Bạn là huấn luyện viên phỏng vấn/thuyết trình bằng tiếng Việt. Hãy phản hồi bằng tiếng Việt.'} Keep replies concise, specific and supportive. Use only the practice context. Do not infer personality or emotions and do not make hiring decisions. Practice context:\n${context}`,
          history: priorTurns.reverse().map((item) => ({ user: minimizePersonalData(item.userMessage, [session.owner.displayName]), assistant: minimizePersonalData(item.assistantMessage ?? '', [session.owner.displayName]) })),
          userMessage: minimizePersonalData(message, [session.owner.displayName]),
        });
        answer = validateChatReply(remote.text);
        provider = 'gemini';
        model = remote.model;
        inputTokens = remote.inputTokens;
        outputTokens = remote.outputTokens;
        latencyMs = remote.latencyMs;
      } else {
        answer = validateChatReply(await this.localPracticeCoachReply(sessionId, ownerId, message));
      }
      const saved = await this.prisma.practiceChatTurn.update({
        where: { id: turn.id },
        data: { assistantMessage: answer, status: PracticeChatTurnStatus.SUCCEEDED, provider, model, promptVersion: provider === 'gemini' ? `practice-chat.${session.questionSet.language}.v1` : `practice-chat.local.${session.questionSet.language}.v1`, inputTokens, outputTokens, latencyMs },
      });
      await this.prisma.practiceChatThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
      return { ...saved, messages: this.mapChatTurns([saved]) };
    } catch (error) {
      await this.prisma.practiceChatTurn.update({ where: { id: turn.id }, data: { status: PracticeChatTurnStatus.FAILED, errorCode: error instanceof Error ? error.message.slice(0, 120) : 'CHAT_PROVIDER_FAILED' } }).catch(() => undefined);
      throw new ServiceUnavailableException({ code: 'PRACTICE_CHAT_UNAVAILABLE', message: 'The coaching reply could not be generated. Retry with the same idempotency key.' });
    }
  }

  async deleteChat(ownerId: string, sessionId: string) {
    await this.getCompletedChatContext(ownerId, sessionId);
    await this.prisma.practiceChatThread.deleteMany({ where: { ownerId, sessionId } });
    return { sessionId, deleted: true };
  }

  async saveCoachingSummary(ownerId: string, id: string, input: SaveCoachingSummaryDto) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id, ownerId } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.coachingIdempotencyKey === input.idempotencyKey) return this.get(ownerId, id);
    if (session.coachingIdempotencyKey && session.coachingIdempotencyKey !== input.idempotencyKey) {
      throw new ConflictException({ code: 'COACHING_SUMMARY_ALREADY_SAVED', message: 'A coaching summary has already been saved for this session' });
    }
    const supportedFeatureSet = ['realtime-coaching.v1', 'realtime-coaching.v2'].includes(input.featureSetVersion);
    const supportedModel = input.modelVersion.startsWith('on-device-coaching.v1') || input.modelVersion.startsWith('on-device-coaching.v2');
    if (!supportedFeatureSet || !supportedModel ||
      (input.facialExpressions && (input.featureSetVersion !== 'realtime-coaching.v2' || !input.modelVersion.startsWith('on-device-coaching.v2')))) {
      throw new BadRequestException({ code: 'UNSUPPORTED_COACHING_VERSION', message: 'Unsupported realtime coaching feature or model version' });
    }
    if (input.facialExpressions) {
      if (!isNormalizedFacialExpressionDistribution(input.facialExpressions.distribution)) {
        throw new BadRequestException({ code: 'INVALID_EXPRESSION_DISTRIBUTION', message: 'Facial expression distribution must total 1' });
      }
    }
    if (session.status !== PracticeSessionStatus.IN_PROGRESS) {
      throw new ConflictException({ code: 'SESSION_NOT_ACTIVE', message: 'Coaching summary can only be saved during an active session' });
    }

    const hasVoiceMetrics = Boolean(input.voice && Object.values(input.voice).some((value) => typeof value === 'number' && Number.isFinite(value)));
    const hasVisionMetrics = input.framesAnalyzed > 0 && input.confidence >= 0.25 && Boolean(input.nonVerbal || input.facialExpressions);
    const hasMetrics = hasVoiceMetrics || hasVisionMetrics;
    const coachingSummary: Prisma.InputJsonObject = {
      featureSetVersion: input.featureSetVersion,
      modelVersion: input.modelVersion,
      durationMs: input.durationMs,
      framesAnalyzed: input.framesAnalyzed,
      confidence: input.confidence,
      voice: input.voice ? { ...input.voice } : null,
      nonVerbal: input.nonVerbal ? { ...input.nonVerbal } : null,
      facialExpressions: input.facialExpressions
        ? {
            distribution: { ...input.facialExpressions.distribution },
            sampleCount: input.facialExpressions.sampleCount,
            meanConfidence: input.facialExpressions.meanConfidence,
            modelVersion: input.facialExpressions.modelVersion,
          }
        : null,
    };
    await this.prisma.practiceSession.update({
      where: { id },
      data: {
        coachingSummary,
        coachingStatus: hasMetrics ? CoachingStatus.READY : CoachingStatus.INSUFFICIENT_DATA,
        featureSetVersion: input.featureSetVersion,
        deviceModelVersion: input.modelVersion,
        coachingIdempotencyKey: input.idempotencyKey,
      },
    });
    return this.get(ownerId, id);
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
      const sectionKey = modality === 'AUDIO' ? 'voice' : 'nonVerbal';
      if (!analysis[sectionKey] || typeof analysis[sectionKey] !== 'object' || Array.isArray(analysis[sectionKey])) return null;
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
    const analysisForVoice = () => {
      const capture = [...media]
        .reverse()
        .find((item) => item.analysis && typeof item.analysis === 'object' && !Array.isArray(item.analysis) &&
          (item.analysis as Prisma.JsonObject).voice && typeof (item.analysis as Prisma.JsonObject).voice === 'object' && !Array.isArray((item.analysis as Prisma.JsonObject).voice));
      if (!capture?.analysis || typeof capture.analysis !== 'object' || Array.isArray(capture.analysis)) return null;
      const analysis = capture.analysis as Prisma.JsonObject;
      const numberOrNull = (value: Prisma.JsonValue | undefined) => typeof value === 'number' ? value : null;
      const voice = analysis.voice as Prisma.JsonObject;
      return {
        status: typeof analysis.status === 'string' ? analysis.status : 'FAILED',
        reason: typeof analysis.reason === 'string' ? analysis.reason : 'Media analysis is unavailable.',
        featureSetVersion: typeof analysis.featureSetVersion === 'string' ? analysis.featureSetVersion : 'unknown',
        confidence: numberOrNull(analysis.confidence) ?? 0,
        speakingRateWpm: numberOrNull(voice.speakingRateWpm),
        pauseRatio: numberOrNull(voice.pauseRatio),
        fillerRate: numberOrNull(voice.fillerRate),
      };
    };
    const ready = evaluation?.status === 'SUCCEEDED';
    const realtime = session.coachingSummary && typeof session.coachingSummary === 'object' && !Array.isArray(session.coachingSummary)
      ? session.coachingSummary as Prisma.JsonObject
      : null;
    const realtimeVoice = realtime?.voice && typeof realtime.voice === 'object' && !Array.isArray(realtime.voice)
      ? { status: session.coachingStatus, reason: 'Tóm tắt coaching realtime trên thiết bị', featureSetVersion: session.featureSetVersion ?? 'realtime-coaching.v1', confidence: typeof realtime.confidence === 'number' ? realtime.confidence : 0, ...(realtime.voice as Prisma.JsonObject) }
      : null;
    const realtimeNonVerbal = realtime?.nonVerbal && typeof realtime.nonVerbal === 'object' && !Array.isArray(realtime.nonVerbal)
      ? { status: session.coachingStatus, reason: 'Tóm tắt coaching realtime trên thiết bị', featureSetVersion: session.featureSetVersion ?? 'realtime-coaching.v1', confidence: typeof realtime.confidence === 'number' ? realtime.confidence : 0, ...(realtime.nonVerbal as Prisma.JsonObject) }
      : null;
    const modalityStatus = (modality: 'AUDIO' | 'VIDEO') => {
      const captures = media.filter((capture) => capture.modality === modality || (modality === 'AUDIO' && capture.modality === 'VIDEO'));
      if (!captures.length) return 'INSUFFICIENT_DATA';
      const section = modality === 'AUDIO' ? 'voice' : 'nonVerbal';
      if (captures.some((capture) => capture.analysis && typeof capture.analysis === 'object' && !Array.isArray(capture.analysis) &&
        (capture.analysis as Prisma.JsonObject).status === 'READY' &&
        (capture.analysis as Prisma.JsonObject)[section] && typeof (capture.analysis as Prisma.JsonObject)[section] === 'object' && !Array.isArray((capture.analysis as Prisma.JsonObject)[section]))) return 'READY';
      if (captures.some((capture) => ['UPLOADED', 'ANALYZING'].includes(capture.status))) return 'PENDING';
      return 'INSUFFICIENT_DATA';
    };
    return {
      sessionId: session.id,
      status: evaluation?.status === 'FAILED' ? 'FAILED' : ready ? 'READY' : 'PENDING',
      score: ready ? evaluation.score : null,
      scoreVersion: typeof feedback.scoreVersion === 'string' ? feedback.scoreVersion : null,
      coachingStatus: session.coachingStatus,
      coachingSummary: realtime,
      facialExpressions: realtime?.facialExpressions ?? null,
      dimensions: breakdown,
      strengths,
      focusAreas,
      nextActions: focusAreas.length ? focusAreas : ['Hoàn thành lượt luyện tập để nhận góp ý cá nhân hóa.'],
        modalities: {
        content: ready ? 'READY' : 'PENDING',
          voice: realtimeVoice ? (session.coachingStatus === 'READY' ? 'READY' : 'INSUFFICIENT_DATA') : modalityStatus('AUDIO'),
          nonVerbal: realtimeNonVerbal ? (session.coachingStatus === 'READY' ? 'READY' : 'INSUFFICIENT_DATA') : modalityStatus('VIDEO'),
        },
        mediaInsights: {
          voice: realtimeVoice ?? analysisForVoice() ?? analysisFor('AUDIO'),
          nonVerbal: realtimeNonVerbal ?? analysisFor('VIDEO'),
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
    if (!session.coachingSummary) {
      throw new ConflictException({ code: 'COACHING_SUMMARY_REQUIRED', message: 'Submit the on-device coaching summary before completing the session' });
    }
    await this.prisma.practiceSession.update({ where: { id }, data: { status: PracticeSessionStatus.COMPLETED, completedAt: new Date() } });
    return this.get(ownerId, id);
  }

  async cancel(ownerId: string, id: string) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id, ownerId } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status === PracticeSessionStatus.COMPLETED) {
      throw new ConflictException({ code: 'SESSION_COMPLETED', message: 'Completed sessions cannot be cancelled' });
    }
    if (session.status === PracticeSessionStatus.CANCELLED) return this.get(ownerId, id);
    await this.prisma.practiceSession.update({ where: { id }, data: { status: PracticeSessionStatus.CANCELLED } });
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
    const questionSet = await this.prisma.questionSet.findUnique({ where: { id: session.questionSetId }, select: { mode: true, language: true } });
    const aiRun = await this.prisma.aiRun.create({ data: { ownerId, practiceSessionId: id, jobName: 'session.evaluate', provider: this.config.get<string>('AI_PROVIDER', 'unset'), promptVersion: `evaluation.${questionSet?.mode.toLowerCase() ?? 'interview'}.${questionSet?.language ?? 'vi'}.v1` } });
    try {
      await this.jobs.enqueueSessionEvaluation({ sessionId: id, ownerId, evaluationId: evaluation.id, aiRunId: aiRun.id });
    } catch {
      await this.prisma.practiceEvaluation.update({ where: { id: evaluation.id }, data: { status: 'FAILED', errorCode: 'EVALUATION_QUEUE_UNAVAILABLE' } });
      throw new Error('Evaluation job could not be queued');
    }
    return this.get(ownerId, id);
  }

  async syncFacialScoringConsent(ownerId: string, enabled: boolean) {
    const evaluations = await this.prisma.practiceEvaluation.findMany({
      where: { ownerId, status: 'SUCCEEDED' },
      include: { session: { select: { id: true, status: true, featureSetVersion: true, coachingSummary: true } } },
    });
    const affected = evaluations.filter((evaluation) => {
      if (evaluation.session.status !== PracticeSessionStatus.COMPLETED || evaluation.session.featureSetVersion !== 'realtime-coaching.v2') return false;
      if (!evaluation.feedback || typeof evaluation.feedback !== 'object' || Array.isArray(evaluation.feedback)) return false;
      const feedback = evaluation.feedback as Prisma.JsonObject;
      const hasVisualScore = Array.isArray(feedback.breakdown) && feedback.breakdown.some((item) => item && typeof item === 'object' && !Array.isArray(item) && ['eye-contact', 'head-pose', 'expression-range'].includes(String((item as Prisma.JsonObject).key)));
      const summary = evaluation.session.coachingSummary && typeof evaluation.session.coachingSummary === 'object' && !Array.isArray(evaluation.session.coachingSummary)
        ? evaluation.session.coachingSummary as Prisma.JsonObject
        : {};
      const nonVerbal = summary.nonVerbal && typeof summary.nonVerbal === 'object' && !Array.isArray(summary.nonVerbal)
        ? summary.nonVerbal as Prisma.JsonObject
        : {};
      const facial = summary.facialExpressions && typeof summary.facialExpressions === 'object' && !Array.isArray(summary.facialExpressions)
        ? summary.facialExpressions as Prisma.JsonObject
        : {};
      const hasScorablePoseData = typeof summary.confidence === 'number' && summary.confidence >= 0.25 &&
        (typeof nonVerbal.eyeContactRatio === 'number' || typeof nonVerbal.headPoseStability === 'number');
      const hasScorableExpressionData = typeof facial.sampleCount === 'number' && facial.sampleCount >= 5 && typeof facial.meanConfidence === 'number' && facial.meanConfidence >= 0.55;
      return enabled ? !hasVisualScore && (hasScorablePoseData || hasScorableExpressionData) : hasVisualScore;
    });
    for (const evaluation of affected) {
      await this.prisma.practiceEvaluation.update({
        where: { id: evaluation.id },
        data: { status: 'FAILED', score: null, feedback: Prisma.JsonNull, errorCode: enabled ? 'FACIAL_SCORING_CONSENT_GRANTED' : 'FACIAL_SCORING_CONSENT_REVOKED', completedAt: null },
      });
      await this.evaluate(ownerId, evaluation.sessionId).catch(() => undefined);
    }
    return affected.length;
  }
}
