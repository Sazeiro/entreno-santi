#!/usr/bin/env node
// Tests de parseo + API de pesos contra PGlite (sin DATABASE_URL).
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

process.chdir(new URL("..", import.meta.url).pathname);

// Unit: parseDosis (duplicado mínimo para no depender del bundler)
function parseDosis(dosis) {
  const s = String(dosis || "");
  const m = s.match(/(\d+)\s*[×xX]\s*(\d+)/);
  if (m) return { series: Math.min(Math.max(+m[1], 1), 12), reps: +m[2] };
  const m2 = s.match(/(\d+)\s*[×xX]/);
  if (m2) return { series: Math.min(Math.max(+m2[1], 1), 12), reps: null };
  return { series: 0, reps: null };
}

let failed = 0;
function ok(cond, msg) {
  if (cond) console.log("ok  " + msg);
  else {
    console.error("FAIL " + msg);
    failed++;
  }
}

ok(parseDosis("4×6").series === 4 && parseDosis("4×6").reps === 6, "parse 4×6");
ok(parseDosis("4x8").series === 4 && parseDosis("4x8").reps === 8, "parse 4x8");
ok(parseDosis("Bronco 4:40").series === 0, "parse no-series");

// CSV helper
function rowsToCsv(rows) {
  const header = ["fecha", "ejercicio", "serie_n", "kg"];
  const lines = [header.join(",")];
  for (const r of rows) lines.push([r.fecha, r.ejercicio, r.serie_n, r.kg].join(","));
  return lines.join("\n");
}
ok(rowsToCsv([{ fecha: "2026-12-14", ejercicio: "Pecho", serie_n: 1, kg: 100 }]).includes("Pecho"), "csv");

// Boot next server and hit API with simulated identity (dev viewer)
const port = 3457;
const child = spawn(
  "npx",
  ["next", "dev", "-p", String(port), "-H", "127.0.0.1"],
  {
    env: {
      ...process.env,
      DATABASE_URL: "",
      CURSOR_APP_ID: "",
      VERCEL: "",
      PGLITE_PATH: ".pglite-test",
      NODE_ENV: "development",
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  },
);

let ready = false;
child.stdout.on("data", (b) => {
  const t = b.toString();
  if (t.includes("Ready") || t.includes("started server")) ready = true;
});
child.stderr.on("data", (b) => {
  const t = b.toString();
  if (t.includes("Ready") || t.includes("Local:")) ready = true;
});

const deadline = Date.now() + 90000;
while (!ready && Date.now() < deadline) await sleep(400);

if (!ready) {
  console.error("FAIL next dev no arrancó");
  child.kill("SIGTERM");
  process.exit(1);
}

const base = `http://127.0.0.1:${port}`;

async function j(path, init) {
  const r = await fetch(base + path, init);
  const text = await r.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: r.status, body };
}

try {
  const me = await j("/api/me");
  ok(me.status === 200 && me.body.email === "dev@example.com", "GET /api/me (viewer simulado)");

  const client_id = crypto.randomUUID();
  const post = await j("/api/weights", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      items: [
        {
          client_id,
          fecha: "2026-12-14",
          posicion: "back",
          fase_id: "backs-labonia-dic14",
          sesion_id: "Lun",
          bloque_titulo: "Bloque 1",
          ejercicio: "Sentadilla frontal",
          serie_n: 1,
          kg: 120,
          reps: 6,
        },
      ],
    }),
  });
  ok(post.status === 200 && post.body.rows?.length === 1, "POST /api/weights");

  const last = await j("/api/weights/last?ejercicio=" + encodeURIComponent("Sentadilla frontal"));
  ok(last.status === 200 && Number(last.body.last?.kg) === 120, "GET last kg");

  const sum = await j("/api/weights/summary");
  ok(sum.status === 200 && (sum.body.summary || []).some((s) => s.ejercicio === "Sentadilla frontal"), "summary");

  const hist = await j("/api/weights/summary?ejercicio=" + encodeURIComponent("Sentadilla frontal"));
  ok(hist.status === 200 && Number(hist.body.mejor_kg) === 120, "historial ejercicio");

  const csv = await fetch(base + "/api/weights/export");
  const csvText = await csv.text();
  ok(csv.status === 200 && csvText.includes("Sentadilla frontal"), "export CSV");

  // idempotent upsert
  const post2 = await j("/api/weights", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      items: [
        {
          client_id,
          fecha: "2026-12-14",
          ejercicio: "Sentadilla frontal",
          serie_n: 1,
          kg: 125,
          reps: 5,
        },
      ],
    }),
  });
  const last2 = await j("/api/weights/last?ejercicio=" + encodeURIComponent("Sentadilla frontal"));
  ok(post2.status === 200 && Number(last2.body.last?.kg) === 125, "upsert mismo client_id");
} catch (e) {
  console.error("FAIL request", e);
  failed++;
} finally {
  try {
    if (child.pid) process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
  await sleep(800);
  try {
    if (child.pid) process.kill(-child.pid, "SIGKILL");
  } catch {}
  try {
    const { execSync } = await import("node:child_process");
    execSync(`fuser -k ${port}/tcp 2>/dev/null || true`);
  } catch {}
}

if (failed) {
  console.error("\n" + failed + " fallos");
  process.exit(1);
}
console.log("\nTodos los tests de pesos OK");
