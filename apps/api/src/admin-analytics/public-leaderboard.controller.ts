import { Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminAnalyticsService } from './admin-analytics.service';

@ApiTags('leaderboard')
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
