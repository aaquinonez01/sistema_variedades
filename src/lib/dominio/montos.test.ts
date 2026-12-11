import { describe, expect, it } from 'vitest';
import { calcularSaldo, parseMonto } from './montos';

describe('parseMonto', () => {
  it('acepta coma decimal', () => {
    expect(parseMonto('10,50')).toBe(10.5);
  });

  it('acepta punto decimal y símbolo de dólar', () => {
    expect(parseMonto('10.50')).toBe(10.5);
    expect(parseMonto('$20')).toBe(20);
  });

  it('rechaza texto no numérico', () => {
    expect(() => parseMonto('abc')).toThrow('Monto inválido');
    expect(() => parseMonto('')).toThrow('Monto inválido');
  });

  it('rechaza negativos', () => {
    expect(() => parseMonto('-5')).toThrow('Monto inválido');
  });
});

describe('calcularSaldo', () => {
  it('resta lo recibido del total', () => {
    expect(calcularSaldo(20, 10)).toBe(10);
  });

  it('redondea a dos decimales', () => {
    expect(calcularSaldo(19.99, 10)).toBe(9.99);
    expect(calcularSaldo(0.3, 0.1)).toBe(0.2);
  });
});
