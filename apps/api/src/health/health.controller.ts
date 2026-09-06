import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('system')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService, private readonly jobs: JobsService) {}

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
    const [database, redis] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
      this.jobs.checkReady(),
    ]);
    const response = {
      status: database && redis ? 'ok' : 'degraded',
      service: 'interview-api',
      checks: { database, redis },
      timestamp: new Date().toISOString(),
    };
    if (response.status !== 'ok') throw new ServiceUnavailableException(response);
    return response;
  }
}
