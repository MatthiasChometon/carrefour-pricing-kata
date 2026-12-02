import type { Pool } from 'pg';
import type { Role } from '../domain/account/role.ts';
import { ScryptPasswordHasher } from '../infrastructure/password/scrypt-password-hasher.ts';

export type TestUser = { id: string; email: string; password: string; role: Role };

const hasher = new ScryptPasswordHasher();

/** Inserts a real account (real scrypt hash) so the e2e tests go through the whole login path. */
export const insertAppUser = async (
  pool: Pool,
  overrides: Partial<Omit<TestUser, 'id'>> = {},
): Promise<TestUser> => {
  const role = overrides.role ?? 'pricing_manager';
  const email = overrides.email ?? `${role}@oneprice.test`;
  const password = overrides.password ?? `${role}-password`;
  const { rows } = await pool.query<{ id: string }>(
    'insert into app_user (email, password_hash, role) values ($1, $2, $3) returning id',
    [email, await hasher.hash(password), role],
  );
  return { id: String(rows[0]?.id), email, password, role };
};

export const clearAppUsers = async (pool: Pool): Promise<void> => {
  await pool.query('truncate app_user restart identity');
};
