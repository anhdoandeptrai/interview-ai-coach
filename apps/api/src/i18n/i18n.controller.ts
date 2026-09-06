import { Body, Controller, Delete, ForbiddenException, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { ImportCatalogDto } from './dto/import-catalog.dto';
import { I18nService } from './i18n.service';

@ApiTags('i18n')
@Controller('i18n')
export class PublicI18nController {
  constructor(private readonly i18n: I18nService) {}

  @Get('catalog')
  catalog(@Query('locale') locale?: string) {
    return this.i18n.catalog(locale);
  }
}

@ApiTags('admin-i18n')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/i18n')
export class AdminI18nController {
  constructor(private readonly i18n: I18nService) {}

  @Get('catalogs')
  list(@Req() request: AuthenticatedRequest) { this.assertAdmin(request); return this.i18n.list(); }

  @Get('catalogs/:locale')
  catalog(@Req() request: AuthenticatedRequest, @Param('locale') locale: string) { this.assertAdmin(request); return this.i18n.catalog(locale); }

  @Post('catalogs/import')
  importCatalog(@Req() request: AuthenticatedRequest, @Body() input: ImportCatalogDto) {
    this.assertAdmin(request);
    return this.i18n.importCatalog(request.user.id, input);
  }

  @Delete('catalogs/:locale')
  remove(@Req() request: AuthenticatedRequest, @Param('locale') locale: string) { this.assertAdmin(request); return this.i18n.remove(request.user.id, locale); }

  private assertAdmin(request: AuthenticatedRequest) {
    if (!request.user.roles.includes('UNIVERSITY_ADMIN')) throw new ForbiddenException('University admin role required');
  }
}
