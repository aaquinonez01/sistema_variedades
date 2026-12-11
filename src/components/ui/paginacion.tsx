import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

/** Números a mostrar: primera, última y vecinas de la actual; `null` es un salto (…). */
export function paginasVisibles(actual: number, total: number): (number | null)[] {
  const set = new Set(
    [1, total, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= total),
  );
  const ordenadas = [...set].sort((a, b) => a - b);
  const res: (number | null)[] = [];
  ordenadas.forEach((n, i) => {
    const anterior = ordenadas[i - 1];
    if (anterior !== undefined && n - anterior > 1) res.push(null);
    res.push(n);
  });
  return res;
}

export function Paginacion({
  pagina,
  paginas,
  total,
  porPagina,
  enlace,
}: {
  pagina: number;
  paginas: number;
  total: number;
  porPagina: number;
  enlace: (pagina: number) => string;
}) {
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);
  const base = 'grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-medium transition';
  return (
    <nav
      aria-label="Paginación"
      className="border-borde/70 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
    >
      <p className="text-tinta-suave text-sm">
        Mostrando{' '}
        <span className="text-tinta font-semibold tabular-nums">
          {desde}–{hasta}
        </span>{' '}
        de <span className="text-tinta font-semibold tabular-nums">{total}</span>
      </p>
      {paginas > 1 ? (
        <div className="flex items-center gap-1">
          <Flecha href={pagina > 1 ? enlace(pagina - 1) : null} etiqueta="Página anterior">
            <ChevronLeft aria-hidden className="size-4" />
          </Flecha>
          {paginasVisibles(pagina, paginas).map((n, i) =>
            n === null ? (
              <span key={`salto-${i}`} className="text-tinta-tenue px-1">
                …
              </span>
            ) : (
              <Link
                key={n}
                href={enlace(n)}
                aria-current={n === pagina ? 'page' : undefined}
                className={clsx(
                  base,
                  n === pagina
                    ? 'bg-lateral text-white shadow-sm'
                    : 'text-tinta-suave hover:bg-papel-hondo hover:text-tinta',
                )}
              >
                {n}
              </Link>
            ),
          )}
          <Flecha href={pagina < paginas ? enlace(pagina + 1) : null} etiqueta="Página siguiente">
            <ChevronRight aria-hidden className="size-4" />
          </Flecha>
        </div>
      ) : null}
    </nav>
  );
}

function Flecha({
  href,
  etiqueta,
  children,
}: {
  href: string | null;
  etiqueta: string;
  children: React.ReactNode;
}) {
  const clase = 'grid size-8 place-items-center rounded-lg border border-borde transition';
  if (!href) {
    return (
      <span
        aria-disabled="true"
        aria-label={etiqueta}
        className={clsx(clase, 'text-tinta-tenue/50')}
      >
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={etiqueta}
      className={clsx(clase, 'text-tinta-suave hover:bg-papel-hondo hover:text-tinta')}
    >
      {children}
    </Link>
  );
}
