import eslint from '@eslint/js';
import type { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import jsonc from 'eslint-plugin-jsonc';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** The vertical slices. A slice reaches another one only through its public entry point. */
const SLICES = ['auth', 'catalog', 'health', 'pricing-rule', 'quote', 'report'];
const TEST_FILES = ['**/*.test.ts', '**/testing/**/*.ts'];
/** The ranking of ADR 0013, published by pricing-rule for the domain of quote (ADR 0028). */
const DOMAIN_ENTRY_POINT = 'pricing-rule/domain/public[.]ts';
/** Relative to a slice folder: its entry point, or its domain-only one (pricing-rule only). */
const PUBLIC_ENTRY_POINTS = '(public|domain/public)[.]ts';

/**
 * A relative import into another slice, except its public entry points: `<slice>/public.ts`, the
 * domain-only `pricing-rule/domain/public.ts`, and `<slice>/testing/public.ts` for test code.
 */
const otherSliceInternals = (
  slice: string,
  entryPoint: string,
): { regex: string; message: string } => ({
  regex: `^([.]{1,2}/)+(${SLICES.filter((other) => other !== slice).join('|')})/(?!${entryPoint}$)`,
  message:
    'Slice boundary: import another slice only through its public.ts (testing/public.ts from tests).',
});

/**
 * Slice boundaries use the typescript-eslint copy of no-restricted-imports, so that they add up with
 * the layer rules (core no-restricted-imports) instead of overriding them.
 */
const sliceBoundaries = SLICES.flatMap((slice): Linter.Config[] => [
  {
    files: [`${slice}/**/*.ts`],
    ignores: TEST_FILES.map((glob) => `${slice}/${glob}`),
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [otherSliceInternals(slice, PUBLIC_ENTRY_POINTS)] },
      ],
    },
  },
  {
    files: TEST_FILES.map((glob) => `${slice}/${glob}`),
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [otherSliceInternals(slice, `(${PUBLIC_ENTRY_POINTS}|testing/public[.]ts)`)] },
      ],
    },
  },
]);

/**
 * Allow-list: the domain imports its own slice's domain, the shared domain and
 * `pricing-rule/domain/public.ts` (ADR 0028: `quote` prices with that ranking), nothing else: never
 * a `<slice>/public.ts`, which may re-export infrastructure or a framework. A file `depth` folders
 * below `domain/` may climb that many levels freely; one level more must land in `domain/`,
 * `shared/domain/` or `pricing-rule/domain/public.ts`.
 */
const domainAllowList = [0, 1, 2].map((depth): Linter.Config => ({
  files: [`*/domain/${'*/'.repeat(depth)}*.ts`],
  ignores: ['**/*.test.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: '^(?![.]{1,2}/)',
            message:
              'Clean Architecture: the domain imports no package, only relative domain files.',
          },
          {
            regex: `^([.][.]/){${String(depth + 1)},}(?![.][.]/)(?!(shared/)?domain/|${DOMAIN_ENTRY_POINT}$)`,
            message: 'Clean Architecture: the domain only imports domain files.',
          },
        ],
      },
    ],
  },
}));

export default defineConfig(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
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
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  ...sliceBoundaries,
  {
    // shared is technical and cross-cutting: it knows no slice and no composition root.
    files: ['shared/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: `^([.]{1,2}/)+(${SLICES.join('|')})/`,
              message: 'shared holds technical code only: it imports no slice.',
            },
            {
              regex: '(^|/)app[.]module[.]ts$',
              message: 'shared holds technical code only: it does not import the composition root.',
            },
          ],
        },
      ],
    },
  },
  ...domainAllowList,
  {
    files: ['**/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/infrastructure/**', 'pg'],
              message:
                'Clean Architecture: controllers reach the database through the domain ports only.',
            },
          ],
        },
      ],
    },
  },
  {
    // Nest types its application options bag as a class while its docs pass a plain object: the
    // only places that create the app are allowed to do so.
    files: [
      'main.ts',
      'report/cli/export-reports.ts',
      'generate-openapi.ts',
      'testing/create-test-app.ts',
    ],
    rules: { '@typescript-eslint/no-unsafe-class-instance-assignment': 'off' },
  },
  ...jsonc.configs['flat/recommended-with-json'],
  ...jsonc.configs['flat/prettier'],
  eslintConfigPrettier,
);
