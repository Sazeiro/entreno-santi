"use client";

import { useEffect, useState } from "react";
import { parseDosis } from "../lib/parse-dosis";
import {
  cacheLastKg,
  fetchLastKg,
  getDeviceId,
  queueUpsert,
  syncQueue,
} from "../client/offline-queue";

type Props = {
  ejercicio: string;
  dosis: string;
  fecha: string;
  posicion: string | null;
  faseId: string | null;
  sesionId: string | null;
  bloqueTitulo: string | null;
};

type SerieState = {
  client_id: string;
  kg: string;
  reps: string;
};

function seriesKey(fecha: string, ejercicio: string, serie: number) {
  return `entreno:set:${fecha}:${ejercicio}:${serie}`;
}

function loadLocal(fecha: string, ejercicio: string, n: number, defaultReps: number | null): SerieState[] {
  const out: SerieState[] = [];
  for (let i = 1; i <= n; i++) {
    try {
      const raw = localStorage.getItem(seriesKey(fecha, ejercicio, i));
      if (raw) {
        const j = JSON.parse(raw);
        out.push({
          client_id: j.client_id || crypto.randomUUID(),
          kg: j.kg != null ? String(j.kg) : "",
          reps: j.reps != null ? String(j.reps) : defaultReps != null ? String(defaultReps) : "",
        });
        continue;
      }
    } catch {}
    out.push({
      client_id: crypto.randomUUID(),
      kg: "",
      reps: defaultReps != null ? String(defaultReps) : "",
    });
  }
  return out;
}

function saveLocal(fecha: string, ejercicio: string, serie: number, state: SerieState) {
  try {
    localStorage.setItem(seriesKey(fecha, ejercicio, serie), JSON.stringify(state));
  } catch {}
}

export function SetLogger({
  ejercicio,
  dosis,
  fecha,
  posicion,
  faseId,
  sesionId,
  bloqueTitulo,
}: Props) {
  const parsed = parseDosis(dosis);
  const [last, setLast] = useState<{ kg: number; fecha: string } | null>(null);
  const [series, setSeries] = useState<SerieState[]>([]);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    if (parsed.series <= 0) return;
    setSeries(loadLocal(fecha, ejercicio, parsed.series, parsed.reps));
    let cancelled = false;
    fetchLastKg(ejercicio).then((l) => {
      if (!cancelled) setLast(l);
    });
    return () => {
      cancelled = true;
    };
  }, [ejercicio, dosis, fecha, parsed.series, parsed.reps]);

  if (parsed.series <= 0) return null;

  async function commit(i: number, next: SerieState) {
    setSeries((prev) => prev.map((s, idx) => (idx === i ? next : s)));
    saveLocal(fecha, ejercicio, i + 1, next);
    const kg = Number(next.kg);
    if (!Number.isFinite(kg) || next.kg === "") {
      setStatus("");
      return;
    }
    const reps = next.reps === "" ? null : Number(next.reps);
    const item = {
      client_id: next.client_id,
      device_id: getDeviceId(),
      fecha,
      posicion,
      fase_id: faseId,
      sesion_id: sesionId,
      bloque_titulo: bloqueTitulo,
      ejercicio,
      serie_n: i + 1,
      kg,
      reps: reps != null && Number.isFinite(reps) ? reps : null,
      rpe: null,
      nota: null,
      updated_at: new Date().toISOString(),
    };
    await queueUpsert(item);
    cacheLastKg(ejercicio, kg, fecha);
    setLast({ kg, fecha });
    setStatus("Guardado en este teléfono…");
    const sync = await syncQueue();
    setStatus(sync.ok ? (sync.synced ? "Sincronizado" : "Guardado") : "Sin señal · queda en cola");
  }

  return (
    <div className="set-logger">
      {last ? (
        <p className="set-last">
          Último: <b>{last.kg} kg</b> <span>({String(last.fecha).slice(0, 10)})</span>
        </p>
      ) : (
        <p className="set-last mut">Sin historial aún</p>
      )}
      <div className="set-rows">
        {series.map((s, i) => (
          <label key={s.client_id} className="set-row">
            <span className="set-n">S{i + 1}</span>
            <input
              inputMode="decimal"
              className="set-kg"
              aria-label={`Kg serie ${i + 1} ${ejercicio}`}
              placeholder="kg"
              value={s.kg}
              onChange={(e) => {
                const next = { ...s, kg: e.target.value };
                setSeries((prev) => prev.map((x, idx) => (idx === i ? next : x)));
              }}
              onBlur={(e) => commit(i, { ...s, kg: e.target.value })}
            />
            <span className="set-x">×</span>
            <input
              inputMode="numeric"
              className="set-reps"
              aria-label={`Reps serie ${i + 1} ${ejercicio}`}
              placeholder="reps"
              value={s.reps}
              onChange={(e) => {
                const next = { ...s, reps: e.target.value };
                setSeries((prev) => prev.map((x, idx) => (idx === i ? next : x)));
              }}
              onBlur={(e) => commit(i, { ...s, reps: e.target.value })}
            />
          </label>
        ))}
      </div>
      {status ? <p className="set-status">{status}</p> : null}
    </div>
  );
}
