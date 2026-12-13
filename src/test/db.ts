import 'dotenv/config';
import { crearPrisma } from '@/lib/db';

export const prismaPrueba = crearPrisma(process.env.DATABASE_URL_TEST);

export async function limpiarBase() {
  await prismaPrueba.$executeRawUnsafe(
    'TRUNCATE "Bitacora", "Traje", "Registro", "Garantia", "Grupo", "session", "account", "user" RESTART IDENTITY CASCADE',
  );
}
