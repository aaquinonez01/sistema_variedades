import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { registrarAuditoria } from '@/features/auditoria/registrar';
import { prisma } from '@/lib/db';
import { calcularSaldo, redondear2 } from '@/lib/dominio/montos';
import { registrarBitacora } from './bitacora';
import { cerrarTicketsListos } from './cierre';
import { bloquearGrupo, bloquearRegistros, cuentaDeGrupo } from './cuentas';
import { ErrorDeNegocio } from './errores';

type Tx = Prisma.TransactionClient;

/**
 * Suma un pago a lo recibido en un ticket dentro de una transacción ya abierta y lo deja en el
 * historial con el saldo que queda, para poder decir "pagó el resto" o "abonó, quedan…".
 * Si el ticket es de un grupo, el pago baja el saldo común del grupo.
 */
export async function cobrarEnTransaccion(
  tx: Tx,
  id: number,
  monto: number,
  usuarioId: string,
  momento?: 'RETIRO',
) {
  if (!(monto > 0)) throw new ErrorDeNegocio('El cobro debe ser mayor que cero');
  await bloquearRegistros(tx, [id]);
  const r = await tx.registro.findFirst({
    where: { id, deletedAt: null },
    select: { valorTotal: true, valorRecibido: true, grupoId: true },
  });
  if (!r) throw new ErrorDeNegocio('El registro no existe');
  if (r.grupoId) await bloquearGrupo(tx, r.grupoId);
  const recibido = Number(r.valorRecibido);
  const saldo = r.grupoId
    ? (await cuentaDeGrupo(tx, r.grupoId)).saldo
    : calcularSaldo(Number(r.valorTotal), recibido);
  if (monto > saldo) {
    throw new ErrorDeNegocio(`El cobro no puede superar el saldo de ${formatearMonto(saldo)}`);
  }
  const nuevoRecibido = redondear2(recibido + monto);
  await tx.registro.update({
    where: { id },
    data: { valorRecibido: nuevoRecibido, updatedById: usuarioId },
  });
  const saldoNuevo = redondear2(saldo - monto);
  await registrarBitacora(tx, {
    registroId: id,
    usuarioId,
    accion: 'COBRAR',
    antes: { valorRecibido: recibido, saldo },
    despues: {
      valorRecibido: nuevoRecibido,
      cobrado: monto,
      saldo: saldoNuevo,
      ...(momento && { momento }),
      ...(r.grupoId && { grupo: r.grupoId }),
    },
  });
  // Si ya devolvió todo y no hay garantía que entregar, el pago cierra el ticket.
  if (saldoNuevo === 0) await cerrarTicketsListos(tx, [id], usuarioId);
  return { saldo: saldoNuevo };
}

/** Registra un pago del saldo pendiente (suma a lo recibido). */
export async function cobrarSaldo(
  id: number,
  monto: number,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  if (!(monto > 0)) throw new ErrorDeNegocio('El cobro debe ser mayor que cero');
  return db.$transaction((tx) => cobrarEnTransaccion(tx, id, monto, usuarioId));
}

/** Abono hecho directo a la cuenta del grupo (desde su ficha), dentro de una transacción. */
export async function abonarGrupoEnTx(
  tx: Tx,
  grupoId: number,
  monto: number,
  usuarioId: string,
  momento?: 'RETIRO',
) {
  if (!(monto > 0)) throw new ErrorDeNegocio('El abono debe ser mayor que cero');
  await bloquearGrupo(tx, grupoId);
  const g = await tx.grupo.findUnique({
    where: { id: grupoId },
    select: { abonado: true, cerradoEn: true },
  });
  if (!g) throw new ErrorDeNegocio('El grupo no existe');
  if (g.cerradoEn) throw new ErrorDeNegocio('Este grupo ya está cerrado');
  const { saldo } = await cuentaDeGrupo(tx, grupoId);
  if (monto > saldo) {
    throw new ErrorDeNegocio(`El abono no puede superar el saldo de ${formatearMonto(saldo)}`);
  }
  const abonado = redondear2(Number(g.abonado) + monto);
  await tx.grupo.update({ where: { id: grupoId }, data: { abonado, updatedById: usuarioId } });
  const saldoNuevo = redondear2(saldo - monto);
  await registrarAuditoria(tx, {
    modulo: 'GRUPOS',
    accion: 'ABONAR_GRUPO',
    usuarioId,
    entidadId: String(grupoId),
    antes: { abonado: Number(g.abonado), saldo },
    despues: { abonado, cobrado: monto, saldo: saldoNuevo, ...(momento && { momento }) },
  });
  return { saldo: saldoNuevo };
}

export async function abonarGrupo(
  grupoId: number,
  monto: number,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  return db.$transaction((tx) => abonarGrupoEnTx(tx, grupoId, monto, usuarioId));
}
