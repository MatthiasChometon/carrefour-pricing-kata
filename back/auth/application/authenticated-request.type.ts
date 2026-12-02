import type { Request } from 'express';
import type { AuthenticatedUser } from '../domain/authenticated-user.type.ts';

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
