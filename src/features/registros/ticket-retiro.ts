import type { Prisma } from '@/generated/prisma/client';
import { ErrorDeNegocio } from './errores';

/**
 * Un ticket R no se repite mientras haya trajes afuera con él (los trajes de una misma visita
 * lo comparten). El candado evita que dos personas anoten el mismo R a la vez.
 */
export async function revisarTicketRetiroLibre(tx: Prisma.TransactionClient, ticket: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'ticketR:' + ticket}))`;
  const enUso = await tx.traje.findFirst({
    where: {
      ticketRetiro: ticket,
      devueltoEn: null,
      registro: { deletedAt: null, estadoDocumento: 'GUARDADO' },
    },
    select: { registro: { select: { ticketAlquiler: true } } },
  });
  if (enUso) {
    throw new ErrorDeNegocio(
      `El ticket ${ticket} ya está en uso (${enUso.registro.ticketAlquiler}); usa otro`,
    );
  }
}
