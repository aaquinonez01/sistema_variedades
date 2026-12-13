import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';

const base = {
  ticketAlquiler: 'A001',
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
});

describe('formato de ticket', () => {
  it('rechaza un ticket sin normalizar', async () => {
    await expect(
      db.registro.create({ data: { ...base, ticketAlquiler: ' a001' } }),
    ).rejects.toThrow();
    await expect(db.registro.create({ data: { ...base, ticketAlquiler: 'A1' } })).rejects.toThrow();
  });

  it('rechaza un ticket de retiro con formato inválido', async () => {
    const r = await db.registro.create({ data: base });
    await expect(
      db.traje.create({
        data: { registroId: r.id, descripcion: 'Reno', piezas: 1, ticketRetiro: 'A001' },
      }),
    ).rejects.toThrow();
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

describe('trajes y garantías', () => {
  it('un traje no puede volver antes de haberse retirado', async () => {
    const r = await db.registro.create({ data: base });
    await expect(
      db.traje.create({
        data: { registroId: r.id, descripcion: 'Reno', piezas: 1, devueltoEn: new Date() },
      }),
    ).rejects.toThrow();
  });

  it('rechaza un traje sin piezas', async () => {
    const r = await db.registro.create({ data: base });
    await expect(
      db.traje.create({ data: { registroId: r.id, descripcion: 'Reno', piezas: 0 } }),
    ).rejects.toThrow();
  });

  it('una garantía en dinero lleva monto y un documento no', async () => {
    const datos = {
      titular: 'Jean',
      guardadaCon: 'A001',
      createdById: 'usuario-prueba',
    };
    await expect(db.garantia.create({ data: { ...datos, tipo: 'DINERO' } })).rejects.toThrow();
    await expect(
      db.garantia.create({ data: { ...datos, tipo: 'CEDULA', monto: 20 } }),
    ).rejects.toThrow();
    await expect(db.garantia.create({ data: { ...datos, tipo: 'NINGUNO' } })).rejects.toThrow();
  });

  it('en un grupo lo recibido en un ticket puede superar su valor (se abona al grupo)', async () => {
    const g = await db.grupo.create({
      data: {
        nombre: 'Escuela',
        responsable: 'Ana',
        celular: '0994166458',
        createdById: 'usuario-prueba',
      },
    });
    await expect(
      db.registro.create({ data: { ...base, valorTotal: 0, valorRecibido: 30, grupoId: g.id } }),
    ).resolves.toBeDefined();
  });
});
