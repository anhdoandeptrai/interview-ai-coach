import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AdminAnalyticsService } from './admin-analytics.service';
import { PublicLeaderboardController } from './public-leaderboard.controller';

@Module({ imports: [AuthModule, AuditModule, NotificationsModule], controllers: [AdminAnalyticsController, PublicLeaderboardController], providers: [AdminAnalyticsService] })
export class AdminAnalyticsModule {}
