import {
  Archive,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  PackageCheck,
  PencilLine,
  Search,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { Indicador } from '@/components/ui/indicador';
import { formatearMonto } from '@/components/ui/monto';
import { Tarjeta } from '@/components/ui/tarjeta';
import { obtenerResumen, type Resumen } from '@/features/panel/resumen';
import { describir } from '@/features/registros/componentes/historial';
import { formatearFechaHora, ZONA_LOCAL } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

const fechaLarga = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_LOCAL,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function AccesoRapido({
  href,
  titulo,
  descripcion,
  icono: Icono,
  atajo,
  principal,
}: {
  href: string;
  titulo: string;
  descripcion: string;
  icono: LucideIcon;
  atajo: string;
  principal?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        principal
          ? 'group shadow-boton ring-lateral-hondo to-lateral-hondo flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#1f4e7e] p-5 text-white ring-1 transition hover:brightness-105'
          : 'group bg-superficie border-borde/70 hover:border-borde-fuerte flex items-center gap-4 rounded-2xl border p-5 transition'
      }
    >
      <span
        className={
          principal
            ? 'grid size-11 shrink-0 place-items-center rounded-xl bg-white/15'
            : 'bg-marca-suave text-marca grid size-11 shrink-0 place-items-center rounded-xl'
        }
      >
        <Icono aria-hidden className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span
          className={principal ? 'block text-sm text-white/75' : 'text-tinta-suave block text-sm'}
        >
          {descripcion}
        </span>
      </span>
      <kbd
        className={
          principal
            ? 'rounded border border-white/25 px-1.5 font-mono text-xs text-white/70'
            : 'border-borde text-tinta-tenue rounded border px-1.5 font-mono text-xs'
        }
      >
        {atajo}
      </kbd>
      <ArrowRight
        aria-hidden
        className="size-4 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100"
      />
    </Link>
  );
}

/** Ocupación de cada grupo de 50: una barra por grupo, un solo color (documentos guardados). */
function OcupacionPorGrupo({ grupos }: { grupos: Resumen['porGrupo'] }) {
  if (grupos.length === 0) {
    return (
      <p className="text-tinta-tenue py-6 text-center text-sm">No hay documentos guardados.</p>
    );
  }
  const mayor = Math.max(...grupos.map((g) => g.cantidad));
  return (
    <ul className="space-y-3">
      {grupos.map((g) => (
        <li key={g.desde} className="grid grid-cols-[72px_1fr_32px] items-center gap-3 text-sm">
          <span className="text-tinta-suave font-mono text-xs">
            {g.desde}–{g.hasta}
          </span>
          <span
            className="bg-papel-hondo h-2.5 overflow-hidden rounded-full"
            title={`${g.cantidad} documentos guardados en el grupo ${g.desde}–${g.hasta}`}
          >
            <span
              className="bg-guardado block h-full rounded-full"
              style={{ width: `${Math.max(4, (g.cantidad / mayor) * 100)}%` }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{g.cantidad}</span>
        </li>
      ))}
    </ul>
  );
}

const ICONO_ACCION: Record<string, { icono: LucideIcon; clase: string; texto: string }> = {
  CREAR: { icono: FilePlus2, clase: 'bg-marca-suave text-marca', texto: 'Registró' },
  COBRAR: { icono: Wallet, clase: 'bg-saldo-suave text-saldo', texto: 'Cobró' },
  MARCAR_RETIRADO: {
    icono: CheckCircle2,
    clase: 'bg-retirado-suave text-retirado',
    texto: 'Entregó el documento de',
  },
  MODIFICAR: { icono: PencilLine, clase: 'bg-papel-hondo text-tinta-suave', texto: 'Modificó' },
  PASAR_A_RETIRO: {
    icono: PackageCheck,
    clase: 'bg-guardado-suave text-guardado',
    texto: 'Pasó a Retiro',
  },
};

function Movimientos({ movimientos }: { movimientos: Resumen['movimientos'] }) {
  if (movimientos.length === 0) {
    return <p className="text-tinta-tenue py-6 text-center text-sm">Todavía no hay movimientos.</p>;
  }
  return (
    <ul className="divide-borde/70 -my-2 divide-y">
      {movimientos.map((m) => {
        const a = ICONO_ACCION[m.accion] ?? ICONO_ACCION.MODIFICAR!;
        return (
          <li key={m.id}>
            <Link
              href={`/registros/${m.registroId}`}
              title="Ver el recorrido completo"
              className="group hover:bg-papel/60 -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5"
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${a.clase}`}>
                <a.icono aria-hidden className="size-4" />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold">{m.ticket}</span>
                  <span className="truncate font-medium">{m.cliente}</span>
                </span>
                <span className="text-tinta-suave block truncate text-xs">
                  {describir(m)} · {m.usuario}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                <span className="text-tinta-tenue text-xs">{formatearFechaHora(m.fecha)}</span>
                {m.cantidad > 1 ? (
                  <span className="bg-papel-hondo text-tinta-suave rounded-full px-2 py-0.5 text-[11px] font-semibold">
                    {m.cantidad} movimientos
                  </span>
                ) : null}
              </span>
              <ArrowRight
                aria-hidden
                className="text-tinta-tenue size-4 shrink-0 opacity-0 transition group-hover:opacity-100"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function Panel() {
  const usuario = await usuarioActualORedirigir();
  const verCifras = puede(usuario.rol, 'buscar');
  const resumen = verCifras ? await obtenerResumen() : null;
  const hoy = fechaLarga.format(new Date());

  return (
    <>
      <EncabezadoPagina
        migas={[{ texto: hoy.charAt(0).toUpperCase() + hoy.slice(1) }]}
        titulo={`Hola, ${usuario.nombre.split(' ')[0]}`}
        descripcion="Así está el local hoy."
      />

      {resumen ? (
        <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador
            etiqueta="En custodia"
            valor={String(resumen.enCustodia)}
            detalle="Documentos guardados en el local"
            icono={Archive}
            tono="guardado"
          />
          <Indicador
            etiqueta="Saldo por cobrar"
            valor={formatearMonto(resumen.saldoPorCobrar)}
            detalle="De los documentos guardados"
            icono={Wallet}
            tono="saldo"
          />
          <Indicador
            etiqueta="Cargados hoy"
            valor={String(resumen.cargadosHoy)}
            detalle="Stickers pasados a la página"
            icono={FilePlus2}
            tono="marca"
          />
          <Indicador
            etiqueta="Entregados hoy"
            valor={String(resumen.entregadosHoy)}
            detalle="Documentos devueltos al cliente"
            icono={CheckCircle2}
            tono="retirado"
          />
        </section>
      ) : null}

      <section aria-label="Accesos rápidos" className="mt-6 grid gap-4 md:grid-cols-2">
        {puede(usuario.rol, 'crearRegistro') ? (
          <AccesoRapido
            href="/registros/nuevo"
            titulo="Cargar stickers"
            descripcion="Pasa los stickers del día, solo con el teclado."
            icono={FilePlus2}
            atajo="N"
            principal={usuario.rol !== 'DEVOLUCION'}
          />
        ) : null}
        {puede(usuario.rol, 'buscar') ? (
          <AccesoRapido
            href="/buscar"
            titulo="Buscar un registro"
            descripcion="Por ticket A o R, nombre o cédula."
            icono={Search}
            atajo="/"
            principal={usuario.rol === 'DEVOLUCION'}
          />
        ) : null}
      </section>

      {resumen ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Tarjeta
            titulo="Ocupación por grupo"
            descripcion="Documentos guardados en cada grupo de 50"
          >
            <OcupacionPorGrupo grupos={resumen.porGrupo} />
          </Tarjeta>
          <Tarjeta
            titulo="Últimos movimientos"
            descripcion="Un renglón por sticker; entra para ver todo su recorrido"
          >
            <Movimientos movimientos={resumen.movimientos} />
          </Tarjeta>
        </div>
      ) : null}
    </>
  );
}

export default function Inicio() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="bg-papel-hondo h-16 w-72 animate-pulse rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bg-papel-hondo h-32 animate-pulse rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <Panel />
    </Suspense>
  );
}
