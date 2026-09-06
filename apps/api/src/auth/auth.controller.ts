import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() input: RegisterDto) { return this.auth.register(input); }

  @Post('login')
  login(@Body() input: LoginDto) { return this.auth.login(input); }

  @Post('refresh')
  refresh(@Body() input: RefreshDto) { return this.auth.refresh(input); }

  @Post('logout')
  logout(@Body() input: RefreshDto) { return this.auth.logout(input); }
}
