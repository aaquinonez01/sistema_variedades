import { describe, expect, it } from 'vitest';
import { puedeModificar } from './puede-modificar';

const ahora = new Date('2026-12-09T20:00:00Z'); // 15:00 en Ecuador
const registro = { createdById: 'ana', createdAt: new Date('2026-12-09T14:00:00Z') };

describe('puedeModificar', () => {
  it('el administrador puede modificar cualquier registro', () => {
    expect(puedeModificar({ id: 'x', rol: 'ADMIN' }, registro, ahora)).toBe(true);
  });

  it('devolución no modifica datos: solo cobra y entrega', () => {
    expect(puedeModificar({ id: 'luis', rol: 'DEVOLUCION' }, registro, ahora)).toBe(false);
  });

  it('alquiler solo corrige lo que cargó él mismo hoy', () => {
    expect(puedeModificar({ id: 'ana', rol: 'ALQUILER' }, registro, ahora)).toBe(true);
    expect(puedeModificar({ id: 'otro', rol: 'ALQUILER' }, registro, ahora)).toBe(false);
    const ayer = { createdById: 'ana', createdAt: new Date('2026-12-08T14:00:00Z') };
    expect(puedeModificar({ id: 'ana', rol: 'ALQUILER' }, ayer, ahora)).toBe(false);
  });

  it('el día se cuenta en hora de Ecuador', () => {
    // 23:30 del 8 en Ecuador = 04:30 UTC del 9: no es "hoy" a las 15:00 del 9
    const anoche = { createdById: 'ana', createdAt: new Date('2026-12-09T04:30:00Z') };
    expect(puedeModificar({ id: 'ana', rol: 'ALQUILER' }, anoche, ahora)).toBe(false);
  });
});
