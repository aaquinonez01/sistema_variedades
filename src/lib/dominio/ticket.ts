export type PrefijoTicket = 'A' | 'R';

const TAMANO_GRUPO = 50;
const ANCHO_MINIMO = 3;

/** Deja el ticket como se guarda: sin espacios y en mayúsculas (" a001 " → "A001"). */
export function normalizarTicket(valor: string): string {
  return valor.replace(/\s+/g, '').toUpperCase();
}

export function esTicketAlquiler(ticket: string): boolean {
  return /^A\d+$/.test(ticket);
}

export function esTicketRetiro(ticket: string): boolean {
  return /^R\d+$/.test(ticket);
}

export function numeroDeTicket(ticket: string): number {
  const coincidencia = /^[AR](\d+)$/.exec(ticket);
  if (!coincidencia?.[1]) throw new Error('Ticket inválido');
  return Number(coincidencia[1]);
}

/** Sugiere el ticket que sigue al último registrado (A014 → A015). */
export function siguienteTicket(ultimo: string | null, prefijo: PrefijoTicket): string {
  const siguiente = ultimo ? numeroDeTicket(ultimo) + 1 : 1;
  return `${prefijo}${String(siguiente).padStart(ANCHO_MINIMO, '0')}`;
}

/** Bloque de 50 en el que se archiva físicamente el documento. */
export function grupoDeTicket(ticket: string): { desde: number; hasta: number } {
  const indice = Math.floor((numeroDeTicket(ticket) - 1) / TAMANO_GRUPO);
  const desde = indice * TAMANO_GRUPO + 1;
  return { desde, hasta: desde + TAMANO_GRUPO - 1 };
}
