import { clsx } from 'clsx';
import type { LucideIcon } from 'lucide-react';

type Tono = 'neutro' | 'guardado' | 'retirado' | 'saldo' | 'marca';

const tonos: Record<Tono, string> = {
  neutro: 'bg-papel-hondo text-tinta-suave',
  guardado: 'bg-guardado-suave text-guardado',
  retirado: 'bg-retirado-suave text-retirado',
  saldo: 'bg-saldo-suave text-saldo',
  marca: 'bg-marca-suave text-marca',
};

/** Cifra destacada del panel: etiqueta, valor grande y una línea de contexto. */
export function Indicador({
  etiqueta,
  valor,
  detalle,
  icono: Icono,
  tono = 'neutro',
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  icono: LucideIcon;
  tono?: Tono;
}) {
  return (
    <div className="bg-superficie border-borde/70 rounded-2xl border p-5 shadow-[0_1px_2px_rgb(31_27_22/0.04)]">
      <div className="flex items-center justify-between">
        <p className="text-tinta-suave text-sm font-medium">{etiqueta}</p>
        <span className={clsx('grid size-9 place-items-center rounded-xl', tonos[tono])}>
          <Icono aria-hidden className="size-[18px]" strokeWidth={2} />
        </span>
      </div>
      <p className="font-titulo mt-3 text-[2rem] leading-none font-bold tracking-tight tabular-nums">
        {valor}
      </p>
      {detalle ? <p className="text-tinta-tenue mt-2 text-xs">{detalle}</p> : null}
    </div>
  );
}
