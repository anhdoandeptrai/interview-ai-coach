import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthenticatedRequest } from './types/authenticated-request';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly config: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Authentication required');

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; displayName: string; roles: string[] }>(
        header.slice('Bearer '.length),
        { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET') },
      );
      request.user = { id: payload.sub, email: payload.email, displayName: payload.displayName, roles: payload.roles ?? [] };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
