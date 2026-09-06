import 'dotenv/config';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AiRunStatus, DocumentStatus, MediaCaptureStatus, NotificationType, PrismaClient, PracticeMode, QuestionSetStatus } from '@prisma/client';
import { Job, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { generateQuestions } from './ai/provider';
import { evaluateAnswers } from './ai/evaluation-provider';
import { analyzeMedia } from './ai/media-analysis-provider';

const queueName = 'interview-jobs';
const prisma = new PrismaClient();
const redis = new IORedis(process.env.REDIS_URL ?? 'redis://localhost:6379', { maxRetriesPerRequest: null });
const bucket = process.env.S3_BUCKET ?? 'interview-coach-local';
const storage = new S3Client({
  endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
  region: process.env.S3_REGION ?? 'us-east-1',
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? 'local-access', secretAccessKey: process.env.S3_SECRET_KEY ?? 'local-secret' },
});

type DocumentExtractionJob = { documentId: string; ownerId: string; objectKey: string };
type QuestionGenerationJob = { questionSetId: string; ownerId: string; documentId: string; questionCount: number; mode: PracticeMode; language: string; aiRunId: string };
type SessionEvaluationJob = { sessionId: string; ownerId: string; evaluationId: string; aiRunId: string };
type MediaAnalysisJob = { captureId: string; ownerId: string; sessionId: string };

async function bodyToBuffer(body: unknown, maxBytes = Number.POSITIVE_INFINITY): Promise<Buffer> {
  if (!body || typeof body !== 'object' || !(Symbol.asyncIterator in body)) throw new Error('Object storage returned an empty body');
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    const next = Buffer.from(chunk);
    total += next.length;
    if (total > maxBytes) throw new Error('Object storage body exceeded the analysis limit');
    chunks.push(next);
  }
  return Buffer.concat(chunks);
}

const worker = new Worker<DocumentExtractionJob>(queueName, async (job: Job<DocumentExtractionJob>) => {
  if (job.name === 'session.evaluate') {
    const data = job.data as unknown as SessionEvaluationJob;
    await prisma.aiRun.update({ where: { id: data.aiRunId }, data: { status: AiRunStatus.RUNNING, startedAt: new Date(), errorCode: null } });
    await prisma.practiceEvaluation.update({ where: { id: data.evaluationId }, data: { status: 'RUNNING', errorCode: null } });
    const session = await prisma.practiceSession.findFirst({ where: { id: data.sessionId, ownerId: data.ownerId }, include: { questionSet: { select: { language: true } }, answers: { include: { question: true }, orderBy: { updatedAt: 'asc' } } } });
    if (!session) throw new Error('Practice session is unavailable for evaluation');
    const started = Date.now();
    const result = await evaluateAnswers(session.answers.map((answer) => ({ prompt: answer.question.prompt, response: answer.response })), session.questionSet.language);
    await prisma.$transaction(async (tx) => {
      await tx.practiceEvaluation.update({ where: { id: data.evaluationId }, data: { status: 'SUCCEEDED', score: result.score, feedback: { provider: result.provider, modelVersion: result.model, scoreVersion: result.scoreVersion, breakdown: result.breakdown, summary: result.summary, strengths: result.strengths, improvements: result.improvements }, completedAt: new Date() } });
      await tx.aiRun.update({ where: { id: data.aiRunId }, data: { status: AiRunStatus.SUCCEEDED, provider: result.provider, model: result.model, promptVersion: result.promptVersion, inputTokens: result.inputTokens, outputTokens: result.outputTokens, estimatedCostMicros: result.estimatedCostMicros, latencyMs: Date.now() - started, completedAt: new Date() } });
    });
    const isVietnamese = session.questionSet.language.toLowerCase().startsWith('vi');
    await prisma.notification.create({ data: { userId: data.ownerId, type: NotificationType.SYSTEM, title: isVietnamese ? 'Đã có điểm luyện tập' : 'Your practice score is ready', body: isVietnamese ? `AI đã hoàn tất đánh giá với điểm ${result.score}/100.` : `Your AI evaluation finished with a score of ${result.score}/100.`, data: { sessionId: data.sessionId, evaluationId: data.evaluationId, score: result.score, language: isVietnamese ? 'vi' : 'en' } } });
    await prisma.auditLog.create({ data: { actorId: data.ownerId, action: 'ai.evaluation.completed', target: data.sessionId, result: 'SUCCESS', metadata: { evaluationId: data.evaluationId, score: result.score, scoreVersion: result.scoreVersion } } });
    console.log(JSON.stringify({ event: 'session.evaluated', sessionId: data.sessionId, score: result.score }));
    return;
  }
  if (job.name === 'media.analyze') {
    const data = job.data as unknown as MediaAnalysisJob;
    const capture = await prisma.mediaCapture.findFirst({ where: { id: data.captureId, ownerId: data.ownerId, sessionId: data.sessionId } });
    if (!capture) throw new Error('Media capture is unavailable for analysis');
    const analyzer = process.env.MEDIA_ANALYZER ?? 'local-heuristic-v1';
    let mediaBuffer: Buffer | undefined;
    let mediaUrl: string | undefined;
    if (analyzer === 'local-heuristic-v1' && capture.size <= Number(process.env.MEDIA_ANALYSIS_MAX_BYTES ?? 25 * 1024 * 1024)) {
      const object = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: capture.objectKey }));
      mediaBuffer = await bodyToBuffer(object.Body, Number(process.env.MEDIA_ANALYSIS_MAX_BYTES ?? 25 * 1024 * 1024));
    }
    if (analyzer === 'json-http') {
      mediaUrl = await getSignedUrl(storage, new GetObjectCommand({ Bucket: bucket, Key: capture.objectKey }), { expiresIn: 900 });
    }
    const analysis = await analyzeMedia({ modality: capture.modality, mime: capture.mime, size: capture.size, objectKey: capture.objectKey, consentVersion: capture.consentVersion, buffer: mediaBuffer, mediaUrl });
    await prisma.mediaCapture.update({
      where: { id: capture.id },
      data: {
        status: MediaCaptureStatus.ANALYZED,
        analysis: { ...analysis, modality: capture.modality },
      },
    });
    console.log(JSON.stringify({ event: 'media.analyzed', captureId: data.captureId, status: analysis.status, provider: analysis.provider, modelVersion: analysis.modelVersion }));
    return;
  }
  if (job.name === 'question-set.generate') {
    const data = job.data as unknown as QuestionGenerationJob;
    await prisma.aiRun.update({ where: { id: data.aiRunId }, data: { status: AiRunStatus.RUNNING, startedAt: new Date(), errorCode: null } });
    const document = await prisma.document.findFirst({ where: { id: data.documentId, ownerId: data.ownerId } });
    if (!document?.extractedText) throw new Error('Document text is unavailable for question generation');
    const started = Date.now();
    const result = await generateQuestions(document.extractedText, data.questionCount, data.mode, data.language);
    const questions = result.questions;
    await prisma.$transaction(async (tx) => {
      await tx.question.deleteMany({ where: { questionSetId: data.questionSetId } });
      await tx.questionSet.update({
        where: { id: data.questionSetId },
        data: {
          status: QuestionSetStatus.READY,
          generationError: null,
          generatedAt: new Date(),
          questions: { create: questions.map((question, order) => ({ ...question, order })) },
        },
      });
      await tx.aiRun.update({ where: { id: data.aiRunId }, data: { status: AiRunStatus.SUCCEEDED, provider: result.provider, model: result.model, promptVersion: result.promptVersion, inputTokens: result.inputTokens, outputTokens: result.outputTokens, estimatedCostMicros: result.estimatedCostMicros, latencyMs: Date.now() - started, completedAt: new Date() } });
    });
    const isVietnamese = data.language.toLowerCase().startsWith('vi');
    await prisma.notification.create({ data: { userId: data.ownerId, type: NotificationType.PRACTICE_READY, title: isVietnamese ? 'Phòng luyện tập đã sẵn sàng' : 'Practice room ready', body: isVietnamese ? 'AI coach đã chuẩn bị xong phòng luyện tập mới cho bạn.' : 'Your AI coach has prepared a new practice room.', data: { questionSetId: data.questionSetId, mode: data.mode, questionCount: questions.length, language: isVietnamese ? 'vi' : 'en' } } });
    await prisma.auditLog.create({ data: { actorId: data.ownerId, action: 'ai.question_set.completed', target: data.questionSetId, result: 'SUCCESS', metadata: { mode: data.mode, language: data.language, questionCount: questions.length, promptVersion: result.promptVersion } } });
    console.log(JSON.stringify({ event: 'question-set.generated', questionSetId: data.questionSetId, questions: questions.length }));
    return;
  }
  if (job.name !== 'document.extract') return;
  const object = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: job.data.objectKey }));
  const buffer = await bodyToBuffer(object.Body);
  const pdfDocument = await getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const page = await pdfDocument.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
  }
  const extractedText = pages.join('\n').trim();
  await prisma.document.update({ where: { id: job.data.documentId }, data: { extractedText, extractionStatus: DocumentStatus.READY } });
  console.log(JSON.stringify({ event: 'document.extracted', documentId: job.data.documentId, pages: pdfDocument.numPages, chars: extractedText.length }));
}, { connection: redis, concurrency: 2 });

worker.on('failed', async (job, error) => {
  if (!job) return;
  const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
  if (finalAttempt && job.name === 'document.extract') await prisma.document.update({ where: { id: job.data.documentId }, data: { extractionStatus: DocumentStatus.FAILED } }).catch(() => undefined);
  if (finalAttempt && job.name === 'question-set.generate') await prisma.questionSet.update({ where: { id: (job.data as unknown as QuestionGenerationJob).questionSetId }, data: { status: QuestionSetStatus.FAILED, generationError: error.message.slice(0, 500) } }).catch(() => undefined);
  if (job.name === 'question-set.generate') await prisma.aiRun.update({ where: { id: (job.data as unknown as QuestionGenerationJob).aiRunId }, data: finalAttempt ? { status: AiRunStatus.FAILED, errorCode: error.message.slice(0, 120), completedAt: new Date() } : { status: AiRunStatus.QUEUED, errorCode: error.message.slice(0, 120) } }).catch(() => undefined);
  if (job.name === 'session.evaluate') await prisma.practiceEvaluation.update({ where: { id: (job.data as unknown as SessionEvaluationJob).evaluationId }, data: finalAttempt ? { status: 'FAILED', errorCode: error.message.slice(0, 500) } : { status: 'QUEUED', errorCode: error.message.slice(0, 500) } }).catch(() => undefined);
  if (job.name === 'session.evaluate') await prisma.aiRun.update({ where: { id: (job.data as unknown as SessionEvaluationJob).aiRunId }, data: finalAttempt ? { status: AiRunStatus.FAILED, errorCode: error.message.slice(0, 120), completedAt: new Date() } : { status: AiRunStatus.QUEUED, errorCode: error.message.slice(0, 120) } }).catch(() => undefined);
  if (job.name === 'media.analyze') await prisma.mediaCapture.update({ where: { id: (job.data as unknown as MediaAnalysisJob).captureId }, data: finalAttempt ? { status: MediaCaptureStatus.FAILED, analysis: { status: 'FAILED', reason: error.message.slice(0, 300), featureSetVersion: 'capture-quality.v1', confidence: 0, provider: process.env.MEDIA_ANALYZER ?? 'local-heuristic-v1', modelVersion: 'unknown', voice: null, nonVerbal: null } } : { status: MediaCaptureStatus.ANALYZING } }).catch(() => undefined);
  console.error(JSON.stringify({ event: `${job.name}.failed`, documentId: (job.data as unknown as { documentId?: string }).documentId, questionSetId: (job.data as unknown as { questionSetId?: string }).questionSetId, finalAttempt, error: error.message }));
});

console.log(`Interview worker listening on ${queueName}`);

async function shutdown() {
  await worker.close();
  await prisma.$disconnect();
  await redis.quit();
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
