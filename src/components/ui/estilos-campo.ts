import { clsx } from 'clsx';

/** Aspecto común de los controles de formulario (input, selector, fecha). */
export function claseControl(error?: boolean, extra?: string) {
  return clsx(
    'bg-superficie h-10 alto:h-11 w-full rounded-lg border text-[15px] text-tinta shadow-suave transition',
    'placeholder:text-tinta-tenue/80 focus-visible:outline-none',
    error
      ? 'border-saldo/70 focus-visible:border-saldo focus-visible:ring-4 focus-visible:ring-saldo/15'
      : 'border-borde-fuerte hover:border-tinta-tenue/60 focus-visible:border-celeste focus-visible:ring-4 focus-visible:ring-celeste/20',
    extra,
  );
}

export const claseEtiqueta = 'text-[13px] font-medium text-tinta-suave';
