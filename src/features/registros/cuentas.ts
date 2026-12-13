import type { Prisma } from '@/generated/prisma/client';
import { calcularSaldo, redondear2 } from '@/lib/dominio/montos';

type Tx = Prisma.TransactionClient;

/**
 * Cuenta de un grupo: el total es el precio acordado o, si no hay, la suma de sus tickets;
 * lo pagado suma lo recibido en cada ticket más los abonos hechos directo al grupo.
 */
export async function cuentaDeGrupo(tx: Tx, grupoId: number) {
  const g = await tx.grupo.findUniqueOrThrow({
    where: { id: grupoId },
    select: {
      totalAcordado: true,
      abonado: true,
      registros: {
        where: { deletedAt: null },
        select: { valorTotal: true, valorRecibido: true },
      },
    },
  });
  const sumaTickets = redondear2(g.registros.reduce((s, r) => s + Number(r.valorTotal), 0));
  const total = g.totalAcordado === null ? sumaTickets : Number(g.totalAcordado);
  const pagado = redondear2(
    Number(g.abonado) + g.registros.reduce((s, r) => s + Number(r.valorRecibido), 0),
  );
  return { total, pagado, saldo: calcularSaldo(total, pagado), acordado: g.totalAcordado !== null };
}

/** Saldo que hay que cobrar para un ticket: el suyo o, si es de un grupo, el del grupo. */
export async function saldoPendiente(tx: Tx, registroId: number): Promise<number> {
  const r = await tx.registro.findUniqueOrThrow({
    where: { id: registroId },
    select: { grupoId: true, valorTotal: true, valorRecibido: true },
  });
  if (r.grupoId) return (await cuentaDeGrupo(tx, r.grupoId)).saldo;
  return calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido));
}

/** Bloquea las filas para que dos personas no muevan la misma cuenta a la vez. */
export async function bloquearRegistros(tx: Tx, ids: number[]) {
  if (ids.length === 0) return;
  await tx.$queryRaw`SELECT id FROM "Registro" WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
}

export async function bloquearGrupo(tx: Tx, grupoId: number) {
  await tx.$queryRaw`SELECT id FROM "Grupo" WHERE id = ${grupoId} FOR UPDATE`;
}
