import { ChevronRight, Phone } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { EstadoBadge } from '@/components/ui/estado-badge';
import { formatearMonto, Monto } from '@/components/ui/monto';
import { Historial } from '@/features/registros/componentes/historial';
import { PanelDevolucion } from '@/features/registros/componentes/panel-devolucion';
import { PanelRetiro } from '@/features/registros/componentes/panel-retiro';
import { nombreDeGarantia } from '@/features/registros/esquemas';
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

  const guardado = r.estadoDocumento === 'GUARDADO';
  const editable = puedeModificar({ id: usuario.id, rol: usuario.rol }, r);
  const pendienteDeRetiro = guardado && r.esApartado && !r.ticketRetiro;

  return (
    <div className="space-y-8">
      <nav aria-label="Ruta" className="text-tinta-tenue flex items-center gap-1 text-sm">
        <Link href="/" className="hover:text-tinta">
          Panel
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        <Link href="/buscar" className="hover:text-tinta">
          Buscar
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        <span className="text-tinta-suave font-mono">{r.ticketAlquiler}</span>
      </nav>

      <header
        data-testid="cabecera"
        className="bg-superficie border-borde/70 shadow-flotante flex flex-col overflow-hidden rounded-2xl border sm:flex-row"
      >
        <div
          className={`flex flex-col justify-center px-8 py-6 ${
            guardado ? 'bg-guardado-suave text-guardado' : 'bg-retirado-suave text-retirado'
          }`}
        >
          <span className="font-mono text-5xl leading-none font-bold">{r.ticketAlquiler}</span>
          <span className="mt-2 text-xs font-semibold tracking-wider whitespace-nowrap uppercase">
            Grupo {r.grupo.desde}–{r.grupo.hasta}
            {r.ticketRetiro ? ` · Retiro ${r.ticketRetiro}` : ''}
          </span>
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-between gap-4 px-8 py-6">
          <div>
            <h1 className="text-3xl font-bold">{r.nombreCliente}</h1>
            <p className="text-tinta-suave mt-1">
              {nombreDeGarantia[r.tipoGarantia]}
              {r.tipoGarantia === 'DINERO' && r.montoGarantia !== null
                ? ` · ${formatearMonto(r.montoGarantia)}`
                : r.numeroDocumento
                  ? ` · ${r.numeroDocumento}`
                  : ''}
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

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="bg-superficie border-borde/70 rounded-2xl border p-6">
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-3">
              <Dato etiqueta="Disfraz">{r.descripcionAlquiler}</Dato>
              <Dato etiqueta="Prendas">{r.numeroPrendas}</Dato>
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
              {r.esApartado ? (
                <Dato etiqueta="Retiro del disfraz">
                  {r.ticketRetiro ? (
                    <>
                      <span className="font-mono">{r.ticketRetiro}</span>
                      {r.fechaRetiroDisfraz ? ` · ${formatearFechaHora(r.fechaRetiroDisfraz)}` : ''}
                    </>
                  ) : (
                    <span className="text-guardado">Pendiente</span>
                  )}
                </Dato>
              ) : null}
              <Dato etiqueta="Valor total">
                <Monto valor={r.valorTotal} />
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
              <Dato etiqueta="Saldo">
                <Monto valor={r.saldo} className={r.saldo > 0 ? 'text-saldo' : 'text-retirado'} />
              </Dato>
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
          {pendienteDeRetiro && puede(usuario.rol, 'pasarARetiro') ? (
            <PanelRetiro
              registroId={r.id}
              tipoGarantia={r.tipoGarantia}
              numeroDocumento={r.numeroDocumento ?? ''}
              montoGarantia={r.montoGarantia === null ? '' : r.montoGarantia.toFixed(2)}
              saldo={r.saldo}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              hoy={hoyEnEcuador()}
            />
          ) : null}
          {guardado ? (
            <PanelDevolucion
              registroId={r.id}
              tipoGarantia={r.tipoGarantia}
              numeroDocumento={r.numeroDocumento}
              montoGarantia={r.montoGarantia}
              numeroPrendas={r.numeroPrendas}
              saldo={r.saldo}
              puedeCobrar={puede(usuario.rol, 'cobrarSaldo')}
              puedeEntregar={puede(usuario.rol, 'marcarRetirado')}
            />
          ) : (
            <section
              data-testid="documento-entregado"
              className="bg-retirado-suave text-retirado rounded-2xl p-6"
            >
              <p className="text-lg font-semibold">Documento entregado</p>
              <p className="mt-1 text-sm">
                {r.fechaRetiroDocumento
                  ? `Entregado el ${formatearFechaHora(r.fechaRetiroDocumento)}`
                  : 'Registro cerrado'}
              </p>
              {r.tipoGarantia !== 'NINGUNO' ? (
                <p className="mt-1 text-sm">
                  Se devolvió: {nombreDeGarantia[r.tipoGarantia]}
                  {r.tipoGarantia === 'DINERO' && r.montoGarantia !== null
                    ? ` · ${formatearMonto(r.montoGarantia)}`
                    : r.numeroDocumento
                      ? ` · ${r.numeroDocumento}`
                      : ''}
                </p>
              ) : null}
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
