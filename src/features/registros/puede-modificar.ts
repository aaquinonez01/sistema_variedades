import { hoyEnEcuador } from '@/lib/fecha';
import { puede, type Rol } from '@/lib/permisos';

/**
 * Devolución y administración modifican cualquier registro; el empleado de alquiler solo
 * corrige lo que él mismo cargó hoy (spec §6.3: errores al pasar los stickers).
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
