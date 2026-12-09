import { clsx } from 'clsx';
import type { ReactNode } from 'react';

/** Superficie base: borde sutil + sombra suave. Con título, lleva su propia cabecera. */
export function Tarjeta({
  titulo,
  descripcion,
  accion,
  children,
  className,
  cuerpo = 'p-6',
  ...props
}: {
  titulo?: ReactNode;
  descripcion?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
  cuerpo?: string;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={clsx(
        'bg-superficie border-borde/70 rounded-2xl border shadow-[0_1px_2px_rgb(31_27_22/0.04)]',
        className,
      )}
      {...props}
    >
      {titulo ? (
        <div className="border-borde/70 flex items-start justify-between gap-4 border-b px-6 py-4">
          <div>
            <h2 className="font-sans text-base font-semibold tracking-normal">{titulo}</h2>
            {descripcion ? <p className="text-tinta-tenue mt-0.5 text-sm">{descripcion}</p> : null}
          </div>
          {accion}
        </div>
      ) : null}
      <div className={cuerpo}>{children}</div>
    </section>
  );
}
