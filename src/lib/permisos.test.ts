import { describe, expect, it } from 'vitest';
import { puede, type Accion, type Rol } from './permisos';

// Matriz exacta del spec §6.3.
const casos: [Rol, Accion, boolean][] = [
  ['ALQUILER', 'crearRegistro', true],
  ['ALQUILER', 'buscar', true],
  ['ALQUILER', 'pasarARetiro', true],
  ['ALQUILER', 'corregirPropioDelDia', true],
  ['ALQUILER', 'modificarRegistro', false],
  ['ALQUILER', 'cobrarSaldo', false],
  ['ALQUILER', 'cambiarGarantia', false],
  ['ALQUILER', 'marcarRetirado', false],
  ['ALQUILER', 'eliminarRegistro', false],
  ['ALQUILER', 'verReportes', false],
  ['ALQUILER', 'gestionarUsuarios', false],
  ['DEVOLUCION', 'crearRegistro', false],
  ['DEVOLUCION', 'buscar', true],
  ['DEVOLUCION', 'pasarARetiro', false],
  ['DEVOLUCION', 'corregirPropioDelDia', false],
  ['DEVOLUCION', 'modificarRegistro', false],
  ['DEVOLUCION', 'cobrarSaldo', true],
  ['DEVOLUCION', 'cambiarGarantia', true],
  ['DEVOLUCION', 'marcarRetirado', true],
  ['DEVOLUCION', 'eliminarRegistro', false],
  ['DEVOLUCION', 'verReportes', false],
  ['DEVOLUCION', 'gestionarUsuarios', false],
  ['ADMIN', 'crearRegistro', true],
  ['ADMIN', 'buscar', true],
  ['ADMIN', 'pasarARetiro', true],
  ['ADMIN', 'corregirPropioDelDia', true],
  ['ADMIN', 'modificarRegistro', true],
  ['ADMIN', 'cobrarSaldo', true],
  ['ADMIN', 'cambiarGarantia', true],
  ['ADMIN', 'marcarRetirado', true],
  ['ADMIN', 'eliminarRegistro', true],
  ['ADMIN', 'verReportes', true],
  ['ADMIN', 'gestionarUsuarios', true],
];

describe('matriz de permisos', () => {
  it.each(casos)('%s · %s → %s', (rol, accion, esperado) => {
    expect(puede(rol, accion)).toBe(esperado);
  });

  it('un rol desconocido no puede nada', () => {
    expect(puede('INVITADO' as Rol, 'buscar')).toBe(false);
  });
});
