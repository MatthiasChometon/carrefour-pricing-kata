import type { EmailAddress } from './email-address.ts';
import type { UserAccount } from './user-account.type.ts';

export abstract class UserAccountRepository {
  abstract findByEmail(email: EmailAddress): Promise<UserAccount | undefined>;
}
