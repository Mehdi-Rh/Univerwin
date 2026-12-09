import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/generated/',
      'apps/api/src/shared/db/types.ts',
      'docs/',
      'test-results/',
      'playwright-report/',
    ],
  },
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    // R-FE-01: screens get server data only through generated TanStack Query hooks.
    files: ['apps/web/src/routes/**/*.{ts,tsx}', 'apps/web/src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use a generated TanStack Query hook (R-FE-01).' },
        { name: 'XMLHttpRequest', message: 'Uploads go through api/useUpload.ts (P-02).' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: 'Use a generated hook (R-FE-01).' },
        { object: 'globalThis', property: 'fetch', message: 'Use a generated hook (R-FE-01).' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/client.gen', '**/sdk.gen', '**/client', '**/client/**', '@hey-api/*'],
              message: 'Import generated hooks, not the API client (R-FE-01).',
            },
          ],
        },
      ],
    },
  },
  {
    // R-API-09: a controller is HTTP only; database access lives in the service.
    files: ['apps/api/**/*.controller.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'kysely', message: 'Query the database in the service (R-API-09).' }],
          patterns: [
            {
              group: ['**/shared/db', '**/shared/db/**'],
              message: 'Query the database in the service (R-API-09).',
            },
          ],
        },
      ],
    },
  },
);
