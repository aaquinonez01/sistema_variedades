# Fundación (Entrega 0: RT-1 a RT-7) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar la base técnica lista: repositorio con flujo de ramas, app Next.js con calidad y pruebas, base de datos con las reglas del negocio, sistema de diseño propio, login con roles, imagen Docker con CI, y la configuración del servidor lista para desplegar.

**Architecture:** Un solo proyecto Next.js (App Router, TypeScript estricto) con Server Actions; Prisma sobre PostgreSQL 16; Better Auth para sesiones y roles. Contenedor `standalone` construido en CI y desplegado con Docker Compose detrás de Caddy en un VPS.

**Tech Stack:** Node 24, npm, Next.js (última estable), React, TypeScript, Tailwind CSS v4, Prisma (última estable), PostgreSQL 16, Better Auth, Zod, Vitest, Testing Library, Playwright (se instala en el plan de la Entrega 1), Docker, GitHub Actions, Caddy.

**Spec:** `docs/specs/2026-12-09-registro-garantias-design.md` (y `docs/specs/historias-de-usuario-v3.md`).

**Hoja de ruta de planes:** 1) Fundación (este) → 2) Entrega 1 (HU 1, 2, 4, 6, 7, 8, 11–14, 20–22) → 3) RT-8 importación del Excel → 4) Entrega 2 → 5) Entrega 3. Cada plan se escribe al terminar el anterior.

## Global Constraints

- Idioma de la interfaz, mensajes de error y nombres de dominio: español (`Registro`, `estadoDocumento`, `ticketAlquiler`…). Código técnico genérico en inglés está bien (`lib/db.ts`).
- Gestor de paquetes: **npm** (no hay pnpm en el equipo). Scripts en `package.json`.
- TypeScript `strict: true`, `noUncheckedIndexedAccess: true`.
- Ramas: `main` (producción), `develop` (pruebas), `chore/RT-<n>-<desc>` para requisitos técnicos, `feat/HU-<n>-<desc>` para historias. Cada tarea de este plan = una rama `chore/RT-n-…` creada desde `develop`, fusionada a `develop` con `git merge --squash` y un commit Conventional `chore(<alcance>): … ` con pie `Refs RT-n`. Nada va a `main` en este plan.
- Commits atómicos con Conventional Commits; nunca commitear `.env*` (salvo `.env.example`).
- Tickets: alquiler `A\d+`, retiro `R\d+`, guardados en mayúsculas sin espacios.
- Montos: `Decimal(10,2)`; `valorRecibido` entre 0 y `valorTotal`.
- Roles: `ALQUILER`, `DEVOLUCION`, `ADMIN`. La matriz de permisos es la del spec §6.3, exacta.
- Colores con significado: Guardado = ámbar, Retirado = verde, Saldo pendiente = coral. Fuentes: Bricolage Grotesque (títulos), Inter (texto), JetBrains Mono (tickets y montos).
- Secretos solo en `.env` local / servidor / GitHub Secrets.

**Ajuste al spec decidido en este plan:** el saldo **no** será columna generada en PostgreSQL (Prisma no la soporta sin romper `migrate diff`); se calcula con `calcularSaldo()` en la app y como `"valorTotal" - "valorRecibido"` en SQL de reportes. Se actualizará el spec en la Tarea 3.

## Review Focus

1. Ticket escrito en minúscula o con espacios (`" a001 "`) → se guarda y busca como `A001` (prueba en Tarea 2).
2. Dos empleados guardan el mismo ticket abierto a la vez → la base rechaza el segundo aunque el código no lo detecte (prueba de integración en Tarea 3).
3. Usuario desactivado con sesión abierta → la siguiente acción protegida lo rechaza (prueba en Tarea 5).
4. Monto escrito con coma (`"10,50"`) o con símbolo (`"$20"`) → se interpreta como 10.50 / 20.00; texto no numérico → error claro (prueba en Tarea 2).
5. Nombre con tildes (`José`) buscado sin tilde (`jose`) → coincide; la extensión `unaccent` debe existir (prueba en Tarea 3).

---

### Task 1: RT-1 Repositorio y convenciones

**Files:**
- Create: `.gitignore`, `.editorconfig`, `.gitattributes`, `README.md`, `CONTRIBUTING.md`
- Ya existen: `docs/specs/*.md`, `docs/superpowers/plans/*.md`

**Interfaces:**
- Produces: ramas `main` y `develop`; convenciones documentadas en `CONTRIBUTING.md`.

- [ ] **Step 1:** En `registro-garantias/`, `git init -b main`.
- [ ] **Step 2:** Crear `.gitignore` (Node, Next.js `.next/`, `coverage/`, `playwright-report/`, `.env*` con excepción `!.env.example`), `.editorconfig` (2 espacios, LF, utf-8), `.gitattributes` (`* text=auto eol=lf`).
- [ ] **Step 3:** `README.md`: qué es, cómo levantarlo en local (se completa en tareas siguientes), enlace al spec. `CONTRIBUTING.md`: tabla de ramas y tipos de commit de las Global Constraints, flujo `develop` → `main` con merge commit + tag SemVer al cerrar entrega.
- [ ] **Step 4:** Verificar que no hay secretos: `git status` muestra solo los archivos anteriores y `docs/`.
- [ ] **Step 5: Commit inicial en `main` y crear `develop`**

```bash
git add .
git commit -m "chore(repo): inicializar repositorio con convenciones y especificación" -m "Refs RT-1"
git switch -c develop
```

### Task 2: RT-2 Proyecto Next.js, calidad y utilidades de dominio

**Files:**
- Create: proyecto Next.js en la raíz (`src/app`, `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`), `.prettierrc`, `vitest.config.ts`
- Create: `src/lib/dominio/ticket.ts`, `src/lib/dominio/montos.ts`
- Test: `src/lib/dominio/ticket.test.ts`, `src/lib/dominio/montos.test.ts`

**Interfaces:**
- Produces:
  - `normalizarTicket(valor: string): string` — trim + mayúsculas + quita espacios internos.
  - `esTicketAlquiler(t: string): boolean` (`/^A\d+$/`), `esTicketRetiro(t: string): boolean` (`/^R\d+$/`).
  - `numeroDeTicket(t: string): number` — parte numérica.
  - `siguienteTicket(ultimo: string | null, prefijo: 'A' | 'R'): string` — conserva el ancho con ceros (`A014`→`A015`, `A999`→`A1000`, `null`→`A001`).
  - `grupoDeTicket(t: string): { desde: number; hasta: number }` — bloques de 50 (`A001`→1–50, `A051`→51–100).
  - `parseMonto(valor: string): number` — acepta `"10,50"`, `"10.50"`, `"$20"`; lanza `Error('Monto inválido')` si no es número o es negativo.
  - `calcularSaldo(total: number, recibido: number): number` — redondeo a 2 decimales.
  - Scripts npm: `dev`, `build`, `start`, `lint`, `typecheck`, `format`, `test`, `test:watch`.

- [ ] **Step 1:** `git switch develop && git switch -c chore/RT-2-proyecto-next`.
- [ ] **Step 2:** `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --turbopack` (aceptar que la carpeta ya tiene `docs/`). Verificar: `npm run dev` sirve `http://localhost:3000`.
- [ ] **Step 3:** Activar `noUncheckedIndexedAccess`; instalar `prettier`, `prettier-plugin-tailwindcss`, `vitest`, `@vitest/coverage-v8`, `vite-tsconfig-paths`; `vitest.config.ts` con entorno `node` por defecto e `include: ['src/**/*.test.ts?(x)']`. Agregar scripts `typecheck` (`tsc --noEmit`), `format`, `test` (`vitest run`).
- [ ] **Step 4: Escribir pruebas que fallan**

```ts
// ticket.test.ts
expect(normalizarTicket(' a001 ')).toBe('A001');
expect(normalizarTicket('r 12')).toBe('R12');
expect(esTicketAlquiler('A001')).toBe(true);
expect(esTicketAlquiler('R001')).toBe(false);
expect(siguienteTicket('A014', 'A')).toBe('A015');
expect(siguienteTicket('A999', 'A')).toBe('A1000');
expect(siguienteTicket(null, 'R')).toBe('R001');
expect(grupoDeTicket('A001')).toEqual({ desde: 1, hasta: 50 });
expect(grupoDeTicket('A050')).toEqual({ desde: 1, hasta: 50 });
expect(grupoDeTicket('A051')).toEqual({ desde: 51, hasta: 100 });
// montos.test.ts
expect(parseMonto('10,50')).toBe(10.5);
expect(parseMonto('$20')).toBe(20);
expect(() => parseMonto('abc')).toThrow('Monto inválido');
expect(() => parseMonto('-5')).toThrow('Monto inválido');
expect(calcularSaldo(20, 10)).toBe(10);
expect(calcularSaldo(19.99, 10)).toBe(9.99);
```

- [ ] **Step 5:** `npm test` → FAIL (módulos no existen).
- [ ] **Step 6:** Implementar las funciones de la sección Interfaces en `ticket.ts` y `montos.ts`.
- [ ] **Step 7:** `npm test && npm run lint && npm run typecheck` → todo verde.
- [ ] **Step 8: Commits y fusión**

```bash
git add -A && git commit -m "chore(app): crear proyecto Next.js con TypeScript estricto, Prettier y Vitest" -m "Refs RT-2"
# (commit separado para el dominio)
git commit -m "feat(dominio): agregar utilidades de ticket, grupo de 50 y montos" -m "Refs RT-2, HU-2, HU-4, HU-9"
git switch develop && git merge --squash chore/RT-2-proyecto-next && git commit -m "chore(app): base Next.js con calidad y utilidades de dominio" -m "Refs RT-2" && git branch -D chore/RT-2-proyecto-next
```

### Task 3: RT-3 Base de datos: Prisma, esquema y reglas

**Files:**
- Create: `compose.dev.yml` (servicio `db`: `postgres:16-alpine`, puerto 5432, volumen, bases `garantias_dev` y `garantias_test` vía script en `docker/initdb/01-bases.sql`)
- Create: `.env.example` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`)
- Create: `prisma/schema.prisma`, migración inicial + migración `reglas_negocio` editada a mano
- Create: `src/lib/db.ts`
- Create: `vitest.integration.config.ts`, `src/test/db.ts` (helper que limpia tablas)
- Test: `src/lib/dominio/reglas-db.int.test.ts`
- Modify: spec §6.2 (saldo calculado en app)

**Interfaces:**
- Consumes: `normalizarTicket` (Tarea 2).
- Produces:
  - Modelos Prisma: `Registro`, `Bitacora` con los campos exactos del spec §6.2 (sin `saldo`), enums `Etapa { ALQUILER RETIRO DEVOLUCION }`, `TipoGarantia { CEDULA LICENCIA CERT_VOTACION PASAPORTE NINGUNO }`, `EstadoDocumento { GUARDADO RETIRADO }`, `OrigenRegistro { PAGINA EXCEL }` (campo `origen`, por defecto `PAGINA`, usado por RT-8). `createdById`/`updatedById`/`deletedById` como `String` (los ids de usuario de Better Auth); la relación con `User` se agrega en la Tarea 5.
  - `Bitacora { id Int, registroId Int, usuarioId String, accion String, cambios Json, fecha DateTime }`.
  - `prisma` (cliente singleton) exportado desde `src/lib/db.ts`.
  - Scripts: `db:up` (`docker compose -f compose.dev.yml up -d`), `db:migrate` (`prisma migrate dev`), `test:int` (`vitest run -c vitest.integration.config.ts`).

- [ ] **Step 1:** `git switch develop && git switch -c chore/RT-3-base-de-datos`; crear `compose.dev.yml`, `.env.example`, copiar a `.env`; `npm run db:up`.
- [ ] **Step 2:** `npm i -D prisma && npm i @prisma/client`; `npx prisma init`; escribir el esquema; `npx prisma migrate dev --name inicial`.
- [ ] **Step 3:** `npx prisma migrate dev --create-only --name reglas_negocio` y escribir en su `migration.sql`:

```sql
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE UNIQUE INDEX "registro_ticket_alquiler_abierto"
  ON "Registro" ("ticketAlquiler")
  WHERE "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL;
CREATE UNIQUE INDEX "registro_ticket_retiro_abierto"
  ON "Registro" ("ticketRetiro")
  WHERE "ticketRetiro" IS NOT NULL AND "estadoDocumento" = 'GUARDADO' AND "deletedAt" IS NULL;
ALTER TABLE "Registro" ADD CONSTRAINT "registro_montos_validos"
  CHECK ("valorRecibido" >= 0 AND "valorRecibido" <= "valorTotal" AND "numeroPrendas" >= 1);
CREATE INDEX "registro_nombre_trgm" ON "Registro" USING gin ("nombreCliente" gin_trgm_ops);
```
Luego `npx prisma migrate dev` y comprobar que `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url $SHADOW` no propone borrar los índices (si lo hace, declarar los índices no parciales en el esquema y dejar solo los parciales en SQL).
- [ ] **Step 4: Pruebas de integración que fallan** (contra `garantias_test`, `migrate reset --force` en el setup global):

```ts
it('rechaza un segundo registro GUARDADO con el mismo ticket A', ...)      // espera error P2002 o código 23505
it('permite repetir el ticket si el anterior está RETIRADO', ...)
it('permite repetir el ticket si el anterior está borrado lógicamente', ...)
it('rechaza valorRecibido mayor que valorTotal', ...)                       // violación CHECK
it('unaccent hace coincidir José con jose', async () => {
  const [r] = await prisma.$queryRaw`SELECT unaccent('José') ILIKE unaccent('jose') AS ok`;
  expect(r.ok).toBe(true);
});
```

- [ ] **Step 5:** `npm run test:int` → deben pasar todas si la migración está bien; si alguna falla, corregir la migración (no la prueba).
- [ ] **Step 6:** Actualizar spec §6.2: saldo calculado en la app (`calcularSaldo`), sin columna generada.
- [ ] **Step 7: Commit y fusión** (`chore(db): esquema Prisma con índice único parcial, CHECK y extensiones de búsqueda`, `Refs RT-3`), squash a `develop`.

### Task 4: RT-4 Sistema de diseño

**Files:**
- Modify: `src/app/globals.css` (tokens Tailwind v4 en `@theme`: colores `tinta`, `papel`, `guardado` (ámbar), `retirado` (verde), `saldo` (coral), `marca`; radios; sombras; modo oscuro no requerido)
- Modify: `src/app/layout.tsx` (fuentes con `next/font/google`: Bricolage Grotesque → `--font-titulo`, Inter → `--font-texto`, JetBrains Mono → `--font-mono`; `lang="es"`)
- Create: `src/components/ui/boton.tsx`, `campo.tsx` (label + input + error), `ticket.tsx` (tarjeta con borde troquelado y número monoespaciado), `estado-badge.tsx`, `monto.tsx`, `atajo.tsx` (tecla visible)
- Create: `src/app/(dev)/catalogo/page.tsx` — catálogo visual de componentes para revisión, oculto en producción (`notFound()` si `NODE_ENV === 'production'`)
- Test: `src/components/ui/estado-badge.test.tsx`, `src/components/ui/monto.test.tsx`

**Interfaces:**
- Produces:
  - `<Boton variante="primario" | "secundario" | "peligro" tamaño?="md" | "lg">`
  - `<Campo etiqueta: string; error?: string; atajo?: string; ...InputProps>` (con `forwardRef` para React Hook Form)
  - `<Ticket numero: string; subtitulo?: string; children>`
  - `<EstadoBadge estado: 'GUARDADO' | 'RETIRADO'>` → texto "Guardado"/"Retirado" y clase de color del token correspondiente
  - `<Monto valor: number; resaltarSiPositivo?: boolean>` → formato `$10.00`; con `resaltarSiPositivo` y valor > 0 usa el token `saldo`

- [ ] **Step 1:** Rama `chore/RT-4-sistema-diseno`; instalar `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`; las pruebas `.test.tsx` usan entorno `jsdom`.
- [ ] **Step 2: Pruebas que fallan**

```tsx
render(<EstadoBadge estado="GUARDADO" />); expect(screen.getByText('Guardado')).toHaveClass('bg-guardado-suave');
render(<EstadoBadge estado="RETIRADO" />); expect(screen.getByText('Retirado')).toHaveClass('bg-retirado-suave');
render(<Monto valor={10} />); expect(screen.getByText('$10.00')).toBeInTheDocument();
render(<Monto valor={10} resaltarSiPositivo />); expect(screen.getByText('$10.00')).toHaveClass('text-saldo');
render(<Monto valor={0} resaltarSiPositivo />); expect(screen.getByText('$0.00')).not.toHaveClass('text-saldo');
```

- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implementar tokens, fuentes y componentes. Usar `frontend-design` como guía estética: evitar el look por defecto de shadcn; foco visible fuerte (anillo de 2 px color `marca`), objetivos ≥ 44 px, contraste AA.
- [ ] **Step 5:** `npm test` → PASS. `npm run dev` y abrir `/catalogo`: revisar a ojo cada componente; capturas para que el usuario apruebe la dirección visual.
- [ ] **Step 6: Commit y fusión** (`chore(ui): sistema de diseño con tokens, tipografías y componentes base`, `Refs RT-4`).

### Task 5: RT-5 Autenticación, roles y permisos

**Files:**
- Create: `src/lib/auth.ts` (Better Auth: adaptador Prisma, plugin `username`, plugin `admin` con roles `ALQUILER | DEVOLUCION | ADMIN`, sin registro público), `src/lib/auth-client.ts`, `src/app/api/auth/[...all]/route.ts`
- Create: `src/lib/permisos.ts`, `src/lib/guardias.ts`
- Create: `src/middleware.ts` (sin sesión → `/login`, excepto `/login`, `/api/auth`, `/api/salud`)
- Create: `src/app/login/page.tsx` (usuario + contraseña, con el sistema de diseño), `src/app/(app)/layout.tsx` (barra con nombre, rol y salir), `src/app/(app)/page.tsx` (inicio según rol: Alquiler → "Cargar stickers", Devolución → "Buscar", Admin → ambos; enlaces aún vacíos)
- Create: `prisma/seed.ts` (crea admin inicial desde `ADMIN_USUARIO`/`ADMIN_CLAVE` de `.env`)
- Modify: `prisma/schema.prisma` (tablas de Better Auth generadas con `npx @better-auth/cli generate`; relaciones `Registro.createdBy` etc. → `User`)
- Test: `src/lib/permisos.test.ts`, `src/lib/guardias.int.test.ts`

**Interfaces:**
- Consumes: `prisma` (Tarea 3), componentes UI (Tarea 4).
- Produces:
  - `type Rol = 'ALQUILER' | 'DEVOLUCION' | 'ADMIN'`
  - `type Accion = 'crearRegistro' | 'buscar' | 'pasarARetiro' | 'corregirPropioDelDia' | 'modificarRegistro' | 'cobrarSaldo' | 'cambiarGarantia' | 'marcarRetirado' | 'eliminarRegistro' | 'verReportes' | 'gestionarUsuarios'`
  - `puede(rol: Rol, accion: Accion): boolean` — matriz exacta del spec §6.3.
  - `requerirPermiso(accion: Accion): Promise<{ usuarioId: string; rol: Rol }>` — lee la sesión del servidor; lanza `NoAutorizado` si no hay sesión, si el usuario está desactivado (`banned`) o si `puede()` es falso. Toda Server Action de planes siguientes empieza con esta llamada.
  - `class NoAutorizado extends Error`

- [ ] **Step 1:** Rama `chore/RT-5-autenticacion`; `npm i better-auth`; configurar `auth.ts`; generar tablas y migrar (`npx prisma migrate dev --name auth`).
- [ ] **Step 2: Pruebas que fallan**

```ts
// permisos.test.ts — tabla completa
it.each([
  ['ALQUILER', 'crearRegistro', true], ['ALQUILER', 'buscar', true], ['ALQUILER', 'pasarARetiro', true],
  ['ALQUILER', 'corregirPropioDelDia', true], ['ALQUILER', 'modificarRegistro', false], ['ALQUILER', 'marcarRetirado', false],
  ['ALQUILER', 'eliminarRegistro', false], ['ALQUILER', 'verReportes', false], ['ALQUILER', 'gestionarUsuarios', false],
  ['DEVOLUCION', 'crearRegistro', false], ['DEVOLUCION', 'buscar', true], ['DEVOLUCION', 'pasarARetiro', false],
  ['DEVOLUCION', 'modificarRegistro', true], ['DEVOLUCION', 'cobrarSaldo', true], ['DEVOLUCION', 'cambiarGarantia', true],
  ['DEVOLUCION', 'marcarRetirado', true], ['DEVOLUCION', 'eliminarRegistro', false], ['DEVOLUCION', 'verReportes', false],
  ['ADMIN', 'eliminarRegistro', true], ['ADMIN', 'verReportes', true], ['ADMIN', 'gestionarUsuarios', true], ['ADMIN', 'marcarRetirado', true],
])('%s %s → %s', (rol, accion, esperado) => expect(puede(rol, accion)).toBe(esperado));

// guardias.int.test.ts (sesión simulada creando usuario + sesión en la BD de prueba)
it('sin sesión lanza NoAutorizado', ...)
it('rol sin permiso lanza NoAutorizado', ...)
it('usuario desactivado con sesión abierta lanza NoAutorizado', ...)   // Review Focus 3
it('rol con permiso devuelve usuarioId y rol', ...)
```

- [ ] **Step 3:** `npm test && npm run test:int` → FAIL.
- [ ] **Step 4:** Implementar `permisos.ts`, `guardias.ts`, middleware, login, layout y seed (`npx prisma db seed`).
- [ ] **Step 5:** Pruebas → PASS. Manual: `npm run dev`, entrar con el admin del seed, ver inicio; abrir `/` sin sesión → redirige a `/login`; clave errónea → mensaje "Usuario o contraseña incorrectos".
- [ ] **Step 6: Commit y fusión** (`chore(auth): inicio de sesión con roles y matriz de permisos`, `Refs RT-5, HU-20, HU-21`).

### Task 6: RT-6 Docker e integración continua

**Files:**
- Create: `Dockerfile` (multi-etapa: `deps` → `build` → `runner` con `node:24-alpine`, `output: 'standalone'`, usuario no root, copia `prisma/` y el CLI de Prisma para migrar)
- Create: `docker/entrypoint.sh` (`npx prisma migrate deploy && node server.js`)
- Create: `.dockerignore`
- Create: `src/app/api/salud/route.ts` (GET → `{ ok: true }` tras `SELECT 1`; 503 si la BD no responde)
- Create: `.github/workflows/ci.yml` (en PR y push a `develop`/`main`: `npm ci`, lint, typecheck, `test`, `test:int` con servicio `postgres:16-alpine`, `build`)
- Create: `.github/workflows/publicar.yml` (push a `develop` → imagen `ghcr.io/<owner>/registro-garantias:develop`; tag `v*` → `:latest` y `:<versión>`; después, despliegue por SSH: `docker compose pull <servicio> && docker compose up -d <servicio>` usando secretos `SSH_HOST`, `SSH_USER`, `SSH_KEY`)
- Modify: `next.config.ts` (`output: 'standalone'`)
- Test: `src/app/api/salud/route.int.test.ts`

**Interfaces:**
- Produces: imagen que arranca, migra y sirve en el puerto 3000; endpoint `/api/salud`.

- [ ] **Step 1:** Rama `chore/RT-6-docker-ci`. Prueba que falla: `GET /api/salud` responde 200 `{ ok: true }` con la BD de prueba.
- [ ] **Step 2:** Implementar la ruta → PASS.
- [ ] **Step 3:** `docker build -t registro-garantias:local .` → éxito.
- [ ] **Step 4:** `docker run --rm -p 3001:3000 --env-file .env -e DATABASE_URL=<url a host.docker.internal> registro-garantias:local` y `curl localhost:3001/api/salud` → `{"ok":true}`; los logs muestran `migrate deploy` sin errores.
- [ ] **Step 5:** Validar workflows con `npx action-validator` o, en su defecto, revisión del YAML; se probarán al existir el remoto.
- [ ] **Step 6: Commit y fusión** (`ci: imagen Docker standalone, verificación de salud y flujos de CI/CD`, `Refs RT-6`).

### Task 7: RT-7 Configuración del servidor

**Files:**
- Create: `infra/compose.prod.yml` (servicios: `caddy`, `app-prod` (`:latest`, `DATABASE_URL` → `garantias_prod`), `app-dev` (`:develop`, → `garantias_dev`), `db` (`postgres:16-alpine`, volumen persistente, sin puerto expuesto), `respaldo`)
- Create: `infra/Caddyfile` (`{$DOMINIO}` → `app-prod:3000`; `pruebas.{$DOMINIO}` → `app-dev:3000`; cabeceras de seguridad HSTS, `X-Content-Type-Options`, `Referrer-Policy`)
- Create: `infra/respaldo/respaldar.sh` (`pg_dump` de `garantias_prod` comprimido → R2 con `rclone`; borra copias de más de 30 días; se ejecuta a las 02:00 con cron dentro del contenedor)
- Create: `infra/.env.example` (`DOMINIO`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, credenciales R2)
- Create: `docs/runbook-servidor.md` (pasos que ejecuta el usuario: crear VPS Hetzner CX22 Ubuntu 24.04, usuario no root con clave SSH, `ufw` 22/80/443, `unattended-upgrades`, instalar Docker, subdominio DuckDNS, copiar `infra/`, `docker compose up -d`, crear admin con el seed, **prueba de restauración** del respaldo)

**Interfaces:**
- Consumes: imagen y `/api/salud` (Tarea 6).

- [ ] **Step 1:** Rama `chore/RT-7-servidor`; escribir los archivos.
- [ ] **Step 2:** `docker compose -f infra/compose.prod.yml --env-file infra/.env.example config` → válido, sin errores.
- [ ] **Step 3:** Prueba local de humo: con `DOMINIO=localhost` y la imagen `registro-garantias:local` retaggeada, `docker compose up -d`; `curl -k https://localhost/api/salud` → `{"ok":true}`; ejecutar `respaldar.sh` apuntando a una carpeta local en lugar de R2 → genera el `.sql.gz`; restaurarlo en una base vacía → las tablas existen.
- [ ] **Step 4: Commit y fusión** (`chore(infra): compose de producción con Caddy, entornos prod/pruebas y respaldos`, `Refs RT-7`).
- [ ] **Step 5:** Cierre de la Fundación: en `develop`, `npm run lint && npm run typecheck && npm test && npm run test:int && npm run build` → todo verde. Informar al usuario: qué falta de su lado (crear remoto en GitHub, VPS, secretos) según el runbook.
