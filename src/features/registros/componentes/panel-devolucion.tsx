'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { formatearMonto } from '@/components/ui/monto';
import { accionCobrar, accionMarcarRetirado } from '../acciones';
import { nombreDeGarantia, type TipoGarantia } from '../esquemas';

type Props = {
  registroId: number;
  tipoGarantia: TipoGarantia;
  numeroDocumento: string | null;
  montoGarantia: number | null;
  numeroPrendas: number;
  saldo: number;
  puedeCobrar: boolean;
  puedeEntregar: boolean;
};

/** Pasos de la devolución en orden: revisar prendas → cobrar saldo → entregar documento. */
export function PanelDevolucion({
  registroId,
  tipoGarantia,
  numeroDocumento,
  montoGarantia,
  numeroPrendas,
  saldo,
  puedeCobrar,
  puedeEntregar,
}: Props) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [monto, setMonto] = useState(saldo > 0 ? saldo.toFixed(2) : '');

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string }>) {
    setError(undefined);
    iniciar(async () => {
      const r = await accion();
      if (!r.ok) setError(r.error);
      else router.refresh();
    });
  }

  return (
    <section
      data-testid="panel-devolucion"
      className="bg-superficie border-borde/70 shadow-flotante space-y-5 rounded-2xl border p-6"
    >
      <h2 className="text-lg font-semibold">Devolución</h2>

      <div className="flex items-center gap-4">
        <span className="bg-papel-hondo grid size-14 shrink-0 place-items-center rounded-xl font-mono text-2xl font-bold">
          {numeroPrendas}
        </span>
        <div>
          <p className="font-semibold">
            {numeroPrendas} {numeroPrendas === 1 ? 'prenda' : 'prendas'}
          </p>
          <p className="text-tinta-suave text-sm">Revisa que vuelvan completas y en buen estado.</p>
        </div>
      </div>

      <div className="border-borde space-y-3 border-t pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-tinta-suave text-sm font-medium">Saldo pendiente</span>
          <span
            data-testid="saldo"
            className={`font-mono text-2xl font-bold ${saldo > 0 ? 'text-saldo' : 'text-retirado'}`}
          >
            {formatearMonto(saldo)}
          </span>
        </div>
        {saldo > 0 && puedeCobrar ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ejecutar(() => accionCobrar(registroId, monto));
            }}
          >
            <div className="min-w-0 flex-1">
              <Campo
                etiqueta="Monto a cobrar"
                inputMode="decimal"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="font-mono"
              />
            </div>
            <Boton type="submit" variante="secundario" disabled={ocupado}>
              Cobrar
            </Boton>
          </form>
        ) : null}
      </div>

      <div data-testid="devolver-al-cliente" className="border-borde space-y-2 border-t pt-5">
        <p className="text-tinta-suave text-sm font-medium">Devolver al cliente</p>
        {tipoGarantia === 'NINGUNO' ? (
          <p className="text-tinta-tenue text-sm">No dejó garantía.</p>
        ) : (
          <div className="bg-guardado-suave text-guardado flex items-baseline justify-between gap-3 rounded-xl px-4 py-3">
            <span className="text-sm font-semibold">{nombreDeGarantia[tipoGarantia]}</span>
            <span className="font-mono text-xl font-bold">
              {tipoGarantia === 'DINERO'
                ? formatearMonto(montoGarantia ?? 0)
                : numeroDocumento || 'Sin número'}
            </span>
          </div>
        )}
      </div>

      {puedeEntregar ? (
        <div className="border-borde space-y-2 border-t pt-5">
          <Boton
            tamano="lg"
            className="w-full"
            disabled={saldo > 0 || ocupado}
            onClick={() => ejecutar(() => accionMarcarRetirado(registroId))}
          >
            {tipoGarantia === 'DINERO'
              ? `Devolver ${formatearMonto(montoGarantia ?? 0)}`
              : tipoGarantia === 'NINGUNO'
                ? 'Cerrar registro'
                : 'Entregar documento'}
          </Boton>
          <p className="text-tinta-tenue text-center text-xs">
            {saldo > 0
              ? 'Cobra el saldo antes de devolver la garantía.'
              : 'Queda registrado quién lo entregó y cuándo.'}
          </p>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="bg-saldo-suave text-saldo rounded-lg px-3 py-2 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
