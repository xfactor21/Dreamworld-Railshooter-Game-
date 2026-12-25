
// Perf/asset audit gate: bundle budgets, no single-file base64 game, manifest sanity.
import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
let fail = 0;
const check = (ok, label) => { console.log(`${ok ? "PASS" : "FAIL"} ${label}`); if (!ok) fail++; };
for (const app of ["dreamworld", "dream-engine"]) {
  const dist = join("apps", app, "dist");
  if (!existsSync(dist)) { console.log(`SKIP ${app} dist (not built)`); continue; }
  const files = readdirSync(join(dist, "assets"));
  const js = files.filter(f => f.endsWith(".js"));
  const total = js.reduce((s, f) => s + statSync(join(dist, "assets", f)).size, 0);
  const biggest = Math.max(...js.map(f => statSync(join(dist, "assets", f)).size));
  check(total < 2_500_000, `${app} total JS ${(total/1e6).toFixed(2)}MB < 2.5MB`);
  check(biggest < 1_200_000, `${app} biggest chunk ${(biggest/1e6).toFixed(2)}MB < 1.2MB (code-split, not one HTML)`);
  const html = readFileSync(join(dist, "index.html"), "utf8");
  check(html.length < 100_000, `${app} index.html ${(html.length/1024).toFixed(1)}KB — no embedded base64 game`);
}
const schema = readFileSync("packages/game-schema/src/index.ts", "utf8");
check(schema.includes("playerBuildsKart: true"), "canon: player builds kart, xFactor rides");
check(!/GEMINI|openai|anthropic/i.test(schema), "no AI keys/features in schema");
const logic = readFileSync("packages/game-logic/src/index.ts", "utf8");
check(!/id: "[^"]*lantern/.test(logic), "0.12: no lantern upgrade/part in catalogs");
check(logic.includes("enemyCount: 42") && logic.includes("durationSec: 4"), "0.12 wave counts + exhaust 4s present");
// Wonderland model streaming gate (0.14): optimized GLBs, lazy-loaded by proximity.
{
  const dir = join("apps", "dreamworld", "public", "models", "wonderland");
  const need = ["card-knight-sentry","card-knight-spades","card-knight-hearts","phantom-trickster","x-shuriken-launcher","neon-royal-teapot","cheshire-hq","mad-hatter-brute","red-queen","alice-b","xfactor"];
  let total = 0;
  for (const n of need) {
    const f = join(dir, n + ".glb");
    const ok = existsSync(f); check(ok, `model ${n}.glb present`);
    if (ok) { const s = statSync(f).size; total += s; check(s < 3_500_000, `model ${n} ${(s/1e6).toFixed(2)}MB < 3.5MB`); }
  }
  check(total < 18_000_000, `wonderland models total ${(total/1e6).toFixed(1)}MB < 18MB streamed (not initial)`);
  const app = readFileSync(join("apps","dreamworld","src","App.tsx"), "utf8");
  for (const token of ["red-queen","alice-b","Caged_Idle","card-knight-spades","card-knight-hearts","phantom-trickster","mad-hatter-brute","cheshire-hq","neon-royal-teapot","x-shuriken-launcher","mapGamepad","Crooked Court","Weapon_Fire"])
    check(app.includes(token), `game wires ${token}`);
}

console.log(fail ? `AUDIT FAIL (${fail})` : "AUDIT PASS");
process.exit(fail ? 1 : 0);
