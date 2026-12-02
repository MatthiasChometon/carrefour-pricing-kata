import type { EmailAddress } from '../domain/account/email-address.ts';
import { UserAccountRepository } from '../domain/account/user-account-repository.ts';
import type { UserAccount } from '../domain/account/user-account.type.ts';

export class InMemoryUserAccountRepository extends UserAccountRepository {
  readonly requestedEmails: string[] = [];

  constructor(private readonly accounts: UserAccount[] = []) {
    super();
  }

  findByEmail(email: EmailAddress): Promise<UserAccount | undefined> {
    this.requestedEmails.push(email.value);
    return Promise.resolve(this.accounts.find((account) => account.email.equals(email)));
  }
}
