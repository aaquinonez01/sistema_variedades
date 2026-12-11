#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen de la base.
# El entorno de pruebas usa su propio rol, dueño solo de garantias_dev: código sin
# publicar (rama develop) nunca puede leer ni modificar garantias_prod.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE garantias_dev LOGIN PASSWORD '${POSTGRES_PASSWORD_DEV}';
CREATE DATABASE garantias_dev OWNER garantias_dev;
REVOKE ALL ON DATABASE garantias_dev FROM PUBLIC;
GRANT CONNECT ON DATABASE garantias_dev TO garantias_dev;
REVOKE ALL ON DATABASE garantias_prod FROM PUBLIC;
SQL
