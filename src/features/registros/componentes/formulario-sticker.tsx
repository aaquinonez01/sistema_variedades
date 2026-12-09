'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useState, useTransition, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Atajo } from '@/components/ui/atajo';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { CampoFecha } from '@/components/ui/campo-fecha';
import { Interruptor } from '@/components/ui/interruptor';
import { formatearMonto } from '@/components/ui/monto';
import { Selector } from '@/components/ui/selector';
import { calcularSaldo, parseMonto } from '@/lib/dominio/montos';
import { esTicketAlquiler, grupoDeTicket, normalizarTicket } from '@/lib/dominio/ticket';
import Link from 'next/link';
import { accionCrearRegistro, accionModificar } from '../acciones';
import {
  esquemaNuevoRegistro,
  nombreDeGarantia,
  TIPOS_GARANTIA,
  type NuevoRegistro,
  type NuevoRegistroEntrada,
} from '../esquemas';

const detalleGarantia: Record<(typeof TIPOS_GARANTIA)[number], string> = {
  CEDULA: 'La más común',
  LICENCIA: 'Licencia de conducir',
  CERT_VOTACION: 'Certificado de votación',
  PASAPORTE: 'Pasaporte vigente',
  NINGUNO: 'Se anota en observación',
};
const opcionesGarantia = TIPOS_GARANTIA.map((t) => ({
  valor: t,
  texto: nombreDeGarantia[t],
  detalle: detalleGarantia[t],
}));

function valoresIniciales(ticket: string, hoy: string): NuevoRegistroEntrada {
  return {
    ticketAlquiler: ticket,
    tipoGarantia: 'CEDULA',
    numeroDocumento: '',
    nombreCliente: '',
    celular: '',
    descripcionAlquiler: '',
    numeroPrendas: '',
    valorTotal: '',
    valorRecibido: '',
    fechaAlquiler: hoy,
    fechaDevolucionAcordada: '',
    esApartado: false,
    fechaApartado: '',
    observacion: '',
  };
}

function montoSeguro(valor: unknown): number | null {
  try {
    return parseMonto(String(valor ?? ''));
  } catch {
    return null;
  }
}

type Props =
  | { modo?: 'crear'; ticketSugerido: string; hoy: string; lateral?: ReactNode }
  | {
      modo: 'modificar';
      registroId: number;
      valores: NuevoRegistroEntrada;
      version: string;
      hoy: string;
    };

/** Formulario del sticker: carga rápida de uno nuevo o corrección de uno existente. */
export function FormularioSticker(props: Props) {
  const { hoy } = props;
  const modificando = props.modo === 'modificar';
  const router = useRouter();
  const [guardando, iniciar] = useTransition();
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const formulario = useForm<NuevoRegistroEntrada, unknown, NuevoRegistro>({
    resolver: zodResolver(esquemaNuevoRegistro),
    defaultValues: modificando ? props.valores : valoresIniciales(props.ticketSugerido, hoy),
  });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    watch,
    getValues,
    formState,
  } = formulario;
  const e = formState.errors;
  // Leído al renderizar para que React Hook Form lleve la cuenta de los campos tocados.
  const camposTocados = formState.dirtyFields;

  const total = montoSeguro(watch('valorTotal'));
  const recibido = montoSeguro(watch('valorRecibido')) ?? 0;
  const saldo = total === null ? null : calcularSaldo(total, recibido);
  const esApartado = watch('esApartado');

  function limpiar(siguiente = getValues('ticketAlquiler')) {
    reset(valoresIniciales(siguiente, hoy));
    setAviso(null);
    setFocus('ticketAlquiler');
  }

  const guardar = handleSubmit(() => {
    setAviso(null);
    iniciar(async () => {
      if (props.modo === 'modificar') {
        // Solo lo que el usuario tocó: así no se pisan cobros u otros cambios de otra persona.
        const todos = getValues();
        const cambios = Object.fromEntries(
          Object.keys(camposTocados).map((c) => [c, todos[c as keyof NuevoRegistroEntrada]]),
        );
        const r = await accionModificar(props.registroId, cambios, props.version);
        if (!r.ok) {
          setAviso({ tipo: 'error', texto: r.error });
          return;
        }
        router.push(`/registros/${props.registroId}`);
        router.refresh();
        return;
      }
      const r = await accionCrearRegistro(getValues());
      if (!r.ok) {
        for (const [campo, mensaje] of Object.entries(r.campos ?? {})) {
          setError(campo as keyof NuevoRegistroEntrada, { message: mensaje });
        }
        setAviso({ tipo: 'error', texto: r.error });
        return;
      }
      reset(valoresIniciales(r.siguiente, hoy));
      setAviso({ tipo: 'ok', texto: `${r.ticket} guardado` });
      setFocus('ticketAlquiler');
      router.refresh();
    });
  });

  const nombre = watch('nombreCliente');
  const ticket = watch('ticketAlquiler');
  const tipoGarantia = watch('tipoGarantia');
  const documento = watch('numeroDocumento');
  const descripcion = watch('descripcionAlquiler');
  const prendas = watch('numeroPrendas');

  return (
    <form
      onSubmit={guardar}
      noValidate
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="bg-superficie border-borde/70 shadow-suave overflow-hidden rounded-2xl border">
        <Seccion
          numero={1}
          titulo="Ticket y garantía"
          descripcion="El número del ticket y el documento que dejó."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo
              etiqueta="Ticket"
              autoFocus={!modificando}
              className="font-mono text-lg font-semibold tracking-wide uppercase"
              error={e.ticketAlquiler?.message}
              {...register('ticketAlquiler')}
            />
            <Controller
              control={control}
              name="tipoGarantia"
              render={({ field }) => (
                <Selector
                  etiqueta="Tipo de garantía"
                  opciones={opcionesGarantia}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  error={e.tipoGarantia?.message}
                />
              )}
            />
            <Campo
              etiqueta="N.º de documento"
              inputMode="numeric"
              className="font-mono"
              error={e.numeroDocumento?.message}
              {...register('numeroDocumento')}
            />
          </div>
        </Seccion>

        <Seccion
          numero={2}
          titulo="Cliente"
          descripcion="A quién llamar si no devuelve el disfraz."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Campo
              etiqueta="Nombre del cliente"
              autoComplete="off"
              error={e.nombreCliente?.message}
              {...register('nombreCliente')}
            />
            <Campo
              etiqueta="Celular"
              inputMode="tel"
              className="font-mono"
              error={e.celular?.message}
              {...register('celular')}
            />
          </div>
        </Seccion>

        <Seccion
          numero={3}
          titulo="Alquiler"
          descripcion="Qué se lleva y cuántas prendas revisar al volver."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Campo
              etiqueta="Descripción del alquiler"
              placeholder="Disfraz de reno"
              error={e.descripcionAlquiler?.message}
              {...register('descripcionAlquiler')}
            />
            <Campo
              etiqueta="N.º de prendas"
              inputMode="numeric"
              className="font-mono"
              error={e.numeroPrendas?.message}
              {...register('numeroPrendas')}
            />
          </div>
        </Seccion>

        <Seccion numero={4} titulo="Pago" descripcion="El saldo se calcula solo.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo
              etiqueta="Valor total"
              inputMode="decimal"
              prefijo="$"
              placeholder="0.00"
              className="font-mono"
              error={e.valorTotal?.message}
              {...register('valorTotal')}
            />
            <Campo
              etiqueta="Valor recibido"
              inputMode="decimal"
              prefijo="$"
              placeholder="0.00"
              className="font-mono"
              error={e.valorRecibido?.message}
              {...register('valorRecibido')}
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Saldo pendiente</span>
              <span
                data-testid="saldo-en-vivo"
                className={clsx(
                  'flex h-11 items-center rounded-lg px-3 font-mono text-lg font-bold',
                  saldo && saldo > 0 ? 'bg-saldo-suave text-saldo' : 'bg-papel text-tinta',
                )}
              >
                {saldo === null ? '—' : formatearMonto(Math.max(saldo, 0))}
              </span>
            </div>
          </div>
        </Seccion>

        <Seccion
          numero={5}
          titulo="Fechas y notas"
          descripcion="Opcional, salvo la fecha de alquiler."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Controller
              control={control}
              name="fechaAlquiler"
              render={({ field }) => (
                <CampoFecha
                  etiqueta="Fecha de alquiler"
                  value={String(field.value ?? '')}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={e.fechaAlquiler?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="fechaDevolucionAcordada"
              render={({ field }) => (
                <CampoFecha
                  etiqueta="Devolución acordada"
                  value={String(field.value ?? '')}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={e.fechaDevolucionAcordada?.message}
                />
              )}
            />
            {esApartado ? (
              <Controller
                control={control}
                name="fechaApartado"
                render={({ field }) => (
                  <CampoFecha
                    etiqueta="Fecha del apartado"
                    value={String(field.value ?? '')}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={e.fechaApartado?.message}
                  />
                )}
              />
            ) : (
              <div className="hidden sm:block" />
            )}
            <div className="border-borde/70 bg-papel/60 rounded-xl border px-4 py-3 sm:col-span-3">
              <Controller
                control={control}
                name="esApartado"
                render={({ field }) => (
                  <Interruptor
                    etiqueta="Es un apartado"
                    ayuda="El cliente dejó un abono y se lleva el disfraz otro día."
                    checked={Boolean(field.value)}
                    onCheckedChange={(v) => {
                      field.onChange(v);
                      if (!v) formulario.setValue('fechaApartado', '', { shouldDirty: true });
                    }}
                  />
                )}
              />
            </div>
            <div className="sm:col-span-3">
              <Campo
                etiqueta="Observación"
                placeholder="Ej.: no llevó el gorrito"
                error={e.observacion?.message}
                {...register('observacion')}
              />
            </div>
          </div>
        </Seccion>

        <div className="bg-papel/70 border-borde/70 sticky bottom-0 flex flex-wrap items-center gap-3 border-t px-6 py-4 backdrop-blur">
          <Boton type="submit" tamano="lg" disabled={guardando}>
            {guardando ? 'Guardando…' : modificando ? 'Guardar cambios' : 'Guardar'}{' '}
            <Atajo tecla="Enter" />
          </Boton>
          {props.modo === 'modificar' ? (
            <Link
              href={`/registros/${props.registroId}`}
              className="text-tinta-suave hover:text-tinta px-3 text-sm font-semibold"
            >
              Cancelar
            </Link>
          ) : (
            <Boton variante="secundario" tamano="lg" onClick={() => limpiar()}>
              Limpiar
            </Boton>
          )}
          <div className="ml-auto min-h-6" aria-live="polite">
            {aviso?.tipo === 'ok' ? (
              <p
                role="status"
                className="bg-retirado-suave text-retirado flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold"
              >
                <CheckCircle2 aria-hidden className="size-4" />
                {aviso.texto}
              </p>
            ) : null}
            {aviso?.tipo === 'error' ? (
              <p
                role="alert"
                className="bg-saldo-suave text-saldo flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium"
              >
                <AlertCircle aria-hidden className="size-4 shrink-0" />
                {aviso.texto}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-8">
        <VistaPrevia
          ticket={String(ticket ?? '')}
          nombre={String(nombre ?? '')}
          garantia={nombreDeGarantia[tipoGarantia as keyof typeof nombreDeGarantia] ?? ''}
          documento={String(documento ?? '')}
          descripcion={String(descripcion ?? '')}
          prendas={String(prendas ?? '')}
          total={total}
          saldo={saldo}
        />
        {props.modo === 'modificar' ? null : props.lateral}
      </aside>
    </form>
  );
}

function Seccion({
  numero,
  titulo,
  descripcion,
  children,
}: {
  numero: number;
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="border-borde/70 space-y-4 border-b px-6 py-5">
      <legend className="sr-only">{titulo}</legend>
      <div aria-hidden className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="bg-marca-suave text-marca grid size-6 shrink-0 translate-y-0.5 place-items-center self-center rounded-full font-mono text-[11px] font-bold">
          {numero}
        </span>
        <span className="font-semibold">{titulo}</span>
        <span className="text-tinta-tenue text-sm">{descripcion}</span>
      </div>
      {children}
    </fieldset>
  );
}

/** El sticker tal como va quedando: sirve para comparar con el papel antes de guardar. */
function VistaPrevia(p: {
  ticket: string;
  nombre: string;
  garantia: string;
  documento: string;
  descripcion: string;
  prendas: string;
  total: number | null;
  saldo: number | null;
}) {
  const ticketValido = esTicketAlquiler(normalizarTicket(p.ticket));
  const grupo = ticketValido ? grupoDeTicket(normalizarTicket(p.ticket)) : null;
  const vacio = <span className="text-tinta-tenue">—</span>;
  return (
    <section aria-label="Vista previa del sticker" className="space-y-2">
      <p className="text-tinta-tenue text-xs font-semibold tracking-[0.14em] uppercase">
        Vista previa
      </p>
      <div className="bg-superficie shadow-elevado relative overflow-hidden rounded-2xl ring-1 ring-black/5">
        <div className="bg-guardado-suave text-guardado flex items-end justify-between px-5 pt-5 pb-4">
          <span className="font-mono text-4xl leading-none font-bold">
            {ticketValido ? normalizarTicket(p.ticket) : p.ticket.toUpperCase() || 'A—'}
          </span>
          <span className="text-[11px] font-semibold tracking-wider uppercase">
            {grupo ? `Grupo ${grupo.desde}–${grupo.hasta}` : 'Sin grupo'}
          </span>
        </div>
        <div aria-hidden className="relative h-0 border-t-2 border-dashed border-[#e4dccd]">
          <span className="bg-papel absolute -top-2.5 -left-2.5 size-5 rounded-full" />
          <span className="bg-papel absolute -top-2.5 -right-2.5 size-5 rounded-full" />
        </div>
        <dl className="space-y-3 px-5 py-5 text-sm">
          <div>
            <dt className="text-tinta-tenue text-xs">Cliente</dt>
            <dd className="truncate text-base font-semibold">{p.nombre || vacio}</dd>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-tinta-tenue text-xs">Garantía</dt>
              <dd className="truncate font-medium">{p.garantia || vacio}</dd>
            </div>
            <div>
              <dt className="text-tinta-tenue text-xs">Documento</dt>
              <dd className="truncate font-mono">{p.documento || vacio}</dd>
            </div>
          </div>
          <div>
            <dt className="text-tinta-tenue text-xs">Alquiler</dt>
            <dd className="truncate">
              {p.descripcion || vacio}
              {p.prendas ? <span className="text-tinta-suave"> · {p.prendas} prendas</span> : null}
            </dd>
          </div>
          <div className="border-borde/70 flex items-end justify-between border-t pt-3">
            <div>
              <dt className="text-tinta-tenue text-xs">Total</dt>
              <dd className="font-mono">{p.total === null ? vacio : formatearMonto(p.total)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-tinta-tenue text-xs">Saldo</dt>
              <dd
                className={clsx(
                  'font-mono text-xl font-bold',
                  p.saldo && p.saldo > 0 ? 'text-saldo' : 'text-tinta',
                )}
              >
                {p.saldo === null ? '—' : formatearMonto(Math.max(p.saldo, 0))}
              </dd>
            </div>
          </div>
        </dl>
      </div>
    </section>
  );
}
