-- Alquiler por grupo, varios trajes por ticket y garantías compartidas.
-- Cada ticket A pasa a tener sus trajes (que se retiran y devuelven por separado) y la garantía
-- se vuelve algo propio que puede cubrir varios tickets o ser de un grupo.

-- 1. Tablas nuevas ----------------------------------------------------------------------------
CREATE TABLE "Grupo" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "totalAcordado" DECIMAL(10,2),
    "abonado" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "observacion" TEXT,
    "cerradoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    CONSTRAINT "Grupo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Garantia" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoGarantia" NOT NULL,
    "numeroDocumento" TEXT,
    "monto" DECIMAL(10,2),
    "titular" TEXT NOT NULL,
    "guardadaCon" TEXT NOT NULL,
    "grupoId" INTEGER,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'GUARDADO',
    "fechaEntrega" TIMESTAMP(3),
    "entregadaPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,
    CONSTRAINT "Garantia_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Traje" (
    "id" SERIAL NOT NULL,
    "registroId" INTEGER NOT NULL,
    "descripcion" TEXT NOT NULL,
    "piezas" INTEGER NOT NULL,
    "ticketRetiro" TEXT,
    "fechaRetiro" TIMESTAMP(3),
    "devueltoEn" TIMESTAMP(3),
    "devueltoPorId" TEXT,
    CONSTRAINT "Traje_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Registro" ADD COLUMN "garantiaId" INTEGER, ADD COLUMN "grupoId" INTEGER;

-- 2. Datos existentes: una garantía y un traje por cada registro ------------------------------
-- Columna temporal para enlazar cada garantía con el registro del que sale.
ALTER TABLE "Garantia" ADD COLUMN "registroOrigen" INTEGER;

INSERT INTO "Garantia" ("tipo", "numeroDocumento", "monto", "titular", "guardadaCon", "estado",
                        "fechaEntrega", "createdAt", "createdById", "registroOrigen")
SELECT "tipoGarantia", "numeroDocumento", "montoGarantia", "nombreCliente", "ticketAlquiler",
       "estadoDocumento",
       CASE WHEN "estadoDocumento" = 'RETIRADO' THEN COALESCE("fechaRetiroDocumento", "updatedAt") END,
       "createdAt", "createdById", "id"
FROM "Registro"
WHERE "tipoGarantia" <> 'NINGUNO';

UPDATE "Registro" r SET "garantiaId" = g."id"
FROM "Garantia" g WHERE g."registroOrigen" = r."id";

ALTER TABLE "Garantia" DROP COLUMN "registroOrigen";

-- Un alquiler normal sale el día que se registra; un apartado, cuando trae su ticket R.
INSERT INTO "Traje" ("registroId", "descripcion", "piezas", "ticketRetiro", "fechaRetiro", "devueltoEn")
SELECT "id", "descripcionAlquiler", "numeroPrendas", "ticketRetiro",
       CASE
         WHEN "esApartado" AND "ticketRetiro" IS NULL THEN NULL
         ELSE COALESCE("fechaRetiroDisfraz", "createdAt")
       END,
       CASE WHEN "estadoDocumento" = 'RETIRADO' THEN COALESCE("fechaRetiroDocumento", "updatedAt") END
FROM "Registro";

-- 3. Columnas que se mudaron a Traje y Garantia ----------------------------------------------
-- (Al borrar ticketRetiro se van también su índice único parcial y su CHECK de formato.)
DROP INDEX IF EXISTS "Registro_numeroDocumento_idx";
DROP INDEX IF EXISTS "Registro_ticketRetiro_idx";
ALTER TABLE "Registro" DROP CONSTRAINT IF EXISTS "registro_monto_garantia_valido";
ALTER TABLE "Registro"
  DROP COLUMN "fechaRetiroDisfraz",
  DROP COLUMN "montoGarantia",
  DROP COLUMN "numeroDocumento",
  DROP COLUMN "ticketRetiro",
  DROP COLUMN "tipoGarantia";

-- 4. Reglas -----------------------------------------------------------------------------------
-- En un grupo el saldo es de todos: un integrante puede pagar más que el valor de su ticket.
ALTER TABLE "Registro" DROP CONSTRAINT "registro_montos_validos";
ALTER TABLE "Registro" ADD CONSTRAINT "registro_montos_validos"
  CHECK ("valorRecibido" >= 0 AND "numeroPrendas" >= 1
         AND ("valorRecibido" <= "valorTotal" OR "grupoId" IS NOT NULL));

ALTER TABLE "Traje" ADD CONSTRAINT "traje_piezas_validas" CHECK ("piezas" >= 1);
ALTER TABLE "Traje" ADD CONSTRAINT "traje_ticket_retiro_formato"
  CHECK ("ticketRetiro" IS NULL OR "ticketRetiro" ~ '^R[0-9]{3,}$');
-- No se devuelve lo que no salió.
ALTER TABLE "Traje" ADD CONSTRAINT "traje_devuelto_despues_de_retirar"
  CHECK ("devueltoEn" IS NULL OR "fechaRetiro" IS NOT NULL);

-- "No dejó garantía" no es una garantía: el ticket queda sin garantiaId.
ALTER TABLE "Garantia" ADD CONSTRAINT "garantia_tipo_valido" CHECK ("tipo" <> 'NINGUNO');
ALTER TABLE "Garantia" ADD CONSTRAINT "garantia_monto_valido"
  CHECK (("tipo" = 'DINERO') = ("monto" IS NOT NULL) AND ("monto" IS NULL OR "monto" > 0));
ALTER TABLE "Garantia" ADD CONSTRAINT "garantia_entrega_con_fecha"
  CHECK (("estado" = 'RETIRADO') = ("fechaEntrega" IS NOT NULL));

ALTER TABLE "Grupo" ADD CONSTRAINT "grupo_montos_validos"
  CHECK ("abonado" >= 0 AND ("totalAcordado" IS NULL OR "totalAcordado" >= 0));

-- 5. Índices ----------------------------------------------------------------------------------
CREATE INDEX "Traje_registroId_idx" ON "Traje"("registroId");
CREATE INDEX "Traje_ticketRetiro_idx" ON "Traje"("ticketRetiro");
CREATE INDEX "Garantia_numeroDocumento_idx" ON "Garantia"("numeroDocumento");
CREATE INDEX "Garantia_grupoId_idx" ON "Garantia"("grupoId");
CREATE INDEX "Grupo_cerradoEn_idx" ON "Grupo"("cerradoEn");
CREATE INDEX "Registro_garantiaId_idx" ON "Registro"("garantiaId");
CREATE INDEX "Registro_grupoId_idx" ON "Registro"("grupoId");
-- Búsqueda del grupo por nombre o responsable, sin tildes.
CREATE INDEX "grupo_nombre_sin_tildes"
  ON "Grupo" USING gin (f_unaccent(lower("nombre" || ' ' || "responsable")) gin_trgm_ops);

-- 6. Llaves foráneas --------------------------------------------------------------------------
ALTER TABLE "Registro" ADD CONSTRAINT "Registro_garantiaId_fkey" FOREIGN KEY ("garantiaId") REFERENCES "Garantia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Registro" ADD CONSTRAINT "Registro_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Traje" ADD CONSTRAINT "Traje_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "Registro"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Traje" ADD CONSTRAINT "Traje_devueltoPorId_fkey" FOREIGN KEY ("devueltoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Garantia" ADD CONSTRAINT "Garantia_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Garantia" ADD CONSTRAINT "Garantia_entregadaPorId_fkey" FOREIGN KEY ("entregadaPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Garantia" ADD CONSTRAINT "Garantia_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grupo" ADD CONSTRAINT "Grupo_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grupo" ADD CONSTRAINT "Grupo_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
