import { normalizarTicket } from '@/lib/dominio/ticket';

export type Busqueda =
  | { tipo: 'ticket'; ticket: string }
  | { tipo: 'documento'; numero: string }
  | { tipo: 'nombre'; texto: string }
  | { tipo: 'vacia' };

/** Decide qué buscó el empleado: un ticket (A45, r7), un documento (solo dígitos) o un nombre. */
export function detectarBusqueda(consulta: string): Busqueda {
  const texto = consulta.trim();
  if (!texto) return { tipo: 'vacia' };
  if (/^[aArR]\s*\d+$/.test(texto)) return { tipo: 'ticket', ticket: normalizarTicket(texto) };
  if (/^\d{6,}$/.test(texto)) return { tipo: 'documento', numero: texto };
  return { tipo: 'nombre', texto };
}
