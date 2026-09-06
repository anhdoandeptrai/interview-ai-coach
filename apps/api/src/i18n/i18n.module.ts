import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { AdminI18nController, PublicI18nController } from './i18n.controller';
import { I18nService } from './i18n.service';

@Module({ imports: [AuthModule, AuditModule], controllers: [PublicI18nController, AdminI18nController], providers: [I18nService], exports: [I18nService] })
export class I18nModule {}
