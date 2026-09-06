import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { MessagingService } from './messaging.service';

@ApiTags('messaging')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) { return this.messaging.list(request.user.id); }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() input: CreateConversationDto) { return this.messaging.create(request.user.id, input, request.user.roles); }

  @Get(':id/messages')
  messages(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit?: number, @Query('since') since?: string) { return this.messaging.messages(request.user.id, id, limit, since); }

  @Post(':id/messages')
  send(@Req() request: AuthenticatedRequest, @Param('id') id: string, @Body() input: SendMessageDto) { return this.messaging.send(request.user.id, id, input); }

  @Patch(':id/read')
  markRead(@Req() request: AuthenticatedRequest, @Param('id') id: string) { return this.messaging.markRead(request.user.id, id); }
}
