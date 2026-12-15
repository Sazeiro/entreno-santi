# Entreno Santi

PWA estática del plan físico del Plantel Superior de Club San Carlos (**GitHub Pages**).

- Pregunta **Forward / Back** y muestra PLAN FORWARDS o PLAN BACKS.
- Backs: gym Lapo 14–27/12 (tentativo). Forwards: vigente hasta el 22/12 (aviso desde el 23/12).
- Chequeos: `node check.mjs`
- Sitio público: https://sazeiro.github.io/entreno-santi/

## App privada (registro de kilos)

Carpeta [`app/`](./app/): Next.js + Postgres + sign-in Grok Build, **solo para Santi**. No reemplaza Pages.

- Plan compartido: `plan.json` / `logic.js` (sync desde la raíz).
- Plan de migración: [`docs/plan-migracion-grok-build.md`](./docs/plan-migracion-grok-build.md).
- Local: `cd app && npm install && npm run dev`
