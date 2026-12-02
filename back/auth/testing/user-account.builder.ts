import type { UserAccount } from '../domain/user-account.type.ts';

export const buildUserAccount = (overrides: Partial<UserAccount> = {}): UserAccount => ({
  id: '1',
  email: 'manager@oneprice.test',
  passwordHash: 'hashed:correct horse battery staple',
  role: 'pricing_manager',
  ...overrides,
});
