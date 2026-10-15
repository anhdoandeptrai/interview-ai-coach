import { Body, Controller, DefaultValuePipe, ForbiddenException, Get, Header, ParseIntPipe, Patch, Param, Query, Req, UseGuards } from '@nestjs/common';
import { OrganizationStatus } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { AdminAnalyticsService } from './admin-analytics.service';
import { UpdateOrganizationStatusDto } from './dto/update-organization-status.dto';

@ApiTags('admin-analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  @Get('overview')
  overview(@Req() request: AuthenticatedRequest) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.overview();
  }

  @Get('activity')
  activity(@Req() request: AuthenticatedRequest, @Query('days', new DefaultValuePipe(30), ParseIntPipe) days?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.activity(days);
  }

  @Get('overview/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interview-ai-overview.csv"')
  exportOverview(@Req() request: AuthenticatedRequest, @Query('days', new DefaultValuePipe(30), ParseIntPipe) days?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.exportOverviewCsv(days);
  }

  @Get('learners')
  learners(
    @Req() request: AuthenticatedRequest,
    @Query('search') search?: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number,
  ) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.learners(search, limit);
  }

  @Get('learners/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interview-ai-learners.csv"')
  exportLearners(@Req() request: AuthenticatedRequest, @Query('search') search?: string, @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.exportLearnersCsv(search, limit);
  }

  @Get('ai-dataset/export')
  @Header('Content-Type', 'application/x-ndjson; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interview-ai-research-v1.ndjson"')
  exportResearchDataset(@Req() request: AuthenticatedRequest, @Query('limit', new DefaultValuePipe(5000), ParseIntPipe) limit?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.exportResearchDataset(request.user.id, limit);
  }

  @Get('ai-dataset/media-label-queue')
  @Header('Content-Type', 'application/x-ndjson; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interview-ai-media-label-queue.ndjson"')
  exportMediaLabelQueue(@Req() request: AuthenticatedRequest, @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.exportMediaLabelQueue(request.user.id, limit);
  }

  @Get('leaderboard')
  leaderboard(
    @Req() request: AuthenticatedRequest,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit?: number,
  ) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.analytics.leaderboard(limit);
  }

  @Get('organizations')
  organizations(@Req() request: AuthenticatedRequest, @Query('status') status?: OrganizationStatus, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number) {
    this.assertAdmin(request);
    return this.analytics.organizations(status, limit);
  }

  @Patch('organizations/:id/status')
  updateOrganizationStatus(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: UpdateOrganizationStatusDto) {
    this.assertAdmin(request);
    return this.analytics.updateOrganizationStatus(request.user.id, id, input.status);
  }

  private assertAdmin(request: AuthenticatedRequest) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
  }
}
