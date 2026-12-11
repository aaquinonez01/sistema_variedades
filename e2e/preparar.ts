import 'dotenv/config';
import { execSync } from 'node:child_process';

// Deja la base e2e migrada, vacía y con un usuario por rol.
export default function preparar() {
  const url = process.env.DATABASE_URL_E2E;
  if (!url) throw new Error('Falta DATABASE_URL_E2E en .env');
  const env = { ...process.env, DATABASE_URL: url };
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env });
  execSync('npx tsx e2e/sembrar.ts', { stdio: 'inherit', env });
}
