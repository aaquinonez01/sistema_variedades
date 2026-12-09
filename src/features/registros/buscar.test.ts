import { describe, expect, it } from 'vitest';
import { detectarBusqueda } from './detectar-busqueda';

describe('detectarBusqueda', () => {
  it('reconoce tickets A y R aunque estén en minúscula o sin ceros', () => {
    expect(detectarBusqueda(' a45')).toEqual({ tipo: 'ticket', ticket: 'A045' });
    expect(detectarBusqueda('R7')).toEqual({ tipo: 'ticket', ticket: 'R007' });
  });

  it('reconoce un número de documento', () => {
    expect(detectarBusqueda('0912345678')).toEqual({ tipo: 'documento', numero: '0912345678' });
  });

  it('el resto es un nombre', () => {
    expect(detectarBusqueda('  jose ')).toEqual({ tipo: 'nombre', texto: 'jose' });
    expect(detectarBusqueda('Ana María')).toEqual({ tipo: 'nombre', texto: 'Ana María' });
  });

  it('pocos dígitos no son documento', () => {
    expect(detectarBusqueda('123')).toEqual({ tipo: 'nombre', texto: '123' });
  });

  it('vacío no busca nada', () => {
    expect(detectarBusqueda('   ')).toEqual({ tipo: 'vacia' });
  });
});
