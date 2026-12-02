import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import playwright from 'eslint-plugin-playwright';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['node_modules/**', 'test-results/**', 'playwright-report/**', '.lighthouseci/**'],
  },
  {
    files: ['**/*.ts', '**/*.mts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      globals: globals.node,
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
    },
  },
  {
    files: ['specs/**/*.ts', 'testing/**/*.ts'],
    extends: [playwright.configs['flat/recommended']],
    rules: {
      // Accessible locators only: roles, labels and text, as a user finds them.
      'playwright/no-raw-locators': [
        'error',
        {
          allowed: [
            'html',
            'meta[name="robots"][content*="noindex"]',
            'input[type="hidden"][name="next"]',
          ],
        },
      ],
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/no-force-option': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      // Steps of a pending spec are written as comments until the screen exists.
      'playwright/no-skipped-test': ['error', { allowConditional: true }],
      'playwright/expect-expect': [
        'error',
        { assertFunctionNames: ['expectNoAxeViolations', 'expectInteractionWithinBudget'] },
      ],
    },
  },
  {
    // Screens of lot L8: pending specs hold their steps as comments until the screens exist.
    files: ['specs/business-screens.e2e.test.ts'],
    rules: { 'playwright/expect-expect': 'off' },
  },
  eslintConfigPrettier,
);
