-- Búsqueda de nombres sin tildes que use índice.
-- unaccent() no es IMMUTABLE, así que no sirve en un índice; esta envoltura sí
-- (el diccionario se nombra explícitamente, como recomienda la documentación de PostgreSQL).
CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent', $1) $$;

CREATE INDEX "registro_nombre_sin_tildes"
  ON "Registro" USING gin (f_unaccent(lower("nombreCliente")) gin_trgm_ops);
