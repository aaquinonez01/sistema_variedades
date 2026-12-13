'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { AlertCircle, CheckCircle2, Info, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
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
import { accionCrearRegistro, accionGarantiaGuardada, accionModificar } from '../acciones';
import {
  esquemaNuevoRegistro,
  garantiaConDocumento,
  nombreDeGarantia,
  TIPOS_GARANTIA,
  type NuevoRegistro,
  type NuevoRegistroEntrada,
  type TipoGarantia,
} from '../esquemas';
import type { GrupoAbierto } from '../obtener-grupo';

const detalleGarantia: Record<(typeof TIPOS_GARANTIA)[number], string> = {
  CEDULA: 'La más común',
  LICENCIA: 'Licencia de conducir',
  CERT_VOTACION: 'Certificado de votación',
  PASAPORTE: 'Pasaporte vigente',
  DINERO: 'Se le devuelve al final',
  NINGUNO: 'Se anota en observación',
};
const opcionesGarantia = TIPOS_GARANTIA.map((t) => ({
  valor: t,
  texto: nombreDeGarantia[t],
  detalle: detalleGarantia[t],
}));
const opcionesModoGrupo = [
  { valor: 'NINGUNO', texto: 'Cliente individual', detalle: 'Una sola persona' },
  { valor: 'EXISTENTE', texto: 'Grupo existente', detalle: 'Escuela, curso, comparsa…' },
  { valor: 'NUEVO', texto: 'Grupo nuevo', detalle: 'Primera vez que viene' },
];

const TRAJE_VACIO = { descripcion: '', piezas: '1' };

function valoresIniciales(ticket: string, hoy: string, grupoId?: number): NuevoRegistroEntrada {
  return {
    ticketAlquiler: ticket,
    tipoGarantia: 'CEDULA',
    numeroDocumento: '',
    montoGarantia: '',
    nombreCliente: '',
    celular: '',
    trajes: [TRAJE_VACIO],
    valorTotal: '',
    valorRecibido: '',
    fechaAlquiler: hoy,
    fechaDevolucionAcordada: '',
    esApartado: false,
    fechaApartado: '',
    ticketRetiro: '',
    observacion: '',
    grupo: grupoId
      ? { modo: 'EXISTENTE', grupoId }
      : { modo: 'NINGUNO', nombre: '', responsable: '', celular: '', totalAcordado: '' },
  };
}

/** Columnas (de 12) que quedan para la observación en la última fila; poco espacio = fila propia. */
const ANCHO_OBSERVACION: Record<number, string> = {
  4: 'xl:col-span-4',
  5: 'xl:col-span-5',
  6: 'xl:col-span-6',
  7: 'xl:col-span-7',
  8: 'xl:col-span-8',
  9: 'xl:col-span-9',
  10: 'xl:col-span-10',
  11: 'xl:col-span-11',
  12: 'xl:col-span-12',
};

function montoSeguro(valor: unknown): number | null {
  try {
    return parseMonto(String(valor ?? ''));
  } catch {
    return null;
  }
}

type Props =
  | {
      modo?: 'crear';
      ticketSugerido: string;
      hoy: string;
      lateral?: ReactNode;
      grupos: GrupoAbierto[];
      /** Al venir desde la ficha de un grupo, ya queda elegido. */
      grupoInicial?: number;
    }
  | {
      modo: 'modificar';
      registroId: number;
      valores: NuevoRegistroEntrada;
      version: string;
      /** Algún traje ya se retiró: tiene fecha de alquiler y devolución. */
      retirado: boolean;
      hoy: string;
      /** Grupo del ticket (no se cambia desde aquí). */
      grupo: { nombre: string; acordado: boolean } | null;
    };

type AvisoGarantia = { titular: string; guardadaCon: string; tickets: string[] } | null;

/** Formulario del sticker: carga rápida de uno nuevo o corrección de uno existente. */
export function FormularioSticker(props: Props) {
  const { hoy } = props;
  const modificando = props.modo === 'modificar';
  const grupos = props.modo === 'modificar' ? [] : props.grupos;
  const router = useRouter();
  const [guardando, iniciar] = useTransition();
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [avisoGarantia, setAvisoGarantia] = useState<AvisoGarantia>(null);
  const formulario = useForm<NuevoRegistroEntrada, unknown, NuevoRegistro>({
    resolver: zodResolver(esquemaNuevoRegistro),
    defaultValues: modificando
      ? props.valores
      : valoresIniciales(props.ticketSugerido, hoy, props.grupoInicial),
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
    setValue,
    formState,
  } = formulario;
  const trajes = useFieldArray({ control, name: 'trajes' });
  const e = formState.errors;
  // Leído al renderizar para que React Hook Form lleve la cuenta de los campos tocados.
  const camposTocados = formState.dirtyFields;

  const modoGrupo = watch('grupo.modo') ?? 'NINGUNO';
  const grupoId = Number(watch('grupo.grupoId')) || null;
  const grupoElegido =
    modoGrupo === 'EXISTENTE' ? (grupos.find((g) => g.id === grupoId) ?? null) : null;
  const acordadoNuevo = modoGrupo === 'NUEVO' ? montoSeguro(watch('grupo.totalAcordado')) : null;
  // Con precio acordado del grupo, el ticket no lleva valor propio: se cobra a la cuenta del grupo.
  const precioDelGrupo = modificando
    ? Boolean(props.grupo?.acordado)
    : Boolean(grupoElegido?.acordado) || acordadoNuevo !== null;
  const enGrupo = modificando ? Boolean(props.grupo) : modoGrupo !== 'NINGUNO';

  useEffect(() => {
    if (precioDelGrupo) setValue('valorTotal', '0');
  }, [precioDelGrupo, setValue]);

  const total = precioDelGrupo ? 0 : montoSeguro(watch('valorTotal'));
  const recibido = montoSeguro(watch('valorRecibido')) ?? 0;
  // En un grupo el saldo es de todo el grupo: lo que ya debía + este ticket − lo que paga ahora.
  const saldoAnterior =
    grupoElegido?.saldo ?? (modoGrupo === 'NUEVO' && acordadoNuevo !== null ? acordadoNuevo : 0);
  const saldo =
    total === null
      ? null
      : enGrupo && !modificando
        ? calcularSaldo(saldoAnterior + total, recibido)
        : calcularSaldo(total, recibido);
  const esApartado = Boolean(watch('esApartado'));
  const ticketRetiroEscrito = Boolean(String(watch('ticketRetiro') ?? '').trim());
  // Un apartado no tiene fecha de alquiler ni devolución hasta que el cliente lo retira.
  const mostrarFechasAlquiler = !esApartado || (modificando ? props.retirado : ticketRetiroEscrito);
  const columnasUsadas =
    6 + // valor total, recibido y saldo
    3 + // interruptor de apartado
    (esApartado ? 3 : 0) +
    (esApartado && !modificando ? 3 : 0) +
    (mostrarFechasAlquiler ? 6 : 0);
  const libres = 12 - (columnasUsadas % 12);
  const anchoObservacion = libres >= 4 ? libres : 12;

  function limpiar(siguiente = getValues('ticketAlquiler')) {
    reset(valoresIniciales(siguiente, hoy));
    setAviso(null);
    setAvisoGarantia(null);
    setFocus('ticketAlquiler');
  }

  async function revisarGarantia() {
    const tipo = getValues('tipoGarantia') as TipoGarantia;
    const numero = String(getValues('numeroDocumento') ?? '').trim();
    if (modificando || !garantiaConDocumento(tipo) || !numero) {
      setAvisoGarantia(null);
      return;
    }
    setAvisoGarantia(
      await accionGarantiaGuardada(tipo, numero, modoGrupo === 'EXISTENTE' ? grupoId : null),
    );
  }

  const guardar = handleSubmit(() => {
    setAviso(null);
    iniciar(async () => {
      if (props.modo === 'modificar') {
        // Solo lo que el usuario tocó: así no se pisan cobros u otros cambios de otra persona.
        const todos = getValues();
        const cambios = Object.fromEntries(
          Object.keys(camposTocados)
            .filter((c) => c !== 'grupo')
            .map((c) => [c, todos[c as keyof NuevoRegistroEntrada]]),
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
      // Si se cargó para un grupo, el siguiente sticker sigue en ese grupo (caso típico: 10 alumnos).
      reset(valoresIniciales(r.siguiente, hoy, r.grupoId ?? undefined));
      setAvisoGarantia(null);
      setAviso({ tipo: 'ok', texto: `${r.ticket} guardado` });
      setFocus('ticketAlquiler');
      router.refresh();
    });
  });

  const nombre = watch('nombreCliente');
  const ticket = watch('ticketAlquiler');
  const tipoGarantia = watch('tipoGarantia');
  const documento = watch('numeroDocumento');
  const montoGarantia = montoSeguro(watch('montoGarantia'));
  const listaTrajes = watch('trajes') ?? [];
  const errorTrajes = e.trajes?.message ?? e.trajes?.root?.message;
  const errorGrupo = e.grupo;

  return (
    <form
      onSubmit={guardar}
      noValidate
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="bg-superficie border-borde/70 shadow-suave overflow-hidden rounded-2xl border">
        <div className="alto:gap-y-5 alto:px-6 alto:pt-6 alto:pb-7 grid grid-cols-6 gap-x-4 gap-y-3 px-5 pt-4 pb-5 xl:grid-cols-12">
          {modificando ? (
            props.grupo ? (
              <p className="bg-marca/5 text-tinta-suave col-span-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
                <Users aria-hidden className="text-marca size-4" />
                Ticket del grupo <strong>{props.grupo.nombre}</strong>
              </p>
            ) : null
          ) : (
            <div
              data-testid="tipo-de-alquiler"
              className={clsx(
                'col-span-full grid grid-cols-6 gap-x-4 gap-y-3 rounded-xl xl:grid-cols-12',
                modoGrupo !== 'NINGUNO' && 'bg-marca/5 border-marca/20 -mx-2 border px-2 pt-2 pb-3',
              )}
            >
              <Controller
                control={control}
                name="grupo.modo"
                render={({ field }) => (
                  <div
                    role="radiogroup"
                    aria-label="¿Quién alquila?"
                    className="col-span-full flex flex-wrap items-center gap-3"
                  >
                    <span className="text-tinta-suave text-[13px] font-medium">
                      ¿Quién alquila?
                    </span>
                    <div className="bg-papel-hondo flex gap-1 rounded-lg p-1">
                      {opcionesModoGrupo.map((o) => {
                        const activo = (field.value ?? 'NINGUNO') === o.valor;
                        return (
                          <button
                            key={o.valor}
                            type="button"
                            role="radio"
                            aria-checked={activo}
                            tabIndex={activo ? 0 : -1}
                            onClick={() => field.onChange(o.valor)}
                            className={clsx(
                              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition',
                              activo
                                ? 'bg-superficie text-tinta shadow-sm'
                                : 'text-tinta-suave hover:text-tinta',
                            )}
                          >
                            {o.valor !== 'NINGUNO' ? (
                              <Users aria-hidden className="size-3.5" />
                            ) : null}
                            {o.texto}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              />
              {modoGrupo === 'EXISTENTE' ? (
                <div className="col-span-6 xl:col-span-6">
                  <Controller
                    control={control}
                    name="grupo.grupoId"
                    render={({ field }) => (
                      <Selector
                        etiqueta="Grupo"
                        placeholder={grupos.length ? 'Elegir grupo…' : 'No hay grupos abiertos'}
                        opciones={grupos.map((g) => ({
                          valor: String(g.id),
                          texto: g.nombre,
                          detalle: `${g.responsable} · ${g.tickets} tickets · saldo ${formatearMonto(g.saldo)}`,
                        }))}
                        value={field.value ? String(field.value) : undefined}
                        onValueChange={(v) => field.onChange(Number(v))}
                        onBlur={field.onBlur}
                        error={errorGrupo?.grupoId?.message}
                      />
                    )}
                  />
                </div>
              ) : null}
              {modoGrupo === 'EXISTENTE' && grupoElegido ? (
                <p className="text-tinta-suave col-span-6 self-end pb-2 text-sm">
                  Representante: <strong>{grupoElegido.responsable}</strong> ·{' '}
                  {grupoElegido.tickets} {grupoElegido.tickets === 1 ? 'ticket' : 'tickets'} · saldo
                  del grupo <strong>{formatearMonto(grupoElegido.saldo)}</strong>
                </p>
              ) : null}
              {modoGrupo === 'NUEVO' ? (
                <>
                  <div className="col-span-3 xl:col-span-3">
                    <Campo
                      etiqueta="Nombre del grupo"
                      placeholder="Escuela Rosario"
                      error={errorGrupo?.nombre?.message}
                      {...register('grupo.nombre')}
                    />
                  </div>
                  <div className="col-span-3 xl:col-span-3">
                    <Campo
                      etiqueta="Representante"
                      placeholder="Quien responde por el grupo"
                      error={errorGrupo?.responsable?.message}
                      {...register('grupo.responsable')}
                    />
                  </div>
                  <div className="col-span-3 xl:col-span-3">
                    <Campo
                      etiqueta="Celular del grupo"
                      inputMode="tel"
                      placeholder="El del ticket"
                      className="font-mono"
                      error={errorGrupo?.celular?.message}
                      {...register('grupo.celular')}
                    />
                  </div>
                  <div className="col-span-3 xl:col-span-3">
                    <Campo
                      etiqueta="Precio acordado"
                      inputMode="decimal"
                      prefijo="$"
                      placeholder="Opcional"
                      className="font-mono"
                      error={errorGrupo?.totalAcordado?.message}
                      {...register('grupo.totalAcordado')}
                    />
                  </div>
                </>
              ) : null}
            </div>
          )}
          <Grupo texto="Ticket y cliente" />
          <div className="col-span-2 xl:col-span-2">
            <Campo
              etiqueta="Ticket"
              autoFocus={!modificando}
              className="font-mono text-base font-semibold tracking-wide uppercase"
              error={e.ticketAlquiler?.message}
              {...register('ticketAlquiler')}
            />
          </div>
          <div className="col-span-2 xl:col-span-3">
            <Controller
              control={control}
              name="tipoGarantia"
              render={({ field }) => (
                <Selector
                  etiqueta="Tipo de garantía"
                  opciones={opcionesGarantia}
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    setAvisoGarantia(null);
                  }}
                  onBlur={field.onBlur}
                  error={e.tipoGarantia?.message}
                />
              )}
            />
          </div>
          <div className="col-span-2 xl:col-span-3">
            {tipoGarantia === 'DINERO' ? (
              <Campo
                key="montoGarantia"
                etiqueta="Dinero que dejó"
                inputMode="decimal"
                prefijo="$"
                placeholder="0.00"
                className="font-mono"
                error={e.montoGarantia?.message}
                {...register('montoGarantia')}
              />
            ) : (
              <Campo
                key="numeroDocumento"
                etiqueta="N.º de documento"
                inputMode="numeric"
                className="font-mono"
                disabled={tipoGarantia === 'NINGUNO'}
                error={e.numeroDocumento?.message}
                {...register('numeroDocumento', { onBlur: revisarGarantia })}
              />
            )}
          </div>
          <div className="col-span-4 xl:col-span-4">
            <Campo
              etiqueta="Nombre del cliente"
              autoComplete="off"
              error={e.nombreCliente?.message}
              {...register('nombreCliente')}
            />
          </div>
          {avisoGarantia ? (
            <p
              data-testid="aviso-garantia"
              className="bg-marca/5 text-tinta-suave col-span-full flex items-start gap-2 rounded-lg px-3 py-2 text-sm"
            >
              <Info aria-hidden className="text-marca mt-0.5 size-4 shrink-0" />
              <span>
                Este documento ya está guardado con{' '}
                <strong className="font-mono">{avisoGarantia.guardadaCon}</strong> (
                {avisoGarantia.titular}). No se pide otro: el mismo documento cubrirá también este
                ticket y se devuelve cuando vuelva todo.
              </span>
            </p>
          ) : null}

          <Grupo texto="Contacto y trajes" />
          <div className="col-span-2 xl:col-span-3">
            <Campo
              etiqueta="Celular"
              inputMode="tel"
              className="font-mono"
              error={e.celular?.message}
              {...register('celular')}
            />
          </div>
          <div className="col-span-4 space-y-2 xl:col-span-9" data-testid="editor-trajes">
            {trajes.fields.map((campo, i) => {
              const ultimo = i === trajes.fields.length - 1;
              return (
                <div key={campo.id} className="grid grid-cols-12 items-start gap-x-3">
                  <div className="col-span-7 xl:col-span-8">
                    <Campo
                      etiqueta={i === 0 ? 'Traje' : `Traje ${i + 1}`}
                      placeholder="Disfraz de reno"
                      error={e.trajes?.[i]?.descripcion?.message}
                      {...register(`trajes.${i}.descripcion`)}
                    />
                  </div>
                  <div className="col-span-3 xl:col-span-2">
                    <Campo
                      etiqueta="Piezas"
                      inputMode="numeric"
                      className="font-mono"
                      error={e.trajes?.[i]?.piezas?.message}
                      {...register(`trajes.${i}.piezas`)}
                    />
                  </div>
                  <div className="alto:pt-7 col-span-2 flex gap-1 pt-6">
                    {trajes.fields.length > 1 ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`Quitar traje ${i + 1}`}
                        title="Quitar este traje"
                        onClick={() => trajes.remove(i)}
                        className="text-tinta-tenue hover:text-saldo hover:bg-saldo-suave grid size-10 place-items-center rounded-lg"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    ) : null}
                    {ultimo ? (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label="Agregar otro traje"
                        title="Agregar otro traje al mismo ticket"
                        onClick={() => trajes.append(TRAJE_VACIO)}
                        className="text-marca bg-marca/10 hover:bg-marca/20 grid size-10 place-items-center rounded-lg"
                      >
                        <Plus aria-hidden className="size-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {errorTrajes ? (
              <p role="alert" className="text-saldo text-sm">
                {errorTrajes}
              </p>
            ) : null}
          </div>

          <Grupo texto="Pago y fechas" />
          <div className="col-span-2 xl:col-span-2">
            {precioDelGrupo ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-tinta-suave text-[13px] font-medium">Valor total</span>
                <span className="bg-papel text-tinta-suave alto:h-11 flex h-10 items-center rounded-lg px-3 text-sm">
                  Precio del grupo
                </span>
              </div>
            ) : (
              <Campo
                etiqueta="Valor total"
                inputMode="decimal"
                prefijo="$"
                placeholder="0.00"
                className="font-mono"
                error={e.valorTotal?.message}
                {...register('valorTotal')}
              />
            )}
          </div>
          <div className="col-span-2 xl:col-span-2">
            <Campo
              etiqueta="Valor recibido"
              inputMode="decimal"
              prefijo="$"
              placeholder="0.00"
              className="font-mono"
              error={e.valorRecibido?.message}
              {...register('valorRecibido')}
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5 xl:col-span-2">
            <span className="text-tinta-suave text-[13px] font-medium">
              {enGrupo && !modificando ? 'Saldo del grupo' : 'Saldo'}
            </span>
            <span
              data-testid="saldo-en-vivo"
              className={clsx(
                'alto:h-11 flex h-10 items-center rounded-lg px-3 font-mono text-base font-bold',
                saldo && saldo > 0 ? 'bg-saldo-suave text-saldo' : 'bg-papel text-tinta',
              )}
            >
              {saldo === null ? '—' : formatearMonto(Math.max(saldo, 0))}
            </span>
          </div>

          <div className="col-span-3 flex items-end pb-2 xl:col-span-3">
            <Controller
              control={control}
              name="esApartado"
              render={({ field }) => (
                <Interruptor
                  etiqueta="Es un apartado"
                  checked={Boolean(field.value)}
                  onCheckedChange={(v) => {
                    field.onChange(v);
                    if (v) {
                      // El apartado se hace el día que se carga, salvo que se cargue otro día.
                      if (!getValues('fechaApartado')) {
                        formulario.setValue('fechaApartado', hoy, { shouldDirty: true });
                      }
                    } else {
                      formulario.setValue('fechaApartado', '', { shouldDirty: true });
                      formulario.setValue('ticketRetiro', '', { shouldDirty: true });
                      if (!getValues('fechaAlquiler')) {
                        formulario.setValue('fechaAlquiler', hoy, { shouldDirty: true });
                      }
                    }
                  }}
                />
              )}
            />
          </div>
          {esApartado ? (
            <div className="col-span-3 xl:col-span-3">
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
            </div>
          ) : null}
          {esApartado && !modificando ? (
            <div className="col-span-3 xl:col-span-3">
              <Campo
                etiqueta="Ticket R"
                placeholder="Si ya retiró"
                className="font-mono font-semibold uppercase"
                error={e.ticketRetiro?.message}
                {...register('ticketRetiro')}
              />
            </div>
          ) : null}
          {mostrarFechasAlquiler ? (
            <>
              <div className="col-span-3 xl:col-span-3">
                <Controller
                  control={control}
                  name="fechaAlquiler"
                  render={({ field }) => (
                    <CampoFecha
                      etiqueta={esApartado ? 'Fecha en que retiró' : 'Fecha de alquiler'}
                      value={String(field.value ?? '')}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={e.fechaAlquiler?.message}
                    />
                  )}
                />
              </div>
              <div className="col-span-3 xl:col-span-3">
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
              </div>
            </>
          ) : null}
          <div className={clsx('col-span-6', ANCHO_OBSERVACION[anchoObservacion])}>
            <Campo
              etiqueta="Observación"
              placeholder="Ej.: no llevó el gorrito"
              error={e.observacion?.message}
              {...register('observacion')}
            />
          </div>
        </div>

        <div className="bg-papel/70 border-borde/70 alto:px-6 alto:py-4 sticky bottom-0 flex flex-wrap items-center gap-3 border-t px-5 py-3 backdrop-blur">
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

      <aside className="space-y-4 lg:sticky lg:top-6">
        <VistaPrevia
          ticket={String(ticket ?? '')}
          nombre={String(nombre ?? '')}
          garantia={nombreDeGarantia[tipoGarantia as keyof typeof nombreDeGarantia] ?? ''}
          documento={
            tipoGarantia === 'DINERO'
              ? montoGarantia
                ? formatearMonto(montoGarantia)
                : ''
              : String(documento ?? '')
          }
          descripcion={listaTrajes
            .map((t) => t?.descripcion ?? '')
            .filter(Boolean)
            .join(' · ')}
          prendas={String(listaTrajes.reduce((s, t) => s + (Number(t?.piezas) || 0), 0) || '')}
          total={total}
          saldo={saldo}
        />
        {props.modo === 'modificar' ? null : props.lateral}
      </aside>
    </form>
  );
}

/** Rótulo discreto que separa los grupos de campos (en el mismo orden del sticker). */
function Grupo({ texto }: { texto: string }) {
  return (
    <p className="text-tinta-tenue alto:pt-2 col-span-full -mb-1 flex items-center gap-3 pt-1 text-[11px] font-semibold tracking-[0.14em] uppercase first:pt-0">
      {texto}
      <span aria-hidden className="bg-borde/80 h-px flex-1" />
    </p>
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
        <div className="bg-guardado-suave text-guardado flex items-end justify-between px-5 pt-4 pb-3">
          <span className="font-mono text-3xl leading-none font-bold">
            {ticketValido ? normalizarTicket(p.ticket) : p.ticket.toUpperCase() || 'A—'}
          </span>
          <span className="text-[11px] font-semibold tracking-wider uppercase">
            {grupo ? `Caja ${grupo.desde}–${grupo.hasta}` : 'Sin caja'}
          </span>
        </div>
        <div aria-hidden className="relative h-0 border-t-2 border-dashed border-[#e4dccd]">
          <span className="bg-papel absolute -top-2.5 -left-2.5 size-5 rounded-full" />
          <span className="bg-papel absolute -top-2.5 -right-2.5 size-5 rounded-full" />
        </div>
        <dl className="space-y-2.5 px-5 py-4 text-sm">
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
