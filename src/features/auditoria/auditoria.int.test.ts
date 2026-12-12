import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { cobrarSaldo } from '@/features/registros/cobrar-saldo';
import { crearRegistro } from '@/features/registros/crear-registro';
import { esquemaNuevoRegistro } from '@/features/registros/esquemas';
import { modificarRegistro } from '@/features/registros/modificar-registro';
import { crearUsuario } from '@/features/usuarios/crear-usuario';
import {
  cambiarClave,
  desactivarUsuario,
  reactivarUsuario,
} from '@/features/usuarios/gestion-usuarios';
import { auth } from '@/lib/auth';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { paginaDeAuditoria, usuariosConMovimientos } from './consultar';

let admin: string;
let pedro: string;

beforeEach(async () => {
  await limpiarBase();
  admin = (
    await crearUsuario({ usuario: 'admin', nombre: 'Admin', clave: 'clave-admin-1', rol: 'ADMIN' })
  ).id;
  pedro = (
    await crearUsuario(
      { usuario: 'pedro', nombre: 'Pedro', clave: 'clave-pedro-1', rol: 'ALQUILER' },
      admin,
    )
  ).id;
});
afterAll(() => db.$disconnect());

const sticker = esquemaNuevoRegistro.parse({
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
});

describe('auditoría de usuarios', () => {
  it('anota quién creó cada usuario; la semilla queda como el sistema', async () => {
    const filas = await db.bitacora.findMany({ orderBy: { id: 'asc' } });
    expect(filas.map((f) => [f.modulo, f.accion, f.usuarioId, f.entidadId])).toEqual([
      ['USUARIOS', 'CREAR_USUARIO', null, admin],
      ['USUARIOS', 'CREAR_USUARIO', admin, pedro],
    ]);
    expect(filas[1]!.cambios).toEqual({
      antes: null,
      despues: { nombre: 'Pedro', usuario: 'pedro', rol: 'ALQUILER' },
    });
  });

  it('anota desactivar, reactivar y cambiar clave, sin guardar nunca la clave', async () => {
    await desactivarUsuario(pedro, admin, db);
    await reactivarUsuario(pedro, admin, db);
    await cambiarClave(pedro, 'clave-nueva-9', admin, db);
    const filas = await db.bitacora.findMany({
      where: { entidadId: pedro, accion: { not: 'CREAR_USUARIO' } },
      orderBy: { id: 'asc' },
    });
    expect(filas.map((f) => [f.accion, f.usuarioId])).toEqual([
      ['DESACTIVAR_USUARIO', admin],
      ['REACTIVAR_USUARIO', admin],
      ['CAMBIAR_CLAVE', admin],
    ]);
    expect(filas[0]!.cambios).toEqual({ antes: { activo: true }, despues: { activo: false } });
    expect(JSON.stringify(filas[2]!.cambios)).not.toContain('clave-nueva-9');
  });
});

describe('auditoría de accesos', () => {
  it('cada inicio de sesión queda anotado', async () => {
    await auth.api.signInUsername({ body: { username: 'pedro', password: 'clave-pedro-1' } });
    const acceso = await db.bitacora.findFirstOrThrow({ where: { modulo: 'ACCESOS' } });
    expect(acceso).toMatchObject({ accion: 'INICIAR_SESION', usuarioId: pedro, entidadId: pedro });
  });
});

describe('la auditoría no se puede alterar', () => {
  it('rechaza modificar o borrar una fila', async () => {
    const fila = await db.bitacora.findFirstOrThrow();
    await expect(
      db.bitacora.update({ where: { id: fila.id }, data: { accion: 'OTRA' } }),
    ).rejects.toThrow();
    await expect(db.bitacora.delete({ where: { id: fila.id } })).rejects.toThrow();
  });
});

describe('consultar la auditoría', () => {
  it('lista todo del más reciente al más antiguo, con módulo, quién y sobre qué', async () => {
    const { id } = await crearRegistro(sticker, pedro, db);
    await cobrarSaldo(id, 10, pedro, db);
    await modificarRegistro(id, { nombreCliente: 'Jean P. Vivanco' }, admin, db);

    const r = await paginaDeAuditoria({}, db);
    expect(r.total).toBe(5);
    expect(r.filas.map((f) => [f.modulo, f.accion, f.usuario])).toEqual([
      ['STICKERS', 'MODIFICAR', 'Admin'],
      ['STICKERS', 'COBRAR', 'Pedro'],
      ['STICKERS', 'CREAR', 'Pedro'],
      ['USUARIOS', 'CREAR_USUARIO', 'Admin'],
      ['USUARIOS', 'CREAR_USUARIO', 'Sistema'],
    ]);
    expect(r.filas[0]!.objetivo).toMatchObject({ tipo: 'sticker', codigo: 'A045' });
    expect(r.filas[0]!.cambios).toEqual({
      antes: { nombreCliente: 'Jean Vivanco' },
      despues: { nombreCliente: 'Jean P. Vivanco' },
    });
    expect(r.filas[3]!.objetivo).toMatchObject({ tipo: 'usuario', codigo: 'pedro' });
  });

  it('filtra por módulo, por persona y por fechas', async () => {
    await crearRegistro(sticker, pedro, db);
    expect((await paginaDeAuditoria({ modulo: 'STICKERS' }, db)).total).toBe(1);
    expect((await paginaDeAuditoria({ modulo: 'USUARIOS' }, db)).total).toBe(2);
    expect((await paginaDeAuditoria({ usuarioId: pedro }, db)).total).toBe(1);
    expect((await paginaDeAuditoria({ hasta: '2020-01-01' }, db)).total).toBe(0);

    const personas = await usuariosConMovimientos(db);
    expect(personas.map((p) => [p.nombre, p.movimientos])).toEqual([
      ['Admin', 1],
      ['Pedro', 1],
    ]);
  });
});
