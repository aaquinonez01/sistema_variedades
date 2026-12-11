import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';

const PUERTO = 3100;
const BASE = process.env.DATABASE_URL_E2E ?? '';

// Pruebas de punta a punta: servidor propio (puerto 3100, carpeta .next-e2e) contra la base
// garantias_e2e, para no interferir con `npm run dev` ni con las pruebas de integración.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  globalSetup: './e2e/preparar.ts',
  // El servidor de desarrollo compila cada ruta la primera vez que se abre.
  expect: { timeout: 30_000 },
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    trace: 'retain-on-failure',
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } },
    },
  ],
  webServer: {
    command: `npx next dev --port ${PUERTO}`,
    url: `http://localhost:${PUERTO}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: BASE,
      NEXT_DIST_DIR: '.next-e2e',
      BETTER_AUTH_URL: `http://localhost:${PUERTO}`,
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ?? 'e2e-secreto-de-pruebas-con-mas-de-32-caracteres',
      TZ: 'America/Guayaquil',
    },
  },
});
