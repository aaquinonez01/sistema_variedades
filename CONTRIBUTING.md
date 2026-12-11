# Convenciones de trabajo

## Ramas

| Rama                  | Para qué                                         | Nace de   | Se fusiona en                |
| --------------------- | ------------------------------------------------ | --------- | ---------------------------- |
| `main`                | Producción. Siempre desplegable.                 | —         | —                            |
| `develop`             | Pruebas (`pruebas.<dominio>`).                   | `main`    | `main` al cerrar una entrega |
| `chore/RT-<n>-<desc>` | Requisitos técnicos (infra, configuración, base) | `develop` | `develop`                    |
| `feat/HU-<n>-<desc>`  | Historias de usuario                             | `develop` | `develop`                    |
| `fix/HU-<n>-<desc>`   | Correcciones detectadas en pruebas               | `develop` | `develop`                    |
| `hotfix/<desc>`       | Urgencias en producción                          | `main`    | `main` y `develop`           |

- Nombres en minúscula y kebab-case: `feat/HU-7-buscar-por-ticket`.
- Una rama = un propósito, vida corta (pocos días).
- Ramas de trabajo → `develop` con **squash merge** (un commit por historia/requisito).
- `develop` → `main` con **merge commit** y etiqueta SemVer al cerrar cada entrega (`v0.1.0`, `v0.2.0`, `v1.0.0`).
- `main` y `develop` protegidas: sin push directo ni force-push, CI en verde obligatorio.

## Commits (Conventional Commits)

```
<tipo>(<alcance>): <descripción en imperativo, minúscula, sin punto>

<cuerpo opcional: qué y por qué>

Refs HU-n | Refs RT-n
```

Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

- Commits pequeños y atómicos; no mezclar refactor con funcionalidad.
- Antes de cada commit: `git status` y `git diff --staged`. Nunca commitear `.env`.

## Antes de abrir un PR

`npm run lint && npm run typecheck && npm test && npm run test:int && npm run build`
