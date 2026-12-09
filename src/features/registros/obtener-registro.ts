import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';

export type FichaRegistro = NonNullable<Awaited<ReturnType<typeof obtenerRegistro>>>;

/** Registro completo para la ficha, con saldo, grupo de 50 e historial de cambios. */
export async function obtenerRegistro(id: number, db: PrismaClient = prisma) {
  const r = await db.registro.findFirst({
    where: { id, deletedAt: null },
    include: {
      createdBy: { select: { name: true } },
      bitacora: {
        orderBy: { fecha: 'desc' },
        include: { usuario: { select: { name: true } } },
      },
    },
  });
  if (!r) return null;
  const valorTotal = Number(r.valorTotal);
  const valorRecibido = Number(r.valorRecibido);
  return {
    ...r,
    valorTotal,
    valorRecibido,
    saldo: calcularSaldo(valorTotal, valorRecibido),
    grupo: grupoDeTicket(r.ticketAlquiler),
    creadoPor: r.createdBy.name,
    bitacora: r.bitacora.map((b) => ({
      id: b.id,
      accion: b.accion,
      fecha: b.fecha,
      usuario: b.usuario.name,
      cambios: b.cambios as {
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown>;
      },
    })),
  };
}
