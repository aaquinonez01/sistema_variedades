'use server';

import { ErrorDeNegocio } from '@/features/registros/errores';
import { validarObjeto, validarTexto } from '@/features/registros/validar-argumentos';
import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { esRol } from '@/lib/permisos';
import { crearUsuario } from './crear-usuario';
import { cambiarClave, desactivarUsuario, reactivarUsuario } from './gestion-usuarios';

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
    const { usuarioId } = await requerirPermiso('gestionarUsuarios');
    const d = validarObjeto(datos);
    const nombre = validarTexto(d.nombre);
    const rol = validarTexto(d.rol);
    if (!nombre.trim()) throw new ErrorDeNegocio('Escribe el nombre de la persona');
    if (!esRol(rol)) throw new ErrorDeNegocio('Elige un rol');
    await crearUsuario(
      {
        nombre,
        usuario: validarTexto(d.usuario),
        clave: validarTexto(d.clave),
        rol,
      },
      usuarioId,
    );
  });
}

export async function accionDesactivarUsuario(id: string): Promise<Resultado> {
  return intentar(async () => {
    const { usuarioId } = await requerirPermiso('gestionarUsuarios');
    await desactivarUsuario(validarTexto(id), usuarioId);
  });
}

export async function accionReactivarUsuario(id: string): Promise<Resultado> {
  return intentar(async () => {
    const { usuarioId } = await requerirPermiso('gestionarUsuarios');
    await reactivarUsuario(validarTexto(id), usuarioId);
  });
}

export async function accionCambiarClave(id: string, clave: string): Promise<Resultado> {
  return intentar(async () => {
    const { usuarioId } = await requerirPermiso('gestionarUsuarios');
    await cambiarClave(validarTexto(id), validarTexto(clave), usuarioId);
  });
}
