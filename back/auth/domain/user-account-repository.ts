import type { UserAccount } from './user-account.type.ts';

export abstract class UserAccountRepository {
  /** `email` is already normalised (trimmed, lower case). */
  abstract findByEmail(email: string): Promise<UserAccount | undefined>;
}
