import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio, mensajeTicketDuplicado } from './errores';
import { esquemaPasarARetiro, type PasarARetiroEntrada } from './esquemas';

/**
 * El cliente que apartó vuelve con su ticket R y se lleva el disfraz: se actualiza el mismo
 * registro (no se crea otro) y, si recién deja su documento, se anota la garantía.
 */
export async function pasarARetiro(
  id: number,
  entrada: PasarARetiroEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const datos = esquemaPasarARetiro.safeParse(entrada);
  if (!datos.success) throw new ErrorDeNegocio(datos.error.issues[0]!.message);
  const { ticketRetiro, ...garantia } = datos.data as {
    ticketRetiro: string;
    tipoGarantia?: string;
    numeroDocumento?: string;
  };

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
            tipoGarantia: garantia.tipoGarantia as typeof r.tipoGarantia,
            numeroDocumento:
              garantia.tipoGarantia === 'NINGUNO' ? null : (garantia.numeroDocumento ?? null),
          }
        : {};
      const fechaRetiroDisfraz = new Date();
      // Condicionado: si dos personas lo pasan a la vez, solo una anota su ticket.
      const { count } = await tx.registro.updateMany({
        where: { id, ticketRetiro: null, estadoDocumento: 'GUARDADO', deletedAt: null },
        data: {
          ticketRetiro,
          etapa: 'RETIRO',
          fechaRetiroDisfraz,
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
          ...(garantia.tipoGarantia && {
            tipoGarantia: r.tipoGarantia,
            numeroDocumento: r.numeroDocumento,
          }),
        },
        despues: { ticketRetiro, fechaRetiroDisfraz, ...cambioGarantia },
      });
      return { ticketRetiro };
    });
  } catch (error) {
    const duplicado = mensajeTicketDuplicado(error, { ticketRetiro });
    if (duplicado) throw new ErrorDeNegocio(duplicado);
    throw error;
  }
}
