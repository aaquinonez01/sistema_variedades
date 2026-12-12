-- La bitácora de stickers pasa a ser la auditoría de todo el sistema.
ALTER TABLE "Bitacora" ADD COLUMN "modulo" TEXT NOT NULL DEFAULT 'STICKERS';
ALTER TABLE "Bitacora" ADD COLUMN "entidadId" TEXT;
ALTER TABLE "Bitacora" ALTER COLUMN "registroId" DROP NOT NULL;
ALTER TABLE "Bitacora" ALTER COLUMN "usuarioId" DROP NOT NULL;

CREATE INDEX "Bitacora_fecha_idx" ON "Bitacora"("fecha");
CREATE INDEX "Bitacora_modulo_fecha_idx" ON "Bitacora"("modulo", "fecha");
CREATE INDEX "Bitacora_usuarioId_fecha_idx" ON "Bitacora"("usuarioId", "fecha");

-- La auditoría solo crece: nadie puede cambiar ni borrar lo que ya se anotó.
CREATE FUNCTION auditoria_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La auditoría no se modifica ni se borra';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "bitacora_solo_agregar"
  BEFORE UPDATE OR DELETE ON "Bitacora"
  FOR EACH ROW EXECUTE FUNCTION auditoria_inmutable();
