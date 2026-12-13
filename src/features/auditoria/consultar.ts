import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { MODULOS, type Modulo } from './registrar';

export type FiltrosAuditoria = {
  modulo?: Modulo;
  usuarioId?: string;
  /** 'YYYY-MM-DD', días completos en hora de Ecuador. */
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
};

export type MovimientoAuditoria = Awaited<ReturnType<typeof paginaDeAuditoria>>['filas'][number];

export function esModulo(valor: unknown): valor is Modulo {
  return typeof valor === 'string' && (MODULOS as readonly string[]).includes(valor);
}

const inicioDelDia = (iso: string) => new Date(`${iso}T00:00:00-05:00`);

/** Movimientos de la auditoría, del más reciente al más antiguo, con a quién afectaron. */
export async function paginaDeAuditoria(f: FiltrosAuditoria = {}, db: PrismaClient = prisma) {
  const porPagina = f.porPagina ?? 30;
  const fecha: Prisma.DateTimeFilter = {
    ...(f.desde && { gte: inicioDelDia(f.desde) }),
    ...(f.hasta && { lt: new Date(inicioDelDia(f.hasta).getTime() + 86_400_000) }),
  };
  const where: Prisma.BitacoraWhereInput = {
    ...(f.modulo && { modulo: f.modulo }),
    ...(f.usuarioId && { usuarioId: f.usuarioId }),
    ...((f.desde || f.hasta) && { fecha }),
  };

  const total = await db.bitacora.count({ where });
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(Math.max(1, Math.trunc(f.pagina ?? 1) || 1), paginas);
  const filas = await db.bitacora.findMany({
    where,
    orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    skip: (pagina - 1) * porPagina,
    take: porPagina,
    include: {
      usuario: { select: { name: true } },
      registro: { select: { id: true, ticketAlquiler: true, nombreCliente: true } },
    },
  });

  // Usuarios afectados (módulos Usuarios y Accesos), en una sola consulta.
  const idsAfectados = [
    ...new Set(
      filas.filter((m) => m.modulo !== 'GRUPOS').flatMap((m) => (m.entidadId ? [m.entidadId] : [])),
    ),
  ];
  const idsGrupos = [
    ...new Set(
      filas
        .filter((m) => m.modulo === 'GRUPOS')
        .flatMap((m) => (m.entidadId ? [Number(m.entidadId)] : [])),
    ),
  ];
  const grupos = new Map(
    (
      await db.grupo.findMany({
        where: { id: { in: idsGrupos } },
        select: { id: true, nombre: true, responsable: true },
      })
    ).map((g) => [g.id, g]),
  );
  const afectados = new Map(
    (
      await db.user.findMany({
        where: { id: { in: idsAfectados } },
        select: { id: true, name: true, username: true },
      })
    ).map((u) => [u.id, u]),
  );

  return {
    total,
    pagina,
    paginas,
    porPagina,
    filas: filas.map((m) => {
      const afectado = m.entidadId ? afectados.get(m.entidadId) : undefined;
      const grupo =
        m.modulo === 'GRUPOS' && m.entidadId ? grupos.get(Number(m.entidadId)) : undefined;
      return {
        id: m.id,
        fecha: m.fecha,
        modulo: (esModulo(m.modulo) ? m.modulo : 'STICKERS') as Modulo,
        accion: m.accion,
        usuario: m.usuario?.name ?? 'Sistema',
        cambios: m.cambios as {
          antes: Record<string, unknown> | null;
          despues: Record<string, unknown>;
        },
        /** Sobre qué fue: un sticker o un grupo (con enlace a su ficha) o un usuario. */
        objetivo: grupo
          ? {
              tipo: 'grupo' as const,
              id: grupo.id,
              codigo: grupo.nombre,
              nombre: grupo.responsable,
            }
          : m.registro
            ? {
                tipo: 'sticker' as const,
                id: m.registro.id,
                codigo: m.registro.ticketAlquiler,
                nombre: m.registro.nombreCliente,
              }
            : afectado
              ? {
                  tipo: 'usuario' as const,
                  id: afectado.id,
                  codigo: afectado.username ?? '',
                  nombre: afectado.name,
                }
              : null,
      };
    }),
  };
}

/** Personas para el filtro "Quién", con cuántos movimientos tiene cada una. */
export async function usuariosConMovimientos(db: PrismaClient = prisma) {
  const grupos = await db.bitacora.groupBy({
    by: ['usuarioId'],
    where: { usuarioId: { not: null } },
    _count: { _all: true },
  });
  const usuarios = await db.user.findMany({
    where: { id: { in: grupos.map((g) => g.usuarioId!) } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  const cuenta = new Map(grupos.map((g) => [g.usuarioId, g._count._all]));
  return usuarios.map((u) => ({ id: u.id, nombre: u.name, movimientos: cuenta.get(u.id) ?? 0 }));
}
