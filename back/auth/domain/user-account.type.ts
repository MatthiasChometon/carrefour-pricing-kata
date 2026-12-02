import type { Role } from './role.ts';

export type UserAccount = {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
};
