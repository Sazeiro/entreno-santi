// Lógica pura de fechas y plan (sin DOM). Se usa en el navegador y en los tests (node).
export const DIAS = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
export const DIAS_LARGO = { lun: "Lunes", mar: "Martes", mie: "Miércoles", jue: "Jueves", vie: "Viernes", sab: "Sábado", dom: "Domingo" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DAY = 86400000;

// "Hoy" en la zona del plan, independiente de la zona del teléfono.
export function hoyEnZona(zona = "America/Argentina/Buenos_Aires", ahora = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ahora);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g("year")}-${g("month")}-${g("day")}`;
}

// Fechas como número de día (UTC puro) para evitar líos de horario de verano.
export function aDia(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) throw new Error("Fecha inválida: " + iso);
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY);
}
export function aIso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
export function sumarDias(iso, k) { return aIso(aDia(iso) + k); }
export function diaSemana(iso) { return DIAS[new Date(aDia(iso) * DAY).getUTCDay()]; }
export function lunesDe(iso) { const n = aDia(iso); const wd = (new Date(n * DAY).getUTCDay() + 6) % 7; return aIso(n - wd); }
export function semanaRelativa(iso, inicioIso) { return Math.floor((aDia(lunesDe(iso)) - aDia(lunesDe(inicioIso))) / 7) + 1; }
export function fechaLinda(iso, conDia = true) {
  const d = new Date(aDia(iso) * DAY);
  const txt = `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
  return conDia ? `${DIAS_LARGO[diaSemana(iso)]} ${txt}` : txt;
}
export function fechaCorta(iso) { const d = new Date(aDia(iso) * DAY); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; }

// Resuelve "@claveDeConfig" con offset "+3w" / "-1d" (alias @inicioPostemporada → inicioPlan).
export function resolverFecha(valor, plan) {
  if (!valor) return null;
  const m = /^@([A-Za-z][A-Za-z0-9]*)(?:([+-])(\d+)([wd]))?$/.exec(valor);
  if (!m) { aDia(valor); return valor; }
  const key = m[1] === "inicioPostemporada" ? "inicioPlan" : m[1];
  const base = plan.config[key];
  if (!base) throw new Error("Falta config." + key);
  if (!m[2]) return base;
  const sign = m[2] === "-" ? -1 : 1;
  return sumarDias(base, sign * (+m[3]) * (m[4] === "w" ? 7 : 1));
}

// Contexto de vista: { posicion: "forward"|"back" }. También acepta un id suelto ("forward", "back").
export function contextoDe(plan, ctx) {
  if (ctx == null || ctx === "") return {};
  if (typeof ctx === "string") {
    if (plan.config.posiciones && plan.config.posiciones[ctx]) return { posicion: ctx };
    throw new Error("Puesto desconocido: " + ctx);
  }
  return { posicion: ctx.posicion || undefined };
}

// Filtra fases por puesto (PLAN BACKS / FORWARDS). No muta el plan original.
export function planDeGrupo(plan, ctx) {
  const c = contextoDe(plan, ctx);
  if (typeof ctx === "string" && !c.posicion) throw new Error("Puesto desconocido: " + ctx);
  const fases = plan.fases
    .filter((f) => {
      if (f.posiciones && (!c.posicion || !f.posiciones.includes(c.posicion))) return false;
      return true;
    })
    .map((f) => {
      const extraP = (f.aConfirmarPorPuesto && c.posicion && f.aConfirmarPorPuesto[c.posicion]) || [];
      const { aConfirmarPorGrupo, aConfirmarPorPuesto, grupos, posiciones, ...rest } = f;
      return { ...rest, aConfirmar: [...(f.aConfirmar || []), ...extraP] };
    });
  return {
    ...plan,
    config: {
      ...plan.config,
      posicion: (c.posicion && plan.config.posiciones && plan.config.posiciones[c.posicion]) || plan.config.posicion,
    },
    fases,
  };
}

export function idsPosicion(plan) { return Object.keys((plan.config && plan.config.posiciones) || {}); }

// Mínimos de diciembre según puesto (null si la fecha está fuera del rango).
export function minimosDe(iso, plan, posicion) {
  const m = plan && plan.config && plan.config.minimosDiciembre;
  if (!m || !posicion || !m[posicion]) return null;
  if (m.desde && aDia(iso) < aDia(m.desde)) return null;
  if (m.hasta && aDia(iso) > aDia(m.hasta)) return null;
  return { titulo: m.titulo || "Mínimos de diciembre", items: m[posicion] };
}

// Indicaciones de gym (Pereira) vigentes desde una fecha.
export function indicacionesGymDe(iso, plan) {
  const i = plan && plan.config && plan.config.indicacionesGym;
  if (!i || !i.desde || aDia(iso) < aDia(i.desde)) return null;
  return i;
}

// Aviso puntual de una fecha (ej. posible feriado) definido en la fase.
export function avisoFechaDe(iso, fase) {
  if (!fase || !fase.avisosFecha) return null;
  return fase.avisosFecha[iso] || null;
}


export function fasesOrdenadas(plan) {
  return plan.fases
    .map((f) => ({
      ...f,
      inicioIso: resolverFecha(f.inicio, plan),
      hastaIso: f.hasta ? resolverFecha(f.hasta, plan) : null,
    }))
    .sort((a, b) => aDia(a.inicioIso) - aDia(b.inicioIso));
}

function contiene(f, iso) {
  if (aDia(f.inicioIso) > aDia(iso)) return false;
  return f.hastaIso ? aDia(iso) <= aDia(f.hastaIso) : true;
}

// Una fase con "hasta" tapa al calendario común en ese rango.
function faseEn(iso, fs) {
  const en = fs.filter((f) => contiene(f, iso));
  const tapas = en.filter((f) => f.hastaIso);
  const cand = tapas.length ? tapas : en.filter((f) => !f.hastaIso);
  if (!cand.length) return null;
  return cand.reduce((a, b) => (aDia(a.inicioIso) >= aDia(b.inicioIso) ? a : b));
}

export function faseDe(iso, plan) {
  const fs = fasesOrdenadas(plan);
  const fase = faseEn(iso, fs);
  let from = null;
  if (fase && fase.hastaIso && aDia(fase.hastaIso) >= aDia(iso)) from = sumarDias(fase.hastaIso, 1);
  else {
    const later = fs.find((f) => aDia(f.inicioIso) > aDia(iso));
    from = later ? later.inicioIso : null;
  }
  const siguiente = from ? faseEn(from, fs) : (!fase ? fs[0] || null : null);
  return { fase, siguiente };
}

function fechaDeIngreso(fase, siguiente, plan) {
  if (!siguiente) return plan.config.inicioPlan;
  let n = aDia(siguiente.inicioIso);
  if (fase && fase.hastaIso) n = Math.max(n, aDia(fase.hastaIso) + 1);
  return aIso(n);
}

function resolverSesion(valor, fase) {
  if (!valor) return null;
  if (typeof valor === "string") {
    const s = fase.sesiones && fase.sesiones[valor];
    return s ? { id: valor, ...s } : { id: valor, titulo: valor, bloques: [{ titulo: "Sesión", texto: "Detalle a confirmar." }] };
  }
  return valor; // sesión escrita en línea (ej. semanas de torneo)
}

function campoDe(fase, semanaFase, dia, plan, especial) {
  const dias = (especial && especial.diasCampo) || fase.diasCampo || [];
  if (!dias.includes(dia)) return null;
  const lista = (especial && especial.campoProgramado) || fase.campoProgramado || [];
  for (const c of lista) {
    const [d, h] = c.semanas;
    if (semanaFase >= d && semanaFase <= h) {
      const p = plan.campoProgramado[c.plan];
      const semanaPlan = semanaFase - d + (c.semanaPlanInicial || 1);
      return {
        planId: c.plan, nombre: p.nombre, sesionesPorSemana: p.sesionesPorSemana, semanaPlan,
        totalSemanas: p.opciones[0].semanas.length,
        nota: p.nota || null, opciones: p.opciones.map((o, i) => ({ n: i + 1, nombre: o.nombre, texto: o.semanas[semanaPlan - 1] || "a confirmar" })),
      };
    }
  }
  return { aConfirmar: true };
}

// Todo lo que corresponde a una fecha.
export function diaDelPlan(iso, plan, ctx) {
  const c = ctx ? contextoDe(plan, ctx) : (plan.config && { posicion: plan.config.posicion && plan.config.posicion.id }) || {};
  if (ctx) plan = planDeGrupo(plan, ctx);
  let { fase, siguiente } = faseDe(iso, plan);
  siguiente = ajustarProximaPuesto(iso, plan, c, fase, siguiente);
  const dia = diaSemana(iso);
  const base = { fecha: iso, dia, semanaPlan: semanaRelativa(iso, plan.config.inicioPlan), siguiente };
  if (!fase || fase.tipo === "descanso") {
    // Cuenta regresiva hasta la próxima fase (o hasta inicioPlan si no hay ninguna cargada).
    const inicio = fechaDeIngreso(fase, siguiente, plan);
    const semanaProxima = siguiente && siguiente.inicioIso ? semanaRelativa(inicio, siguiente.inicioIso) : null;
    return { ...base, tipo: "descanso", fase, faltan: Math.max(0, aDia(inicio) - aDia(iso)), inicioPlan: inicio, proxima: siguiente, semanaProxima };
  }
  const semanaFase = semanaRelativa(iso, fase.inicioIso);
  const avisoFecha = avisoFechaDe(iso, fase);
  if (fase.tipo !== "entrenamiento") return { ...base, tipo: fase.tipo, fase, semanaFase, avisoFecha };
  const especial = fase.semanasEspeciales && fase.semanasEspeciales[lunesDe(iso)];
  const semanaTipo = (especial && especial.dias) || fase.semanaTipo || {};
  const sesion = resolverSesion(semanaTipo[dia], fase);
  return {
    ...base, tipo: "entrenamiento", fase, semanaFase, especial: especial || null,
    sesion, sugerida: !!(fase.selectorManual && sesion),
    opcionesSesion: fase.selectorManual ? Object.keys(fase.sesiones || {}) : [],
    campo: campoDe(fase, semanaFase, dia, plan, especial),
    avisoFecha,
  };
}

// Sesión elegida a mano (fases con selectorManual). Si el id no existe, queda la sugerida.
export function conEleccion(d, id) {
  if (!id || !d.fase || !d.fase.selectorManual || !d.fase.sesiones || !d.fase.sesiones[id]) return d;
  return { ...d, sesion: { id, ...d.fase.sesiones[id] }, sugerida: false, elegida: true };
}

export function semanaDelPlan(iso, plan, ctx) {
  if (ctx) plan = planDeGrupo(plan, ctx);
  const lun = lunesDe(iso);
  return Array.from({ length: 7 }, (_, i) => diaDelPlan(sumarDias(lun, i), plan));
}

// Si todavía no eligió puesto, el countdown de un descanso apunta a ambos planes
// (no se salta a la pretemporada ni a otra fase de descanso).
function ajustarProximaPuesto(iso, plan, c, fase, siguiente) {
  if (c && c.posicion) return siguiente;
  if (fase && fase.tipo && fase.tipo !== "descanso") return siguiente;
  const inicio = plan.config && plan.config.inicioPlan;
  if (!inicio || aDia(inicio) <= aDia(iso)) return siguiente;
  if (!plan.config.posiciones) return siguiente;
  if (siguiente && aDia(siguiente.inicioIso) === aDia(inicio) && siguiente.tipo !== "descanso") return siguiente;
  return { id: "puesto", nombre: "PLAN BACKS / PLAN FORWARDS", inicioIso: inicio, inicio };
}
