import { describe, expect, it } from 'vitest';
import { esRutaPublica } from './rutas-publicas';

describe('esRutaPublica', () => {
  it.each([
    '/login',
    '/api/auth/sign-in/username',
    '/api/salud',
    '/catalogo',
    '/robots.txt',
    '/favicon.ico',
    '/logo.png',
  ])('%s es pública', (ruta) => expect(esRutaPublica(ruta)).toBe(true));

  it.each([
    '/',
    '/loginx',
    '/api/saludable',
    '/api/authz/x',
    '/catalogox',
    '/buscar',
    '/registros/1',
  ])('%s requiere sesión', (ruta) => expect(esRutaPublica(ruta)).toBe(false));
});
