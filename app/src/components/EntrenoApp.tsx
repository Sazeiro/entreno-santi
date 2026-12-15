"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  hoyEnZona,
  diaDelPlan as diaBase,
  semanaDelPlan as semanaBase,
  conEleccion,
  planDeGrupo,
  sumarDias,
  lunesDe,
  fechaLinda,
  fechaCorta,
  DIAS_LARGO,
  minimosDe,
  indicacionesGymDe,
} from "../lib/logic.js";
import { SetLogger } from "./SetLogger";
import { syncQueue } from "../client/offline-queue";

type Plan = Record<string, unknown> & {
  actualizado: string;
  config: {
    zonaHoraria: string;
    posiciones: Record<string, { id: string; etiqueta: string }>;
    mensajeDescanso?: string;
    notaCalendario?: string;
  };
  bloques?: Record<string, { titulo: string; lista: string[]; nota?: string }>;
};

type Dia = ReturnType<typeof diaBase>;

const KEY_PUESTO = "entreno:posicion";
const esc = (t: unknown) =>
  String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const txtHtml = (t: unknown) => esc(t).replace(/(a confirmar)/gi, '<span class="aconf">$1</span>');

function keySesion(f: string) {
  return "sesion:" + f;
}
function elegida(f: string) {
  try {
    return localStorage.getItem(keySesion(f));
  } catch {
    return null;
  }
}
function keyCampo(f: string) {
  return "campo:" + lunesDe(f);
}
function hechas(f: string): number[] {
  try {
    return JSON.parse(localStorage.getItem(keyCampo(f)) || "[]");
  } catch {
    return [];
  }
}

export function EntrenoApp() {
  const [planRaw, setPlanRaw] = useState<Plan | null>(null);
  const [posicion, setPosicion] = useState<string | null>(null);
  const [hoy, setHoy] = useState("");
  const [fecha, setFecha] = useState("");
  const [vista, setVista] = useState<"hoy" | "semana" | "historial">("hoy");
  const [me, setMe] = useState<{ name?: string } | null>(null);
  const [modal, setModal] = useState(false);
  const [tick, setTick] = useState(0);

  const plan = useMemo(() => {
    if (!planRaw || !posicion) return null;
    return planDeGrupo(planRaw, { posicion }) as Plan;
  }, [planRaw, posicion]);

  const dia = useMemo(() => {
    if (!plan || !fecha) return null;
    return conEleccion(diaBase(fecha, plan), elegida(fecha));
  }, [plan, fecha, tick]);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/plan.json", { cache: "no-store" });
        const j = (await r.json()) as Plan;
        setPlanRaw(j);
        const h = hoyEnZona(j.config.zonaHoraria);
        setHoy(h);
        setFecha(h);
        let pos: string | null = null;
        try {
          pos = localStorage.getItem(KEY_PUESTO);
        } catch {}
        if (pos && j.config.posiciones[pos]) setPosicion(pos);
        else setModal(true);
      } catch {
        setPlanRaw(null);
      }
      try {
        const m = await fetch("/api/me");
        if (m.ok) setMe(await m.json());
      } catch {}
      syncQueue().catch(() => {});
    })();
    const onOnline = () => syncQueue().catch(() => {});
    window.addEventListener("online", onOnline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => window.removeEventListener("online", onOnline);
  }, []);

  const elegirPuesto = useCallback((id: string) => {
    try {
      localStorage.setItem(KEY_PUESTO, id);
    } catch {}
    setPosicion(id);
    setModal(false);
  }, []);

  if (!planRaw) {
    return <main className="wrap"><p className="cargando">Cargando plan…</p></main>;
  }

  return (
    <>
      <header className="top">
        <div className="brand">
          <img src="/icons/escudo.png" alt="Escudo Club San Carlos" width={33} height={40} />
          <div>
            <b>Entreno Santi</b>
            <small>Mis kilos · privado</small>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          <button className={`tab${vista === "hoy" ? " on" : ""}`} onClick={() => setVista("hoy")}>
            Hoy
          </button>
          <button className={`tab${vista === "semana" ? " on" : ""}`} onClick={() => setVista("semana")}>
            Semana
          </button>
          <button className={`tab${vista === "historial" ? " on" : ""}`} onClick={() => setVista("historial")}>
            Historial
          </button>
        </nav>
      </header>
      <div className="franja" aria-hidden="true" />
      {vista !== "historial" ? (
        <div className="nav-fecha">
          <button aria-label="Anterior" onClick={() => setFecha(sumarDias(fecha, vista === "hoy" ? -1 : -7))}>
            ‹
          </button>
          <label className="fecha-pick">
            <span>
              {vista === "hoy"
                ? `${fecha === hoy ? "Hoy · " : ""}${fechaLinda(fecha)}`
                : `Semana del ${fechaCorta(lunesDe(fecha))}`}
            </span>
            <input
              type="date"
              value={fecha}
              aria-label="Elegir fecha"
              onChange={(e) => e.target.value && setFecha(e.target.value)}
            />
          </label>
          <button aria-label="Siguiente" onClick={() => setFecha(sumarDias(fecha, vista === "hoy" ? 1 : 7))}>
            ›
          </button>
        </div>
      ) : null}
      {vista !== "historial" && fecha !== hoy ? (
        <button className="volver" onClick={() => setFecha(hoy)}>
          Volver a hoy
        </button>
      ) : null}

      <main className="wrap">
        {!posicion || !plan ? (
          <p className="cargando">Elegí tu puesto para ver el plan.</p>
        ) : vista === "historial" ? (
          <HistorialEmbed />
        ) : vista === "semana" ? (
          <VistaSemana
            plan={plan}
            planRaw={planRaw}
            posicion={posicion}
            fecha={fecha}
            hoy={hoy}
            onIr={(f) => {
              setFecha(f);
              setVista("hoy");
            }}
          />
        ) : dia ? (
          <VistaDia
            d={dia}
            plan={plan}
            planRaw={planRaw}
            posicion={posicion}
            hoy={hoy}
            onPickSesion={(id) => {
              try {
                if (id) localStorage.setItem(keySesion(fecha), id);
                else localStorage.removeItem(keySesion(fecha));
              } catch {}
              setTick((t) => t + 1);
            }}
            onCampo={() => setTick((t) => t + 1)}
          />
        ) : null}
      </main>

      <footer className="pie">
        {posicion ? (
          <button type="button" className="grupo-btn" onClick={() => setModal(true)}>
            Puesto: {planRaw.config.posiciones[posicion].etiqueta} · cambiar
          </button>
        ) : null}
        <p>
          {me?.name ? `${me.name} · ` : ""}
          Club San Carlos · plan al {fechaCorta(planRaw.actualizado)} ·{" "}
          <a href="/api/weights/export">Export CSV</a>
        </p>
      </footer>

      {modal ? (
        <div className="modal">
          <div className="caja" role="dialog" aria-modal="true">
            <img src="/icons/escudo.png" alt="" width={48} height={58} />
            <h2>¿Sos forward o back?</h2>
            <p>Para mostrarte el plan que te toca.</p>
            <div className="ops">
              <button className="op si" onClick={() => elegirPuesto("forward")}>
                Forward<small>PLAN FORWARDS</small>
              </button>
              <button className="op no" onClick={() => elegirPuesto("back")}>
                Back<small>PLAN BACKS</small>
              </button>
            </div>
            {posicion ? (
              <button className="link cancelar" type="button" onClick={() => setModal(false)}>
                Dejar como está
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

function Bloque({
  b,
  plan,
  extraClass,
  ctx,
}: {
  b: { ref?: string; titulo?: string; filas?: [string, string][]; lista?: string[]; texto?: string; nota?: string };
  plan: Plan;
  extraClass?: string;
  ctx: {
    fecha: string;
    posicion: string | null;
    faseId: string | null;
    sesionId: string | null;
  };
}) {
  if (b.ref) {
    const r = plan.bloques?.[b.ref];
    if (!r) return null;
    return (
      <section className="card">
        <h2>⚡ {r.titulo}</h2>
        <ol>
          {r.lista.map((i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: txtHtml(i) }} />
          ))}
        </ol>
        {r.nota ? <p className="nota" dangerouslySetInnerHTML={{ __html: txtHtml(r.nota) }} /> : null}
      </section>
    );
  }
  return (
    <section className={`card${extraClass ? " " + extraClass : ""}`}>
      <h2>{b.titulo || ""}</h2>
      {b.filas ? (
        <table>
          <tbody>
            {b.filas.map(([e, d]) => (
              <tr key={e + d}>
                <td>
                  <div dangerouslySetInnerHTML={{ __html: txtHtml(e) }} />
                  <SetLogger
                    ejercicio={e}
                    dosis={d}
                    fecha={ctx.fecha}
                    posicion={ctx.posicion}
                    faseId={ctx.faseId}
                    sesionId={ctx.sesionId}
                    bloqueTitulo={b.titulo || null}
                  />
                </td>
                <td className={`dosis${String(d).length > 20 ? " largo" : ""}`} dangerouslySetInnerHTML={{ __html: txtHtml(d) }} />
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {b.lista ? (
        <ol>
          {b.lista.map((i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: txtHtml(i) }} />
          ))}
        </ol>
      ) : null}
      {b.texto ? <p dangerouslySetInnerHTML={{ __html: txtHtml(b.texto) }} /> : null}
      {b.nota ? <p className="nota" dangerouslySetInnerHTML={{ __html: txtHtml(b.nota) }} /> : null}
    </section>
  );
}

function VistaDia({
  d,
  plan,
  planRaw,
  posicion,
  hoy,
  onPickSesion,
  onCampo,
}: {
  d: Dia;
  plan: Plan;
  planRaw: Plan;
  posicion: string;
  hoy: string;
  onPickSesion: (id: string) => void;
  onCampo: () => void;
}) {
  const ctx = {
    fecha: d.fecha,
    posicion,
    faseId: d.fase?.id || null,
    sesionId: d.sesion?.id || null,
  };
  const chips: string[] = [];
  if (d.fase) chips.push(d.fase.nombre);
  if (d.tipo === "entrenamiento") chips.push(`Semana ${d.semanaFase} de la fase`);
  if (d.sesion?.etiqueta) chips.push(d.sesion.etiqueta);

  const min = minimosDe(d.fecha, planRaw, posicion);
  const ind = d.sesion?.bloques?.length ? indicacionesGymDe(d.fecha, planRaw) : null;

  return (
    <>
      <section className="card hero">
        <h1>{d.fecha === hoy ? "Hoy" : DIAS_LARGO[d.dia as keyof typeof DIAS_LARGO]}</h1>
        <div className="sub">{fechaLinda(d.fecha)}</div>
        <div className="chips">
          {chips.map((c) => (
            <span key={c} className="chip acc">
              {c}
            </span>
          ))}
        </div>
      </section>

      {min ? (
        <section className="card minimos">
          <h2>{min.titulo}</h2>
          <table>
            <tbody>
              {min.items.map((i: { ejercicio: string; meta: string }) => (
                <tr key={i.ejercicio}>
                  <td>{i.ejercicio}</td>
                  <td className="dosis">{i.meta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {ind ? (
        <section className="card">
          <h2>{ind.titulo || "Indicaciones"}</h2>
          <p className="nota" dangerouslySetInnerHTML={{ __html: txtHtml(ind.texto) }} />
        </section>
      ) : null}

      {d.tipo === "descanso" ? (
        <section className="card">
          <p className="big">😴 Descanso</p>
          <p>{plan.config.mensajeDescanso || "Día libre."}</p>
        </section>
      ) : null}

      {d.tipo === "entrenamiento" && d.fase?.selectorManual ? (
        <section className="card">
          <h2>Elegí tu sesión</h2>
          <div className="selector">
            {Object.keys(d.fase.sesiones || {}).map((id) => (
              <button
                key={id}
                className={`sel${d.sesion?.id === id ? " on" : ""}`}
                onClick={() => onPickSesion(id)}
              >
                {(d.fase!.sesiones[id].titulo || id).split(" · ")[0]}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {d.sesion ? (
        <>
          <section className="card">
            <p className="big">🏋️ {d.sesion.titulo}</p>
            {d.fase?.objetivo ? (
              <p className="nota">
                <b>Objetivo:</b> <span dangerouslySetInnerHTML={{ __html: txtHtml(d.fase.objetivo) }} />
              </p>
            ) : null}
            {d.sesion.nota ? <p className="nota" dangerouslySetInnerHTML={{ __html: txtHtml(d.sesion.nota) }} /> : null}
          </section>
          {d.sesion.fisico ? (
            <Bloque b={{ ...d.sesion.fisico, titulo: d.sesion.fisico.titulo || "Preparación física" }} plan={plan} extraClass="fisico" ctx={ctx} />
          ) : null}
          {(d.sesion.bloques || []).map((b: { titulo?: string }, i: number) => (
            <Bloque key={i} b={b} plan={plan} ctx={ctx} />
          ))}
        </>
      ) : d.tipo === "entrenamiento" ? (
        <section className="card">
          <p className="big">Sin gimnasio hoy</p>
        </section>
      ) : null}

      {d.campo && !d.campo.aConfirmar ? (
        <CampoCard d={d} onChange={onCampo} />
      ) : null}
    </>
  );
}

function CampoCard({ d, onChange }: { d: Dia; onChange: () => void }) {
  const c = d.campo!;
  const done = hechas(d.fecha);
  return (
    <section className="card">
      <h2>🏃 Campo programado</h2>
      <p className="nota">
        {c.nombre} · semana {c.semanaPlan}. Hacé {c.sesionesPorSemana} sesiones.
      </p>
      {c.opciones.map((o: { n: number; nombre: string; texto: string }) => (
        <label key={o.n} className={`opc${done.includes(o.n) ? " hecha" : ""}`}>
          <input
            type="checkbox"
            checked={done.includes(o.n)}
            onChange={(e) => {
              let next = hechas(d.fecha);
              next = e.target.checked ? [...new Set([...next, o.n])] : next.filter((x) => x !== o.n);
              localStorage.setItem(keyCampo(d.fecha), JSON.stringify(next));
              onChange();
            }}
          />
          <span className="t">
            <span className="n">
              Opción {o.n} · {o.nombre}
            </span>
            <br />
            <span dangerouslySetInnerHTML={{ __html: txtHtml(o.texto) }} />
          </span>
        </label>
      ))}
    </section>
  );
}

function VistaSemana({
  plan,
  planRaw,
  posicion,
  fecha,
  hoy,
  onIr,
}: {
  plan: Plan;
  planRaw: Plan;
  posicion: string;
  fecha: string;
  hoy: string;
  onIr: (f: string) => void;
}) {
  const dias = semanaBase(fecha, plan).map((d) => conEleccion(d, elegida(d.fecha)));
  const lun = dias[0].fecha;
  const dom = dias[6].fecha;
  const min = minimosDe(fecha, planRaw, posicion);
  return (
    <>
      <section className="card hero">
        <h1>Semana</h1>
        <div className="sub">
          {fechaCorta(lun)} al {fechaCorta(dom)}
        </div>
      </section>
      {min ? (
        <section className="card minimos">
          <h2>{min.titulo}</h2>
        </section>
      ) : null}
      {dias.map((d) => {
        let s = "Descanso";
        if (d.tipo === "entrenamiento") s = d.sesion ? "🏋️ " + d.sesion.titulo : "Descanso";
        else if (d.tipo !== "descanso") s = (d.fase?.nombre || "") + " · a definir";
        return (
          <button key={d.fecha} className={`sem-dia${d.fecha === hoy ? " hoy" : ""}`} onClick={() => onIr(d.fecha)}>
            <div className="d">
              {DIAS_LARGO[d.dia as keyof typeof DIAS_LARGO]} {fechaCorta(d.fecha)}
              {d.fecha === hoy ? " · hoy" : ""}
            </div>
            <div className="s">{s}</div>
          </button>
        );
      })}
    </>
  );
}

function HistorialEmbed() {
  const [summary, setSummary] = useState<
    { ejercicio: string; ultimo_kg: string; ultimo_fecha: string; mejor_kg: string; mejor_fecha: string; sesiones: string }[]
  >([]);
  const [detail, setDetail] = useState<string | null>(null);
  const [rows, setRows] = useState<
    { fecha: string; serie_n: number; kg: string | number; reps: number | null }[]
  >([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/weights/summary")
      .then(async (r) => {
        if (!r.ok) throw new Error("No pude cargar el historial");
        return r.json();
      })
      .then((j) => setSummary(j.summary || []))
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!detail) return;
    fetch(`/api/weights/summary?ejercicio=${encodeURIComponent(detail)}`)
      .then((r) => r.json())
      .then((j) => setRows(j.rows || []))
      .catch(() => setRows([]));
  }, [detail]);

  if (err) return <section className="card aviso"><b>{err}</b></section>;

  if (detail) {
    return (
      <section className="card">
        <button className="link" type="button" onClick={() => setDetail(null)}>
          ← Todos los ejercicios
        </button>
        <h2>{detail}</h2>
        {!rows.length ? (
          <p className="nota">Sin series aún.</p>
        ) : (
          <table>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    {String(r.fecha).slice(0, 10)} · S{r.serie_n}
                  </td>
                  <td className="dosis">
                    {Number(r.kg)} kg{r.reps != null ? ` × ${r.reps}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="nota">
          <a href="/api/weights/export">Descargar CSV</a>
        </p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>Historial por ejercicio</h2>
      <p className="nota">Último peso y mejor marca. Tocá un ejercicio para ver las series.</p>
      {!summary.length ? (
        <p className="nota">Todavía no cargaste kilos. Registralos en Hoy.</p>
      ) : (
        <ul className="hist-list">
          {summary.map((s) => (
            <li key={s.ejercicio}>
              <button type="button" className="hist-item" onClick={() => setDetail(s.ejercicio)}>
                <span className="hist-name">{s.ejercicio}</span>
                <span className="hist-meta">
                  Último {Number(s.ultimo_kg)} kg ({String(s.ultimo_fecha).slice(0, 10)}) · Mejor{" "}
                  {Number(s.mejor_kg)} kg
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="nota">
        <a href="/api/weights/export">Export CSV</a>
        {" · "}
        <Link href="/historial">Vista completa</Link>
      </p>
    </section>
  );
}
