import type { PrismaClient } from '@/generated/prisma/client';

/** Verificación de salud para Docker/Caddy y el monitoreo: la app responde y la base también. */
export async function comprobarSalud(db: PrismaClient): Promise<Response> {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
