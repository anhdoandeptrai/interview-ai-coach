import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CompleteDocumentDto } from './dto/complete-document.dto';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { DocumentsService } from './documents.service';

@ApiTags('documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest) {
    return this.documents.list(request.user.id);
  }

  @Post('upload-url')
  createUploadUrl(@Req() request: AuthenticatedRequest, @Body() input: CreateUploadUrlDto) {
    return this.documents.createUploadUrl(request.user.id, input);
  }

  @Post(':id/complete')
  complete(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: CompleteDocumentDto) {
    return this.documents.complete(request.user.id, id, input);
  }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.documents.get(request.user.id, id);
  }

  @Delete(':id')
  remove(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.documents.remove(request.user.id, id);
  }
}
