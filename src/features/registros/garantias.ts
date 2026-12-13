import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { prisma } from '@/lib/db';
import { garantiaConDocumento, nombreDeGarantia, type TipoGarantia } from './esquemas';

type Tx = Prisma.TransactionClient;

export type DatosDeGarantia = {
  tipoGarantia: TipoGarantia;
  numeroDocumento?: string;
  montoGarantia?: number;
};

/** "Cédula · 0912345678" o "Dinero · $20.00". */
export function textoDeGarantia(g: {
  tipo: TipoGarantia;
  numeroDocumento: string | null;
  monto: number | null;
}): string {
  const detalle =
    g.tipo === 'DINERO' ? formatearMonto(g.monto ?? 0) : g.numeroDocumento || 'sin número';
  return `${nombreDeGarantia[g.tipo]} · ${detalle}`;
}

/**
 * Una cédula (u otro documento) que ya está guardada por otro ticket. Es el mismo papel: se
 * reutiliza en vez de crear otra garantía. El dinero nunca se reutiliza (cada monto es aparte).
 * Solo se comparte dentro del mismo grupo o fuera de grupos.
 */
export async function garantiaGuardadaIgual(
  db: Tx | PrismaClient,
  datos: DatosDeGarantia,
  grupoId: number | null,
) {
  if (!garantiaConDocumento(datos.tipoGarantia) || !datos.numeroDocumento) return null;
  return db.garantia.findFirst({
    where: {
      tipo: datos.tipoGarantia,
      numeroDocumento: datos.numeroDocumento,
      estado: 'GUARDADO',
      grupoId,
    },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      titular: true,
      guardadaCon: true,
      registros: {
        where: { deletedAt: null, estadoDocumento: 'GUARDADO' },
        select: { id: true, ticketAlquiler: true },
        orderBy: { id: 'asc' },
      },
    },
  });
}

/** Para el aviso del formulario: "Esta cédula ya está guardada con A045 (Juan Pérez)". */
export async function buscarGarantiaGuardada(
  tipo: TipoGarantia,
  numeroDocumento: string,
  grupoId: number | null = null,
  db: PrismaClient = prisma,
) {
  const g = await garantiaGuardadaIgual(db, { tipoGarantia: tipo, numeroDocumento }, grupoId);
  if (!g) return null;
  return {
    titular: g.titular,
    guardadaCon: g.guardadaCon,
    tickets: g.registros.map((r) => r.ticketAlquiler),
  };
}

/**
 * La garantía que cubrirá un ticket: ninguna, la misma cédula que ya está guardada o una nueva.
 * Devuelve su id y si se reutilizó.
 */
export async function garantiaParaTicket(
  tx: Tx,
  datos: DatosDeGarantia,
  contexto: { titular: string; ticketAlquiler: string; grupoId: number | null; usuarioId: string },
): Promise<{ id: number; reutilizada: boolean } | null> {
  if (datos.tipoGarantia === 'NINGUNO') return null;
  const igual = await garantiaGuardadaIgual(tx, datos, contexto.grupoId);
  if (igual) return { id: igual.id, reutilizada: true };
  const nueva = await tx.garantia.create({
    data: {
      tipo: datos.tipoGarantia,
      numeroDocumento: datos.numeroDocumento ?? null,
      monto: datos.tipoGarantia === 'DINERO' ? (datos.montoGarantia ?? null) : null,
      titular: contexto.titular,
      guardadaCon: contexto.ticketAlquiler,
      grupoId: contexto.grupoId,
      createdById: contexto.usuarioId,
    },
    select: { id: true },
  });
  return { id: nueva.id, reutilizada: false };
}

/** Borra una garantía que quedó sin tickets ni grupo (p. ej. se cambió por otra). */
export async function borrarSiHuerfana(tx: Tx, garantiaId: number) {
  const g = await tx.garantia.findUnique({
    where: { id: garantiaId },
    select: { grupoId: true, estado: true, _count: { select: { registros: true } } },
  });
  if (g && g._count.registros === 0 && g.grupoId === null && g.estado === 'GUARDADO') {
    await tx.garantia.delete({ where: { id: garantiaId } });
  }
}
