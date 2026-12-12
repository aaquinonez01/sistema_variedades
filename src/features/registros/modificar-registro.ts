import type { PrismaClient } from '@/generated/prisma/client';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro, type NuevoRegistro, type NuevoRegistroEntrada } from './esquemas';

const CAMPOS = [
  'ticketAlquiler',
  'tipoGarantia',
  'numeroDocumento',
  'montoGarantia',
  'nombreCliente',
  'celular',
  'descripcionAlquiler',
  'numeroPrendas',
  'valorTotal',
  'valorRecibido',
  'fechaAlquiler',
  'fechaDevolucionAcordada',
  'esApartado',
  'fechaApartado',
  'observacion',
] as const satisfies readonly (keyof NuevoRegistro)[];

const iso = (f: Date | null) => (f ? f.toISOString().slice(0, 10) : '');

/** Valores actuales del registro en la forma en que los escribe el formulario. */
export async function registroComoEntrada(
  id: number,
  db: PrismaClient = prisma,
): Promise<NuevoRegistroEntrada | null> {
  const r = await db.registro.findFirst({ where: { id, deletedAt: null } });
  if (!r) return null;
  return {
    ticketAlquiler: r.ticketAlquiler,
    tipoGarantia: r.tipoGarantia,
    numeroDocumento: r.numeroDocumento ?? '',
    montoGarantia: r.montoGarantia === null ? '' : Number(r.montoGarantia),
    nombreCliente: r.nombreCliente,
    celular: r.celular,
    descripcionAlquiler: r.descripcionAlquiler,
    numeroPrendas: r.numeroPrendas,
    valorTotal: Number(r.valorTotal),
    valorRecibido: Number(r.valorRecibido),
    fechaAlquiler: iso(r.fechaAlquiler),
    fechaDevolucionAcordada: iso(r.fechaDevolucionAcordada),
    esApartado: r.esApartado,
    fechaApartado: iso(r.fechaApartado),
    observacion: r.observacion ?? '',
  };
}

/**
 * Valores actuales tal cual están guardados, sin validar: un registro antiguo o importado
 * puede no cumplir las reglas de hoy y aun así tiene que poder corregirse.
 */
function comoSalida(e: NuevoRegistroEntrada): Record<(typeof CAMPOS)[number], unknown> {
  const vacioANulo = (v: unknown) => (v === '' || v === undefined ? null : v);
  return Object.fromEntries(CAMPOS.map((c) => [c, vacioANulo(e[c])])) as Record<
    (typeof CAMPOS)[number],
    unknown
  >;
}

const MENSAJE_CONFLICTO =
  'Otra persona cambió este registro mientras lo editabas. Recarga para ver lo último.';

/**
 * Corrige o actualiza datos (nunca el identificador ni el estado del documento).
 * - Valida el resultado con las mismas reglas que al crear.
 * - Con `versionLeida` (updatedAt que vio el usuario) no pisa cambios de otra persona.
 */
export async function modificarRegistro(
  id: number,
  cambios: Partial<NuevoRegistroEntrada>,
  usuarioId: string,
  db: PrismaClient = prisma,
  opciones: { versionLeida?: Date } = {},
) {
  const fila = await db.registro.findFirst({
    where: { id, deletedAt: null },
    select: { updatedAt: true, estadoDocumento: true, ticketRetiro: true },
  });
  const actual = await registroComoEntrada(id, db);
  if (!fila || !actual) throw new ErrorDeNegocio('El registro no existe');
  if (opciones.versionLeida && fila.updatedAt.getTime() !== opciones.versionLeida.getTime()) {
    throw new ErrorDeNegocio(MENSAJE_CONFLICTO);
  }
  const antes = comoSalida(actual);
  const resultado = esquemaNuevoRegistro.safeParse({ ...actual, ...cambios });
  if (!resultado.success) {
    throw new ErrorDeNegocio(resultado.error.issues[0]?.message ?? 'Datos inválidos');
  }
  const despues = resultado.data;
  if (fila.ticketRetiro && !despues.fechaAlquiler) {
    throw new ErrorDeNegocio('Escribe la fecha en que retiró el disfraz');
  }
  if (
    fila.estadoDocumento === 'RETIRADO' &&
    calcularSaldo(despues.valorTotal, despues.valorRecibido) > 0
  ) {
    throw new ErrorDeNegocio('Un documento ya entregado no puede quedar con saldo pendiente');
  }

  const cambiados = CAMPOS.filter((c) => (antes[c] ?? null) !== (despues[c] ?? null));
  if (cambiados.length === 0) return { cambiados: [] as string[] };

  const elegir = (d: Partial<Record<(typeof CAMPOS)[number], unknown>>) =>
    Object.fromEntries(cambiados.map((c) => [c, d[c] ?? null]));

  try {
    await db.$transaction(async (tx) => {
      // Condicionado a la versión leída: si alguien cobró o cambió algo entre medio, no se pisa.
      const { count } = await tx.registro.updateMany({
        where: { id, updatedAt: fila.updatedAt },
        data: {
          ...despues,
          numeroDocumento: despues.numeroDocumento ?? null,
          montoGarantia: despues.montoGarantia ?? null,
          observacion: despues.observacion ?? null,
          fechaAlquiler: despues.fechaAlquiler ? aFechaSql(despues.fechaAlquiler) : null,
          fechaDevolucionAcordada: despues.fechaDevolucionAcordada
            ? aFechaSql(despues.fechaDevolucionAcordada)
            : null,
          fechaApartado: despues.fechaApartado ? aFechaSql(despues.fechaApartado) : null,
          updatedById: usuarioId,
        },
      });
      if (count === 0) throw new ErrorDeNegocio(MENSAJE_CONFLICTO);
      await registrarBitacora(tx, {
        registroId: id,
        usuarioId,
        accion: 'MODIFICAR',
        antes: elegir(antes),
        despues: elegir(despues),
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ErrorDeNegocio(
        `Ya hay un documento guardado con el ticket ${despues.ticketAlquiler}`,
      );
    }
    throw error;
  }
  return { cambiados };
}
