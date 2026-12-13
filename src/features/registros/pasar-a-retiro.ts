import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { abonarGrupoEnTx, cobrarEnTransaccion } from './cobrar-saldo';
import { bloquearRegistros } from './cuentas';
import { ErrorDeNegocio } from './errores';
import {
  esquemaPasarARetiro,
  type DatosGarantia,
  type PasarARetiro,
  type PasarARetiroEntrada,
} from './esquemas';
import { borrarSiHuerfana, garantiaParaTicket } from './garantias';
import { revisarTicketRetiroLibre } from './ticket-retiro';

type Tx = Prisma.TransactionClient;

function validar(entrada: PasarARetiroEntrada): PasarARetiro {
  const datos = esquemaPasarARetiro.safeParse(entrada);
  if (!datos.success) throw new ErrorDeNegocio(datos.error.issues[0]!.message);
  return datos.data;
}

const datosDelRegistro = {
  id: true,
  ticketAlquiler: true,
  nombreCliente: true,
  esApartado: true,
  estadoDocumento: true,
  grupoId: true,
  garantiaId: true,
  fechaAlquiler: true,
  fechaDevolucionAcordada: true,
  garantia: {
    select: {
      tipo: true,
      numeroDocumento: true,
      monto: true,
      grupoId: true,
      _count: { select: { registros: true } },
    },
  },
  trajes: {
    select: { id: true, descripcion: true, fechaRetiro: true, ticketRetiro: true },
    orderBy: { id: 'asc' },
  },
} as const;
type RegistroParaRetiro = Prisma.RegistroGetPayload<{ select: typeof datosDelRegistro }>;

/** Saca los trajes elegidos de un ticket: anota el ticket R, la fecha y lo deja en el historial. */
async function retirarTrajesDe(
  tx: Tx,
  r: RegistroParaRetiro,
  trajeIds: number[],
  datos: PasarARetiro,
  usuarioId: string,
  cambioGarantia: Record<string, unknown>,
) {
  const fechaRetiroDisfraz = new Date();
  const { count } = await tx.traje.updateMany({
    where: { id: { in: trajeIds }, registroId: r.id, fechaRetiro: null },
    data: { ticketRetiro: datos.ticketRetiro, fechaRetiro: fechaRetiroDisfraz },
  });
  // Condicionado: si dos personas retiran los mismos trajes a la vez, solo una lo logra.
  if (count !== trajeIds.length) {
    throw new ErrorDeNegocio('Los trajes cambiaron; recarga e intenta de nuevo');
  }
  const fechas = {
    // La fecha de alquiler es la del primer retiro; la devolución acordada se puede actualizar.
    ...(!r.fechaAlquiler && { fechaAlquiler: aFechaSql(datos.fechaAlquiler) }),
    ...(datos.fechaDevolucionAcordada && {
      fechaDevolucionAcordada: aFechaSql(datos.fechaDevolucionAcordada),
    }),
  };
  await tx.registro.update({
    where: { id: r.id },
    data: { etapa: 'RETIRO', ...fechas, updatedById: usuarioId },
  });
  const descripciones = r.trajes.filter((t) => trajeIds.includes(t.id)).map((t) => t.descripcion);
  await registrarBitacora(tx, {
    registroId: r.id,
    usuarioId,
    accion: 'PASAR_A_RETIRO',
    antes: {
      ticketRetiro: null,
      ...(!r.fechaAlquiler && { fechaAlquiler: null }),
      ...(datos.fechaDevolucionAcordada && {
        fechaDevolucionAcordada: r.fechaDevolucionAcordada?.toISOString().slice(0, 10) ?? null,
      }),
    },
    despues: {
      ticketRetiro: datos.ticketRetiro,
      trajes: descripciones,
      fechaRetiroDisfraz,
      ...(!r.fechaAlquiler && { fechaAlquiler: datos.fechaAlquiler }),
      ...(datos.fechaDevolucionAcordada && {
        fechaDevolucionAcordada: datos.fechaDevolucionAcordada,
      }),
      ...(datos.retiradoPor && { titular: datos.retiradoPor }),
      ...cambioGarantia,
    },
  });
}

function garantiaComoCambio(g: DatosGarantia) {
  return {
    tipoGarantia: g.tipoGarantia,
    numeroDocumento: g.numeroDocumento ?? null,
    montoGarantia: g.montoGarantia ?? null,
  };
}

/**
 * Fuera de grupos, la garantía que deja al retirar reemplaza a la del ticket: si era solo suya
 * se corrige ahí mismo; si la compartía con otros tickets, este pasa a tener la suya.
 */
async function actualizarGarantiaDelTicket(
  tx: Tx,
  r: RegistroParaRetiro,
  g: DatosGarantia,
  usuarioId: string,
) {
  if (g.tipoGarantia === 'NINGUNO') {
    if (r.garantiaId) {
      await tx.registro.update({ where: { id: r.id }, data: { garantiaId: null } });
      await borrarSiHuerfana(tx, r.garantiaId);
    }
    return;
  }
  if (r.garantiaId && r.garantia && r.garantia._count.registros === 1 && !r.garantia.grupoId) {
    await tx.garantia.update({
      where: { id: r.garantiaId },
      data: {
        tipo: g.tipoGarantia,
        numeroDocumento: g.numeroDocumento ?? null,
        monto: g.tipoGarantia === 'DINERO' ? (g.montoGarantia ?? null) : null,
      },
    });
    return;
  }
  const nueva = await garantiaParaTicket(tx, g, {
    titular: r.nombreCliente,
    ticketAlquiler: r.ticketAlquiler,
    grupoId: null,
    usuarioId,
  });
  await tx.registro.update({ where: { id: r.id }, data: { garantiaId: nueva!.id } });
}

/**
 * El cliente que apartó vuelve con su ticket R y se lleva los trajes (todos o los que elija).
 * Ese día queda como fecha de alquiler, se anota la devolución acordada, la garantía si recién
 * la deja y, si paga, el pago. Todo o nada.
 */
export async function pasarARetiro(
  id: number,
  entrada: PasarARetiroEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const datos = validar(entrada);
  return db.$transaction(async (tx) => {
    await bloquearRegistros(tx, [id]);
    const r = await tx.registro.findFirst({
      where: { id, deletedAt: null },
      select: datosDelRegistro,
    });
    if (!r) throw new ErrorDeNegocio('El registro no existe');
    if (!r.esApartado) throw new ErrorDeNegocio('Solo los apartados pasan a Retiro');
    if (r.estadoDocumento === 'RETIRADO') throw new ErrorDeNegocio('Este registro ya está cerrado');
    const pendientes = r.trajes.filter((t) => !t.fechaRetiro);
    if (pendientes.length === 0) {
      const ya = r.trajes.find((t) => t.ticketRetiro)?.ticketRetiro;
      throw new ErrorDeNegocio(`Este apartado ya pasó a Retiro con el ticket ${ya ?? ''}`.trim());
    }
    const trajeIds = datos.trajeIds ?? pendientes.map((t) => t.id);
    if (trajeIds.some((tid) => !pendientes.some((p) => p.id === tid))) {
      throw new ErrorDeNegocio('Esos trajes ya se retiraron o no son de este ticket');
    }
    await revisarTicketRetiroLibre(tx, datos.ticketRetiro);

    let cambioGarantia: Record<string, unknown> = {};
    if (datos.garantia) {
      if (r.grupoId) {
        // En un grupo, quien retira deja su propia garantía, que queda con el grupo.
        await garantiaParaTicket(tx, datos.garantia, {
          titular: datos.garantia.titular ?? datos.retiradoPor ?? r.nombreCliente,
          ticketAlquiler: r.ticketAlquiler,
          grupoId: r.grupoId,
          usuarioId,
        });
      } else {
        await actualizarGarantiaDelTicket(tx, r, datos.garantia, usuarioId);
      }
      cambioGarantia = garantiaComoCambio(datos.garantia);
    }
    await retirarTrajesDe(tx, r, trajeIds, datos, usuarioId, cambioGarantia);
    const cobro = datos.pago
      ? await cobrarEnTransaccion(tx, id, datos.pago, usuarioId, 'RETIRO')
      : null;
    return { ticketRetiro: datos.ticketRetiro, ...(cobro && { saldo: cobro.saldo }) };
  });
}

/**
 * Alguien del grupo viene por varios trajes, aunque sean de distintos tickets A: recibe un
 * ticket R por todos, puede dejar su propia garantía y abonar a la cuenta del grupo.
 */
export async function retirarDelGrupo(
  grupoId: number,
  entrada: PasarARetiroEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const datos = validar(entrada);
  if (!datos.trajeIds) throw new ErrorDeNegocio('Elige los trajes que se lleva');
  const trajeIds = datos.trajeIds;
  return db.$transaction(async (tx) => {
    const trajes = await tx.traje.findMany({
      where: { id: { in: trajeIds } },
      select: { id: true, fechaRetiro: true, registroId: true },
    });
    const registroIds = [...new Set(trajes.map((t) => t.registroId))];
    await bloquearRegistros(tx, registroIds);
    const registros = await tx.registro.findMany({
      where: { id: { in: registroIds }, deletedAt: null },
      select: datosDelRegistro,
      orderBy: { id: 'asc' },
    });
    if (
      trajes.length !== trajeIds.length ||
      registros.length !== registroIds.length ||
      registros.some((r) => r.grupoId !== grupoId)
    ) {
      throw new ErrorDeNegocio('Esos trajes no son de este grupo');
    }
    if (trajes.some((t) => t.fechaRetiro)) {
      throw new ErrorDeNegocio('Alguno de esos trajes ya se retiró; recarga e intenta de nuevo');
    }
    if (registros.some((r) => r.estadoDocumento === 'RETIRADO')) {
      throw new ErrorDeNegocio('Alguno de esos tickets ya está cerrado');
    }
    await revisarTicketRetiroLibre(tx, datos.ticketRetiro);

    let cambioGarantia: Record<string, unknown> = {};
    if (datos.garantia && datos.garantia.tipoGarantia !== 'NINGUNO') {
      await garantiaParaTicket(tx, datos.garantia, {
        titular: datos.garantia.titular ?? datos.retiradoPor ?? 'Integrante del grupo',
        ticketAlquiler: registros[0]!.ticketAlquiler,
        grupoId,
        usuarioId,
      });
      cambioGarantia = garantiaComoCambio(datos.garantia);
    }
    for (const r of registros) {
      const suyos = trajes.filter((t) => t.registroId === r.id).map((t) => t.id);
      await retirarTrajesDe(tx, r, suyos, datos, usuarioId, cambioGarantia);
    }
    const abono = datos.pago
      ? await abonarGrupoEnTx(tx, grupoId, datos.pago, usuarioId, 'RETIRO')
      : null;
    return { ticketRetiro: datos.ticketRetiro, ...(abono && { saldo: abono.saldo }) };
  });
}
