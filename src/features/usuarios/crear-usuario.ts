import { randomUUID } from 'node:crypto';
import { datosAuditoria } from '@/features/auditoria/registrar';
import { auth, correoInterno } from '@/lib/auth';
import { prisma } from '@/lib/db';
import type { Rol } from '@/lib/permisos';

// Mismas reglas que aplica el plugin username de Better Auth al iniciar sesión:
// si no coinciden, se crearía un usuario que nunca podría entrar.
const USUARIO_VALIDO = /^[a-zA-Z0-9_.]{3,30}$/;
export const CLAVE_MIN = 8;
export const CLAVE_MAX = 128;

/** Misma regla al crear y al cambiar la clave. */
export function validarClave(clave: string) {
  if (clave.length < CLAVE_MIN || clave.length > CLAVE_MAX) {
    throw new Error(`La clave debe tener entre ${CLAVE_MIN} y ${CLAVE_MAX} caracteres`);
  }
}

export type NuevoUsuario = { usuario: string; nombre: string; clave: string; rol: Rol };

/**
 * Crea un usuario interno con clave (sin registro público). Usa el hasher de Better Auth
 * para que el inicio de sesión normal funcione.
 * @param porUsuarioId quién lo crea (para la auditoría); sin él, lo creó el sistema (semilla).
 */
export async function crearUsuario(
  { usuario, nombre, clave, rol }: NuevoUsuario,
  porUsuarioId: string | null = null,
) {
  const username = usuario.trim().toLowerCase();
  if (!USUARIO_VALIDO.test(username)) {
    throw new Error(
      'El usuario debe tener de 3 a 30 caracteres: letras sin tilde, números, punto o guion bajo',
    );
  }
  validarClave(clave);
  if (await prisma.user.findUnique({ where: { username } })) {
    throw new Error('Ese nombre de usuario ya existe');
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(clave);
  const id = randomUUID();

  const [creado] = await prisma.$transaction([
    prisma.user.create({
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
    }),
    prisma.bitacora.create({
      data: datosAuditoria({
        modulo: 'USUARIOS',
        accion: 'CREAR_USUARIO',
        usuarioId: porUsuarioId,
        entidadId: id,
        despues: { nombre: nombre.trim(), usuario: username, rol },
      }),
    }),
  ]);
  return creado;
}
