// Rutas que se abren sin sesión. Coincidencia exacta o por segmento completo:
// "/login" sí, "/loginx" no.
const PUBLICAS = ['/login', '/api/auth', '/api/salud', '/catalogo'];
const ARCHIVO_ESTATICO = /\.(?:ico|png|jpe?g|svg|webp|txt|xml|webmanifest)$/i;

export function esRutaPublica(ruta: string): boolean {
  if (ARCHIVO_ESTATICO.test(ruta)) return true;
  return PUBLICAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));
}
