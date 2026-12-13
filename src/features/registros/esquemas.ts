import { z } from 'zod';
import { esTicketAlquiler, esTicketRetiro, normalizarTicket } from '@/lib/dominio/ticket';
import { parseMonto } from '@/lib/dominio/montos';

export const TIPOS_GARANTIA = [
  'CEDULA',
  'LICENCIA',
  'CERT_VOTACION',
  'PASAPORTE',
  'DINERO',
  'NINGUNO',
] as const;
export type TipoGarantia = (typeof TIPOS_GARANTIA)[number];

export const nombreDeGarantia: Record<TipoGarantia, string> = {
  CEDULA: 'Cédula',
  LICENCIA: 'Licencia',
  CERT_VOTACION: 'Certificado de votación',
  PASAPORTE: 'Pasaporte',
  DINERO: 'Dinero',
  NINGUNO: 'No dejó documento',
};

/** La garantía lleva número de documento (cédula, licencia…); dinero y "nada" no. */
export function garantiaConDocumento(tipo: TipoGarantia | undefined): boolean {
  return tipo !== undefined && tipo !== 'NINGUNO' && tipo !== 'DINERO';
}

const textoObligatorio = (mensaje: string) => z.string({ error: mensaje }).trim().min(1, mensaje);

const textoOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida');
const fechaOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(fechaIso.optional());

const monto = z.union([z.string(), z.number()]).transform((v, ctx) => {
  if (typeof v === 'number') return v;
  try {
    return parseMonto(v);
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Monto inválido' });
    return z.NEVER;
  }
});

/** Monto opcional: vacío o cero = no hay. */
const montoOpcional = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || (typeof v === 'string' && !v.trim())) return undefined;
    if (typeof v === 'number') return v || undefined;
    try {
      return parseMonto(v) || undefined;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Escribe un monto válido, por ejemplo 10 o 10,50' });
      return z.NEVER;
    }
  });

/**
 * Lo que dejó el cliente: si es dinero, pide el monto; si es un documento, el número.
 * Deja en blanco el dato que no corresponde al tipo elegido.
 */
function revisarGarantia(
  d: { tipoGarantia?: TipoGarantia; numeroDocumento?: string; montoGarantia?: number },
  ctx: z.RefinementCtx,
) {
  if (garantiaConDocumento(d.tipoGarantia) && !d.numeroDocumento) {
    ctx.addIssue({
      code: 'custom',
      path: ['numeroDocumento'],
      message: 'Escribe el número del documento',
    });
  }
  if (d.tipoGarantia === 'DINERO' && !d.montoGarantia) {
    ctx.addIssue({
      code: 'custom',
      path: ['montoGarantia'],
      message: 'Escribe cuánto dinero dejó',
    });
  }
}

function limpiarGarantia<
  T extends { tipoGarantia?: TipoGarantia; numeroDocumento?: string; montoGarantia?: number },
>(d: T): T {
  return {
    ...d,
    numeroDocumento: garantiaConDocumento(d.tipoGarantia) ? d.numeroDocumento : undefined,
    montoGarantia: d.tipoGarantia === 'DINERO' ? d.montoGarantia : undefined,
  };
}

const ticketRetiro = z
  .string({ error: 'Escribe el ticket R' })
  .transform(normalizarTicket)
  .refine(esTicketRetiro, 'Ticket inválido: usa R seguido del número (R007)');

const ticketRetiroOpcional = z
  .string()
  .optional()
  .transform((v) => (v?.trim() ? v : undefined))
  .pipe(ticketRetiro.optional());

const piezas = z.coerce
  .number({ error: 'Número de piezas inválido' })
  .int('Número de piezas inválido')
  .min(1, 'Cada traje lleva al menos 1 pieza');

/** Un traje del ticket: qué es y cuántas piezas lleva. */
export const esquemaTraje = z.object({
  /** Solo al modificar: el traje que ya existe. */
  id: z.coerce.number().int().positive().optional(),
  descripcion: textoObligatorio('Describe el traje'),
  piezas,
});
export type TrajeEntrada = z.input<typeof esquemaTraje>;

export const MODOS_GRUPO = ['NINGUNO', 'EXISTENTE', 'NUEVO'] as const;

/** A qué grupo pertenece el ticket: ninguno, uno que ya existe o uno nuevo. */
export const esquemaGrupoDelTicket = z
  .object({
    modo: z.enum(MODOS_GRUPO).default('NINGUNO'),
    grupoId: z.coerce.number().int().positive().optional(),
    nombre: textoOpcional,
    responsable: textoOpcional,
    celular: textoOpcional,
    totalAcordado: montoOpcional,
  })
  .superRefine((g, ctx) => {
    if (g.modo === 'EXISTENTE' && !g.grupoId) {
      ctx.addIssue({ code: 'custom', path: ['grupoId'], message: 'Elige el grupo' });
    }
    if (g.modo === 'NUEVO') {
      if (!g.nombre)
        ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'Escribe el nombre del grupo' });
      if (!g.responsable)
        ctx.addIssue({ code: 'custom', path: ['responsable'], message: 'Escribe el responsable' });
      if (g.celular && !/^\+?\d{7,15}$/.test(g.celular))
        ctx.addIssue({ code: 'custom', path: ['celular'], message: 'Celular inválido' });
    }
  });
export type GrupoDelTicket = z.output<typeof esquemaGrupoDelTicket>;

/** Datos de un sticker tal como los escribe el empleado (strings del formulario). */
export const esquemaNuevoRegistro = z
  .object({
    ticketAlquiler: z
      .string()
      .transform(normalizarTicket)
      .refine(esTicketAlquiler, 'Ticket inválido: usa A seguido del número (A045)'),
    tipoGarantia: z.enum(TIPOS_GARANTIA, { error: 'Elige el tipo de garantía' }),
    numeroDocumento: textoOpcional,
    montoGarantia: montoOpcional,
    nombreCliente: textoObligatorio('El nombre es obligatorio'),
    celular: textoObligatorio('El celular es obligatorio').pipe(
      z.string().regex(/^\+?\d{7,15}$/, 'Celular inválido: solo números, entre 7 y 15'),
    ),
    trajes: z
      .array(esquemaTraje, { error: 'Agrega al menos un traje' })
      .min(1, 'Agrega al menos un traje'),
    valorTotal: monto,
    valorRecibido: monto,
    // Un apartado no tiene fecha de alquiler hasta que el cliente retira el disfraz.
    fechaAlquiler: fechaOpcional,
    fechaDevolucionAcordada: fechaOpcional,
    esApartado: z.coerce.boolean().default(false),
    fechaApartado: fechaOpcional,
    ticketRetiro: ticketRetiroOpcional,
    observacion: textoOpcional,
    grupo: esquemaGrupoDelTicket.prefault({ modo: 'NINGUNO' }),
  })
  .superRefine((d, ctx) => {
    // En un grupo el saldo es de todos: lo recibido se compara con el saldo del grupo al guardar.
    if (d.grupo.modo === 'NINGUNO' && d.valorRecibido > d.valorTotal) {
      ctx.addIssue({
        code: 'custom',
        path: ['valorRecibido'],
        message: 'Lo recibido no puede ser mayor que el total',
      });
    }
    revisarGarantia(d, ctx);
    if (!d.esApartado && !d.fechaAlquiler) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaAlquiler'],
        message: 'Escribe la fecha de alquiler',
      });
    }
    if (d.ticketRetiro && !d.fechaAlquiler) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaAlquiler'],
        message: 'Escribe la fecha en que retiró el disfraz',
      });
    }
    if (d.esApartado && !d.fechaApartado) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaApartado'],
        message: 'Escribe la fecha del apartado',
      });
    }
    if (d.ticketRetiro && !d.esApartado) {
      ctx.addIssue({
        code: 'custom',
        path: ['ticketRetiro'],
        message: 'El ticket R solo se anota en apartados',
      });
    }
  })
  .transform(limpiarGarantia);

export type NuevoRegistroEntrada = z.input<typeof esquemaNuevoRegistro>;
export type NuevoRegistro = z.output<typeof esquemaNuevoRegistro>;

/** Resumen de los trajes para listados: "Pirata · Reno" y el total de piezas. */
export function resumenDeTrajes(trajes: { descripcion: string; piezas: number }[]) {
  return {
    descripcionAlquiler: trajes.map((t) => t.descripcion).join(' · '),
    numeroPrendas: trajes.reduce((s, t) => s + t.piezas, 0),
  };
}

const idsDeTrajes = z
  .array(z.coerce.number().int().positive(), { error: 'Elige los trajes' })
  .min(1, 'Elige al menos un traje');

/** Garantía que se deja o se cambia en una operación (retiro, cambio de documento). */
export const esquemaGarantia = z
  .object({
    tipoGarantia: z.enum(TIPOS_GARANTIA, { error: 'Elige el tipo de garantía' }),
    numeroDocumento: textoOpcional,
    montoGarantia: montoOpcional,
    /** Quién la deja (en un grupo, la persona que retira). */
    titular: textoOpcional,
  })
  .superRefine(revisarGarantia)
  .transform(limpiarGarantia);
export type GarantiaEntrada = z.input<typeof esquemaGarantia>;
export type DatosGarantia = z.output<typeof esquemaGarantia>;

/**
 * Alguien viene a llevarse trajes apartados con su ticket R. Ese día es la fecha de alquiler;
 * ahí se acuerda la devolución, puede pagar y, si deja algo, la garantía.
 */
export const esquemaPasarARetiro = z.object({
  /** Trajes que se lleva; si no se indica, todos los pendientes del ticket. */
  trajeIds: idsDeTrajes.optional(),
  /** Quién viene a retirar (en un grupo puede ser otra persona). */
  retiradoPor: textoOpcional,
  ticketRetiro,
  fechaAlquiler: fechaIso,
  fechaDevolucionAcordada: fechaOpcional,
  pago: montoOpcional,
  garantia: esquemaGarantia.optional(),
});

export type PasarARetiroEntrada = z.input<typeof esquemaPasarARetiro>;
export type PasarARetiro = z.output<typeof esquemaPasarARetiro>;

/** Devolución de trajes; con `entregar`, también se entrega la garantía si ya corresponde. */
export const esquemaDevolucion = z.object({
  trajeIds: idsDeTrajes,
  entregar: z.coerce.boolean().default(false),
});
export type DevolucionEntrada = z.input<typeof esquemaDevolucion>;

/** Datos del grupo que se pueden corregir desde su ficha. */
export const esquemaDatosGrupo = z
  .object({
    nombre: textoObligatorio('Escribe el nombre del grupo'),
    responsable: textoObligatorio('Escribe el responsable'),
    celular: textoOpcional,
    totalAcordado: montoOpcional,
    observacion: textoOpcional,
  })
  .superRefine((g, ctx) => {
    if (g.celular && !/^\+?\d{7,15}$/.test(g.celular))
      ctx.addIssue({ code: 'custom', path: ['celular'], message: 'Celular inválido' });
  });
export type DatosGrupoEntrada = z.input<typeof esquemaDatosGrupo>;
