import { clsx } from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma';
type Tamano = 'sm' | 'md' | 'lg';

const variantes: Record<Variante, string> = {
  primario:
    'text-white bg-gradient-to-b from-[#1f4e7e] to-lateral shadow-boton ring-1 ring-lateral-hondo hover:from-[#245a90] hover:to-[#12355a]',
  secundario:
    'bg-superficie text-tinta ring-1 ring-borde-fuerte shadow-suave hover:bg-papel hover:ring-tinta-tenue/40',
  peligro:
    'text-white bg-gradient-to-b from-rojo-claro to-rojo-marca shadow-boton ring-1 ring-rojo-marca hover:brightness-95',
  fantasma: 'text-tinta-suave hover:bg-papel-hondo hover:text-tinta',
};

const tamanos: Record<Tamano, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-[15px] gap-2',
};

export function Boton({
  variante = 'primario',
  tamano = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamano?: Tamano }) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap transition',
        'focus-visible:ring-celeste/35 focus-visible:ring-4 focus-visible:outline-none',
        'active:translate-y-px disabled:pointer-events-none disabled:opacity-50',
        variantes[variante],
        tamanos[tamano],
        className,
      )}
      {...props}
    />
  );
}
