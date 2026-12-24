import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CsrfGuard } from './csrf.guard';
import { JwtAuthGuard, RolesGuard } from './guards';
import { LoginRateLimitService } from './login-rate-limit.service';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    LoginRateLimitService,
    JwtAuthGuard,
    RolesGuard,
    CsrfGuard,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, LoginRateLimitService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
