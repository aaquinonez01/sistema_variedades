'use client';

import { clsx } from 'clsx';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Select } from 'radix-ui';
import { useId } from 'react';
import { claseControl, claseEtiqueta } from './estilos-campo';
import { MensajeCampo } from './mensaje-campo';

type Opcion = { valor: string; texto: string; detalle?: string };

type Props = {
  etiqueta: string;
  opciones: readonly Opcion[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (valor: string) => void;
  onBlur?: () => void;
  name?: string;
  error?: string;
  placeholder?: string;
};

/**
 * Selector propio (Radix): se abre con Enter/Espacio/flechas y, con el foco puesto,
 * escribir la inicial elige la opción sin abrirlo. Con `name` también funciona en formularios nativos.
 */
export function Selector({
  etiqueta,
  opciones,
  error,
  placeholder = 'Elegir…',
  onBlur,
  ...props
}: Props) {
  const id = useId();
  const descripcionId = `${id}-descripcion`;
  return (
    <div className="flex flex-col gap-1.5">
      <label id={`${id}-etiqueta`} htmlFor={id} className={claseEtiqueta}>
        {etiqueta}
      </label>
      <Select.Root {...props}>
        <Select.Trigger
          id={id}
          aria-labelledby={`${id}-etiqueta`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? descripcionId : undefined}
          onBlur={onBlur}
          className={claseControl(
            !!error,
            'data-[placeholder]:text-tinta-tenue flex items-center justify-between gap-2 px-3 text-left',
          )}
        >
          <Select.Value placeholder={placeholder} />
          <Select.Icon>
            <ChevronsUpDown aria-hidden className="text-tinta-tenue size-4" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={6}
            className="bg-superficie border-borde shadow-elevado z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border p-1"
          >
            <Select.Viewport>
              {opciones.map((o) => (
                <Select.Item
                  key={o.valor}
                  value={o.valor}
                  className={clsx(
                    'relative flex cursor-pointer items-center rounded-lg py-2 pr-8 pl-3 text-sm outline-none select-none',
                    'data-[highlighted]:bg-marca-suave data-[highlighted]:text-marca-hondo',
                    'data-[state=checked]:font-semibold',
                  )}
                >
                  <span>
                    <Select.ItemText>{o.texto}</Select.ItemText>
                    {o.detalle ? (
                      <span className="text-tinta-tenue block text-xs font-normal">
                        {o.detalle}
                      </span>
                    ) : null}
                  </span>
                  <Select.ItemIndicator className="absolute right-2.5">
                    <Check aria-hidden className="text-marca size-4" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      <MensajeCampo id={descripcionId} error={error} />
    </div>
  );
}
