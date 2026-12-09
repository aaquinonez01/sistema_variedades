import Link from 'next/link';
import { Suspense } from 'react';
import { Monto } from '@/components/ui/monto';
import { FormularioSticker } from '@/features/registros/componentes/formulario-sticker';
import { ultimoTicketAlquiler } from '@/features/registros/crear-registro';
import { ultimosCargadosHoy } from '@/features/registros/ultimos-cargados';
import { siguienteTicket } from '@/lib/dominio/ticket';
import { hoyEnEcuador } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Cargar stickers · Registro de Garantías' };

async function Contenido() {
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

  const [ultimo, cargados] = await Promise.all([
    ultimoTicketAlquiler(),
    ultimosCargadosHoy(usuario.id),
  ]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <section className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold">Cargar stickers</h1>
            <p className="text-tinta-suave">
              Copia cada sticker en el mismo orden. <strong>Tab</strong> para avanzar,{' '}
              <strong>Enter</strong> para guardar.
            </p>
          </div>
          <p className="bg-marca-suave text-marca rounded-full px-3 py-1 text-sm font-semibold">
            {cargados.total} {cargados.total === 1 ? 'cargado' : 'cargados'} hoy
          </p>
        </header>
        <FormularioSticker ticketSugerido={siguienteTicket(ultimo, 'A')} hoy={hoyEnEcuador()} />
      </section>

      <aside data-testid="ultimos-cargados" className="space-y-3">
        <h2 className="text-tinta-suave text-sm font-semibold tracking-wider uppercase">
          Tus últimos de hoy
        </h2>
        {cargados.registros.length === 0 ? (
          <p className="border-borde text-tinta-tenue rounded-xl border border-dashed p-4 text-sm">
            Aquí aparecerán los stickers que vayas guardando, para revisarlos de un vistazo.
          </p>
        ) : (
          <ul className="space-y-2">
            {cargados.registros.map((r) => (
              <li
                key={r.id}
                className="bg-superficie shadow-ticket flex items-center gap-3 rounded-xl px-3 py-2.5"
              >
                <span className="bg-guardado-suave text-guardado rounded-md px-2 py-1 font-mono text-sm font-bold">
                  {r.ticket}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.nombre}</p>
                  <p className="text-tinta-tenue truncate text-xs">{r.descripcion}</p>
                </div>
                <Monto valor={r.saldo} resaltarSiPositivo className="text-sm" />
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

export default function NuevoRegistro() {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-[560px] animate-pulse rounded-2xl" />}>
      <Contenido />
    </Suspense>
  );
}
