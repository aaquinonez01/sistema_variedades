import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { redondear2 } from '@/lib/dominio/montos';
import { hoyEnEcuador } from '@/lib/fecha';

export type Resumen = Awaited<ReturnType<typeof obtenerResumen>>;

/** Cifras del panel de inicio. "Hoy" se cuenta en hora de Ecuador. */
export async function obtenerResumen(db: PrismaClient = prisma) {
  const inicioDelDia = new Date(`${hoyEnEcuador()}T00:00:00-05:00`);

  const [totales, grupos, cargadosHoy, entregadosHoy, movimientos] = await Promise.all([
    db.$queryRaw<{ en_custodia: bigint; saldo: string | null }[]>`
      SELECT count(*) AS en_custodia, sum("valorTotal" - "valorRecibido") AS saldo
      FROM "Registro" WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL`,
    db.$queryRaw<{ grupo: number; cantidad: bigint }[]>`
      SELECT ((substring("ticketAlquiler" from 2)::int - 1) / 50) AS grupo, count(*) AS cantidad
      FROM "Registro" WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL
      GROUP BY 1 ORDER BY 1`,
    db.registro.count({ where: { deletedAt: null, createdAt: { gte: inicioDelDia } } }),
    db.registro.count({ where: { deletedAt: null, fechaRetiroDocumento: { gte: inicioDelDia } } }),
    db.bitacora.findMany({
      orderBy: { fecha: 'desc' },
      take: 8,
      include: {
        usuario: { select: { name: true } },
        registro: { select: { id: true, ticketAlquiler: true, nombreCliente: true } },
      },
    }),
  ]);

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
    movimientos: movimientos.map((m) => ({
      id: m.id,
      accion: m.accion,
      fecha: m.fecha,
      usuario: m.usuario.name,
      registroId: m.registro.id,
      ticket: m.registro.ticketAlquiler,
      cliente: m.registro.nombreCliente,
      cambios: m.cambios as { despues?: Record<string, unknown> },
    })),
  };
}
