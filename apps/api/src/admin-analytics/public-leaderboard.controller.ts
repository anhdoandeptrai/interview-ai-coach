import { Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminAnalyticsService } from './admin-analytics.service';

@ApiTags('leaderboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('leaderboard')
export class PublicLeaderboardController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  @Get()
  leaderboard(@Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number, @Query('search') search?: string) {
    return this.analytics.publicLeaderboard(limit, search?.trim() || undefined);
  }

  @Get(':id')
  profile(@Param('id', ParseUUIDPipe) id: string) {
    return this.analytics.publicLearnerProfile(id);
  }
}
