export const ROLES = ['ALQUILER', 'DEVOLUCION', 'ADMIN'] as const;
export type Rol = (typeof ROLES)[number];

export type Accion =
  | 'crearRegistro'
  | 'buscar'
  | 'pasarARetiro'
  | 'corregirPropioDelDia'
  | 'modificarRegistro'
  | 'cobrarSaldo'
  | 'cambiarGarantia'
  | 'marcarRetirado'
  | 'eliminarRegistro'
  | 'verReportes'
  | 'gestionarUsuarios';

// Spec §6.3. El administrador puede todo.
const permisosPorRol: Record<Exclude<Rol, 'ADMIN'>, ReadonlySet<Accion>> = {
  ALQUILER: new Set(['crearRegistro', 'buscar', 'pasarARetiro', 'corregirPropioDelDia']),
  // Devolución no corrige datos (decisión del 11/12/2026): solo cobra, cambia garantía y entrega.
  DEVOLUCION: new Set([
    'buscar',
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
