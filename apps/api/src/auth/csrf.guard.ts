import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from './auth.constants';

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const origin = request.headers.origin;
    const expectedOrigin = this.config.get<string>('FRONTEND_URL', 'http://localhost:5173');
    if (origin && origin !== expectedOrigin) throw new ForbiddenException('Invalid request origin');
    const cookie = request.cookies?.[CSRF_COOKIE_NAME];
    const header = request.headers[CSRF_HEADER_NAME];
    const supplied = Array.isArray(header) ? header[0] : header;
    if (!cookie || typeof supplied !== 'string')
      throw new ForbiddenException('CSRF validation failed');
    const a = Buffer.from(cookie);
    const b = Buffer.from(supplied);
    if (a.length !== b.length || !timingSafeEqual(a, b))
      throw new ForbiddenException('CSRF validation failed');
    return true;
  }
}
