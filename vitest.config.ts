import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 20_000,
    include: ['packages/**/test/**/*.test.ts', 'tests/**/*.test.ts']
  }
});
