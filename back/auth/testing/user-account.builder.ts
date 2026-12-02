import { EmailAddress } from '../domain/account/email-address.ts';
import type { UserAccount } from '../domain/account/user-account.type.ts';

export const buildUserAccount = (overrides: Partial<UserAccount> = {}): UserAccount => ({
  id: '1',
  email: EmailAddress.of('manager@oneprice.test'),
  passwordHash: 'hashed:correct horse battery staple',
  role: 'pricing_manager',
  ...overrides,
});
