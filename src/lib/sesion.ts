import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { esRol, type Rol } from '@/lib/permisos';

export type UsuarioActual = { id: string; nombre: string; usuario: string; rol: Rol };

/** Usuario de la sesión, leído de la base (activo y con rol válido) o redirige al login. */
export async function usuarioActualORedirigir(): Promise<UsuarioActual> {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) redirect('/login');
  const u = await prisma.user.findUnique({ where: { id: sesion.user.id } });
  if (!u || u.banned || !esRol(u.role)) redirect('/login?motivo=desactivado');
  return { id: u.id, nombre: u.name, usuario: u.displayUsername ?? u.username ?? '', rol: u.role };
}
