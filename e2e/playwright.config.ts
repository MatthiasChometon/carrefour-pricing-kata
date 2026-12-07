import { defineConfig, devices } from '@playwright/test';
import { stackServers } from './stack/stack-servers.ts';
import { readStackSettings } from './stack/stack-settings.ts';

const settings = readStackSettings();
const inCi = (process.env['CI'] ?? '') !== '';

/**
 * End-to-end runs against the production build of the front and the real API on a dedicated,
 * freshly seeded database (ADR 0020). `chromium` holds the behaviour specs, `visual` the
 * screenshot comparisons (Linux baselines, see docs/testing.md); both reuse the sessions signed in
 * once by the `setup` project.
 */
export default defineConfig({
  testDir: './specs',
  testMatch: '**/*.e2e.test.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  outputDir: './test-results',
  globalSetup: './stack/global-setup.ts',
  fullyParallel: true,
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  ...(inCi ? { workers: 2 } : {}),
  reporter: inCi
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  use: {
    baseURL: settings.frontOrigin,
    locale: 'en-GB',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // GitLab CI cannot pass `--ipc=host`, so Chromium falls back to the container's default
    // 64 MB /dev/shm and crashes on the heavier pages; this flag puts that memory under /tmp
    // instead. It is a no-op outside Linux containers, hence every CI run.
    ...(inCi ? { launchOptions: { args: ['--disable-dev-shm-usage'] } } : {}),
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      grepInvert: /@visual/,
    },
    {
      name: 'visual',
      use: { ...devices['Desktop Chrome'], reducedMotion: 'reduce' },
      dependencies: ['setup'],
      grep: /@visual/,
    },
  ],
  webServer: stackServers(settings).map((server) => ({
    name: server.name,
    command: `node ${server.nodeArgs.join(' ')}`,
    cwd: server.cwd,
    env: server.env,
    url: server.readyUrl,
    reuseExistingServer: !inCi,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  })),
});
