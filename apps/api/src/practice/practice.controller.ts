import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { SaveAnswerDto } from './dto/save-answer.dto';
import { SaveCoachingSummaryDto } from './dto/save-coaching-summary.dto';
import { SendPracticeChatMessageDto } from './dto/send-practice-chat-message.dto';
import { StartSessionDto } from './dto/start-session.dto';
import { PracticeService } from './practice.service';

@ApiTags('practice')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('practice/sessions')
export class PracticeController {
  constructor(private readonly practice: PracticeService) {}

  @Post()
  start(@Req() request: AuthenticatedRequest, @Body() input: StartSessionDto) { return this.practice.start(request.user.id, input.questionSetId); }

  @Get()
  list(@Req() request: AuthenticatedRequest) { return this.practice.list(request.user.id); }

  @Get(':id/coaching')
  coaching(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.coaching(request.user.id, id); }

  @Get(':id/chat/messages')
  chatMessages(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.chatMessages(request.user.id, id); }

  @Post(':id/chat/messages')
  sendChatMessage(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: SendPracticeChatMessageDto) {
    return this.practice.sendChatMessage(request.user.id, id, input);
  }

  @Delete(':id/chat')
  deleteChat(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.deleteChat(request.user.id, id); }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.get(request.user.id, id); }

  @Post(':id/coaching-summary')
  saveCoachingSummary(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: SaveCoachingSummaryDto) {
    return this.practice.saveCoachingSummary(request.user.id, id, input);
  }

  @Put(':id/answers/:questionId')
  saveAnswer(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Param('questionId', ParseUUIDPipe) questionId: string, @Body() input: SaveAnswerDto) { return this.practice.saveAnswer(request.user.id, id, questionId, input); }

  @Post(':id/complete')
  complete(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.complete(request.user.id, id); }

  @Post(':id/cancel')
  cancel(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.cancel(request.user.id, id); }

  @Post(':id/evaluate')
  evaluate(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.practice.evaluate(request.user.id, id); }
}
