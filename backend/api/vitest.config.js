import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.js'],
      // PostgreSQL adapters are exercised only by database-backed integration tests.
      // The current API suite uses the in-memory store, so keep adapter plumbing out
      // of this unit/in-memory integration coverage threshold.
      exclude: [
        'src/server.js',
        'src/config/db.js',
        'src/repositories/knex.store.js',
        'src/repositories/auth-admin.knex.js',
      ],
      thresholds: {
        lines: 60,
        functions: 60,
        statements: 60,
      },
    },
  },
});
