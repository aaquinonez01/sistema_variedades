import { Suspense } from 'react';
import { Boton } from '@/components/ui/boton';
import { buscarRegistros } from '@/features/registros/buscar';
import { ResultadoRegistro } from '@/features/registros/componentes/resultado-registro';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Buscar · Registro de Garantías' };

type Parametros = PageProps<'/buscar'>['searchParams'];

function texto(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}

async function Formulario({ searchParams }: { searchParams: Parametros }) {
  const p = await searchParams;
  return (
    <form action="/buscar" role="search" className="flex flex-col gap-3 sm:flex-row">
      <div className="flex-1">
        <input
          type="search"
          name="q"
          aria-label="Buscar registro"
          defaultValue={texto(p.q)}
          autoFocus
          autoComplete="off"
          placeholder="Ticket (A045, R007), nombre o número de cédula"
          className="bg-superficie border-borde-fuerte focus-visible:border-marca focus-visible:ring-marca/20 shadow-ticket h-14 w-full rounded-xl border px-5 text-lg focus-visible:ring-4 focus-visible:outline-none"
        />
      </div>
      <input
        type="date"
        name="fecha"
        aria-label="Fecha de alquiler (opcional)"
        defaultValue={texto(p.fecha)}
        className="bg-superficie border-borde-fuerte h-14 rounded-xl border px-4"
      />
      <Boton type="submit" tamano="lg" className="h-14">
        Buscar
      </Boton>
    </form>
  );
}

async function Resultados({ searchParams }: { searchParams: Parametros }) {
  const usuario = await usuarioActualORedirigir();
  if (!puede(usuario.rol, 'buscar')) {
    return (
      <p role="alert" className="bg-saldo-suave text-saldo rounded-xl px-4 py-3 font-medium">
        No tienes permiso para buscar registros.
      </p>
    );
  }
  const p = await searchParams;
  const q = texto(p.q);
  if (!q) {
    return (
      <div className="border-borde text-tinta-suave rounded-2xl border border-dashed p-8 text-center">
        <p className="text-tinta font-semibold">Escribe lo que tengas a mano</p>
        <p className="mt-1 text-sm">
          El ticket del cliente (A o R), su nombre aunque sea sin tildes, o el número de su cédula.
        </p>
      </div>
    );
  }

  const fecha = texto(p.fecha) || undefined;
  const resultados = await buscarRegistros(q, { fecha });
  if (resultados.length === 0) {
    return (
      <div className="bg-superficie rounded-2xl p-8 text-center">
        <p className="font-semibold">No hay registros para “{q}”</p>
        <p className="text-tinta-suave mt-1 text-sm">
          Revisa el número del ticket o prueba con el nombre o la cédula.
        </p>
      </div>
    );
  }
  const guardados = resultados.filter((r) => r.estadoDocumento === 'GUARDADO').length;
  return (
    <section className="space-y-3">
      <p className="text-tinta-suave text-sm">
        {resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'} · {guardados} con
        documento guardado
      </p>
      <ul className="space-y-3">
        {resultados.map((r) => (
          <li key={r.id}>
            <ResultadoRegistro r={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Buscar({ searchParams }: PageProps<'/buscar'>) {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Buscar</h1>
        <p className="text-tinta-suave">Encuentra un registro para atender al cliente.</p>
      </div>
      <Suspense fallback={<div className="bg-papel-hondo h-14 animate-pulse rounded-xl" />}>
        <Formulario searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="bg-papel-hondo h-40 animate-pulse rounded-2xl" />}>
        <Resultados searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
