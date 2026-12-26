import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '~': here('./src'),
      // Tests run on a real local D1 database and an email service that only
      // remembers what it was given.
      'cloudflare:workers': here('./tests/cloudflare.ts')
    }
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000
  }
});
