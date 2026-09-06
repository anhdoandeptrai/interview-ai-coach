import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { ProfileService } from './profile.service';

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('me')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Patch()
  updateProfile(@Req() request: AuthenticatedRequest, @Body() input: UpdateProfileDto) { return this.profile.updateProfile(request.user.id, input); }

  @Get('settings')
  getSettings(@Req() request: AuthenticatedRequest) { return this.profile.getSettings(request.user.id); }

  @Patch('settings')
  updateSettings(@Req() request: AuthenticatedRequest, @Body() input: UpdateSettingsDto) { return this.profile.updateSettings(request.user.id, input); }
}
