# Plan: app privada en Grok Build + registro de pesos

**Estado:** F1+F2+F3 **implementados** en `app/` (sin publicar).  
**Pages:** sigue en [GitHub Pages](https://sazeiro.github.io/entreno-santi/) · push a `main` sin cambios de comportamiento · SW `entreno-v12`.  
**App nueva:** carpeta `app/` (Next.js) · Postgres · sign-in Grok Build · **solo Santi**.

Decisiones de Santi (2026-12-14):

1. Solo él registra kilos.  
2. Historial completo desde el día 1 + vista por ejercicio (último / mejor); modelo listo para métricas.  
3. **No** se corta Pages: el plantel sigue con el sitio estático; esta es una app aparte.  
4. Visibilidad **privada** (sign-in Grok Build).

---

## 1. Cómo está hoy (Pages — intacto)

Sitio 100 % estático en la **raíz del repo**: `index.html`, `app.js`, `logic.js`, `plan.json`, `sw.js`, etc.  
Estado local: `entreno:posicion`, `sesion:YYYY-MM-DD`, `campo:<lunes>`. Sin kilos.  
Chequeos: `node check.mjs`.

---

## 2. Arquitectura implementada

| Pieza | Dónde |
| --- | --- |
| Pages (plantel) | Raíz del repo → GitHub Pages |
| App privada Santi | `app/` → Grok Build Apps (cuando él publique) |
| Plan compartido | `plan.json` + `logic.js` en raíz; `app/scripts/sync-shared.mjs` copia a `app/public` y `app/src/lib` |
| DB | `app/cursor-app.json` + `app/migrations/001_set_logs.sql` |
| Identidad | `app/cursor/identity.js` (add-app-identity) |
| API | `/api/weights`, `/last`, `/summary`, `/export`, `/api/me` |
| UI | Next App Router: Hoy / Semana / Historial + inputs kg×reps por serie |
| Offline | IndexedDB cola + localStorage por serie; sync al volver online |

### Esquema `set_logs`

Por serie: `owner_sub`, `stage`, `fecha`, `posicion`, `fase_id`, `sesion_id`, `bloque_titulo`, `ejercicio`, `serie_n`, `kg`, `reps`, `rpe`, `nota`, `client_id` (UUID, upsert offline). Índices por `(owner_sub, stage, ejercicio, fecha)` para historial y progresión.

---

## 3. UX gym

- Bajo cada ejercicio con dosis tipo `4×6`: filas S1…Sn con **kg** y **reps**.  
- Hint **Último: XX kg**.  
- Guardado local inmediato; sync a API; mensaje si no hay señal.  
- Pestaña / ruta Historial: lista por ejercicio → series; mejor marca + último.  
- Export CSV en pie y en historial.  
- PWA: `manifest` + `sw.js` en `app/public` (API no se cachea).

---

## 4. Login

App **privada**: gate de Grok Build. Sin login casero. Datos por `identity.sub` + `stage` (preview vs production).  
El plantel **no** usa esta app; sigue en Pages.

---

## 5. Fases

| Fase | Criterio | Estado |
| --- | --- | --- |
| F1 | App en Grok Build con el mismo plan (sync) | Código listo; **publicación pendiente de Santi** |
| F2 | Registro kg/reps, último peso, offline | Hecho |
| F3 | Historial por ejercicio + CSV | Hecho |
| F4 | Corte Pages | **Cancelado** — Pages convive |

### Actualizar `plan.json`

1. Editar raíz (como siempre) → push a `main` actualiza Pages.  
2. En `app/`: `npm run sync` (o prebuild) y republicar la app privada.

---

## 6. Riesgos (sigue vigente)

Límites no publicados, sin dominio propio documentado, posible unpublish → **export CSV** periódico. Rollback del plan del plantel = Pages intacto. La app privada se puede dejar de usar sin afectar al club.

---

## 7. Cómo probar local (sin publicar)

```bash
node check.mjs          # Pages / plan
cd app && npm install && npm run dev   # http://127.0.0.1:3000
cd app && npm test      # API + PGlite
```

Viewer local simulado (`cursor/identity.dev.js`). Publicar solo cuando Santi elija URL y pulse Publish.
