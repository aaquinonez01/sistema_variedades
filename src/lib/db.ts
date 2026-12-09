import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

export function crearPrisma(url = process.env.DATABASE_URL): PrismaClient {
  if (!url) throw new Error('Falta DATABASE_URL');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

// Un solo cliente por proceso (evita agotar conexiones con la recarga en caliente).
const global = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = global.prisma ?? crearPrisma();
if (process.env.NODE_ENV !== 'production') global.prisma = prisma;
