import type { Role } from '../../shared/domain/role.ts';

/** Who is calling, as proven by a valid access token. */
export type AuthenticatedUser = {
  id: string;
  role: Role;
};
