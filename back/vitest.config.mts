import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: false,
  plugins: [swc.vite({ jsc: { transform: { legacyDecorator: true, decoratorMetadata: true } } })],
  test: {
    environment: 'node',
    include: ['**/*.test.ts'],
    exclude: ['**/*.e2e.test.ts', '**/*.int.test.ts', 'node_modules/**', 'dist/**'],
    execArgv: ['--max-old-space-size=512'],
    maxWorkers: 4,
  },
});
