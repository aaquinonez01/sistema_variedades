import type { Prisma } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { registrarAuditoria } from '@/features/auditoria/registrar';
import { calcularSaldo } from '@/lib/dominio/montos';
import { registrarBitacora } from './bitacora';
import { cuentaDeGrupo } from './cuentas';
import { ErrorDeNegocio } from './errores';

type Tx = Prisma.TransactionClient;

/**
 * Regla de oro: una garantía sale cuando volvió el 100 % de los trajes que cubre (en un grupo,
 * todos los del grupo) y no queda saldo. Mientras tanto, se dice qué falta.
 */
export type EstadoEntrega = { entregable: boolean; motivo?: string };

/** Mensaje para el empleado cuando todavía no se puede entregar o cerrar. */
function noTodavia(que: string, trajes: number, saldo: number, motivo?: string): string {
  if (trajes === 0 && saldo > 0)
    return `Primero cobra el saldo pendiente de ${formatearMonto(saldo)}`;
  return `Todavía no se puede ${que}: ${motivo}`;
}

function faltan(trajes: number, saldo: number): string | undefined {
  const partes: string[] = [];
  if (trajes > 0) partes.push(`faltan ${trajes} ${trajes === 1 ? 'traje' : 'trajes'} por devolver`);
  if (saldo > 0) partes.push(`hay saldo de ${formatearMonto(saldo)}`);
  return partes.length ? partes.join(' y ') : undefined;
}

/** Avance del grupo: cuántos trajes volvieron y qué saldo queda. */
export async function avanceDelGrupo(tx: Tx, grupoId: number) {
  const [trajes, devueltos, cuenta] = await Promise.all([
    tx.traje.count({ where: { registro: { grupoId, deletedAt: null } } }),
    tx.traje.count({
      where: { registro: { grupoId, deletedAt: null }, devueltoEn: { not: null } },
    }),
    cuentaDeGrupo(tx, grupoId),
  ]);
  const motivo = faltan(trajes - devueltos, cuenta.saldo);
  return {
    trajes,
    devueltos,
    ...cuenta,
    completo: !motivo,
    motivo,
    pendientes: trajes - devueltos,
  };
}

/** ¿Se puede entregar ya esta garantía? */
export async function estadoDeEntrega(
  tx: Tx,
  garantiaId: number,
): Promise<EstadoEntrega & { trajes: number; saldo: number }> {
  const g = await tx.garantia.findUniqueOrThrow({
    where: { id: garantiaId },
    select: {
      estado: true,
      grupoId: true,
      registros: {
        where: { deletedAt: null, estadoDocumento: 'GUARDADO' },
        select: {
          valorTotal: true,
          valorRecibido: true,
          _count: { select: { trajes: { where: { devueltoEn: null } } } },
        },
      },
    },
  });
  if (g.estado === 'RETIRADO') {
    return { entregable: false, motivo: 'ya se entregó', trajes: 0, saldo: 0 };
  }
  if (g.grupoId) {
    const a = await avanceDelGrupo(tx, g.grupoId);
    return { entregable: a.completo, motivo: a.motivo, trajes: a.pendientes, saldo: a.saldo };
  }
  const trajes = g.registros.reduce((s, r) => s + r._count.trajes, 0);
  const saldo = g.registros.reduce(
    (s, r) => s + Math.max(0, calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido))),
    0,
  );
  const motivo = faltan(trajes, saldo);
  return { entregable: !motivo, motivo, trajes, saldo };
}

async function cerrarRegistro(tx: Tx, registroId: number, usuarioId: string, motivo: string) {
  const { count } = await tx.registro.updateMany({
    where: { id: registroId, estadoDocumento: 'GUARDADO' },
    data: {
      estadoDocumento: 'RETIRADO',
      etapa: 'DEVOLUCION',
      fechaRetiroDocumento: new Date(),
      updatedById: usuarioId,
    },
  });
  if (count > 0) {
    await registrarBitacora(tx, {
      registroId,
      usuarioId,
      accion: 'CERRAR',
      antes: { estadoDocumento: 'GUARDADO' },
      despues: { estadoDocumento: 'RETIRADO', motivo },
    });
  }
}

/** Entrega una garantía al cliente y cierra los tickets que cubre. */
export async function entregarGarantiaEnTx(tx: Tx, garantiaId: number, usuarioId: string) {
  const estado = await estadoDeEntrega(tx, garantiaId);
  if (!estado.entregable) {
    throw new ErrorDeNegocio(
      noTodavia('entregar la garantía', estado.trajes, estado.saldo, estado.motivo),
    );
  }
  const fechaEntrega = new Date();
  const { count } = await tx.garantia.updateMany({
    where: { id: garantiaId, estado: 'GUARDADO' },
    data: { estado: 'RETIRADO', fechaEntrega, entregadaPorId: usuarioId },
  });
  if (count === 0) throw new ErrorDeNegocio('Esta garantía ya fue entregada');
  const g = await tx.garantia.findUniqueOrThrow({
    where: { id: garantiaId },
    select: {
      tipo: true,
      numeroDocumento: true,
      monto: true,
      grupoId: true,
      registros: { where: { estadoDocumento: 'GUARDADO', deletedAt: null }, select: { id: true } },
    },
  });
  const detalle = {
    tipoGarantia: g.tipo,
    numeroDocumento: g.numeroDocumento,
    montoGarantia: g.monto === null ? null : Number(g.monto),
    fechaEntrega,
  };
  for (const r of g.registros) {
    await registrarBitacora(tx, {
      registroId: r.id,
      usuarioId,
      accion: 'ENTREGAR_GARANTIA',
      antes: { estado: 'GUARDADO' },
      despues: detalle,
    });
    if (!g.grupoId) await cerrarRegistro(tx, r.id, usuarioId, 'Garantía entregada');
  }
  if (g.grupoId) {
    await registrarAuditoria(tx, {
      modulo: 'GRUPOS',
      accion: 'ENTREGAR_GARANTIA',
      usuarioId,
      entidadId: String(g.grupoId),
      antes: { estado: 'GUARDADO' },
      despues: detalle,
    });
  }
  return { fechaEntrega };
}

/**
 * Cierra los tickets (fuera de grupos) que ya no esperan nada: todos sus trajes volvieron, no
 * deben y su garantía no hay que entregarla ahora (no dejó, ya se entregó o sigue guardada
 * porque cubre otros tickets abiertos de la misma persona).
 */
export async function cerrarTicketsListos(tx: Tx, registroIds: number[], usuarioId: string) {
  const cerrados: number[] = [];
  for (const id of registroIds) {
    const r = await tx.registro.findUniqueOrThrow({
      where: { id },
      select: {
        estadoDocumento: true,
        grupoId: true,
        garantiaId: true,
        valorTotal: true,
        valorRecibido: true,
        garantia: { select: { estado: true } },
        _count: { select: { trajes: { where: { devueltoEn: null } } } },
      },
    });
    if (r.estadoDocumento !== 'GUARDADO' || r.grupoId) continue;
    if (r._count.trajes > 0) continue;
    if (calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido)) > 0) continue;
    let motivo: string;
    if (!r.garantiaId) motivo = 'Trajes devueltos; no dejó garantía';
    else if (r.garantia?.estado === 'RETIRADO') motivo = 'Trajes devueltos; garantía ya entregada';
    else {
      const otros = await tx.registro.count({
        where: {
          garantiaId: r.garantiaId,
          id: { not: id },
          estadoDocumento: 'GUARDADO',
          deletedAt: null,
        },
      });
      // Es el último ticket que cubre la garantía: se cierra al entregarla.
      if (otros === 0) continue;
      motivo = 'Trajes devueltos; la garantía sigue guardada por otros tickets';
    }
    await cerrarRegistro(tx, id, usuarioId, motivo);
    cerrados.push(id);
  }
  return cerrados;
}

/** Entrega todas las garantías del grupo y lo cierra (con todo devuelto y saldo en cero). */
export async function cerrarGrupoEnTx(tx: Tx, grupoId: number, usuarioId: string) {
  const avance = await avanceDelGrupo(tx, grupoId);
  if (!avance.completo) {
    throw new ErrorDeNegocio(
      noTodavia('cerrar el grupo', avance.pendientes, avance.saldo, avance.motivo),
    );
  }
  const garantias = await tx.garantia.findMany({
    where: { grupoId, estado: 'GUARDADO' },
    select: { id: true },
  });
  for (const g of garantias) await entregarGarantiaEnTx(tx, g.id, usuarioId);
  const registros = await tx.registro.findMany({
    where: { grupoId, estadoDocumento: 'GUARDADO', deletedAt: null },
    select: { id: true },
  });
  for (const r of registros) await cerrarRegistro(tx, r.id, usuarioId, 'Grupo cerrado');
  const cerradoEn = new Date();
  const { count } = await tx.grupo.updateMany({
    where: { id: grupoId, cerradoEn: null },
    data: { cerradoEn, updatedById: usuarioId },
  });
  if (count === 0) throw new ErrorDeNegocio('Este grupo ya está cerrado');
  await registrarAuditoria(tx, {
    modulo: 'GRUPOS',
    accion: 'CERRAR_GRUPO',
    usuarioId,
    entidadId: String(grupoId),
    despues: { garantiasEntregadas: garantias.length, tickets: registros.length, cerradoEn },
  });
  return { garantiasEntregadas: garantias.length };
}
