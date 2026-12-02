import type { AccessToken } from './token/access-token.type.ts';
import { CaptchaFailedError } from './captcha/captcha-failed.error.ts';
import { CaptchaUnavailableError } from './captcha/captcha-unavailable.error.ts';
import type { CaptchaVerifier } from './captcha/captcha-verifier.ts';
import type { Credentials } from './credentials.type.ts';
import { InvalidCredentialsError } from './invalid-credentials.error.ts';
import type { LoginAttempt } from './login-attempt.type.ts';
import type { PasswordHasher } from './account/password-hasher.ts';
import type { TokenIssuer } from './token/token-issuer.ts';
import type { UserAccountRepository } from './account/user-account-repository.ts';

/**
 * Signs a user in. The captcha is checked before the credentials: a bot learns nothing about the
 * accounts and costs no scrypt hash (the throttler has already run before this use case).
 */
export class IssueAccessToken {
  constructor(
    private readonly captcha: CaptchaVerifier,
    private readonly accounts: UserAccountRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute({ captchaToken, remoteIp, ...credentials }: LoginAttempt): Promise<AccessToken> {
    await this.ensureHuman(captchaToken, remoteIp);
    return this.authenticate(credentials);
  }

  private async ensureHuman(token: string, remoteIp: string | undefined): Promise<void> {
    const verdict = await this.captcha.verify({ token, remoteIp });
    if (verdict.outcome === 'rejected') {
      throw new CaptchaFailedError();
    }
    if (verdict.outcome === 'unavailable') {
      throw new CaptchaUnavailableError(verdict.reason);
    }
  }

  private async authenticate({ email, password }: Credentials): Promise<AccessToken> {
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
