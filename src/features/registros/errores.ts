/** Error esperado del negocio: su mensaje se muestra tal cual al empleado. */
export class ErrorDeNegocio extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDeNegocio';
  }
}
