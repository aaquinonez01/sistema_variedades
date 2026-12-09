import { Suspense } from 'react';
import { Atajo } from '@/components/ui/atajo';
import { puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

type Acceso = { titulo: string; descripcion: string; atajo: string; destacado?: boolean };

async function Accesos() {
  const { nombre, rol } = await usuarioActualORedirigir();
  const accesos: Acceso[] = [];
  if (puede(rol, 'crearRegistro'))
    accesos.push({
      titulo: 'Cargar stickers',
      descripcion: 'Pasa los stickers del día, uno tras otro, solo con el teclado.',
      atajo: 'N',
      destacado: rol === 'ALQUILER',
    });
  if (puede(rol, 'buscar'))
    accesos.push({
      titulo: 'Buscar',
      descripcion: 'Encuentra un registro por ticket A o R, nombre o cédula.',
      atajo: '/',
      destacado: rol === 'DEVOLUCION',
    });
  if (puede(rol, 'verReportes'))
    accesos.push({
      titulo: 'Reportes',
      descripcion: 'Documentos guardados y clientes a los que hay que llamar.',
      atajo: 'R',
    });
  if (puede(rol, 'gestionarUsuarios'))
    accesos.push({
      titulo: 'Usuarios',
      descripcion: 'Crea usuarios, asigna roles y desactiva accesos.',
      atajo: 'U',
    });

  return (
    <>
      <div className="mb-10 space-y-1">
        <p className="text-tinta-suave">Hola, {nombre.split(' ')[0]}</p>
        <h1 className="text-4xl font-bold">¿Qué vamos a hacer?</h1>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2">
        {accesos.map((a) => (
          <li key={a.titulo}>
            <div
              className={
                a.destacado
                  ? 'bg-marca shadow-elevado h-full rounded-2xl p-6 text-white'
                  : 'bg-superficie shadow-ticket h-full rounded-2xl p-6'
              }
            >
              <div className="flex items-start justify-between">
                <h2 className="text-xl font-semibold">{a.titulo}</h2>
                <Atajo tecla={a.atajo} />
              </div>
              <p className={a.destacado ? 'mt-2 text-white/80' : 'text-tinta-suave mt-2'}>
                {a.descripcion}
              </p>
              <p
                className={
                  a.destacado ? 'mt-6 text-sm text-white/60' : 'text-tinta-tenue mt-6 text-sm'
                }
              >
                Disponible en la Entrega 1
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Inicio() {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-40 animate-pulse rounded-2xl" />}>
      <Accesos />
    </Suspense>
  );
}
