import { describe, expect, it } from 'vitest';
import { hoyEnEcuador } from './fecha';

describe('hoyEnEcuador', () => {
  it('antes de medianoche en Ecuador sigue siendo el día anterior aunque en UTC ya cambió', () => {
    expect(hoyEnEcuador(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-09');
  });

  it('después de medianoche en Ecuador es el día nuevo', () => {
    expect(hoyEnEcuador(new Date('2026-12-10T05:30:00Z'))).toBe('2026-12-10');
  });
});
