import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PracticeMode } from '@prisma/client';
import { Job, Queue } from 'bullmq';
import IORedis from 'ioredis';

export const INTERVIEW_QUEUE = 'interview-jobs';
export const DOCUMENT_EXTRACTION_JOB = 'document.extract';
export const QUESTION_GENERATION_JOB = 'question-set.generate';
export const SESSION_EVALUATION_JOB = 'session.evaluate';
export const MEDIA_ANALYSIS_JOB = 'media.analyze';
export const CV_MATCH_JOB = 'cv.match';
export const WORKER_HEARTBEAT_KEY = 'interview:worker:heartbeat';

export type DocumentExtractionJob = {
  documentId: string;
  ownerId: string;
  objectKey: string;
};

export type QuestionGenerationJob = {
  questionSetId: string;
  ownerId: string;
  documentId: string;
  questionCount: number;
  mode: PracticeMode;
  language: string;
  aiRunId: string;
};

export type SessionEvaluationJob = {
  sessionId: string;
  ownerId: string;
  evaluationId: string;
  aiRunId: string;
};

export type MediaAnalysisJob = {
  captureId: string;
  ownerId: string;
  sessionId: string;
};

export type CvMatchJob = { assessmentId: string; ownerId: string; documentId: string; opportunityId: string };

@Injectable()
export class JobsService implements OnModuleDestroy {
  private readonly connection: IORedis;
  private readonly queue: Queue;

  constructor(config: ConfigService) {
    this.connection = new IORedis(config.get<string>('REDIS_URL', 'redis://localhost:6379'), { maxRetriesPerRequest: null });
    this.queue = new Queue(INTERVIEW_QUEUE, { connection: this.connection });
  }

  enqueueDocumentExtraction(data: DocumentExtractionJob): Promise<Job<DocumentExtractionJob>> {
    return this.queue.add(DOCUMENT_EXTRACTION_JOB, data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }

  enqueueQuestionGeneration(data: QuestionGenerationJob): Promise<Job<QuestionGenerationJob>> {
    return this.queue.add(QUESTION_GENERATION_JOB, data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }

  enqueueSessionEvaluation(data: SessionEvaluationJob): Promise<Job<SessionEvaluationJob>> {
    return this.queue.add(SESSION_EVALUATION_JOB, data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }

  enqueueMediaAnalysis(data: MediaAnalysisJob): Promise<Job<MediaAnalysisJob>> {
    return this.queue.add(MEDIA_ANALYSIS_JOB, data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }

  enqueueCvMatch(data: CvMatchJob, attemptKey: string): Promise<Job<CvMatchJob>> {
    return this.queue.add(CV_MATCH_JOB, data, {
      jobId: `cv-match-${data.assessmentId}-${attemptKey}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: true,
    });
  }

  async checkReady(): Promise<boolean> {
    try {
      return (await this.connection.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async checkWorkerReady(): Promise<boolean> {
    try {
      return Boolean(await this.connection.get(WORKER_HEARTBEAT_KEY));
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    await this.queue.close();
    await this.connection.quit();
  }
}
