import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { calcularSaldo, redondear2 } from '@/lib/dominio/montos';
import { grupoDeTicket } from '@/lib/dominio/ticket';
import { avanceDelGrupo, estadoDeEntrega } from './cierre';

export type FichaRegistro = NonNullable<Awaited<ReturnType<typeof obtenerRegistro>>>;
export type TrajeDeFicha = FichaRegistro['trajes'][number];

/** Registro completo para la ficha: trajes, garantía, grupo, saldo e historial de cambios. */
export async function obtenerRegistro(id: number, db: PrismaClient = prisma) {
  const r = await db.registro.findFirst({
    where: { id, deletedAt: null },
    include: {
      createdBy: { select: { name: true } },
      trajes: {
        orderBy: { id: 'asc' },
        include: { devueltoPor: { select: { name: true } } },
      },
      garantia: {
        include: {
          entregadaPor: { select: { name: true } },
          registros: {
            where: { deletedAt: null, estadoDocumento: 'GUARDADO', id: { not: id } },
            select: { id: true, ticketAlquiler: true },
            orderBy: { id: 'asc' },
          },
        },
      },
      grupo: { select: { id: true, nombre: true, responsable: true, cerradoEn: true } },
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

  const avance = r.grupoId ? await avanceDelGrupo(db, r.grupoId) : null;
  const entrega = r.garantiaId ? await estadoDeEntrega(db, r.garantiaId) : null;
  const trajes = r.trajes.map((t) => ({
    id: t.id,
    descripcion: t.descripcion,
    piezas: t.piezas,
    ticketRetiro: t.ticketRetiro,
    fechaRetiro: t.fechaRetiro,
    devueltoEn: t.devueltoEn,
    devueltoPor: t.devueltoPor?.name ?? null,
  }));
  const ticketsRetiro = [
    ...new Set(trajes.flatMap((t) => (t.ticketRetiro ? [t.ticketRetiro] : []))),
  ];

  return {
    ...r,
    valorTotal,
    valorRecibido,
    trajes,
    ticketsRetiro,
    /** Primer ticket R (para la cabecera y búsquedas antiguas). */
    ticketRetiro: ticketsRetiro[0] ?? null,
    /** Saldo a cobrar: el del ticket o, en un grupo, el del grupo. */
    saldo: avance ? avance.saldo : calcularSaldo(valorTotal, valorRecibido),
    pagos: {
      alRegistrar: Math.max(0, redondear2(valorRecibido - pagadoAlRetirar - pagadoDespues)),
      alRetirar: pagadoAlRetirar,
      despues: pagadoDespues,
    },
    garantia: r.garantia
      ? {
          id: r.garantia.id,
          tipo: r.garantia.tipo,
          numeroDocumento: r.garantia.numeroDocumento,
          monto: r.garantia.monto === null ? null : Number(r.garantia.monto),
          titular: r.garantia.titular,
          guardadaCon: r.garantia.guardadaCon,
          estado: r.garantia.estado,
          fechaEntrega: r.garantia.fechaEntrega,
          entregadaPor: r.garantia.entregadaPor?.name ?? null,
          /** Otros tickets abiertos que cubre la misma garantía. */
          otrosTickets: r.garantia.registros,
          entregable: entrega?.entregable ?? false,
          motivo: entrega?.motivo,
          /** Trajes fuera y saldo de todos los tickets que cubre: frenan la entrega. */
          trajesFuera: entrega?.trajes ?? 0,
          saldoCubierto: entrega?.saldo ?? 0,
        }
      : null,
    grupo: r.grupo ? { ...r.grupo, avance: avance! } : null,
    /** Grupo de 50 del ticket A: dónde se guarda físicamente el documento. */
    caja: grupoDeTicket(r.ticketAlquiler),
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
