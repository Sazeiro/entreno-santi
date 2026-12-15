import { sql } from "./db";

export type SetLogInput = {
  client_id: string;
  device_id?: string | null;
  fecha: string;
  posicion?: string | null;
  fase_id?: string | null;
  sesion_id?: string | null;
  bloque_titulo?: string | null;
  ejercicio: string;
  serie_n: number;
  kg: number;
  reps?: number | null;
  rpe?: number | null;
  nota?: string | null;
};

export type SetLogRow = SetLogInput & {
  id: number;
  owner_sub: string;
  stage: string;
  created_at: string;
  updated_at: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseDosis(dosis: string): { series: number; reps: number | null } {
  const s = String(dosis || "");
  const m = s.match(/(\d+)\s*[×xX]\s*(\d+)/);
  if (m) return { series: Math.min(Math.max(+m[1], 1), 12), reps: +m[2] };
  const m2 = s.match(/(\d+)\s*[×xX]/);
  if (m2) return { series: Math.min(Math.max(+m2[1], 1), 12), reps: null };
  return { series: 0, reps: null };
}

export function validateSetLog(raw: unknown): SetLogInput | string {
  if (!raw || typeof raw !== "object") return "payload inválido";
  const o = raw as Record<string, unknown>;
  const client_id = String(o.client_id || "");
  if (!UUID_RE.test(client_id)) return "client_id inválido";
  const fecha = String(o.fecha || "");
  if (!DATE_RE.test(fecha)) return "fecha inválida";
  const ejercicio = String(o.ejercicio || "").trim();
  if (!ejercicio || ejercicio.length > 200) return "ejercicio inválido";
  const serie_n = Number(o.serie_n);
  if (!Number.isInteger(serie_n) || serie_n < 1 || serie_n > 20) return "serie_n inválido";
  const kg = Number(o.kg);
  if (!Number.isFinite(kg) || kg < 0 || kg > 9999) return "kg inválido";
  const reps = o.reps == null || o.reps === "" ? null : Number(o.reps);
  if (reps != null && (!Number.isInteger(reps) || reps < 0 || reps > 200)) return "reps inválido";
  const rpe = o.rpe == null || o.rpe === "" ? null : Number(o.rpe);
  if (rpe != null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10)) return "rpe inválido";
  return {
    client_id,
    device_id: o.device_id == null ? null : String(o.device_id).slice(0, 80),
    fecha,
    posicion: o.posicion == null ? null : String(o.posicion).slice(0, 40),
    fase_id: o.fase_id == null ? null : String(o.fase_id).slice(0, 80),
    sesion_id: o.sesion_id == null ? null : String(o.sesion_id).slice(0, 80),
    bloque_titulo: o.bloque_titulo == null ? null : String(o.bloque_titulo).slice(0, 120),
    ejercicio,
    serie_n,
    kg,
    reps,
    rpe,
    nota: o.nota == null ? null : String(o.nota).slice(0, 500),
  };
}

export async function upsertSets(ownerSub: string, stage: string, items: SetLogInput[]) {
  const out: SetLogRow[] = [];
  for (const it of items) {
    const rows = await sql<SetLogRow>(
      `insert into set_logs (
        owner_sub, stage, device_id, fecha, posicion, fase_id, sesion_id,
        bloque_titulo, ejercicio, serie_n, kg, reps, rpe, nota, client_id, updated_at
      ) values (
        $1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::uuid, now()
      )
      on conflict (owner_sub, stage, client_id) do update set
        device_id = excluded.device_id,
        fecha = excluded.fecha,
        posicion = excluded.posicion,
        fase_id = excluded.fase_id,
        sesion_id = excluded.sesion_id,
        bloque_titulo = excluded.bloque_titulo,
        ejercicio = excluded.ejercicio,
        serie_n = excluded.serie_n,
        kg = excluded.kg,
        reps = excluded.reps,
        rpe = excluded.rpe,
        nota = excluded.nota,
        updated_at = now()
      returning *`,
      [
        ownerSub,
        stage,
        it.device_id ?? null,
        it.fecha,
        it.posicion ?? null,
        it.fase_id ?? null,
        it.sesion_id ?? null,
        it.bloque_titulo ?? null,
        it.ejercicio,
        it.serie_n,
        it.kg,
        it.reps ?? null,
        it.rpe ?? null,
        it.nota ?? null,
        it.client_id,
      ],
    );
    if (rows[0]) out.push(rows[0]);
  }
  return out;
}

export async function lastForExercise(ownerSub: string, stage: string, ejercicio: string) {
  const rows = await sql<{ kg: string; reps: number | null; fecha: string; serie_n: number }>(
    `select kg, reps, fecha::text as fecha, serie_n
     from set_logs
     where owner_sub = $1 and stage = $2 and lower(ejercicio) = lower($3)
     order by fecha desc, updated_at desc, serie_n desc
     limit 1`,
    [ownerSub, stage, ejercicio],
  );
  return rows[0] || null;
}

export async function historyForExercise(ownerSub: string, stage: string, ejercicio: string) {
  return sql<SetLogRow>(
    `select id, owner_sub, stage, device_id, fecha::text as fecha, posicion, fase_id, sesion_id,
            bloque_titulo, ejercicio, serie_n, kg, reps, rpe, nota, client_id,
            created_at::text as created_at, updated_at::text as updated_at
     from set_logs
     where owner_sub = $1 and stage = $2 and lower(ejercicio) = lower($3)
     order by fecha desc, serie_n asc, updated_at desc`,
    [ownerSub, stage, ejercicio],
  );
}

export async function exerciseSummary(ownerSub: string, stage: string) {
  return sql<{
    ejercicio: string;
    sesiones: string;
    ultimo_kg: string;
    ultimo_fecha: string;
    mejor_kg: string;
    mejor_fecha: string;
  }>(
    `select
       ejercicio,
       count(distinct fecha)::text as sesiones,
       (array_agg(kg order by fecha desc, updated_at desc))[1]::text as ultimo_kg,
       (array_agg(fecha order by fecha desc, updated_at desc))[1]::text as ultimo_fecha,
       max(kg)::text as mejor_kg,
       (array_agg(fecha order by kg desc, fecha desc))[1]::text as mejor_fecha
     from set_logs
     where owner_sub = $1 and stage = $2
     group by ejercicio
     order by max(fecha) desc, ejercicio asc`,
    [ownerSub, stage],
  );
}

export async function listRange(ownerSub: string, stage: string, desde?: string, hasta?: string) {
  if (desde && hasta) {
    return sql<SetLogRow>(
      `select * from set_logs
       where owner_sub = $1 and stage = $2 and fecha >= $3::date and fecha <= $4::date
       order by fecha desc, ejercicio, serie_n`,
      [ownerSub, stage, desde, hasta],
    );
  }
  return sql<SetLogRow>(
    `select * from set_logs
     where owner_sub = $1 and stage = $2
     order by fecha desc, ejercicio, serie_n
     limit 500`,
    [ownerSub, stage],
  );
}

export function rowsToCsv(rows: SetLogRow[]) {
  const header = [
    "fecha",
    "ejercicio",
    "serie_n",
    "kg",
    "reps",
    "rpe",
    "nota",
    "posicion",
    "fase_id",
    "sesion_id",
    "bloque_titulo",
    "client_id",
    "updated_at",
  ];
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.fecha,
        r.ejercicio,
        r.serie_n,
        r.kg,
        r.reps,
        r.rpe,
        r.nota,
        r.posicion,
        r.fase_id,
        r.sesion_id,
        r.bloque_titulo,
        r.client_id,
        r.updated_at,
      ]
        .map(esc)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}
