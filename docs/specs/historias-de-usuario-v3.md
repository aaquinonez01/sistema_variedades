# Historias de usuario v3 (aprobadas por el cliente)

Copia de trabajo del documento entregado al cliente ("Registro_de_Garantias_Historias_de_Usuario_v3.docx").

## Registrar
- **HU-1 Pasar los stickers a la página.** Como empleado, quiero pasar los datos de cada sticker a la página para tener el respaldo del documento que dejó el cliente.
  - Al presionar Guardar, el registro queda guardado y el formulario se limpia.
  - Si falta el nombre, el celular o el tipo de garantía, la página avisa antes de guardar.
- **HU-2 Registrar el número de ticket.** Como empleado, quiero escribir el número del ticket que tomó el cliente para que el registro coincida con su ticket.
  - La página sugiere el siguiente número (si el último fue A014, sugiere A015), pero se puede cambiar.
  - No se puede guardar un ticket que ya tiene un documento Guardado. Los tickets de registros cerrados sí pueden repetirse (el dispensador se reinicia).
  - Cada registro recibe un identificador propio que nunca se repite.
- **HU-3 Pasar muchos stickers rápido al final del día.** Como empleado, quiero pasar un sticker tras otro sin pasos de más para terminar rápido al cerrar el día.
  - Los campos están en el mismo orden que el sticker.
  - Tab entre campos, Enter guarda.
- **HU-4 Saldo calculado solo.** Como empleado, quiero que el saldo pendiente se calcule solo para no equivocarme.
  - Total $20, recibido $10 → saldo $10 sin escribirlo.
- **HU-5 Registrar un apartado.** Como empleado de alquiler, quiero marcar un alquiler como apartado cuando el cliente deja dinero para llevarse el disfraz otro día, para saber qué está reservado y cuánto abonó.
  - El apartado es parte de la etapa Alquiler y usa el ticket A.
  - Se guarda la fecha de apartado y el valor recibido.
- **HU-6 Limpiar el formulario.** Como empleado, quiero borrar con un botón todo lo escrito en el formulario.

## Buscar
- **HU-7 Buscar por número de ticket.** Como empleado, quiero buscar por ticket (A o R) para encontrar el registro al instante.
  - Aparecen los registros con ese ticket, primero los que tienen el documento Guardado.
  - Se puede afinar con la fecha.
- **HU-8 Buscar por nombre o cédula.** Como empleado, quiero buscar por el nombre del cliente o el número de su documento para atenderlo aunque haya perdido su ticket.
  - Si hay varios parecidos, se muestra la lista para elegir.
- **HU-9 Saber en qué grupo está el documento.** Como empleado de devolución, quiero ver en qué grupo de 50 está el ticket (1–50, 51–100…) para encontrar el documento físico más rápido.

## Atender una devolución
- **HU-10 Marcar que el cliente retiró un apartado.** Como empleado de retiro, quiero buscar el registro del apartado, anotar el ticket R y cambiar la etapa a Retiro.
  - No se crea un registro nuevo: se actualiza el del apartado.
  - Después se puede buscar por ticket A o R.
- **HU-11 Revisar las prendas.** Como empleado de devolución, quiero ver cuántas prendas se entregaron para comprobar que el disfraz vuelve completo.
- **HU-12 Cobrar el saldo pendiente.** Como empleado de devolución, quiero registrar el pago de lo que falta.
  - Al registrar el pago, el saldo queda en $0.
  - Si todavía hay saldo, se muestra bien visible.
- **HU-13 Marcar el documento como retirado.** Como empleado de devolución, quiero marcar que el cliente ya retiró su documento para tener la prueba.
  - El estado pasa de Guardado a Retirado.
  - La fecha del retiro se guarda sola.

## Modificar
- **HU-14 Corregir o actualizar datos.** Como administrador, quiero buscar un registro y cambiar sus datos. (Decisión del 11/12/2026: el empleado de devolución ya no modifica datos; solo cobra y entrega.)
  - Tras buscar aparece Modificar.
  - El identificador propio no se puede cambiar.
- **HU-15 Cambiar el documento de garantía.** Como empleado de devolución, quiero cambiar el tipo de documento cuando el cliente deja uno y se lleva otro.
- **HU-16 Agregar observaciones.** Como empleado, quiero escribir observaciones ("no llevó el gorrito", "no dejó documento").

## Control del negocio
- **HU-17 Ver qué documentos tengo guardados.** Como encargado, quiero filtrar por estado (Guardado o Retirado).
- **HU-18 Saber a quién llamar.** Como encargado, quiero ver los clientes que pasaron su fecha de devolución, con su celular.
- **HU-19 Eliminar un registro.** Como encargado, quiero eliminar un registro que ya no aplica.
  - Pide confirmación.
  - El identificador eliminado no se reutiliza.

## Usuarios
- **HU-20 Entrar con mi usuario.** Como empleado, quiero entrar con usuario y contraseña.
  - Sin sesión no se ve ni registra nada.
  - Cada registro guarda quién lo creó y quién lo modificó.
- **HU-21 Ver solo lo que me corresponde.** Como empleado, quiero ver solo las opciones de mi rol.
  - Alquiler no ve Eliminar. Solo el administrador ve reportes.
- **HU-22 Administrar usuarios.** Como administrador, quiero crear usuarios, asignarles rol y desactivarlos.
  - Un usuario desactivado no entra, pero sus registros se mantienen.
