import { hoyEnEcuador } from '@/lib/fecha';
import { puede, type Rol } from '@/lib/permisos';

/**
 * El administrador modifica cualquier registro; el empleado de alquiler solo corrige lo que
 * él mismo cargó hoy (errores al pasar los stickers). Devolución no modifica datos.
 */
export function puedeModificar(
  usuario: { id: string; rol: Rol },
  registro: { createdById: string; createdAt: Date },
  ahora: Date = new Date(),
): boolean {
  if (puede(usuario.rol, 'modificarRegistro')) return true;
  return (
    puede(usuario.rol, 'corregirPropioDelDia') &&
    registro.createdById === usuario.id &&
    hoyEnEcuador(registro.createdAt) === hoyEnEcuador(ahora)
  );
}
