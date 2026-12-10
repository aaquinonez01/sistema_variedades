import { clsx } from 'clsx';
import { CalendarDays, Search, SearchX } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { Boton } from '@/components/ui/boton';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { buscarRegistros, ultimosRegistros } from '@/features/registros/buscar';
import { ResultadoRegistro } from '@/features/registros/componentes/resultado-registro';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Buscar · Registro de Garantías' };

type Parametros = PageProps<'/buscar'>['searchParams'];
type Estado = 'GUARDADO' | 'RETIRADO';

function texto(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}

function leerEstado(valor: string): Estado | undefined {
  return valor === 'GUARDADO' || valor === 'RETIRADO' ? valor : undefined;
}

async function Formulario({ searchParams }: { searchParams: Parametros }) {
  const p = await searchParams;
  const estado = leerEstado(texto(p.estado));
  return (
    <form
      action="/buscar"
      role="search"
      className="bg-superficie border-borde/70 shadow-flotante flex flex-col gap-2 rounded-2xl border p-2 sm:flex-row sm:items-center"
    >
      <label className="flex flex-1 items-center gap-3 px-3">
        <Search aria-hidden className="text-tinta-tenue size-5 shrink-0" />
        <input
          type="search"
          name="q"
          aria-label="Buscar registro"
          defaultValue={texto(p.q)}
          autoFocus
          autoComplete="off"
          placeholder="Ticket (A045, R007), nombre o número de cédula"
          className="placeholder:text-tinta-tenue h-12 w-full bg-transparent text-lg outline-none"
        />
      </label>
      <label className="border-borde/70 flex items-center gap-2 px-3 sm:border-l">
        <CalendarDays aria-hidden className="text-tinta-tenue size-4" />
        <input
          type="date"
          name="fecha"
          aria-label="Fecha de alquiler (opcional)"
          defaultValue={texto(p.fecha)}
          className="text-tinta-suave h-12 bg-transparent text-sm outline-none"
        />
      </label>
      {estado ? <input type="hidden" name="estado" value={estado} /> : null}
      <Boton type="submit" tamano="lg">
        Buscar
      </Boton>
    </form>
  );
}

function Filtros({ q, fecha, estado }: { q: string; fecha: string; estado?: Estado }) {
  const opciones: { valor?: Estado; texto: string }[] = [
    { texto: 'Todos' },
    { valor: 'GUARDADO', texto: 'Guardados' },
    { valor: 'RETIRADO', texto: 'Retirados' },
  ];
  return (
    <div
      role="group"
      aria-label="Filtrar por estado"
      className="bg-papel-hondo flex gap-1 rounded-xl p-1"
    >
      {opciones.map((o) => {
        const params = new URLSearchParams({
          ...(q && { q }),
          ...(fecha && { fecha }),
          ...(o.valor && { estado: o.valor }),
        });
        const activo = o.valor === estado;
        return (
          <Link
            key={o.texto}
            href={`/buscar?${params}`}
            aria-current={activo ? 'true' : undefined}
            className={clsx(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition',
              activo ? 'bg-superficie text-tinta shadow-sm' : 'text-tinta-suave hover:text-tinta',
            )}
          >
            {o.texto}
          </Link>
        );
      })}
    </div>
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
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(texto(p.fecha)) ? texto(p.fecha) : '';
  const estado = leerEstado(texto(p.estado));

  if (!q) {
    const ultimos = await ultimosRegistros({ fecha: fecha || undefined, estado });
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Últimos registros cargados</h2>
            <p className="text-tinta-suave text-sm">
              Busca por ticket (<span className="font-mono">A045</span>,{' '}
              <span className="font-mono">r7</span>), cédula o nombre, sin preocuparte por las
              tildes.
            </p>
          </div>
          <Filtros q="" fecha={fecha} estado={estado} />
        </div>
        {ultimos.length === 0 ? (
          <div className="bg-superficie border-borde/70 flex flex-col items-center rounded-2xl border px-6 py-12 text-center">
            <SearchX aria-hidden className="text-tinta-tenue size-10" />
            <p className="mt-3 font-semibold">Todavía no hay registros</p>
          </div>
        ) : (
          <ul data-testid="ultimos-registros" className="space-y-3">
            {ultimos.map((r) => (
              <li key={r.id}>
                <ResultadoRegistro r={r} />
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const resultados = await buscarRegistros(q, { fecha: fecha || undefined, estado });
  const guardados = resultados.filter((r) => r.estadoDocumento === 'GUARDADO').length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-suave text-sm">
          <span className="text-tinta font-semibold">{resultados.length}</span>{' '}
          {resultados.length === 1 ? 'resultado' : 'resultados'} para “{q}” · {guardados} con
          documento guardado
        </p>
        <Filtros q={q} fecha={fecha} estado={estado} />
      </div>
      {resultados.length === 0 ? (
        <div className="bg-superficie border-borde/70 flex flex-col items-center rounded-2xl border px-6 py-12 text-center">
          <SearchX aria-hidden className="text-tinta-tenue size-10" />
          <p className="mt-3 font-semibold">No hay registros para “{q}”</p>
          <p className="text-tinta-suave mt-1 text-sm">
            Revisa el número del ticket o prueba con el nombre o la cédula.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {resultados.map((r) => (
            <li key={r.id}>
              <ResultadoRegistro r={r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Buscar({ searchParams }: PageProps<'/buscar'>) {
  return (
    <>
      <EncabezadoPagina
        migas={[{ texto: 'Panel', href: '/' }, { texto: 'Buscar' }]}
        titulo="Buscar"
        descripcion="Encuentra el registro para atender al cliente."
      />
      <div className="space-y-6">
        <Suspense fallback={<div className="bg-papel-hondo h-16 animate-pulse rounded-2xl" />}>
          <Formulario searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<div className="bg-papel-hondo h-40 animate-pulse rounded-2xl" />}>
          <Resultados searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
