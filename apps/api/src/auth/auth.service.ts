import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import * as bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../database/prisma.service';
import { AUTH_COOKIE_NAME } from './auth.constants';
import { parseDurationMs } from './duration';
import { LoginDto } from './dto/login.dto';
import { LoginRateLimitService } from './login-rate-limit.service';
import { AuthRequestUser, AuthUser } from './auth.types';

const publicUserSelect = { id: true, fullName: true, email: true, role: true } as const;

@Injectable()
export class AuthService {
  private readonly secret: string;
  private readonly expiresIn: string;
  private readonly issuer = 'service-desk-api';
  private readonly audience = 'service-desk-web';

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly limiter: LoginRateLimitService,
  ) {
    this.secret = this.config.get<string>('JWT_SECRET') ?? '';
    this.expiresIn = this.config.get<string>('JWT_EXPIRES_IN', '8h');
    if (this.secret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  }

  async login(dto: LoginDto, ip: string, response: Response) {
    const email = dto.email.trim().toLowerCase();
    const key = `${ip}:${email}`;
    const rate = this.limiter.check(key);
    if (!rate.allowed)
      throw new HttpException('Too many login attempts', HttpStatus.TOO_MANY_REQUESTS);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const valid = user && user.isActive && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    this.limiter.clear(key);
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + parseDurationMs(this.expiresIn));
    const token = jwt.sign({ sub: user.id, sid: sessionId }, this.secret, {
      issuer: this.issuer,
      audience: this.audience,
      expiresIn: this.expiresIn as jwt.SignOptions['expiresIn'],
      algorithm: 'HS256',
    });
    await this.prisma.authSession.create({
      data: { id: sessionId, userId: user.id, tokenHash: this.hashToken(token), expiresAt },
    });
    response.cookie(AUTH_COOKIE_NAME, token, { ...this.cookieOptions(), expires: expiresAt });
    return { user: this.toUser(user), expiresAt: expiresAt.toISOString() };
  }

  async validateToken(token: string): Promise<AuthRequestUser> {
    let payload: { sub?: string; sid?: string };
    try {
      payload = jwt.verify(token, this.secret, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ['HS256'],
      }) as { sub?: string; sid?: string };
    } catch {
      throw new UnauthorizedException('Invalid session');
    }
    if (!payload.sub || !payload.sid) throw new UnauthorizedException('Invalid session');
    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { ...publicUserSelect, isActive: true } } },
    });
    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.user.isActive ||
      !this.safeHashEquals(session.tokenHash, this.hashToken(token))
    )
      throw new UnauthorizedException('Invalid session');
    return { ...this.toUser(session.user), sessionId: session.id };
  }

  async logout(user: AuthRequestUser, response: Response) {
    await this.prisma.authSession.updateMany({
      where: { id: user.sessionId, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    response.clearCookie(AUTH_COOKIE_NAME, this.cookieOptions());
    return { message: 'Logged out' };
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      path: '/',
    };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private safeHashEquals(left: string, right: string) {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private toUser(user: { id: string; fullName: string; email: string; role: UserRole }): AuthUser {
    return { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
  }
}
