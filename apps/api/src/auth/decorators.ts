import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AUTH_PUBLIC_KEY, AUTH_ROLES_KEY } from './auth.constants';
import { AuthRequestUser } from './auth.types';

export const Public = () => SetMetadata(AUTH_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(AUTH_ROLES_KEY, roles);
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthRequestUser =>
    context.switchToHttp().getRequest<{ user: AuthRequestUser }>().user,
);
