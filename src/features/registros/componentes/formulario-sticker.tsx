'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { Atajo } from '@/components/ui/atajo';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Casilla } from '@/components/ui/casilla';
import { formatearMonto } from '@/components/ui/monto';
import { Selector } from '@/components/ui/selector';
import { calcularSaldo, parseMonto } from '@/lib/dominio/montos';
import Link from 'next/link';
import { accionCrearRegistro, accionModificar } from '../acciones';
import {
  esquemaNuevoRegistro,
  nombreDeGarantia,
  TIPOS_GARANTIA,
  type NuevoRegistro,
  type NuevoRegistroEntrada,
} from '../esquemas';

const opcionesGarantia = TIPOS_GARANTIA.map((t) => ({ valor: t, texto: nombreDeGarantia[t] }));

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
  | { modo?: 'crear'; ticketSugerido: string; hoy: string }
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
  const { register, handleSubmit, reset, setError, setFocus, watch, getValues, formState } =
    formulario;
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

  return (
    <form onSubmit={guardar} noValidate className="bg-superficie shadow-elevado rounded-2xl">
      <div className="grid gap-x-5 gap-y-6 p-6 md:grid-cols-6">
        <div className="md:col-span-2">
          <Campo
            etiqueta="Ticket"
            autoFocus={!modificando}
            className="font-mono text-lg font-semibold tracking-wide uppercase"
            error={e.ticketAlquiler?.message}
            {...register('ticketAlquiler')}
          />
        </div>
        <div className="md:col-span-2">
          <Selector
            etiqueta="Tipo de garantía"
            opciones={opcionesGarantia}
            error={e.tipoGarantia?.message}
            {...register('tipoGarantia')}
          />
        </div>
        <div className="md:col-span-2">
          <Campo
            etiqueta="N.º de documento"
            inputMode="numeric"
            className="font-mono"
            error={e.numeroDocumento?.message}
            {...register('numeroDocumento')}
          />
        </div>

        <div className="md:col-span-4">
          <Campo
            etiqueta="Nombre del cliente"
            autoComplete="off"
            error={e.nombreCliente?.message}
            {...register('nombreCliente')}
          />
        </div>
        <div className="md:col-span-2">
          <Campo
            etiqueta="Celular"
            inputMode="tel"
            className="font-mono"
            error={e.celular?.message}
            {...register('celular')}
          />
        </div>

        <div className="md:col-span-4">
          <Campo
            etiqueta="Descripción del alquiler"
            placeholder="Disfraz de reno"
            error={e.descripcionAlquiler?.message}
            {...register('descripcionAlquiler')}
          />
        </div>
        <div className="md:col-span-2">
          <Campo
            etiqueta="N.º de prendas"
            inputMode="numeric"
            className="font-mono"
            error={e.numeroPrendas?.message}
            {...register('numeroPrendas')}
          />
        </div>

        <div className="md:col-span-2">
          <Campo
            etiqueta="Valor total"
            inputMode="decimal"
            placeholder="$0.00"
            className="font-mono"
            error={e.valorTotal?.message}
            {...register('valorTotal')}
          />
        </div>
        <div className="md:col-span-2">
          <Campo
            etiqueta="Valor recibido"
            inputMode="decimal"
            placeholder="$0.00"
            className="font-mono"
            error={e.valorRecibido?.message}
            {...register('valorRecibido')}
          />
        </div>
        <div className="md:col-span-2">
          <div className="bg-papel flex h-full flex-col justify-center rounded-lg px-4 py-2">
            <span className="text-tinta-tenue text-xs font-medium">Saldo pendiente</span>
            <span
              data-testid="saldo-en-vivo"
              className={
                saldo && saldo > 0
                  ? 'text-saldo font-mono text-2xl font-bold'
                  : 'text-tinta font-mono text-2xl font-bold'
              }
            >
              {saldo === null ? '—' : formatearMonto(Math.max(saldo, 0))}
            </span>
          </div>
        </div>

        <div className="md:col-span-2">
          <Campo
            etiqueta="Fecha de alquiler"
            type="date"
            error={e.fechaAlquiler?.message}
            {...register('fechaAlquiler')}
          />
        </div>
        <div className="md:col-span-2">
          <Campo
            etiqueta="Devolución acordada"
            type="date"
            error={e.fechaDevolucionAcordada?.message}
            {...register('fechaDevolucionAcordada')}
          />
        </div>
        <div className="flex flex-col justify-end gap-2 md:col-span-2">
          <Casilla etiqueta="Es un apartado" {...register('esApartado')} />
          {esApartado ? (
            <Campo
              etiqueta="Fecha del apartado"
              type="date"
              error={e.fechaApartado?.message}
              {...register('fechaApartado')}
            />
          ) : null}
        </div>

        <div className="md:col-span-6">
          <Campo
            etiqueta="Observación"
            placeholder="Ej.: no llevó el gorrito"
            error={e.observacion?.message}
            {...register('observacion')}
          />
        </div>
      </div>

      <div className="border-borde flex flex-wrap items-center gap-3 border-t px-6 py-4">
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
            <p role="status" className="text-retirado flex items-center gap-2 font-semibold">
              <span aria-hidden className="bg-retirado size-2 rounded-full" />
              {aviso.texto}
            </p>
          ) : null}
          {aviso?.tipo === 'error' ? (
            <p
              role="alert"
              className="bg-saldo-suave text-saldo rounded-lg px-3 py-1.5 text-sm font-medium"
            >
              {aviso.texto}
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
