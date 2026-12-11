import type { Prisma } from '@/generated/prisma/client';

export type AccionBitacora =
  'CREAR' | 'MODIFICAR' | 'COBRAR' | 'PASAR_A_RETIRO' | 'MARCAR_RETIRADO';

/** Deja constancia de un cambio. Se llama dentro de la misma transacción que el cambio. */
export function registrarBitacora(
  tx: Prisma.TransactionClient,
  datos: {
    registroId: number;
    usuarioId: string;
    accion: AccionBitacora;
    antes?: Record<string, unknown>;
    despues: Record<string, unknown>;
  },
) {
  const { registroId, usuarioId, accion, antes, despues } = datos;
  return tx.bitacora.create({
    data: {
      registroId,
      usuarioId,
      accion,
      cambios: JSON.parse(JSON.stringify({ antes: antes ?? null, despues })),
    },
  });
}
