import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';

// Redirección rápida al login si no hay cookie de sesión.
// La verificación real (usuario activo y rol) la hace requerirPermiso en el servidor.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const login = new URL('/login', request.url);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!login|api/auth|api/salud|catalogo|_next|favicon.ico).*)'],
};
