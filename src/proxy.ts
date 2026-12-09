import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import { esRutaPublica } from '@/lib/rutas-publicas';

// Redirección rápida al login si no hay cookie de sesión.
// La verificación real (usuario activo y rol) la hace requerirPermiso en el servidor.
export function proxy(request: NextRequest) {
  if (esRutaPublica(request.nextUrl.pathname) || getSessionCookie(request)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  // Todo menos los recursos internos de Next; el resto lo decide esRutaPublica.
  matcher: ['/((?!_next/static|_next/image).*)'],
};
