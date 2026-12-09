import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { usuarioActualORedirigir } from '@/lib/sesion';
import { nombreDeRol } from '@/lib/permisos';
import { AtajosGlobales } from './atajos-globales';
import { BotonSalir } from './boton-salir';

async function UsuarioEnBarra() {
  const usuario = await usuarioActualORedirigir();
  return (
    <div className="flex items-center gap-3">
      <div className="text-right leading-tight">
        <p className="text-sm font-semibold">{usuario.nombre}</p>
        <p className="text-tinta-tenue text-xs">{nombreDeRol[usuario.rol]}</p>
      </div>
      <span className="bg-marca-suave text-marca grid size-9 place-items-center rounded-full text-sm font-bold">
        {usuario.nombre.charAt(0).toUpperCase()}
      </span>
      <BotonSalir />
    </div>
  );
}

export default function LayoutApp({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <AtajosGlobales />
      <header className="border-borde bg-superficie/80 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="bg-marca grid size-8 place-items-center rounded-lg font-mono text-xs font-bold text-white">
              RG
            </span>
            <span className="font-titulo text-lg font-bold">Registro de Garantías</span>
          </Link>
          <Suspense fallback={<div className="bg-papel-hondo h-9 w-48 animate-pulse rounded-lg" />}>
            <UsuarioEnBarra />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
    </div>
  );
}
