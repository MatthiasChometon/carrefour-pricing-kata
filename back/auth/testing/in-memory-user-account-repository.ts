import { UserAccountRepository } from '../domain/account/user-account-repository.ts';
import type { UserAccount } from '../domain/account/user-account.type.ts';

export class InMemoryUserAccountRepository extends UserAccountRepository {
  readonly requestedEmails: string[] = [];

  constructor(private readonly accounts: UserAccount[] = []) {
    super();
  }

  findByEmail(email: string): Promise<UserAccount | undefined> {
    this.requestedEmails.push(email);
    return Promise.resolve(this.accounts.find((account) => account.email === email));
  }
}
