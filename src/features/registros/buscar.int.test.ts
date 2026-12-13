import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { buscarRegistros, paginaDeRegistros, ultimosRegistros } from './buscar';
import { crearRegistro } from './crear-registro';
import { esquemaNuevoRegistro } from './esquemas';

function sticker(extra: Record<string, unknown>) {
  return esquemaNuevoRegistro.parse({
    ticketAlquiler: 'A045',
    tipoGarantia: 'CEDULA',
    numeroDocumento: '0912345678',
    nombreCliente: 'José Pérez',
    celular: '0994166458',
    trajes: [{ descripcion: 'Traje de galleta', piezas: '3' }],
    valorTotal: '20',
    valorRecibido: '10',
    fechaAlquiler: '2026-12-08',
    esApartado: false,
    ...extra,
  });
}

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: { id: 'u1', name: 'Ana', email: 'a@usuarios.local', role: 'ALQUILER' },
  });
});
afterAll(() => db.$disconnect());

describe('buscarRegistros', () => {
  it('encuentra por nombre sin importar tildes ni mayúsculas', async () => {
    await crearRegistro(sticker({}), 'u1', db);
    const r = await buscarRegistros('jose', {}, db);
    expect(r.map((x) => x.nombreCliente)).toEqual(['José Pérez']);
    expect(await buscarRegistros('PÉREZ', {}, db)).toHaveLength(1);
  });

  it('por ticket muestra primero el documento guardado', async () => {
    const viejo = await crearRegistro(sticker({ fechaAlquiler: '2026-06-01' }), 'u1', db);
    await db.registro.update({ where: { id: viejo.id }, data: { estadoDocumento: 'RETIRADO' } });
    await crearRegistro(sticker({ nombreCliente: 'Ana Ruiz' }), 'u1', db);
    const r = await buscarRegistros('a45', {}, db);
    expect(r.map((x) => [x.nombreCliente, x.estadoDocumento])).toEqual([
      ['Ana Ruiz', 'GUARDADO'],
      ['José Pérez', 'RETIRADO'],
    ]);
  });

  it('encuentra por ticket de retiro', async () => {
    const reg = await crearRegistro(sticker({}), 'u1', db);
    await db.traje.updateMany({
      where: { registroId: reg.id },
      data: { ticketRetiro: 'R007' },
    });
    expect((await buscarRegistros('r7', {}, db))[0]?.id).toBe(reg.id);
  });

  it('encuentra por número de documento', async () => {
    await crearRegistro(sticker({}), 'u1', db);
    expect(await buscarRegistros('0912345678', {}, db)).toHaveLength(1);
    expect(await buscarRegistros('0999999999', {}, db)).toHaveLength(0);
  });

  it('no muestra registros eliminados', async () => {
    const reg = await crearRegistro(sticker({}), 'u1', db);
    await db.registro.update({ where: { id: reg.id }, data: { deletedAt: new Date() } });
    expect(await buscarRegistros('jose', {}, db)).toHaveLength(0);
  });

  it('filtra por fecha de alquiler', async () => {
    const viejo = await crearRegistro(sticker({ fechaAlquiler: '2026-06-01' }), 'u1', db);
    await db.registro.update({ where: { id: viejo.id }, data: { estadoDocumento: 'RETIRADO' } });
    await crearRegistro(sticker({}), 'u1', db);
    const r = await buscarRegistros('A045', { fecha: '2026-06-01' }, db);
    expect(r.map((x) => x.id)).toEqual([viejo.id]);
  });

  it('filtra por estado del documento', async () => {
    const viejo = await crearRegistro(sticker({ fechaAlquiler: '2026-06-01' }), 'u1', db);
    await db.registro.update({ where: { id: viejo.id }, data: { estadoDocumento: 'RETIRADO' } });
    const nuevo = await crearRegistro(sticker({}), 'u1', db);
    expect((await buscarRegistros('jose', { estado: 'RETIRADO' }, db)).map((r) => r.id)).toEqual([
      viejo.id,
    ]);
    expect((await buscarRegistros('jose', { estado: 'GUARDADO' }, db)).map((r) => r.id)).toEqual([
      nuevo.id,
    ]);
  });

  it('devuelve saldo y caja de 50', async () => {
    await crearRegistro(sticker({}), 'u1', db);
    const [r] = await buscarRegistros('A045', {}, db);
    expect(r).toMatchObject({ saldo: 10, caja: { desde: 1, hasta: 50 }, grupo: null });
  });
});

describe('ultimosRegistros', () => {
  it('lista los últimos cargados primero y respeta estado, fecha y límite', async () => {
    const a = await crearRegistro(
      sticker({ ticketAlquiler: 'A001', nombreCliente: 'Uno' }),
      'u1',
      db,
    );
    await crearRegistro(
      sticker({ ticketAlquiler: 'A002', nombreCliente: 'Dos', fechaAlquiler: '2026-12-09' }),
      'u1',
      db,
    );
    await crearRegistro(sticker({ ticketAlquiler: 'A003', nombreCliente: 'Tres' }), 'u1', db);
    await db.registro.update({ where: { id: a.id }, data: { estadoDocumento: 'RETIRADO' } });

    expect((await ultimosRegistros({}, db)).map((r) => r.nombreCliente)).toEqual([
      'Tres',
      'Dos',
      'Uno',
    ]);
    expect((await ultimosRegistros({ limite: 2 }, db)).map((r) => r.nombreCliente)).toEqual([
      'Tres',
      'Dos',
    ]);
    expect(
      (await ultimosRegistros({ estado: 'RETIRADO' }, db)).map((r) => r.nombreCliente),
    ).toEqual(['Uno']);
    expect(
      (await ultimosRegistros({ fecha: '2026-12-09' }, db)).map((r) => r.nombreCliente),
    ).toEqual(['Dos']);
    expect((await ultimosRegistros({}, db))[0]).toMatchObject({ saldo: 10, caja: { desde: 1 } });
  });

  it('no muestra registros borrados', async () => {
    const r = await crearRegistro(sticker({}), 'u1', db);
    await db.registro.update({ where: { id: r.id }, data: { deletedAt: new Date() } });
    expect(await ultimosRegistros({}, db)).toEqual([]);
  });
});

describe('paginaDeRegistros', () => {
  async function cargarTres() {
    for (const [t, n] of [
      ['A001', 'Uno'],
      ['A002', 'Dos'],
      ['A003', 'Tres'],
    ]) {
      await crearRegistro(sticker({ ticketAlquiler: t, nombreCliente: n }), 'u1', db);
    }
  }

  it('sin búsqueda pagina los últimos cargados y cuenta el total', async () => {
    await cargarTres();
    const p1 = await paginaDeRegistros('', { porPagina: 2 }, db);
    expect(p1).toMatchObject({ total: 3, guardados: 3, pagina: 1, paginas: 2, porPagina: 2 });
    expect(p1.filas.map((r) => r.nombreCliente)).toEqual(['Tres', 'Dos']);
    const p2 = await paginaDeRegistros('', { porPagina: 2, pagina: 2 }, db);
    expect(p2.filas.map((r) => r.nombreCliente)).toEqual(['Uno']);
  });

  it('una página fuera de rango muestra la última', async () => {
    await cargarTres();
    const p = await paginaDeRegistros('', { porPagina: 2, pagina: 99 }, db);
    expect(p.pagina).toBe(2);
    expect(p.filas).toHaveLength(1);
  });

  it('con búsqueda pagina solo lo que coincide', async () => {
    await cargarTres();
    await crearRegistro(sticker({ ticketAlquiler: 'A004', nombreCliente: 'Otra' }), 'u1', db);
    const p = await paginaDeRegistros('jose', { porPagina: 10 }, db);
    expect(p.total).toBe(0);
    const t = await paginaDeRegistros('a2', { porPagina: 10 }, db);
    expect(t.filas.map((r) => r.nombreCliente)).toEqual(['Dos']);
  });

  it('sin resultados devuelve una sola página vacía', async () => {
    const p = await paginaDeRegistros('', {}, db);
    expect(p).toMatchObject({ total: 0, pagina: 1, paginas: 1, filas: [] });
  });
});
