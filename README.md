# Registro de Garantías

Página web interna para un local de alquiler de disfraces: registra los documentos de garantía (cédula, licencia, certificado de votación, pasaporte) que dejan los clientes, permite buscarlos por ticket, nombre o cédula, cobrar saldos y dejar constancia de cuándo se devolvió cada documento.

- Especificación: [docs/specs/2026-12-09-registro-garantias-design.md](docs/specs/2026-12-09-registro-garantias-design.md)
- Historias de usuario: [docs/specs/historias-de-usuario-v3.md](docs/specs/historias-de-usuario-v3.md)
- Convenciones de trabajo: [CONTRIBUTING.md](CONTRIBUTING.md)

## Stack

Next.js (App Router, TypeScript) · Prisma · PostgreSQL 16 · Better Auth · Tailwind CSS · Docker · Caddy.

## Desarrollo local

Se completa a medida que avanza la Fundación (RT-2 a RT-7).

### Requisitos

Node 24, Docker Desktop. En Windows, abrir la terminal en `C:\...` (unidad en mayúscula): con `c:\` Vitest carga dos copias de sí mismo y falla.

### Primeros pasos

```bash
cp .env.example .env      # y ajustar secretos
npm install               # genera el cliente de Prisma
npm run db:up             # PostgreSQL local (dev, test y shadow)
npm run db:migrate        # aplica migraciones a la base de desarrollo
npm run dev               # http://localhost:3000
```

### Pruebas

```bash
npm test                  # unitarias
npm run test:int          # integración contra PostgreSQL real (base garantias_test)
```
