import { Body, Controller, DefaultValuePipe, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { CreateOpportunityDto } from './dto/create-opportunity.dto';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateApplicationStatusDto } from './dto/update-application-status.dto';
import { MatchCvDto } from './dto/match-cv.dto';
import { UpdateOpportunityDto } from './dto/update-opportunity.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { RecruiterService } from './recruiter.service';

@ApiTags('recruiter')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('recruiter')
export class RecruiterController {
  constructor(private readonly recruiter: RecruiterService) {}

  @Post('organizations')
  createOrganization(@Req() request: AuthenticatedRequest, @Body() input: CreateOrganizationDto) {
    this.assertRecruiter(request);
    return this.recruiter.createOrganization(request.user.id, input);
  }

  @Get('organizations')
  organizations(@Req() request: AuthenticatedRequest) {
    this.assertRecruiter(request);
    return this.recruiter.organizations(request.user.id);
  }

  @Patch('organizations/:id')
  updateOrganization(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: UpdateOrganizationDto) {
    this.assertRecruiter(request);
    return this.recruiter.updateOrganization(request.user.id, id, input);
  }

  @Post('opportunities')
  createOpportunity(@Req() request: AuthenticatedRequest, @Body() input: CreateOpportunityDto) {
    this.assertRecruiter(request);
    return this.recruiter.createOpportunity(request.user.id, input);
  }

  @Get('opportunities')
  opportunities(@Req() request: AuthenticatedRequest, @Query('search') search?: string, @Query('status') status?: string) {
    this.assertRecruiter(request);
    return this.recruiter.opportunities(request.user.id, { search, status });
  }

  @Patch('opportunities/:id')
  updateOpportunity(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: UpdateOpportunityDto) {
    this.assertRecruiter(request);
    return this.recruiter.updateOpportunity(request.user.id, id, input);
  }

  @Patch('opportunities/:id/publish')
  publishOpportunity(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    this.assertRecruiter(request);
    return this.recruiter.publishOpportunity(request.user.id, id);
  }

  @Patch('opportunities/:id/close')
  closeOpportunity(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    this.assertRecruiter(request);
    return this.recruiter.closeOpportunity(request.user.id, id);
  }

  @Get('opportunities/:id/applications')
  applications(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    this.assertRecruiter(request);
    return this.recruiter.applications(request.user.id, id);
  }

  @Patch('applications/:id/status')
  updateApplicationStatus(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: UpdateApplicationStatusDto) {
    this.assertRecruiter(request);
    return this.recruiter.updateApplicationStatus(request.user.id, id, input.status);
  }

  @Post('applications/:id/invite')
  inviteToInterview(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    this.assertRecruiter(request);
    return this.recruiter.inviteToInterview(request.user.id, id);
  }

  private assertRecruiter(request: AuthenticatedRequest) {
    if (!request.user.roles.includes('RECRUITER')) throw new ForbiddenException('Recruiter role required');
  }
}

@ApiTags('opportunities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('opportunities')
export class OpportunitiesController {
  constructor(private readonly recruiter: RecruiterService) {}

  @Get()
  list(@Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number, @Query('search') search?: string) {
    return this.recruiter.publicOpportunities(limit, search);
  }

  @Get('applications/mine')
  applications(@Req() request: AuthenticatedRequest) {
    return this.recruiter.learnerApplications(request.user.id);
  }

  @Post(':id/apply')
  apply(@Req() request: AuthenticatedRequest, @Param('id') id: string) {
    return this.recruiter.apply(request.user.id, id);
  }

  @Post(':id/match-cv')
  matchCv(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: MatchCvDto) {
    return this.recruiter.matchCv(request.user.id, id, input.documentId);
  }

  @Get(':id/match-cv/:assessmentId')
  matchCvStatus(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Param('assessmentId') assessmentId: string) {
    return this.recruiter.matchCvStatus(request.user.id, id, assessmentId);
  }
}
