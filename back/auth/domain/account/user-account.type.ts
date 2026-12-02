import type { EmailAddress } from './email-address.ts';
import type { Role } from './role.ts';

export type UserAccount = {
  id: string;
  email: EmailAddress;
  passwordHash: string;
  role: Role;
};
