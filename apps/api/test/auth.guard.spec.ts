import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from '../src/auth/guards';

function contextWithUser(user?: { role: UserRole }) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: () => [UserRole.COORDINATOR] } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  it('allows an authenticated user with a declared role', () => {
    expect(guard.canActivate(contextWithUser({ role: UserRole.COORDINATOR }))).toBe(true);
  });

  it('rejects an authenticated user without the declared role', () => {
    expect(() => guard.canActivate(contextWithUser({ role: UserRole.TECHNICIAN }))).toThrow(
      ForbiddenException,
    );
  });

  it('rejects missing authentication before authorization', () => {
    expect(() => guard.canActivate(contextWithUser())).toThrow(UnauthorizedException);
  });
});
