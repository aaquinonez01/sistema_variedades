import { connection } from 'next/server';
import { prisma } from '@/lib/db';
import { comprobarSalud } from './salud';

export async function GET() {
  await connection(); // siempre en tiempo de petición, nunca prerenderizado
  return comprobarSalud(prisma);
}
