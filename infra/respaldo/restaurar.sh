#!/bin/sh
# Restaura un respaldo en una base NUEVA (nunca sobre producción).
#   uso: restaurar.sh <archivo.sql.gz> <base_destino>
set -eu -o pipefail
ARCHIVO="${1:?Falta el archivo de respaldo}"
DESTINO="${2:?Falta la base destino}"
if [ ! -f "$ARCHIVO" ]; then
  echo "No existe el respaldo: $ARCHIVO" >&2
  exit 1
fi
if [ "$DESTINO" = "garantias_prod" ]; then
  echo "Por seguridad, no se restaura directamente sobre garantias_prod." >&2
  exit 1
fi
createdb "$DESTINO"
gunzip -c "$ARCHIVO" | psql -v ON_ERROR_STOP=1 -q -d "$DESTINO" > /dev/null
echo "Restaurado en $DESTINO"
