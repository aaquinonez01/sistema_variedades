import { clsx } from 'clsx';
import { CalendarDays, Search, SearchX, Users } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { Boton } from '@/components/ui/boton';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { Paginacion } from '@/components/ui/paginacion';
import { gruposDeLaBusqueda, paginaDeRegistros } from '@/features/registros/buscar';
import { formatearMonto } from '@/components/ui/monto';
import { TablaRegistros } from '@/features/registros/componentes/tabla-registros';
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
          placeholder="Ticket (A045, R007), nombre, grupo o cédula"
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

  const pagina = Number(texto(p.pagina)) || 1;
  const [r, grupos] = await Promise.all([
    paginaDeRegistros(q, { fecha: fecha || undefined, estado, pagina }),
    q && pagina === 1 ? gruposDeLaBusqueda(q) : Promise.resolve([]),
  ]);
  const enlace = (n: number) =>
    `/buscar?${new URLSearchParams({
      ...(q && { q }),
      ...(fecha && { fecha }),
      ...(estado && { estado }),
      ...(n > 1 && { pagina: String(n) }),
    })}`;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {q ? (
          <p className="text-tinta-suave text-sm">
            <span className="text-tinta font-semibold">{r.total}</span>{' '}
            {r.total === 1 ? 'resultado' : 'resultados'} para “{q}” · {r.guardados} con documento
            guardado
          </p>
        ) : (
          <div>
            <h2 className="font-semibold">Últimos registros cargados</h2>
            <p className="text-tinta-suave text-sm">
              Busca por ticket (<span className="font-mono">A045</span>,{' '}
              <span className="font-mono">r7</span>), cédula o nombre, sin preocuparte por las
              tildes.
            </p>
          </div>
        )}
        <Filtros q={q} fecha={fecha} estado={estado} />
      </div>
      {grupos.length > 0 ? (
        <ul data-testid="grupos-encontrados" className="grid gap-3 sm:grid-cols-2">
          {grupos.map((g) => (
            <li key={g.id}>
              <Link
                href={`/grupos/${g.id}`}
                className="bg-superficie border-marca/30 hover:bg-marca/5 flex items-center gap-4 rounded-2xl border p-4"
              >
                <Users aria-hidden className="text-marca size-6 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{g.nombre}</span>
                  <span className="text-tinta-suave block truncate text-xs">
                    {g.responsable} · {g.tickets} {g.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                    {g.devueltos} de {g.trajes} trajes devueltos
                  </span>
                </span>
                {g.cerrado ? (
                  <span className="bg-retirado-suave text-retirado rounded-full px-2.5 py-0.5 text-xs font-semibold">
                    Cerrado
                  </span>
                ) : (
                  <span
                    className={clsx(
                      'font-mono text-sm font-semibold',
                      g.saldo > 0 ? 'text-saldo' : 'text-retirado',
                    )}
                  >
                    {formatearMonto(g.saldo)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {r.total === 0 ? (
        <div className="bg-superficie border-borde/70 flex flex-col items-center rounded-2xl border px-6 py-12 text-center">
          <SearchX aria-hidden className="text-tinta-tenue size-10" />
          {q ? (
            <>
              <p className="mt-3 font-semibold">No hay registros para “{q}”</p>
              <p className="text-tinta-suave mt-1 text-sm">
                Revisa el número del ticket o prueba con el nombre o la cédula.
              </p>
            </>
          ) : (
            <p className="mt-3 font-semibold">Todavía no hay registros</p>
          )}
        </div>
      ) : (
        <div className="bg-superficie border-borde/70 shadow-suave overflow-hidden rounded-2xl border">
          <TablaRegistros filas={r.filas} testId={q ? 'resultados' : 'ultimos-registros'} />
          <Paginacion
            pagina={r.pagina}
            paginas={r.paginas}
            total={r.total}
            porPagina={r.porPagina}
            enlace={enlace}
          />
        </div>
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
