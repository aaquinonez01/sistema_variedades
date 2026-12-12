'use client';

import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { accionCambiarClave } from '../acciones';

/**
 * Para quien olvidó su clave: el administrador escribe una nueva y se la dice en persona.
 * Se muestra a la vista para poder dictarla sin errores.
 */
export function CambiarClave({ id, nombre }: { id: string; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string>();
  const [hecho, setHecho] = useState(false);
  const [ocupado, iniciar] = useTransition();

  if (!abierto) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Boton
          variante="fantasma"
          onClick={() => {
            setAbierto(true);
            setHecho(false);
          }}
        >
          Cambiar clave
        </Boton>
        {hecho ? <span className="text-retirado text-xs font-medium">Clave cambiada</span> : null}
      </div>
    );
  }

  return (
    <form
      className="bg-papel order-last flex basis-full flex-wrap items-end gap-3 rounded-xl p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        iniciar(async () => {
          const r = await accionCambiarClave(id, clave);
          if (!r.ok) {
            setError(r.error);
            return;
          }
          setClave('');
          setAbierto(false);
          setHecho(true);
        });
      }}
    >
      <div className="min-w-56 flex-1">
        <Campo
          etiqueta={`Clave nueva para ${nombre}`}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          error={error}
          ayuda="Mínimo 8 caracteres. Díctasela; su sesión abierta se cerrará."
          className="font-mono"
        />
      </div>
      <Boton type="submit" disabled={ocupado}>
        {ocupado ? 'Guardando…' : 'Guardar clave'}
      </Boton>
      <Boton
        variante="secundario"
        onClick={() => {
          setAbierto(false);
          setClave('');
          setError(undefined);
        }}
      >
        Cancelar
      </Boton>
    </form>
  );
}
