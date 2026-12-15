# Entreno Santi · app privada (Grok Build)

App **aparte** del sitio público en GitHub Pages. Solo Santi (sign-in Grok Build). Registra kg/reps por serie, historial y export CSV.

## Relación con Pages

- Fuente del plan: `../plan.json` y `../logic.js` (el mismo que usa Pages).
- `npm run sync` (también en predev/prebuild) copia plan + logic + íconos a esta carpeta.
- **No** reemplaza ni corta https://sazeiro.github.io/entreno-santi/

## Local

```bash
cd app
npm install
npm run dev          # http://127.0.0.1:3000 — viewer simulado (identity.dev)
npm test             # API + PGlite
```

## Publicar (cuando Santi lo decida)

`publish-app` con `project_dir: app`, visibilidad **private**, Postgres vía `cursor-app.json`. No publicar desde este agente salvo pedido explícito.
