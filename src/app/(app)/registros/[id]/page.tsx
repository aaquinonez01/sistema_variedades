import { ChevronRight, Phone, Users } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { EstadoBadge } from '@/components/ui/estado-badge';
import { formatearMonto, Monto } from '@/components/ui/monto';
import { Historial } from '@/features/registros/componentes/historial';
import { PanelDevolucion } from '@/features/registros/componentes/panel-devolucion';
import { PanelRetiro } from '@/features/registros/componentes/panel-retiro';
import { ListaTrajes, textoGarantia } from '@/features/registros/componentes/trajes';
import { obtenerRegistro } from '@/features/registros/obtener-registro';
import { puedeModificar } from '@/features/registros/puede-modificar';
import { formatearFecha, formatearFechaHora, hoyEnEcuador } from '@/lib/fecha';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Registro · Registro de Garantías' };

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-tinta-tenue text-xs font-medium">{etiqueta}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

async function Ficha({ params }: { params: PageProps<'/registros/[id]'>['params'] }) {
  const usuario = await usuarioActualORedirigir();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const r = await obtenerRegistro(id);
  if (!r) notFound();

  const abierto = r.estadoDocumento === 'GUARDADO';
  const editable = puedeModificar({ id: usuario.id, rol: usuario.rol }, r);
  const porRetirar = r.trajes.filter((t) => !t.fechaRetiro);
  const conElCliente = r.trajes.filter((t) => t.fechaRetiro && !t.devueltoEn);
  const g = r.garantia;
  const garantiaGuardada = g && g.estado === 'GUARDADO' ? g : null;
  const piezas = r.trajes.reduce((s, t) => s + t.piezas, 0);

  return (
    <div className="space-y-8">
      <nav aria-label="Ruta" className="text-tinta-tenue flex items-center gap-1 text-sm">
        <Link href="/" className="hover:text-tinta">
          Panel
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        {r.grupo ? (
          <Link href={`/grupos/${r.grupo.id}`} className="hover:text-tinta">
            {r.grupo.nombre}
          </Link>
        ) : (
          <Link href="/buscar" className="hover:text-tinta">
            Buscar
          </Link>
        )}
        <ChevronRight aria-hidden className="size-3.5" />
        <span className="text-tinta-suave font-mono">{r.ticketAlquiler}</span>
      </nav>

      <header
        data-testid="cabecera"
        className="bg-superficie border-borde/70 shadow-flotante flex flex-col overflow-hidden rounded-2xl border sm:flex-row"
      >
        <div
          className={`flex flex-col justify-center px-8 py-6 ${
            abierto ? 'bg-guardado-suave text-guardado' : 'bg-retirado-suave text-retirado'
          }`}
        >
          <span className="font-mono text-5xl leading-none font-bold">{r.ticketAlquiler}</span>
          <span className="mt-2 text-xs font-semibold tracking-wider whitespace-nowrap uppercase">
            Caja {r.caja.desde}–{r.caja.hasta}
            {r.ticketsRetiro.length ? ` · Retiro ${r.ticketsRetiro.join(', ')}` : ''}
          </span>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-between gap-4 px-8 py-6">
          <div>
            <h1 className="text-3xl font-bold">{r.nombreCliente}</h1>
            <p className="text-tinta-suave mt-1">
              {g ? textoGarantia(g) : 'Sin garantía'}
              {g && g.titular !== r.nombreCliente ? ` · de ${g.titular}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <EstadoBadge estado={r.estadoDocumento} className="text-sm" />
            {editable ? (
              <Link
                href={`/registros/${r.id}/modificar`}
                className="border-borde-fuerte hover:bg-papel-hondo rounded-lg border px-4 py-2 text-sm font-semibold"
              >
                Modificar
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {r.grupo ? (
        <Link
          href={`/grupos/${r.grupo.id}`}
          data-testid="aviso-grupo"
          className="border-marca/30 bg-marca/5 hover:bg-marca/10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-6 py-4"
        >
          <span className="flex items-center gap-3">
            <Users aria-hidden className="text-marca size-5" />
            <span>
              <span className="font-semibold">Grupo {r.grupo.nombre}</span>
              <span className="text-tinta-suave text-sm">
                {' '}
                · Representante: {r.grupo.responsable}
              </span>
            </span>
          </span>
          <span className="text-tinta-suave text-sm">
            {r.grupo.avance.devueltos} de {r.grupo.avance.trajes} trajes devueltos · saldo del grupo{' '}
            <span className={r.grupo.avance.saldo > 0 ? 'text-saldo font-semibold' : ''}>
              {formatearMonto(r.grupo.avance.saldo)}
            </span>
          </span>
        </Link>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section className="bg-superficie border-borde/70 rounded-2xl border p-6">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-semibold">Trajes</h2>
              <span className="text-tinta-tenue text-sm">
                {r.trajes.length} {r.trajes.length === 1 ? 'traje' : 'trajes'} · {piezas}{' '}
                {piezas === 1 ? 'pieza' : 'piezas'}
              </span>
            </div>
            <ListaTrajes trajes={r.trajes} />
          </section>

          <section className="bg-superficie border-borde/70 rounded-2xl border p-6">
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
              <Dato etiqueta="Celular">
                <a
                  href={`tel:${r.celular}`}
                  className="text-marca inline-flex items-center gap-1.5 font-mono hover:underline"
                >
                  <Phone aria-hidden className="size-3.5" />
                  {r.celular}
                </a>
              </Dato>
              <Dato etiqueta="Fecha de alquiler">
                {r.fechaAlquiler ? (
                  formatearFecha(r.fechaAlquiler)
                ) : (
                  <span className="text-guardado">Pendiente · se fija al retirar</span>
                )}
              </Dato>
              <Dato etiqueta="Devolución acordada">
                {r.fechaDevolucionAcordada ? formatearFecha(r.fechaDevolucionAcordada) : '—'}
              </Dato>
              <Dato etiqueta="Apartado">
                {r.esApartado && r.fechaApartado ? formatearFecha(r.fechaApartado) : 'No'}
              </Dato>
              <Dato etiqueta="Valor del ticket">
                {r.grupo && r.grupo.avance.acordado ? (
                  <span className="text-tinta-suave text-sm">Precio acordado del grupo</span>
                ) : (
                  <Monto valor={r.valorTotal} />
                )}
              </Dato>
              <Dato etiqueta={r.esApartado ? 'Abono al apartar' : 'Pagado al alquilar'}>
                <Monto valor={r.pagos.alRegistrar} />
              </Dato>
              {r.pagos.alRetirar > 0 ? (
                <Dato etiqueta="Pagado al retirar">
                  <Monto valor={r.pagos.alRetirar} />
                </Dato>
              ) : null}
              {r.pagos.despues > 0 ? (
                <Dato etiqueta="Pagado después">
                  <Monto valor={r.pagos.despues} />
                </Dato>
              ) : null}
              <Dato etiqueta={r.grupo ? 'Saldo del grupo' : 'Saldo'}>
                <Monto valor={r.saldo} className={r.saldo > 0 ? 'text-saldo' : 'text-retirado'} />
              </Dato>
              {g ? (
                <Dato etiqueta="Garantía guardada con">
                  <span className="font-mono">{g.guardadaCon}</span>
                  {g.otrosTickets.length ? (
                    <span className="text-tinta-tenue text-sm">
                      {' '}
                      · cubre también{' '}
                      {g.otrosTickets.map((o, i) => (
                        <span key={o.id}>
                          {i ? ', ' : ''}
                          <Link
                            href={`/registros/${o.id}`}
                            className="text-marca font-mono hover:underline"
                          >
                            {o.ticketAlquiler}
                          </Link>
                        </span>
                      ))}
                    </span>
                  ) : null}
                </Dato>
              ) : null}
              <Dato etiqueta="Registrado por">{r.creadoPor}</Dato>
            </dl>
            {r.observacion ? (
              <p className="bg-guardado-suave/60 mt-6 rounded-lg px-4 py-3 text-sm">
                <span className="font-semibold">Observación:</span> {r.observacion}
              </p>
            ) : null}
          </section>
          <Historial eventos={r.bitacora} />
        </div>

        <aside className="space-y-4">
          {abierto && porRetirar.length > 0 && puede(usuario.rol, 'pasarARetiro') ? (
            <PanelRetiro
              key={porRetirar.map((t) => t.id).join(',')}
              destino={{ tipo: 'registro', id: r.id }}
              trajes={porRetirar}
              garantiaActual={
                r.grupo
                  ? null
                  : {
                      tipo: g?.tipo ?? 'NINGUNO',
                      numero: g?.numeroDocumento ?? '',
                      dinero: g && g.monto !== null ? g.monto.toFixed(2) : '',
                    }
              }
              saldo={r.saldo}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              hoy={hoyEnEcuador()}
            />
          ) : null}
          {abierto ? (
            <PanelDevolucion
              key={conElCliente.map((t) => t.id).join(',')}
              destino={{ tipo: 'registro', id: r.id }}
              trajes={conElCliente}
              trajesFuera={
                garantiaGuardada && !r.grupo
                  ? garantiaGuardada.trajesFuera
                  : r.trajes.filter((t) => !t.devueltoEn).length
              }
              saldoBloqueante={
                garantiaGuardada && !r.grupo ? garantiaGuardada.saldoCubierto : r.saldo
              }
              saldo={r.saldo}
              garantias={garantiaGuardada ? [garantiaGuardada] : []}
              otrosTickets={garantiaGuardada?.otrosTickets.map((o) => o.ticketAlquiler)}
              entregaEnElGrupo={Boolean(r.grupo)}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              puedeEntregar={puede(usuario.rol, 'marcarRetirado')}
            />
          ) : (
            <section
              data-testid="documento-entregado"
              className="bg-retirado-suave text-retirado rounded-2xl p-6"
            >
              <p className="text-lg font-semibold">
                {g ? 'Garantía entregada' : 'Registro cerrado'}
              </p>
              <p className="mt-1 text-sm">
                {g?.fechaEntrega
                  ? `Entregada el ${formatearFechaHora(g.fechaEntrega)}${
                      g.entregadaPor ? ` por ${g.entregadaPor}` : ''
                    }`
                  : r.fechaRetiroDocumento
                    ? `Cerrado el ${formatearFechaHora(r.fechaRetiroDocumento)}`
                    : 'Registro cerrado'}
              </p>
              {g ? <p className="mt-1 text-sm">Se devolvió: {textoGarantia(g)}</p> : null}
              <p className="mt-1 text-sm opacity-80">El detalle está en el historial.</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function PaginaRegistro({ params }: PageProps<'/registros/[id]'>) {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-96 animate-pulse rounded-2xl" />}>
      <Ficha params={params} />
    </Suspense>
  );
}
