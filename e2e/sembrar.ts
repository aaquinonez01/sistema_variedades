import { crearUsuario } from '@/features/usuarios/crear-usuario';
import { prisma } from '@/lib/db';
import { USUARIOS } from './usuarios';

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Bitacora", "Traje", "Registro", "Garantia", "Grupo", "session", "account", "user" RESTART IDENTITY CASCADE',
  );
  for (const u of Object.values(USUARIOS)) await crearUsuario(u);
}

main().finally(() => prisma.$disconnect());
