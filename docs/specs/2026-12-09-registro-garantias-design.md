# Registro de Garantías — Documento de diseño

Fecha: 2026-12-09 · Estado: borrador para aprobación
Fuente de requisitos: documento aprobado por el cliente "Registro de Garantías – Historias de usuario" (v3, 22 historias).

## 1. Intención y porqué

Un local de alquiler de disfraces guarda el documento de garantía (cédula, licencia, certificado de votación, pasaporte) de cada cliente mientras tiene el disfraz. Hoy lo controla con un Excel con macros. Problemas reales que motivan el sistema:

- Clientes que reclaman que no se les devolvió la cédula: hace falta **prueba de cuándo y quién** la entregó.
- Búsqueda lenta del documento físico.
- Saldos pendientes que se pierden.

El sistema es una **página web interna** con usuarios y roles. Durante el día el registro se hace en papel (sticker); al final del día se transcriben los stickers en la página. Por eso **la carga masiva debe ser más rápida que el Excel**.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos**
- Las 22 historias del documento aprobado, en 3 entregas.
- Carga de stickers con teclado, sin mouse.
- Búsqueda por ticket (A/R) + fecha, por nombre o por número de documento, en menos de 1 s.
- Trazabilidad: quién creó, modificó y cambió de estado cada registro.

**No-objetivos**
- Facturación, inventario de disfraces, app móvil, integración con el dispensador de tickets, notificaciones por WhatsApp/SMS.

**Anti-objetivos (aunque funcione, sería un fracaso si…)**
- Pasar los stickers tarda más que en el Excel.
- Se pierden datos (sin respaldos) o se filtran datos de cédulas.
- Dos registros activos con el mismo ticket.
- Una interfaz genérica tipo "plantilla de admin" que el personal no siente propia.

## 3. Restricciones

- Presupuesto de servidor: **60 USD/año**.
- Datos personales sensibles (número de cédula, celular).
- El dispensador de tickets se reinicia al llegar a su límite: el número de ticket **no es único en el tiempo**.
- Tickets: `A###` en Alquiler, `R###` en Retiro; Devolución sin ticket.
- Desarrollador en solitario que maneja Docker.

## 4. Enfoques considerados

| Enfoque | Costo/año | A favor | En contra |
|---|---|---|---|
| **A. VPS (Hetzner CX22) + Docker Compose** | ≈ 55 USD | Costo fijo, control de datos, entorno de pruebas en el mismo servidor, sin cold starts | Mantenimiento del servidor |
| B. Cloudflare Workers + Neon gratis | 0 USD | Sin servidor que mantener | Prisma en Workers requiere adaptadores; Neon "duerme"; límites gratuitos cambiantes |
| C. PC del local | 0 USD | Sin costo | Sin acceso externo, respaldos manuales, sin entorno de pruebas |

Vercel descartado: el plan gratuito prohíbe uso comercial y el Pro (~20 USD/mes) excede el presupuesto.

**Elegido: A** (decisión del usuario; maneja Docker).

## 5. Decisiones tomadas por el usuario

- Stack: **Next.js + Prisma + PostgreSQL**.
- Hosting: **VPS con Docker** (opción A).
- Git con rama de pruebas `develop`; trabajo separado en requisitos técnicos y features.
- Usuarios con login y roles: Empleado de alquiler, Empleado de devolución, Administrador.
- Identificador propio por registro; el ticket es un dato más.
- El retiro de un apartado **actualiza** el registro existente y anota el ticket R (no crea uno nuevo).

## 6. Arquitectura

### 6.1 Aplicación
- **Next.js 15 (App Router) + TypeScript estricto**, un solo proyecto. Sin API REST separada: lecturas en Server Components, escrituras con **Server Actions**.
- **Prisma** como ORM y migraciones.
- **Validación**: Zod, esquemas compartidos entre formulario y servidor.
- **Formularios**: React Hook Form + Zod.
- **Autenticación**: Better Auth (usuario + contraseña, sesiones en la base de datos, plugin `admin` para roles y desactivación de usuarios). *Decisión del constructor.*
- **Autorización**: verificación de rol en **cada** Server Action y en el middleware de rutas; la UI oculta opciones, pero el servidor es quien bloquea.

Capas dentro del proyecto:

```
src/
  app/                 rutas (login, registros, buscar, reportes, usuarios)
  features/
    registros/         acciones, consultas, esquemas Zod, componentes
    usuarios/
    reportes/
  lib/                 prisma, auth, permisos, utilidades (saldo, grupo de 50)
  components/ui/       sistema de diseño propio
prisma/
  schema.prisma
  migrations/          incluye SQL manual del índice parcial
```

### 6.2 Modelo de datos

**Registro**
| Campo | Tipo | Nota |
|---|---|---|
| id | Int autoincremental | Identificador propio, nunca se reutiliza |
| ticketAlquiler | String `A\d{3,}` | Obligatorio |
| ticketRetiro | String `R\d{3,}` opcional | Solo apartados retirados |
| etapa | enum ALQUILER, RETIRO, DEVOLUCION | |
| esApartado | Boolean | Apartado = modalidad dentro de Alquiler |
| tipoGarantia | enum CEDULA, LICENCIA, CERT_VOTACION, PASAPORTE, NINGUNO | |
| numeroDocumento | String opcional | Obligatorio salvo NINGUNO |
| nombreCliente, celular | String | |
| descripcionAlquiler | String | |
| numeroPrendas | Int ≥ 1 | |
| valorTotal, valorRecibido | Decimal(10,2) | Saldo = total − recibido, calculado en la app con `calcularSaldo()` y en SQL de reportes (Prisma no soporta columnas generadas) |
| fechaApartado | Date opcional | |
| fechaAlquiler | Date | |
| fechaDevolucionAcordada | Date (opcional en apartado) | |
| fechaRetiroDisfraz | DateTime opcional | Se llena sola al pasar a Retiro |
| estadoDocumento | enum GUARDADO, RETIRADO | Empieza en GUARDADO (ver §6.2.1) |
| fechaRetiroDocumento | DateTime opcional | Se llena sola al marcar RETIRADO |
| observacion | String opcional | |
| createdAt, updatedAt | DateTime | createdAt = fecha de registro en el sistema |
| createdById, updatedById | FK Usuario | |
| deletedAt, deletedById | opcional | **Borrado lógico** (*decisión del constructor*: conserva la prueba ante reclamos) |

#### 6.2.1 Ciclo de vida del registro (*decisiones del constructor, basadas en lo dicho por el cliente*)

```
Alquiler directo:  ALQUILER/GUARDADO ─────────────────────► DEVOLUCION/RETIRADO
Apartado:          ALQUILER/GUARDADO ─(ticket R)─► RETIRO/GUARDADO ─► DEVOLUCION/RETIRADO
```

- Un **apartado** se crea con ticket A, abono, fecha de apartado y **lo que el cliente haya dejado** como garantía (puede ser NINGUNO). Al pasar a Retiro se anota el ticket R y, si corresponde, se modifica la garantía. Sin estado especial (decisión del usuario: "se escribe lo que dejó, nada más").
- **Marcar Retirado** = una sola acción que pone `etapa = DEVOLUCION`, `estadoDocumento = RETIRADO`, `fechaRetiroDocumento = ahora`. Es el cierre del registro.
- **No se puede marcar Retirado con saldo > 0** (el cliente dijo que el saldo se cancela antes de devolver el documento). La pantalla ofrece cobrar en el mismo paso.
- Garantía **NINGUNO**: sigue el mismo ciclo; "Retirado" significa "registro cerrado" (disfraz devuelto). Así su ticket se libera igual.
- Un registro RETIRADO no vuelve a GUARDADO salvo por el Admin (corrección), con bitácora.
- Esquemas Zod distintos por transición: `crearAlquiler`, `crearApartado`, `pasarARetiro`, `marcarRetirado`.

#### 6.2.2 Búsqueda por ticket + fecha
- La fecha de referencia es `fechaAlquiler` para tickets A y la fecha del paso a Retiro para tickets R (se guarda `fechaRetiroDisfraz`). Sin fecha, se listan todos los registros con ese ticket, abiertos primero y luego por fecha descendente.
- Series A y R independientes; la validación acepta 1 o más dígitos (`A\d+`), por si el dispensador supera 999.

**Reglas en la base de datos (no solo en código)**
- Grupo de 50: siempre con el número del **ticket A** (decisión del usuario).
- Índice único parcial: `UNIQUE (ticketAlquiler) WHERE estadoDocumento = 'GUARDADO' AND deletedAt IS NULL`; igual para `ticketRetiro`. Prisma no lo genera: va como SQL manual en una migración.
- `CHECK (valorRecibido >= 0 AND valorRecibido <= valorTotal)`.
- Índices para búsqueda: `ticketAlquiler`, `ticketRetiro`, `numeroDocumento`, y `pg_trgm` + `unaccent` sobre `nombreCliente`.

**Auditoría**: tabla `Bitacora` (registroId, usuarioId, acción, cambios JSON antes/después, fecha). Cada Server Action que escribe deja una fila en la misma transacción.

**Usuario**: tablas de Better Auth + `rol` (ALQUILER, DEVOLUCION, ADMIN) + `activo`.

**Derivados (no se guardan)**: saldo (`calcularSaldo`), grupo de 50 = `ceil(número del ticket / 50)`, "vencido" = `estadoDocumento = GUARDADO` y `fechaDevolucionAcordada < hoy`.

### 6.3 Permisos

| Acción | Alquiler | Devolución | Admin |
|---|---|---|---|
| Crear registro / apartado | ✔ | | ✔ |
| Buscar | ✔ | ✔ | ✔ |
| Pasar a Retiro (anotar ticket R) | ✔ | | ✔ |
| Corregir registros que él mismo creó el mismo día | ✔ | | ✔ |
| Modificar datos | | | ✔ |
| Cobrar saldo, cambiar garantía | | ✔ | ✔ |
| Marcar documento Retirado | | ✔ | ✔ |
| Eliminar (lógico) | | | ✔ |
| Reportes (por estado, vencidos) | | | ✔ |
| Gestionar usuarios | | | ✔ |

### 6.4 Pantallas

1. **Login**.
2. **Carga de stickers** (pantalla principal del rol Alquiler): formulario en el mismo orden del sticker, Tab entre campos, Enter guarda y limpia, sugiere el siguiente ticket, contador de "stickers cargados hoy", lista de los últimos guardados para detectar errores al vuelo.
3. **Buscar** (pantalla principal del rol Devolución): una sola caja que reconoce `A001`/`R001`, número de cédula o nombre; filtro de fecha; resultados con Guardado primero.
4. **Ficha del registro**: datos, grupo de 50, saldo destacado, acciones según rol (Pasar a Retiro, Cobrar, Modificar, Marcar Retirado), historial de cambios.
5. **Reportes** (Admin): documentos guardados por estado; vencidos con celular.
6. **Usuarios** (Admin).

### 6.5 Diseño visual

Dirección (*propuesta del constructor, a validar con mockups antes de la entrega 1*):
- **Metáfora del ticket**: los registros se muestran como tickets (borde troquelado, número grande en fuente monoespaciada `A001`), coherente con el mundo físico del local.
- **Estados con color con significado**: Guardado = ámbar (documento en custodia), Retirado = verde, Saldo pendiente = rojo coral; nunca color decorativo.
- Tipografía con carácter para títulos (p. ej. Bricolage Grotesque) + legible para datos (Inter) + monoespaciada para tickets y montos.
- Tailwind CSS v4 con **tokens propios** (colores, radios, sombras); componentes base de shadcn/ui **reestilizados**, no usados tal cual.
- Pensado para pantalla de escritorio del local, usable en tablet; alto contraste y objetivos grandes para uso rápido.
- Atajos de teclado visibles (`/` buscar, `N` nuevo registro).

### 6.6 Infraestructura

- **Servidor**: Hetzner CX22 (2 vCPU, 4 GB), Ubuntu 24.04, firewall (solo 22, 80, 443), acceso SSH por clave, actualizaciones automáticas de seguridad.
- **Docker Compose**:
  - `caddy`: proxy inverso + HTTPS automático.
  - `app-prod` (imagen `:latest` de `main`) y `app-dev` (imagen `:develop`).
  - `postgres:16` con dos bases: `garantias_prod` y `garantias_dev`.
  - `backup`: `pg_dump` diario de prod → Cloudflare R2 (capa gratuita), retención 30 días; prueba de restauración documentada.
- **Dominios**: subdominio gratuito al inicio (`*.duckdns.org` o similar) → dominio propio cuando el cliente lo pague. `pruebas.` para develop.
- **Imágenes**: Next.js en modo `standalone`, construidas en GitHub Actions y publicadas en GHCR (el servidor no compila).
- **Migraciones**: `prisma migrate deploy` al arrancar el contenedor.
- **Secretos**: `.env` solo en el servidor y en GitHub Secrets; nunca en el repo.

### 6.7 Git y entrega continua

Estrategia **Git Flow ligero** (pedido por el usuario):

```
main      ← producción, protegida, solo recibe merges desde develop (release) o hotfix
develop   ← pruebas, se despliega solo en pruebas.<dominio>
  feat/HU-<n>-<desc>     features (historias de usuario)
  chore/RT-<n>-<desc>    requisitos técnicos (infra, configuración, CI, base)
  fix/HU-<n>-<desc>      correcciones en develop
hotfix/<desc>            desde main, vuelve a main y a develop
```

- Feature/requisito → PR a `develop` con **squash merge**, título Conventional Commit, `Refs HU-n` / `Refs RT-n`.
- `develop` → `main` con **merge commit** al cerrar cada entrega + etiqueta SemVer: Entrega 1 = `v0.1.0`… producción estable = `v1.0.0`.
- Protección: `main` y `develop` sin push directo ni force-push; CI en verde obligatorio.
- CI (GitHub Actions) en cada PR: lint, typecheck, pruebas unitarias e integración (Postgres como servicio), build.
- CD: push a `develop` → imagen `:develop` → despliegue en pruebas por SSH. Tag `v*` en `main` → imagen `:latest` → producción.

### 6.8 Pruebas

- **Unitarias (Vitest)**: saldo, grupo de 50, sugerencia de siguiente ticket, esquemas Zod, matriz de permisos.
- **Integración (Vitest + Postgres real)**: índice único parcial, transacción registro + bitácora, búsquedas.
- **E2E (Playwright)**, flujos críticos: login por rol, cargar sticker con teclado, buscar y marcar Retirado, pasar apartado a Retiro.

### 6.9 Requisitos técnicos (RT) previos a las historias

RT-1 repositorio y convenciones · RT-2 proyecto Next.js + calidad (ESLint, Prettier, TS estricto) · RT-3 Prisma + esquema + migración con índice parcial · RT-4 sistema de diseño (tokens, tipografías, componentes base) · RT-5 autenticación y permisos · RT-6 Docker + CI · RT-7 servidor, Caddy, despliegue y respaldos · RT-8 importación del Excel actual.

**RT-8 Importación del Excel** (pedido por el usuario; se ejecuta una vez, antes de pasar a producción la Entrega 1):
- Script de línea de comandos (`pnpm import:excel <archivo.xlsm>`), no pantalla: es una migración única. *Decisión del constructor.*
- Lee la tabla de la hoja actual (columnas: Número de Turno, Etapa de Atención, Tipo de Garantía, Nombre del cliente, Celular, Descripción del Alquiler, Nro. de Prendas, Valor Total, Valor Recibido, Observación). El saldo no se importa: se recalcula.
- Normaliza: tickets a mayúsculas y sin espacios, tipo de garantía a su enum ("cedula" → CEDULA), montos a decimal, etapa al enum.
- Datos que el Excel no tiene: `fechaAlquiler` = fecha de importación, `numeroDocumento` vacío, `fechaDevolucionAcordada` vacía, `createdBy` = usuario "importación"; cada fila queda marcada `origen = EXCEL`.
- Estado: GUARDADO, salvo que la observación indique retiro ("retirad…"), que se importa como RETIRADO.
- Modo `--simulacion` (por defecto): no escribe, genera un informe con filas válidas, filas con errores y **tickets duplicados abiertos** (choque con el índice único). Con `--aplicar` importa todo en una transacción; las filas en conflicto no se importan y quedan en el informe para corregir a mano.
- Pruebas con un Excel de ejemplo anonimizado.

### 6.10 Entregas

| Entrega | Contenido | Versión |
|---|---|---|
| 0 | RT-1 a RT-7 (base lista en pruebas) | — |
| 1 | HU 1, 2, 4, 6, 7, 8, 11, 12, 13, 14, 20, 21, 22 + RT-8 (importación antes del arranque) | v0.1.0 |
| 2 | HU 3, 5, 10, 15, 16, 17 | v0.2.0 |
| 3 | HU 9, 18, 19 | v1.0.0 |

## 7. Decisiones del constructor (revisar al leer)
- Ciclo de vida (§6.2.1).
- No se marca Retirado con saldo pendiente.
- El rol Alquiler puede corregir lo que cargó el mismo día (para corregir errores al pasar stickers).
- Borrado lógico en vez de borrado real.
- Better Auth para autenticación.
- Orden del formulario = orden de columnas del Excel actual (Ticket, Etapa, Garantía, Nombre, Celular, Descripción, Prendas, Total, Recibido, Observación) + documento y fechas; se ajusta al ver un sticker real.
- Fecha de referencia para "ticket + fecha" (§6.2.2).

## 7.1 Queda a criterio del constructor
- Paleta exacta y tipografías finales (tras mockups aprobados).
- Librería de componentes base concreta.
- Detalle del script de respaldo y monitoreo (p. ej. Uptime Kuma o healthcheck externo gratuito).

## 8. Pendiente con el cliente (no bloquea el inicio)
- Confirmar roles y permisos (§6.3).
- Dominio propio: cuándo y quién lo paga.
- Una foto de un sticker real y una copia del Excel con datos para probar la importación.
