'use client';

import { Campo } from '@/components/ui/campo';
import { Selector } from '@/components/ui/selector';
import { nombreDeGarantia, TIPOS_GARANTIA, type TipoGarantia } from '../esquemas';

const opciones = TIPOS_GARANTIA.map((t) => ({ valor: t, texto: nombreDeGarantia[t] }));

export type ValorGarantia = { tipo: TipoGarantia; numero: string; dinero: string };

/** Tipo de garantía y, según el tipo, el n.º de documento o el dinero que deja. */
export function CamposGarantia({
  valor,
  onChange,
}: {
  valor: ValorGarantia;
  onChange: (v: ValorGarantia) => void;
}) {
  return (
    <div className="space-y-3">
      <Selector
        etiqueta="Garantía"
        opciones={opciones}
        value={valor.tipo}
        onValueChange={(v) => onChange({ ...valor, tipo: v as TipoGarantia })}
      />
      {valor.tipo === 'DINERO' ? (
        <Campo
          etiqueta="Dinero que deja"
          inputMode="decimal"
          prefijo="$"
          value={valor.dinero}
          onChange={(e) => onChange({ ...valor, dinero: e.target.value })}
          className="font-mono"
        />
      ) : valor.tipo !== 'NINGUNO' ? (
        <Campo
          etiqueta="N.º de documento"
          inputMode="numeric"
          value={valor.numero}
          onChange={(e) => onChange({ ...valor, numero: e.target.value })}
          className="font-mono"
        />
      ) : null}
    </div>
  );
}

/** Lista de trajes para marcar (los que se lleva o los que devuelve). */
export function SelectorTrajes({
  trajes,
  elegidos,
  onChange,
  nombre,
}: {
  trajes: { id: number; descripcion: string; piezas: number; ticket?: string }[];
  elegidos: number[];
  onChange: (ids: number[]) => void;
  nombre: string;
}) {
  const todos = elegidos.length === trajes.length;
  return (
    <fieldset className="space-y-1">
      <legend className="sr-only">{nombre}</legend>
      {trajes.length > 1 ? (
        <button
          type="button"
          className="text-marca text-xs font-semibold hover:underline"
          onClick={() => onChange(todos ? [] : trajes.map((t) => t.id))}
        >
          {todos ? 'Quitar todos' : 'Marcar todos'}
        </button>
      ) : null}
      <ul className="border-borde divide-borde divide-y rounded-xl border">
        {trajes.map((t) => (
          <li key={t.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="accent-marca size-5 shrink-0 rounded"
                checked={elegidos.includes(t.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked ? [...elegidos, t.id] : elegidos.filter((x) => x !== t.id),
                  )
                }
              />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{t.descripcion}</span>
                <span className="text-tinta-tenue">
                  {' '}
                  · {t.piezas} {t.piezas === 1 ? 'pieza' : 'piezas'}
                </span>
              </span>
              {t.ticket ? (
                <span className="text-tinta-tenue font-mono text-xs">{t.ticket}</span>
              ) : null}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
