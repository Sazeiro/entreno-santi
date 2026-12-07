#!/usr/bin/env node
// Chequeos mínimos de transición de planes (Node 18+).
import { readFileSync } from "node:fs";
import { diaDelPlan, resolverFecha, minimosDe, indicacionesGymDe } from "./logic.js";

const plan = JSON.parse(readFileSync(new URL("./plan.json", import.meta.url), "utf8"));
let failed = 0;
function ok(cond, msg) {
  if (cond) console.log("ok  " + msg);
  else { console.error("FAIL " + msg); failed++; }
}

const dump = JSON.stringify(plan);

ok(!plan.config.grupos, "sin config.grupos (Seven archivado)");
ok(!plan.fases.some((f) => f.id === "seven" || f.id === "post-seven" || f.id === "backs"), "sin fases Seven / backs 3×6");
ok(!/Plan Gym Seven|¿Jugás Seven\?|Fuerza\/Hipertrofia|Fin de temporada/.test(dump), "sin textos Seven / fin de temporada / Fuerza");
ok(plan.config.mensajeDescanso && !/Fin de temporada/.test(plan.config.mensajeDescanso), "mensajeDescanso neutro");

ok(plan.config.inicioBacksGymNuevo === "2026-11-30", "config.inicioBacksGymNuevo = 2026-11-30");
ok(resolverFecha("@inicioBacksGymNuevo", plan) === "2026-11-30", "@inicioBacksGymNuevo");

const back30 = diaDelPlan("2026-11-30", plan, { posicion: "back" });
ok(back30.fase && back30.fase.id === "backs-labonia-dic", "Back 2026-11-30 → backs-labonia-dic");
ok(back30.sesion && back30.sesion.etiqueta === "CAMPO LAPO", "Back 30/11 (semana normal) tiene CAMPO LAPO");

const fwd30 = diaDelPlan("2026-11-30", plan, { posicion: "forward" });
ok(fwd30.fase && fwd30.fase.id === "forwards", "Forward 2026-11-30 → forwards");

// Semana feriados 7–13/12
const backLun = diaDelPlan("2026-12-07", plan, { posicion: "back" });
ok(backLun.especial && backLun.especial.nombre === "Semana feriados", "Back lun 7/12 semana feriados");
ok(backLun.sesion && !backLun.sesion.etiqueta, "Back lun 7/12 sin chip de campo");
ok(!/CAMPO LAPO|21 h|Labonia/.test(JSON.stringify(backLun.sesion)), "Back lun 7/12 sin campo/21 h");

const backMar = diaDelPlan("2026-12-08", plan, { posicion: "back" });
ok(backMar.sesion && !backMar.sesion.etiqueta, "Back mar 8/12 sin campo");

const backMie = diaDelPlan("2026-12-09", plan, { posicion: "back" });
ok(backMie.sesion && backMie.sesion.estimulo, "Back mie 9/12 tiene estímulo");
ok((backMie.sesion.estimulo.opciones || []).length === 2, "Estímulo con 2 opciones");
ok(backMie.sesion.estimulo.opciones.map((o) => o.nombre).join(",") === "Gimnasio,Campo", "Opciones Gimnasio y Campo");

const backJue = diaDelPlan("2026-12-10", plan, { posicion: "back" });
ok(backJue.sesion && backJue.sesion.etiqueta === "CAMPO LAPO", "Back jue 10/12 tiene CAMPO LAPO");
ok(/21 h/.test(backJue.sesion.nota || ""), "Back jue 10/12 menciona 21 h");

const fwdLun = diaDelPlan("2026-12-07", plan, { posicion: "forward" });
ok(fwdLun.especial && fwdLun.especial.nombre === "Semana feriados", "Forward lun 7/12 semana feriados");
ok(fwdLun.sesion && !fwdLun.sesion.etiqueta, "Forward lun 7/12 sin campo");
ok(fwdLun.sesion.bloques[0].filas[0][0] === "Pecho plano", "Forward feriados usa sus bloques de gym");

const fwdJue = diaDelPlan("2026-12-10", plan, { posicion: "forward" });
ok(fwdJue.sesion && fwdJue.sesion.etiqueta === "CAMPO LAPO", "Forward jue 10/12 tiene campo");
ok(/21 h/.test(fwdJue.sesion.nota || ""), "Forward jue 10/12 menciona 21 h");

// Sentadillas a 90° (nombres de ejercicio en filas, no el texto de Pereira)
ok(/a 90°/.test(dump), "hay sentadillas a 90°");
const squatNames = [...dump.matchAll(/\["(Sentadilla[^"]*)"/g)].map((m) => m[1]);
ok(squatNames.length > 0, "hay filas de sentadilla en el plan");
ok(squatNames.every((n) => !/profunda/.test(n)), "ninguna sentadilla se llama 'profunda'");
ok(squatNames.some((n) => /a 90°/.test(n)), "alguna sentadilla dice 'a 90°'");

const backSquat = diaDelPlan("2026-12-07", plan, { posicion: "back" });
const squatRow = JSON.stringify(backSquat.sesion.bloques);
ok(/Sentadilla detrás a 90°/.test(squatRow), "Back lun feriados: Sentadilla detrás a 90°");
ok(!/profunda/.test(squatRow), "Back lun feriados: sin 'profunda' en bloques");

// Mínimos
const minB = minimosDe("2026-12-07", plan, "back");
const minF = minimosDe("2026-12-07", plan, "forward");
ok(minB && minF, "mínimos en diciembre para Back y Forward");
ok(minB.items[0].meta !== minF.items[0].meta, "mínimos Back ≠ Forward (sentadilla)");
ok(/150 kg/.test(minB.items[0].meta) && /170 kg/.test(minF.items[0].meta), "sentadilla 150 Back / 170 Forward");
ok(!minimosDe("2026-11-15", plan, "back"), "mínimos no aplican fuera de diciembre");

// Pereira desde 5/12
ok(indicacionesGymDe("2026-12-05", plan), "indicaciones Pereira desde 5/12");
ok(!indicacionesGymDe("2026-12-04", plan), "sin Pereira antes del 5/12");
ok(/3 a 5 minutos|3–5 minutos/.test(indicacionesGymDe("2026-12-07", plan).texto), "pausas 3–5 min");
ok(!/Pausa 1–2 min/.test(back30.fase.nota || ""), "fase Backs sin pausa 1–2 min");

// Sin path a Seven
ok(!plan.fases.some((f) => (f.grupos || []).includes("seven")), "ninguna fase referencia grupo seven");
const sevenDay = diaDelPlan("2026-11-10", plan, { posicion: "back" });
ok(sevenDay.fase && sevenDay.fase.id !== "seven", "Back 10/11 no ve fase Seven");
ok(sevenDay.tipo === "descanso" || sevenDay.fase.id === "descanso" || sevenDay.fase.id === "backs-labonia-dic" || sevenDay.fase.id === "pretemporada-2027", "sin Seven en 10/11");

const aviso = diaDelPlan("2026-12-23", plan, { posicion: "back" });
ok(aviso.fase && aviso.fase.avisoVigencia && aviso.fase.avisoVigencia.desde === "2026-12-23", "aviso vigencia post-22/12");

if (failed) {
  console.error("\n" + failed + " chequeo(s) fallaron");
  process.exit(1);
}
console.log("\nTodos los chequeos OK");
