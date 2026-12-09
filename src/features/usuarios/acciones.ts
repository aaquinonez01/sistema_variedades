'use server';

import { ErrorDeNegocio } from '@/features/registros/errores';
import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { esRol } from '@/lib/permisos';
import { crearUsuario } from './crear-usuario';
import { desactivarUsuario, reactivarUsuario } from './gestion-usuarios';

type Resultado = { ok: true } | { ok: false; error: string };

async function intentar(fn: () => Promise<unknown>): Promise<Resultado> {
  try {
    await fn();
    return { ok: true };
  } catch (error) {
    if (error instanceof ErrorDeNegocio || error instanceof NoAutorizado) {
      return { ok: false, error: error.message };
    }
    // crearUsuario lanza Error con mensajes pensados para el administrador
    if (error instanceof Error && /usuario|clave/i.test(error.message)) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

export async function accionCrearUsuario(datos: {
  nombre: string;
  usuario: string;
  clave: string;
  rol: string;
}): Promise<Resultado> {
  return intentar(async () => {
    await requerirPermiso('gestionarUsuarios');
    if (!datos.nombre.trim()) throw new ErrorDeNegocio('Escribe el nombre de la persona');
    if (!esRol(datos.rol)) throw new ErrorDeNegocio('Elige un rol');
    await crearUsuario({ ...datos, rol: datos.rol });
  });
}

export async function accionDesactivarUsuario(id: string): Promise<Resultado> {
  return intentar(async () => {
    const { usuarioId } = await requerirPermiso('gestionarUsuarios');
    await desactivarUsuario(id, usuarioId);
  });
}

export async function accionReactivarUsuario(id: string): Promise<Resultado> {
  return intentar(async () => {
    await requerirPermiso('gestionarUsuarios');
    await reactivarUsuario(id);
  });
}
