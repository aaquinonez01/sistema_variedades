import { clsx } from 'clsx';
import { formatearMonto } from '@/components/ui/monto';
import { formatearFechaHora } from '@/lib/fecha';
import { nombreDeGarantia, type TipoGarantia } from '../esquemas';

export type TrajeVista = {
  id: number;
  descripcion: string;
  piezas: number;
  ticketRetiro: string | null;
  fechaRetiro: Date | null;
  devueltoEn: Date | null;
  devueltoPor: string | null;
};

type EstadoTraje = 'APARTADO' | 'FUERA' | 'DEVUELTO';

export function estadoDeTraje(t: Pick<TrajeVista, 'fechaRetiro' | 'devueltoEn'>): EstadoTraje {
  if (t.devueltoEn) return 'DEVUELTO';
  return t.fechaRetiro ? 'FUERA' : 'APARTADO';
}

const ESTILO: Record<EstadoTraje, { texto: string; clase: string }> = {
  APARTADO: { texto: 'Apartado', clase: 'bg-papel-hondo text-tinta-suave' },
  FUERA: { texto: 'Con el cliente', clase: 'bg-guardado-suave text-guardado' },
  DEVUELTO: { texto: 'Devuelto', clase: 'bg-retirado-suave text-retirado' },
};

function detalle(t: TrajeVista): string {
  if (t.devueltoEn) {
    return `Volvió el ${formatearFechaHora(t.devueltoEn)}${t.devueltoPor ? ` · ${t.devueltoPor}` : ''}`;
  }
  if (t.fechaRetiro) {
    return `Se lo llevó el ${formatearFechaHora(t.fechaRetiro)}${t.ticketRetiro ? ` · ${t.ticketRetiro}` : ''}`;
  }
  return 'Pendiente de retiro';
}

/** Lista de trajes de un ticket con su estado: apartado, con el cliente o devuelto. */
export function ListaTrajes({ trajes }: { trajes: TrajeVista[] }) {
  return (
    <ul data-testid="trajes" className="divide-borde divide-y">
      {trajes.map((t) => {
        const estado = estadoDeTraje(t);
        return (
          <li
            key={t.id}
            data-estado={estado}
            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {t.descripcion}
                <span className="text-tinta-tenue text-sm font-normal">
                  {' '}
                  · {t.piezas} {t.piezas === 1 ? 'pieza' : 'piezas'}
                </span>
              </p>
              <p className="text-tinta-tenue text-xs">{detalle(t)}</p>
            </div>
            <span
              className={clsx(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                ESTILO[estado].clase,
              )}
            >
              {ESTILO[estado].texto}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** "Cédula · 0912345678" o "Dinero · $20.00". */
export function textoGarantia(g: {
  tipo: TipoGarantia;
  numeroDocumento: string | null;
  monto: number | null;
}): string {
  const detalle =
    g.tipo === 'DINERO' ? formatearMonto(g.monto ?? 0) : g.numeroDocumento || 'sin número';
  return `${nombreDeGarantia[g.tipo]} · ${detalle}`;
}
