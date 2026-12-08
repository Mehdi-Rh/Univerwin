import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: './generated/openapi.yaml',
  // Own folder: the generator empties it on every run, openapi.yaml stays.
  output: { path: './generated/ts', module: { extension: '.js' } },
  plugins: [
    '@hey-api/client-fetch',
    '@hey-api/typescript',
    'zod',
    '@hey-api/sdk',
    '@tanstack/react-query',
  ],
});
