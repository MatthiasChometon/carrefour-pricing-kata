import { describe, expect, it } from 'vitest';
import {
  FakeCaptchaVerifier,
  TEST_CAPTCHA_TOKEN,
  UNAVAILABLE_CAPTCHA_TOKEN,
} from '../testing/captcha/fake-captcha-verifier.ts';
import { FakePasswordHasher } from '../testing/fake-password-hasher.ts';
import { FakeTokenIssuer } from '../testing/fake-token-issuer.ts';
import { InMemoryUserAccountRepository } from '../testing/in-memory-user-account-repository.ts';
import { buildUserAccount } from '../testing/user-account.builder.ts';
import { EmailAddress } from './account/email-address.ts';
import { CaptchaFailedError } from './captcha/captcha-failed.error.ts';
import { CaptchaUnavailableError } from './captcha/captcha-unavailable.error.ts';
import { InvalidCredentialsError } from './invalid-credentials.error.ts';
import { IssueAccessToken } from './issue-access-token.use-case.ts';
import type { LoginAttempt } from './login-attempt.type.ts';

const analyst = buildUserAccount({
  id: '7',
  email: EmailAddress.of('analyst@oneprice.test'),
  passwordHash: 'hashed:s3cret-analyst',
  role: 'data_analyst',
});

const setUp = (): {
  issueAccessToken: IssueAccessToken;
  captcha: FakeCaptchaVerifier;
  accounts: InMemoryUserAccountRepository;
  passwords: FakePasswordHasher;
} => {
  const captcha = new FakeCaptchaVerifier();
  const accounts = new InMemoryUserAccountRepository([analyst]);
  const passwords = new FakePasswordHasher();
  const issueAccessToken = new IssueAccessToken(
    captcha,
    accounts,
    passwords,
    new FakeTokenIssuer(),
  );
  return { issueAccessToken, captcha, accounts, passwords };
};

/** A human sign-in from 203.0.113.7; each test overrides what it is about. */
const attempt = (overrides: Partial<LoginAttempt> = {}): LoginAttempt => ({
  email: 'analyst@oneprice.test',
  password: 's3cret-analyst',
  captchaToken: TEST_CAPTCHA_TOKEN,
  remoteIp: '203.0.113.7',
  ...overrides,
});

describe('IssueAccessToken', () => {
  it('issues a bearer token carrying the user id and role for valid credentials', async () => {
    const { issueAccessToken } = setUp();

    const token = await issueAccessToken.execute(attempt());

    expect(token).toEqual({
      accessToken: 'token-for-7-data_analyst',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
  });

  it('finds the account whatever the case and surrounding spaces of the email', async () => {
    const { issueAccessToken, accounts } = setUp();

    await issueAccessToken.execute(attempt({ email: '  Analyst@OnePrice.TEST ' }));

    expect(accounts.requestedEmails).toEqual(['analyst@oneprice.test']);
  });

  it('rejects a wrong password', async () => {
    const { issueAccessToken } = setUp();

    const wrongPassword = issueAccessToken.execute(attempt({ password: 'wrong' }));

    await expect(wrongPassword).rejects.toThrow(InvalidCredentialsError);
  });

  it('rejects an unknown email with the very same error as a wrong password', async () => {
    const { issueAccessToken } = setUp();

    const unknownEmail = issueAccessToken.execute(
      attempt({ email: 'nobody@oneprice.test', password: 'x' }),
    );
    const wrongPassword = issueAccessToken.execute(attempt({ password: 'x' }));

    const [unknownError, wrongError] = await Promise.all([
      unknownEmail.catch((error: unknown) => error),
      wrongPassword.catch((error: unknown) => error),
    ]);
    expect(unknownError).toBeInstanceOf(InvalidCredentialsError);
    expect(unknownError).toEqual(wrongError);
  });

  it('still verifies a password against a decoy hash for an unknown email', async () => {
    const { issueAccessToken, passwords } = setUp();

    await issueAccessToken
      .execute(attempt({ email: 'nobody@oneprice.test', password: 'x' }))
      .catch(() => undefined);

    expect(passwords.verifiedHashes).toEqual([passwords.decoyHash]);
  });

  it('checks the captcha with the client IP before anything else', async () => {
    const { issueAccessToken, captcha } = setUp();

    await issueAccessToken.execute(attempt());

    expect(captcha.challenges).toEqual([{ token: TEST_CAPTCHA_TOKEN, remoteIp: '203.0.113.7' }]);
  });

  it('refuses a rejected captcha without looking the account up', async () => {
    const { issueAccessToken, accounts, passwords } = setUp();

    const rejected = issueAccessToken.execute(attempt({ captchaToken: 'bot', password: 'x' }));

    await expect(rejected).rejects.toThrow(CaptchaFailedError);
    expect(accounts.requestedEmails).toEqual([]);
    expect(passwords.verifiedHashes).toEqual([]);
  });

  it('fails closed when the captcha provider gives no answer', async () => {
    const { issueAccessToken, accounts } = setUp();

    const unavailable = issueAccessToken.execute(
      attempt({ captchaToken: UNAVAILABLE_CAPTCHA_TOKEN }),
    );

    await expect(unavailable).rejects.toThrow(CaptchaUnavailableError);
    expect(accounts.requestedEmails).toEqual([]);
  });
});
