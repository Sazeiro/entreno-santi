import { hoyEnZona, diaDelPlan as diaBase, semanaDelPlan as semanaBase, conEleccion, planDeGrupo, sumarDias, lunesDe, fechaLinda, fechaCorta, DIAS_LARGO, minimosDe, indicacionesGymDe } from "./logic.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const txt = (t) => esc(t).replace(/(a confirmar)/gi, '<span class="aconf">$1</span>');

const KEY_GRUPO = "entreno:grupo"; // legado Seven: se ignora y se borra
const KEY_PUESTO = "entreno:posicion";

let planRaw, plan, posicion, hoy, fecha, vista = "hoy";

function leerUrl() {
  const q = new URLSearchParams(location.search);
  const f = q.get("fecha");
  if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) hoy = f; // simular "hoy" (pruebas)
  fecha = hoy;
  const h = location.hash.replace("#", "");
  const m = /^(hoy|semana)(?:\/(\d{4}-\d{2}-\d{2}))?$/.exec(h);
  if (m) { vista = m[1]; if (m[2]) fecha = m[2]; }
}
function irA(v, f) { vista = v; fecha = f; history.replaceState(null, "", location.pathname + location.search + "#" + v + (f !== hoy ? "/" + f : "")); render(); }

function bloque(b, extraClass) {
  if (b.ref) {
    const r = plan.bloques[b.ref];
    if (!r) return "";
    return `<section class="card"><h2>⚡ ${esc(r.titulo)}</h2><ol>${r.lista.map((i) => `<li>${txt(i)}</li>`).join("")}</ol>${r.nota ? `<p class="nota">${txt(r.nota)}</p>` : ""}</section>`;
  }
  const cls = extraClass ? ` card ${extraClass}` : " card";
  let h = `<section class="${cls.trim()}"><h2>${esc(b.titulo || "")}</h2>`;
  if (b.filas) h += `<table>${b.filas.map(([e, d]) => `<tr><td>${txt(e)}</td><td class="dosis${String(d).length > 20 ? " largo" : ""}">${txt(d)}</td></tr>`).join("")}</table>`;
  if (b.lista) h += `<ol>${b.lista.map((i) => `<li>${txt(i)}</li>`).join("")}</ol>`;
  if (b.texto) h += `<p>${txt(b.texto)}</p>`;
  if (b.nota) h += `<p class="nota">${txt(b.nota)}</p>`;
  return h + "</section>";
}

function estimuloCard(est) {
  if (!est) return "";
  let h = `<section class="card"><h2>${esc(est.titulo || "Estímulo físico")}</h2>`;
  if (est.nota) h += `<p class="nota">${txt(est.nota)}</p>`;
  for (const op of est.opciones || []) {
    h += `<h3 class="subh">${esc(op.nombre)}</h3>`;
    if (op.lista) h += `<ol>${op.lista.map((i) => `<li>${txt(i)}</li>`).join("")}</ol>`;
    if (op.filas) h += `<table>${op.filas.map(([e, d]) => `<tr><td>${txt(e)}</td><td class="dosis">${txt(d)}</td></tr>`).join("")}</table>`;
    if (op.texto) h += `<p>${txt(op.texto)}</p>`;
  }
  return h + "</section>";
}

function minimosCard(iso) {
  const m = minimosDe(iso, planRaw, posicion);
  if (!m) return "";
  return `<section class="card minimos"><h2>${esc(m.titulo)}</h2>
    <table>${m.items.map((i) => `<tr><td>${txt(i.ejercicio)}</td><td class="dosis${String(i.meta).length > 18 ? " largo" : ""}">${txt(i.meta)}</td></tr>`).join("")}</table></section>`;
}

function indicacionesCard(iso, tieneGym) {
  if (!tieneGym) return "";
  const i = indicacionesGymDe(iso, planRaw);
  if (!i) return "";
  return `<section class="card"><h2>${esc(i.titulo || "Indicaciones")}</h2>
    <p class="nota">${txt(i.texto)}</p>
    ${i.notaLapo ? `<p class="nota"><b>Lapo:</b> ${txt(i.notaLapo)}</p>` : ""}</section>`;
}

// Sesión elegida a mano (fases con selectorManual): se guarda por fecha en este teléfono.
const keySesion = (f) => "sesion:" + f;
const elegida = (f) => { try { return localStorage.getItem(keySesion(f)); } catch { return null; } };
const diaDelPlan = (f, p) => conEleccion(diaBase(f, p), elegida(f));
const semanaDelPlan = (f, p) => semanaBase(f, p).map((d) => conEleccion(d, elegida(d.fecha)));

function selectorSesion(d) {
  if (!d.fase || !d.fase.selectorManual) return "";
  const ids = d.opcionesSesion || Object.keys(d.fase.sesiones || {});
  const act = d.sesion && d.sesion.id;
  return `<section class="card"><h2>Elegí tu sesión</h2><div class="selector">${ids.map((id) => `<button class="sel${id === act ? " on" : ""}" data-sesion="${id}" aria-pressed="${id === act}">${esc((d.fase.sesiones[id].titulo || id).split(" · ")[0])}</button>`).join("")}</div>
    ${d.elegida ? `<p class="nota">Elegiste esta sesión a mano. <button class="link" data-sesion="">Volver a la sugerencia</button></p>` : d.fase.notaSugerencia ? `<p class="nota">${txt(d.fase.notaSugerencia)}</p>` : ""}</section>`;
}

const keyCampo = (f) => "campo:" + lunesDe(f);
const hechas = (f) => { try { return JSON.parse(localStorage.getItem(keyCampo(f)) || "[]"); } catch { return []; } };

function campoCard(d) {
  if (!d.campo) return "";
  if (d.campo.aConfirmar) return `<section class="card"><h2>🏃 Campo programado</h2><p>Para esta semana el campo programado está <span class="aconf">a confirmar</span> con el staff.</p></section>`;
  const c = d.campo, done = hechas(d.fecha);
  const sug = c.opciones.find((o) => !done.includes(o.n));
  const listo = done.length >= c.sesionesPorSemana;
  return `<section class="card"><h2>🏃 Campo programado</h2>
    <p class="nota">${esc(c.nombre)} · semana ${c.semanaPlan} de ${c.totalSemanas}. Hacé ${c.sesionesPorSemana} sesiones en la semana, <b>sin repetir opción</b>.</p>
    <p class="contador">${listo ? "✅ Ya completaste el campo de esta semana" : `Llevás ${done.length} de ${c.sesionesPorSemana} esta semana`}</p>
    ${c.opciones.map((o) => `<label class="opc${done.includes(o.n) ? " hecha" : ""}${!listo && sug && sug.n === o.n ? " sug" : ""}">
      <input type="checkbox" data-op="${o.n}" ${done.includes(o.n) ? "checked" : ""}>
      <span class="t"><span class="n">Opción ${o.n} · ${esc(o.nombre)}${!listo && sug && sug.n === o.n ? " — sugerida hoy" : ""}</span><br>${txt(o.texto)}</span></label>`).join("")}
    ${c.nota ? `<p class="nota">${txt(c.nota)}</p>` : ""}<p class="nota">Marcá la que hiciste; se guarda en este teléfono.</p></section>`;
}

function cabecera(d) {
  const chips = [];
  if (d.fase) chips.push(`<span class="chip acc">${esc(d.fase.nombre)}</span>`);
  if (d.tipo === "entrenamiento") chips.push(`<span class="chip">Semana ${d.semanaFase} de la fase</span>`);
  if (d.semanaPlan >= 1 && d.tipo !== "descanso" && !d.fase?.selectorManual) chips.push(`<span class="chip">Semana ${d.semanaPlan} del plan</span>`);
  if (d.sesion && d.sesion.etiqueta) chips.push(`<span class="chip">${esc(d.sesion.etiqueta)}</span>`);
  if (d.especial && d.especial.nombre) chips.push(`<span class="chip">${esc(d.especial.nombre)}</span>`);
  const titulo = d.fecha === hoy ? "Hoy" : DIAS_LARGO[d.dia];
  return `<section class="card hero"><h1>${titulo}</h1><div class="sub">${fechaLinda(d.fecha)}</div><div class="chips">${chips.join("")}</div></section>`;
}

function textoArranque(d) {
  const nombre = d.proxima ? esc(d.proxima.nombre) : "El plan";
  const sem = d.semanaProxima > 1 ? ` (semana ${d.semanaProxima})` : "";
  return `${nombre}${sem} arranca el <b>${fechaLinda(d.inicioPlan)}</b> (en ${d.faltan} día${d.faltan === 1 ? "" : "s"}).`;
}

function avisoVigencia(d) {
  const a = d && d.fase && d.fase.avisoVigencia;
  if (!a || !a.desde || d.fecha < a.desde) return "";
  return `<section class="card aviso"><b>${txt(a.texto)}</b></section>`;
}

function avisoFechaCard(d) {
  if (!d || !d.avisoFecha) return "";
  return `<section class="card aviso"><b>${txt(d.avisoFecha)}</b></section>`;
}

function avisoCalendario(d) {
  const f = d && (d.tipo === "descanso" ? d.proxima : d.fase);
  if (!f || !String(f.inicio).startsWith("@inicioPlan")) return "";
  return plan.config.notaCalendario ? `<section class="card"><p class="nota">${txt(plan.config.notaCalendario)}</p></section>` : "";
}

function vistaDia(d) {
  let h = cabecera(d);
  if (d.tipo === "descanso") {
    h += `<section class="card"><p class="big">😴 Descanso</p><p>${txt(d.fase && d.fase.mensaje || plan.config.mensajeDescanso || "Día libre.")}</p>
      ${d.faltan > 0 ? `<p>${textoArranque(d)}</p>` : ""}</section>` + avisoCalendario(d);
    return h + minimosCard(d.fecha);
  }
  if (d.tipo !== "entrenamiento") {
    const desc = d.fase.descripcion || "Plan a definir.";
    const yaConfirma = /a confirmar/i.test(`${d.fase.nombre || ""} ${desc}`);
    const extra = yaConfirma ? "" : `<p>Plan <span class="aconf">a confirmar</span>: cuando llegue el plan nuevo del club se carga acá.</p>`;
    return h + avisoFechaCard(d) + `<section class="card"><p class="big">📋 ${esc(d.fase.nombre)}</p><p>${txt(desc)}</p>${extra}</section>` + minimosCard(d.fecha);
  }
  h += avisoCalendario(d) + avisoFechaCard(d) + avisoVigencia(d) + minimosCard(d.fecha);
  const tieneGym = !!(d.sesion && (d.sesion.bloques || []).length);
  h += indicacionesCard(d.fecha, tieneGym);
  if (d.fase.selectorManual && !d.sesion) {
    h += `<section class="card"><p class="big">Día libre</p><p>Hoy no hay sesión sugerida. Si querés entrenar, <b>elegí tu sesión</b> abajo.</p></section>` + selectorSesion(d);
  } else if (d.sesion) {
    h += selectorSesion(d);
    h += `<section class="card"><p class="big">🏋️ ${esc(d.sesion.titulo)}</p>${d.sugerida ? `<p class="nota">Sesión sugerida para hoy (día <span class="aconf">a confirmar</span>).</p>` : ""}${d.fase.objetivo ? `<p class="nota"><b>Objetivo:</b> ${txt(d.fase.objetivo)}</p>` : ""}${d.sesion.nota ? `<p class="nota">${txt(d.sesion.nota)}</p>` : ""}${d.fase.nota || d.fase.descansoSeries ? `<p class="nota">${txt(d.fase.nota || d.fase.descansoSeries)}</p>` : ""}</section>`;
    if (d.sesion.fisico) h += bloque({ ...d.sesion.fisico, titulo: d.sesion.fisico.titulo || "Preparación física" }, "fisico");
    h += (d.sesion.bloques || []).map(bloque).join("");
    h += estimuloCard(d.sesion.estimulo);
  } else {
    h += `<section class="card"><p class="big">Sin gimnasio hoy</p><p>${d.campo ? "Si te toca, aprovechá para una sesión de campo." : txt(plan.config.mensajeDescanso || "Descanso / recuperación.")}</p></section>`;
  }
  h += campoCard(d);
  if (d.fase.aConfirmar && d.fase.aConfirmar.length) h += `<section class="card"><details><summary>Pendientes a confirmar de esta fase</summary><ul>${d.fase.aConfirmar.map((x) => `<li>${txt(x)}</li>`).join("")}</ul></details></section>`;
  return h;
}

function vistaSemana() {
  const dias = semanaDelPlan(fecha, plan);
  const lun = dias[0].fecha, dom = dias[6].fecha;
  let h = `<section class="card hero"><h1>Semana</h1><div class="sub">${fechaCorta(lun)} al ${fechaCorta(dom)}</div><div class="chips">${dias[0].fase ? `<span class="chip acc">${esc(dias[0].fase.nombre)}</span>` : ""}${dias[0].tipo === "entrenamiento" ? `<span class="chip">Semana ${dias[0].semanaFase} de la fase</span>` : ""}${dias[0].especial ? `<span class="chip">${esc(dias[0].especial.nombre)}</span>` : ""}</div></section>`;
  h += minimosCard(fecha);
  h += dias.map((d) => {
    let s;
    if (d.tipo === "descanso") s = "Descanso";
    else if (d.tipo !== "entrenamiento") s = esc(d.fase.nombre) + " · a definir";
    else if (d.fase.selectorManual) s = d.sesion ? "🏋️ " + esc(d.sesion.titulo) + (d.sugerida ? ' · sugerido, <span class="aconf">a confirmar</span>' : " · elegida") : "Día libre · elegí tu sesión";
    else s = d.sesion ? "🏋️ " + esc(d.sesion.titulo) : "Descanso";
    if (d.avisoFecha) s += ' · <span class="aconf">posible feriado</span>';
  return `<button class="sem-dia${d.fecha === hoy ? " hoy" : ""}" data-ir="${d.fecha}"><div class="d">${DIAS_LARGO[d.dia]} ${fechaCorta(d.fecha)}${d.fecha === hoy ? " · hoy" : ""}</div><div class="s">${s}</div></button>`;
  }).join("");
  const c = dias.find((d) => d.campo && !d.campo.aConfirmar);
  if (c) h += `<section class="card"><h2>🏃 Campo de la semana</h2><p class="nota">${esc(c.campo.nombre)} · semana ${c.campo.semanaPlan}: elegí ${c.campo.sesionesPorSemana} opciones distintas.</p><ol>${c.campo.opciones.map((o) => `<li>${txt(o.texto)}</li>`).join("")}</ol></section>`;
  if (dias[0].fase && dias[0].fase.selectorManual) h += `<section class="card"><p class="nota">${txt(dias[0].fase.notaSugerencia || "")} Sin campo programado.</p></section>`;
  return h + (dias.map(avisoCalendario).find(Boolean) || "") + (dias.map(avisoFechaCard).find(Boolean) || "") + (dias.map(avisoVigencia).find(Boolean) || "");
}

function leerPuesto() {
  try {
    const id = localStorage.getItem(KEY_PUESTO);
    return planRaw.config.posiciones && planRaw.config.posiciones[id] ? id : null;
  } catch { return null; }
}

function limpiarGrupoLegado() {
  try { localStorage.removeItem(KEY_GRUPO); } catch {}
}

function aplicarContexto() {
  plan = planDeGrupo(planRaw, { posicion });
  const btn = $("#grupo-btn");
  if (posicion) {
    const et = planRaw.config.posiciones[posicion].etiqueta;
    btn.hidden = false;
    btn.textContent = `Puesto: ${et} · cambiar`;
  } else btn.hidden = true;
  delete document.body.dataset.grupo;
  if (posicion) document.body.dataset.posicion = posicion; else delete document.body.dataset.posicion;
  render();
}

function cerrarModal() {
  const el = $("#modal");
  el.hidden = true;
  el.innerHTML = "";
  document.body.classList.remove("con-modal");
}

function pintarModal(titulo, texto, botones, obligatorio, focusSel) {
  const el = $("#modal");
  el.hidden = false;
  document.body.classList.add("con-modal");
  el.innerHTML = `<div class="caja" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
    <img src="icons/escudo.png" alt="" width="48" height="58">
    <h2 id="modal-titulo">${titulo}</h2>
    <p>${texto}</p>
    <div class="ops">${botones}</div>
    ${obligatorio ? "" : `<button class="link cancelar" type="button">Dejar como está</button>`}
  </div>`;
  const cancel = el.querySelector(".cancelar");
  if (cancel) cancel.onclick = cerrarModal;
  (el.querySelector(focusSel) || el).focus();
}

function abrirModalPuesto(obligatorio) {
  const actual = posicion;
  pintarModal(
    "¿Sos forward o back?",
    "Para mostrarte el plan que te toca, decinos tu puesto.",
    `<button class="op si" data-posicion="forward" ${actual === "forward" ? "aria-current='true'" : ""}>Forward<small>PLAN FORWARDS</small></button>
      <button class="op no" data-posicion="back" ${actual === "back" ? "aria-current='true'" : ""}>Back<small>PLAN BACKS</small></button>`,
    obligatorio,
    "[data-posicion]",
  );
  $("#modal").querySelectorAll("[data-posicion]").forEach((b) => {
    b.onclick = () => {
      try { localStorage.setItem(KEY_PUESTO, b.dataset.posicion); } catch {}
      posicion = b.dataset.posicion;
      aplicarContexto();
      cerrarModal();
    };
  });
}

function abrirModal(obligatorio) {
  abrirModalPuesto(obligatorio);
}

function render() {
  if (!plan) return;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.vista === vista));
  $("#fecha").value = fecha;
  $("#fecha-label").textContent = vista === "hoy" ? (fecha === hoy ? "Hoy · " : "") + fechaLinda(fecha) : "Semana del " + fechaCorta(lunesDe(fecha));
  $("#volver").hidden = vista === "hoy" ? fecha === hoy : lunesDe(fecha) === lunesDe(hoy);
  $("#app").innerHTML = vista === "hoy" ? vistaDia(diaDelPlan(fecha, plan)) : vistaSemana();
  document.body.dataset.fase = diaDelPlan(fecha, plan).fase?.id || "ninguna";
  document.body.dataset.fecha = fecha;
}

async function cargarPlan() {
  const r = await fetch("plan.json", { cache: "no-store" });
  if (!r.ok) throw new Error("No pude cargar plan.json");
  return r.json();
}

async function init() {
  try { planRaw = await cargarPlan(); } catch (e) { $("#app").innerHTML = `<section class="card aviso">No pude cargar el plan. Revisá la conexión y recargá.</section>`; return; }
  hoy = hoyEnZona(planRaw.config.zonaHoraria);
  leerUrl();
  $("#pie").textContent = `Club San Carlos · Plantel Superior · plan actualizado al ${fechaCorta(planRaw.actualizado)} · hora de Buenos Aires`;
  document.querySelectorAll(".tab").forEach((b) => b.onclick = () => { if (plan) irA(b.dataset.vista, fecha); });
  $("#prev").onclick = () => { if (plan) irA(vista, sumarDias(fecha, vista === "hoy" ? -1 : -7)); };
  $("#next").onclick = () => { if (plan) irA(vista, sumarDias(fecha, vista === "hoy" ? 1 : 7)); };
  $("#fecha").onchange = (e) => { if (plan && e.target.value) irA(vista, e.target.value); };
  $("#volver").onclick = () => { if (plan) irA(vista, hoy); };
  $("#grupo-btn").onclick = () => abrirModal(false);
  $("#app").addEventListener("click", (e) => {
    const s = e.target.closest("[data-sesion]");
    if (s) { try { s.dataset.sesion ? localStorage.setItem(keySesion(fecha), s.dataset.sesion) : localStorage.removeItem(keySesion(fecha)); } catch {} render(); return; }
    const b = e.target.closest("[data-ir]"); if (b) irA("hoy", b.dataset.ir);
  });
  $("#app").addEventListener("change", (e) => {
    const n = e.target.dataset && +e.target.dataset.op; if (!n) return;
    let d = hechas(fecha); d = e.target.checked ? [...new Set([...d, n])] : d.filter((x) => x !== n);
    localStorage.setItem(keyCampo(fecha), JSON.stringify(d)); render();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || new URLSearchParams(location.search).get("fecha")) return;
    const h = hoyEnZona(planRaw.config.zonaHoraria); if (h !== hoy) { const enHoy = fecha === hoy; hoy = h; if (enHoy) fecha = h; render(); }
  });
  limpiarGrupoLegado();
  posicion = leerPuesto();
  if (posicion) aplicarContexto();
  else { $("#app").innerHTML = ""; abrirModalPuesto(true); }
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
init();
