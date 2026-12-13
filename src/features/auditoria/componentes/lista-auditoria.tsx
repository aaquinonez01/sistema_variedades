import { clsx } from 'clsx';
import {
  ArrowRight,
  ChevronDown,
  LogIn,
  Ticket,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { describir } from '@/features/registros/componentes/historial';
import { ZONA_LOCAL } from '@/lib/fecha';
import type { MovimientoAuditoria } from '../consultar';
import { filasDeCambios, formatearValor, nombreDeAccion, nombreDeModulo } from '../formato';
import type { Modulo } from '../registrar';

export const ESTILO_MODULO: Record<Modulo, { icono: LucideIcon; clase: string }> = {
  STICKERS: { icono: Ticket, clase: 'bg-marca-suave text-marca' },
  GRUPOS: { icono: Users, clase: 'bg-retirado-suave text-retirado' },
  USUARIOS: { icono: UserCog, clase: 'bg-guardado-suave text-guardado' },
  ACCESOS: { icono: LogIn, clase: 'bg-papel-hondo text-tinta-suave' },
};

const formatoDia = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_LOCAL,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const formatoHora = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_LOCAL,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Detalle en una línea, debajo del verbo: el monto cobrado, el navegador del acceso… */
function detalleCorto(m: MovimientoAuditoria): string | null {
  if (m.modulo === 'STICKERS' && m.accion !== 'MODIFICAR' && m.accion !== 'MARCAR_RETIRADO') {
    return describir(m);
  }
  if (m.accion === 'MODIFICAR') {
    const n = filasDeCambios(m.cambios).length;
    return `${n} ${n === 1 ? 'dato cambiado' : 'datos cambiados'}`;
  }
  if (m.accion === 'INICIAR_SESION') {
    const d = m.cambios.despues;
    return [formatearValor('navegador', d.navegador), d.ip ? `IP ${String(d.ip)}` : null]
      .filter((v) => v && v !== '—')
      .join(' · ');
  }
  return null;
}

function Cambios({ m }: { m: MovimientoAuditoria }) {
  const filas = filasDeCambios(m.cambios);
  const esNuevo = filas.every((f) => f.antes === '');
  if (filas.length === 0) {
    return <p className="text-tinta-tenue text-sm">Sin datos adicionales.</p>;
  }
  return (
    <div className="border-borde/70 overflow-hidden rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-papel text-tinta-tenue text-left text-xs font-semibold tracking-wide uppercase">
          <tr>
            <th scope="col" className="w-48 px-4 py-2">
              Dato
            </th>
            {esNuevo ? (
              <th scope="col" className="px-4 py-2">
                Valor registrado
              </th>
            ) : (
              <>
                <th scope="col" className="px-4 py-2">
                  Antes
                </th>
                <th scope="col" aria-hidden className="w-6" />
                <th scope="col" className="px-4 py-2">
                  Después
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-borde/60 divide-y">
          {filas.map((f) => (
            <tr key={f.campo} className="align-top">
              <th scope="row" className="text-tinta-suave px-4 py-2.5 text-left font-medium">
                {f.etiqueta}
              </th>
              {esNuevo ? (
                <td className="px-4 py-2.5 break-words">{f.despues}</td>
              ) : (
                <>
                  <td className="px-4 py-2">
                    {f.antes ? (
                      <span className="bg-saldo-suave text-saldo inline-block rounded-md px-2 py-0.5 break-words line-through decoration-1">
                        {f.antes}
                      </span>
                    ) : (
                      <span className="text-tinta-tenue">—</span>
                    )}
                  </td>
                  <td aria-hidden className="text-tinta-tenue py-2.5">
                    <ArrowRight className="size-3.5" />
                  </td>
                  <td className="px-4 py-2">
                    {f.despues ? (
                      <span className="bg-retirado-suave text-retirado inline-block rounded-md px-2 py-0.5 font-medium break-words">
                        {f.despues}
                      </span>
                    ) : (
                      <span className="text-tinta-tenue">—</span>
                    )}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Movimiento({ m }: { m: MovimientoAuditoria }) {
  const estilo = ESTILO_MODULO[m.modulo];
  const detalle = detalleCorto(m);
  const mostrarObjetivo = m.objetivo && m.accion !== 'INICIAR_SESION';
  return (
    <details data-testid="movimiento-auditoria" className="group">
      <summary className="hover:bg-papel/60 flex cursor-pointer list-none items-center gap-4 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <time
          dateTime={m.fecha.toISOString()}
          className="text-tinta-tenue w-[4.5rem] shrink-0 font-mono text-xs tabular-nums"
        >
          {formatoHora.format(m.fecha)}
        </time>
        <span
          className={clsx('grid size-8 shrink-0 place-items-center rounded-lg', estilo.clase)}
          title={nombreDeModulo[m.modulo]}
        >
          <estilo.icono aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">
            <span className="font-semibold">{m.usuario}</span>{' '}
            <span className="text-tinta-suave">{nombreDeAccion[m.accion] ?? m.accion}</span>
            {mostrarObjetivo ? (
              <>
                {' '}
                <span className="font-mono text-xs font-semibold">{m.objetivo!.codigo}</span>
                <span className="text-tinta-suave"> · {m.objetivo!.nombre}</span>
              </>
            ) : null}
          </span>
          {detalle ? (
            <span className="text-tinta-tenue block truncate text-xs">{detalle}</span>
          ) : null}
        </span>
        <span
          className={clsx(
            'hidden shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline',
            estilo.clase,
          )}
        >
          {nombreDeModulo[m.modulo]}
        </span>
        <ChevronDown
          aria-hidden
          className="text-tinta-tenue size-4 shrink-0 transition group-open:rotate-180"
        />
      </summary>
      <div className="bg-papel/40 space-y-3 px-5 pt-1 pb-5 sm:pl-[8.5rem]">
        <Cambios m={m} />
        {m.objetivo?.tipo === 'sticker' || m.objetivo?.tipo === 'grupo' ? (
          <Link
            href={
              m.objetivo.tipo === 'grupo'
                ? `/grupos/${m.objetivo.id}`
                : `/registros/${m.objetivo.id}`
            }
            className="text-marca inline-flex items-center gap-1 text-sm font-semibold hover:underline"
          >
            Ver la ficha {m.objetivo.tipo === 'grupo' ? 'del grupo' : `de ${m.objetivo.codigo}`}{' '}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
    </details>
  );
}

/** Movimientos agrupados por día (hora de Ecuador), cada uno desplegable con su antes y después. */
export function ListaAuditoria({ filas }: { filas: MovimientoAuditoria[] }) {
  const dias: { dia: string; filas: MovimientoAuditoria[] }[] = [];
  for (const m of filas) {
    const dia = formatoDia.format(m.fecha);
    const ultimo = dias.at(-1);
    if (ultimo?.dia === dia) ultimo.filas.push(m);
    else dias.push({ dia, filas: [m] });
  }
  return (
    <div className="divide-borde/70 divide-y">
      {dias.map((d) => (
        <section key={d.dia} aria-label={d.dia}>
          <h3 className="bg-papel/70 text-tinta-suave sticky top-0 z-10 px-5 py-2 text-xs font-semibold tracking-wider uppercase backdrop-blur first-letter:uppercase">
            {d.dia}
          </h3>
          <div className="divide-borde/50 divide-y">
            {d.filas.map((m) => (
              <Movimiento key={m.id} m={m} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
