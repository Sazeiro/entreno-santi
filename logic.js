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

// Resuelve "@inicioPlan" o con offset "+3w" / "+10d" (también se acepta el alias @inicioPostemporada).
export function resolverFecha(valor, plan) {
  if (!valor) return null;
  const m = /^@(?:inicioPlan|inicioPostemporada)(?:\+(\d+)([wd]))?$/.exec(valor);
  if (!m) { aDia(valor); return valor; }
  const base = plan.config.inicioPlan;
  if (!base) throw new Error("Falta config.inicioPlan");
  if (!m[1]) return base;
  return sumarDias(base, (+m[1]) * (m[2] === "w" ? 7 : 1));
}

// Plan visto por un grupo: filtra fases con "grupos" (ej. Seven tapa a Fuerza del 2/11 al 22/11).
// El calendario de postemporada es el mismo para todos. No muta el plan original.
export function planDeGrupo(plan, grupoId) {
  const g = plan.config && plan.config.grupos && plan.config.grupos[grupoId];
  if (!g) throw new Error("Grupo desconocido: " + grupoId);
  const fases = plan.fases
    .filter((f) => !f.grupos || f.grupos.includes(grupoId))
    .map((f) => {
      const extra = (f.aConfirmarPorGrupo && f.aConfirmarPorGrupo[grupoId]) || [];
      const { aConfirmarPorGrupo, grupos, ...rest } = f;
      return { ...rest, aConfirmar: [...(f.aConfirmar || []), ...extra] };
    });
  return { ...plan, config: { ...plan.config, grupo: g }, fases };
}

export function idsGrupo(plan) { return Object.keys((plan.config && plan.config.grupos) || {}); }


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

// Una fase con "hasta" (ej. Seven) tapa al calendario común en ese rango.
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
export function diaDelPlan(iso, plan, grupoId) {
  if (grupoId) plan = planDeGrupo(plan, grupoId);
  const { fase, siguiente } = faseDe(iso, plan);
  const dia = diaSemana(iso);
  const base = { fecha: iso, dia, semanaPlan: semanaRelativa(iso, plan.config.inicioPlan), siguiente };
  if (!fase || fase.tipo === "descanso") {
    // Cuenta regresiva hasta la próxima fase (o hasta inicioPlan si no hay ninguna cargada).
    const inicio = fechaDeIngreso(fase, siguiente, plan);
    const semanaProxima = siguiente && siguiente.inicioIso ? semanaRelativa(inicio, siguiente.inicioIso) : null;
    return { ...base, tipo: "descanso", fase, faltan: Math.max(0, aDia(inicio) - aDia(iso)), inicioPlan: inicio, proxima: siguiente, semanaProxima };
  }
  const semanaFase = semanaRelativa(iso, fase.inicioIso);
  if (fase.tipo !== "entrenamiento") return { ...base, tipo: fase.tipo, fase, semanaFase };
  const especial = fase.semanasEspeciales && fase.semanasEspeciales[lunesDe(iso)];
  const semanaTipo = (especial && especial.dias) || fase.semanaTipo || {};
  const sesion = resolverSesion(semanaTipo[dia], fase);
  return {
    ...base, tipo: "entrenamiento", fase, semanaFase, especial: especial || null,
    sesion, sugerida: !!(fase.selectorManual && sesion),
    opcionesSesion: fase.selectorManual ? Object.keys(fase.sesiones || {}) : [],
    campo: campoDe(fase, semanaFase, dia, plan, especial),
  };
}

// Sesión elegida a mano (fases con selectorManual). Si el id no existe, queda la sugerida.
export function conEleccion(d, id) {
  if (!id || !d.fase || !d.fase.selectorManual || !d.fase.sesiones || !d.fase.sesiones[id]) return d;
  return { ...d, sesion: { id, ...d.fase.sesiones[id] }, sugerida: false, elegida: true };
}

export function semanaDelPlan(iso, plan, grupoId) {
  if (grupoId) plan = planDeGrupo(plan, grupoId);
  const lun = lunesDe(iso);
  return Array.from({ length: 7 }, (_, i) => diaDelPlan(sumarDias(lun, i), plan));
}
