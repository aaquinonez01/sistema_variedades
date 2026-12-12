import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { redondear2 } from '@/lib/dominio/montos';
import { hoyEnEcuador } from '@/lib/fecha';

export type Resumen = Awaited<ReturnType<typeof obtenerResumen>>;

/** Cifras del panel de inicio. "Hoy" se cuenta en hora de Ecuador. */
export async function obtenerResumen(db: PrismaClient = prisma) {
  const inicioDelDia = new Date(`${hoyEnEcuador()}T00:00:00-05:00`);

  const [totales, grupos, cargadosHoy, entregadosHoy, porSticker] = await Promise.all([
    db.$queryRaw<{ en_custodia: bigint; saldo: string | null }[]>`
      SELECT count(*) AS en_custodia, sum("valorTotal" - "valorRecibido") AS saldo
      FROM "Registro" WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL`,
    db.$queryRaw<{ grupo: number; cantidad: bigint }[]>`
      SELECT ((substring("ticketAlquiler" from 2)::int - 1) / 50) AS grupo, count(*) AS cantidad
      FROM "Registro" WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL
      GROUP BY 1 ORDER BY 1`,
    db.registro.count({ where: { deletedAt: null, createdAt: { gte: inicioDelDia } } }),
    db.registro.count({ where: { deletedAt: null, fechaRetiroDocumento: { gte: inicioDelDia } } }),
    // Un renglón por sticker: los 8 con actividad más reciente y cuántos movimientos tiene cada uno.
    db.bitacora.groupBy({
      by: ['registroId'],
      where: { registroId: { not: null } },
      _max: { id: true },
      _count: { _all: true },
      orderBy: { _max: { id: 'desc' } },
      take: 8,
    }),
  ]);
  const ultimos = await db.bitacora.findMany({
    where: { id: { in: porSticker.map((g) => g._max.id!) } },
    include: {
      usuario: { select: { name: true } },
      registro: { select: { id: true, ticketAlquiler: true, nombreCliente: true } },
    },
  });
  const ultimoPorId = new Map(ultimos.map((m) => [m.id, m]));

  return {
    enCustodia: Number(totales[0]?.en_custodia ?? 0),
    saldoPorCobrar: redondear2(Number(totales[0]?.saldo ?? 0)),
    cargadosHoy,
    entregadosHoy,
    porGrupo: grupos.map((g) => ({
      desde: g.grupo * 50 + 1,
      hasta: g.grupo * 50 + 50,
      cantidad: Number(g.cantidad),
    })),
    movimientos: porSticker.flatMap((g) => {
      const m = ultimoPorId.get(g._max.id!);
      if (!m?.registro) return [];
      return [
        {
          id: m.id,
          accion: m.accion,
          fecha: m.fecha,
          usuario: m.usuario?.name ?? 'Sistema',
          registroId: m.registro.id,
          ticket: m.registro.ticketAlquiler,
          cliente: m.registro.nombreCliente,
          cambios: m.cambios as {
            antes: Record<string, unknown> | null;
            despues: Record<string, unknown>;
          },
          /** Movimientos del sticker en total; el recorrido completo está en su ficha. */
          cantidad: g._count._all,
        },
      ];
    }),
  };
}
