import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OpportunitiesController, RecruiterController } from './recruiter.controller';
import { RecruiterService } from './recruiter.service';

@Module({ imports: [AuthModule, AuditModule, NotificationsModule], controllers: [RecruiterController, OpportunitiesController], providers: [RecruiterService] })
export class RecruiterModule {}
