-- Reglas del negocio que Prisma no puede expresar en schema.prisma.

-- Búsqueda de nombres sin tildes y por similitud.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Un ticket no puede repetirse mientras su documento siga guardado.
-- Los registros retirados o borrados lógicamente liberan el número
-- (el dispensador de tickets se reinicia al llegar a su límite).
CREATE UNIQUE INDEX "registro_ticket_alquiler_abierto"
  ON "Registro" ("ticketAlquiler")
  WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL;

CREATE UNIQUE INDEX "registro_ticket_retiro_abierto"
  ON "Registro" ("ticketRetiro")
  WHERE "ticketRetiro" IS NOT NULL AND "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL;

-- Montos y prendas válidos.
ALTER TABLE "Registro" ADD CONSTRAINT "registro_montos_validos"
  CHECK ("valorRecibido" >= 0 AND "valorRecibido" <= "valorTotal" AND "numeroPrendas" >= 1);

-- Búsqueda por nombre.
CREATE INDEX "registro_nombre_trgm" ON "Registro" USING gin ("nombreCliente" gin_trgm_ops);
