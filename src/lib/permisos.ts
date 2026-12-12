export const ROLES = ['ALQUILER', 'DEVOLUCION', 'ADMIN'] as const;
export type Rol = (typeof ROLES)[number];

export type Accion =
  | 'crearRegistro'
  | 'buscar'
  | 'pasarARetiro'
  | 'modificarRegistro'
  | 'cobrarSaldo'
  | 'cambiarGarantia'
  | 'marcarRetirado'
  | 'eliminarRegistro'
  | 'verReportes'
  | 'gestionarUsuarios'
  | 'verAuditoria';

// Spec §6.3. El administrador puede todo.
const permisosPorRol: Record<Exclude<Rol, 'ADMIN'>, ReadonlySet<Accion>> = {
  // Ambos corrigen stickers con el documento guardado (decisión del 12/12/2026: errores al
  // escribir, o el cliente que pide su cédula y deja otra garantía). Ver puedeModificar.
  ALQUILER: new Set(['crearRegistro', 'buscar', 'pasarARetiro', 'modificarRegistro']),
  DEVOLUCION: new Set([
    'buscar',
    'modificarRegistro',
    'cobrarSaldo',
    'cambiarGarantia',
    'marcarRetirado',
  ]),
};

export function esRol(valor: unknown): valor is Rol {
  return typeof valor === 'string' && (ROLES as readonly string[]).includes(valor);
}

export function puede(rol: Rol, accion: Accion): boolean {
  if (rol === 'ADMIN') return true;
  return permisosPorRol[rol]?.has(accion) ?? false;
}

export const nombreDeRol: Record<Rol, string> = {
  ALQUILER: 'Empleado de alquiler',
  DEVOLUCION: 'Empleado de devolución',
  ADMIN: 'Administrador',
};
