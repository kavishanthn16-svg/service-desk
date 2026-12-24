import { UserRole } from '@prisma/client';

export type AuthUser = { id: string; fullName: string; email: string; role: UserRole };
export type AuthRequestUser = AuthUser & { sessionId: string };
