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
  // El nombre del índice viene en meta. El mensaje es solo respaldo: Prisma le agrega un trozo
  // del código que hizo la consulta, y ese código puede nombrar cualquiera de los dos tickets.
  const meta = JSON.stringify(e.meta ?? {});
  const esRetiro = /ticket_(retiro|alquiler)/.test(meta)
    ? /ticket_retiro/.test(meta)
    : /ticket_retiro|ticketRetiro/.test(String(e.message ?? ''));
  const ticket = esRetiro ? tickets.ticketRetiro : tickets.ticketAlquiler;
  return `Ya hay un documento guardado con el ticket ${ticket ?? ''}`.trim();
}
