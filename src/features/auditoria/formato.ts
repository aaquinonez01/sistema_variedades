import { formatearMonto } from '@/components/ui/monto';
import { nombreDeGarantia, type TipoGarantia } from '@/features/registros/esquemas';
import { aFechaSql, formatearFecha, formatearFechaHora } from '@/lib/fecha';
import { esRol, nombreDeRol } from '@/lib/permisos';
import type { Modulo } from './registrar';

export const nombreDeModulo: Record<Modulo, string> = {
  STICKERS: 'Stickers',
  GRUPOS: 'Grupos',
  USUARIOS: 'Usuarios',
  ACCESOS: 'Accesos',
};

/** Verbo de cada acción, para leer "Ana · Cobró · A045". */
export const nombreDeAccion: Record<string, string> = {
  CREAR: 'Registró el sticker',
  MODIFICAR: 'Modificó el sticker',
  COBRAR: 'Cobró',
  PASAR_A_RETIRO: 'Pasó a Retiro',
  MARCAR_RETIRADO: 'Devolvió la garantía',
  DEVOLVER: 'Recibió trajes de',
  ENTREGAR_GARANTIA: 'Entregó la garantía de',
  CERRAR: 'Cerró',
  CREAR_GRUPO: 'Creó el grupo',
  MODIFICAR_GRUPO: 'Modificó el grupo',
  ABONAR_GRUPO: 'Abonó al grupo',
  CERRAR_GRUPO: 'Cerró el grupo',
  CREAR_USUARIO: 'Creó el usuario',
  DESACTIVAR_USUARIO: 'Desactivó al usuario',
  REACTIVAR_USUARIO: 'Reactivó al usuario',
  CAMBIAR_CLAVE: 'Cambió la clave de',
  INICIAR_SESION: 'Inició sesión',
};

const NOMBRE_CAMPO: Record<string, string> = {
  // Stickers
  ticketAlquiler: 'Ticket',
  ticketRetiro: 'Ticket R',
  tipoGarantia: 'Garantía',
  numeroDocumento: 'N.º de documento',
  montoGarantia: 'Dinero de garantía',
  nombreCliente: 'Cliente',
  celular: 'Celular',
  descripcionAlquiler: 'Descripción',
  numeroPrendas: 'Prendas',
  valorTotal: 'Valor total',
  valorRecibido: 'Recibido',
  cobrado: 'Monto cobrado',
  saldo: 'Saldo',
  momento: 'Momento del pago',
  fechaAlquiler: 'Fecha de alquiler',
  fechaDevolucionAcordada: 'Devolución acordada',
  esApartado: 'Apartado',
  fechaApartado: 'Fecha del apartado',
  fechaRetiroDisfraz: 'Retiró el disfraz',
  estadoDocumento: 'Estado de la garantía',
  fechaRetiroDocumento: 'Devolvió la garantía',
  observacion: 'Observación',
  trajes: 'Trajes',
  garantia: 'Garantía',
  titular: 'Dejada por',
  reutilizada: 'Garantía compartida',
  motivo: 'Motivo',
  estado: 'Estado de la garantía',
  fechaEntrega: 'Entregada',
  // Grupos
  grupo: 'Grupo',
  responsable: 'Responsable',
  totalAcordado: 'Precio acordado',
  abonado: 'Abonado al grupo',
  garantiasEntregadas: 'Garantías entregadas',
  tickets: 'Tickets',
  cerradoEn: 'Cerrado',
  // Usuarios
  nombre: 'Nombre',
  usuario: 'Usuario',
  rol: 'Rol',
  activo: 'Acceso',
  clave: 'Clave',
  sesionesCerradas: 'Sesiones abiertas',
  // Accesos
  ip: 'Dirección IP',
  navegador: 'Navegador',
};

/** Orden en que se listan los campos (los demás van al final, como vengan). */
const ORDEN = Object.keys(NOMBRE_CAMPO);

export function nombreDeCampo(campo: string): string {
  return NOMBRE_CAMPO[campo] ?? campo;
}

const MONTOS = new Set([
  'valorTotal',
  'valorRecibido',
  'cobrado',
  'saldo',
  'montoGarantia',
  'totalAcordado',
  'abonado',
]);
const FECHAS = new Set(['fechaAlquiler', 'fechaDevolucionAcordada', 'fechaApartado']);
const MOMENTOS = new Set([
  'fechaRetiroDisfraz',
  'fechaRetiroDocumento',
  'fechaEntrega',
  'cerradoEn',
]);

/** Navegador legible a partir del user-agent ("Edge en Windows"). */
function navegadorLegible(ua: string): string {
  const navegador = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Otro navegador';
  const sistema = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iPhone/iPad'
        : /Mac OS/.test(ua)
          ? 'Mac'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return sistema ? `${navegador} en ${sistema}` : navegador;
}

/** Un valor tal como lo entiende una persona: $20.00, 12 dic 2026, Cédula, Sí… */
export function formatearValor(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (MONTOS.has(campo)) return formatearMonto(Number(valor));
  if (FECHAS.has(campo) && typeof valor === 'string') {
    return /^\d{4}-\d{2}-\d{2}/.test(valor) ? formatearFecha(aFechaSql(valor.slice(0, 10))) : valor;
  }
  if (MOMENTOS.has(campo) && typeof valor === 'string') {
    const f = new Date(valor);
    return Number.isNaN(f.getTime()) ? valor : formatearFechaHora(f);
  }
  if (campo === 'tipoGarantia' && typeof valor === 'string') {
    return nombreDeGarantia[valor as TipoGarantia] ?? valor;
  }
  if (campo === 'rol') return esRol(valor) ? nombreDeRol[valor] : String(valor);
  if (campo === 'activo') return valor ? 'Activo' : 'Desactivado';
  if (campo === 'sesionesCerradas') return valor ? 'Se cerraron' : 'Siguen abiertas';
  if (campo === 'estadoDocumento') return valor === 'RETIRADO' ? 'Cerrado' : 'Abierto';
  if (campo === 'estado') return valor === 'RETIRADO' ? 'Entregada' : 'Guardada';
  if (Array.isArray(valor))
    return valor
      .map((v) => (typeof v === 'object' && v ? Object.values(v).join(' ') : String(v)))
      .join(' · ');
  if (campo === 'totalAcordado' && valor === null) return 'Suma de los tickets';
  if (campo === 'momento') return valor === 'RETIRO' ? 'Al retirar el disfraz' : String(valor);
  if (campo === 'clave') return 'Cambiada (no se guarda)';
  if (campo === 'navegador' && typeof valor === 'string') return navegadorLegible(valor);
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  return String(valor);
}

export type FilaCambio = { campo: string; etiqueta: string; antes: string; despues: string };

/**
 * Los cambios de una fila de auditoría como tabla Campo · Antes · Después.
 * Si no había "antes" (algo nuevo), la columna Antes queda en blanco.
 */
export function filasDeCambios(cambios: {
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown>;
}): FilaCambio[] {
  const antes = cambios.antes ?? {};
  const despues = cambios.despues ?? {};
  const campos = [...new Set([...Object.keys(antes), ...Object.keys(despues)])].filter(
    (c) => !(c in despues) || despues[c] !== undefined,
  );
  campos.sort((a, b) => {
    const ia = ORDEN.indexOf(a);
    const ib = ORDEN.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
  return campos.map((c) => ({
    campo: c,
    etiqueta: nombreDeCampo(c),
    antes: c in antes ? formatearValor(c, antes[c]) : '',
    despues: c in despues ? formatearValor(c, despues[c]) : '',
  }));
}
