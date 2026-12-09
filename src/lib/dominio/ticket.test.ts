import { describe, expect, it } from 'vitest';
import {
  esTicketAlquiler,
  esTicketRetiro,
  grupoDeTicket,
  normalizarTicket,
  numeroDeTicket,
  siguienteTicket,
} from './ticket';

describe('normalizarTicket', () => {
  it('quita espacios y pasa a mayúsculas', () => {
    expect(normalizarTicket(' a001 ')).toBe('A001');
  });

  it('quita espacios internos', () => {
    expect(normalizarTicket('r 12')).toBe('R12');
  });
});

describe('tipo de ticket', () => {
  it('reconoce un ticket de alquiler', () => {
    expect(esTicketAlquiler('A001')).toBe(true);
    expect(esTicketAlquiler('R001')).toBe(false);
    expect(esTicketAlquiler('A')).toBe(false);
  });

  it('reconoce un ticket de retiro', () => {
    expect(esTicketRetiro('R001')).toBe(true);
    expect(esTicketRetiro('A001')).toBe(false);
  });
});

describe('numeroDeTicket', () => {
  it('devuelve la parte numérica', () => {
    expect(numeroDeTicket('A045')).toBe(45);
    expect(numeroDeTicket('R1000')).toBe(1000);
  });

  it('rechaza un ticket mal formado', () => {
    expect(() => numeroDeTicket('X12')).toThrow('Ticket inválido');
  });
});

describe('siguienteTicket', () => {
  it('suma uno conservando los ceros', () => {
    expect(siguienteTicket('A014', 'A')).toBe('A015');
  });

  it('crece de ancho al pasar de 999', () => {
    expect(siguienteTicket('A999', 'A')).toBe('A1000');
  });

  it('empieza en 001 si no hay anterior', () => {
    expect(siguienteTicket(null, 'R')).toBe('R001');
  });
});

describe('grupoDeTicket', () => {
  it('agrupa en bloques de 50', () => {
    expect(grupoDeTicket('A001')).toEqual({ desde: 1, hasta: 50 });
    expect(grupoDeTicket('A050')).toEqual({ desde: 1, hasta: 50 });
    expect(grupoDeTicket('A051')).toEqual({ desde: 51, hasta: 100 });
  });
});
