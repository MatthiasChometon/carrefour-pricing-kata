import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './shared/infrastructure/testing/test-database-url.ts';

export default defineConfig({
  oxc: false,
  plugins: [swc.vite({ jsc: { transform: { legacyDecorator: true, decoratorMetadata: true } } })],
  test: {
    environment: 'node',
    include: ['**/*.e2e.test.ts', '**/*.int.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    env: { DATABASE_URL: testDatabaseUrl() },
    globalSetup: ['./shared/infrastructure/testing/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 120_000,
    execArgv: ['--max-old-space-size=512'],
  },
});
