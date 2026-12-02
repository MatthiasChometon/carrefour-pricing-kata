import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { storageStatePath } from '../testing/storage-state.ts';

const SESSION_COOKIE = 'oneprice_session';
const PACKAGE_DIRECTORY = join(import.meta.dirname, '..');
/** A saved session is reused only if it outlives a full Lighthouse run by a wide margin. */
const MIN_REMAINING_LIFETIME_MS = 30 * 60 * 1000;

type StorageState = { cookies: { name: string; value: string; expires: number }[] };

/** The saved session cookie as a `Cookie` header, or nothing when absent or expiring within 30 minutes. */
const liveSessionCookieHeader = (path: string): string | undefined => {
  if (!existsSync(path)) {
    return undefined;
  }
  const state = JSON.parse(readFileSync(path, 'utf8')) as StorageState;
  const session = state.cookies.find((cookie) => cookie.name === SESSION_COOKIE);
  if (
    session === undefined ||
    (session.expires > 0 && session.expires * 1000 - Date.now() < MIN_REMAINING_LIFETIME_MS)
  ) {
    return undefined;
  }
  return `${session.name}=${session.value}`;
};

/** Runs the Playwright `setup` project alone: it signs every demo user in and saves the cookies. */
const runAuthSetup = (): void => {
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve('@playwright/test/package.json')), 'cli.js');
  const result = spawnSync(process.execPath, [cli, 'test', '--project=setup'], {
    cwd: PACKAGE_DIRECTORY,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`the auth setup failed with exit code ${String(result.status)}`);
  }
};

/**
 * The pricing manager's session saved by the Playwright `setup` project (specs/access/auth.setup.ts),
 * as a `Cookie` header: Lighthouse audits the signed-in pages without signing in a second way.
 * When no session with at least 30 minutes left is saved (`pnpm lighthouse` run alone, or long
 * after `pnpm e2e`), the setup project runs first.
 * The token is stateless and the seed deterministic, so it survives the reseed of this run.
 */
export const storedSessionCookieHeader = (): string => {
  const path = storageStatePath('pricing_manager');
  const saved = liveSessionCookieHeader(path);
  if (saved !== undefined) {
    return saved;
  }
  runAuthSetup();
  const fresh = liveSessionCookieHeader(path);
  if (fresh === undefined) {
    throw new Error(`The auth setup saved no live pricing manager session in ${path}.`);
  }
  return fresh;
};
