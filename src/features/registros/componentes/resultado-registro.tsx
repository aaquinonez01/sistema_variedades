import Link from 'next/link';
import { EstadoBadge } from '@/components/ui/estado-badge';
import { Monto } from '@/components/ui/monto';
import { Ticket } from '@/components/ui/ticket';
import { formatearFecha } from '@/lib/fecha';
import type { ResultadoBusqueda } from '../buscar';
import { nombreDeGarantia } from '../esquemas';

export function ResultadoRegistro({ r }: { r: ResultadoBusqueda }) {
  const guardado = r.estadoDocumento === 'GUARDADO';
  return (
    <Link
      href={`/registros/${r.id}`}
      data-testid="resultado"
      className="block rounded-[var(--radius-ticket)] transition hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
    >
      <Ticket
        numero={r.ticketAlquiler}
        subtitulo={`Grupo ${r.grupo.desde}–${r.grupo.hasta}`}
        acento={guardado ? 'guardado' : 'retirado'}
        className="hover:shadow-elevado"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-sans text-base font-semibold">{r.nombreCliente}</h3>
            <p className="text-tinta-suave truncate text-sm">
              {r.descripcionAlquiler} · {r.numeroPrendas}{' '}
              {r.numeroPrendas === 1 ? 'prenda' : 'prendas'}
            </p>
          </div>
          <EstadoBadge estado={r.estadoDocumento} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-tinta-tenue text-xs">Garantía</dt>
            <dd className="font-medium">{nombreDeGarantia[r.tipoGarantia]}</dd>
          </div>
          <div>
            <dt className="text-tinta-tenue text-xs">Alquiler</dt>
            <dd>{formatearFecha(r.fechaAlquiler)}</dd>
          </div>
          <div>
            <dt className="text-tinta-tenue text-xs">Retiro</dt>
            <dd className="font-mono">{r.ticketRetiro ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-tinta-tenue text-xs">Saldo</dt>
            <dd>
              <Monto valor={r.saldo} resaltarSiPositivo />
            </dd>
          </div>
        </dl>
      </Ticket>
    </Link>
  );
}
