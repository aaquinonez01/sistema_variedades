import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { avanceDelGrupo } from './cierre';

export type FichaGrupo = NonNullable<Awaited<ReturnType<typeof obtenerGrupo>>>;

/** Ficha del grupo: cuenta, avance, tickets con sus trajes, garantías y movimientos. */
export async function obtenerGrupo(id: number, db: PrismaClient = prisma) {
  const g = await db.grupo.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true } },
      registros: {
        where: { deletedAt: null },
        orderBy: { id: 'asc' },
        include: {
          garantia: { select: { id: true, tipo: true, numeroDocumento: true, monto: true } },
          trajes: {
            orderBy: { id: 'asc' },
            include: { devueltoPor: { select: { name: true } } },
          },
        },
      },
      garantias: {
        orderBy: { id: 'asc' },
        include: { entregadaPor: { select: { name: true } } },
      },
    },
  });
  if (!g) return null;
  const [avance, movimientos] = await Promise.all([
    avanceDelGrupo(db, id),
    db.bitacora.findMany({
      where: {
        OR: [{ modulo: 'GRUPOS', entidadId: String(id) }, { registro: { grupoId: id } }],
      },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 60,
      include: {
        usuario: { select: { name: true } },
        registro: { select: { ticketAlquiler: true } },
      },
    }),
  ]);
  return {
    id: g.id,
    nombre: g.nombre,
    responsable: g.responsable,
    celular: g.celular,
    observacion: g.observacion,
    totalAcordado: g.totalAcordado === null ? null : Number(g.totalAcordado),
    abonado: Number(g.abonado),
    cerradoEn: g.cerradoEn,
    createdAt: g.createdAt,
    creadoPor: g.createdBy.name,
    avance,
    tickets: g.registros.map((r) => ({
      id: r.id,
      ticketAlquiler: r.ticketAlquiler,
      nombreCliente: r.nombreCliente,
      celular: r.celular,
      esApartado: r.esApartado,
      cerrado: r.estadoDocumento === 'RETIRADO',
      valorTotal: Number(r.valorTotal),
      valorRecibido: Number(r.valorRecibido),
      fechaDevolucionAcordada: r.fechaDevolucionAcordada,
      garantia: r.garantia
        ? { ...r.garantia, monto: r.garantia.monto === null ? null : Number(r.garantia.monto) }
        : null,
      trajes: r.trajes.map((t) => ({
        id: t.id,
        descripcion: t.descripcion,
        piezas: t.piezas,
        ticketRetiro: t.ticketRetiro,
        fechaRetiro: t.fechaRetiro,
        devueltoEn: t.devueltoEn,
        devueltoPor: t.devueltoPor?.name ?? null,
      })),
    })),
    garantias: g.garantias.map((x) => ({
      id: x.id,
      tipo: x.tipo,
      numeroDocumento: x.numeroDocumento,
      monto: x.monto === null ? null : Number(x.monto),
      titular: x.titular,
      guardadaCon: x.guardadaCon,
      estado: x.estado,
      fechaEntrega: x.fechaEntrega,
      entregadaPor: x.entregadaPor?.name ?? null,
    })),
    sumaTickets: g.registros.reduce((s, r) => s + Number(r.valorTotal), 0),
    movimientos: movimientos.map((m) => ({
      id: m.id,
      accion: m.accion,
      fecha: m.fecha,
      usuario: m.usuario?.name ?? 'Sistema',
      ticket: m.registro?.ticketAlquiler ?? null,
      cambios: m.cambios as {
        antes: Record<string, unknown> | null;
        despues: Record<string, unknown>;
      },
    })),
  };
}

/** Grupos abiertos, para elegir uno al cargar un ticket. */
export async function gruposAbiertos(db: PrismaClient = prisma) {
  const grupos = await db.grupo.findMany({
    where: { cerradoEn: null },
    orderBy: { id: 'desc' },
    take: 100,
    select: {
      id: true,
      nombre: true,
      responsable: true,
      totalAcordado: true,
      abonado: true,
      registros: {
        where: { deletedAt: null },
        select: { valorTotal: true, valorRecibido: true },
      },
    },
  });
  return grupos.map((g) => {
    const suma = g.registros.reduce((s, r) => s + Number(r.valorTotal), 0);
    const pagado = Number(g.abonado) + g.registros.reduce((s, r) => s + Number(r.valorRecibido), 0);
    const total = g.totalAcordado === null ? suma : Number(g.totalAcordado);
    return {
      id: g.id,
      nombre: g.nombre,
      responsable: g.responsable,
      tickets: g.registros.length,
      acordado: g.totalAcordado !== null,
      total,
      saldo: calcularSaldo(total, pagado),
    };
  });
}
export type GrupoAbierto = Awaited<ReturnType<typeof gruposAbiertos>>[number];
