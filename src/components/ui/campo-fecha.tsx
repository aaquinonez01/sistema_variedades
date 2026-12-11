'use client';

import { clsx } from 'clsx';
import { CalendarDays } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useId, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { es } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { claseControl, claseEtiqueta } from './estilos-campo';
import { MensajeCampo } from './mensaje-campo';

/** 'YYYY-MM-DD' → 'dd/mm/aaaa' */
function aTexto(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** 'dd/mm/aaaa' (o d/m/aa) → 'YYYY-MM-DD', o null si no es una fecha válida. */
export function aIso(texto: string): string | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(texto.trim());
  if (!m) return null;
  const anio = m[3]!.length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const fecha = new Date(Date.UTC(anio, Number(m[2]) - 1, Number(m[1])));
  if (fecha.getUTCDate() !== Number(m[1]) || fecha.getUTCMonth() !== Number(m[2]) - 1) return null;
  return fecha.toISOString().slice(0, 10);
}

const deIso = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a!, m! - 1, d!);
};
const aIsoLocal = (f: Date) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

/**
 * Fecha escribible (dd/mm/aaaa, rápido con teclado) o elegible en el calendario.
 * El valor que entrega es ISO 'YYYY-MM-DD' (o '' si está vacío).
 */
export function CampoFecha({
  etiqueta,
  value,
  onChange,
  onBlur,
  error,
  ayuda,
}: {
  etiqueta: string;
  value: string;
  onChange: (iso: string) => void;
  onBlur?: () => void;
  error?: string;
  ayuda?: string;
}) {
  const id = useId();
  const [texto, setTexto] = useState(aTexto(value));
  const [abierto, setAbierto] = useState(false);
  const [invalida, setInvalida] = useState(false);

  // Si el valor cambia desde fuera (calendario, limpiar), se refleja en el texto.
  const [valorPrevio, setValorPrevio] = useState(value);
  if (value !== valorPrevio) {
    setValorPrevio(value);
    setTexto(aTexto(value));
  }

  function confirmar() {
    if (!texto.trim()) {
      setInvalida(false);
      onChange('');
    } else {
      const iso = aIso(texto);
      setInvalida(!iso);
      if (iso) onChange(iso);
    }
    onBlur?.();
  }

  const mensaje = error ?? (invalida ? 'Usa el formato dd/mm/aaaa' : undefined);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={claseEtiqueta}>
        {etiqueta}
      </label>
      <Popover.Root open={abierto} onOpenChange={setAbierto}>
        <div className="relative">
          <input
            id={id}
            inputMode="numeric"
            placeholder="dd/mm/aaaa"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={confirmar}
            aria-invalid={mensaje ? true : undefined}
            aria-describedby={mensaje || ayuda ? `${id}-descripcion` : undefined}
            className={claseControl(!!mensaje, 'pr-10 pl-3 font-mono text-[14px]')}
          />
          <Popover.Trigger
            type="button"
            tabIndex={-1}
            aria-label={`Abrir calendario de ${etiqueta.toLowerCase()}`}
            className={clsx(
              'text-tinta-tenue hover:text-marca hover:bg-marca-suave absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-md transition',
              abierto && 'text-marca bg-marca-suave',
            )}
          >
            <CalendarDays aria-hidden className="size-4" />
          </Popover.Trigger>
        </div>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            className="bg-superficie border-borde shadow-elevado z-50 rounded-xl border p-3"
          >
            <DayPicker
              mode="single"
              locale={es}
              selected={value ? deIso(value) : undefined}
              defaultMonth={value ? deIso(value) : undefined}
              onSelect={(f) => {
                onChange(f ? aIsoLocal(f) : '');
                setInvalida(false);
                setAbierto(false);
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <MensajeCampo id={`${id}-descripcion`} error={mensaje} ayuda={ayuda} />
    </div>
  );
}
