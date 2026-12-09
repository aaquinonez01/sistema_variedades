import { clsx } from 'clsx';
import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { Atajo } from './atajo';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  atajo?: string;
};

/** Campo de formulario: etiqueta, input, ayuda y error accesibles. */
export const Campo = forwardRef<HTMLInputElement, Props>(function Campo(
  { etiqueta, error, ayuda, atajo, className, id, ...props },
  ref,
) {
  const generado = useId();
  const inputId = id ?? generado;
  const descripcionId = `${inputId}-descripcion`;
  const descripcion = error ?? ayuda;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="flex items-center justify-between text-sm font-medium">
        <span>{etiqueta}</span>
        {atajo ? <Atajo tecla={atajo} /> : null}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={descripcion ? descripcionId : undefined}
        className={clsx(
          'bg-superficie h-11 rounded-lg border px-3 text-base transition-colors',
          'placeholder:text-tinta-tenue focus-visible:border-marca focus-visible:outline-none',
          'focus-visible:ring-marca/20 focus-visible:ring-4',
          error ? 'border-saldo' : 'border-borde-fuerte hover:border-tinta-tenue',
          className,
        )}
        {...props}
      />
      {descripcion ? (
        <p
          id={descripcionId}
          className={clsx('text-sm', error ? 'text-saldo font-medium' : 'text-tinta-suave')}
        >
          {descripcion}
        </p>
      ) : null}
    </div>
  );
});
