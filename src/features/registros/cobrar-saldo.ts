import type { PrismaClient } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { prisma } from '@/lib/db';
import { calcularSaldo, redondear2 } from '@/lib/dominio/montos';
import { registrarBitacora } from './bitacora';
import { ErrorDeNegocio } from './errores';

/** Registra un pago del saldo pendiente (suma a lo recibido). */
export async function cobrarSaldo(
  id: number,
  monto: number,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  if (!(monto > 0)) throw new ErrorDeNegocio('El cobro debe ser mayor que cero');
  return db.$transaction(async (tx) => {
    const r = await tx.registro.findFirst({
      where: { id, deletedAt: null },
      select: { valorTotal: true, valorRecibido: true },
    });
    if (!r) throw new ErrorDeNegocio('El registro no existe');
    const recibido = Number(r.valorRecibido);
    const saldo = calcularSaldo(Number(r.valorTotal), recibido);
    if (monto > saldo) {
      throw new ErrorDeNegocio(`El cobro no puede superar el saldo de ${formatearMonto(saldo)}`);
    }
    const nuevoRecibido = redondear2(recibido + monto);
    // Condicionado a lo que se leyó: si otro cobro entró antes, no se suma dos veces.
    const { count } = await tx.registro.updateMany({
      where: { id, valorRecibido: r.valorRecibido },
      data: { valorRecibido: nuevoRecibido, updatedById: usuarioId },
    });
    if (count === 0)
      throw new ErrorDeNegocio('El saldo cambió mientras cobrabas; revisa y vuelve a intentar');
    await registrarBitacora(tx, {
      registroId: id,
      usuarioId,
      accion: 'COBRAR',
      antes: { valorRecibido: recibido },
      despues: { valorRecibido: nuevoRecibido, cobrado: monto },
    });
    return { saldo: calcularSaldo(Number(r.valorTotal), nuevoRecibido) };
  });
}
