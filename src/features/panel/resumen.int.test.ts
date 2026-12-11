import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { cobrarSaldo } from '@/features/registros/cobrar-saldo';
import { crearRegistro } from '@/features/registros/crear-registro';
import { esquemaNuevoRegistro } from '@/features/registros/esquemas';
import { marcarRetirado } from '@/features/registros/marcar-retirado';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { obtenerResumen } from './resumen';

const sticker = (ticket: string, total: string, recibido: string) =>
  esquemaNuevoRegistro.parse({
    ticketAlquiler: ticket,
    tipoGarantia: 'CEDULA',
    numeroDocumento: '0912345678',
    nombreCliente: 'Cliente',
    celular: '0994166458',
    descripcionAlquiler: 'Disfraz',
    numeroPrendas: '1',
    valorTotal: total,
    valorRecibido: recibido,
    fechaAlquiler: '2026-12-08',
    esApartado: false,
  });

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: { id: 'u1', name: 'Ana', email: 'a@usuarios.local', role: 'ADMIN' },
  });
});
afterAll(() => db.$disconnect());

describe('obtenerResumen', () => {
  it('cuenta custodia, saldo por cobrar, cargados y entregados hoy, y ocupación por grupo', async () => {
    await crearRegistro(sticker('A001', '20', '10'), 'u1', db);
    await crearRegistro(sticker('A002', '15', '15'), 'u1', db);
    await crearRegistro(sticker('A060', '30', '0'), 'u1', db);
    const entregado = await crearRegistro(sticker('A003', '10', '0'), 'u1', db);
    await cobrarSaldo(entregado.id, 10, 'u1', db);
    await marcarRetirado(entregado.id, 'u1', db);

    const r = await obtenerResumen(db);
    expect(r.enCustodia).toBe(3);
    expect(r.saldoPorCobrar).toBe(40);
    expect(r.cargadosHoy).toBe(4);
    expect(r.entregadosHoy).toBe(1);
    expect(r.porGrupo).toEqual([
      { desde: 1, hasta: 50, cantidad: 2 },
      { desde: 51, hasta: 100, cantidad: 1 },
    ]);
    expect(r.movimientos[0]).toMatchObject({
      accion: 'MARCAR_RETIRADO',
      ticket: 'A003',
      usuario: 'Ana',
    });
    expect(r.movimientos.length).toBeLessThanOrEqual(8);
  });

  it('con la base vacía devuelve ceros', async () => {
    const r = await obtenerResumen(db);
    expect(r).toMatchObject({
      enCustodia: 0,
      saldoPorCobrar: 0,
      cargadosHoy: 0,
      entregadosHoy: 0,
      porGrupo: [],
      movimientos: [],
    });
  });
});
