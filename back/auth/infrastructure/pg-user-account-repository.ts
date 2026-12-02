import type { Pool } from 'pg';
import type { Role } from '../domain/account/role.ts';
import { UserAccountRepository } from '../domain/account/user-account-repository.ts';
import type { UserAccount } from '../domain/account/user-account.type.ts';

type UserAccountRow = { id: string; email: string; password_hash: string; role: Role };

export class PgUserAccountRepository extends UserAccountRepository {
  constructor(private readonly pool: Pool) {
    super();
  }

  async findByEmail(email: string): Promise<UserAccount | undefined> {
    const { rows } = await this.pool.query<UserAccountRow>(
      'select id, email, password_hash, role from app_user where email = $1',
      [email],
    );
    const row = rows[0];
    return row === undefined
      ? undefined
      : { id: row.id, email: row.email, passwordHash: row.password_hash, role: row.role };
  }
}
