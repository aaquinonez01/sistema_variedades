import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio, mensajeTicketDuplicado } from './errores';
import type { NuevoRegistro } from './esquemas';

export async function crearRegistro(
  datos: NuevoRegistro,
  usuarioId: string,
  db: PrismaClient = prisma,
): Promise<{ id: number; ticketAlquiler: string }> {
  try {
    return await db.$transaction(async (tx) => {
      // Un apartado que aún no se retira no tiene fecha de alquiler ni devolución:
      // se fijan el día que el cliente vuelve con su ticket R.
      const pendiente = datos.esApartado && !datos.ticketRetiro;
      const registro = await tx.registro.create({
        data: {
          ...datos,
          fechaAlquiler: !pendiente && datos.fechaAlquiler ? aFechaSql(datos.fechaAlquiler) : null,
          fechaDevolucionAcordada:
            !pendiente && datos.fechaDevolucionAcordada
              ? aFechaSql(datos.fechaDevolucionAcordada)
              : null,
          fechaApartado: datos.fechaApartado ? aFechaSql(datos.fechaApartado) : null,
          // Un apartado que ya trae ticket R se cargó después de que el cliente retiró el disfraz.
          ...(datos.ticketRetiro && { etapa: 'RETIRO' as const, fechaRetiroDisfraz: new Date() }),
          createdById: usuarioId,
        },
        select: { id: true, ticketAlquiler: true },
      });
      await registrarBitacora(tx, {
        registroId: registro.id,
        usuarioId,
        accion: 'CREAR',
        despues: pendiente
          ? { ...datos, fechaAlquiler: undefined, fechaDevolucionAcordada: undefined }
          : datos,
      });
      return registro;
    });
  } catch (error) {
    const duplicado = mensajeTicketDuplicado(error, datos);
    if (duplicado) throw new ErrorDeNegocio(duplicado);
    throw error;
  }
}

/** Último ticket A cargado, para sugerir el siguiente. */
export async function ultimoTicketAlquiler(db: PrismaClient = prisma): Promise<string | null> {
  const ultimo = await db.registro.findFirst({
    where: { deletedAt: null },
    orderBy: { id: 'desc' },
    select: { ticketAlquiler: true },
  });
  return ultimo?.ticketAlquiler ?? null;
}
