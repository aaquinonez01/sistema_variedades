import 'dotenv/config';
import { crearUsuario } from '@/features/usuarios/crear-usuario';
import { prisma } from '@/lib/db';

// Crea el administrador inicial si no existe (ADMIN_USUARIO / ADMIN_CLAVE en .env).
async function main() {
  const usuario = process.env.ADMIN_USUARIO;
  const clave = process.env.ADMIN_CLAVE;
  if (!usuario || !clave) throw new Error('Definir ADMIN_USUARIO y ADMIN_CLAVE en .env');

  const existe = await prisma.user.findUnique({
    where: { username: usuario.trim().toLowerCase() },
  });
  if (existe) {
    console.log(`El administrador "${usuario}" ya existe.`);
    return;
  }
  await crearUsuario({ usuario, nombre: 'Administrador', clave, rol: 'ADMIN' });
  console.log(`Administrador "${usuario}" creado.`);
}

main().finally(() => prisma.$disconnect());
