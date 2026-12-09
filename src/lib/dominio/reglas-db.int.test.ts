import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';

const base = {
  ticketAlquiler: 'A001',
  tipoGarantia: 'CEDULA' as const,
  numeroDocumento: '0912345678',
  nombreCliente: 'Jean Vivanco',
  celular: '0994166458',
  descripcionAlquiler: 'Traje de galleta',
  numeroPrendas: 3,
  valorTotal: 20,
  valorRecibido: 10,
  fechaAlquiler: new Date('2026-12-08'),
  createdById: 'usuario-prueba',
};

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: {
      id: 'usuario-prueba',
      name: 'Prueba',
      email: 'prueba@usuarios.local',
      role: 'ALQUILER',
    },
  });
});
afterAll(() => db.$disconnect());

describe('ticket único mientras el documento está guardado', () => {
  it('rechaza un segundo registro GUARDADO con el mismo ticket A', async () => {
    await db.registro.create({ data: base });
    await expect(db.registro.create({ data: base })).rejects.toThrow();
  });

  it('rechaza dos guardados simultáneos del mismo ticket', async () => {
    const resultados = await Promise.allSettled([
      db.registro.create({ data: base }),
      db.registro.create({ data: base }),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('permite repetir el ticket si el anterior está RETIRADO', async () => {
    await db.registro.create({ data: { ...base, estadoDocumento: 'RETIRADO' } });
    await expect(db.registro.create({ data: base })).resolves.toBeDefined();
  });

  it('permite repetir el ticket si el anterior está borrado lógicamente', async () => {
    await db.registro.create({ data: { ...base, deletedAt: new Date() } });
    await expect(db.registro.create({ data: base })).resolves.toBeDefined();
  });

  it('rechaza un ticket R repetido mientras ambos están guardados', async () => {
    await db.registro.create({ data: { ...base, ticketRetiro: 'R001' } });
    await expect(
      db.registro.create({ data: { ...base, ticketAlquiler: 'A002', ticketRetiro: 'R001' } }),
    ).rejects.toThrow();
  });
});

describe('formato de ticket', () => {
  it('rechaza un ticket sin normalizar', async () => {
    await expect(
      db.registro.create({ data: { ...base, ticketAlquiler: ' a001' } }),
    ).rejects.toThrow();
    await expect(db.registro.create({ data: { ...base, ticketAlquiler: 'A1' } })).rejects.toThrow();
  });

  it('rechaza un ticket de retiro con formato inválido', async () => {
    await expect(db.registro.create({ data: { ...base, ticketRetiro: 'A001' } })).rejects.toThrow();
  });
});

describe('montos válidos', () => {
  it('rechaza valorRecibido mayor que valorTotal', async () => {
    await expect(db.registro.create({ data: { ...base, valorRecibido: 30 } })).rejects.toThrow();
  });

  it('rechaza cero prendas', async () => {
    await expect(db.registro.create({ data: { ...base, numeroPrendas: 0 } })).rejects.toThrow();
  });
});

describe('búsqueda sin tildes', () => {
  it('unaccent hace coincidir José con jose', async () => {
    const [fila] = await db.$queryRaw<{ ok: boolean }[]>`
      SELECT unaccent('José') ILIKE unaccent('jose') AS ok`;
    expect(fila?.ok).toBe(true);
  });
});
