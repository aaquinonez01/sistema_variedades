import type { PrismaClient } from '@/generated/prisma/client';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro, type NuevoRegistro, type NuevoRegistroEntrada } from './esquemas';

const CAMPOS = [
  'ticketAlquiler',
  'tipoGarantia',
  'numeroDocumento',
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
 * Corrige o actualiza datos (nunca el identificador ni el estado del documento).
 * Valida el registro completo con las mismas reglas que al crearlo.
 */
export async function modificarRegistro(
  id: number,
  cambios: Partial<NuevoRegistroEntrada>,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const actual = await registroComoEntrada(id, db);
  if (!actual) throw new ErrorDeNegocio('El registro no existe');
  const antes = esquemaNuevoRegistro.parse(actual);
  const resultado = esquemaNuevoRegistro.safeParse({ ...actual, ...cambios });
  if (!resultado.success) {
    throw new ErrorDeNegocio(resultado.error.issues[0]?.message ?? 'Datos inválidos');
  }
  const despues = resultado.data;

  const cambiados = CAMPOS.filter((c) => (antes[c] ?? null) !== (despues[c] ?? null));
  if (cambiados.length === 0) return { cambiados: [] as string[] };

  const elegir = (d: NuevoRegistro) => Object.fromEntries(cambiados.map((c) => [c, d[c] ?? null]));

  try {
    await db.$transaction(async (tx) => {
      await tx.registro.update({
        where: { id },
        data: {
          ...despues,
          numeroDocumento: despues.numeroDocumento ?? null,
          observacion: despues.observacion ?? null,
          fechaAlquiler: aFechaSql(despues.fechaAlquiler),
          fechaDevolucionAcordada: despues.fechaDevolucionAcordada
            ? aFechaSql(despues.fechaDevolucionAcordada)
            : null,
          fechaApartado: despues.fechaApartado ? aFechaSql(despues.fechaApartado) : null,
          updatedById: usuarioId,
        },
      });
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
