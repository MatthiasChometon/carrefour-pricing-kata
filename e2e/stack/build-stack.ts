import { execSync } from 'node:child_process';
import { repositoryRoot } from './paths.ts';
import { E2E_TURNSTILE_SITE_KEY } from './turnstile-site-key.constants.ts';

/**
 * Builds what the end-to-end stack serves: the API (`back/dist`) and the production front, the
 * latter with a non-test Turnstile site key since a production bundle refuses Cloudflare's test keys.
 */
const build = (filter: string, env: Record<string, string> = {}): void => {
  execSync(`pnpm --filter ${filter} build`, {
    cwd: repositoryRoot(),
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
};

build('@oneprice/back');
build('@oneprice/front', { NEXT_PUBLIC_TURNSTILE_SITE_KEY: E2E_TURNSTILE_SITE_KEY });
