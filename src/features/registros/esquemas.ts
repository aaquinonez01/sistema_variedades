import { z } from 'zod';
import { esTicketAlquiler, esTicketRetiro, normalizarTicket } from '@/lib/dominio/ticket';
import { parseMonto } from '@/lib/dominio/montos';

export const TIPOS_GARANTIA = [
  'CEDULA',
  'LICENCIA',
  'CERT_VOTACION',
  'PASAPORTE',
  'NINGUNO',
] as const;
export type TipoGarantia = (typeof TIPOS_GARANTIA)[number];

export const nombreDeGarantia: Record<TipoGarantia, string> = {
  CEDULA: 'Cédula',
  LICENCIA: 'Licencia',
  CERT_VOTACION: 'Certificado de votación',
  PASAPORTE: 'Pasaporte',
  NINGUNO: 'No dejó documento',
};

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

const ticketRetiro = z
  .string({ error: 'Escribe el ticket R' })
  .transform(normalizarTicket)
  .refine(esTicketRetiro, 'Ticket inválido: usa R seguido del número (R007)');

const ticketRetiroOpcional = z
  .string()
  .optional()
  .transform((v) => (v?.trim() ? v : undefined))
  .pipe(ticketRetiro.optional());

/** Datos de un sticker tal como los escribe el empleado (strings del formulario). */
export const esquemaNuevoRegistro = z
  .object({
    ticketAlquiler: z
      .string()
      .transform(normalizarTicket)
      .refine(esTicketAlquiler, 'Ticket inválido: usa A seguido del número (A045)'),
    tipoGarantia: z.enum(TIPOS_GARANTIA, { error: 'Elige el tipo de garantía' }),
    numeroDocumento: textoOpcional,
    nombreCliente: textoObligatorio('El nombre es obligatorio'),
    celular: textoObligatorio('El celular es obligatorio').pipe(
      z.string().regex(/^\+?\d{7,15}$/, 'Celular inválido: solo números, entre 7 y 15'),
    ),
    descripcionAlquiler: textoObligatorio('Describe el disfraz'),
    numeroPrendas: z.coerce
      .number({ error: 'Número de prendas inválido' })
      .int('Número de prendas inválido')
      .min(1, 'Debe haber al menos 1 prenda'),
    valorTotal: monto,
    valorRecibido: monto,
    fechaAlquiler: fechaIso,
    fechaDevolucionAcordada: fechaOpcional,
    esApartado: z.coerce.boolean().default(false),
    fechaApartado: fechaOpcional,
    ticketRetiro: ticketRetiroOpcional,
    observacion: textoOpcional,
  })
  .superRefine((d, ctx) => {
    if (d.valorRecibido > d.valorTotal) {
      ctx.addIssue({
        code: 'custom',
        path: ['valorRecibido'],
        message: 'Lo recibido no puede ser mayor que el total',
      });
    }
    if (d.tipoGarantia !== 'NINGUNO' && !d.numeroDocumento) {
      ctx.addIssue({
        code: 'custom',
        path: ['numeroDocumento'],
        message: 'Escribe el número del documento',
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
  });

export type NuevoRegistroEntrada = z.input<typeof esquemaNuevoRegistro>;
export type NuevoRegistro = z.output<typeof esquemaNuevoRegistro>;

/** El cliente que apartó vuelve, toma su ticket R y se lleva el disfraz. */
export const esquemaPasarARetiro = z
  .object({
    ticketRetiro,
    tipoGarantia: z.enum(TIPOS_GARANTIA, { error: 'Elige el tipo de garantía' }).optional(),
    numeroDocumento: textoOpcional,
  })
  .superRefine((d, ctx) => {
    if (d.tipoGarantia && d.tipoGarantia !== 'NINGUNO' && !d.numeroDocumento) {
      ctx.addIssue({
        code: 'custom',
        path: ['numeroDocumento'],
        message: 'Escribe el número del documento',
      });
    }
  })
  .transform((d) => (d.tipoGarantia ? d : { ticketRetiro: d.ticketRetiro }));

export type PasarARetiroEntrada = z.input<typeof esquemaPasarARetiro>;
