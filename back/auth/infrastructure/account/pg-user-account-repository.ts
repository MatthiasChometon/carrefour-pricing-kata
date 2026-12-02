import type { Pool } from 'pg';
import type { EmailAddress } from '../../domain/account/email-address.ts';
import { UserAccountRepository } from '../../domain/account/user-account-repository.ts';
import type { UserAccount } from '../../domain/account/user-account.type.ts';
import { toUserAccount } from './to-user-account.ts';
import type { UserAccountRow } from './user-account-row.type.ts';

export class PgUserAccountRepository extends UserAccountRepository {
  constructor(private readonly pool: Pool) {
    super();
  }

  async findByEmail(email: EmailAddress): Promise<UserAccount | undefined> {
    const { rows } = await this.pool.query<UserAccountRow>(
      'select id, email, password_hash, role from app_user where email = $1',
      [email.value],
    );
    const row = rows[0];
    return row === undefined ? undefined : toUserAccount(row);
  }
}
