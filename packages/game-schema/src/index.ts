
export const SCHEMA_VERSION = 1;
export type Vec3 = [number, number, number];
export interface KartPart { id: string; slot: "tires"|"rims"|"underglow"|"headlight"|"spoiler"|"shield"|"turbo"|"exhaust"; name: string; stage: number; color: string; }
export interface LevelDef { id: string; name: string; worldId: string; mode: "rail"|"hub"|"boss"; enemyBudget: number; durationSec: number; trackPoints: Vec3[]; }
export interface WorldDef { id: string; name: string; palette: [string,string,string]; fogDensity: number; }
export interface GameProject {
  schemaVersion: number; id: string; title: string; build: string;
  canon: { playerBuildsKart: boolean; rider: string; wakingWorldTie: string };
  worlds: WorldDef[]; levels: LevelDef[]; kartParts: KartPart[];
  budgets: { drawCalls: number; triangles: number; textureMB: number; initialLoadMB: number; targetFps: number };
}
export function validateProject(p: unknown): string[] {
  const e: string[] = []; const o = p as Partial<GameProject> | null;
  if (!o || typeof o !== "object") return ["project must be an object"];
  if (o.schemaVersion !== SCHEMA_VERSION) e.push(`schemaVersion must be ${SCHEMA_VERSION}`);
  if (!o.id) e.push("id required"); if (!o.title) e.push("title required");
  if (!o.canon?.playerBuildsKart) e.push("canon: player must build the kart");
  if (!o.worlds?.length) e.push("at least one world required");
  const wids = new Set((o.worlds ?? []).map(w => w.id));
  for (const l of o.levels ?? []) {
    if (!wids.has(l.worldId)) e.push(`level ${l.id} references unknown world ${l.worldId}`);
    if (l.trackPoints.length < 2) e.push(`level ${l.id} needs >=2 track points`);
    if (l.enemyBudget < 0 || l.enemyBudget > 64) e.push(`level ${l.id} enemyBudget out of range`);
  }
  if ((o.budgets?.drawCalls ?? 9999) > 250) e.push("drawCall budget exceeds 250 (mobile AAA gate)");
  if ((o.budgets?.initialLoadMB ?? 999) > 25) e.push("initial load budget exceeds 25MB (stream the rest)");
  return e;
}
export const DREAMWORLD_PROJECT: GameProject = {
  schemaVersion: SCHEMA_VERSION, id: "dreamworld", title: "xFactor in Dreamworld", build: "0.13.0",
  canon: { playerBuildsKart: true, rider: "xFactor", wakingWorldTie: "Hint only: the kart you build in the dream is waiting in Chris's waking world. No spoilers." },
  worlds: [
    { id:"burrow", name:"Burrow Floor", palette:["#ff007f","#7c3aed","#00f3ff"], fogDensity:0.012 },
    { id:"neon-void", name:"Neon Void", palette:["#00f3ff","#ff007f","#111827"], fogDensity:0.008 },
    { id:"clockwork", name:"Clockwork Tower", palette:["#f59e0b","#7c3aed","#00f3ff"], fogDensity:0.010 },
    { id:"monolith", name:"Monolith", palette:["#e5e7eb","#ff007f","#030712"], fogDensity:0.014 },
  ],
  levels: [
    { id:"hub", name:"Dream Central Tavern", worldId:"burrow", mode:"hub", enemyBudget:0, durationSec:0, trackPoints:[[0,0,0],[0,0,-40]] },
    { id:"night-1", name:"Night 1 — Burrow Floor", worldId:"burrow", mode:"rail", enemyBudget:18, durationSec:180, trackPoints:[[0,0,0],[6,1,-60],[-8,2,-130],[0,4,-220]] },
    { id:"night-2", name:"Night 2 — Neon Void", worldId:"neon-void", mode:"rail", enemyBudget:24, durationSec:210, trackPoints:[[0,0,0],[-10,3,-70],[10,6,-150],[0,8,-240]] },
    { id:"night-3", name:"Night 3 — Clockwork Tower", worldId:"clockwork", mode:"rail", enemyBudget:28, durationSec:240, trackPoints:[[0,0,0],[8,10,-60],[-8,22,-130],[0,36,-210]] },
    { id:"night-4", name:"Night 4 — Monolith", worldId:"monolith", mode:"boss", enemyBudget:16, durationSec:240, trackPoints:[[0,0,0],[0,2,-80],[0,6,-170],[0,10,-260]] },
  ],
  kartParts: [
    {id:"tires-stock",slot:"tires",name:"Dream Tires",stage:1,color:"#111827"},
    {id:"underglow-pink",slot:"underglow",name:"Hot Pink Underglow",stage:1,color:"#ff007f"},
    {id:"headlight-x",slot:"headlight",name:"X Headlight",stage:1,color:"#00f3ff"},
    {id:"spoiler-wing",slot:"spoiler",name:"Void Wing",stage:2,color:"#7c3aed"},
    {id:"shield-dream",slot:"shield",name:"Dream Shield",stage:3,color:"#00f3ff"},
    {id:"turbo-chaos",slot:"turbo",name:"Chaos Turbo",stage:4,color:"#f59e0b"},
  ],
  budgets: { drawCalls: 220, triangles: 900000, textureMB: 128, initialLoadMB: 20, targetFps: 60 },
};
export function createTemplateProject(title: string): GameProject {
  const p = structuredClone(DREAMWORLD_PROJECT);
  p.id = title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "my-rail-shooter";
  p.title = title; p.build = "0.01.0"; return p;
}
