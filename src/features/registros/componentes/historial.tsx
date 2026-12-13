import { formatearMonto } from '@/components/ui/monto';
import { formatearFechaHora } from '@/lib/fecha';
import { nombreDeGarantia, type TipoGarantia } from '../esquemas';

type Evento = {
  id: number;
  accion: string;
  fecha: Date;
  usuario: string;
  cambios: { antes: Record<string, unknown> | null; despues: Record<string, unknown> };
  /** Ticket del movimiento, cuando se muestra el historial de un grupo. */
  ticket?: string | null;
};

const NOMBRE_CAMPO: Record<string, string> = {
  ticketAlquiler: 'ticket',
  tipoGarantia: 'garantía',
  numeroDocumento: 'n.º de documento',
  montoGarantia: 'dinero de garantía',
  nombreCliente: 'nombre del cliente',
  celular: 'celular',
  descripcionAlquiler: 'descripción',
  numeroPrendas: 'prendas',
  trajes: 'trajes',
  valorTotal: 'valor total',
  valorRecibido: 'valor recibido',
  fechaAlquiler: 'fecha de alquiler',
  fechaDevolucionAcordada: 'devolución acordada',
  esApartado: 'apartado',
  fechaApartado: 'fecha de apartado',
  observacion: 'observación',
  grupoId: 'grupo',
  nombre: 'nombre',
  responsable: 'responsable',
  totalAcordado: 'precio acordado',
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

function lista(v: unknown): string {
  return Array.isArray(v) ? v.map(String).join(', ') : '';
}

function garantia(d: Record<string, unknown>): string {
  const tipo = d.tipoGarantia as TipoGarantia | undefined;
  if (!tipo) return 'la garantía';
  const detalle =
    tipo === 'DINERO'
      ? formatearMonto(Number(d.montoGarantia ?? 0))
      : String(d.numeroDocumento ?? '');
  return `${nombreDeGarantia[tipo] ?? tipo}${detalle ? ` ${detalle}` : ''}`;
}

/** Frase de un movimiento del historial ("Pagó el resto: $25.00", "Entregó la cédula…"). */
export function describir(e: Pick<Evento, 'accion' | 'cambios'>): string {
  const d = e.cambios.despues;
  switch (e.accion) {
    case 'CREAR': {
      const recibido = formatearMonto(Number(d.valorRecibido ?? 0));
      return d.esApartado
        ? `Registró el apartado · abonó ${recibido}`
        : `Registró el sticker · recibió ${recibido}`;
    }
    case 'COBRAR':
    case 'ABONAR_GRUPO':
      return describirPago(d);
    case 'PASAR_A_RETIRO':
      return `Entregó ${lista(d.trajes) || 'el disfraz'} con el ticket ${String(
        d.ticketRetiro ?? '',
      )}${d.titular ? ` a ${String(d.titular)}` : ''}${d.tipoGarantia ? ' · dejó garantía' : ''}`;
    case 'DEVOLVER': {
      const quedan = Number(d.quedan ?? 0);
      return `Recibió ${lista(d.trajes)}${quedan > 0 ? ` (faltan ${quedan})` : ' (volvió todo)'}`;
    }
    case 'ENTREGAR_GARANTIA':
      return `Entregó ${garantia(d)}`;
    case 'MARCAR_RETIRADO':
      return 'Entregó el documento al cliente';
    case 'CERRAR':
      return `Cerró el ticket${d.motivo ? ` · ${String(d.motivo)}` : ''}`;
    case 'CREAR_GRUPO':
      return `Creó el grupo ${String(d.nombre ?? '')}`;
    case 'CERRAR_GRUPO':
      return `Cerró el grupo · entregó ${Number(d.garantiasEntregadas ?? 0)} garantías`;
    case 'MODIFICAR':
    case 'MODIFICAR_GRUPO':
      return `Modificó ${Object.keys(d)
        .map((c) => NOMBRE_CAMPO[c] ?? c)
        .join(', ')}`;
    default:
      return e.accion;
  }
}

const VERDES = new Set(['MARCAR_RETIRADO', 'ENTREGAR_GARANTIA', 'CERRAR', 'CERRAR_GRUPO']);

export function Historial({ eventos }: { eventos: Evento[] }) {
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
                VERDES.has(e.accion) ? 'bg-retirado' : 'bg-borde-fuerte'
              }`}
            />
            <p className="text-sm font-medium">
              {e.ticket ? <span className="text-tinta-tenue font-mono">{e.ticket} · </span> : null}
              {describir(e)}
            </p>
            <p className="text-tinta-tenue text-xs">
              {e.usuario} · {formatearFechaHora(e.fecha)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
