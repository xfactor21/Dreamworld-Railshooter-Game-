/**
 * GameProject manifest — single source of truth shared by game + Dream Engine.
 * 0.16.0: The Queen's Crooked Court (Night 1) encounters, streamed GLB asset
 * manifest entries, and validation gates for encounter ordering/scale/altitude.
 * Asset entries marked `placeholder: false` are manifest slots with realistic
 * streamed-byte estimates — they are NOT shipped models yet.
 */
export const SCHEMA_VERSION = 2;
export const BUILD_VERSION = "0.16.0";
export type Vec3 = [number, number, number];

export interface KartPart { id: string; slot: "tires"|"rims"|"underglow"|"headlight"|"spoiler"|"shield"|"turbo"|"exhaust"; name: string; stage: number; color: string; }
export interface WorldDef { id: string; name: string; palette: [string,string,string]; fogDensity: number; }

/** Featured set-piece encounters (distinct from the wave/spawn budget). */
export type EncounterKind =
  | "card-knight-sentry" | "card-knight-spades" | "card-knight-hearts" | "mad-teapot"
  | "cheshire" | "mad-hatter" | "phantom-trickster" | "red-queen" | "alice-caged";
export type EncounterRole = "enemy" | "mini-boss" | "boss" | "cameo";
export type Locomotion = "ground" | "air" | "air-ground";
export interface EncounterDef {
  id: string; kind: EncounterKind; name: string; role: EncounterRole;
  /** Cameos (Alice) must be false; every other featured encounter true. */
  hostile: boolean;
  /** Rail progress 0..1 where the encounter triggers. Array is sorted by this. */
  at: number;
  position: Vec3;
  /** Height above the track surface. Must be > 0 for air / air-ground. */
  altitude: number;
  /** Uniform model scale. Hostile encounters are large by design (see gates). */
  scale: number;
  /** 0 for non-hostile cameos. */
  hp: number;
  locomotion: Locomotion;
  patrolRadius: number;
  patrolPeriodSec: number;
  assetId: string;
  dialogueCue?: string;
}

export interface AssetManifestEntry {
  id: string; kind: "model"; path: string;
  /** Estimated/actual file size. Placeholder entries carry realistic estimates
   *  so streaming budgets can be planned before the GLB exists. */
  bytes: number;
  /** Streamed per-level after initial load (excluded from initial-load budget). */
  streamed: boolean;
  placeholder: boolean;
  levelId?: string;
}

export interface LevelDef {
  id: string; name: string; worldId: string; mode: "rail"|"hub"|"boss";
  enemyBudget: number; durationSec: number; trackPoints: Vec3[];
  encounters: EncounterDef[];
}
export interface GameProject {
  schemaVersion: number; id: string; title: string; build: string;
  canon: { playerBuildsKart: boolean; rider: string; wakingWorldTie: string };
  worlds: WorldDef[]; levels: LevelDef[]; kartParts: KartPart[];
  assets: AssetManifestEntry[];
  budgets: { drawCalls: number; triangles: number; textureMB: number; initialLoadMB: number; targetFps: number };
}

/** Encounter gates: featured enemies read large on a phone screen. */
export const ENCOUNTER_GATES = {
  minHostileScale: 1.6, minBossScale: 3, maxScale: 8,
  queenMinAt: 0.85, minAssetBytes: 100_000, maxAssetBytes: 16_000_000,
} as const;

export function trackLength(points: Vec3[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    n += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  return n;
}
export function assetsForLevel(p: GameProject, levelId: string): AssetManifestEntry[] {
  return p.assets.filter(a => a.levelId === levelId);
}
export function streamedBytes(p: GameProject, levelId?: string): number {
  return p.assets.filter(a => a.streamed && (levelId === undefined || a.levelId === levelId))
    .reduce((s, a) => s + a.bytes, 0);
}
export function initialAssetBytes(p: GameProject): number {
  return p.assets.filter(a => !a.streamed).reduce((s, a) => s + a.bytes, 0);
}

const finite3 = (v: unknown): v is Vec3 =>
  Array.isArray(v) && v.length === 3 && v.every(x => typeof x === "number" && Number.isFinite(x));

export function validateProject(p: unknown): string[] {
  const e: string[] = []; const o = p as Partial<GameProject> | null;
  if (!o || typeof o !== "object") return ["project must be an object"];
  if (o.schemaVersion !== SCHEMA_VERSION) e.push(`schemaVersion must be ${SCHEMA_VERSION} (run migrateProject for older saves)`);
  if (!o.id) e.push("id required"); if (!o.title) e.push("title required");
  if (!o.canon?.playerBuildsKart) e.push("canon: player must build the kart");
  if (!o.worlds?.length) e.push("at least one world required");
  const wids = new Set((o.worlds ?? []).map(w => w.id));
  const assets = o.assets ?? [];
  const assetIds = new Set<string>();
  for (const a of assets) {
    if (assetIds.has(a.id)) e.push(`duplicate asset id ${a.id}`); assetIds.add(a.id);
    if (!/^models\/[a-z0-9/_-]+\.glb$/.test(a.path ?? "")) e.push(`asset ${a.id} path must be models/**/*.glb`);
    if (!Number.isFinite(a.bytes) || a.bytes < ENCOUNTER_GATES.minAssetBytes || a.bytes > ENCOUNTER_GATES.maxAssetBytes)
      e.push(`asset ${a.id} bytes ${a.bytes} unrealistic (want ${ENCOUNTER_GATES.minAssetBytes}..${ENCOUNTER_GATES.maxAssetBytes})`);
    if (a.path?.startsWith("models/wonderland/") && !a.streamed)
      e.push(`asset ${a.id} is a Wonderland model and must be streamed, not in initial load`);
  }
  const levelIds = new Set<string>();
  for (const l of o.levels ?? []) {
    if (levelIds.has(l.id)) e.push(`duplicate level id ${l.id}`); levelIds.add(l.id);
    if (!wids.has(l.worldId)) e.push(`level ${l.id} references unknown world ${l.worldId}`);
    if (!Array.isArray(l.trackPoints) || l.trackPoints.length < 2 || !l.trackPoints.every(finite3))
      e.push(`level ${l.id} needs >=2 finite track points`);
    if (l.enemyBudget < 0 || l.enemyBudget > 64) e.push(`level ${l.id} enemyBudget out of range`);
    if (l.mode === "rail" && !(l.durationSec > 0)) e.push(`level ${l.id} rail durationSec must be > 0`);
    const enc = l.encounters ?? [];
    const encIds = new Set<string>();
    enc.forEach((x, i) => {
      if (encIds.has(x.id)) e.push(`level ${l.id} duplicate encounter id ${x.id}`); encIds.add(x.id);
      if (!(x.at >= 0 && x.at <= 1)) e.push(`encounter ${x.id} at must be 0..1`);
      if (i > 0 && x.at < enc[i - 1]!.at) e.push(`level ${l.id} encounters must be sorted by at (${x.id} out of order)`);
      if (!finite3(x.position)) e.push(`encounter ${x.id} position must be finite [x,y,z]`);
      if (!assetIds.has(x.assetId)) e.push(`encounter ${x.id} references unknown asset ${x.assetId}`);
      if (!(x.scale > 0) || x.scale > ENCOUNTER_GATES.maxScale) e.push(`encounter ${x.id} scale out of range`);
      if (x.hostile && x.scale < ENCOUNTER_GATES.minHostileScale)
        e.push(`encounter ${x.id} scale ${x.scale} too small — hostile encounters must be >= ${ENCOUNTER_GATES.minHostileScale} (large)`);
      if (x.role === "boss" && x.scale < ENCOUNTER_GATES.minBossScale)
        e.push(`boss ${x.id} scale ${x.scale} must be >= ${ENCOUNTER_GATES.minBossScale}`);
      if (x.hostile && !(x.hp > 0)) e.push(`hostile encounter ${x.id} needs hp > 0`);
      if (!x.hostile && x.hp !== 0) e.push(`non-hostile encounter ${x.id} must have hp 0`);
      if (x.locomotion !== "ground" && !(x.altitude > 0))
        e.push(`encounter ${x.id} is ${x.locomotion} so altitude must be > 0`);
      if (x.locomotion === "ground" && x.altitude !== 0)
        e.push(`encounter ${x.id} is ground locomotion so altitude must be 0`);
      if (x.patrolRadius < 0 || !(x.patrolPeriodSec > 0)) e.push(`encounter ${x.id} patrol radius/period invalid`);
      if (x.kind === "alice-caged" && (x.hostile || x.role !== "cameo"))
        e.push("Alice is a caged background cameo: hostile must be false and role cameo");
    });
    const queens = enc.filter(x => x.kind === "red-queen");
    if (queens.length > 1) e.push(`level ${l.id} has more than one Red Queen`);
    if (queens.length === 1) {
      const q = queens[0]!;
      if (enc[enc.length - 1] !== q) e.push(`level ${l.id}: Red Queen must be the last encounter`);
      if (q.role !== "boss" || !q.hostile) e.push("Red Queen must be the hostile end boss");
      if (q.at < ENCOUNTER_GATES.queenMinAt) e.push(`Red Queen at ${q.at} too early — end boss must be >= ${ENCOUNTER_GATES.queenMinAt}`);
    }
    const hostile = enc.filter(x => x.hostile).length;
    if (hostile > l.enemyBudget) e.push(`level ${l.id} has ${hostile} hostile encounters over enemyBudget ${l.enemyBudget}`);
  }
  if ((o.budgets?.drawCalls ?? 9999) > 250) e.push("drawCall budget exceeds 250 (mobile AAA gate)");
  if ((o.budgets?.initialLoadMB ?? 999) > 25) e.push("initial load budget exceeds 25MB (stream the rest)");
  if (o.budgets && initialAssetBytes(o as GameProject) > o.budgets.initialLoadMB * 1_000_000)
    e.push("non-streamed assets exceed initialLoadMB budget");
  return e;
}

/** Upgrade a schema v1 project (no encounters/assets) to v2 in place-safe clone.
 *  Unknown/newer schemas are returned untouched so validation can reject them. */
export function migrateProject(raw: unknown): GameProject {
  const o = structuredClone(raw) as Partial<GameProject> & Record<string, unknown>;
  if (o && typeof o === "object" && (o.schemaVersion === 1 || o.schemaVersion === undefined)) {
    o.schemaVersion = SCHEMA_VERSION;
    o.assets = Array.isArray(o.assets) ? o.assets : [];
    for (const l of o.levels ?? []) if (!Array.isArray(l.encounters)) l.encounters = [];
    // A migrated Dreamworld save picks up the current Crooked Court data.
    if (o.id === "dreamworld") {
      const fresh = structuredClone(DREAMWORLD_PROJECT);
      o.build = BUILD_VERSION; o.assets = fresh.assets;
      const n1 = (o.levels ?? []).find(l => l.id === "night-1");
      const freshN1 = fresh.levels.find(l => l.id === "night-1")!;
      if (n1 && trackLength(n1.trackPoints) < 500) Object.assign(n1, freshN1);
    }
  }
  return o as GameProject;
}

const wonderlandAsset = (id: string, file: string, bytes: number): AssetManifestEntry =>
  ({ id, kind: "model", path: `models/wonderland/${file}.glb`, bytes, streamed: true, placeholder: false, levelId: "night-1" });

export const WONDERLAND_ENCOUNTERS: EncounterDef[] = [
  { id:"card-knight-sentry", kind:"card-knight-sentry", name:"Card Knight — Sentry", role:"enemy", hostile:true,
    at:0.06, position:[-9,3,-58], altitude:3, scale:2.2, hp:90, locomotion:"air-ground",
    patrolRadius:4, patrolPeriodSec:6, assetId:"wonderland-card-knight-sentry", dialogueCue:"sentry-challenge" },
  { id:"card-knight-spades", kind:"card-knight-spades", name:"Card Knight — Spades", role:"enemy", hostile:true,
    at:0.15, position:[9,5,-145], altitude:5, scale:2.4, hp:120, locomotion:"air-ground",
    patrolRadius:6, patrolPeriodSec:5, assetId:"wonderland-card-knight-spades", dialogueCue:"spades-ambush" },
  { id:"card-knight-hearts", kind:"card-knight-hearts", name:"Card Knight — Hearts", role:"enemy", hostile:true,
    at:0.20, position:[-10,6,-192], altitude:6, scale:2.5, hp:150, locomotion:"air-ground",
    patrolRadius:6, patrolPeriodSec:5, assetId:"wonderland-card-knight-hearts", dialogueCue:"hearts-guard" },
  { id:"mad-teapot", kind:"mad-teapot", name:"Mad Teapot", role:"mini-boss", hostile:true,
    at:0.25, position:[-11,6,-240], altitude:6, scale:3.2, hp:260, locomotion:"air-ground",
    patrolRadius:8, patrolPeriodSec:7, assetId:"wonderland-mad-teapot", dialogueCue:"teapot-party" },
  { id:"cheshire", kind:"cheshire", name:"Cheshire Cat", role:"enemy", hostile:true,
    at:0.35, position:[11,8,-336], altitude:8, scale:2.6, hp:180, locomotion:"air-ground",
    patrolRadius:10, patrolPeriodSec:8, assetId:"wonderland-cheshire", dialogueCue:"cheshire-grin" },
  { id:"card-knight-sentry-2", kind:"card-knight-sentry", name:"Card Knight — Sentry", role:"enemy", hostile:true,
    at:0.45, position:[-8,4,-432], altitude:4, scale:2.4, hp:120, locomotion:"air-ground",
    patrolRadius:5, patrolPeriodSec:6, assetId:"wonderland-card-knight-sentry" },
  { id:"card-knight-spades-2", kind:"card-knight-spades", name:"Card Knight — Spades", role:"enemy", hostile:true,
    at:0.47, position:[8,7,-451], altitude:7, scale:2.4, hp:130, locomotion:"air-ground",
    patrolRadius:5, patrolPeriodSec:5, assetId:"wonderland-card-knight-spades" },
  { id:"mad-hatter", kind:"mad-hatter", name:"Mad Hatter", role:"mini-boss", hostile:true,
    at:0.57, position:[-10,6,-548], altitude:6, scale:2.8, hp:320, locomotion:"air-ground",
    patrolRadius:7, patrolPeriodSec:6, assetId:"wonderland-mad-hatter", dialogueCue:"hatter-riddle" },
  { id:"mad-teapot-2", kind:"mad-teapot", name:"Mad Teapot", role:"mini-boss", hostile:true,
    at:0.67, position:[11,9,-643], altitude:9, scale:3.0, hp:300, locomotion:"air-ground",
    patrolRadius:8, patrolPeriodSec:7, assetId:"wonderland-mad-teapot" },
  { id:"cheshire-2", kind:"cheshire", name:"Cheshire Cat", role:"enemy", hostile:true,
    at:0.75, position:[-12,10,-720], altitude:10, scale:2.8, hp:220, locomotion:"air-ground",
    patrolRadius:10, patrolPeriodSec:8, assetId:"wonderland-cheshire" },
  { id:"phantom-trickster", kind:"phantom-trickster", name:"Phantom Trickster", role:"mini-boss", hostile:true,
    at:0.80, position:[0,11,-768], altitude:11, scale:2.2, hp:520, locomotion:"air-ground",
    patrolRadius:12, patrolPeriodSec:6, assetId:"wonderland-phantom-trickster", dialogueCue:"trickster-elite" },
  { id:"mad-hatter-2", kind:"mad-hatter", name:"Mad Hatter", role:"mini-boss", hostile:true,
    at:0.83, position:[10,7,-797], altitude:7, scale:3.0, hp:380, locomotion:"air-ground",
    patrolRadius:7, patrolPeriodSec:6, assetId:"wonderland-mad-hatter" },
  // Background cameo only: caged, off the rail, never hostile, never a target.
  { id:"alice-caged", kind:"alice-caged", name:"Alice (caged, background)", role:"cameo", hostile:false,
    at:0.86, position:[-28,12,-826], altitude:0, scale:1.4, hp:0, locomotion:"ground",
    patrolRadius:0, patrolPeriodSec:12, assetId:"wonderland-alice-caged", dialogueCue:"alice-cage" },
  { id:"red-queen", kind:"red-queen", name:"Red Queen", role:"boss", hostile:true,
    at:0.93, position:[0,5,-893], altitude:5, scale:7, hp:1500, locomotion:"air-ground",
    patrolRadius:9, patrolPeriodSec:9, assetId:"wonderland-red-queen", dialogueCue:"queen-finale" },
];

export const DREAMWORLD_PROJECT: GameProject = {
  schemaVersion: SCHEMA_VERSION, id: "dreamworld", title: "xFactor in Dreamworld", build: BUILD_VERSION,
  canon: { playerBuildsKart: true, rider: "xFactor", wakingWorldTie: "Hint only: the kart you build in the dream is waiting in Chris's waking world. No spoilers." },
  worlds: [
    { id:"burrow", name:"Burrow Floor", palette:["#ff007f","#7c3aed","#00f3ff"], fogDensity:0.012 },
    { id:"neon-void", name:"Neon Void", palette:["#00f3ff","#ff007f","#111827"], fogDensity:0.008 },
    { id:"clockwork", name:"Clockwork Tower", palette:["#f59e0b","#7c3aed","#00f3ff"], fogDensity:0.010 },
    { id:"monolith", name:"Monolith", palette:["#e5e7eb","#ff007f","#030712"], fogDensity:0.014 },
  ],
  levels: [
    { id:"hub", name:"Dream Central Tavern", worldId:"burrow", mode:"hub", enemyBudget:0, durationSec:0, trackPoints:[[0,0,0],[0,0,-40]], encounters:[] },
    // Night 1 The Queen's Crooked Court (Dreamworld's Wonderland): ~960u+ rail (4x+ the old ~222u), 480s ride.
    { id:"night-1", name:"Night 1 — The Queen's Crooked Court", worldId:"burrow", mode:"rail", enemyBudget:36, durationSec:480,
      trackPoints:[
        [0,0,0],[10,1,-60],[-6,2,-120],[-16,3,-180],[-4,5,-240],[14,7,-300],[20,9,-360],[6,8,-420],
        [-12,10,-480],[-22,12,-540],[-8,11,-600],[12,13,-660],[18,15,-720],[4,14,-780],[-10,12,-840],[-4,10,-900],[0,8,-960],
      ],
      encounters: structuredClone(WONDERLAND_ENCOUNTERS) },
    { id:"night-2", name:"Night 2 — Neon Void", worldId:"neon-void", mode:"rail", enemyBudget:36, durationSec:210, trackPoints:[[0,0,0],[-10,3,-70],[10,6,-150],[0,8,-240]], encounters:[] },
    { id:"night-3", name:"Night 3 — Clockwork Tower", worldId:"clockwork", mode:"rail", enemyBudget:38, durationSec:240, trackPoints:[[0,0,0],[8,10,-60],[-8,22,-130],[0,36,-210]], encounters:[] },
    { id:"night-4", name:"Night 4 — Monolith", worldId:"monolith", mode:"boss", enemyBudget:42, durationSec:240, trackPoints:[[0,0,0],[0,2,-80],[0,6,-170],[0,10,-260]], encounters:[] },
  ],
  kartParts: [
    {id:"tires-stock",slot:"tires",name:"Dream Tires",stage:1,color:"#111827"},
    {id:"underglow-pink",slot:"underglow",name:"Hot Pink Underglow",stage:1,color:"#ff007f"},
    {id:"headlight-x",slot:"headlight",name:"X Headlight",stage:1,color:"#00f3ff"},
    {id:"spoiler-wing",slot:"spoiler",name:"Void Wing",stage:2,color:"#7c3aed"},
    {id:"shield-dream",slot:"shield",name:"Dream Shield",stage:3,color:"#00f3ff"},
    {id:"turbo-chaos",slot:"turbo",name:"Chaos Turbo",stage:4,color:"#f59e0b"},
  ],
  assets: [
    wonderlandAsset("wonderland-card-knight-sentry", "card-knight-sentry", 297924),
    wonderlandAsset("wonderland-card-knight-spades", "card-knight-spades", 311972),
    wonderlandAsset("wonderland-mad-teapot", "neon-royal-teapot", 447224),
    wonderlandAsset("wonderland-cheshire", "cheshire-hq", 344824),
    wonderlandAsset("wonderland-mad-hatter", "mad-hatter-brute", 437140),
    wonderlandAsset("wonderland-alice-caged", "alice-b", 1033432),
    wonderlandAsset("wonderland-red-queen", "red-queen", 1181392),
    wonderlandAsset("wonderland-card-knight-hearts", "card-knight-hearts", 310980),
    wonderlandAsset("wonderland-phantom-trickster", "phantom-trickster", 524832),
    wonderlandAsset("wonderland-xfactor", "xfactor", 1292080),
    wonderlandAsset("wonderland-x-shuriken-launcher", "x-shuriken-launcher", 107384),
  ],
  budgets: { drawCalls: 220, triangles: 900000, textureMB: 128, initialLoadMB: 20, targetFps: 60 },
};
export function createTemplateProject(title: string): GameProject {
  const p = structuredClone(DREAMWORLD_PROJECT);
  p.id = title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "my-rail-shooter";
  p.title = title; p.build = "0.01.0"; return p;
}
