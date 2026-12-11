/** Error esperado del negocio: su mensaje se muestra tal cual al empleado. */
export class ErrorDeNegocio extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDeNegocio';
  }
}

/**
 * Si el error es un ticket repetido (índices únicos de documentos guardados), devuelve el mensaje
 * para el empleado indicando cuál de los dos tickets choca; si no, `null`.
 */
export function mensajeTicketDuplicado(
  error: unknown,
  tickets: { ticketAlquiler?: string; ticketRetiro?: string | null },
): string | null {
  const e = error as { code?: unknown; meta?: unknown; message?: unknown } | null;
  if (!e || e.code !== 'P2002') return null;
  const detalle = `${JSON.stringify(e.meta ?? {})} ${String(e.message ?? '')}`;
  const esRetiro = /ticket_retiro|ticketRetiro/.test(detalle);
  const ticket = esRetiro ? tickets.ticketRetiro : tickets.ticketAlquiler;
  return `Ya hay un documento guardado con el ticket ${ticket ?? ''}`.trim();
}
