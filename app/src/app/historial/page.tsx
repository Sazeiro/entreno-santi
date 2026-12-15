"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Summary = {
  ejercicio: string;
  ultimo_kg: string;
  ultimo_fecha: string;
  mejor_kg: string;
  mejor_fecha: string;
  sesiones: string;
};

type Row = {
  fecha: string;
  serie_n: number;
  kg: string | number;
  reps: number | null;
  bloque_titulo?: string | null;
};

export default function HistorialPage() {
  const [summary, setSummary] = useState<Summary[]>([]);
  const [ejercicio, setEjercicio] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<{ mejor_kg: number | null; ultimo: { kg: number; fecha: string } | null }>({
    mejor_kg: null,
    ultimo: null,
  });

  useEffect(() => {
    fetch("/api/weights/summary")
      .then((r) => r.json())
      .then((j) => setSummary(j.summary || []));
  }, []);

  useEffect(() => {
    if (!ejercicio) return;
    fetch(`/api/weights/summary?ejercicio=${encodeURIComponent(ejercicio)}`)
      .then((r) => r.json())
      .then((j) => {
        setRows(j.rows || []);
        setMeta({ mejor_kg: j.mejor_kg, ultimo: j.ultimo });
      });
  }, [ejercicio]);

  return (
    <>
      <header className="top">
        <div className="brand">
          <img src="/icons/escudo.png" alt="" width={33} height={40} />
          <div>
            <b>Historial</b>
            <small>Entreno Santi</small>
          </div>
        </div>
        <Link className="tab on" href="/">
          Volver
        </Link>
      </header>
      <div className="franja" />
      <main className="wrap">
        {!ejercicio ? (
          <section className="card">
            <h2>Por ejercicio</h2>
            <p className="nota">Mejor marca y último peso. Listo para métricas de progresión más adelante.</p>
            <ul className="hist-list">
              {summary.map((s) => (
                <li key={s.ejercicio}>
                  <button type="button" className="hist-item" onClick={() => setEjercicio(s.ejercicio)}>
                    <span className="hist-name">{s.ejercicio}</span>
                    <span className="hist-meta">
                      Último {Number(s.ultimo_kg)} kg · Mejor {Number(s.mejor_kg)} kg · {s.sesiones}{" "}
                      días
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!summary.length ? <p className="nota">Sin datos todavía.</p> : null}
            <p className="nota">
              <a href="/api/weights/export">Export CSV</a>
            </p>
          </section>
        ) : (
          <section className="card">
            <button className="link" type="button" onClick={() => setEjercicio(null)}>
              ← Todos
            </button>
            <h2>{ejercicio}</h2>
            <p className="nota">
              {meta.ultimo ? (
                <>
                  Último <b>{meta.ultimo.kg} kg</b> ({meta.ultimo.fecha})
                </>
              ) : null}
              {meta.mejor_kg != null ? (
                <>
                  {" "}
                  · Mejor <b>{meta.mejor_kg} kg</b>
                </>
              ) : null}
            </p>
            <table>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      {String(r.fecha).slice(0, 10)} · serie {r.serie_n}
                      {r.bloque_titulo ? ` · ${r.bloque_titulo}` : ""}
                    </td>
                    <td className="dosis">
                      {Number(r.kg)} kg{r.reps != null ? ` × ${r.reps}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </>
  );
}
