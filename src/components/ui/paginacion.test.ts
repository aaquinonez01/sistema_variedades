import { describe, expect, it } from 'vitest';
import { paginasVisibles } from './paginacion';

describe('paginasVisibles', () => {
  it('muestra todas cuando son pocas', () => {
    expect(paginasVisibles(1, 1)).toEqual([1]);
    expect(paginasVisibles(2, 3)).toEqual([1, 2, 3]);
  });

  it('marca saltos entre la primera, las vecinas de la actual y la última', () => {
    expect(paginasVisibles(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(paginasVisibles(1, 10)).toEqual([1, 2, null, 10]);
    expect(paginasVisibles(10, 10)).toEqual([1, null, 9, 10]);
    expect(paginasVisibles(3, 10)).toEqual([1, 2, 3, 4, null, 10]);
  });
});
