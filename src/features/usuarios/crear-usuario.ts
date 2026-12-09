import { randomUUID } from 'node:crypto';
import { auth, correoInterno } from '@/lib/auth';
import { prisma } from '@/lib/db';
import type { Rol } from '@/lib/permisos';

export type NuevoUsuario = { usuario: string; nombre: string; clave: string; rol: Rol };

/**
 * Crea un usuario interno con clave (sin registro público). Usa el hasher de Better Auth
 * para que el inicio de sesión normal funcione.
 */
export async function crearUsuario({ usuario, nombre, clave, rol }: NuevoUsuario) {
  const username = usuario.trim().toLowerCase();
  if (clave.length < 8) throw new Error('La clave debe tener al menos 8 caracteres');
  if (await prisma.user.findUnique({ where: { username } })) {
    throw new Error('Ese nombre de usuario ya existe');
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(clave);
  const id = randomUUID();

  return prisma.user.create({
    data: {
      id,
      name: nombre.trim(),
      email: correoInterno(username),
      emailVerified: true,
      username,
      displayUsername: usuario.trim(),
      role: rol,
      accounts: {
        create: { id: randomUUID(), accountId: id, providerId: 'credential', password: hash },
      },
    },
  });
}
