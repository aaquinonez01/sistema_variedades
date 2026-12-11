import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { admin, username } from 'better-auth/plugins';
import { prisma } from '@/lib/db';
import { ac, rolesAuth } from '@/lib/auth-roles';

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    // Sin registro público: solo el administrador crea usuarios.
    disableSignUp: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 12, // una jornada
    updateAge: 60 * 60,
  },
  plugins: [
    // Nadie cambia su propio usuario: la auditoría y el soporte se apoyan en él.
    username({ minUsernameLength: 3, maxUsernameLength: 30, immutableUsername: true }),
    admin({ ac, roles: rolesAuth, defaultRole: 'ALQUILER', adminRoles: ['ADMIN'] }),
    nextCookies(),
  ],
});

/** Correo interno para usuarios sin email (Better Auth lo exige). */
export function correoInterno(usuario: string): string {
  return `${usuario.toLowerCase()}@usuarios.local`;
}
