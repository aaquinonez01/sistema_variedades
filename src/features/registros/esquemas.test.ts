import { describe, expect, it } from 'vitest';
import { esquemaNuevoRegistro, esquemaPasarARetiro } from './esquemas';

const valido = {
  ticketAlquiler: ' a45 ',
  tipoGarantia: 'CEDULA',
  numeroDocumento: '0912345678',
  nombreCliente: '  Jean Vivanco ',
  celular: '0994166458',
  trajes: [{ descripcion: 'Traje de galleta', piezas: '3' }],
  valorTotal: '20',
  valorRecibido: '10,50',
  fechaAlquiler: '2026-12-08',
  fechaDevolucionAcordada: '2026-12-10',
  esApartado: false,
  fechaApartado: '',
  observacion: '',
};

function errores(datos: object) {
  const r = esquemaNuevoRegistro.safeParse(datos);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

describe('esquemaNuevoRegistro', () => {
  it('normaliza ticket, textos y montos', () => {
    const r = esquemaNuevoRegistro.parse(valido);
    expect(r.ticketAlquiler).toBe('A045');
    expect(r.nombreCliente).toBe('Jean Vivanco');
    expect(r.valorTotal).toBe(20);
    expect(r.valorRecibido).toBe(10.5);
    expect(r.trajes).toEqual([{ descripcion: 'Traje de galleta', piezas: 3 }]);
    expect(r.grupo).toEqual({ modo: 'NINGUNO' });
    expect(r.observacion).toBeUndefined();
  });

  it('exige el celular', () => {
    expect(errores({ ...valido, celular: '' })).toContain('El celular es obligatorio');
  });

  it('exige el nombre', () => {
    expect(errores({ ...valido, nombreCliente: '  ' })).toContain('El nombre es obligatorio');
  });

  it('rechaza un ticket que no es de alquiler', () => {
    expect(errores({ ...valido, ticketAlquiler: 'R045' })).toContain(
      'Ticket inválido: usa A seguido del número (A045)',
    );
  });

  it('no deja recibir más que el total', () => {
    expect(errores({ ...valido, valorRecibido: '30' })).toContain(
      'Lo recibido no puede ser mayor que el total',
    );
  });

  it('exige el número de documento salvo si no dejó garantía', () => {
    expect(errores({ ...valido, numeroDocumento: '' })).toContain(
      'Escribe el número del documento',
    );
    expect(errores({ ...valido, tipoGarantia: 'NINGUNO', numeroDocumento: '' })).toEqual([]);
  });

  it('exige el tipo de garantía', () => {
    expect(errores({ ...valido, tipoGarantia: '' })).toContain('Elige el tipo de garantía');
  });

  it('un apartado necesita su fecha', () => {
    expect(errores({ ...valido, esApartado: true, fechaApartado: '' })).toContain(
      'Escribe la fecha del apartado',
    );
  });

  it('rechaza montos no numéricos, piezas en cero y tickets sin trajes', () => {
    expect(errores({ ...valido, valorTotal: 'veinte' })).toContain('Monto inválido');
    expect(errores({ ...valido, trajes: [{ descripcion: 'Reno', piezas: '0' }] })).toContain(
      'Cada traje lleva al menos 1 pieza',
    );
    expect(errores({ ...valido, trajes: [] })).toContain('Agrega al menos un traje');
  });
});

describe('ticket R en el sticker', () => {
  const apartado = { ...valido, esApartado: true, fechaApartado: '2026-12-01' };

  it('es opcional y se normaliza (r7 → R007)', () => {
    expect(esquemaNuevoRegistro.parse(apartado).ticketRetiro).toBeUndefined();
    expect(esquemaNuevoRegistro.parse({ ...apartado, ticketRetiro: ' r7 ' }).ticketRetiro).toBe(
      'R007',
    );
  });

  it('rechaza un ticket que no es R', () => {
    expect(errores({ ...apartado, ticketRetiro: 'A12' })).toContain(
      'Ticket inválido: usa R seguido del número (R007)',
    );
  });

  it('solo va en apartados', () => {
    expect(errores({ ...valido, ticketRetiro: 'R7' })).toContain(
      'El ticket R solo se anota en apartados',
    );
  });
});

describe('garantía en dinero', () => {
  it('pide el monto y no el número de documento', () => {
    expect(errores({ ...valido, tipoGarantia: 'DINERO', numeroDocumento: '' })).toEqual([
      'Escribe cuánto dinero dejó',
    ]);
  });

  it('deja en blanco el dato que no corresponde al tipo de garantía', () => {
    const dinero = esquemaNuevoRegistro.parse({
      ...valido,
      tipoGarantia: 'DINERO',
      montoGarantia: '20,50',
    });
    expect(dinero).toMatchObject({ montoGarantia: 20.5, numeroDocumento: undefined });
    const cedula = esquemaNuevoRegistro.parse({ ...valido, montoGarantia: '20' });
    expect(cedula.montoGarantia).toBeUndefined();
  });
});

describe('fecha de alquiler', () => {
  it('es obligatoria en un alquiler normal', () => {
    expect(errores({ ...valido, fechaAlquiler: '' })).toContain('Escribe la fecha de alquiler');
  });

  it('un apartado sin retirar no la necesita', () => {
    expect(
      errores({ ...valido, fechaAlquiler: '', esApartado: true, fechaApartado: '2026-12-01' }),
    ).toEqual([]);
  });
});

describe('esquemaPasarARetiro', () => {
  it('pide la fecha de alquiler', () => {
    expect(esquemaPasarARetiro.safeParse({ ticketRetiro: 'R1' }).success).toBe(false);
  });

  it('el pago es opcional: vacío o cero es no pagar; si viene, se interpreta el monto', () => {
    const base = { ticketRetiro: 'R1', fechaAlquiler: '2026-12-12' };
    expect(esquemaPasarARetiro.parse({ ...base, pago: '' }).pago).toBeUndefined();
    expect(esquemaPasarARetiro.parse({ ...base, pago: '0' }).pago).toBeUndefined();
    expect(esquemaPasarARetiro.parse({ ...base, pago: '25,50' }).pago).toBe(25.5);
    expect(esquemaPasarARetiro.safeParse({ ...base, pago: 'abc' }).success).toBe(false);
  });

  it('normaliza el ticket y deja la garantía opcional', () => {
    expect(esquemaPasarARetiro.parse({ ticketRetiro: 'r12', fechaAlquiler: '2026-12-12' })).toEqual(
      { ticketRetiro: 'R012', fechaAlquiler: '2026-12-12' },
    );
  });

  it('si cambia la garantía a un documento, pide el número', () => {
    const r = esquemaPasarARetiro.safeParse({
      ticketRetiro: 'R1',
      fechaAlquiler: '2026-12-12',
      garantia: { tipoGarantia: 'CEDULA' },
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Escribe el número del documento');
  });

  it('rechaza ticket vacío o inválido', () => {
    expect(esquemaPasarARetiro.safeParse({ ticketRetiro: '' }).success).toBe(false);
    expect(esquemaPasarARetiro.safeParse({ ticketRetiro: 'A5' }).success).toBe(false);
  });
});
