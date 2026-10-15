import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { PracticeModule } from '../practice/practice.module';

@Module({ imports: [AuthModule, AuditModule, PracticeModule], controllers: [ProfileController], providers: [ProfileService] })
export class ProfileModule {}
