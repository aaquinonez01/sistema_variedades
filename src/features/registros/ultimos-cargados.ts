import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { hoyEnEcuador } from '@/lib/fecha';

/** Registros que el usuario cargó hoy (hora de Ecuador), del más reciente al más antiguo. */
export async function ultimosCargadosHoy(
  usuarioId: string,
  limite = 10,
  db: PrismaClient = prisma,
) {
  const inicioDelDia = new Date(`${hoyEnEcuador()}T00:00:00-05:00`);
  const filtro = { createdById: usuarioId, deletedAt: null, createdAt: { gte: inicioDelDia } };
  const [registros, total] = await Promise.all([
    db.registro.findMany({
      where: filtro,
      orderBy: { id: 'desc' },
      take: limite,
      select: {
        id: true,
        ticketAlquiler: true,
        nombreCliente: true,
        descripcionAlquiler: true,
        valorTotal: true,
        valorRecibido: true,
      },
    }),
    db.registro.count({ where: filtro }),
  ]);
  return {
    total,
    registros: registros.map((r) => ({
      id: r.id,
      ticket: r.ticketAlquiler,
      nombre: r.nombreCliente,
      descripcion: r.descripcionAlquiler,
      saldo: calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido)),
    })),
  };
}
