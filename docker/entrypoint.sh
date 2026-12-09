#!/bin/sh
set -e
echo "Aplicando migraciones pendientes…"
cd /migrador && npx prisma migrate deploy
cd /app
echo "Iniciando la aplicación…"
exec node server.js
