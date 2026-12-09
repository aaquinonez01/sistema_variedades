import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Pruebas contra PostgreSQL real (base garantias_test). Requiere `npm run db:up`.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['src/**/*.int.test.ts'],
    globalSetup: ['src/test/setup-db.ts'],
    fileParallelism: false,
    env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? '' },
  },
});
