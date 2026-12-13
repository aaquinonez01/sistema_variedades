import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { devolverTrajes, entregarGarantia } from './devolver';
import { ErrorDeNegocio } from './errores';

/**
 * Atajo de la devolución completa de un ticket: recibe los trajes que faltan y entrega la
 * garantía (o cierra el registro si no dejó). Deja la prueba con fecha y usuario.
 */
export async function marcarRetirado(id: number, usuarioId: string, db: PrismaClient = prisma) {
  const r = await db.registro.findFirst({
    where: { id, deletedAt: null },
    select: {
      estadoDocumento: true,
      grupoId: true,
      garantiaId: true,
      trajes: { where: { devueltoEn: null }, select: { id: true, fechaRetiro: true } },
    },
  });
  if (!r) throw new ErrorDeNegocio('El registro no existe');
  if (r.estadoDocumento === 'RETIRADO') throw new ErrorDeNegocio('Este documento ya fue retirado');
  if (r.grupoId) throw new ErrorDeNegocio('Este ticket es de un grupo: se cierra desde el grupo');
  if (r.trajes.some((t) => !t.fechaRetiro)) {
    throw new ErrorDeNegocio('El apartado todavía no se retira');
  }
  if (r.trajes.length > 0) {
    await devolverTrajes({ trajeIds: r.trajes.map((t) => t.id), entregar: true }, usuarioId, db);
  } else if (r.garantiaId) {
    await entregarGarantia(r.garantiaId, usuarioId, db);
  } else {
    throw new ErrorDeNegocio('Primero cobra el saldo pendiente');
  }
  const cerrado = await db.registro.findUniqueOrThrow({
    where: { id },
    select: { fechaRetiroDocumento: true },
  });
  return { fechaRetiroDocumento: cerrado.fechaRetiroDocumento };
}
