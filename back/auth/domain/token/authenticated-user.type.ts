import type { Role } from '../account/role.ts';

/** Who is calling, as proven by a valid access token. */
export type AuthenticatedUser = {
  id: string;
  role: Role;
};
