import { formatearMonto } from '@/components/ui/monto';
import { formatearFechaHora } from '@/lib/fecha';
import type { FichaRegistro } from '../obtener-registro';

const NOMBRE_CAMPO: Record<string, string> = {
  ticketAlquiler: 'ticket',
  tipoGarantia: 'garantía',
  numeroDocumento: 'n.º de documento',
  montoGarantia: 'dinero de garantía',
  nombreCliente: 'nombre del cliente',
  celular: 'celular',
  descripcionAlquiler: 'descripción',
  numeroPrendas: 'prendas',
  valorTotal: 'valor total',
  valorRecibido: 'valor recibido',
  fechaAlquiler: 'fecha de alquiler',
  fechaDevolucionAcordada: 'devolución acordada',
  esApartado: 'apartado',
  fechaApartado: 'fecha de apartado',
  observacion: 'observación',
};

/** Un pago: "Pagó el resto" si dejó el saldo en cero, si no "Abonó … (quedan …)". */
function describirPago(despues: Record<string, unknown>): string {
  const cobrado = formatearMonto(Number(despues.cobrado ?? 0));
  // Los cobros anteriores a este cambio no guardaban el saldo.
  if (despues.saldo === undefined) return `Cobró ${cobrado}`;
  const saldo = Number(despues.saldo);
  return saldo > 0
    ? `Abonó ${cobrado} (quedan ${formatearMonto(saldo)})`
    : `Pagó el resto: ${cobrado}`;
}

/** Frase de un movimiento del historial ("Pagó el resto: $25.00", "Entregó el documento…"). */
export function describir(
  e: Pick<FichaRegistro['bitacora'][number], 'accion' | 'cambios'>,
): string {
  const d = e.cambios.despues;
  switch (e.accion) {
    case 'CREAR': {
      const recibido = formatearMonto(Number(d.valorRecibido ?? 0));
      return d.esApartado
        ? `Registró el apartado · abonó ${recibido}`
        : `Registró el sticker · recibió ${recibido}`;
    }
    case 'COBRAR':
      return describirPago(d);
    case 'PASAR_A_RETIRO':
      return `Pasó a Retiro con el ticket ${String(d.ticketRetiro ?? '')}${
        d.tipoGarantia ? ' y actualizó la garantía' : ''
      }`;
    case 'MARCAR_RETIRADO':
      return 'Entregó el documento al cliente';
    case 'MODIFICAR':
      return `Modificó ${Object.keys(e.cambios.despues)
        .map((c) => NOMBRE_CAMPO[c] ?? c)
        .join(', ')}`;
    default:
      return e.accion;
  }
}

export function Historial({ eventos }: { eventos: FichaRegistro['bitacora'] }) {
  return (
    <section data-testid="historial" className="space-y-3">
      <h2 className="text-tinta-suave text-sm font-semibold tracking-wider uppercase">Historial</h2>
      {eventos.length === 0 ? (
        <p className="text-tinta-tenue text-sm">Sin movimientos registrados.</p>
      ) : null}
      <ol className="border-borde relative space-y-4 border-l-2 pl-5 empty:hidden">
        {eventos.map((e) => (
          <li key={e.id} className="relative">
            <span
              aria-hidden
              className={`absolute top-1.5 -left-[27px] size-3 rounded-full ring-4 ring-[var(--color-papel)] ${
                e.accion === 'MARCAR_RETIRADO' ? 'bg-retirado' : 'bg-borde-fuerte'
              }`}
            />
            <p className="text-sm font-medium">{describir(e)}</p>
            <p className="text-tinta-tenue text-xs">
              {e.usuario} · {formatearFechaHora(e.fecha)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
