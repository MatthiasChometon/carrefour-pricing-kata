import { existsSync, readFileSync } from 'node:fs';
import { storageStatePath } from '../testing/storage-state.ts';

const SESSION_COOKIE = 'oneprice_session';

type StorageState = { cookies: { name: string; value: string; expires: number }[] };

/**
 * The pricing manager's session saved by the Playwright `setup` project (specs/access/auth.setup.ts),
 * as a `Cookie` header: Lighthouse audits the signed-in pages without signing in a second way.
 * The token is stateless and the seed deterministic, so it survives the reseed of this run.
 */
export const storedSessionCookieHeader = (): string => {
  const path = storageStatePath('pricing_manager');
  const missing = `No live pricing manager session in ${path}: run \`pnpm e2e\` first.`;
  if (!existsSync(path)) {
    throw new Error(missing);
  }
  const state = JSON.parse(readFileSync(path, 'utf8')) as StorageState;
  const session = state.cookies.find((cookie) => cookie.name === SESSION_COOKIE);
  if (session === undefined || (session.expires > 0 && session.expires * 1000 <= Date.now())) {
    throw new Error(missing);
  }
  return `${session.name}=${session.value}`;
};
