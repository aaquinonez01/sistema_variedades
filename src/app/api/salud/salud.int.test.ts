import { describe, expect, it } from 'vitest';
import { crearPrisma } from '@/lib/db';
import { prismaPrueba } from '@/test/db';
import { comprobarSalud } from './salud';

describe('comprobarSalud', () => {
  it('responde 200 con ok:true si la base responde', async () => {
    const r = await comprobarSalud(prismaPrueba);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
  });

  it('responde 503 si la base no responde', async () => {
    const caida = crearPrisma('postgresql://nadie:nada@localhost:1/ninguna?connect_timeout=2');
    const r = await comprobarSalud(caida);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false });
  });
});
