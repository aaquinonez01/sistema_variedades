'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { accionDesactivarUsuario, accionReactivarUsuario } from '../acciones';

export function BotonAcceso({
  id,
  activo,
  esUnoMismo,
}: {
  id: string;
  activo: boolean;
  esUnoMismo: boolean;
}) {
  const router = useRouter();
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState<string>();
  if (esUnoMismo) return <span className="text-tinta-tenue text-xs">Tú</span>;
  return (
    <div className="flex flex-col items-end gap-1">
      <Boton
        variante={activo ? 'fantasma' : 'secundario'}
        disabled={ocupado}
        onClick={() =>
          iniciar(async () => {
            const r = activo ? await accionDesactivarUsuario(id) : await accionReactivarUsuario(id);
            if (!r.ok) setError(r.error);
            else router.refresh();
          })
        }
      >
        {activo ? 'Desactivar' : 'Reactivar'}
      </Boton>
      {error ? <span className="text-saldo text-xs">{error}</span> : null}
    </div>
  );
}
