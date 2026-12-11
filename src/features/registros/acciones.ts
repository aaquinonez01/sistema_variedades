'use server';

import { prisma } from '@/lib/db';
import { parseMonto } from '@/lib/dominio/montos';
import { siguienteTicket } from '@/lib/dominio/ticket';
import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { cobrarSaldo } from './cobrar-saldo';
import { crearRegistro } from './crear-registro';
import { marcarRetirado } from './marcar-retirado';
import { modificarRegistro } from './modificar-registro';
import { pasarARetiro } from './pasar-a-retiro';
import { puedeModificar } from './puede-modificar';
import { validarId, validarObjeto, validarTexto } from './validar-argumentos';
import { ErrorDeNegocio } from './errores';
import {
  esquemaNuevoRegistro,
  type NuevoRegistroEntrada,
  type PasarARetiroEntrada,
} from './esquemas';

export type ResultadoAccion<T = object> =
  ({ ok: true } & T) | { ok: false; error: string; campos?: Record<string, string> };

/** Convierte los errores de Zod en { campo: mensaje } para el formulario. */
function erroresPorCampo(issues: { path: PropertyKey[]; message: string }[]) {
  const campos: Record<string, string> = {};
  for (const i of issues) {
    const campo = String(i.path[0] ?? '');
    if (campo && !campos[campo]) campos[campo] = i.message;
  }
  return campos;
}

export async function accionCrearRegistro(
  entrada: NuevoRegistroEntrada,
): Promise<ResultadoAccion<{ id: number; ticket: string; siguiente: string }>> {
  try {
    const { usuarioId } = await requerirPermiso('crearRegistro');
    const datos = esquemaNuevoRegistro.safeParse(validarObjeto(entrada));
    if (!datos.success) {
      return {
        ok: false,
        error: 'Revisa los campos marcados',
        campos: erroresPorCampo(datos.error.issues),
      };
    }
    const r = await crearRegistro(datos.data, usuarioId);
    return {
      ok: true,
      id: r.id,
      ticket: r.ticketAlquiler,
      siguiente: siguienteTicket(r.ticketAlquiler, 'A'),
    };
  } catch (error) {
    if (error instanceof ErrorDeNegocio) {
      const campo = /ticket R\d/.test(error.message) ? 'ticketRetiro' : 'ticketAlquiler';
      return { ok: false, error: error.message, campos: { [campo]: error.message } };
    }
    if (error instanceof NoAutorizado) return { ok: false, error: error.message };
    throw error;
  }
}

/** Convierte errores esperados en un resultado para la pantalla; los demás siguen su curso. */
async function comoResultado<T extends object>(fn: () => Promise<T>): Promise<ResultadoAccion<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (error) {
    if (error instanceof ErrorDeNegocio || error instanceof NoAutorizado) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

export async function accionCobrar(idRecibido: number, montoRecibido: string) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('cobrarSaldo');
    const id = validarId(idRecibido);
    let monto: number;
    try {
      monto = parseMonto(validarTexto(montoRecibido));
    } catch {
      throw new ErrorDeNegocio('Escribe un monto válido, por ejemplo 10 o 10,50');
    }
    return cobrarSaldo(id, monto, usuarioId);
  });
}

export async function accionMarcarRetirado(idRecibido: number) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('marcarRetirado');
    return marcarRetirado(validarId(idRecibido), usuarioId);
  });
}

/** El cliente que apartó retira el disfraz con su ticket R. */
export async function accionPasarARetiro(idRecibido: number, entrada: PasarARetiroEntrada) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('pasarARetiro');
    const id = validarId(idRecibido);
    return pasarARetiro(id, validarObjeto(entrada) as PasarARetiroEntrada, usuarioId);
  });
}

/**
 * @param cambios solo los campos que el usuario tocó
 * @param versionLeida updatedAt (ISO) del registro cuando se abrió el formulario
 */
export async function accionModificar(
  idRecibido: number,
  cambios: Partial<NuevoRegistroEntrada>,
  versionLeida: string,
) {
  return comoResultado(async () => {
    const usuario = await requerirPermiso('buscar');
    const id = validarId(idRecibido);
    const datos = validarObjeto(cambios) as Partial<NuevoRegistroEntrada>;
    const version = new Date(validarTexto(versionLeida));
    if (Number.isNaN(version.getTime())) throw new ErrorDeNegocio('Datos inválidos');
    const registro = await prisma.registro.findFirst({
      where: { id, deletedAt: null },
      select: { createdById: true, createdAt: true },
    });
    if (!registro) throw new ErrorDeNegocio('El registro no existe');
    if (!puedeModificar({ id: usuario.usuarioId, rol: usuario.rol }, registro)) {
      throw new NoAutorizado('No tienes permiso para modificar este registro');
    }
    return modificarRegistro(id, datos, usuario.usuarioId, undefined, { versionLeida: version });
  });
}
