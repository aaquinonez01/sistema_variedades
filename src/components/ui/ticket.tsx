import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/**
 * Tarjeta con forma de ticket del dispensador: número grande a la izquierda,
 * línea troquelada y muescas laterales, contenido a la derecha.
 */
export function Ticket({
  numero,
  subtitulo,
  acento = 'neutro',
  children,
  className,
}: {
  numero: string;
  subtitulo?: string;
  acento?: 'neutro' | 'guardado' | 'retirado';
  children?: ReactNode;
  className?: string;
}) {
  const colorTalon = {
    neutro: 'bg-papel-hondo text-tinta',
    guardado: 'bg-guardado-suave text-guardado',
    retirado: 'bg-retirado-suave text-retirado',
  }[acento];

  return (
    <article
      className={clsx(
        'bg-superficie shadow-ticket relative flex overflow-hidden rounded-[var(--radius-ticket)]',
        className,
      )}
    >
      <div className={clsx('flex w-36 shrink-0 flex-col justify-center px-5 py-4', colorTalon)}>
        <span className="font-mono text-2xl leading-none font-bold tracking-tight">{numero}</span>
        {subtitulo ? (
          <span className="mt-1.5 text-[11px] font-semibold tracking-wider whitespace-nowrap uppercase opacity-80">
            {subtitulo}
          </span>
        ) : null}
      </div>
      {/* Troquel: línea punteada con muescas arriba y abajo */}
      <div aria-hidden className="relative w-0">
        <span className="bg-papel absolute -top-2.5 -left-2.5 size-5 rounded-full" />
        <span className="border-borde-fuerte absolute inset-y-3 left-0 border-l-2 border-dashed" />
        <span className="bg-papel absolute -bottom-2.5 -left-2.5 size-5 rounded-full" />
      </div>
      <div className="min-w-0 flex-1 px-5 py-4">{children}</div>
    </article>
  );
}
