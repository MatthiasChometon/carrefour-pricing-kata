import type { INestApplicationContext } from '@nestjs/common';
import type { AuthenticatedUser } from '../domain/token/authenticated-user.type.ts';
import { TokenIssuer } from '../domain/token/token-issuer.ts';

/** A real access token for `user`, signed by the app under test: the e2e tests of every slice log in this way. */
export const issueTestToken = async (
  app: INestApplicationContext,
  user: AuthenticatedUser,
): Promise<string> => (await app.get(TokenIssuer).issue(user)).token;
