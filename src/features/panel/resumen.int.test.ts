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
    numeroDocumento: `09${ticket.slice(1)}45678`,
    nombreCliente: 'Cliente',
    celular: '0994166458',
    trajes: [{ descripcion: 'Disfraz', piezas: '1' }],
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
      accion: 'CERRAR',
      ticket: 'A003',
      usuario: 'Ana',
    });
    // Un renglón por sticker: A003 tuvo 5 movimientos (registrar, cobrar, recibir, entregar y cerrar).
    expect(r.movimientos.map((m) => m.ticket)).toEqual(['A003', 'A060', 'A002', 'A001']);
    expect(r.movimientos[0]!.cantidad).toBe(5);
    expect(r.movimientos[1]!.cantidad).toBe(1);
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
