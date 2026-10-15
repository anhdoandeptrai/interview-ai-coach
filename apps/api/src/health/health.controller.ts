import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('system')
@Controller('health')
export class HealthController {
  private readonly storage: S3Client;
  private readonly bucket: string;

  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService, config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET', 'interview-coach-local');
    this.storage = new S3Client({
      endpoint: config.get<string>('S3_ENDPOINT', 'http://localhost:9000'),
      region: config.get<string>('S3_REGION', 'us-east-1'),
      forcePathStyle: true,
      credentials: { accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'), secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY') },
    });
  }

  @Get()
  @ApiOkResponse({ description: 'API process is ready.' })
  getHealth() {
    return {
      status: 'ok',
      service: 'interview-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('live')
  @ApiOkResponse({ description: 'API process is alive.' })
  getLiveness() {
    return { status: 'ok', service: 'interview-api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  @ApiOkResponse({ description: 'API dependencies are ready.' })
  async getReadiness() {
    const [database, redis, storage] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
      this.jobs.checkReady(),
      this.storage.send(new HeadBucketCommand({ Bucket: this.bucket })).then(() => true).catch(() => false),
    ]);
    const response = {
      status: database && redis && storage ? 'ok' : 'degraded',
      service: 'interview-api',
      checks: { database, redis, storage },
      timestamp: new Date().toISOString(),
    };
    if (response.status !== 'ok') throw new ServiceUnavailableException(response);
    return response;
  }

  @Get('worker')
  @ApiOkResponse({ description: 'Background worker heartbeat is fresh.' })
  async getWorkerReadiness() {
    const worker = await this.jobs.checkWorkerReady();
    const response = { status: worker ? 'ok' : 'degraded', service: 'interview-worker', checks: { worker }, timestamp: new Date().toISOString() };
    if (!worker) throw new ServiceUnavailableException(response);
    return response;
  }
}
