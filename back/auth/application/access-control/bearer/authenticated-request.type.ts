import type { Request } from 'express';
import type { AuthenticatedUser } from '../../../domain/token/authenticated-user.type.ts';

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
