import { describe, expect, it } from 'vitest';
import { aIso } from './campo-fecha';

describe('aIso', () => {
  it('convierte dd/mm/aaaa y variantes cortas', () => {
    expect(aIso('09/12/2026')).toBe('2026-12-09');
    expect(aIso('9/12/26')).toBe('2026-12-09');
    expect(aIso('9-12-2026')).toBe('2026-12-09');
  });

  it('rechaza fechas imposibles o mal escritas', () => {
    expect(aIso('31/02/2026')).toBeNull();
    expect(aIso('2026-12-09')).toBeNull();
    expect(aIso('hoy')).toBeNull();
  });
});
