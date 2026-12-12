import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo, redondear2 } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';

export type FichaRegistro = NonNullable<Awaited<ReturnType<typeof obtenerRegistro>>>;

/** Registro completo para la ficha, con saldo, grupo de 50 e historial de cambios. */
export async function obtenerRegistro(id: number, db: PrismaClient = prisma) {
  const r = await db.registro.findFirst({
    where: { id, deletedAt: null },
    include: {
      createdBy: { select: { name: true } },
      bitacora: {
        // Varios cambios de una misma operación comparten la hora: el id da el orden real.
        orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
        include: { usuario: { select: { name: true } } },
      },
    },
  });
  if (!r) return null;
  const valorTotal = Number(r.valorTotal);
  const valorRecibido = Number(r.valorRecibido);
  // Lo cobrado después de registrar, según el historial; lo demás se pagó al registrar.
  let pagadoAlRetirar = 0;
  let pagadoDespues = 0;
  for (const b of r.bitacora) {
    if (b.accion !== 'COBRAR') continue;
    const d = (b.cambios as { despues?: { cobrado?: unknown; momento?: unknown } }).despues;
    const cobrado = Number(d?.cobrado ?? 0);
    if (d?.momento === 'RETIRO') pagadoAlRetirar += cobrado;
    else pagadoDespues += cobrado;
  }
  pagadoAlRetirar = redondear2(pagadoAlRetirar);
  pagadoDespues = redondear2(pagadoDespues);
  return {
    ...r,
    valorTotal,
    valorRecibido,
    montoGarantia: r.montoGarantia === null ? null : Number(r.montoGarantia),
    saldo: calcularSaldo(valorTotal, valorRecibido),
    pagos: {
      alRegistrar: Math.max(0, redondear2(valorRecibido - pagadoAlRetirar - pagadoDespues)),
      alRetirar: pagadoAlRetirar,
      despues: pagadoDespues,
    },
    grupo: grupoDeTicket(r.ticketAlquiler),
    creadoPor: r.createdBy.name,
    bitacora: r.bitacora.map((b) => ({
      id: b.id,
      accion: b.accion,
      fecha: b.fecha,
      usuario: b.usuario?.name ?? 'Sistema',
      cambios: b.cambios as {
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown>;
      },
    })),
  };
}
