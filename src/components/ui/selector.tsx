import { clsx } from 'clsx';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta: string;
  opciones: readonly { valor: string; texto: string }[];
  error?: string;
};

/** Selector nativo (rápido con teclado: se escribe la inicial para elegir). */
export const Selector = forwardRef<HTMLSelectElement, Props>(function Selector(
  { etiqueta, opciones, error, className, id, ...props },
  ref,
) {
  const generado = useId();
  const selectId = id ?? generado;
  const errorId = `${selectId}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-sm font-medium">
        {etiqueta}
      </label>
      <select
        ref={ref}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={clsx(
          'bg-superficie h-11 rounded-lg border px-3 text-base',
          'focus-visible:border-marca focus-visible:ring-marca/20 focus-visible:ring-4 focus-visible:outline-none',
          error ? 'border-saldo' : 'border-borde-fuerte hover:border-tinta-tenue',
          className,
        )}
        {...props}
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} className="text-saldo text-sm font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
});
