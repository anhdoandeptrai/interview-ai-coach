import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RoleName, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException({ code: 'EMAIL_ALREADY_EXISTS', message: 'Email is already registered' });

    const user = await this.prisma.user.create({
      data: {
        email,
        displayName: input.displayName.trim(),
        passwordHash: await argon2.hash(input.password),
        roles: { create: [{ role: input.role === 'RECRUITER' ? RoleName.RECRUITER : RoleName.LEARNER }] },
      },
      include: { roles: true },
    });
    return { id: user.id, email: user.email, displayName: user.displayName, roles: user.roles.map((role) => role.role), emailVerified: false };
  }

  async login(input: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() }, include: { roles: true } });
    if (!user || user.status !== UserStatus.ACTIVE || !(await argon2.verify(user.passwordHash, input.password))) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' });
    }
    return this.issueSession(user);
  }

  async refresh(input: RefreshDto) {
    const tokenHash = this.hashToken(input.refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({ where: { tokenHash }, include: { user: { include: { roles: true } } } });
    if (!stored || stored.revokedAt || stored.expiresAt <= new Date() || stored.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException({ code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid or expired' });
    }

    const revoked = await this.prisma.refreshToken.updateMany({ where: { id: stored.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (revoked.count !== 1) {
      throw new UnauthorizedException({ code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid or expired' });
    }
    return this.issueSession(stored.user);
  }

  async logout(input: RefreshDto) {
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: this.hashToken(input.refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { roles: true } });
    if (!user || user.status !== UserStatus.ACTIVE) throw new UnauthorizedException('User is not available');
    return { id: user.id, email: user.email, displayName: user.displayName, phone: user.phone, bio: user.bio, avatarObjectKey: user.avatarObjectKey, roles: user.roles.map((role) => role.role), emailVerified: Boolean(user.emailVerifiedAt) };
  }

  private async issueSession(user: { id: string; email: string; displayName: string; roles: { role: RoleName }[] }) {
    const roles = user.roles.map((role) => role.role);
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, displayName: user.displayName, roles });
    const refreshToken = randomBytes(48).toString('base64url');
    const refreshDays = Number.parseInt(this.config.get<string>('JWT_REFRESH_DAYS', '30'), 10);
    await this.prisma.refreshToken.create({ data: { userId: user.id, tokenHash: this.hashToken(refreshToken), expiresAt: new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000), device: 'api' } });
    return { accessToken, refreshToken, user: { id: user.id, email: user.email, displayName: user.displayName, roles } };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
