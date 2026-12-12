import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { cobrarEnTransaccion } from './cobrar-saldo';
import { ErrorDeNegocio, mensajeTicketDuplicado } from './errores';
import { esquemaPasarARetiro, type PasarARetiroEntrada } from './esquemas';

/**
 * El cliente que apartó vuelve con su ticket R y se lleva el disfraz: se actualiza el mismo
 * registro (no se crea otro). Ese día queda como fecha de alquiler, se anota la devolución
 * acordada, la garantía si recién la deja y, si paga, el pago del resto. Todo o nada.
 */
export async function pasarARetiro(
  id: number,
  entrada: PasarARetiroEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const datos = esquemaPasarARetiro.safeParse(entrada);
  if (!datos.success) throw new ErrorDeNegocio(datos.error.issues[0]!.message);
  const { ticketRetiro, fechaAlquiler, fechaDevolucionAcordada, pago, ...garantia } = datos.data;

  try {
    return await db.$transaction(async (tx) => {
      const r = await tx.registro.findFirst({
        where: { id, deletedAt: null },
        select: {
          esApartado: true,
          estadoDocumento: true,
          ticketRetiro: true,
          tipoGarantia: true,
          numeroDocumento: true,
          montoGarantia: true,
          fechaDevolucionAcordada: true,
        },
      });
      if (!r) throw new ErrorDeNegocio('El registro no existe');
      if (!r.esApartado) throw new ErrorDeNegocio('Solo los apartados pasan a Retiro');
      if (r.estadoDocumento === 'RETIRADO')
        throw new ErrorDeNegocio('Este documento ya fue retirado');
      if (r.ticketRetiro) {
        throw new ErrorDeNegocio(`Este apartado ya pasó a Retiro con el ticket ${r.ticketRetiro}`);
      }
      const cambioGarantia = garantia.tipoGarantia
        ? {
            tipoGarantia: garantia.tipoGarantia,
            numeroDocumento: garantia.numeroDocumento ?? null,
            montoGarantia: garantia.montoGarantia ?? null,
          }
        : {};
      const fechaRetiroDisfraz = new Date();
      const fechas = {
        fechaAlquiler: aFechaSql(fechaAlquiler),
        ...(fechaDevolucionAcordada && {
          fechaDevolucionAcordada: aFechaSql(fechaDevolucionAcordada),
        }),
      };
      // Condicionado: si dos personas lo pasan a la vez, solo una anota su ticket.
      const { count } = await tx.registro.updateMany({
        where: { id, ticketRetiro: null, estadoDocumento: 'GUARDADO', deletedAt: null },
        data: {
          ticketRetiro,
          etapa: 'RETIRO',
          fechaRetiroDisfraz,
          ...fechas,
          ...cambioGarantia,
          updatedById: usuarioId,
        },
      });
      if (count === 0) throw new ErrorDeNegocio('El registro cambió; recarga e intenta de nuevo');
      await registrarBitacora(tx, {
        registroId: id,
        usuarioId,
        accion: 'PASAR_A_RETIRO',
        antes: {
          ticketRetiro: null,
          fechaAlquiler: null,
          ...(fechaDevolucionAcordada && {
            fechaDevolucionAcordada: r.fechaDevolucionAcordada?.toISOString().slice(0, 10) ?? null,
          }),
          ...(garantia.tipoGarantia && {
            tipoGarantia: r.tipoGarantia,
            numeroDocumento: r.numeroDocumento,
            montoGarantia: r.montoGarantia === null ? null : Number(r.montoGarantia),
          }),
        },
        despues: {
          ticketRetiro,
          fechaRetiroDisfraz,
          fechaAlquiler,
          ...(fechaDevolucionAcordada && { fechaDevolucionAcordada }),
          ...cambioGarantia,
        },
      });
      const cobro = pago ? await cobrarEnTransaccion(tx, id, pago, usuarioId, 'RETIRO') : null;
      return { ticketRetiro, ...(cobro && { saldo: cobro.saldo }) };
    });
  } catch (error) {
    const duplicado = mensajeTicketDuplicado(error, { ticketRetiro });
    if (duplicado) throw new ErrorDeNegocio(duplicado);
    throw error;
  }
}
