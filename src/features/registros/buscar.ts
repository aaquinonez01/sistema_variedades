import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';
import { aFechaSql } from '@/lib/fecha';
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
  ticketRetiro: true,
  nombreCliente: true,
  numeroDocumento: true,
  montoGarantia: true,
  tipoGarantia: true,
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

function aResultado(r: Fila) {
  return {
    ...r,
    valorTotal: Number(r.valorTotal),
    valorRecibido: Number(r.valorRecibido),
    montoGarantia: r.montoGarantia === null ? null : Number(r.montoGarantia),
    saldo: calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido)),
    grupo: grupoDeTicket(r.ticketAlquiler),
  };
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
      ticketRetiro: busqueda.ticket,
      ...(fecha && { fechaRetiroDisfraz: { gte: fecha, lt: siguienteDia } }),
    };
  }
  if (busqueda.tipo === 'documento') {
    return { numeroDocumento: busqueda.numero, ...porFechaAlquiler };
  }
  const patron = `%${busqueda.texto.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
  const ids = await db.$queryRaw<{ id: number }[]>`
    SELECT id FROM "Registro"
    WHERE "deletedAt" IS NULL
      AND f_unaccent(lower("nombreCliente")) LIKE f_unaccent(${patron})`;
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
  return {
    filas: filas.map(aResultado),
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
