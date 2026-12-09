#!/bin/sh
# Respaldo diario de la base de producción.
#   - Copia local en /respaldos (volumen).
#   - Si RCLONE_DESTINO está definido (p. ej. "r2:garantias-respaldos"), la sube con rclone.
#   - Borra copias de más de RETENCION_DIAS.
set -eu -o pipefail
FECHA=$(date +%Y-%m-%d_%H%M)
ARCHIVO="/respaldos/${PGDATABASE}_${FECHA}.sql.gz"

pg_dump --no-owner --no-privileges | gzip -9 > "$ARCHIVO"
echo "Respaldo creado: $ARCHIVO ($(du -h "$ARCHIVO" | cut -f1))"

find /respaldos -name "${PGDATABASE}_*.sql.gz" -mtime +"${RETENCION_DIAS:-30}" -delete

if [ -n "${RCLONE_DESTINO:-}" ]; then
  rclone copy "$ARCHIVO" "$RCLONE_DESTINO"
  rclone delete "$RCLONE_DESTINO" --min-age "${RETENCION_DIAS:-30}d"
  echo "Subido a $RCLONE_DESTINO"
fi
