import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CompleteMediaDto } from './dto/complete-media.dto';
import { CreateMediaUploadDto } from './dto/create-media-upload.dto';
import { MediaService } from './media.service';

@ApiTags('media')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('practice/sessions/:sessionId/media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Param('sessionId', ParseUUIDPipe) sessionId: string, @Body() input: CreateMediaUploadDto) {
    return this.media.create(request.user.id, sessionId, input);
  }

  @Post(':captureId/complete')
  complete(@Req() request: AuthenticatedRequest, @Param('sessionId', ParseUUIDPipe) sessionId: string, @Param('captureId', ParseUUIDPipe) captureId: string, @Body() input: CompleteMediaDto) {
    return this.media.complete(request.user.id, sessionId, captureId, input);
  }

  @Get()
  list(@Req() request: AuthenticatedRequest, @Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.media.list(request.user.id, sessionId);
  }
}
