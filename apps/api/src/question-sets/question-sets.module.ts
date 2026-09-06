import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { QuestionSetsController } from './question-sets.controller';
import { QuestionSetsService } from './question-sets.service';

@Module({ imports: [AuthModule], controllers: [QuestionSetsController], providers: [QuestionSetsService], exports: [QuestionSetsService] })
export class QuestionSetsModule {}
