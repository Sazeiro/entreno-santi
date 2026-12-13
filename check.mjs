#!/usr/bin/env node
// Chequeos mínimos de transición de planes (Node 18+).
import { readFileSync } from "node:fs";
import { diaDelPlan, resolverFecha, minimosDe, indicacionesGymDe, avisoFechaDe } from "./logic.js";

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
ok(plan.config.inicioBacksGymDic14 === "2026-12-14", "config.inicioBacksGymDic14 = 2026-12-14");
ok(resolverFecha("@inicioBacksGymDic14", plan) === "2026-12-14", "@inicioBacksGymDic14");
ok(resolverFecha("@inicioBacksGymDic14-1d", plan) === "2026-12-13", "@inicioBacksGymDic14-1d");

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

const avisoFwd = diaDelPlan("2026-12-23", plan, { posicion: "forward" });
ok(avisoFwd.fase && avisoFwd.fase.id === "forwards", "Forward 23/12 sigue en PLAN FORWARDS");
ok(avisoFwd.fase.avisoVigencia && avisoFwd.fase.avisoVigencia.desde === "2026-12-23", "aviso vigencia Forwards post-22/12");

const dump14 = (d) => JSON.stringify(d.sesion);

// 14/12 lunes — primer día del bloque nuevo (sin semana feriados)
const back14 = diaDelPlan("2026-12-14", plan, { posicion: "back" });
ok(back14.fase && back14.fase.id === "backs-labonia-dic14", "Back 14/12 → backs-labonia-dic14");
ok(!back14.especial, "Back 14/12 sin semana feriados");
ok(back14.sesion && back14.sesion.etiqueta === "CLUB 21 H", "Back 14/12 chip CLUB 21 H");
ok(back14.sesion.fisico && /Bici con carga 7/.test(JSON.stringify(back14.sesion.fisico)), "Back 14/12 físico: bici con carga 7");
ok(/10 × 20″ \/ 10″/.test(JSON.stringify(back14.sesion.fisico)), "Back 14/12 físico 10 × 20″ / 10″");
ok(back14.sesion.bloques[0].filas[0][0] === "Sentadilla frontal", "Back 14/12 B1 sentadilla frontal");
ok(back14.sesion.bloques[0].filas[1][0] === "Hexagonal alternado", "Back 14/12 B1 hexagonal alternado");
ok(back14.sesion.bloques[0].filas[0][1] === "4×6", "Back 14/12 bloques 4×6");
ok(/Tirones mentón colgado/.test(dump14(back14)), "Back 14/12 B2 tirones mentón colgado");
ok(/21 h/.test(back14.sesion.nota || ""), "Back 14/12 menciona 21 h");
ok(/Terminar con cargas altas/.test(back14.fase.objetivo || ""), "Back 14/12 muestra objetivo del bloque");
ok(minimosDe("2026-12-14", plan, "back"), "mínimos de diciembre siguen el 14/12");
ok(indicacionesGymDe("2026-12-14", plan), "indicaciones Pereira siguen el 14/12");

const fwd14 = diaDelPlan("2026-12-14", plan, { posicion: "forward" });
ok(fwd14.fase && fwd14.fase.id === "forwards", "Forward 14/12 sin cambios (forwards)");
ok(fwd14.sesion && fwd14.sesion.bloques[0].filas[0][0] === "Pecho plano", "Forward 14/12 sigue pecho plano");
ok(fwd14.sesion.etiqueta === "CAMPO LAPO", "Forward 14/12 CAMPO LAPO");

// 13/12 (domingo) y 7/12 siguen en el gym Backs anterior
const back13 = diaDelPlan("2026-12-13", plan, { posicion: "back" });
ok(back13.fase && back13.fase.id === "backs-labonia-dic", "Back 13/12 sigue en gym desde 30/11");
ok(back13.especial && back13.especial.nombre === "Semana feriados", "Back 13/12 conserva chip semana feriados");

// 15/12 martes
const back15 = diaDelPlan("2026-12-15", plan, { posicion: "back" });
ok(back15.fase && back15.fase.id === "backs-labonia-dic14", "Back 15/12 → bloque 14–27/12");
ok(!back15.especial, "Back 15/12 sin semana feriados");
ok(/Tríneo frontal/.test(JSON.stringify(back15.sesion.fisico)), "Back 15/12 físico tríneo frontal");
ok(/4 × 15″ \/ 45″/.test(JSON.stringify(back15.sesion.fisico)), "Back 15/12 tríneo 4 × 15″ / 45″");
ok(back15.sesion.bloques[0].filas[0][0] === "Sentadilla zercher", "Back 15/12 B1 sentadilla zercher");
ok(back15.sesion.bloques[2].filas[0][1] === "4×4", "Back 15/12 B3 es 4×4");
ok(/Dominadas con peso/.test(dump14(back15)), "Back 15/12 B4 dominadas con peso");
ok(/Polea tríceps/.test(dump14(back15)), "Back 15/12 B4 polea tríceps");
ok(/40–60 kg/.test(back15.fase.nota || ""), "nota de tríneo 40–60 kg");

// 17/12 jueves
const back17 = diaDelPlan("2026-12-17", plan, { posicion: "back" });
ok(back17.fase && back17.fase.id === "backs-labonia-dic14", "Back 17/12 → bloque 14–27/12");
ok(back17.sesion && back17.sesion.etiqueta === "CLUB 21 H", "Back 17/12 chip CLUB 21 H");
ok(/Tríneo frontal/.test(JSON.stringify(back17.sesion.fisico)), "Back 17/12 físico tríneo");
ok(back17.sesion.bloques[0].filas[0][0] === "Tirones mentón desde suelo", "Back 17/12 B1 tirones mentón desde suelo");
ok(back17.sesion.bloques[0].filas[1][0] === "Hexagonal saltos", "Back 17/12 B1 hexagonal saltos");
ok(/10 kg por lado/.test(back17.sesion.bloques[0].nota || ""), "Back 17/12 nota hexagonal 10 kg");
ok(back17.sesion.bloques[1].filas[0][0] === "Sentadilla detrás a 90°", "Back 17/12 B2 sentadilla a 90°");
ok(/Segundo tiempo con tijera/.test(dump14(back17)), "Back 17/12 B4 segundo tiempo con tijera");

// 25/12 viernes Navidad — se marca feriado pero no se inventa otro gym
const back25 = diaDelPlan("2026-12-25", plan, { posicion: "back" });
ok(back25.fase && back25.fase.id === "backs-labonia-dic14", "Back 25/12 sigue en el bloque 14–27/12");
ok(back25.avisoFecha && /Navidad/.test(back25.avisoFecha), "Back 25/12 aviso Navidad");
ok(avisoFechaDe("2026-12-25", back25.fase) && /posible feriado/.test(avisoFechaDe("2026-12-25", back25.fase)), "avisoFechaDe 25/12 posible feriado");
ok(!back25.avisoFecha || !/Semana feriados/.test(back25.avisoFecha), "Back 25/12 no reusa aviso 7–13/12");
ok(back25.sesion && /Remo o bici/.test(JSON.stringify(back25.sesion.fisico)), "Back 25/12 físico remo o bici");
ok(back25.sesion.bloques[0].filas[0][0] === "Bíceps barra", "Back 25/12 conserva gym de viernes");
ok(back25.sesion.bloques[3].filas[0][1] === "4×6", "Back 25/12 B4 es 4×6");
ok(!back25.especial, "Back 25/12 sin semana feriados 7–13/12");
ok(minimosDe("2026-12-25", plan, "back"), "mínimos de diciembre el 25/12");

const back18 = diaDelPlan("2026-12-18", plan, { posicion: "back" });
ok(!back18.avisoFecha, "Back 18/12 (viernes) no marca Navidad");

// 28/12 — plan nuevo a confirmar, sin inventar gym
const back28 = diaDelPlan("2026-12-28", plan, { posicion: "back" });
ok(back28.fase && back28.fase.id === "backs-a-confirmar", "Back 28/12 → plan nuevo a confirmar");
ok(back28.tipo === "a-definir", "Back 28/12 tipo a-definir");
ok(/a confirmar/i.test(back28.fase.nombre + " " + (back28.fase.descripcion || "")), "Back 28/12 texto neutro a confirmar");
ok(!back28.sesion, "Back 28/12 sin sesión de gym inventada");
ok(!back28.especial, "Back 28/12 sin semana feriados");
ok(minimosDe("2026-12-28", plan, "back"), "mínimos de diciembre siguen el 28/12");

const fwd28 = diaDelPlan("2026-12-28", plan, { posicion: "forward" });
ok(fwd28.fase && fwd28.fase.id === "forwards", "Forward 28/12 sin cambios");

if (failed) {
  console.error("\n" + failed + " chequeo(s) fallaron");
  process.exit(1);
}
console.log("\nTodos los chequeos OK");
