import { randomUUID } from 'node:crypto';
import { auth, correoInterno } from '@/lib/auth';
import { prisma } from '@/lib/db';
import type { Rol } from '@/lib/permisos';

// Mismas reglas que aplica el plugin username de Better Auth al iniciar sesión:
// si no coinciden, se crearía un usuario que nunca podría entrar.
const USUARIO_VALIDO = /^[a-zA-Z0-9_.]{3,30}$/;
const CLAVE_MIN = 8;
const CLAVE_MAX = 128;

export type NuevoUsuario = { usuario: string; nombre: string; clave: string; rol: Rol };

/**
 * Crea un usuario interno con clave (sin registro público). Usa el hasher de Better Auth
 * para que el inicio de sesión normal funcione.
 */
export async function crearUsuario({ usuario, nombre, clave, rol }: NuevoUsuario) {
  const username = usuario.trim().toLowerCase();
  if (!USUARIO_VALIDO.test(username)) {
    throw new Error(
      'El usuario debe tener de 3 a 30 caracteres: letras sin tilde, números, punto o guion bajo',
    );
  }
  if (clave.length < CLAVE_MIN || clave.length > CLAVE_MAX) {
    throw new Error(`La clave debe tener entre ${CLAVE_MIN} y ${CLAVE_MAX} caracteres`);
  }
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
