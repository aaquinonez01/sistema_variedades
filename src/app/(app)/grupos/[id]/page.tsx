import { Phone, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { formatearMonto, Monto } from '@/components/ui/monto';
import { EditarGrupo } from '@/features/registros/componentes/editar-grupo';
import { Historial } from '@/features/registros/componentes/historial';
import { PanelDevolucion } from '@/features/registros/componentes/panel-devolucion';
import { PanelRetiro } from '@/features/registros/componentes/panel-retiro';
import { ListaTrajes, textoGarantia } from '@/features/registros/componentes/trajes';
import { obtenerGrupo } from '@/features/registros/obtener-grupo';
import { formatearFechaHora, hoyEnEcuador } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Grupo · Registro de Garantías' };

async function Ficha({ params }: { params: PageProps<'/grupos/[id]'>['params'] }) {
  const usuario = await usuarioActualORedirigir();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const g = await obtenerGrupo(id);
  if (!g) notFound();

  const abierto = !g.cerradoEn;
  const { avance } = g;
  const porcentaje = avance.trajes ? Math.round((avance.devueltos / avance.trajes) * 100) : 0;
  const ticketsAbiertos = g.tickets.filter((t) => !t.cerrado);
  const porRetirar = ticketsAbiertos.flatMap((t) =>
    t.trajes.filter((x) => !x.fechaRetiro).map((x) => ({ ...x, ticket: t.ticketAlquiler })),
  );
  const conElCliente = ticketsAbiertos.flatMap((t) =>
    t.trajes
      .filter((x) => x.fechaRetiro && !x.devueltoEn)
      .map((x) => ({ ...x, ticket: t.ticketAlquiler })),
  );
  const garantiasGuardadas = g.garantias.filter((x) => x.estado === 'GUARDADO');

  return (
    <div className="space-y-8">
      <EncabezadoPagina
        migas={[
          { texto: 'Panel', href: '/' },
          { texto: 'Buscar', href: '/buscar' },
          { texto: g.nombre },
        ]}
        titulo={
          <span className="flex items-center gap-3">
            <Users aria-hidden className="text-marca size-7" />
            {g.nombre}
            <span
              data-testid="estado-grupo"
              className={`rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide uppercase ${
                abierto ? 'bg-guardado-suave text-guardado' : 'bg-retirado-suave text-retirado'
              }`}
            >
              {abierto ? 'Abierto' : 'Cerrado'}
            </span>
          </span>
        }
        descripcion={
          <span className="flex flex-wrap items-center gap-x-3">
            <span>Representante: {g.responsable}</span>
            <a
              href={`tel:${g.celular}`}
              className="text-marca inline-flex items-center gap-1 font-mono hover:underline"
            >
              <Phone aria-hidden className="size-3.5" />
              {g.celular}
            </a>
            {g.cerradoEn ? <span>Cerrado el {formatearFechaHora(g.cerradoEn)}</span> : null}
          </span>
        }
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {abierto && puede(usuario.rol, 'crearRegistro') ? (
              <Link
                href={`/registros/nuevo?grupo=${g.id}`}
                className="bg-marca hover:bg-marca/90 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus aria-hidden className="size-4" />
                Ticket en este grupo
              </Link>
            ) : null}
            {puede(usuario.rol, 'modificarRegistro') ? (
              <EditarGrupo
                grupoId={g.id}
                inicial={{
                  nombre: g.nombre,
                  responsable: g.responsable,
                  celular: g.celular,
                  totalAcordado: g.totalAcordado === null ? '' : g.totalAcordado.toFixed(2),
                  observacion: g.observacion ?? '',
                }}
              />
            ) : null}
          </div>
        }
      />

      <section className="grid gap-4 sm:grid-cols-4" data-testid="cuenta-grupo">
        <div className="bg-superficie border-borde/70 rounded-2xl border p-5">
          <p className="text-tinta-tenue text-xs font-medium">
            {avance.acordado ? 'Precio acordado' : 'Total (suma de tickets)'}
          </p>
          <Monto valor={avance.total} className="text-2xl font-bold" />
          {avance.acordado ? (
            <p className="text-tinta-tenue text-xs">
              Suma de tickets: {formatearMonto(g.sumaTickets)}
            </p>
          ) : null}
        </div>
        <div className="bg-superficie border-borde/70 rounded-2xl border p-5">
          <p className="text-tinta-tenue text-xs font-medium">Pagado</p>
          <Monto valor={avance.pagado} className="text-2xl font-bold" />
        </div>
        <div className="bg-superficie border-borde/70 rounded-2xl border p-5">
          <p className="text-tinta-tenue text-xs font-medium">Saldo</p>
          <Monto
            valor={avance.saldo}
            className={`text-2xl font-bold ${avance.saldo > 0 ? 'text-saldo' : 'text-retirado'}`}
          />
        </div>
        <div className="bg-superficie border-borde/70 rounded-2xl border p-5">
          <p className="text-tinta-tenue text-xs font-medium">Trajes devueltos</p>
          <p className="text-2xl font-bold" data-testid="avance-grupo">
            {avance.devueltos} de {avance.trajes}
          </p>
          <div className="bg-papel-hondo mt-2 h-2 overflow-hidden rounded-full">
            <div className="bg-retirado h-full rounded-full" style={{ width: `${porcentaje}%` }} />
          </div>
        </div>
      </section>

      {g.observacion ? (
        <p className="bg-guardado-suave/60 rounded-lg px-4 py-3 text-sm">
          <span className="font-semibold">Observación:</span> {g.observacion}
        </p>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-tinta-suave text-sm font-semibold tracking-wider uppercase">
              Tickets ({g.tickets.length})
            </h2>
            {g.tickets.map((t) => (
              <article
                key={t.id}
                className="bg-superficie border-borde/70 rounded-2xl border p-5"
                data-testid="ticket-del-grupo"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/registros/${t.id}`}
                    className="flex items-center gap-3 hover:underline"
                  >
                    <span
                      className={`rounded-md px-2 py-1 font-mono text-sm font-bold ${
                        t.cerrado
                          ? 'bg-retirado-suave text-retirado'
                          : 'bg-guardado-suave text-guardado'
                      }`}
                    >
                      {t.ticketAlquiler}
                    </span>
                    <span className="font-semibold">{t.nombreCliente}</span>
                  </Link>
                  <span className="text-tinta-suave text-sm">
                    {t.garantia ? textoGarantia(t.garantia) : 'Sin garantía'}
                    {avance.acordado ? null : <> · {formatearMonto(t.valorTotal)}</>}
                  </span>
                </div>
                <div className="mt-2">
                  <ListaTrajes trajes={t.trajes} />
                </div>
              </article>
            ))}
          </section>

          <section className="space-y-3" data-testid="garantias-grupo">
            <h2 className="text-tinta-suave text-sm font-semibold tracking-wider uppercase">
              Garantías ({g.garantias.length})
            </h2>
            {g.garantias.length === 0 ? (
              <p className="text-tinta-tenue text-sm">El grupo no dejó garantías.</p>
            ) : (
              <ul className="bg-superficie border-borde/70 divide-borde/70 divide-y rounded-2xl border">
                {g.garantias.map((x) => (
                  <li
                    key={x.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                  >
                    <span>
                      <span className="font-semibold">{textoGarantia(x)}</span>
                      <span className="text-tinta-tenue text-sm">
                        {' '}
                        · {x.titular} · guardada con{' '}
                        <span className="font-mono">{x.guardadaCon}</span>
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        x.estado === 'GUARDADO'
                          ? 'bg-guardado-suave text-guardado'
                          : 'bg-retirado-suave text-retirado'
                      }`}
                    >
                      {x.estado === 'GUARDADO'
                        ? 'Guardada'
                        : `Entregada${x.fechaEntrega ? ` ${formatearFechaHora(x.fechaEntrega)}` : ''}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Historial eventos={g.movimientos} />
        </div>

        <aside className="space-y-4">
          {abierto && porRetirar.length > 0 && puede(usuario.rol, 'pasarARetiro') ? (
            <PanelRetiro
              key={porRetirar.map((t) => t.id).join(',')}
              destino={{ tipo: 'grupo', id: g.id }}
              trajes={porRetirar}
              garantiaActual={null}
              saldo={avance.saldo}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              hoy={hoyEnEcuador()}
            />
          ) : null}
          {abierto ? (
            <PanelDevolucion
              key={conElCliente.map((t) => t.id).join(',')}
              destino={{ tipo: 'grupo', id: g.id }}
              trajes={conElCliente}
              trajesFuera={avance.pendientes}
              saldoBloqueante={avance.saldo}
              saldo={avance.saldo}
              garantias={garantiasGuardadas}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              puedeEntregar={puede(usuario.rol, 'marcarRetirado')}
            />
          ) : (
            <section className="bg-retirado-suave text-retirado rounded-2xl p-6">
              <p className="text-lg font-semibold">Grupo cerrado</p>
              <p className="mt-1 text-sm">
                Volvieron todos los trajes y se entregaron {g.garantias.length} garantías.
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function PaginaGrupo({ params }: PageProps<'/grupos/[id]'>) {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-96 animate-pulse rounded-2xl" />}>
      <Ficha params={params} />
    </Suspense>
  );
}
