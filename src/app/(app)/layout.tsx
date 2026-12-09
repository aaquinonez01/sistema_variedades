import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { nombreDeRol, puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';
import { AtajosGlobales } from './atajos-globales';
import { BotonSalir } from './boton-salir';
import { Navegacion, type ClaveNavegacion } from './navegacion';

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-3 px-1">
      <span className="text-marca relative grid size-10 place-items-center rounded-xl bg-white font-mono text-sm font-bold shadow-sm">
        RG
        <span
          aria-hidden
          className="bg-lateral absolute top-1/2 -left-1.5 size-3 -translate-y-1/2 rounded-full"
        />
        <span
          aria-hidden
          className="bg-lateral absolute top-1/2 -right-1.5 size-3 -translate-y-1/2 rounded-full"
        />
      </span>
      <span className="hidden leading-tight sm:block">
        <span className="font-titulo block text-[15px] font-bold text-white">
          Registro de Garantías
        </span>
        <span className="block text-xs text-white/45">Alquiler de disfraces</span>
      </span>
    </Link>
  );
}

async function BarraLateral() {
  const u = await usuarioActualORedirigir();
  const secciones: ClaveNavegacion[] = ['panel'];
  if (puede(u.rol, 'crearRegistro')) secciones.push('cargar');
  if (puede(u.rol, 'buscar')) secciones.push('buscar');
  if (puede(u.rol, 'verReportes')) secciones.push('reportes');
  if (puede(u.rol, 'gestionarUsuarios')) secciones.push('usuarios');

  return (
    <>
      <div className="flex items-center justify-between gap-4 lg:block lg:space-y-8">
        <Marca />
        <div className="lg:space-y-2">
          <p className="hidden px-3 text-[11px] font-semibold tracking-[0.14em] text-white/35 uppercase lg:block">
            Menú
          </p>
          <Navegacion secciones={secciones} />
        </div>
      </div>
      <div className="mt-auto hidden items-center gap-3 rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 lg:flex">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-bold text-white ring-1 ring-white/25">
          {u.nombre.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold text-white">{u.nombre}</p>
          <p className="truncate text-xs text-white/50">{nombreDeRol[u.rol]}</p>
        </div>
        <BotonSalir />
      </div>
    </>
  );
}

export default function LayoutApp({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <AtajosGlobales />
      <aside className="bg-lateral sticky top-0 z-20 flex flex-col px-4 py-3 lg:h-screen lg:px-5 lg:py-6">
        <Suspense fallback={<div className="h-10" />}>
          <BarraLateral />
        </Suspense>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
