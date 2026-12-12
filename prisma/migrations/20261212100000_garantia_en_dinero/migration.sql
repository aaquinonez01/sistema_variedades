-- El cliente también puede dejar dinero como garantía; se le devuelve al entregar.
ALTER TYPE "TipoGarantia" ADD VALUE 'DINERO' BEFORE 'NINGUNO';

ALTER TABLE "Registro" ADD COLUMN "montoGarantia" DECIMAL(10,2);

-- Solo una garantía en dinero lleva monto, y debe ser positivo.
ALTER TABLE "Registro" ADD CONSTRAINT "registro_monto_garantia_valido"
  CHECK ("montoGarantia" IS NULL OR "montoGarantia" > 0);
