import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { CreateQuestionSetDto, GenerateQuestionSetDto } from './dto/create-question-set.dto';
import { QuestionSetsService } from './question-sets.service';

@ApiTags('question-sets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('question-sets')
export class QuestionSetsController {
  constructor(private readonly questionSets: QuestionSetsService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() input: CreateQuestionSetDto) { return this.questionSets.create(request.user.id, input); }

  @Post('generate')
  generate(@Req() request: AuthenticatedRequest, @Body() input: GenerateQuestionSetDto) { return this.questionSets.generate(request.user.id, input); }

  @Get()
  list(@Req() request: AuthenticatedRequest) { return this.questionSets.list(request.user.id); }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.questionSets.get(request.user.id, id); }

  @Post(':id/publish')
  publish(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.questionSets.publish(request.user.id, id); }
}
