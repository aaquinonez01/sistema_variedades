import { ErrorDeNegocio } from './errores';

// Las Server Actions reciben lo que mande el navegador: un `id: number` de TypeScript puede
// llegar como objeto ({ gt: 0 }) y convertirse en un filtro de Prisma. Se valida siempre.

export function validarId(valor: unknown): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor <= 0) {
    throw new ErrorDeNegocio('Registro inválido');
  }
  return valor;
}

export function validarTexto(valor: unknown): string {
  if (typeof valor !== 'string') throw new ErrorDeNegocio('Dato inválido');
  return valor;
}

export function validarObjeto(valor: unknown): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    throw new ErrorDeNegocio('Datos inválidos');
  }
  return valor as Record<string, unknown>;
}
