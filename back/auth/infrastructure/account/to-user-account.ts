import { EmailAddress } from '../../domain/account/email-address.ts';
import { isRole } from '../../domain/account/role.ts';
import type { UserAccount } from '../../domain/account/user-account.type.ts';
import type { UserAccountRow } from './user-account-row.type.ts';

/**
 * A role the code does not know would grant nothing, or the wrong thing, once in a token: the row
 * is refused loudly (a 500 the error reporter sees) rather than cast.
 */
export const toUserAccount = (row: UserAccountRow): UserAccount => {
  if (!isRole(row.role)) {
    throw new Error(`app_user ${row.id} has the unknown role "${row.role}".`);
  }
  return {
    id: row.id,
    email: EmailAddress.of(row.email),
    passwordHash: row.password_hash,
    role: row.role,
  };
};
