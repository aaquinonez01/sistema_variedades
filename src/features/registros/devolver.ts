import type { PrismaClient } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { registrarBitacora } from './bitacora';
import { cerrarGrupoEnTx, cerrarTicketsListos, entregarGarantiaEnTx } from './cierre';
import { bloquearGrupo, bloquearRegistros } from './cuentas';
import { ErrorDeNegocio } from './errores';
import { esquemaDevolucion, type DevolucionEntrada } from './esquemas';

/**
 * Recibe trajes que vuelven (de un ticket o, en un grupo, de varios). Con `entregar`, en el mismo
 * paso entrega la garantía (o cierra el grupo) si con esto ya se cumple todo; si no se cumple,
 * no se guarda nada y se dice qué falta.
 */
export async function devolverTrajes(
  entrada: DevolucionEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const parsed = esquemaDevolucion.safeParse(entrada);
  if (!parsed.success) throw new ErrorDeNegocio(parsed.error.issues[0]!.message);
  const { trajeIds, entregar } = parsed.data;

  return db.$transaction(async (tx) => {
    const trajes = await tx.traje.findMany({
      where: { id: { in: trajeIds } },
      select: {
        id: true,
        descripcion: true,
        fechaRetiro: true,
        devueltoEn: true,
        registroId: true,
      },
    });
    if (trajes.length !== trajeIds.length) throw new ErrorDeNegocio('Esos trajes no existen');
    const registroIds = [...new Set(trajes.map((t) => t.registroId))];
    await bloquearRegistros(tx, registroIds);
    const registros = await tx.registro.findMany({
      where: { id: { in: registroIds }, deletedAt: null },
      select: { id: true, grupoId: true, garantiaId: true, estadoDocumento: true },
    });
    const grupos = [...new Set(registros.map((r) => r.grupoId))];
    if (registros.length !== registroIds.length) throw new ErrorDeNegocio('El registro no existe');
    // Una devolución es de un ticket, o de varios tickets del mismo grupo.
    if (grupos.length > 1 || (grupos[0] === null && registros.length > 1)) {
      throw new ErrorDeNegocio('Devuelve los trajes de un ticket o de un mismo grupo a la vez');
    }
    const grupoId = grupos[0] ?? null;
    if (grupoId) await bloquearGrupo(tx, grupoId);
    if (registros.some((r) => r.estadoDocumento === 'RETIRADO')) {
      throw new ErrorDeNegocio('Este registro ya está cerrado');
    }
    if (trajes.some((t) => !t.fechaRetiro)) {
      throw new ErrorDeNegocio('Hay trajes que todavía no se retiraron');
    }
    if (trajes.some((t) => t.devueltoEn)) {
      throw new ErrorDeNegocio('Alguno de esos trajes ya fue devuelto; recarga la página');
    }

    const devueltoEn = new Date();
    const { count } = await tx.traje.updateMany({
      where: { id: { in: trajeIds }, devueltoEn: null },
      data: { devueltoEn, devueltoPorId: usuarioId },
    });
    if (count !== trajeIds.length) {
      throw new ErrorDeNegocio('Alguno de esos trajes ya fue devuelto; recarga la página');
    }
    for (const r of registros) {
      const suyos = trajes.filter((t) => t.registroId === r.id);
      const quedan = await tx.traje.count({ where: { registroId: r.id, devueltoEn: null } });
      await tx.registro.update({ where: { id: r.id }, data: { updatedById: usuarioId } });
      await registrarBitacora(tx, {
        registroId: r.id,
        usuarioId,
        accion: 'DEVOLVER',
        despues: { trajes: suyos.map((t) => t.descripcion), quedan, devueltoEn },
      });
    }

    if (grupoId) {
      if (entregar) await cerrarGrupoEnTx(tx, grupoId, usuarioId);
      return { cerrados: entregar ? registroIds : [] };
    }
    const registro = registros[0]!;
    if (entregar && registro.garantiaId) {
      await entregarGarantiaEnTx(tx, registro.garantiaId, usuarioId);
    }
    const cerrados = await cerrarTicketsListos(tx, [registro.id], usuarioId);
    if (entregar && !registro.garantiaId && cerrados.length === 0) {
      throw new ErrorDeNegocio('Todavía no se puede cerrar: cobra el saldo pendiente');
    }
    return { cerrados };
  });
}

/** Entrega la garantía de un ticket (fuera de grupos) cuando ya volvió todo y no debe nada. */
export async function entregarGarantia(
  garantiaId: number,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  return db.$transaction(async (tx) => {
    const ids = await tx.registro.findMany({
      where: { garantiaId, deletedAt: null },
      select: { id: true },
    });
    await bloquearRegistros(
      tx,
      ids.map((r) => r.id),
    );
    return entregarGarantiaEnTx(tx, garantiaId, usuarioId);
  });
}

/** Entrega las garantías del grupo y lo cierra (todo devuelto y saldo en cero). */
export async function cerrarGrupo(grupoId: number, usuarioId: string, db: PrismaClient = prisma) {
  return db.$transaction(async (tx) => {
    await bloquearGrupo(tx, grupoId);
    return cerrarGrupoEnTx(tx, grupoId, usuarioId);
  });
}
