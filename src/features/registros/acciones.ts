'use server';

import { prisma } from '@/lib/db';
import { parseMonto } from '@/lib/dominio/montos';
import { siguienteTicket } from '@/lib/dominio/ticket';
import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { puede } from '@/lib/permisos';
import { abonarGrupo, cobrarSaldo } from './cobrar-saldo';
import { crearRegistro } from './crear-registro';
import { cerrarGrupo, devolverTrajes, entregarGarantia } from './devolver';
import { buscarGarantiaGuardada } from './garantias';
import { modificarGrupo } from './modificar-grupo';
import { marcarRetirado } from './marcar-retirado';
import { modificarRegistro } from './modificar-registro';
import { pasarARetiro, retirarDelGrupo } from './pasar-a-retiro';
import { puedeModificar } from './puede-modificar';
import { validarId, validarObjeto, validarTexto } from './validar-argumentos';
import { ErrorDeNegocio } from './errores';
import {
  esquemaNuevoRegistro,
  TIPOS_GARANTIA,
  type DatosGrupoEntrada,
  type DevolucionEntrada,
  type NuevoRegistroEntrada,
  type PasarARetiroEntrada,
  type TipoGarantia,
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
): Promise<
  ResultadoAccion<{ id: number; ticket: string; siguiente: string; grupoId: number | null }>
> {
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
      grupoId: r.grupoId,
      siguiente: siguienteTicket(r.ticketAlquiler, 'A'),
    };
  } catch (error) {
    if (error instanceof ErrorDeNegocio) {
      const campo = /ticket R\d/.test(error.message)
        ? 'ticketRetiro'
        : /ticket A\d/.test(error.message)
          ? 'ticketAlquiler'
          : /recibido/i.test(error.message)
            ? 'valorRecibido'
            : null;
      return {
        ok: false,
        error: error.message,
        ...(campo && { campos: { [campo]: error.message } }),
      };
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
      select: { estadoDocumento: true },
    });
    if (!registro) throw new ErrorDeNegocio('El registro no existe');
    if (!puedeModificar({ id: usuario.usuarioId, rol: usuario.rol }, registro)) {
      throw new NoAutorizado('No tienes permiso para modificar este registro');
    }
    return modificarRegistro(id, datos, usuario.usuarioId, undefined, { versionLeida: version });
  });
}

/** Recibe trajes que vuelven; con `entregar`, entrega también la garantía si ya corresponde. */
export async function accionDevolver(entrada: DevolucionEntrada) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('marcarRetirado');
    return devolverTrajes(validarObjeto(entrada) as DevolucionEntrada, usuarioId);
  });
}

export async function accionEntregarGarantia(garantiaIdRecibido: number) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('marcarRetirado');
    return entregarGarantia(validarId(garantiaIdRecibido), usuarioId);
  });
}

export async function accionCerrarGrupo(grupoIdRecibido: number) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('marcarRetirado');
    return cerrarGrupo(validarId(grupoIdRecibido), usuarioId);
  });
}

export async function accionAbonarGrupo(grupoIdRecibido: number, montoRecibido: string) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('cobrarSaldo');
    const id = validarId(grupoIdRecibido);
    let monto: number;
    try {
      monto = parseMonto(validarTexto(montoRecibido));
    } catch {
      throw new ErrorDeNegocio('Escribe un monto válido, por ejemplo 10 o 10,50');
    }
    return abonarGrupo(id, monto, usuarioId);
  });
}

/** Alguien del grupo se lleva varios trajes apartados (de uno o varios tickets) con su ticket R. */
export async function accionRetirarDelGrupo(grupoIdRecibido: number, entrada: PasarARetiroEntrada) {
  return comoResultado(async () => {
    const { usuarioId, rol } = await requerirPermiso('pasarARetiro');
    const datos = validarObjeto(entrada) as PasarARetiroEntrada;
    if (datos.pago && !puede(rol, 'cobrarSaldo')) {
      throw new NoAutorizado('No tienes permiso para cobrar');
    }
    return retirarDelGrupo(validarId(grupoIdRecibido), datos, usuarioId);
  });
}

export async function accionModificarGrupo(grupoIdRecibido: number, datos: DatosGrupoEntrada) {
  return comoResultado(async () => {
    const { usuarioId } = await requerirPermiso('modificarRegistro');
    return modificarGrupo(
      validarId(grupoIdRecibido),
      validarObjeto(datos) as DatosGrupoEntrada,
      usuarioId,
    );
  });
}

/** Para avisar en el formulario que esa cédula ya está guardada por otro ticket. */
export async function accionGarantiaGuardada(
  tipoRecibido: string,
  numeroRecibido: string,
  grupoIdRecibido: number | null,
) {
  await requerirPermiso('buscar');
  const tipo = validarTexto(tipoRecibido) as TipoGarantia;
  const numero = validarTexto(numeroRecibido).trim();
  if (!TIPOS_GARANTIA.includes(tipo) || !numero) return null;
  const grupoId = grupoIdRecibido === null ? null : validarId(grupoIdRecibido);
  return buscarGarantiaGuardada(tipo, numero, grupoId);
}
