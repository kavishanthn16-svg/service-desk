import { randomBytes } from 'node:crypto';
import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { CurrentUser, Public } from './decorators';
import { AuthRequestUser } from './auth.types';
import { CSRF_COOKIE_NAME } from './auth.constants';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Issue a CSRF token for cookie-authenticated mutations' })
  csrf(@Res({ passthrough: true }) response: Response) {
    const token = randomBytes(32).toString('hex');
    response.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    return { csrfToken: token };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create an authenticated staff session' })
  login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.auth.login(dto, request.ip ?? 'unknown', response);
  }

  @Get('me')
  @ApiCookieAuth('servicedesk_session')
  @ApiOperation({ summary: 'Return the current authenticated staff profile' })
  me(@CurrentUser() user: AuthRequestUser) {
    return { user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } };
  }

  @Post('logout')
  @HttpCode(200)
  @ApiCookieAuth('servicedesk_session')
  @ApiOperation({ summary: 'Revoke the current server-side session' })
  logout(@CurrentUser() user: AuthRequestUser, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(user, response);
  }
}
