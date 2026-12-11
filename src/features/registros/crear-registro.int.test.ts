import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearRegistro, ultimoTicketAlquiler } from './crear-registro';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro } from './esquemas';

const datos = esquemaNuevoRegistro.parse({
  ticketAlquiler: 'A045',
  tipoGarantia: 'CEDULA',
  numeroDocumento: '0912345678',
  nombreCliente: 'Jean Vivanco',
  celular: '0994166458',
  descripcionAlquiler: 'Traje de galleta',
  numeroPrendas: '3',
  valorTotal: '20',
  valorRecibido: '10',
  fechaAlquiler: '2026-12-08',
  esApartado: false,
});

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: { id: 'u1', name: 'Ana', email: 'ana@usuarios.local', role: 'ALQUILER' },
  });
});
afterAll(() => db.$disconnect());

describe('crearRegistro', () => {
  it('guarda el registro y deja constancia en la bitácora', async () => {
    const r = await crearRegistro(datos, 'u1', db);
    expect(r.ticketAlquiler).toBe('A045');
    const bitacora = await db.bitacora.findMany({ where: { registroId: r.id } });
    expect(bitacora).toHaveLength(1);
    expect(bitacora[0]).toMatchObject({ accion: 'CREAR', usuarioId: 'u1' });
  });

  it('avisa con un mensaje claro si el ticket ya tiene un documento guardado', async () => {
    await crearRegistro(datos, 'u1', db);
    const intento = crearRegistro(datos, 'u1', db);
    await expect(intento).rejects.toBeInstanceOf(ErrorDeNegocio);
    await expect(intento).rejects.toThrow('Ya hay un documento guardado con el ticket A045');
    expect(await db.bitacora.count()).toBe(1);
  });

  it('ultimoTicketAlquiler devuelve el último registrado', async () => {
    expect(await ultimoTicketAlquiler(db)).toBeNull();
    await crearRegistro(datos, 'u1', db);
    await crearRegistro({ ...datos, ticketAlquiler: 'A046' }, 'u1', db);
    expect(await ultimoTicketAlquiler(db)).toBe('A046');
  });
});
