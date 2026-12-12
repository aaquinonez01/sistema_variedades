import { describe, expect, it } from 'vitest';
import { filasDeCambios, formatearValor } from './formato';

describe('formatearValor', () => {
  it('muestra cada dato como lo entiende una persona', () => {
    expect(formatearValor('valorRecibido', 25)).toBe('$25.00');
    expect(formatearValor('tipoGarantia', 'DINERO')).toBe('Dinero');
    expect(formatearValor('rol', 'DEVOLUCION')).toBe('Empleado de devolución');
    expect(formatearValor('activo', false)).toBe('Desactivado');
    expect(formatearValor('esApartado', true)).toBe('Sí');
    expect(formatearValor('observacion', null)).toBe('—');
    expect(formatearValor('clave', 'cambiada')).toBe('Cambiada (no se guarda)');
    expect(
      formatearValor(
        'navegador',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Edg/130',
      ),
    ).toBe('Edge en Windows');
  });
});

describe('filasDeCambios', () => {
  it('arma la tabla Dato · Antes · Después en un orden fijo', () => {
    const filas = filasDeCambios({
      antes: { valorRecibido: 15, nombreCliente: 'Ana' },
      despues: { valorRecibido: 40, nombreCliente: 'Ana María' },
    });
    expect(filas).toEqual([
      { campo: 'nombreCliente', etiqueta: 'Cliente', antes: 'Ana', despues: 'Ana María' },
      { campo: 'valorRecibido', etiqueta: 'Recibido', antes: '$15.00', despues: '$40.00' },
    ]);
  });

  it('en algo nuevo deja la columna Antes en blanco', () => {
    const [fila] = filasDeCambios({ antes: null, despues: { usuario: 'pedro' } });
    expect(fila).toMatchObject({ antes: '', despues: 'pedro' });
  });
});
