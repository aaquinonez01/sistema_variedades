import Image from 'next/image';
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
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-white/20">
        <Image
          src="/marca/isotipo.png"
          alt=""
          width={449}
          height={350}
          className="h-auto w-full"
          priority
        />
      </span>
      <span className="hidden leading-tight sm:block">
        <span className="font-titulo block text-[15px] font-bold tracking-tight text-white">
          Variedades Alejandra
        </span>
        <span className="block text-xs text-white/55">Registro de garantías</span>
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
  if (puede(u.rol, 'verAuditoria')) secciones.push('auditoria');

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
        <span aria-hidden className="franja-marca absolute inset-x-0 top-0 h-1" />
        <Suspense fallback={<div className="h-10" />}>
          <BarraLateral />
        </Suspense>
      </aside>
      <main className="min-w-0 px-5 py-6 sm:px-8 lg:px-10 lg:py-7">
        <div className="mx-auto max-w-[1480px]">{children}</div>
      </main>
    </div>
  );
}
