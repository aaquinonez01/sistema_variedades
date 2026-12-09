import { describe, expect, it } from 'vitest';
import { ErrorDeNegocio } from './errores';
import { validarId, validarTexto } from './validar-argumentos';

// Las Server Actions reciben datos del navegador: los tipos de TypeScript no existen en ejecución.
describe('validación de argumentos de acciones (I-2)', () => {
  it('acepta un id entero positivo', () => {
    expect(validarId(5)).toBe(5);
  });

  it.each([{ gt: 0 }, '5', 0, -1, 1.5, null, undefined])('rechaza id %j', (valor) => {
    expect(() => validarId(valor)).toThrow(ErrorDeNegocio);
  });

  it('acepta textos y rechaza objetos', () => {
    expect(validarTexto('10,50')).toBe('10,50');
    expect(() => validarTexto({ toString: 'x' })).toThrow(ErrorDeNegocio);
    expect(() => validarTexto(undefined)).toThrow(ErrorDeNegocio);
  });
});
