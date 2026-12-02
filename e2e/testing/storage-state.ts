import { join } from 'node:path';
import type { Role } from './demo-users.ts';

/** Cookies of a signed-in browser per role, written by specs/access/auth.setup.ts and reused by specs. */
export const storageStatePath = (role: Role): string =>
  join(import.meta.dirname, '..', '.auth', `${role}.json`);
