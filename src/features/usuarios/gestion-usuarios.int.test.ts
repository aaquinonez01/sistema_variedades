import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { auth } from '@/lib/auth';
import { NoAutorizado, requerirPermiso } from '@/lib/guardias';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearUsuario } from './crear-usuario';
import {
  cambiarClave,
  desactivarUsuario,
  listarUsuarios,
  reactivarUsuario,
} from './gestion-usuarios';

let admin: string;
let pedro: string;

beforeEach(async () => {
  await limpiarBase();
  admin = (
    await crearUsuario({ usuario: 'admin', nombre: 'Admin', clave: 'clave-admin-1', rol: 'ADMIN' })
  ).id;
  pedro = (
    await crearUsuario({
      usuario: 'pedro',
      nombre: 'Pedro',
      clave: 'clave-pedro-1',
      rol: 'DEVOLUCION',
    })
  ).id;
});
afterAll(() => db.$disconnect());

describe('gestión de usuarios', () => {
  it('lista los usuarios con rol y estado', async () => {
    const lista = await listarUsuarios(db);
    expect(lista.map((u) => [u.usuario, u.rol, u.activo])).toEqual([
      ['admin', 'ADMIN', true],
      ['pedro', 'DEVOLUCION', true],
    ]);
  });

  it('desactivar cierra sus sesiones y bloquea su próxima acción', async () => {
    await auth.api.signInUsername({ body: { username: 'pedro', password: 'clave-pedro-1' } });
    expect(await db.session.count({ where: { userId: pedro } })).toBe(1);

    await desactivarUsuario(pedro, admin, db);

    expect(await db.session.count({ where: { userId: pedro } })).toBe(0);
    await expect(
      requerirPermiso('buscar', async () => ({ userId: pedro }), db),
    ).rejects.toBeInstanceOf(NoAutorizado);
    await expect(
      auth.api.signInUsername({ body: { username: 'pedro', password: 'clave-pedro-1' } }),
    ).rejects.toThrow();
  });

  it('nadie puede desactivarse a sí mismo', async () => {
    await expect(desactivarUsuario(admin, admin, db)).rejects.toThrow(
      'No puedes desactivar tu propio usuario',
    );
  });

  it('reactivar le devuelve el acceso', async () => {
    await desactivarUsuario(pedro, admin, db);
    await reactivarUsuario(pedro, admin, db);
    await expect(
      requerirPermiso('buscar', async () => ({ userId: pedro }), db),
    ).resolves.toMatchObject({ rol: 'DEVOLUCION' });
  });

  it('un empleado no puede cambiarse el nombre de usuario', async () => {
    const r = await auth.api.signInUsername({
      body: { username: 'pedro', password: 'clave-pedro-1' },
      returnHeaders: true,
    });
    const cookie = r.headers.get('set-cookie') ?? '';
    await expect(
      auth.api.updateUser({ body: { username: 'otro' }, headers: new Headers({ cookie }) }),
    ).rejects.toThrow();
    expect((await db.user.findUniqueOrThrow({ where: { id: pedro } })).username).toBe('pedro');
  });
});

describe('cambiar la clave de quien la olvidó', () => {
  const entrar = (password: string) =>
    auth.api.signInUsername({ body: { username: 'pedro', password } });

  it('entra con la clave nueva, ya no con la vieja, y se cierran sus sesiones', async () => {
    await entrar('clave-pedro-1');
    expect(await db.session.count({ where: { userId: pedro } })).toBe(1);

    await cambiarClave(pedro, 'clave-nueva-9', admin, db);

    expect(await db.session.count({ where: { userId: pedro } })).toBe(0);
    await expect(entrar('clave-pedro-1')).rejects.toThrow();
    expect((await entrar('clave-nueva-9')).user.id).toBe(pedro);
  });

  it('exige una clave de al menos 8 caracteres', async () => {
    await expect(cambiarClave(pedro, 'corta', admin, db)).rejects.toThrow(
      'La clave debe tener entre 8 y 128 caracteres',
    );
  });

  it('el administrador no cambia su propia clave desde aquí', async () => {
    await expect(cambiarClave(admin, 'clave-nueva-9', admin, db)).rejects.toThrow(
      'Tu propia clave no se cambia desde aquí',
    );
  });
});
