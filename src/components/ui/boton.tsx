import { clsx } from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma';
type Tamano = 'md' | 'lg';

const variantes: Record<Variante, string> = {
  primario: 'bg-marca text-white shadow-sm hover:bg-marca-hondo',
  secundario: 'bg-superficie text-tinta border border-borde-fuerte hover:bg-papel-hondo',
  peligro: 'bg-saldo text-white shadow-sm hover:brightness-95',
  fantasma: 'text-tinta-suave hover:bg-papel-hondo hover:text-tinta',
};

const tamanos: Record<Tamano, string> = {
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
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
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition',
        'active:translate-y-px disabled:pointer-events-none disabled:opacity-50',
        variantes[variante],
        tamanos[tamano],
        className,
      )}
      {...props}
    />
  );
}
