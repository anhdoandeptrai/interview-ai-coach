import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { DocumentsModule } from './documents/documents.module';
import { JobsModule } from './jobs/jobs.module';
import { ProfileModule } from './profile/profile.module';
import { PrismaModule } from './prisma/prisma.module';
import { QuestionSetsModule } from './question-sets/question-sets.module';
import { PracticeModule } from './practice/practice.module';
import { AdminAnalyticsModule } from './admin-analytics/admin-analytics.module';
import { MediaModule } from './media/media.module';
import { RecruiterModule } from './recruiter/recruiter.module';
import { MessagingModule } from './messaging/messaging.module';
import { AuditModule } from './audit/audit.module';
import { NotificationsModule } from './notifications/notifications.module';
import { I18nModule } from './i18n/i18n.module';
import { RealtimeModule } from './realtime/realtime.module';
import { productionConfig, validateEnvironment } from './config/env';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnvironment, load: [productionConfig] }),
    PrismaModule,
    HealthModule,
    AuthModule,
    DocumentsModule,
    JobsModule,
    ProfileModule,
    QuestionSetsModule,
    PracticeModule,
    AdminAnalyticsModule,
    MediaModule,
    RecruiterModule,
    MessagingModule,
    AuditModule,
    NotificationsModule,
    I18nModule,
    RealtimeModule,
  ],
})
export class AppModule {}
