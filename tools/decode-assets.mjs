// Decode .gz.b64 assets (models/audio) — binary files cannot ride the
// GitHub snapshot push, so they ship encoded and decode at build time.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
for (const dir of ["apps/dreamworld/public/models/wonderland", "apps/dreamworld/public/audio"]) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter(x => x.endsWith(".gz.b64"))) {
    const dest = join(dir, f.slice(0, -7));
    const buf = gunzipSync(Buffer.from(readFileSync(join(dir, f), "utf8"), "base64"));
    if (!existsSync(dest) || statSync(dest).size !== buf.length) { writeFileSync(dest, buf); console.log("decoded", dest, buf.length); }
  }
}
