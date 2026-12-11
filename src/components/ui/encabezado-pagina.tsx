import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

type Miga = { texto: string; href?: string };

/** Encabezado de cada pantalla: migas de pan, título, descripción y acciones a la derecha. */
export function EncabezadoPagina({
  migas = [],
  titulo,
  descripcion,
  acciones,
  compacto = false,
}: {
  compacto?: boolean;
  migas?: Miga[];
  titulo: ReactNode;
  descripcion?: ReactNode;
  acciones?: ReactNode;
}) {
  return (
    <header
      className={`flex flex-wrap items-end justify-between gap-4 ${compacto ? 'mb-4' : 'mb-8'}`}
    >
      <div className={`min-w-0 ${compacto ? 'space-y-1' : 'space-y-2'}`}>
        {migas.length > 0 ? (
          <nav aria-label="Ruta" className="text-tinta-tenue flex items-center gap-1 text-sm">
            {migas.map((m, i) => (
              <span key={m.texto} className="flex items-center gap-1">
                {i > 0 ? <ChevronRight aria-hidden className="size-3.5" /> : null}
                {m.href ? (
                  <Link href={m.href} className="hover:text-tinta">
                    {m.texto}
                  </Link>
                ) : (
                  <span className="text-tinta-suave">{m.texto}</span>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        <h1
          className={`font-bold tracking-tight ${compacto ? 'text-2xl' : 'text-3xl sm:text-[2.1rem]'}`}
        >
          {titulo}
        </h1>
        {descripcion ? <p className="text-tinta-suave max-w-2xl">{descripcion}</p> : null}
      </div>
      {acciones ? <div className="flex flex-wrap items-center gap-2">{acciones}</div> : null}
    </header>
  );
}
