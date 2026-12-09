'use server';

import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { siguienteTicket } from '@/lib/dominio/ticket';
import { crearRegistro } from './crear-registro';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro, type NuevoRegistroEntrada } from './esquemas';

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
    const datos = esquemaNuevoRegistro.safeParse(entrada);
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
      return { ok: false, error: error.message, campos: { ticketAlquiler: error.message } };
    }
    if (error instanceof NoAutorizado) return { ok: false, error: error.message };
    throw error;
  }
}
