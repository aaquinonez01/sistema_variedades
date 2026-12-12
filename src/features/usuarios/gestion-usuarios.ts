import type { PrismaClient } from '@/generated/prisma/client';
import { ErrorDeNegocio } from '@/features/registros/errores';
import { datosAuditoria } from '@/features/auditoria/registrar';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { esRol, type Rol } from '@/lib/permisos';
import { validarClave } from './crear-usuario';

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
    db.bitacora.create({
      data: datosAuditoria({
        modulo: 'USUARIOS',
        accion: 'DESACTIVAR_USUARIO',
        usuarioId: porUsuarioId,
        entidadId: id,
        antes: { activo: true },
        despues: { activo: false },
      }),
    }),
  ]);
}

export async function reactivarUsuario(
  id: string,
  porUsuarioId: string,
  db: PrismaClient = prisma,
) {
  await db.$transaction([
    db.user.update({
      where: { id },
      data: { banned: false, banReason: null, banExpires: null },
    }),
    db.bitacora.create({
      data: datosAuditoria({
        modulo: 'USUARIOS',
        accion: 'REACTIVAR_USUARIO',
        usuarioId: porUsuarioId,
        entidadId: id,
        antes: { activo: false },
        despues: { activo: true },
      }),
    }),
  ]);
}

/**
 * El administrador pone una clave nueva a quien la olvidó y se la dice en persona.
 * Cierra las sesiones abiertas de ese usuario: tendrá que entrar con la clave nueva.
 */
export async function cambiarClave(
  id: string,
  clave: string,
  porUsuarioId: string,
  db: PrismaClient = prisma,
) {
  if (id === porUsuarioId) {
    throw new ErrorDeNegocio('Tu propia clave no se cambia desde aquí');
  }
  try {
    validarClave(clave);
  } catch (error) {
    throw new ErrorDeNegocio((error as Error).message);
  }
  const cuenta = await db.account.findFirst({
    where: { userId: id, providerId: 'credential' },
    select: { id: true },
  });
  if (!cuenta) throw new ErrorDeNegocio('El usuario no existe');
  const hash = await (await auth.$context).password.hash(clave);
  await db.$transaction([
    db.account.update({ where: { id: cuenta.id }, data: { password: hash } }),
    db.session.deleteMany({ where: { userId: id } }),
    // Nunca se guarda la clave: solo que se cambió.
    db.bitacora.create({
      data: datosAuditoria({
        modulo: 'USUARIOS',
        accion: 'CAMBIAR_CLAVE',
        usuarioId: porUsuarioId,
        entidadId: id,
        despues: { clave: 'cambiada', sesionesCerradas: true },
      }),
    }),
  ]);
}
