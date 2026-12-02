import { describe, expect, it } from 'vitest';
import { FakePasswordHasher } from '../testing/fake-password-hasher.ts';
import { FakeTokenIssuer } from '../testing/fake-token-issuer.ts';
import { InMemoryUserAccountRepository } from '../testing/in-memory-user-account-repository.ts';
import { buildUserAccount } from '../testing/user-account.builder.ts';
import { InvalidCredentialsError } from './invalid-credentials.error.ts';
import { IssueAccessToken } from './issue-access-token.use-case.ts';

const analyst = buildUserAccount({
  id: '7',
  email: 'analyst@oneprice.test',
  passwordHash: 'hashed:s3cret-analyst',
  role: 'data_analyst',
});

const setUp = (): {
  issueAccessToken: IssueAccessToken;
  accounts: InMemoryUserAccountRepository;
  passwords: FakePasswordHasher;
} => {
  const accounts = new InMemoryUserAccountRepository([analyst]);
  const passwords = new FakePasswordHasher();
  const issueAccessToken = new IssueAccessToken(accounts, passwords, new FakeTokenIssuer());
  return { issueAccessToken, accounts, passwords };
};

describe('IssueAccessToken', () => {
  it('issues a bearer token carrying the user id and role for valid credentials', async () => {
    const { issueAccessToken } = setUp();

    const token = await issueAccessToken.execute({
      email: 'analyst@oneprice.test',
      password: 's3cret-analyst',
    });

    expect(token).toEqual({
      accessToken: 'token-for-7-data_analyst',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
  });

  it('finds the account whatever the case and surrounding spaces of the email', async () => {
    const { issueAccessToken, accounts } = setUp();

    await issueAccessToken.execute({
      email: '  Analyst@OnePrice.TEST ',
      password: 's3cret-analyst',
    });

    expect(accounts.requestedEmails).toEqual(['analyst@oneprice.test']);
  });

  it('rejects a wrong password', async () => {
    const { issueAccessToken } = setUp();

    const attempt = issueAccessToken.execute({ email: analyst.email, password: 'wrong' });

    await expect(attempt).rejects.toThrow(InvalidCredentialsError);
  });

  it('rejects an unknown email with the very same error as a wrong password', async () => {
    const { issueAccessToken } = setUp();

    const unknownEmail = issueAccessToken.execute({ email: 'nobody@oneprice.test', password: 'x' });
    const wrongPassword = issueAccessToken.execute({ email: analyst.email, password: 'x' });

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
      .execute({ email: 'nobody@oneprice.test', password: 'x' })
      .catch(() => undefined);

    expect(passwords.verifiedHashes).toEqual([passwords.decoyHash]);
  });
});
