import type { Prisma } from '@/generated/prisma/client';
import { registrarAuditoria, type AccionAuditoria } from '@/features/auditoria/registrar';

export type AccionBitacora = Extract<
  AccionAuditoria,
  | 'CREAR'
  | 'MODIFICAR'
  | 'COBRAR'
  | 'PASAR_A_RETIRO'
  | 'MARCAR_RETIRADO'
  | 'DEVOLVER'
  | 'ENTREGAR_GARANTIA'
  | 'CERRAR'
>;

/** Deja constancia de un cambio en un sticker (módulo STICKERS de la auditoría). */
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
  return registrarAuditoria(tx, { modulo: 'STICKERS', ...datos });
}
