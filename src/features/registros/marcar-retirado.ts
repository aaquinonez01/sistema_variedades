import type { PrismaClient } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { prisma } from '@/lib/db';
import { calcularSaldo } from '@/lib/dominio/montos';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio } from './errores';

/** El cliente se lleva su documento: cierra el registro y deja la prueba con fecha y usuario. */
export async function marcarRetirado(id: number, usuarioId: string, db: PrismaClient = prisma) {
  return db.$transaction(async (tx) => {
    const r = await tx.registro.findFirst({
      where: { id, deletedAt: null },
      select: { estadoDocumento: true, valorTotal: true, valorRecibido: true },
    });
    if (!r) throw new ErrorDeNegocio('El registro no existe');
    if (r.estadoDocumento === 'RETIRADO')
      throw new ErrorDeNegocio('Este documento ya fue retirado');
    const saldo = calcularSaldo(Number(r.valorTotal), Number(r.valorRecibido));
    if (saldo > 0) {
      throw new ErrorDeNegocio(`Primero cobra el saldo pendiente de ${formatearMonto(saldo)}`);
    }
    const fechaRetiroDocumento = new Date();
    // Condicionado al estado: si dos personas lo marcan a la vez, solo una lo cambia.
    const { count } = await tx.registro.updateMany({
      where: { id, estadoDocumento: 'GUARDADO', deletedAt: null },
      data: {
        estadoDocumento: 'RETIRADO',
        etapa: 'DEVOLUCION',
        fechaRetiroDocumento,
        updatedById: usuarioId,
      },
    });
    if (count === 0) throw new ErrorDeNegocio('Este documento ya fue retirado');
    await registrarBitacora(tx, {
      registroId: id,
      usuarioId,
      accion: 'MARCAR_RETIRADO',
      antes: { estadoDocumento: 'GUARDADO' },
      despues: { estadoDocumento: 'RETIRADO', fechaRetiroDocumento },
    });
    return { fechaRetiroDocumento };
  });
}
