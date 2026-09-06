import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

@Module({ imports: [AuthModule, JobsModule], controllers: [MediaController], providers: [MediaService] })
export class MediaModule {}
