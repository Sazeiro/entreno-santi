#!/usr/bin/env node
// Copia plan.json + logic.js (+ íconos) desde la raíz del repo (fuente Pages)
// hacia esta app. Una sola fuente de verdad para el plan.
import { copyFileSync, cpSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, "..");
const repoRoot = join(appRoot, "..");

function must(src, dest) {
  if (!existsSync(src)) throw new Error("Falta " + src);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log("sync:", dest.replace(appRoot + "/", ""));
}

must(join(repoRoot, "plan.json"), join(appRoot, "public/plan.json"));
must(join(repoRoot, "logic.js"), join(appRoot, "shared/logic.js"));
must(join(repoRoot, "logic.js"), join(appRoot, "src/lib/logic.js"));
must(join(repoRoot, "styles.css"), join(appRoot, "public/styles-base.css"));
must(join(repoRoot, "manifest.webmanifest"), join(appRoot, "public/manifest.webmanifest"));
mkdirSync(join(appRoot, "public/icons"), { recursive: true });
cpSync(join(repoRoot, "icons"), join(appRoot, "public/icons"), { recursive: true });
console.log("sync: public/icons/");
