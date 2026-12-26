import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentStatus } from '@prisma/client';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CompleteDocumentDto } from './dto/complete-document.dto';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { JobsService } from '../jobs/jobs.service';

@Injectable()
export class DocumentsService {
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

  async createUploadUrl(ownerId: string, input: CreateUploadUrlDto) {
    if (input.mime !== 'application/pdf') throw new BadRequestException({ code: 'UNSUPPORTED_MIME', message: 'Only PDF documents are accepted' });
    const safeFilename = input.filename.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^\.+/, '') || 'document.pdf';
    const objectKey = `users/${ownerId}/documents/${randomUUID()}-${safeFilename}`;
    const document = await this.prisma.document.create({ data: { ownerId, kind: input.kind, objectKey, filename: input.filename, mime: input.mime, size: input.size } });
    const uploadUrl = await getSignedUrl(this.publicStorage, new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, ContentType: input.mime }), { expiresIn: 900 });
    return { documentId: document.id, objectKey, uploadUrl, expiresIn: 900, status: document.extractionStatus };
  }

  async list(ownerId: string) {
    return this.prisma.document.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async complete(ownerId: string, id: string, input: CompleteDocumentDto) {
    const document = await this.prisma.document.findFirst({ where: { id, ownerId } });
    if (!document) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    if (document.extractionStatus !== DocumentStatus.UPLOADED) return document;
    const updated = await this.prisma.document.update({ where: { id: document.id }, data: { sha256: input.sha256, extractionStatus: DocumentStatus.PROCESSING } });
    try {
      await this.jobs.enqueueDocumentExtraction({ documentId: document.id, ownerId, objectKey: document.objectKey });
    } catch {
      await this.prisma.document.update({ where: { id: document.id }, data: { extractionStatus: DocumentStatus.FAILED } });
      throw new Error('Document extraction job could not be queued');
    }
    return updated;
  }

  async get(ownerId: string, id: string) {
    const document = await this.prisma.document.findFirst({ where: { id, ownerId } });
    if (!document) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    return document;
  }

  async remove(ownerId: string, id: string) {
    const document = await this.prisma.document.findFirst({ where: { id, ownerId } });
    if (!document) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    await this.storage.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: document.objectKey }));
    await this.prisma.document.delete({ where: { id: document.id } });
    return { id: document.id, deleted: true };
  }
}
