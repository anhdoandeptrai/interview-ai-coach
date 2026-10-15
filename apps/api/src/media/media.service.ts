import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaCaptureStatus, PracticeSessionStatus } from '@prisma/client';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { CompleteMediaDto } from './dto/complete-media.dto';
import { CreateMediaUploadDto } from './dto/create-media-upload.dto';

@Injectable()
export class MediaService {
  private readonly storage: S3Client;
  private readonly publicStorage: S3Client;
  private readonly bucket: string;

  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET', 'interview-coach-local');
    const endpoint = config.get<string>('S3_ENDPOINT', 'http://localhost:9000');
    this.storage = new S3Client({
      endpoint,
      region: config.get<string>('S3_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: { accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'), secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY') },
    });
    this.publicStorage = new S3Client({
      endpoint: config.get<string>('S3_PUBLIC_ENDPOINT', endpoint),
      region: config.get<string>('S3_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: { accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'), secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY') },
    });
  }

  async create(ownerId: string, sessionId: string, input: CreateMediaUploadDto) {
    const session = await this.prisma.practiceSession.findFirst({ where: { id: sessionId, ownerId } });
    if (!session) throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Practice session not found' });
    if (session.status !== PracticeSessionStatus.IN_PROGRESS) throw new ConflictException({ code: 'SESSION_NOT_ACTIVE', message: 'Media can only be captured during an active session' });
    const objectKey = `users/${ownerId}/sessions/${sessionId}/media/${randomUUID()}`;
    const capture = await this.prisma.mediaCapture.create({ data: { ownerId, sessionId, modality: input.modality, objectKey, mime: input.mime, size: input.size, consentVersion: input.consentVersion, consentedAt: new Date(), retainRawMedia: input.retainRawMedia } });
    const uploadUrl = await getSignedUrl(this.publicStorage, new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, ContentType: input.mime }), { expiresIn: 900 });
    return { captureId: capture.id, uploadUrl, expiresIn: 900, status: capture.status, modality: capture.modality, consentVersion: capture.consentVersion };
  }

  async complete(ownerId: string, sessionId: string, captureId: string, input: CompleteMediaDto) {
    const capture = await this.prisma.mediaCapture.findFirst({ where: { id: captureId, sessionId, ownerId } });
    if (!capture) throw new NotFoundException({ code: 'MEDIA_CAPTURE_NOT_FOUND', message: 'Media capture not found' });
    if (capture.status !== MediaCaptureStatus.UPLOADING) return capture;
    const updated = await this.prisma.mediaCapture.update({ where: { id: capture.id }, data: { sha256: input.sha256, status: MediaCaptureStatus.ANALYZING } });
    try {
      await this.jobs.enqueueMediaAnalysis({ captureId: capture.id, ownerId, sessionId });
    } catch {
      await this.prisma.mediaCapture.update({ where: { id: capture.id }, data: { status: MediaCaptureStatus.FAILED, analysis: { code: 'MEDIA_ANALYSIS_QUEUE_UNAVAILABLE' } } });
      throw new Error('Media analysis job could not be queued');
    }
    return updated;
  }

  list(ownerId: string, sessionId: string) {
    return this.prisma.mediaCapture.findMany({ where: { ownerId, sessionId }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, sessionId: true, modality: true, mime: true, size: true, status: true, consentVersion: true, consentedAt: true, retainRawMedia: true, analysis: true, createdAt: true, updatedAt: true } });
  }
}
