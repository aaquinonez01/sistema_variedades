/** Convierte lo que escribe el empleado ("10,50", "$20") en número. */
export function parseMonto(valor: string): number {
  const limpio = valor.replace(/[$\s]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) throw new Error('Monto inválido');
  return Number(limpio);
}

export function redondear2(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function calcularSaldo(total: number, recibido: number): number {
  return redondear2(total - recibido);
}
