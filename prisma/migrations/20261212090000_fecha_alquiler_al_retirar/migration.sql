-- Un apartado no tiene fecha de alquiler hasta que el cliente retira el disfraz con su ticket R.
ALTER TABLE "Registro" ALTER COLUMN "fechaAlquiler" DROP NOT NULL;

-- Los apartados aún sin retirar quedan sin fecha de alquiler (se fija al retirar).
UPDATE "Registro" SET "fechaAlquiler" = NULL
WHERE "esApartado" = true AND "ticketRetiro" IS NULL AND "estadoDocumento" = 'GUARDADO';
