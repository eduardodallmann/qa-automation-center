import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['**/*.unit.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: [
        'packages/shared/src/**/*.ts',
        'apps/dashboard/src/lib/**/*.ts',
        'scripts/data-store.ts',
        'scripts/data-index.ts',
      ],
      reporter: ['text', 'json-summary'],
      thresholds: { branches: 80, functions: 80, lines: 80, statements: 80 },
    },
  },
});
