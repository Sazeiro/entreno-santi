#!/usr/bin/env node
// Chequeos mínimos de transición de planes (node --experimental-json-modules / Node 18+).
import { readFileSync } from "node:fs";
import { diaDelPlan, resolverFecha } from "./logic.js";

const plan = JSON.parse(readFileSync(new URL("./plan.json", import.meta.url), "utf8"));
let failed = 0;
function ok(cond, msg) {
  if (cond) console.log("ok  " + msg);
  else { console.error("FAIL " + msg); failed++; }
}

const start = plan.config.inicioBacksGymNuevo;
ok(start === "2026-11-30", "config.inicioBacksGymNuevo = 2026-11-30");
ok(resolverFecha("@inicioBacksGymNuevo", plan) === "2026-11-30", "@inicioBacksGymNuevo");
ok(resolverFecha("@inicioBacksGymNuevo-1d", plan) === "2026-11-29", "@inicioBacksGymNuevo-1d");

const back29 = diaDelPlan("2026-11-29", plan, { posicion: "back" });
ok(back29.fase && back29.fase.id === "backs", "Back 2026-11-29 → fase backs (viejo)");
ok(/3×6/.test(back29.fase.nota || ""), "Back 29/11 conserva nota global 3×6");
const backVieViejo = diaDelPlan("2026-11-27", plan, { posicion: "back" });
ok(backVieViejo.fase && backVieViejo.fase.id === "backs", "Back 2026-11-27 → fase backs (viejo)");
ok(backVieViejo.sesion && backVieViejo.sesion.bloques[0].filas[0][1] === "3×6", "Back 27/11 gym sigue en 3×6");

const back30 = diaDelPlan("2026-11-30", plan, { posicion: "back" });
ok(back30.fase && back30.fase.id === "backs-labonia-dic", "Back 2026-11-30 → fase backs-labonia-dic");
ok(back30.sesion && back30.sesion.id === "Lun", "Back 30/11 es Lunes");
ok(back30.sesion.etiqueta === "CAMPO LAPO", "Back 30/11 chip CAMPO LAPO");
ok(back30.sesion.bloques[0].filas[0][0] === "Sentadilla detrás profunda", "Lunes B1 empieza con sentadilla detrás");
ok(back30.sesion.bloques[0].filas[0][1] === "4×6", "Lunes nuevo es 4×6");
ok(!/3×6/.test(back30.fase.nota || ""), "Desde 30/11 no hay nota global 3×6");
ok(/Diciembre es el mes más importante/.test(back30.fase.nota || ""), "Nota de Lapo sobre diciembre");

const fwd30 = diaDelPlan("2026-11-30", plan, { posicion: "forward" });
ok(fwd30.fase && fwd30.fase.id === "forwards", "Forward 2026-11-30 sin cambios (forwards)");
ok(fwd30.sesion && fwd30.sesion.bloques[0].filas[0][0] === "Pecho plano", "Forward lunes sigue pecho plano");

const backVie = diaDelPlan("2026-12-04", plan, { posicion: "back" });
ok(backVie.fase && backVie.fase.id === "backs-labonia-dic", "Back 4/12 → plan nuevo");
ok(backVie.sesion && backVie.sesion.etiqueta === "PILETA RECOVERY", "Back 4/12 PILETA RECOVERY");
ok(backVie.sesion.bloques.some((b) => b.titulo === "Pileta"), "Viernes incluye bloque Pileta");
ok(backVie.sesion.bloques[3].filas[0][1] === "4×6", "Viernes B4 es 4×6");
ok(backVie.sesion.bloques[0].filas[0][1] === "4×8", "Viernes B1 es 4×8");

const aviso = diaDelPlan("2026-12-23", plan, { posicion: "back" });
ok(aviso.fase && aviso.fase.avisoVigencia && aviso.fase.avisoVigencia.desde === "2026-12-23", "Aviso vigencia Backs post-22/12");

if (failed) {
  console.error("\n" + failed + " chequeo(s) fallaron");
  process.exit(1);
}
console.log("\nTodos los chequeos OK");
