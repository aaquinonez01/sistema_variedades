import type { PrismaClient } from '@/generated/prisma/client';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { cuentaDeGrupo } from './cuentas';
import { ErrorDeNegocio } from './errores';
import {
  esquemaNuevoRegistro,
  resumenDeTrajes,
  type NuevoRegistro,
  type NuevoRegistroEntrada,
} from './esquemas';
import { borrarSiHuerfana, garantiaParaTicket } from './garantias';

/** Datos que se comparan para saber qué cambió (los trajes se comparan aparte). */
const CAMPOS = [
  'ticketAlquiler',
  'tipoGarantia',
  'numeroDocumento',
  'montoGarantia',
  'nombreCliente',
  'celular',
  'valorTotal',
  'valorRecibido',
  'fechaAlquiler',
  'fechaDevolucionAcordada',
  'esApartado',
  'fechaApartado',
  'observacion',
] as const satisfies readonly (keyof NuevoRegistro)[];
type Campo = (typeof CAMPOS)[number];
const CAMPOS_GARANTIA: readonly Campo[] = ['tipoGarantia', 'numeroDocumento', 'montoGarantia'];

const iso = (f: Date | null) => (f ? f.toISOString().slice(0, 10) : '');

/** Valores actuales del registro en la forma en que los escribe el formulario. */
export async function registroComoEntrada(
  id: number,
  db: PrismaClient = prisma,
): Promise<NuevoRegistroEntrada | null> {
  const r = await db.registro.findFirst({
    where: { id, deletedAt: null },
    include: {
      garantia: true,
      trajes: { orderBy: { id: 'asc' }, select: { id: true, descripcion: true, piezas: true } },
    },
  });
  if (!r) return null;
  return {
    ticketAlquiler: r.ticketAlquiler,
    tipoGarantia: r.garantia?.tipo ?? 'NINGUNO',
    numeroDocumento: r.garantia?.numeroDocumento ?? '',
    montoGarantia: r.garantia?.monto == null ? '' : Number(r.garantia.monto),
    nombreCliente: r.nombreCliente,
    celular: r.celular,
    trajes: r.trajes,
    valorTotal: Number(r.valorTotal),
    valorRecibido: Number(r.valorRecibido),
    fechaAlquiler: iso(r.fechaAlquiler),
    fechaDevolucionAcordada: iso(r.fechaDevolucionAcordada),
    esApartado: r.esApartado,
    fechaApartado: iso(r.fechaApartado),
    observacion: r.observacion ?? '',
    grupo: r.grupoId ? { modo: 'EXISTENTE', grupoId: r.grupoId } : { modo: 'NINGUNO' },
  };
}

/**
 * Valores actuales tal cual están guardados, sin validar: un registro antiguo o importado
 * puede no cumplir las reglas de hoy y aun así tiene que poder corregirse.
 */
function comoSalida(e: NuevoRegistroEntrada): Record<Campo, unknown> {
  const vacioANulo = (v: unknown) => (v === '' || v === undefined ? null : v);
  return Object.fromEntries(CAMPOS.map((c) => [c, vacioANulo(e[c])])) as Record<Campo, unknown>;
}

const textoTrajes = (t: { descripcion: string; piezas: number | string }[]) =>
  t.map((x) => `${String(x.descripcion).trim()} (${Number(x.piezas)})`);

const MENSAJE_CONFLICTO =
  'Otra persona cambió este registro mientras lo editabas. Recarga para ver lo último.';

/**
 * Corrige o actualiza datos (nunca el identificador ni el estado del documento).
 * - Valida el resultado con las mismas reglas que al crear.
 * - Con `versionLeida` (updatedAt que vio el usuario) no pisa cambios de otra persona.
 * - La garantía se corrige donde está: si la comparte con otros tickets, es el mismo documento.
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
    select: {
      updatedAt: true,
      estadoDocumento: true,
      grupoId: true,
      garantiaId: true,
      garantia: { select: { estado: true } },
      trajes: {
        select: { id: true, fechaRetiro: true, devueltoEn: true, ticketRetiro: true },
        orderBy: { id: 'asc' },
      },
    },
  });
  const actual = await registroComoEntrada(id, db);
  if (!fila || !actual) throw new ErrorDeNegocio('El registro no existe');
  if (opciones.versionLeida && fila.updatedAt.getTime() !== opciones.versionLeida.getTime()) {
    throw new ErrorDeNegocio(MENSAJE_CONFLICTO);
  }
  const antes = comoSalida(actual);
  // El grupo no se cambia desde aquí.
  const resultado = esquemaNuevoRegistro.safeParse({ ...actual, ...cambios, grupo: actual.grupo });
  if (!resultado.success) {
    throw new ErrorDeNegocio(resultado.error.issues[0]?.message ?? 'Datos inválidos');
  }
  const despues = resultado.data;
  const retirado = fila.trajes.some((t) => t.fechaRetiro);
  if (retirado && !despues.fechaAlquiler) {
    throw new ErrorDeNegocio('Escribe la fecha en que retiró el disfraz');
  }
  const cerrado = fila.estadoDocumento === 'RETIRADO';
  if (cerrado && !fila.grupoId && calcularSaldo(despues.valorTotal, despues.valorRecibido) > 0) {
    throw new ErrorDeNegocio('Un documento ya entregado no puede quedar con saldo pendiente');
  }

  const cambiados: string[] = CAMPOS.filter((c) => (antes[c] ?? null) !== (despues[c] ?? null));
  const trajesAntes = textoTrajes(actual.trajes as { descripcion: string; piezas: number }[]);
  const trajesDespues = textoTrajes(despues.trajes);
  const cambianTrajes =
    JSON.stringify(trajesAntes) !== JSON.stringify(trajesDespues) ||
    despues.trajes.some((t) => !t.id);
  if (cambianTrajes) cambiados.push('trajes');
  if (cambiados.length === 0) return { cambiados: [] as string[] };

  const cambiaGarantia = CAMPOS_GARANTIA.some((c) => cambiados.includes(c));
  if (cambiaGarantia && fila.garantia?.estado === 'RETIRADO') {
    throw new ErrorDeNegocio('La garantía ya se entregó; no se puede cambiar');
  }
  // Trajes: se corrigen los que hay, se agregan nuevos y se quitan los que no volvieron todavía.
  const idsQuedan = new Set(despues.trajes.flatMap((t) => (t.id ? [t.id] : [])));
  if ([...idsQuedan].some((tid) => !fila.trajes.some((t) => t.id === tid))) {
    throw new ErrorDeNegocio('Ese traje no es de este ticket');
  }
  const quitados = fila.trajes.filter((t) => !idsQuedan.has(t.id));
  if (cerrado && (quitados.length > 0 || despues.trajes.some((t) => !t.id))) {
    throw new ErrorDeNegocio('En un registro cerrado solo se corrige la descripción de los trajes');
  }
  if (quitados.some((t) => t.devueltoEn)) {
    throw new ErrorDeNegocio('No se puede quitar un traje que ya fue devuelto');
  }
  // Un traje nuevo sale igual que los demás: ya retirado si el ticket ya salió.
  const salida = fila.trajes.find((t) => t.fechaRetiro);

  const elegir = (d: Partial<Record<string, unknown>>) =>
    Object.fromEntries(cambiados.map((c) => [c, d[c] ?? null]));

  try {
    await db.$transaction(async (tx) => {
      // Condicionado a la versión leída: si alguien cobró o cambió algo entre medio, no se pisa.
      const { count } = await tx.registro.updateMany({
        where: { id, updatedAt: fila.updatedAt },
        data: {
          ticketAlquiler: despues.ticketAlquiler,
          nombreCliente: despues.nombreCliente,
          celular: despues.celular,
          ...resumenDeTrajes(despues.trajes),
          valorTotal: despues.valorTotal,
          valorRecibido: despues.valorRecibido,
          esApartado: despues.esApartado,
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

      if (cambianTrajes) {
        if (quitados.length) {
          await tx.traje.deleteMany({ where: { id: { in: quitados.map((t) => t.id) } } });
        }
        for (const t of despues.trajes) {
          if (t.id) {
            await tx.traje.update({
              where: { id: t.id },
              data: { descripcion: t.descripcion, piezas: t.piezas },
            });
          } else {
            await tx.traje.create({
              data: {
                registroId: id,
                descripcion: t.descripcion,
                piezas: t.piezas,
                fechaRetiro: salida ? new Date() : null,
                ticketRetiro: salida?.ticketRetiro ?? null,
              },
            });
          }
        }
      }

      if (cambiaGarantia) {
        if (despues.tipoGarantia === 'NINGUNO') {
          if (fila.garantiaId) {
            await tx.registro.update({ where: { id }, data: { garantiaId: null } });
            await borrarSiHuerfana(tx, fila.garantiaId);
          }
        } else if (fila.garantiaId) {
          // El cliente cambió de documento: es el mismo lugar de guardado para todos sus tickets.
          await tx.garantia.update({
            where: { id: fila.garantiaId },
            data: {
              tipo: despues.tipoGarantia,
              numeroDocumento: despues.numeroDocumento ?? null,
              monto: despues.tipoGarantia === 'DINERO' ? (despues.montoGarantia ?? null) : null,
            },
          });
        } else {
          const g = await garantiaParaTicket(tx, despues, {
            titular: despues.nombreCliente,
            ticketAlquiler: despues.ticketAlquiler,
            grupoId: fila.grupoId,
            usuarioId,
          });
          await tx.registro.update({ where: { id }, data: { garantiaId: g!.id } });
        }
      }

      if (fila.grupoId) {
        const cuenta = await cuentaDeGrupo(tx, fila.grupoId);
        if (cuenta.saldo < 0) throw new ErrorDeNegocio('Lo recibido supera el total del grupo');
      }

      await registrarBitacora(tx, {
        registroId: id,
        usuarioId,
        accion: 'MODIFICAR',
        antes: elegir({ ...antes, trajes: trajesAntes }),
        despues: elegir({ ...despues, trajes: trajesDespues }),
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
