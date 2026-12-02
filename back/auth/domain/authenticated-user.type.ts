import type { Role } from './role.ts';

/** Who is calling, as proven by a valid access token. */
export type AuthenticatedUser = {
  id: string;
  role: Role;
};
