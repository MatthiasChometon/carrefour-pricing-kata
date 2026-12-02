import type { AccessToken } from './access-token.type.ts';
import type { Credentials } from './credentials.type.ts';
import { InvalidCredentialsError } from './invalid-credentials.error.ts';
import type { PasswordHasher } from './password-hasher.ts';
import type { TokenIssuer } from './token-issuer.ts';
import type { UserAccountRepository } from './user-account-repository.ts';

export class IssueAccessToken {
  constructor(
    private readonly accounts: UserAccountRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute({ email, password }: Credentials): Promise<AccessToken> {
    const account = await this.accounts.findByEmail(normaliseEmail(email));
    const passwordMatches = await this.passwords.verify(
      password,
      account?.passwordHash ?? this.passwords.decoyHash,
    );
    if (account === undefined || !passwordMatches) {
      throw new InvalidCredentialsError();
    }
    const issued = await this.tokens.issue({ id: account.id, role: account.role });
    return { accessToken: issued.token, tokenType: 'Bearer', expiresIn: issued.expiresInSeconds };
  }
}

const normaliseEmail = (email: string): string => email.trim().toLowerCase();
