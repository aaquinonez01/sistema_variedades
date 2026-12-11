import 'server-only';
import { headers } from 'next/headers';
import type { PrismaClient } from '@/generated/prisma/client';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { esRol, puede, type Accion, type Rol } from '@/lib/permisos';

export class NoAutorizado extends Error {
  constructor(motivo = 'No tienes permiso para esta acción') {
    super(motivo);
    this.name = 'NoAutorizado';
  }
}

type ObtenerSesion = () => Promise<{ userId: string } | null>;

/** Sesión de Better Auth de la petición actual (cookies de Next.js). */
export const sesionActual: ObtenerSesion = async () => {
  const sesion = await auth.api.getSession({ headers: await headers() });
  return sesion ? { userId: sesion.user.id } : null;
};

/**
 * Primera línea de toda Server Action protegida. Lee el usuario desde la base en cada
 * llamada, así un usuario desactivado queda fuera aunque tenga la sesión abierta.
 */
export async function requerirPermiso(
  accion: Accion,
  obtenerSesion: ObtenerSesion = sesionActual,
  db: PrismaClient = prisma,
): Promise<{ usuarioId: string; rol: Rol }> {
  const sesion = await obtenerSesion();
  if (!sesion) throw new NoAutorizado('Inicia sesión para continuar');

  const usuario = await db.user.findUnique({
    where: { id: sesion.userId },
    select: { id: true, role: true, banned: true },
  });
  if (!usuario || usuario.banned) throw new NoAutorizado('Tu usuario está desactivado');
  if (!esRol(usuario.role) || !puede(usuario.role, accion)) throw new NoAutorizado();

  return { usuarioId: usuario.id, rol: usuario.role };
}
