import { describe, expect, it } from 'vitest';
import { EmailAddress } from '../../domain/account/email-address.ts';
import { toUserAccount } from './to-user-account.ts';
import type { UserAccountRow } from './user-account-row.type.ts';

const row = (overrides: Partial<UserAccountRow> = {}): UserAccountRow => ({
  id: '7',
  email: 'analyst@oneprice.test',
  password_hash: 'scrypt$hash',
  role: 'data_analyst',
  ...overrides,
});

describe('toUserAccount', () => {
  it('maps a row to an account', () => {
    expect(toUserAccount(row())).toEqual({
      id: '7',
      email: EmailAddress.of('analyst@oneprice.test'),
      passwordHash: 'scrypt$hash',
      role: 'data_analyst',
    });
  });

  it('refuses a role the code does not know instead of casting it', () => {
    expect(() => toUserAccount(row({ role: 'admin' }))).toThrow(/unknown role "admin"/);
  });
});
