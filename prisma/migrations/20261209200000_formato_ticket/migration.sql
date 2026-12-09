-- Los tickets se guardan normalizados: prefijo A/R en mayúscula y al menos 3 dígitos.
-- Evita que "A1" y "A001" convivan como tickets distintos (rompería el índice único).
ALTER TABLE "Registro" ADD CONSTRAINT "registro_ticket_alquiler_formato"
  CHECK ("ticketAlquiler" ~ '^A[0-9]{3,}$');
ALTER TABLE "Registro" ADD CONSTRAINT "registro_ticket_retiro_formato"
  CHECK ("ticketRetiro" IS NULL OR "ticketRetiro" ~ '^R[0-9]{3,}$');
