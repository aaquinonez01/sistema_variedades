import { describe, expect, it } from 'vitest';
import { puedeModificar } from './puede-modificar';

const guardado = { estadoDocumento: 'GUARDADO' as const };
const entregado = { estadoDocumento: 'RETIRADO' as const };

describe('puedeModificar', () => {
  it('el administrador puede modificar cualquier registro, incluso entregado', () => {
    expect(puedeModificar({ id: 'x', rol: 'ADMIN' }, guardado)).toBe(true);
    expect(puedeModificar({ id: 'x', rol: 'ADMIN' }, entregado)).toBe(true);
  });

  it('alquiler y devolución corrigen cualquier sticker con el documento guardado', () => {
    expect(puedeModificar({ id: 'ana', rol: 'ALQUILER' }, guardado)).toBe(true);
    expect(puedeModificar({ id: 'luis', rol: 'DEVOLUCION' }, guardado)).toBe(true);
  });

  it('una vez entregado, solo el administrador lo modifica', () => {
    expect(puedeModificar({ id: 'ana', rol: 'ALQUILER' }, entregado)).toBe(false);
    expect(puedeModificar({ id: 'luis', rol: 'DEVOLUCION' }, entregado)).toBe(false);
  });
});
