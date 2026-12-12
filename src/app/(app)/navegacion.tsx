'use client';

import { clsx } from 'clsx';
import {
  BarChart3,
  FilePlus2,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type ClaveNavegacion = 'panel' | 'cargar' | 'buscar' | 'reportes' | 'usuarios' | 'auditoria';

const ITEMS: Record<
  ClaveNavegacion,
  { texto: string; href: string; icono: LucideIcon; atajo?: string; pronto?: boolean }
> = {
  panel: { texto: 'Panel', href: '/', icono: LayoutDashboard },
  cargar: { texto: 'Cargar stickers', href: '/registros/nuevo', icono: FilePlus2, atajo: 'N' },
  buscar: { texto: 'Buscar', href: '/buscar', icono: Search, atajo: '/' },
  reportes: { texto: 'Reportes', href: '#', icono: BarChart3, pronto: true },
  usuarios: { texto: 'Usuarios', href: '/usuarios', icono: Users, atajo: 'U' },
  auditoria: { texto: 'Auditoría', href: '/auditoria', icono: ShieldCheck, atajo: 'A' },
};

function estaActivo(ruta: string, href: string) {
  if (href === '/') return ruta === '/';
  if (href === '/buscar')
    return (
      ruta.startsWith('/buscar') ||
      (ruta.startsWith('/registros/') && !ruta.startsWith('/registros/nuevo'))
    );
  return ruta.startsWith(href);
}

/** Navegación principal. Recibe solo las secciones que el rol puede ver. */
export function Navegacion({ secciones }: { secciones: ClaveNavegacion[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="flex gap-1 lg:flex-col">
      {secciones.map((clave) => {
        const item = ITEMS[clave];
        const activo = !item.pronto && estaActivo(ruta, item.href);
        const contenido = (
          <>
            <item.icono aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />
            <span className="hidden flex-1 sm:inline">{item.texto}</span>
            {item.pronto ? (
              <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase lg:inline">
                Pronto
              </span>
            ) : item.atajo ? (
              <kbd className="hidden rounded border border-white/15 px-1.5 font-mono text-[10px] text-white/50 lg:inline">
                {item.atajo}
              </kbd>
            ) : null}
          </>
        );
        const clase = clsx(
          'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
          activo
            ? 'bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r-full before:bg-white lg:before:-left-4'
            : 'text-white/70 hover:bg-white/[0.07] hover:text-white',
          item.pronto && 'cursor-not-allowed opacity-45 hover:bg-transparent hover:text-white/65',
        );
        return item.pronto ? (
          <span key={clave} className={clase} aria-disabled title="Llega en la Entrega 2">
            {contenido}
          </span>
        ) : (
          <Link
            key={clave}
            href={item.href}
            className={clase}
            aria-current={activo ? 'page' : undefined}
          >
            {contenido}
          </Link>
        );
      })}
    </nav>
  );
}
