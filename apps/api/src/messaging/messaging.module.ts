import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';

@Module({ imports: [AuthModule, AuditModule, NotificationsModule], controllers: [MessagingController], providers: [MessagingService] })
export class MessagingModule {}
