import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { auth } from '@/lib/auth';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearUsuario } from './crear-usuario';

beforeEach(limpiarBase);
afterAll(() => db.$disconnect());

describe('crearUsuario', () => {
  it('crea un usuario que puede iniciar sesión con su usuario y clave', async () => {
    await crearUsuario({
      usuario: 'Recepcion1',
      nombre: 'Ana',
      clave: 'clave-segura-1',
      rol: 'ALQUILER',
    });
    const r = await auth.api.signInUsername({
      body: { username: 'recepcion1', password: 'clave-segura-1' },
    });
    expect(r?.user.name).toBe('Ana');
    const u = await db.user.findUnique({ where: { username: 'recepcion1' } });
    expect(u?.role).toBe('ALQUILER');
  });

  it('rechaza una clave incorrecta', async () => {
    await crearUsuario({
      usuario: 'caja',
      nombre: 'Luis',
      clave: 'clave-segura-1',
      rol: 'DEVOLUCION',
    });
    await expect(
      auth.api.signInUsername({ body: { username: 'caja', password: 'otra-clave' } }),
    ).rejects.toThrow();
  });

  it('no permite dos usuarios con el mismo nombre de usuario', async () => {
    await crearUsuario({
      usuario: 'caja',
      nombre: 'Luis',
      clave: 'clave-segura-1',
      rol: 'DEVOLUCION',
    });
    await expect(
      crearUsuario({ usuario: 'CAJA', nombre: 'Otro', clave: 'clave-segura-2', rol: 'ALQUILER' }),
    ).rejects.toThrow('Ese nombre de usuario ya existe');
  });

  it('exige una clave de al menos 8 caracteres', async () => {
    await expect(
      crearUsuario({ usuario: 'corto', nombre: 'X', clave: '123', rol: 'ALQUILER' }),
    ).rejects.toThrow('La clave debe tener entre 8 y 128 caracteres');
  });

  it('rechaza nombres de usuario que luego no podrían iniciar sesión', async () => {
    for (const usuario of ['juan perez', 'josé', 'ab', 'x'.repeat(31)]) {
      await expect(
        crearUsuario({ usuario, nombre: 'X', clave: 'clave-segura-1', rol: 'ALQUILER' }),
      ).rejects.toThrow(
        'El usuario debe tener de 3 a 30 caracteres: letras sin tilde, números, punto o guion bajo',
      );
    }
  });

  it('rechaza claves de más de 128 caracteres', async () => {
    await expect(
      crearUsuario({ usuario: 'largo', nombre: 'X', clave: 'a'.repeat(129), rol: 'ALQUILER' }),
    ).rejects.toThrow('La clave debe tener entre 8 y 128 caracteres');
  });
});
