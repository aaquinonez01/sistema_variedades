import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { esRol, type Rol } from '@/lib/permisos';

export type UsuarioActual = { id: string; nombre: string; usuario: string; rol: Rol };

/**
 * Usuario de la sesión, leído de la base (activo y con rol válido) o redirige al login.
 * `cache` lo resuelve una sola vez por petición: el menú lateral y la página lo comparten
 * en lugar de repetir las consultas.
 */
export const usuarioActualORedirigir = cache(async (): Promise<UsuarioActual> => {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) redirect('/login');
  const u = await prisma.user.findUnique({
    where: { id: sesion.user.id },
    select: {
      id: true,
      name: true,
      displayUsername: true,
      username: true,
      role: true,
      banned: true,
    },
  });
  if (!u || u.banned || !esRol(u.role)) redirect('/login?motivo=desactivado');
  return { id: u.id, nombre: u.name, usuario: u.displayUsername ?? u.username ?? '', rol: u.role };
});
