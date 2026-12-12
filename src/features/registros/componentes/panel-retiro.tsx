'use client';

import { clsx } from 'clsx';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { CampoFecha } from '@/components/ui/campo-fecha';
import { Casilla } from '@/components/ui/casilla';
import { formatearMonto } from '@/components/ui/monto';
import { Selector } from '@/components/ui/selector';
import { accionPasarARetiro } from '../acciones';
import { nombreDeGarantia, TIPOS_GARANTIA, type TipoGarantia } from '../esquemas';

const opciones = TIPOS_GARANTIA.map((t) => ({ valor: t, texto: nombreDeGarantia[t] }));

/**
 * El cliente que apartó vuelve con su ticket R y se lleva el disfraz: ese día queda como fecha
 * de alquiler, se acuerda la devolución, puede pagar el resto y, si deja documento, la garantía.
 */
export function PanelRetiro({
  registroId,
  tipoGarantia,
  numeroDocumento,
  montoGarantia,
  saldo,
  puedeCobrar,
  hoy,
}: {
  registroId: number;
  tipoGarantia: TipoGarantia;
  numeroDocumento: string;
  montoGarantia: string;
  saldo: number;
  puedeCobrar: boolean;
  hoy: string;
}) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [ticket, setTicket] = useState('');
  const [fechaAlquiler, setFechaAlquiler] = useState(hoy);
  const [devolucion, setDevolucion] = useState('');
  const hayCobro = saldo > 0 && puedeCobrar;
  const [pagaResto, setPagaResto] = useState(hayCobro);
  const [monto, setMonto] = useState(hayCobro ? saldo.toFixed(2) : '');
  const [garantia, setGarantia] = useState<TipoGarantia>(tipoGarantia);
  const [numero, setNumero] = useState(numeroDocumento);
  const [dinero, setDinero] = useState(montoGarantia);
  const cambioGarantia =
    garantia !== tipoGarantia ||
    numero.trim() !== numeroDocumento ||
    dinero.trim() !== montoGarantia;

  return (
    <form
      data-testid="panel-retiro"
      className="bg-superficie border-borde/70 shadow-flotante space-y-4 rounded-2xl border p-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        iniciar(async () => {
          const r = await accionPasarARetiro(registroId, {
            ticketRetiro: ticket,
            fechaAlquiler,
            fechaDevolucionAcordada: devolucion,
            ...(hayCobro && pagaResto && { pago: monto }),
            ...(cambioGarantia && {
              tipoGarantia: garantia,
              numeroDocumento: numero,
              montoGarantia: dinero,
            }),
          });
          if (!r.ok) setError(r.error);
          else router.refresh();
        });
      }}
    >
      <div>
        <h2 className="text-lg font-semibold">Retiro del apartado</h2>
        <p className="text-tinta-suave text-sm">
          El cliente vuelve con su ticket R y se lleva el disfraz.
        </p>
      </div>
      <Campo
        etiqueta="Ticket R"
        placeholder="R007"
        value={ticket}
        onChange={(e) => setTicket(e.target.value)}
        className="font-mono font-semibold uppercase"
      />
      <div className="grid grid-cols-2 gap-3">
        <CampoFecha
          etiqueta="Fecha de alquiler"
          value={fechaAlquiler}
          onChange={setFechaAlquiler}
        />
        <CampoFecha etiqueta="Devolución acordada" value={devolucion} onChange={setDevolucion} />
      </div>
      <p className="text-tinta-tenue -mt-2 text-xs">
        La fecha de alquiler es el día que se lleva el disfraz; cámbiala solo si lo cargas otro día.
      </p>

      {hayCobro ? (
        <div className="border-borde space-y-2 border-t pt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-tinta-suave text-sm font-medium">Saldo pendiente</span>
            <span className="text-saldo font-mono text-lg font-bold">{formatearMonto(saldo)}</span>
          </div>
          <Casilla
            etiqueta="Paga ahora"
            checked={pagaResto}
            onChange={(e) => setPagaResto(e.target.checked)}
          />
          <div className={clsx(!pagaResto && 'hidden')}>
            <Campo
              etiqueta="Monto que paga"
              inputMode="decimal"
              prefijo="$"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="font-mono"
            />
            <p className="text-tinta-tenue mt-1 text-xs">
              Si paga menos del saldo, queda como abono y el resto se cobra en la devolución.
            </p>
          </div>
        </div>
      ) : null}

      <div className="border-borde space-y-3 border-t pt-4">
        <p className="text-tinta-suave text-xs">
          Si recién deja su documento o dinero, actualiza la garantía.
        </p>
        <Selector
          etiqueta="Garantía"
          opciones={opciones}
          value={garantia}
          onValueChange={(v) => setGarantia(v as TipoGarantia)}
        />
        {garantia === 'DINERO' ? (
          <Campo
            etiqueta="Dinero que dejó"
            inputMode="decimal"
            prefijo="$"
            value={dinero}
            onChange={(e) => setDinero(e.target.value)}
            className="font-mono"
          />
        ) : garantia !== 'NINGUNO' ? (
          <Campo
            etiqueta="N.º de documento"
            inputMode="numeric"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            className="font-mono"
          />
        ) : null}
      </div>
      <Boton type="submit" tamano="lg" className="w-full" disabled={ocupado}>
        {ocupado
          ? 'Guardando…'
          : hayCobro && pagaResto
            ? 'Cobrar y pasar a Retiro'
            : 'Pasar a Retiro'}
      </Boton>
      {error ? (
        <p
          role="alert"
          className="bg-saldo-suave text-saldo rounded-lg px-3 py-2 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}
    </form>
  );
}
