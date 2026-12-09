import { forwardRef, useId, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { etiqueta: string };

export const Casilla = forwardRef<HTMLInputElement, Props>(function Casilla(
  { etiqueta, id, ...props },
  ref,
) {
  const generado = useId();
  const casillaId = id ?? generado;
  return (
    <label
      htmlFor={casillaId}
      className="flex h-11 cursor-pointer items-center gap-2.5 text-sm font-medium"
    >
      <input
        ref={ref}
        id={casillaId}
        type="checkbox"
        className="accent-marca size-5 rounded"
        {...props}
      />
      {etiqueta}
    </label>
  );
});
