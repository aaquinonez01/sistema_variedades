import type { PrismaClient } from '@/generated/prisma/client';
import { ErrorDeNegocio } from '@/features/registros/errores';
import { prisma } from '@/lib/db';
import { esRol, type Rol } from '@/lib/permisos';

export type UsuarioListado = {
  id: string;
  nombre: string;
  usuario: string;
  rol: Rol | null;
  activo: boolean;
  creado: Date;
};

export async function listarUsuarios(db: PrismaClient = prisma): Promise<UsuarioListado[]> {
  const usuarios = await db.user.findMany({ orderBy: [{ banned: 'asc' }, { username: 'asc' }] });
  return usuarios.map((u) => ({
    id: u.id,
    nombre: u.name,
    usuario: u.username ?? '',
    rol: esRol(u.role) ? u.role : null,
    activo: !u.banned,
    creado: u.createdAt,
  }));
}

/** Quita el acceso de inmediato: marca el usuario y cierra todas sus sesiones. */
export async function desactivarUsuario(
  id: string,
  porUsuarioId: string,
  db: PrismaClient = prisma,
) {
  if (id === porUsuarioId) throw new ErrorDeNegocio('No puedes desactivar tu propio usuario');
  await db.$transaction([
    db.user.update({
      where: { id },
      data: { banned: true, banReason: 'Desactivado por el administrador' },
    }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
}

export async function reactivarUsuario(id: string, db: PrismaClient = prisma) {
  await db.user.update({
    where: { id },
    data: { banned: false, banReason: null, banExpires: null },
  });
}
