import type { Prisma } from '@/generated/prisma/client';

/** Módulos del sistema que dejan rastro. Al sumar uno nuevo, agrégalo aquí y en `formato.ts`. */
export const MODULOS = ['STICKERS', 'GRUPOS', 'USUARIOS', 'ACCESOS'] as const;
export type Modulo = (typeof MODULOS)[number];

export type AccionAuditoria =
  // Stickers
  | 'CREAR'
  | 'MODIFICAR'
  | 'COBRAR'
  | 'PASAR_A_RETIRO'
  | 'MARCAR_RETIRADO'
  | 'DEVOLVER'
  | 'ENTREGAR_GARANTIA'
  | 'CERRAR'
  // Grupos
  | 'CREAR_GRUPO'
  | 'MODIFICAR_GRUPO'
  | 'ABONAR_GRUPO'
  | 'CERRAR_GRUPO'
  // Usuarios
  | 'CREAR_USUARIO'
  | 'DESACTIVAR_USUARIO'
  | 'REACTIVAR_USUARIO'
  | 'CAMBIAR_CLAVE'
  // Accesos
  | 'INICIAR_SESION';

export type EntradaAuditoria = {
  modulo: Modulo;
  accion: AccionAuditoria;
  /** Quién lo hizo; `null` = el sistema. */
  usuarioId: string | null;
  registroId?: number;
  entidadId?: string;
  antes?: Record<string, unknown>;
  despues: Record<string, unknown>;
};

/**
 * Datos de una fila de auditoría. Se escribe dentro de la misma transacción que el cambio:
 * si el cambio no se guarda, tampoco su rastro, y al revés.
 */
export function datosAuditoria(e: EntradaAuditoria): Prisma.BitacoraUncheckedCreateInput {
  return {
    modulo: e.modulo,
    accion: e.accion,
    usuarioId: e.usuarioId,
    registroId: e.registroId ?? null,
    entidadId: e.entidadId ?? null,
    // JSON limpio: fechas a texto y sin `undefined`.
    cambios: JSON.parse(JSON.stringify({ antes: e.antes ?? null, despues: e.despues })),
  };
}

export function registrarAuditoria(tx: Prisma.TransactionClient, e: EntradaAuditoria) {
  return tx.bitacora.create({ data: datosAuditoria(e) });
}
