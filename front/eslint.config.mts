import eslint from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import jsonc from 'eslint-plugin-jsonc';
import tseslint from 'typescript-eslint';

/** The vertical slices of the back-office; `shared/` is not one of them. */
const FEATURES = ['auth', 'pricing-rule', 'quote', 'report', 'shell'];

export default defineConfig(
  {
    ignores: [
      '.next/**',
      'coverage/**',
      'node_modules/**',
      'next-env.d.ts',
      'shared/api/schema.ts',
    ],
  },
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'func-style': ['error', 'expression'],
      'prefer-arrow-callback': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
          allowHigherOrderFunctions: true,
          allowIIFEs: false,
        },
      ],
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'import/extensions': ['error', 'never', { json: 'always', css: 'always' }],
    },
  },
  {
    // The browser bundle must never reach the API client or server secrets: only the server-side
    // modules listed in `ignores` may import them, every other file (components, hooks, pages) not.
    files: ['**/*.ts', '**/*.tsx'],
    ignores: [
      '**/*.action.ts',
      '**/*.actions.ts',
      'shared/api/**',
      'shared/env/**',
      'shared/session/**',
      'proxy.ts',
      'instrumentation.ts',
      'sentry.server.config.ts',
      'next.config.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/shared/api/client',
                '**/api/client',
                '@/shared/env/server-env/**',
                '**/env/server-env/**',
                'openapi-fetch',
              ],
              message: 'Only Server Actions and server modules call the API or read server env.',
            },
          ],
        },
      ],
    },
  },
  {
    // Feature boundaries (docs/architecture.md §5.4, ADR 0025): a feature imports only `shared/`,
    // never another feature; `shared/` imports no feature. Routes in `app/` compose features.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          // Zones resolve from front/, wherever ESLint runs (repository root, IDE, front/).
          basePath: import.meta.dirname,
          zones: [
            ...FEATURES.map((feature) => ({
              target: `./${feature}`,
              from: FEATURES.filter((other) => other !== feature).map((other) => `./${other}`),
              message: 'A feature never imports another feature: move the shared part to shared/.',
            })),
            {
              target: './shared',
              from: [...FEATURES.map((feature) => `./${feature}`), './app', './proxy.ts'],
              message: 'shared/ is reused by every feature, so it imports none of them.',
            },
          ],
        },
      ],
    },
  },
  ...jsonc.configs['flat/recommended-with-json'],
  ...jsonc.configs['flat/prettier'],
  eslintConfigPrettier,
);
