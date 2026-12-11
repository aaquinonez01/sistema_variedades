export const ZONA_LOCAL = 'America/Guayaquil';

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_LOCAL,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha de hoy en Ecuador como 'YYYY-MM-DD' (el servidor puede estar en UTC). */
export function hoyEnEcuador(ahora: Date = new Date()): string {
  return formato.format(ahora);
}

/** 'YYYY-MM-DD' → Date a medianoche UTC, como guarda PostgreSQL las columnas DATE. */
export function aFechaSql(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

const formatoCorto = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

/** Para columnas DATE (sin hora): 08 dic 2026. */
export function formatearFecha(fecha: Date): string {
  return formatoCorto.format(fecha);
}

const formatoHora = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_LOCAL,
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** Para marcas de tiempo: 08 dic, 14:30 (hora de Ecuador). */
export function formatearFechaHora(fecha: Date): string {
  return formatoHora.format(fecha);
}
