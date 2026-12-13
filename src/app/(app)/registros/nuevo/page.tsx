import Link from 'next/link';
import { Suspense } from 'react';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { Monto } from '@/components/ui/monto';
import { FormularioSticker } from '@/features/registros/componentes/formulario-sticker';
import { ultimoTicketAlquiler } from '@/features/registros/crear-registro';
import { ultimosCargadosHoy } from '@/features/registros/ultimos-cargados';
import { gruposAbiertos } from '@/features/registros/obtener-grupo';
import { siguienteTicket } from '@/lib/dominio/ticket';
import { hoyEnEcuador } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Cargar stickers · Registro de Garantías' };

async function Contenido({
  searchParams,
}: {
  searchParams: PageProps<'/registros/nuevo'>['searchParams'];
}) {
  const usuario = await usuarioActualORedirigir();
  if (!puede(usuario.rol, 'crearRegistro')) {
    return (
      <p role="alert" className="bg-saldo-suave text-saldo rounded-xl px-4 py-3 font-medium">
        No tienes permiso para cargar stickers.{' '}
        <Link href="/" className="underline">
          Volver al inicio
        </Link>
      </p>
    );
  }

  const [ultimo, cargados, grupos, p] = await Promise.all([
    ultimoTicketAlquiler(),
    ultimosCargadosHoy(usuario.id),
    gruposAbiertos(),
    searchParams,
  ]);

  const lateral = (
    <section data-testid="ultimos-cargados" className="space-y-2">
      <p className="text-tinta-tenue text-xs font-semibold tracking-[0.14em] uppercase">
        Tus últimos de hoy
      </p>
      {cargados.registros.length === 0 ? (
        <p className="border-borde text-tinta-tenue rounded-xl border border-dashed p-4 text-sm">
          Aquí aparecerán los stickers que vayas guardando, para revisarlos de un vistazo.
        </p>
      ) : (
        <ul className="bg-superficie border-borde/70 divide-borde/70 divide-y rounded-2xl border">
          {cargados.registros.map((r) => (
            <li key={r.id}>
              <Link
                href={`/registros/${r.id}`}
                className="hover:bg-papel/60 flex items-center gap-3 px-4 py-3"
              >
                <span className="bg-guardado-suave text-guardado rounded-md px-2 py-1 font-mono text-xs font-bold">
                  {r.ticket}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.nombre}</span>
                  <span className="text-tinta-tenue block truncate text-xs">{r.descripcion}</span>
                </span>
                <Monto valor={r.saldo} resaltarSiPositivo className="text-sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <>
      <EncabezadoPagina
        compacto
        migas={[{ texto: 'Panel', href: '/' }, { texto: 'Cargar stickers' }]}
        titulo="Cargar stickers"
        descripcion={
          <>
            Copia cada sticker en el mismo orden. <strong>Tab</strong> avanza,{' '}
            <strong>Enter</strong> guarda.
          </>
        }
        acciones={
          <span className="bg-marca-suave text-marca rounded-full px-3 py-1.5 text-sm font-semibold">
            {cargados.total} {cargados.total === 1 ? 'cargado' : 'cargados'} hoy
          </span>
        }
      />
      <FormularioSticker
        ticketSugerido={siguienteTicket(ultimo, 'A')}
        hoy={hoyEnEcuador()}
        lateral={lateral}
        grupos={grupos}
        grupoInicial={grupos.find((g) => String(g.id) === p.grupo)?.id}
      />
    </>
  );
}

export default function NuevoRegistro({ searchParams }: PageProps<'/registros/nuevo'>) {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-[560px] animate-pulse rounded-2xl" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
