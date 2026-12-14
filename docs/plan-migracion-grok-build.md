# Plan: migrar Entreno Santi a Grok Build Apps + registro de pesos

**Estado:** plan (sin implementar).  
**Hoy:** PWA estática en [GitHub Pages](https://sazeiro.github.io/entreno-santi/) · deploy = push a `main` · SW `entreno-v12`.  
**Fuentes:** código actual (`app.js`, `logic.js`, `plan.json`, `sw.js`, `check.mjs`) + [docs Apps](https://docs.grok.com/build/agents-window/cloud-agent/apps).

---

## 1. Cómo está hoy

### Arquitectura
Sitio 100 % estático: `index.html` + módulos ES (`app.js`, `logic.js`) + `plan.json` + `styles.css` + `manifest.webmanifest` + `sw.js` + íconos. Sin servidor, sin API, sin base de datos. Tests: `node check.mjs` (lógica + consistencia del plan).

Flujo: el usuario elige **Forward / Back** → se filtra el plan → vistas **Hoy** / **Semana** según fecha (zona `America/Argentina/Buenos_Aires`). El SW cachea el shell (cache-first) y `plan.json` (network-first, con fallback a cache).

### Estado que se guarda (solo en este teléfono)
| Clave | Qué |
| --- | --- |
| `entreno:posicion` | `forward` \| `back` |
| `sesion:YYYY-MM-DD` | sesión elegida a mano (fases con `selectorManual`) |
| `campo:<lunes>` | opciones de campo hechas esa semana (JSON array) |
| `entreno:grupo` | legado Seven: se ignora y se borra |

**No hay registro de kilos ni historial de series.** Las dosis del gym vienen como texto en `plan.json` (`filas: [ejercicio, "4×6"]`); no hay IDs de ejercicio ni series numeradas en datos.

### Quién la usa
Nombre y branding: **Entreno Santi**, pero el producto es el plan del **Plantel Superior (Club San Carlos)**: pregunta de puesto, planes distintos Forward/Back, mínimos por puesto, texto de Pereira (“No usen pesos bajos…”). En GitHub Pages es **pública** (cualquiera con el link). En la práctica puede usarla solo Santi o varios jugadores del plantel; el código ya contempla multi-puesto / multi-dispositivo sin cuenta (cada teléfono guarda lo suyo).

### Cómo se actualiza el plan hoy
Personal Trainer (Lapo / Pereira) manda el plan → se edita `plan.json` (y a veces `check.mjs` / copy) → bump de `VERSION` en `sw.js` → push a `main` → Pages publica. `actualizado` en el JSON se muestra en el pie.

---

## 2. Arquitectura objetivo (mínima)

### Principio
Reusar el front actual casi intacto. Agregar lo mínimo de servidor para Postgres + identidad. No reescribir la UX del calendario.

### Stack propuesto (el más chico razonable)
- **Next.js (App Router)** o equivalente detectado por el host de Grok Build Apps: sirve estáticos + route handlers.
- Carpetas: front actual en `public/` (o equivalente) para no tocar rutas relativas del PWA; API en `app/api/...`.
- Declarar Postgres: `cursor-app.json` → `{ "database": "postgres" }` + `migrations/*.sql`.
- Acceso DB: módulo server-only con `pg` + PGlite local (patrón Apps database).
- Identidad (si app privada/team): `add-app-identity` → `getIdentity` / `requireIdentity` server-side; **sin** auth casera ni tabla `users` para login.
- Mantener `logic.js` + `check.mjs` para el plan; el registro de pesos es capa aparte.

### Esquema Postgres (registro de pesos)
Una fila = una **serie** de un ejercicio en una sesión concreta.

```sql
-- migrations/001_set_logs.sql
create table set_logs (
  id              bigserial primary key,
  owner_sub       text not null,           -- identity.sub (app privada) o 'anon' / device_id (si pública)
  device_id       text,                    -- UUID local para sync / multi-dispositivo
  fecha           date not null,           -- día del plan (YYYY-MM-DD, zona BA)
  posicion        text,                    -- forward | back
  fase_id         text,
  sesion_id       text,                    -- id en plan.json (ej. Lun, Mar)
  bloque_titulo   text,                    -- "Bloque 1" (plan no tiene id estable de bloque)
  ejercicio       text not null,           -- nombre tal cual en filas[]
  serie_n         smallint not null check (serie_n >= 1),
  kg              numeric(6,2) not null check (kg >= 0),
  reps            smallint,                -- opcional; si null, se asume la meta del plan
  rpe             numeric(3,1),            -- opcional 1–10
  nota            text,
  client_id       uuid not null,           -- id local para upsert / offline
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (owner_sub, client_id)
);

create index set_logs_owner_ejercicio_fecha
  on set_logs (owner_sub, ejercicio, fecha desc);
create index set_logs_owner_fecha
  on set_logs (owner_sub, fecha desc);
```

Notas: el plan no tiene IDs de ejercicio; se clavea por **nombre de texto** (+ normalización ligera al consultar “último peso”). `bloque_titulo` + `sesion_id` + `fecha` desambiguan el contexto.

### API mínima
| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/weights/last?ejercicio=` | último kg (y reps) de ese ejercicio para el viewer |
| `GET` | `/api/weights?desde=&hasta=` | historial / sync pull |
| `POST` | `/api/weights` | upsert batch de series (`client_id`) |
| `GET` | `/api/weights/export.csv` | backup |

Auth: en app **privada/team**, `requireIdentity` y filtrar por `owner_sub`. En **pública**, sin identity documentada para terceros → o bien solo `device_id` (datos por teléfono, frágil) o password generada por el host (cualquiera con el link+clave); ver §4.

Respuestas con `Cache-Control: private, no-store` cuando dependan del viewer.

---

## 3. UX en el gym (celular)

1. **En la vista Hoy**, debajo de cada fila de ejercicio (o al tocar la dosis), lista de series (p. ej. 4 inputs si dice `4×6`).
2. Cada serie: **kg** (foco principal, teclado numérico), reps opcionales, RPE/nota colapsados.
3. **Hint “último: XX kg”** al abrir el ejercicio (`GET /api/weights/last` o cache local).
4. Guardar al blur / Enter / “listo” → cola local inmediata; sync en background.
5. **Offline:** IndexedDB (o localStorage versionado) con cola `{ client_id, ...payload, syncedAt }`. Al volver online, `POST` batch + reconcile por `client_id`. El SW actual solo cachea GET del mismo origin: ampliar cuidado — no cachear POSTs; mantener network-first para API.
6. **PWA:** conservar `manifest` + SW; bump de `VERSION` en cada publish; `start_url`/`scope` relativos al nuevo host.
7. No bloquear el entrenamiento si la API falla: el plan sigue leyéndose como hoy.

---

## 4. Login / visibilidad

| Opción | Quién entra | Implica para otros jugadores | Datos de pesos |
| --- | --- | --- | --- |
| **A. Privada** (recomendación inicial) | Solo Santi (cuenta Grok Build) | El plantel **no** entra salvo invite como Viewer/Editor con cuenta Grok Build | `owner_sub` = Santi; sync entre sus dispositivos |
| **B. Team** | Miembros del team Grok Build invitados | Solo quienes tengan Grok Build en el team | Filas por `owner_sub` de cada uno |
| **C. Pública** | Cualquiera con el link | Como hoy en Pages: todo el plantel puede ver el plan | **Sin sign-in de terceros documentado.** Pesos por `device_id` local (no hay cuenta) o app con password generada (cualquiera que la sepa) |

**Importante:** el sign-in de Grok Build aplica a apps **privadas/team**. No está documentado un login público para jugadores sin cuenta Grok Build. Si el plantel debe registrar kilos sin cuentas Grok Build, hace falta decidir (password compartida, otra identidad, o solo Santi registra).

API keys (`x-cursor-app-token`) sirven para scripts/CI, no para jugadores en el celular.

---

## 5. Fases y verificación

### F1 — Deploy idéntico en Grok Build (sin datos nuevos)
- Empaquetar el sitio estático actual y publicarlo en Apps (sin Postgres aún, o DB vacía sin UI de pesos).
- **Verificar:** mismo flujo Forward/Back, Hoy/Semana, offline del shell + plan, instalación PWA, `check.mjs` verde. URL Grok Build ≠ Pages; Pages sigue viva.
- **No** cortar Pages.

### F2 — Registro de pesos
- Migración `set_logs`, API, UI por serie, cola offline, “último peso”.
- **Verificar:** cargar 4×6 en celular; matar red → seguir cargando → al reconectar aparecen en DB; otro dispositivo del mismo `owner_sub` (si privada) ve el último peso.

### F3 — Historial / progresión
- Vista simple: por ejercicio, últimas N fechas / gráfico liviano.
- Export CSV desde la app.
- **Verificar:** export abre en Sheets; progresión coherente con lo cargado en F2.

### F4 — Corte de GitHub Pages
- Redirect o aviso en Pages hacia la URL Grok Build **solo** cuando F2 esté estable y Santi confirme.
- Dejar el repo listo para rollback (ver §6).

### Actualización de `plan.json` (Personal Trainer)
Sin cambio de proceso de contenido: se sigue editando `plan.json` en el repo + `check.mjs` + bump SW.  
**Cambio de canal:** en vez de (o además de) push → Pages, el agent/CI **republica** la app en Grok Build (`publish-app` / update). Mientras coexistán F1–F3, se puede seguir pusheando a Pages **y** republicar Apps, o solo Apps si se acuerda. El campo `actualizado` y el pie siguen siendo la señal de “plan nuevo”.

---

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Límites de hosting/DB **no publicados** (cuotas, tamaño) | App chica; export periódico; no guardar blobs |
| **Sin dominio propio documentado** (subdominio de plataforma) | Aceptar URL de Apps; Pages como backup de lectura del plan |
| App puede **bajarse** (retención Enterprise, ToS, unpublish) | Export CSV; repo GitHub conserva `plan.json` y código; rollback a Pages |
| Pérdida de DB al unpublish | Backup: `GET /api/weights/export.csv` + recordatorio mensual |
| SW/cache stale tras migrar de host | Bump `VERSION`; usuarios reinstalan o hard-refresh una vez |
| Nombres de ejercicio cambian en planes nuevos | “Último peso” por match de texto; opcional alias después |
| Offline + sync duplicado | `client_id` UUID + `unique (owner_sub, client_id)` |
| Rollback | Pages sigue sirviendo el estático hasta F4; revertir commits de API no borra el plan en Git |

---

## 7. Preguntas abiertas (Santi)

1. **¿Solo vos registrás kilos, o también otros del plantel?** (define A privada vs C pública / password).
2. **¿Querés historial por ejercicio desde el día 1 (F3 junto a F2) o primero solo “último peso” en la sesión?**
3. **¿Al cortar Pages preferís redirect automático o dejar el link viejo con un aviso y el link nuevo?**
4. **¿Los kilos son privados tuyos o el staff (Lapo/Pereira) debería poder verlos algún día?**

---

## Fuera de alcance de este plan
Implementación, `publish-app`, cambios a `main`, y cualquier deploy en vivo.
