import { clsx } from 'clsx';
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Atajo } from './atajo';
import { claseControl, claseEtiqueta } from './estilos-campo';
import { MensajeCampo } from './mensaje-campo';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  atajo?: string;
  /** Texto o ícono fijo dentro del campo, a la izquierda (p. ej. "$"). */
  prefijo?: ReactNode;
};

/** Campo de texto: etiqueta, control, ayuda y error accesibles. */
export const Campo = forwardRef<HTMLInputElement, Props>(function Campo(
  { etiqueta, error, ayuda, atajo, prefijo, className, id, ...props },
  ref,
) {
  const generado = useId();
  const inputId = id ?? generado;
  const descripcionId = `${inputId}-descripcion`;
  const descripcion = error ?? ayuda;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={clsx('flex items-center justify-between', claseEtiqueta)}>
        <span>{etiqueta}</span>
        {atajo ? <Atajo tecla={atajo} /> : null}
      </label>
      <div className="relative">
        {prefijo ? (
          <span className="text-tinta-tenue pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium">
            {prefijo}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={descripcion ? descripcionId : undefined}
          className={claseControl(!!error, clsx(prefijo ? 'pr-3 pl-7' : 'px-3', className))}
          {...props}
        />
      </div>
      <MensajeCampo id={descripcionId} error={error} ayuda={ayuda} />
    </div>
  );
});
