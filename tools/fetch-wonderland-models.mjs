// Build-time model fetch: GLBs are too large for snapshot pushes, so Vercel
// downloads the same Wonderland models from the live DREAMFALL deployment
// (server-side, no CORS) into public/models/wonderland before vite build.
// Local optimized copies (tools/optimize-wonderland-models.py) are kept.
import { mkdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const SRC = "https://dreamfall.planet-x.co/models";
const MAP = {
  "card-knight-sentry.glb": "enemies/card-knight-sentry.glb",
  "card-knight-spades.glb": "operators/card-knight-spades.glb",
  "neon-royal-teapot.glb": "enemies/neon-royal-teapot.glb",
  "cheshire-hq.glb": "enemies/cheshire-hq.glb",
  "mad-hatter-brute.glb": "enemies/mad-hatter-brute.glb",
  "red-queen.glb": "enemies/red-queen.glb",
  "alice-b.glb": "operators/alice-b.glb",
  "xfactor.glb": "operators/xfactor-stock.glb",
};
const out = join("apps", "dreamworld", "public", "models", "wonderland");
mkdirSync(out, { recursive: true });
for (const [file, src] of Object.entries(MAP)) {
  const dest = join(out, file);
  if (existsSync(dest) && statSync(dest).size > 100_000) { console.log("keep", file); continue; }
  const res = await fetch(`${SRC}/${src}`);
  if (!res.ok) throw new Error(`fetch ${src} -> ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100_000 || buf.toString("ascii", 0, 4) !== "glTF") throw new Error(`bad GLB ${src}`);
  writeFileSync(dest, buf); console.log("fetched", file, buf.length);
}
