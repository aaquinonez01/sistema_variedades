'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const RUTAS: Record<string, string> = {
  n: '/registros/nuevo',
  '/': '/buscar',
  u: '/usuarios',
  a: '/auditoria',
};

/** Atajos de una tecla (N, /, U, A) cuando no se está escribiendo en un campo. */
export function AtajosGlobales() {
  const router = useRouter();
  useEffect(() => {
    function alPresionar(evento: KeyboardEvent) {
      const destino = evento.target as HTMLElement | null;
      const escribiendo =
        destino?.closest('input, textarea, select, [contenteditable="true"]') !== null;
      if (escribiendo || evento.ctrlKey || evento.metaKey || evento.altKey) return;
      const ruta = RUTAS[evento.key.toLowerCase()];
      if (ruta) {
        evento.preventDefault();
        router.push(ruta);
      }
    }
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [router]);
  return null;
}
