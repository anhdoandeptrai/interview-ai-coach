import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentKind, DocumentStatus, PracticeMode, QuestionSetStatus } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { CreateQuestionSetDto, GenerateQuestionSetDto } from './dto/create-question-set.dto';

@Injectable()
export class QuestionSetsService {
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, private readonly config: ConfigService) {}

  async create(ownerId: string, input: CreateQuestionSetDto) {
    if (input.documentId) {
      const document = await this.prisma.document.findFirst({ where: { id: input.documentId, ownerId } });
      if (!document) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
      if (document.extractionStatus !== DocumentStatus.READY) throw new BadRequestException({ code: 'DOCUMENT_NOT_READY', message: 'The document must finish extraction before questions are attached' });
      this.assertDocumentKind(input.mode ?? PracticeMode.INTERVIEW, document.kind);
    }

    return this.prisma.questionSet.create({
      data: {
        ownerId,
        documentId: input.documentId,
        title: input.title.trim(),
        mode: input.mode ?? PracticeMode.INTERVIEW,
        language: input.language ?? 'vi',
        durationSeconds: input.durationSeconds ?? 900,
        questions: {
          create: input.questions.map((question, index) => ({
            prompt: question.prompt.trim(),
            category: question.category.trim(),
            difficulty: question.difficulty ?? 'MEDIUM',
            order: index,
          })),
        },
      },
      include: { questions: { orderBy: { order: 'asc' } } },
    });
  }

  async generate(ownerId: string, input: GenerateQuestionSetDto) {
    const document = await this.prisma.document.findFirst({ where: { id: input.documentId, ownerId } });
    if (!document) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    if (document.extractionStatus !== DocumentStatus.READY || !document.extractedText?.trim()) throw new BadRequestException({ code: 'DOCUMENT_NOT_READY', message: 'The document must have extracted text before generation' });
    this.assertDocumentKind(input.mode ?? PracticeMode.INTERVIEW, document.kind);
    const questionSet = await this.prisma.questionSet.create({
      data: {
        ownerId,
        documentId: document.id,
        title: input.title.trim(),
        mode: input.mode ?? PracticeMode.INTERVIEW,
        language: input.language ?? 'vi',
        durationSeconds: input.durationSeconds ?? 900,
        status: QuestionSetStatus.GENERATING,
        aiRuns: { create: { ownerId, jobName: 'question-set.generate', provider: this.config.get<string>('AI_PROVIDER', 'unset'), promptVersion: 'question-generation.v1' } },
      },
      include: { aiRuns: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    const aiRunId = questionSet.aiRuns[0]?.id;
    if (!aiRunId) throw new Error('AI run could not be created');
    try {
      await this.jobs.enqueueQuestionGeneration({ questionSetId: questionSet.id, ownerId, documentId: document.id, questionCount: input.questionCount ?? 5, mode: input.mode ?? PracticeMode.INTERVIEW, language: input.language ?? 'vi', aiRunId });
    } catch {
      await this.prisma.questionSet.update({ where: { id: questionSet.id }, data: { status: QuestionSetStatus.FAILED, generationError: 'QUESTION_GENERATION_QUEUE_UNAVAILABLE' } });
      throw new Error('Question generation job could not be queued');
    }
    return this.get(ownerId, questionSet.id);
  }

  private assertDocumentKind(mode: PracticeMode, kind: DocumentKind) {
    const expected = mode === PracticeMode.PRESENTATION
      ? DocumentKind.PRESENTATION
      : DocumentKind.CV;
    if (kind !== expected) {
      throw new BadRequestException({
        code: 'PRACTICE_DOCUMENT_KIND_MISMATCH',
        message: mode === PracticeMode.PRESENTATION
          ? 'Presentation practice requires a presentation PDF'
          : 'Interview practice requires a CV PDF',
      });
    }
  }

  list(ownerId: string) {
    return this.prisma.questionSet.findMany({ where: { ownerId }, include: { questions: { orderBy: { order: 'asc' } } }, orderBy: { createdAt: 'desc' } });
  }

  async get(ownerId: string, id: string) {
    const questionSet = await this.prisma.questionSet.findFirst({ where: { id, ownerId }, include: { questions: { orderBy: { order: 'asc' } } } });
    if (!questionSet) throw new NotFoundException({ code: 'QUESTION_SET_NOT_FOUND', message: 'Question set not found' });
    return questionSet;
  }

  async publish(ownerId: string, id: string) {
    const questionSet = await this.prisma.questionSet.findFirst({ where: { id, ownerId }, include: { questions: true } });
    if (!questionSet) throw new NotFoundException({ code: 'QUESTION_SET_NOT_FOUND', message: 'Question set not found' });
    if (questionSet.questions.length === 0) throw new BadRequestException({ code: 'QUESTION_SET_EMPTY', message: 'A question set must contain at least one question' });
    return this.prisma.questionSet.update({ where: { id }, data: { status: QuestionSetStatus.PUBLISHED }, include: { questions: { orderBy: { order: 'asc' } } } });
  }
}
