import 'dotenv/config';
import { execSync } from 'node:child_process';

// Aplica las migraciones pendientes a la base de pruebas (no borra datos; cada prueba limpia sus tablas).
export default function setup() {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('Falta DATABASE_URL_TEST en .env');
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}
