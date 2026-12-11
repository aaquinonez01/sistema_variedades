'use client';

import { Switch } from 'radix-ui';
import { useId } from 'react';

/** Interruptor sí/no con su etiqueta y una línea de ayuda. */
export function Interruptor({
  etiqueta,
  ayuda,
  checked,
  onCheckedChange,
}: {
  etiqueta: string;
  ayuda?: string;
  checked: boolean;
  onCheckedChange: (valor: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="data-[state=checked]:bg-marca bg-borde-fuerte focus-visible:ring-marca/25 relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition focus-visible:ring-4 focus-visible:outline-none"
      >
        <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm font-medium">{etiqueta}</span>
        {ayuda ? <span className="text-tinta-tenue block text-[13px]">{ayuda}</span> : null}
      </label>
    </div>
  );
}
