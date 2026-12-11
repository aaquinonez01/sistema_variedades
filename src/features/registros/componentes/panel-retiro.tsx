'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Selector } from '@/components/ui/selector';
import { accionPasarARetiro } from '../acciones';
import { nombreDeGarantia, TIPOS_GARANTIA, type TipoGarantia } from '../esquemas';

const opciones = TIPOS_GARANTIA.map((t) => ({ valor: t, texto: nombreDeGarantia[t] }));

/** El cliente que apartó vuelve con su ticket R: se anota y, si deja documento, la garantía. */
export function PanelRetiro({
  registroId,
  tipoGarantia,
  numeroDocumento,
}: {
  registroId: number;
  tipoGarantia: TipoGarantia;
  numeroDocumento: string;
}) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [ticket, setTicket] = useState('');
  const [garantia, setGarantia] = useState<TipoGarantia>(tipoGarantia);
  const [numero, setNumero] = useState(numeroDocumento);
  const cambioGarantia = garantia !== tipoGarantia || numero.trim() !== numeroDocumento;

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
            ...(cambioGarantia && { tipoGarantia: garantia, numeroDocumento: numero }),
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
      <div className="border-borde space-y-3 border-t pt-4">
        <p className="text-tinta-suave text-xs">
          Si recién deja su documento, actualiza la garantía.
        </p>
        <Selector
          etiqueta="Garantía"
          opciones={opciones}
          value={garantia}
          onValueChange={(v) => setGarantia(v as TipoGarantia)}
        />
        {garantia !== 'NINGUNO' ? (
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
        {ocupado ? 'Guardando…' : 'Pasar a Retiro'}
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
