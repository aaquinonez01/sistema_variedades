import { clsx } from 'clsx';
import Link from 'next/link';
import { EstadoBadge } from '@/components/ui/estado-badge';
import { formatearMonto, Monto } from '@/components/ui/monto';
import { formatearFecha } from '@/lib/fecha';
import type { ResultadoBusqueda } from '../buscar';
import { nombreDeGarantia } from '../esquemas';

const encabezados = [
  { texto: 'Ticket', clase: 'w-[110px]' },
  { texto: 'Cliente' },
  { texto: 'Garantía' },
  { texto: 'Alquiler', clase: 'w-[130px]' },
  { texto: 'Grupo', clase: 'w-[90px]' },
  { texto: 'Estado', clase: 'w-[130px]' },
  { texto: 'Saldo', clase: 'w-[100px] text-right' },
];

/** Registros en filas: toda la fila abre la ficha del registro. */
export function TablaRegistros({ filas, testId }: { filas: ResultadoBusqueda[]; testId?: string }) {
  return (
    <div className="overflow-x-auto">
      <table data-testid={testId} className="w-full min-w-[860px] border-collapse text-sm">
        <thead>
          <tr className="border-borde/70 bg-papel/60 border-b">
            {encabezados.map((e) => (
              <th
                key={e.texto}
                scope="col"
                className={clsx(
                  'text-tinta-tenue px-4 py-2.5 text-left text-[11px] font-semibold tracking-[0.12em] uppercase',
                  e.clase,
                )}
              >
                {e.texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-borde/60 divide-y">
          {filas.map((r) => (
            <tr
              key={r.id}
              data-testid="resultado"
              className="group hover:bg-papel/70 relative transition-colors"
            >
              <td className="px-4 py-2.5">
                <Link
                  href={`/registros/${r.id}`}
                  className="font-mono font-bold group-focus-within:underline after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {r.ticketAlquiler}
                </Link>
                {r.ticketRetiro ? (
                  <span className="text-tinta-tenue block font-mono text-xs">{r.ticketRetiro}</span>
                ) : null}
              </td>
              <td className="max-w-0 px-4 py-2.5">
                <span className="block truncate font-semibold">
                  {r.nombreCliente}
                  {r.grupo ? (
                    <span className="bg-marca/10 text-marca ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                      {r.grupo.nombre}
                    </span>
                  ) : null}
                </span>
                <span className="text-tinta-suave block truncate text-xs">
                  {r.descripcionAlquiler} · {r.numeroPrendas}{' '}
                  {r.numeroPrendas === 1 ? 'prenda' : 'prendas'}
                </span>
              </td>
              <td className="px-4 py-2.5">
                <span className="block font-medium">{nombreDeGarantia[r.tipoGarantia]}</span>
                <span className="text-tinta-tenue block font-mono text-xs">
                  {r.tipoGarantia === 'DINERO' && r.montoGarantia !== null
                    ? formatearMonto(r.montoGarantia)
                    : r.numeroDocumento || '—'}
                </span>
              </td>
              <td className="text-tinta-suave px-4 py-2.5 whitespace-nowrap tabular-nums">
                {r.fechaAlquiler ? (
                  formatearFecha(r.fechaAlquiler)
                ) : (
                  <span className="text-guardado text-xs font-semibold">
                    Apartado
                    {r.fechaApartado ? ` · ${formatearFecha(r.fechaApartado)}` : ''}
                  </span>
                )}
              </td>
              <td className="text-tinta-suave px-4 py-2.5 font-mono text-xs">
                {r.caja.desde}–{r.caja.hasta}
              </td>
              <td className="px-4 py-2.5">
                <EstadoBadge estado={r.estadoDocumento} />
              </td>
              <td className="px-4 py-2.5 text-right">
                <Monto valor={r.saldo} resaltarSiPositivo />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
