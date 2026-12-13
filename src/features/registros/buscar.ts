import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';
import { aFechaSql } from '@/lib/fecha';
import { avanceDelGrupo } from './cierre';
import { cuentaDeGrupo } from './cuentas';
import { detectarBusqueda } from './detectar-busqueda';

export type ResultadoBusqueda = ReturnType<typeof aResultado>;
export type EstadoFiltro = 'GUARDADO' | 'RETIRADO';
export type FiltrosBusqueda = {
  fecha?: string;
  estado?: EstadoFiltro;
  pagina?: number;
  porPagina?: number;
};

const campos = {
  id: true,
  ticketAlquiler: true,
  nombreCliente: true,
  grupoId: true,
  garantia: { select: { tipo: true, numeroDocumento: true, monto: true } },
  grupo: { select: { id: true, nombre: true } },
  trajes: { select: { ticketRetiro: true }, where: { ticketRetiro: { not: null } } },
  descripcionAlquiler: true,
  numeroPrendas: true,
  valorTotal: true,
  valorRecibido: true,
  estadoDocumento: true,
  fechaAlquiler: true,
  esApartado: true,
  fechaApartado: true,
} as const;

type Fila = Prisma.RegistroGetPayload<{ select: typeof campos }>;

function aResultado(r: Fila, saldosDeGrupo: Map<number, number>) {
  const { trajes, garantia, ...resto } = r;
  return {
    ...resto,
    ticketRetiro: [...new Set(trajes.map((t) => t.ticketRetiro))].join(' · ') || null,
    tipoGarantia: garantia?.tipo ?? ('NINGUNO' as const),
    numeroDocumento: garantia?.numeroDocumento ?? null,
    montoGarantia: garantia?.monto == null ? null : Number(garantia.monto),
    valorTotal: Number(r.valorTotal),
    valorRecibido: Number(r.valorRecibido),
    /** En un grupo, el saldo es el del grupo. */
    saldo:
      r.grupoId !== null
        ? (saldosDeGrupo.get(r.grupoId) ?? 0)
        : calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido)),
    caja: grupoDeTicket(r.ticketAlquiler),
  };
}

/** Saldo de cada grupo que aparece en la página (una consulta por grupo, son pocos). */
async function saldosDe(filas: Fila[], db: PrismaClient) {
  const ids = [...new Set(filas.flatMap((f) => (f.grupoId ? [f.grupoId] : [])))];
  const saldos = await Promise.all(ids.map((id) => cuentaDeGrupo(db, id)));
  return new Map(ids.map((id, i) => [id, saldos[i]!.saldo]));
}

/** Condición de la búsqueda: ticket (A o R), número de documento o nombre (sin tildes). */
async function condicionDeBusqueda(
  consulta: string,
  fechaIso: string | undefined,
  db: PrismaClient,
): Promise<Prisma.RegistroWhereInput> {
  const busqueda = detectarBusqueda(consulta);
  const fecha = fechaIso ? aFechaSql(fechaIso) : undefined;
  // Un apartado que aún no se retira no tiene fecha de alquiler: cuenta la del apartado.
  const porFechaAlquiler: Prisma.RegistroWhereInput = fecha
    ? { OR: [{ fechaAlquiler: fecha }, { fechaAlquiler: null, fechaApartado: fecha }] }
    : {};

  if (busqueda.tipo === 'vacia') return porFechaAlquiler;
  if (busqueda.tipo === 'ticket') {
    if (!busqueda.ticket.startsWith('R')) {
      return { ticketAlquiler: busqueda.ticket, ...porFechaAlquiler };
    }
    const siguienteDia = fecha ? new Date(fecha.getTime() + 86_400_000) : undefined;
    return {
      trajes: {
        some: {
          ticketRetiro: busqueda.ticket,
          ...(fecha && { fechaRetiro: { gte: fecha, lt: siguienteDia } }),
        },
      },
    };
  }
  if (busqueda.tipo === 'documento') {
    // La cédula de cualquier integrante encuentra también a todo su grupo.
    return {
      OR: [
        { garantia: { numeroDocumento: busqueda.numero } },
        { grupo: { garantias: { some: { numeroDocumento: busqueda.numero } } } },
      ],
      ...porFechaAlquiler,
    };
  }
  const patron = `%${busqueda.texto.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
  // El nombre del cliente, o el nombre del grupo o de su responsable.
  const ids = await db.$queryRaw<{ id: number }[]>`
    SELECT r.id FROM "Registro" r
    LEFT JOIN "Grupo" g ON g.id = r."grupoId"
    WHERE r."deletedAt" IS NULL
      AND (f_unaccent(lower(r."nombreCliente")) LIKE f_unaccent(${patron})
        OR f_unaccent(lower(g."nombre" || ' ' || g."responsable")) LIKE f_unaccent(${patron}))`;
  return { id: { in: ids.map((r) => r.id) }, ...porFechaAlquiler };
}

/**
 * Una página de registros. Con búsqueda: guardados primero y luego los más recientes;
 * sin búsqueda: los últimos cargados primero. Una página fuera de rango muestra la última.
 */
export async function paginaDeRegistros(
  consulta: string,
  filtros: FiltrosBusqueda = {},
  db: PrismaClient = prisma,
) {
  const porPagina = filtros.porPagina ?? 15;
  const base: Prisma.RegistroWhereInput = {
    deletedAt: null,
    ...(await condicionDeBusqueda(consulta, filtros.fecha, db)),
  };
  const where = { ...base, ...(filtros.estado && { estadoDocumento: filtros.estado }) };
  const [total, guardados] = await Promise.all([
    db.registro.count({ where }),
    db.registro.count({ where: { ...where, estadoDocumento: filtros.estado ?? 'GUARDADO' } }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(Math.max(1, Math.trunc(filtros.pagina ?? 1) || 1), paginas);
  const orderBy: Prisma.RegistroOrderByWithRelationInput[] = consulta.trim()
    ? [
        { estadoDocumento: 'asc' },
        { fechaAlquiler: { sort: 'desc', nulls: 'first' } },
        { id: 'desc' },
      ]
    : [{ createdAt: 'desc' }, { id: 'desc' }];
  const filas = await db.registro.findMany({
    where,
    orderBy,
    skip: (pagina - 1) * porPagina,
    take: porPagina,
    select: campos,
  });
  const saldosDeGrupo = await saldosDe(filas, db);
  return {
    filas: filas.map((f) => aResultado(f, saldosDeGrupo)),
    total,
    guardados: filtros.estado === 'RETIRADO' ? 0 : guardados,
    pagina,
    paginas,
    porPagina,
  };
}

/** Busca por ticket, documento o nombre (primera página, hasta `limite`). */
export async function buscarRegistros(
  consulta: string,
  opciones: { fecha?: string; limite?: number; estado?: EstadoFiltro } = {},
  db: PrismaClient = prisma,
) {
  if (!consulta.trim()) return [];
  const { filas } = await paginaDeRegistros(
    consulta,
    { fecha: opciones.fecha, estado: opciones.estado, porPagina: opciones.limite ?? 50 },
    db,
  );
  return filas;
}

/** Los últimos registros cargados (el más reciente primero), para orientarse sin buscar. */
export async function ultimosRegistros(
  opciones: { fecha?: string; limite?: number; estado?: EstadoFiltro } = {},
  db: PrismaClient = prisma,
) {
  const { filas } = await paginaDeRegistros(
    '',
    { fecha: opciones.fecha, estado: opciones.estado, porPagina: opciones.limite ?? 20 },
    db,
  );
  return filas;
}

/**
 * Grupos que coinciden con la búsqueda (nombre, responsable, cédula de un integrante o ticket),
 * para mostrarlos arriba de los resultados con su avance.
 */
export async function gruposDeLaBusqueda(consulta: string, db: PrismaClient = prisma) {
  const busqueda = detectarBusqueda(consulta);
  if (busqueda.tipo === 'vacia') return [];
  let ids: number[];
  if (busqueda.tipo === 'nombre') {
    const patron = `%${busqueda.texto.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
    ids = (
      await db.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Grupo"
        WHERE f_unaccent(lower("nombre" || ' ' || "responsable")) LIKE f_unaccent(${patron})
        ORDER BY "cerradoEn" NULLS FIRST, id DESC LIMIT 5`
    ).map((g) => g.id);
  } else {
    const donde: Prisma.RegistroWhereInput =
      busqueda.tipo === 'ticket'
        ? busqueda.ticket.startsWith('R')
          ? { trajes: { some: { ticketRetiro: busqueda.ticket } } }
          : { ticketAlquiler: busqueda.ticket }
        : { garantia: { numeroDocumento: busqueda.numero } };
    const directos = await db.registro.findMany({
      where: { ...donde, deletedAt: null, grupoId: { not: null } },
      select: { grupoId: true },
      take: 20,
    });
    const porGarantia =
      busqueda.tipo === 'documento'
        ? await db.garantia.findMany({
            where: { numeroDocumento: busqueda.numero, grupoId: { not: null } },
            select: { grupoId: true },
            take: 20,
          })
        : [];
    ids = [...new Set([...directos, ...porGarantia].map((r) => r.grupoId!))].slice(0, 5);
  }
  return resumenDeGrupos(ids, db);
}

/** Tarjetas de grupo: nombre, responsable, avance de devolución y saldo. */
export async function resumenDeGrupos(ids: number[], db: PrismaClient = prisma) {
  if (ids.length === 0) return [];
  const grupos = await db.grupo.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      nombre: true,
      responsable: true,
      cerradoEn: true,
      _count: { select: { registros: { where: { deletedAt: null } } } },
    },
  });
  const avances = await Promise.all(grupos.map((g) => avanceDelGrupo(db, g.id)));
  return grupos
    .map((g, i) => ({
      id: g.id,
      nombre: g.nombre,
      responsable: g.responsable,
      cerrado: g.cerradoEn !== null,
      tickets: g._count.registros,
      trajes: avances[i]!.trajes,
      devueltos: avances[i]!.devueltos,
      saldo: avances[i]!.saldo,
    }))
    .sort((a, b) => Number(a.cerrado) - Number(b.cerrado) || b.id - a.id);
}
