import { backDirectory, frontDirectory } from './paths.ts';
import type { StackSettings } from './stack-settings.ts';
import { E2E_TURNSTILE_SITE_KEY } from './turnstile-site-key.constants.ts';

/** One process of the stack: a Node.js entry point, where it runs, and when it is ready. */
export type StackServer = {
  name: string;
  /** Arguments given to `node`: no shell, so the same list serves Playwright and the Lighthouse runner. */
  nodeArgs: string[];
  cwd: string;
  env: Record<string, string>;
  readyUrl: string;
};

/**
 * The real API, built (`back/dist`), on the dedicated database, with NODE_ENV=test: production
 * refuses TURNSTILE_ENABLED=false. The login then accepts any captcha token, so the run
 * stays hermetic while the browser stub supplies one (ADR 0020). The load-test rate-limit profile
 * (also NODE_ENV=test only) lifts the global per-IP limit that every browser of the run, all on
 * 127.0.0.1, would share; the login limits stay in force.
 */
const apiServer = (settings: StackSettings): StackServer => ({
  name: 'api',
  nodeArgs: ['dist/main.js'],
  cwd: backDirectory(),
  env: {
    NODE_ENV: 'test',
    PORT: String(settings.apiPort),
    DATABASE_URL: settings.databaseUrl,
    JWT_SECRET: settings.jwtSecret,
    CORS_ORIGINS: settings.frontOrigin,
    LOG_LEVEL: 'warn',
    TURNSTILE_ENABLED: 'false',
    SWAGGER_ENABLED: 'false',
    RATE_LIMIT_PROFILE: 'load-test',
    // One hour instead of 15 minutes: Lighthouse reuses the session the setup project saved, after
    // the whole Playwright run.
    JWT_TTL: '3600',
  },
  readyUrl: `${settings.apiOrigin}/health/live`,
});

/**
 * The production front (`next build`, then `next start`) exactly as deployed: NODE_ENV=production,
 * a non-test Turnstile site key baked in at build time, and the Secure session cookie, which
 * Chromium keeps on http://127.0.0.1 since loopback is a secure context.
 */
const frontServer = (settings: StackSettings): StackServer => ({
  name: 'front',
  nodeArgs: [
    'node_modules/next/dist/bin/next',
    'start',
    '--port',
    String(settings.frontPort),
    '--hostname',
    '127.0.0.1',
  ],
  cwd: frontDirectory(),
  env: {
    NODE_ENV: 'production',
    // The start-up check reads it again at runtime: same non-test key as the build.
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: E2E_TURNSTILE_SITE_KEY,
    API_BASE_URL: settings.apiOrigin,
    JWT_SECRET: settings.jwtSecret,
    TRUSTED_PROXY_HOPS: '0',
    NEXT_TELEMETRY_DISABLED: '1',
  },
  readyUrl: `${settings.frontOrigin}/en/sign-in`,
});

export const stackServers = (settings: StackSettings): StackServer[] => [
  apiServer(settings),
  frontServer(settings),
];
