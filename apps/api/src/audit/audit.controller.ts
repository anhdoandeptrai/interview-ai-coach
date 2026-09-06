import { Controller, DefaultValuePipe, ForbiddenException, Get, Header, ParseIntPipe, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { AuditService } from './audit.service';

@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query('action') action?: string, @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.audit.list(limit, action);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interview-ai-audit.csv"')
  async export(@Req() request: AuthenticatedRequest, @Query('action') action?: string, @Query('limit', new DefaultValuePipe(200), ParseIntPipe) limit?: number) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
    return this.audit.exportCsv(limit, action);
  }
}
