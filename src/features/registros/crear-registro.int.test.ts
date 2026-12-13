import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearRegistro, ultimoTicketAlquiler } from './crear-registro';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro } from './esquemas';
import { modificarRegistro } from './modificar-registro';

const datos = esquemaNuevoRegistro.parse({
  ticketAlquiler: 'A045',
  tipoGarantia: 'CEDULA',
  numeroDocumento: '0912345678',
  nombreCliente: 'Jean Vivanco',
  celular: '0994166458',
  trajes: [{ descripcion: 'Traje de galleta', piezas: '3' }],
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

describe('garantía en dinero', () => {
  const conDinero = esquemaNuevoRegistro.parse({
    ...datos,
    ticketAlquiler: 'A050',
    tipoGarantia: 'DINERO',
    numeroDocumento: '',
    montoGarantia: '20',
  });

  it('guarda cuánto dinero dejó y no lleva número de documento', async () => {
    const { id } = await crearRegistro(conDinero, 'u1', db);
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { garantia: true } });
    expect(r.garantia?.tipo).toBe('DINERO');
    expect(Number(r.garantia?.monto)).toBe(20);
    expect(r.garantia?.numeroDocumento).toBeNull();
  });

  it('si pide su cédula y deja dinero, se cambia la garantía y se borra el número', async () => {
    const { id } = await crearRegistro(datos, 'u1', db);
    await modificarRegistro(id, { tipoGarantia: 'DINERO', montoGarantia: '15' }, 'u1', db);
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { garantia: true } });
    expect(r.garantia).toMatchObject({ tipo: 'DINERO', numeroDocumento: null });
    expect(Number(r.garantia?.monto)).toBe(15);
  });
});
