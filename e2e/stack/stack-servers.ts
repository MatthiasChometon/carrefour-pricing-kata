import { backDirectory, frontDirectory } from './paths.ts';
import type { StackSettings } from './stack-settings.ts';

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
 * The real API, built (`back/dist`), in production mode on the dedicated database. Turnstile is
 * off on both sides: the challenge is a third-party widget, stubbed in the browser.
 */
const apiServer = (settings: StackSettings): StackServer => ({
  name: 'api',
  nodeArgs: ['dist/main.js'],
  cwd: backDirectory(),
  env: {
    NODE_ENV: 'production',
    PORT: String(settings.apiPort),
    DATABASE_URL: settings.databaseUrl,
    JWT_SECRET: settings.jwtSecret,
    CORS_ORIGINS: settings.frontOrigin,
    LOG_LEVEL: 'warn',
    TURNSTILE_ENABLED: 'false',
  },
  readyUrl: `${settings.apiOrigin}/health/live`,
});

/**
 * The production build of the front (`next build`, then `next start`). The server runs with
 * NODE_ENV=test so the production-only start-up rules (captcha required, real Turnstile key)
 * stand down; the compiled bundle is the production one (ADR 0020).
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
    NODE_ENV: 'test',
    API_BASE_URL: settings.apiOrigin,
    JWT_SECRET: settings.jwtSecret,
    CAPTCHA_ENABLED: 'false',
    TRUSTED_PROXY_HOPS: '0',
    NEXT_TELEMETRY_DISABLED: '1',
  },
  readyUrl: `${settings.frontOrigin}/en/sign-in`,
});

export const stackServers = (settings: StackSettings): StackServer[] => [
  apiServer(settings),
  frontServer(settings),
];
