'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { formatearMonto } from '@/components/ui/monto';
import {
  accionAbonarGrupo,
  accionCerrarGrupo,
  accionCobrar,
  accionDevolver,
  accionEntregarGarantia,
} from '../acciones';
import { nombreDeGarantia, type TipoGarantia } from '../esquemas';
import { SelectorTrajes } from './campos-garantia';

export type GarantiaPorEntregar = {
  id: number;
  tipo: TipoGarantia;
  numeroDocumento: string | null;
  monto: number | null;
  titular?: string;
};

type Props = {
  /** Ticket suelto o grupo: decide cómo se cobra y qué se entrega al final. */
  destino: { tipo: 'registro' | 'grupo'; id: number };
  /** Trajes que el cliente tiene y puede devolver ahora. */
  trajes: { id: number; descripcion: string; piezas: number; ticket?: string }[];
  /** Trajes que todavía faltan (incluye los de otros tickets que cubre la garantía). */
  trajesFuera: number;
  /** Saldo que frena la entrega de la garantía. */
  saldoBloqueante: number;
  /** Saldo que se cobra aquí (del ticket o del grupo). */
  saldo: number;
  garantias: GarantiaPorEntregar[];
  /** Si la garantía cubre también otros tickets, cuáles. */
  otrosTickets?: string[];
  /** Ticket de un grupo: la garantía se entrega desde el grupo. */
  entregaEnElGrupo?: boolean;
  puedeCobrar: boolean;
  puedeEntregar: boolean;
};

function DetalleGarantia({ g }: { g: GarantiaPorEntregar }) {
  return (
    <li className="bg-guardado-suave text-guardado flex items-baseline justify-between gap-3 rounded-xl px-4 py-3">
      <span className="text-sm font-semibold">
        {nombreDeGarantia[g.tipo]}
        {g.titular ? <span className="font-normal"> · {g.titular}</span> : null}
      </span>
      <span className="font-mono text-lg font-bold">
        {g.tipo === 'DINERO' ? formatearMonto(g.monto ?? 0) : g.numeroDocumento || 'Sin número'}
      </span>
    </li>
  );
}

/**
 * Devolución en orden: recibir trajes (todos o algunos) → cobrar saldo → entregar garantía.
 * La garantía solo sale cuando volvió el 100 % de lo que cubre y no queda saldo.
 */
export function PanelDevolucion({
  destino,
  trajes,
  trajesFuera,
  saldoBloqueante,
  saldo,
  garantias,
  otrosTickets = [],
  entregaEnElGrupo = false,
  puedeCobrar,
  puedeEntregar,
}: Props) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  const [monto, setMonto] = useState(saldo > 0 ? saldo.toFixed(2) : '');
  const [elegidos, setElegidos] = useState(trajes.map((t) => t.id));
  const esGrupo = destino.tipo === 'grupo';

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string }>) {
    setError(undefined);
    iniciar(async () => {
      const r = await accion();
      if (!r.ok) setError(r.error);
      else router.refresh();
    });
  }

  // Con lo marcado, ¿vuelve todo? Entonces se puede recibir y entregar en un solo paso.
  const completaConEsto =
    !entregaEnElGrupo && elegidos.length === trajesFuera && saldoBloqueante <= 0;
  const yaSePuedeEntregar = !entregaEnElGrupo && trajesFuera === 0 && saldoBloqueante <= 0;
  const sinGarantia = garantias.length === 0;
  const textoEntregar = esGrupo
    ? 'Cerrar grupo y entregar garantías'
    : sinGarantia
      ? 'Cerrar registro'
      : garantias[0]!.tipo === 'DINERO'
        ? `Devolver ${formatearMonto(garantias[0]!.monto ?? 0)}`
        : 'Entregar documento';

  return (
    <section
      data-testid="panel-devolucion"
      className="bg-superficie border-borde/70 shadow-flotante space-y-5 rounded-2xl border p-6"
    >
      <h2 className="text-lg font-semibold">Devolución</h2>

      {trajes.length > 0 ? (
        <div className="space-y-2">
          <p className="text-tinta-suave text-sm">
            Marca los trajes que vuelven y revisa que estén completos.
          </p>
          <SelectorTrajes
            nombre="Trajes que devuelve"
            trajes={trajes}
            elegidos={elegidos}
            onChange={setElegidos}
          />
        </div>
      ) : (
        <p className="text-tinta-tenue text-sm">No hay trajes por recibir aquí.</p>
      )}

      <div className="border-borde space-y-3 border-t pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-tinta-suave text-sm font-medium">
            {esGrupo || entregaEnElGrupo ? 'Saldo del grupo' : 'Saldo pendiente'}
          </span>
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
              ejecutar(() =>
                esGrupo ? accionAbonarGrupo(destino.id, monto) : accionCobrar(destino.id, monto),
              );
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
        <p className="text-tinta-suave text-sm font-medium">
          {esGrupo ? 'Garantías del grupo' : 'Devolver al cliente'}
        </p>
        {sinGarantia ? (
          <p className="text-tinta-tenue text-sm">No dejó garantía.</p>
        ) : (
          <ul className="space-y-2">
            {garantias.map((g) => (
              <DetalleGarantia key={g.id} g={g} />
            ))}
          </ul>
        )}
        {otrosTickets.length > 0 ? (
          <p className="text-tinta-tenue text-xs">
            Esta garantía también cubre {otrosTickets.join(', ')}: sale cuando vuelva todo.
          </p>
        ) : null}
        {entregaEnElGrupo ? (
          <p className="text-tinta-tenue text-xs">
            Las garantías del grupo se entregan desde el grupo, cuando vuelvan todos los trajes.
          </p>
        ) : null}
      </div>

      {puedeEntregar ? (
        <div className="border-borde space-y-2 border-t pt-5">
          {trajes.length > 0 ? (
            <>
              {completaConEsto ? (
                <Boton
                  tamano="lg"
                  className="w-full"
                  disabled={ocupado}
                  onClick={() =>
                    ejecutar(() => accionDevolver({ trajeIds: elegidos, entregar: true }))
                  }
                >
                  {`Recibir y ${textoEntregar.charAt(0).toLowerCase()}${textoEntregar.slice(1)}`}
                </Boton>
              ) : null}
              <Boton
                tamano={completaConEsto ? 'md' : 'lg'}
                variante={completaConEsto ? 'secundario' : 'primario'}
                className="w-full"
                disabled={ocupado || elegidos.length === 0}
                onClick={() =>
                  ejecutar(() => accionDevolver({ trajeIds: elegidos, entregar: false }))
                }
              >
                {completaConEsto
                  ? 'Solo recibir los trajes'
                  : `Recibir ${elegidos.length} ${elegidos.length === 1 ? 'traje' : 'trajes'}`}
              </Boton>
            </>
          ) : yaSePuedeEntregar && (!sinGarantia || esGrupo) ? (
            <Boton
              tamano="lg"
              className="w-full"
              disabled={ocupado}
              onClick={() =>
                ejecutar(() =>
                  esGrupo
                    ? accionCerrarGrupo(destino.id)
                    : accionEntregarGarantia(garantias[0]!.id),
                )
              }
            >
              {textoEntregar}
            </Boton>
          ) : null}
          <p className="text-tinta-tenue text-center text-xs">
            {entregaEnElGrupo
              ? 'Queda registrado quién recibió cada traje y cuándo.'
              : trajesFuera > elegidos.length || (trajes.length === 0 && trajesFuera > 0)
                ? `La garantía sale cuando vuelvan todos: faltan ${trajesFuera} ${
                    trajesFuera === 1 ? 'traje' : 'trajes'
                  }.`
                : saldoBloqueante > 0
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
