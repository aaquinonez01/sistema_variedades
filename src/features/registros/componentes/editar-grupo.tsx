'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { accionModificarGrupo } from '../acciones';

type Datos = {
  nombre: string;
  responsable: string;
  celular: string;
  totalAcordado: string;
  observacion: string;
};

/** Corrige nombre, responsable, celular, precio acordado u observación del grupo. */
export function EditarGrupo({ grupoId, inicial }: { grupoId: number; inicial: Datos }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(inicial);
  const [error, setError] = useState<string>();
  const [ocupado, iniciar] = useTransition();
  const campo = (k: keyof Datos) => ({
    value: datos[k],
    onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [k]: e.target.value }),
  });

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="border-borde-fuerte hover:bg-papel-hondo rounded-lg border px-4 py-2 text-sm font-semibold"
      >
        Editar grupo
      </button>
    );
  }
  return (
    <form
      data-testid="editar-grupo"
      className="bg-superficie border-borde/70 grid w-full gap-3 rounded-2xl border p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        iniciar(async () => {
          const r = await accionModificarGrupo(grupoId, datos);
          if (!r.ok) setError(r.error);
          else {
            setAbierto(false);
            router.refresh();
          }
        });
      }}
    >
      <Campo etiqueta="Nombre del grupo" {...campo('nombre')} />
      <Campo etiqueta="Representante" {...campo('responsable')} />
      <Campo etiqueta="Celular" inputMode="tel" {...campo('celular')} className="font-mono" />
      <Campo
        etiqueta="Precio acordado (vacío = suma de tickets)"
        inputMode="decimal"
        prefijo="$"
        {...campo('totalAcordado')}
        className="font-mono"
      />
      <div className="sm:col-span-2">
        <Campo etiqueta="Observación" {...campo('observacion')} />
      </div>
      {error ? (
        <p
          role="alert"
          className="bg-saldo-suave text-saldo rounded-lg px-3 py-2 text-sm sm:col-span-2"
        >
          {error}
        </p>
      ) : null}
      <div className="flex gap-2 sm:col-span-2">
        <Boton type="submit" disabled={ocupado}>
          {ocupado ? 'Guardando…' : 'Guardar'}
        </Boton>
        <Boton
          type="button"
          variante="secundario"
          onClick={() => {
            setDatos(inicial);
            setAbierto(false);
          }}
        >
          Cancelar
        </Boton>
      </div>
    </form>
  );
}
