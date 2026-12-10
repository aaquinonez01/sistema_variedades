import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';
import { aFechaSql } from '@/lib/fecha';
import { detectarBusqueda } from './detectar-busqueda';

export type ResultadoBusqueda = Awaited<ReturnType<typeof buscarRegistros>>[number];

const campos = {
  id: true,
  ticketAlquiler: true,
  ticketRetiro: true,
  nombreCliente: true,
  numeroDocumento: true,
  tipoGarantia: true,
  descripcionAlquiler: true,
  numeroPrendas: true,
  valorTotal: true,
  valorRecibido: true,
  estadoDocumento: true,
  fechaAlquiler: true,
  esApartado: true,
} as const;

/** Busca por ticket (A o R), número de documento o nombre (sin tildes). Guardados primero. */
export async function buscarRegistros(
  consulta: string,
  opciones: { fecha?: string; limite?: number; estado?: 'GUARDADO' | 'RETIRADO' } = {},
  db: PrismaClient = prisma,
) {
  const busqueda = detectarBusqueda(consulta);
  if (busqueda.tipo === 'vacia') return [];
  const fecha = opciones.fecha ? aFechaSql(opciones.fecha) : undefined;
  const siguienteDia = fecha ? new Date(fecha.getTime() + 86_400_000) : undefined;

  let filtro: Record<string, unknown>;
  if (busqueda.tipo === 'ticket') {
    const esRetiro = busqueda.ticket.startsWith('R');
    filtro = esRetiro
      ? {
          ticketRetiro: busqueda.ticket,
          ...(fecha && { fechaRetiroDisfraz: { gte: fecha, lt: siguienteDia } }),
        }
      : { ticketAlquiler: busqueda.ticket, ...(fecha && { fechaAlquiler: fecha }) };
  } else if (busqueda.tipo === 'documento') {
    filtro = { numeroDocumento: busqueda.numero, ...(fecha && { fechaAlquiler: fecha }) };
  } else {
    const patron = `%${busqueda.texto.toLowerCase().replace(/[\%_]/g, '\$&')}%`;
    const ids = await db.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Registro"
      WHERE "deletedAt" IS NULL
        AND f_unaccent(lower("nombreCliente")) LIKE f_unaccent(${patron})
      LIMIT 200`;
    filtro = { id: { in: ids.map((r) => r.id) }, ...(fecha && { fechaAlquiler: fecha }) };
  }

  const registros = await db.registro.findMany({
    where: {
      deletedAt: null,
      ...filtro,
      ...(opciones.estado && { estadoDocumento: opciones.estado }),
    },
    orderBy: [{ estadoDocumento: 'asc' }, { fechaAlquiler: 'desc' }, { id: 'desc' }],
    take: opciones.limite ?? 50,
    select: campos,
  });

  return registros.map(aResultado);
}

/** Los últimos registros cargados (el más reciente primero), para orientarse sin buscar. */
export async function ultimosRegistros(
  opciones: { fecha?: string; limite?: number; estado?: 'GUARDADO' | 'RETIRADO' } = {},
  db: PrismaClient = prisma,
) {
  const registros = await db.registro.findMany({
    where: {
      deletedAt: null,
      ...(opciones.fecha && { fechaAlquiler: aFechaSql(opciones.fecha) }),
      ...(opciones.estado && { estadoDocumento: opciones.estado }),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: opciones.limite ?? 20,
    select: campos,
  });
  return registros.map(aResultado);
}

type Fila = Prisma.RegistroGetPayload<{ select: typeof campos }>;

function aResultado(r: Fila) {
  return {
    ...r,
    valorTotal: Number(r.valorTotal),
    valorRecibido: Number(r.valorRecibido),
    saldo: calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido)),
    grupo: grupoDeTicket(r.ticketAlquiler),
  };
}
