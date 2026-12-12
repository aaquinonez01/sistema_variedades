import { puede, type Rol } from '@/lib/permisos';

/**
 * El administrador modifica cualquier registro. Alquiler y devolución corrigen un sticker
 * mientras su documento siga guardado: un error al escribirlo, o el cliente que pide su cédula
 * y deja otra garantía. Una vez entregado, el registro queda cerrado salvo para el administrador.
 * Cada cambio queda en el historial con el nombre de quien lo hizo.
 */
export function puedeModificar(
  usuario: { id: string; rol: Rol },
  registro: { estadoDocumento: 'GUARDADO' | 'RETIRADO' },
): boolean {
  if (usuario.rol === 'ADMIN') return true;
  return puede(usuario.rol, 'modificarRegistro') && registro.estadoDocumento === 'GUARDADO';
}
