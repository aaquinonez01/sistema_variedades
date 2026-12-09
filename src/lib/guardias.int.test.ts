import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { NoAutorizado, requerirPermiso } from './guardias';

async function crearUsuario(rol: string, banned = false) {
  return db.user.create({
    data: {
      id: `u-${rol}-${banned}`,
      name: rol,
      email: `${rol.toLowerCase()}-${banned}@usuarios.local`,
      username: `${rol.toLowerCase()}${banned ? 'x' : ''}`,
      role: rol,
      banned,
    },
  });
}

const sesionDe = (userId: string | null) => async () => (userId ? { userId } : null);

beforeEach(limpiarBase);
afterAll(() => db.$disconnect());

describe('requerirPermiso', () => {
  it('sin sesión lanza NoAutorizado', async () => {
    await expect(requerirPermiso('buscar', sesionDe(null), db)).rejects.toBeInstanceOf(
      NoAutorizado,
    );
  });

  it('rol sin permiso lanza NoAutorizado', async () => {
    const u = await crearUsuario('ALQUILER');
    await expect(requerirPermiso('marcarRetirado', sesionDe(u.id), db)).rejects.toBeInstanceOf(
      NoAutorizado,
    );
  });

  it('usuario desactivado con sesión abierta lanza NoAutorizado', async () => {
    const u = await crearUsuario('ADMIN', true);
    await expect(requerirPermiso('buscar', sesionDe(u.id), db)).rejects.toBeInstanceOf(
      NoAutorizado,
    );
  });

  it('rol desconocido lanza NoAutorizado', async () => {
    const u = await crearUsuario('INVITADO');
    await expect(requerirPermiso('buscar', sesionDe(u.id), db)).rejects.toBeInstanceOf(
      NoAutorizado,
    );
  });

  it('rol con permiso devuelve usuarioId y rol', async () => {
    const u = await crearUsuario('DEVOLUCION');
    await expect(requerirPermiso('marcarRetirado', sesionDe(u.id), db)).resolves.toEqual({
      usuarioId: u.id,
      rol: 'DEVOLUCION',
    });
  });
});
