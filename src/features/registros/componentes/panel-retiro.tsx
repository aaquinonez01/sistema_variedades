'use client';

import { clsx } from 'clsx';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { CampoFecha } from '@/components/ui/campo-fecha';
import { Casilla } from '@/components/ui/casilla';
import { formatearMonto } from '@/components/ui/monto';
import { accionPasarARetiro, accionRetirarDelGrupo } from '../acciones';
import type { PasarARetiroEntrada } from '../esquemas';
import { CamposGarantia, SelectorTrajes, type ValorGarantia } from './campos-garantia';

const SIN_GARANTIA: ValorGarantia = { tipo: 'NINGUNO', numero: '', dinero: '' };

/**
 * Alguien vuelve con su ticket R y se lleva trajes apartados (todos o algunos): ese día queda
 * como fecha de alquiler, se acuerda la devolución, puede pagar y, si deja algo, la garantía.
 * En un grupo puede llevarse trajes de varios tickets y deja su propia garantía.
 */
export function PanelRetiro({
  destino,
  trajes,
  garantiaActual,
  saldo,
  puedeCobrar,
  hoy,
}: {
  destino: { tipo: 'registro' | 'grupo'; id: number };
  trajes: { id: number; descripcion: string; piezas: number; ticket?: string }[];
  /** Garantía que ya dejó el ticket (fuera de grupos); null en un grupo: cada quien deja la suya. */
  garantiaActual: ValorGarantia | null;
  saldo: number;
  puedeCobrar: boolean;
  hoy: string;
}) {
  const router = useRouter();
  const enGrupo = garantiaActual === null;
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [elegidos, setElegidos] = useState(trajes.map((t) => t.id));
  const [quien, setQuien] = useState('');
  const [ticket, setTicket] = useState('');
  const [fechaAlquiler, setFechaAlquiler] = useState(hoy);
  const [devolucion, setDevolucion] = useState('');
  const hayCobro = saldo > 0 && puedeCobrar;
  const [pagaAhora, setPagaAhora] = useState(hayCobro && !enGrupo);
  const [monto, setMonto] = useState(hayCobro ? saldo.toFixed(2) : '');
  const inicial = garantiaActual ?? SIN_GARANTIA;
  const [garantia, setGarantia] = useState<ValorGarantia>(inicial);
  const cambioGarantia = enGrupo
    ? garantia.tipo !== 'NINGUNO'
    : garantia.tipo !== inicial.tipo ||
      garantia.numero.trim() !== inicial.numero ||
      garantia.dinero.trim() !== inicial.dinero;

  return (
    <form
      data-testid="panel-retiro"
      className="bg-superficie border-borde/70 shadow-flotante space-y-4 rounded-2xl border p-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        if (elegidos.length === 0) {
          setError('Marca los trajes que se lleva');
          return;
        }
        const entrada: PasarARetiroEntrada = {
          trajeIds: elegidos,
          ticketRetiro: ticket,
          fechaAlquiler,
          fechaDevolucionAcordada: devolucion,
          ...(quien.trim() && { retiradoPor: quien }),
          ...(hayCobro && pagaAhora && { pago: monto }),
          ...(cambioGarantia && {
            garantia: {
              tipoGarantia: garantia.tipo,
              numeroDocumento: garantia.numero,
              montoGarantia: garantia.dinero,
              ...(quien.trim() && { titular: quien }),
            },
          }),
        };
        iniciar(async () => {
          const r =
            destino.tipo === 'grupo'
              ? await accionRetirarDelGrupo(destino.id, entrada)
              : await accionPasarARetiro(destino.id, entrada);
          if (!r.ok) setError(r.error);
          else {
            setTicket('');
            setQuien('');
            if (enGrupo) setGarantia(SIN_GARANTIA);
            router.refresh();
          }
        });
      }}
    >
      <div>
        <h2 className="text-lg font-semibold">Retiro de apartados</h2>
        <p className="text-tinta-suave text-sm">
          Marca lo que se lleva: un solo ticket R por todo lo que retira ahora.
        </p>
      </div>
      <SelectorTrajes
        nombre="Trajes que se lleva"
        trajes={trajes}
        elegidos={elegidos}
        onChange={setElegidos}
      />
      {enGrupo ? (
        <Campo
          etiqueta="Quién retira"
          placeholder="Nombre de quien viene"
          value={quien}
          onChange={(e) => setQuien(e.target.value)}
        />
      ) : null}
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

      {hayCobro ? (
        <div className="border-borde space-y-2 border-t pt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-tinta-suave text-sm font-medium">
              {enGrupo ? 'Saldo del grupo' : 'Saldo pendiente'}
            </span>
            <span className="text-saldo font-mono text-lg font-bold">{formatearMonto(saldo)}</span>
          </div>
          <Casilla
            etiqueta="Paga ahora"
            checked={pagaAhora}
            onChange={(e) => setPagaAhora(e.target.checked)}
          />
          <div className={clsx(!pagaAhora && 'hidden')}>
            <Campo
              etiqueta="Monto que paga"
              inputMode="decimal"
              prefijo="$"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="font-mono"
            />
            <p className="text-tinta-tenue mt-1 text-xs">
              Si paga menos del saldo, queda como abono y el resto se cobra después.
            </p>
          </div>
        </div>
      ) : null}

      <div className="border-borde space-y-3 border-t pt-4">
        <p className="text-tinta-suave text-xs">
          {enGrupo
            ? 'Si deja una garantía (su cédula o dinero), anótala: queda con el grupo.'
            : 'Si recién deja su documento o dinero, actualiza la garantía.'}
        </p>
        <CamposGarantia valor={garantia} onChange={setGarantia} />
      </div>
      <Boton type="submit" tamano="lg" className="w-full" disabled={ocupado}>
        {ocupado
          ? 'Guardando…'
          : `Entregar ${elegidos.length} ${elegidos.length === 1 ? 'traje' : 'trajes'}${
              hayCobro && pagaAhora ? ' y cobrar' : ''
            }`}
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
