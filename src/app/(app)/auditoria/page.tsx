import { clsx } from 'clsx';
import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { Boton } from '@/components/ui/boton';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { claseControl, claseEtiqueta } from '@/components/ui/estilos-campo';
import { Paginacion } from '@/components/ui/paginacion';
import { ESTILO_MODULO, ListaAuditoria } from '@/features/auditoria/componentes/lista-auditoria';
import {
  esModulo,
  paginaDeAuditoria,
  usuariosConMovimientos,
} from '@/features/auditoria/consultar';
import { nombreDeModulo } from '@/features/auditoria/formato';
import { MODULOS, type Modulo } from '@/features/auditoria/registrar';
import { aFechaSql, hoyEnEcuador } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Auditoría · Registro de Garantías' };

type Parametros = PageProps<'/auditoria'>['searchParams'];
type Filtros = { modulo?: Modulo; usuario: string; desde: string; hasta: string };

function texto(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}
const fechaValida = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

function leerFiltros(p: Awaited<Parametros>): Filtros {
  const modulo = texto(p.modulo);
  return {
    modulo: esModulo(modulo) ? modulo : undefined,
    usuario: texto(p.usuario),
    desde: fechaValida(texto(p.desde)),
    hasta: fechaValida(texto(p.hasta)),
  };
}

function enlace(f: Filtros, pagina = 1) {
  const params = new URLSearchParams({
    ...(f.modulo && { modulo: f.modulo }),
    ...(f.usuario && { usuario: f.usuario }),
    ...(f.desde && { desde: f.desde }),
    ...(f.hasta && { hasta: f.hasta }),
    ...(pagina > 1 && { pagina: String(pagina) }),
  });
  const q = params.toString();
  return q ? `/auditoria?${q}` : '/auditoria';
}

/** Pestañas de módulo: Todos, Stickers, Usuarios, Accesos (y los que se sumen). */
function PestanasModulo({ f }: { f: Filtros }) {
  const opciones: { valor?: Modulo; texto: string }[] = [
    { texto: 'Todos' },
    ...MODULOS.map((m) => ({ valor: m, texto: nombreDeModulo[m] })),
  ];
  return (
    <div
      role="group"
      aria-label="Filtrar por módulo"
      className="bg-papel-hondo flex flex-wrap gap-1 rounded-xl p-1"
    >
      {opciones.map((o) => {
        const activo = o.valor === f.modulo;
        const Icono = o.valor ? ESTILO_MODULO[o.valor].icono : null;
        return (
          <Link
            key={o.texto}
            href={enlace({ ...f, modulo: o.valor })}
            aria-current={activo ? 'true' : undefined}
            className={clsx(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition',
              activo ? 'bg-superficie text-tinta shadow-sm' : 'text-tinta-suave hover:text-tinta',
            )}
          >
            {Icono ? <Icono aria-hidden className="size-3.5" /> : null}
            {o.texto}
          </Link>
        );
      })}
    </div>
  );
}

/** Quién y cuándo. Es un formulario GET: los filtros quedan en la dirección y se pueden compartir. */
async function FormularioFiltros({ f }: { f: Filtros }) {
  const usuarios = await usuariosConMovimientos();
  const hoy = hoyEnEcuador();
  const haceSiete = new Date(aFechaSql(hoy).getTime() - 6 * 86_400_000).toISOString().slice(0, 10);
  const rapido = (t: string, desde: string, hasta: string) => {
    const activo = f.desde === desde && f.hasta === hasta;
    return (
      <Link
        href={enlace({ ...f, desde, hasta })}
        className={clsx(
          'rounded-full border px-3 py-1 text-xs font-semibold transition',
          activo
            ? 'border-marca bg-marca-suave text-marca'
            : 'border-borde-fuerte text-tinta-suave hover:text-tinta',
        )}
      >
        {t}
      </Link>
    );
  };
  return (
    <form
      action="/auditoria"
      className="bg-superficie border-borde/70 shadow-suave grid gap-4 rounded-2xl border p-5 md:grid-cols-[1.4fr_1fr_1fr_auto] md:items-end"
    >
      {f.modulo ? <input type="hidden" name="modulo" value={f.modulo} /> : null}
      <label className="flex flex-col gap-1.5">
        <span className={claseEtiqueta}>Quién lo hizo</span>
        <select name="usuario" defaultValue={f.usuario} className={claseControl(false, 'px-3')}>
          <option value="">Todas las personas</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre} ({u.movimientos})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={claseEtiqueta}>Desde</span>
        <input
          type="date"
          name="desde"
          defaultValue={f.desde}
          max={hoy}
          className={claseControl(false, 'px-3')}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={claseEtiqueta}>Hasta</span>
        <input
          type="date"
          name="hasta"
          defaultValue={f.hasta}
          max={hoy}
          className={claseControl(false, 'px-3')}
        />
      </label>
      <div className="flex gap-2">
        <Boton type="submit">Filtrar</Boton>
        <Link
          href="/auditoria"
          className="text-tinta-suave hover:text-tinta grid place-items-center px-2 text-sm font-semibold"
        >
          Limpiar
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:col-span-4">
        <span className="text-tinta-tenue text-xs">Rápido:</span>
        {rapido('Hoy', hoy, hoy)}
        {rapido('Últimos 7 días', haceSiete, hoy)}
        {rapido('Todo', '', '')}
      </div>
    </form>
  );
}

async function Contenido({ searchParams }: { searchParams: Parametros }) {
  const yo = await usuarioActualORedirigir();
  if (!puede(yo.rol, 'verAuditoria')) {
    return (
      <p role="alert" className="bg-saldo-suave text-saldo rounded-xl px-4 py-3 font-medium">
        Solo el administrador puede ver la auditoría.
      </p>
    );
  }
  const p = await searchParams;
  const f = leerFiltros(p);
  const r = await paginaDeAuditoria({
    modulo: f.modulo,
    usuarioId: f.usuario || undefined,
    desde: f.desde || undefined,
    hasta: f.hasta || undefined,
    pagina: Number(texto(p.pagina)) || 1,
  });

  return (
    <div className="space-y-5">
      <FormularioFiltros f={f} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-suave text-sm">
          <span className="text-tinta font-semibold tabular-nums">{r.total}</span>{' '}
          {r.total === 1 ? 'movimiento' : 'movimientos'} · toca uno para ver qué cambió
        </p>
        <PestanasModulo f={f} />
      </div>
      {r.total === 0 ? (
        <div className="bg-superficie border-borde/70 flex flex-col items-center rounded-2xl border px-6 py-12 text-center">
          <ShieldCheck aria-hidden className="text-tinta-tenue size-10" />
          <p className="mt-3 font-semibold">No hay movimientos con estos filtros</p>
          <p className="text-tinta-suave mt-1 text-sm">Prueba con otras fechas o con “Todos”.</p>
        </div>
      ) : (
        <div className="bg-superficie border-borde/70 shadow-suave overflow-hidden rounded-2xl border">
          <ListaAuditoria filas={r.filas} />
          <Paginacion
            pagina={r.pagina}
            paginas={r.paginas}
            total={r.total}
            porPagina={r.porPagina}
            enlace={(n) => enlace(f, n)}
          />
        </div>
      )}
    </div>
  );
}

export default function Auditoria({ searchParams }: PageProps<'/auditoria'>) {
  return (
    <>
      <EncabezadoPagina
        migas={[{ texto: 'Panel', href: '/' }, { texto: 'Auditoría' }]}
        titulo="Auditoría"
        descripcion="Todo lo que se hizo en el sistema: quién, cuándo, en qué módulo y qué cambió. No se puede editar ni borrar."
      />
      <Suspense fallback={<div className="bg-papel-hondo h-96 animate-pulse rounded-2xl" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}
