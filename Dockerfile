# syntax=docker/dockerfile:1
# Imagen de producción: Next.js standalone + migraciones de Prisma al arrancar.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# DATABASE_URL ficticia: solo la necesita `prisma generate` (postinstall), no se conecta.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    BETTER_AUTH_SECRET="solo-para-compilar-no-se-usa-en-ejecucion-000000"
RUN npx prisma generate && npm run build

# Herramienta de migración aislada (CLI de Prisma), fuera de la app.
FROM node:24-alpine AS migrador
WORKDIR /migrador
RUN npm init -y >/dev/null && npm i --omit=dev prisma@7.10.1 dotenv@18 >/dev/null
COPY prisma ./prisma
COPY prisma.config.ts ./

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 TZ=America/Guayaquil
RUN apk add --no-cache tzdata && addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=migrador --chown=app:app /migrador /migrador
COPY --chown=app:app docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/salud || exit 1
ENTRYPOINT ["/entrypoint.sh"]
