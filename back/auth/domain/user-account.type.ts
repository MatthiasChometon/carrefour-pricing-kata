import type { Role } from '../../shared/domain/role.ts';

export type UserAccount = {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
};
