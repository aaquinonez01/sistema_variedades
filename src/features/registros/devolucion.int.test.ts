import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { cobrarSaldo } from './cobrar-saldo';
import { crearRegistro } from './crear-registro';
import { ErrorDeNegocio } from './errores';
import { esquemaNuevoRegistro } from './esquemas';
import { marcarRetirado } from './marcar-retirado';
import { modificarRegistro } from './modificar-registro';
import { obtenerRegistro } from './obtener-registro';

let id: number;

beforeEach(async () => {
  await limpiarBase();
  await db.user.createMany({
    data: [
      { id: 'ana', name: 'Ana Morales', email: 'ana@usuarios.local', role: 'ALQUILER' },
      { id: 'luis', name: 'Luis Peña', email: 'luis@usuarios.local', role: 'DEVOLUCION' },
    ],
  });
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
  ({ id } = await crearRegistro(datos, 'ana', db));
});
afterAll(() => db.$disconnect());

describe('obtenerRegistro', () => {
  it('devuelve saldo, grupo y la bitácora con el nombre de quien hizo cada cambio', async () => {
    const r = await obtenerRegistro(id, db);
    expect(r).toMatchObject({
      saldo: 10,
      caja: { desde: 1, hasta: 50 },
      numeroPrendas: 3,
      grupo: null,
    });
    expect(r?.bitacora[0]).toMatchObject({ accion: 'CREAR', usuario: 'Ana Morales' });
  });

  it('no devuelve registros eliminados', async () => {
    await db.registro.update({ where: { id }, data: { deletedAt: new Date() } });
    expect(await obtenerRegistro(id, db)).toBeNull();
  });
});

describe('cobrarSaldo', () => {
  it('suma el cobro y deja el saldo en cero', async () => {
    await cobrarSaldo(id, 10, 'luis', db);
    expect((await obtenerRegistro(id, db))?.saldo).toBe(0);
    expect(await db.bitacora.count({ where: { registroId: id, accion: 'COBRAR' } })).toBe(1);
  });

  it('no deja cobrar más que el saldo', async () => {
    await expect(cobrarSaldo(id, 15, 'luis', db)).rejects.toThrow(
      'El cobro no puede superar el saldo de $10.00',
    );
  });

  it('no deja cobrar cero o negativo', async () => {
    await expect(cobrarSaldo(id, 0, 'luis', db)).rejects.toBeInstanceOf(ErrorDeNegocio);
  });
});

describe('marcarRetirado', () => {
  it('no deja entregar el documento con saldo pendiente', async () => {
    await expect(marcarRetirado(id, 'luis', db)).rejects.toThrow(
      'Primero cobra el saldo pendiente de $10.00',
    );
  });

  it('con saldo en cero pasa a RETIRADO, etapa DEVOLUCION y guarda la fecha', async () => {
    await cobrarSaldo(id, 10, 'luis', db);
    await marcarRetirado(id, 'luis', db);
    const r = await db.registro.findUniqueOrThrow({ where: { id } });
    expect(r.estadoDocumento).toBe('RETIRADO');
    expect(r.etapa).toBe('DEVOLUCION');
    expect(r.fechaRetiroDocumento).toBeInstanceOf(Date);
    expect(r.updatedById).toBe('luis');
  });

  it('un doble envío no repite el retiro ni cambia la fecha', async () => {
    await cobrarSaldo(id, 10, 'luis', db);
    const resultados = await Promise.allSettled([
      marcarRetirado(id, 'luis', db),
      marcarRetirado(id, 'luis', db),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await db.bitacora.count({ where: { registroId: id, accion: 'CERRAR' } })).toBe(1);
    const fecha = (await db.registro.findUniqueOrThrow({ where: { id } })).fechaRetiroDocumento;
    await expect(marcarRetirado(id, 'luis', db)).rejects.toThrow('Este documento ya fue retirado');
    expect((await db.registro.findUniqueOrThrow({ where: { id } })).fechaRetiroDocumento).toEqual(
      fecha,
    );
  });
});

describe('modificarRegistro', () => {
  it('cambia los datos y guarda el antes y el después en la bitácora', async () => {
    await modificarRegistro(
      id,
      { nombreCliente: 'Jean P. Vivanco', tipoGarantia: 'LICENCIA', numeroDocumento: 'L-123' },
      'luis',
      db,
    );
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { garantia: true } });
    expect(r.nombreCliente).toBe('Jean P. Vivanco');
    expect(r.garantia?.tipo).toBe('LICENCIA');
    const b = await db.bitacora.findFirstOrThrow({
      where: { registroId: id, accion: 'MODIFICAR' },
    });
    expect(b.cambios).toEqual({
      antes: {
        nombreCliente: 'Jean Vivanco',
        tipoGarantia: 'CEDULA',
        numeroDocumento: '0912345678',
      },
      despues: {
        nombreCliente: 'Jean P. Vivanco',
        tipoGarantia: 'LICENCIA',
        numeroDocumento: 'L-123',
      },
    });
  });

  it('valida igual que al crear', async () => {
    await expect(modificarRegistro(id, { valorRecibido: 50 }, 'luis', db)).rejects.toThrow(
      'Lo recibido no puede ser mayor que el total',
    );
  });

  it('no deshace un cobro hecho por otra persona mientras se editaba (I-1)', async () => {
    const leido = (await db.registro.findUniqueOrThrow({ where: { id } })).updatedAt;
    await cobrarSaldo(id, 10, 'luis', db); // otra persona cobra mientras A edita
    await expect(
      modificarRegistro(id, { celular: '0991111111' }, 'ana', db, { versionLeida: leido }),
    ).rejects.toThrow('Otra persona cambió este registro mientras lo editabas');
    expect(Number((await db.registro.findUniqueOrThrow({ where: { id } })).valorRecibido)).toBe(20);
  });

  it('un documento ya entregado no puede quedar con saldo pendiente (I-1)', async () => {
    await cobrarSaldo(id, 10, 'luis', db);
    await marcarRetirado(id, 'luis', db);
    await expect(modificarRegistro(id, { valorRecibido: 5 }, 'luis', db)).rejects.toThrow(
      'Un documento ya entregado no puede quedar con saldo pendiente',
    );
  });

  it('permite corregir un registro guardado con datos que hoy no pasarían la validación (I-3)', async () => {
    await db.registro.update({ where: { id }, data: { celular: '099-416-6458' } });
    await modificarRegistro(id, { celular: '0994166458' }, 'luis', db);
    expect((await db.registro.findUniqueOrThrow({ where: { id } })).celular).toBe('0994166458');
  });

  it('sin cambios reales no deja bitácora', async () => {
    await modificarRegistro(id, { nombreCliente: 'Jean Vivanco' }, 'luis', db);
    expect(await db.bitacora.count({ where: { registroId: id, accion: 'MODIFICAR' } })).toBe(0);
  });
});
