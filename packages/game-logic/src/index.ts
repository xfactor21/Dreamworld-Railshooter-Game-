/**
 * Phase 2 pure-logic port: Omni3D v2.6.0 modules (levels/track/upgrades/
 * campaign/cart concepts) reconciled against live BUILD 0.12 notes.
 * No DOM, no Three.js — deterministic and unit-testable. Rendering/hub/coop
 * remain Phase 3-5 (docs/MIGRATION.md); nothing here claims they are ported.
 */

// ---------- Deterministic RNG (seeded spawns, reproducible playtests) ----------
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Campaign / rosters (0.12 wave progression) ----------
export type EnemyKind = "shooter" | "diver" | "sniper" | "tank" | "boss";
export interface EnemyArchetype { id: string; name: string; kind: EnemyKind; health: number; damage: number; fireCooldownSec: number; coins: number; }
export interface NightDef { night: number; worldId: string; worldName: string; enemyCount: number;
  roster: [EnemyArchetype, EnemyArchetype, EnemyArchetype]; rare: string[]; bossName: string;
  enemyFireScale: number; engageRange: number; unlock: [number, number, number, number]; }
const arch = (id: string, name: string, kind: EnemyKind, health: number, damage: number, cd: number): EnemyArchetype =>
  ({ id, name, kind, health, damage, fireCooldownSec: cd, coins: kind === "tank" ? 3 : kind === "sniper" ? 2 : 1 });
export const NIGHTS: NightDef[] = [
  { night: 1, worldId: "burrow", worldName: "Burrow Floor", enemyCount: 36, bossName: "Burrow Boss",
    roster: [arch("card-knight", "NEON ROYAL CARD", "shooter", 30, 6, 3), arch("cheshire", "CHESHIRE CAT", "sniper", 36, 9, 6), arch("mad-teapot", "MAD TEAPOT", "tank", 70, 12, 4)],
    rare: ["Golden Cheshire", "Rook Guard"], enemyFireScale: 0.4, engageRange: 40, unlock: [0, 0.3, 0.55, 0.72] },
  { night: 2, worldId: "neon-void", worldName: "Neon Void", enemyCount: 36, bossName: "Void Boss",
    roster: [arch("scout-drone", "SCOUT DRONE", "diver", 26, 6, 3), arch("void-dart", "VOID DART", "diver", 34, 8, 2.6), arch("sentinel", "SENTINEL", "sniper", 48, 11, 6)],
    rare: ["Hive Mother"], enemyFireScale: 0.6, engageRange: 40, unlock: [0, 0.3, 0.55, 0.72] },
  { night: 3, worldId: "clockwork", worldName: "Clockwork Tower", enemyCount: 38, bossName: "Clockwork Boss",
    roster: [arch("cog-sprite", "COG SPRITE", "shooter", 30, 7, 3), arch("tick-bomb", "TICK BOMB", "diver", 32, 10, 2.8), arch("minute-hand", "MINUTE HAND", "sniper", 54, 12, 6)],
    rare: ["Brass Golem"], enemyFireScale: 0.6, engageRange: 40, unlock: [0, 0.3, 0.55, 0.72] },
  { night: 4, worldId: "monolith", worldName: "Monolith", enemyCount: 42, bossName: "Monolith",
    roster: [arch("shard", "SHARD", "shooter", 34, 8, 2.8), arch("wraith", "WRAITH", "diver", 42, 10, 2.5), arch("void-watcher", "VOID WATCHER", "tank", 80, 14, 4)],
    rare: ["Monolith"], enemyFireScale: 0.6, engageRange: 40, unlock: [0, 0.3, 0.55, 0.72] },
];
export interface Spawn { archetypeId: string; name: string; phase: 1 | 2 | 3; wave: number; side: -1 | 1;
  progress: number; lateral: number; forward: number; height: number; wakeLead: number;
  health: number; damage: number; fireCooldownSec: number; rare?: string; }
export const PHASE_POWER = [1, 1.15, 1.3] as const;
/** 0.12 fixed composition: P1 base only (3/wave), P2 3 second+1 base (4),
 *  P3 3 third+1 second+1 base (5); one side per wave, alternating. */
export function planWaves(night: NightDef, seed = 12): Spawn[] {
  const rng = mulberry32(seed * 1000 + night.night);
  const counts: [number, number, number] = night.enemyCount === 38 ? [9, 12, 17]
    : night.enemyCount === 42 ? [9, 12, 21] : [9, 12, 15];
  const waveSizes = [3, 4, 5] as const;
  const out: Spawn[] = []; let wave = 0;
  counts.forEach((count, pi) => {
    const phase = (pi + 1) as 1 | 2 | 3; const power = PHASE_POWER[pi]!;
    for (let start = 0; start < count; start += waveSizes[pi]!) {
      const side = (wave % 2 === 0 ? -1 : 1) as -1 | 1;
      const size = Math.min(waveSizes[pi]!, count - start);
      for (let i = 0; i < size; i++) {
        const slot = phase === 1 ? 0 : phase === 2 ? (i < 3 ? 1 : 0) : (i < 3 ? 2 : i === 3 ? 1 : 0);
        const a = night.roster[slot]!;
        const progress = night.unlock[pi]! + (start + i) / Math.max(1, count) * 0.2;
        const rare = phase === 3 && i === 3 && progress >= night.unlock[3] && rng() < 0.03
          ? night.rare[Math.floor(rng() * night.rare.length)] : undefined;
        out.push({ archetypeId: a.id, name: rare ?? a.name, phase, wave, side, progress,
          lateral: side * (6 + rng() * 12), forward: 5 + rng() * 17, height: 2 + rng() * 6,
          wakeLead: 0.1 * (0.6 + rng() * 0.9), health: a.health * power, damage: a.damage * power,
          fireCooldownSec: a.fireCooldownSec / power, ...(rare ? { rare } : {}) });
      }
      wave++;
    }
  });
  return out;
}

// ---------- Darkness / firing (0.12: no autofire, tap only) ----------
export const BASE_SEE_RANGE = 30;
export function seeRange(underglowOwned: boolean, underglowOn: boolean): number {
  return BASE_SEE_RANGE + (underglowOwned && underglowOn ? 15 : 0);
}
export function canHit(distance: number, range: number): boolean { return distance <= range; }
export function projectileTtl(distance: number, speed: number): number {
  return Math.min(1.4, (distance + 12) / Math.max(1, speed));
}
export const HUD_HINT = "Drag to aim & peek • tap to shoot";

// ---------- Chaos Coins (0.12 replaces score) ----------
export const BOSS_COINS = 20;
export function coinPayout(baseCoins: number, combo: number): number {
  return baseCoins * Math.min(4, Math.max(1, combo));
}
export class CoinBank {
  runCoins = 0; combo = 0; private banked = false;
  kill(baseCoins: number): number { this.combo++; const pay = coinPayout(baseCoins, this.combo); this.runCoins += pay; return pay; }
  bossKill(): number { this.combo++; const pay = coinPayout(BOSS_COINS, this.combo); this.runCoins += pay; return pay; }
  /** Bank exactly once per ride, win or lose; re-save never double-counts. */
  bankInto(balance: number): number { if (this.banked) return balance; this.banked = true; return balance + this.runCoins; }
}

// ---------- Upgrades (0.12 catalog; lantern deliberately absent) ----------
export interface UpgradeDef { id: string; name: string; cost: number; stage: number;
  kind: "buyable" | "quest" | "design" | "sandbox" | "legacy"; desc: string; ability?: string; }
export const UPGRADES: UpgradeDef[] = [
  { id: "neon-underglow", name: "Neon Underglow", cost: 100, stage: 1, kind: "buyable", desc: "+8% rail top speed, +15u see/shoot range while ON. Purchased, toggleable, defaults OFF." },
  { id: "exhaust-boost", name: "Exhaust Boost", cost: 90, stage: 2, kind: "buyable", ability: "exhaust", desc: "BOOST: ×1.8 rail speed for 4 seconds, 20s cooldown." },
  { id: "x-emp", name: "X-EMP", cost: 0, stage: 1, kind: "quest", ability: "emp", desc: "Quest grant." },
  { id: "mirror-shield", name: "Mirror Shield", cost: 0, stage: 2, kind: "quest", ability: "shield", desc: "Quest grant; absorbs hits (keeper decision still open)." },
  { id: "overdrive", name: "Overdrive Coil", cost: 0, stage: 3, kind: "quest", ability: "overdrive", desc: "Quest grant." },
  { id: "brake-kit", name: "Brake Kit", cost: 0, stage: 1, kind: "quest", ability: "brake", desc: "Quest grant." },
  { id: "neon-floodlight", name: "Neon Floodlight", cost: 80, stage: 2, kind: "design", desc: "Design only — not buyable." },
  { id: "turbo-engine", name: "Turbo Engine", cost: 150, stage: 4, kind: "sandbox", desc: "Nightmare Town part." },
  { id: "plated-frame", name: "Plated Frame", cost: 90, stage: 2, kind: "legacy", desc: "+25 max health (old offer)." },
  { id: "self-repair", name: "Self-Repair", cost: 90, stage: 3, kind: "legacy", desc: "Regen while riding (old offer)." },
];
export const FULL_CATALOG_COINS = 1010;
export interface ShopState { coins: number; owned: string[]; underglowOn: boolean; night: number; }
export function buyUpgrade(s: ShopState, id: string): { ok: boolean; reason?: string; state: ShopState } {
  const u = UPGRADES.find(x => x.id === id);
  if (!u) return { ok: false, reason: `Unknown upgrade ${id}`, state: s };
  if (u.kind !== "buyable") return { ok: false, reason: `${u.name} is not buyable (${u.kind})`, state: s };
  if (s.owned.includes(id)) return { ok: false, reason: "Already owned", state: s };
  if (s.night < u.stage) return { ok: false, reason: `Needs Night ${u.stage}+`, state: s };
  if (s.coins < u.cost) return { ok: false, reason: `Needs ${u.cost} Chaos Coins`, state: s };
  // Underglow defaults OFF on purchase (0.12).
  return { ok: true, state: { ...s, coins: s.coins - u.cost, owned: [...s.owned, id] } };
}
export function railSpeedMultiplier(s: Pick<ShopState, "owned" | "underglowOn">, boosting: boolean): number {
  return (s.owned.includes("neon-underglow") && s.underglowOn ? 1.08 : 1) * (boosting ? 1.8 : 1);
}

// ---------- Abilities ----------
export const ABILITIES = {
  exhaust: { label: "BOOST", durationSec: 4, cooldownSec: 20 },
  brake: { label: "BRAKE", durationSec: 3, cooldownSec: 12 },
  shield: { label: "SHIELD", durationSec: 0, cooldownSec: 18 },
  overdrive: { label: "OVERDRIVE", durationSec: 5, cooldownSec: 25 },
  emp: { label: "X-EMP", durationSec: 0, cooldownSec: 15 },
} as const;
export type AbilityId = keyof typeof ABILITIES;
export class AbilityState {
  private readyAt = new Map<AbilityId, number>(); private activeUntil = new Map<AbilityId, number>();
  use(id: AbilityId, nowSec: number): boolean {
    if (nowSec < (this.readyAt.get(id) ?? 0)) return false;
    const a = ABILITIES[id];
    this.activeUntil.set(id, nowSec + a.durationSec);
    this.readyAt.set(id, nowSec + a.cooldownSec);
    return true;
  }
  active(id: AbilityId, nowSec: number): boolean { return nowSec < (this.activeUntil.get(id) ?? 0); }
  cooldownLeft(id: AbilityId, nowSec: number): number { return Math.max(0, (this.readyAt.get(id) ?? 0) - nowSec); }
}

// ---------- Kart Works / Nightmare Town parts (7 after lantern removal) ----------
export interface KartPartDef { id: string; slot: string; name: string; stage: number; }
export const CUSTOM_PARTS: KartPartDef[] = [
  { id: "tires", slot: "tires", name: "Dream Tires", stage: 1 },
  { id: "rims", slot: "rims", name: "Neon Rims", stage: 1 },
  { id: "glow", slot: "underglow", name: "Glow Kit", stage: 1 },
  { id: "spoiler", slot: "spoiler", name: "Void Wing", stage: 2 },
  { id: "shield", slot: "shield", name: "Dream Shield", stage: 3 },
  { id: "turbo", slot: "turbo", name: "Turbo Engine", stage: 4 },
  { id: "exhaust", slot: "exhaust", name: "Twin Exhaust", stage: 4 },
];
export type PartState = "equipped" | "equip" | "needs-stage" | "not-found";
export function partState(part: KartPartDef, found: string[], equipped: string[], cartStage: number): PartState {
  if (equipped.includes(part.id)) return "equipped";
  if (!found.includes(part.id)) return "not-found"; // hiding spots never named
  return cartStage >= part.stage ? "equip" : "needs-stage";
}
export const WHEELS_FOR_KART = 4; // Night 1 tavern quest (0.06)

// ---------- Tavern doors + kart guide (0.12) ----------
export const TAVERN_DOORS = [
  { id: "nightmare-town", sign: "NIGHTMARE TOWN", subtitle: "cart-parts hunt", dest: "sandbox", color: "#ff007f", x: -7, z: -22, open: true },
  { id: "hall-of-mirrors", sign: "HALL OF MIRRORS", subtitle: "replay beaten nights", dest: "hallway", color: "#00f3ff", x: 7, z: -22, open: true },
] as const;
export const KART_GUIDE_KEY = "dreamworld-kart-guide-v1";
export function shouldShowKartGuide(nightsBeaten: number, seen: boolean): boolean {
  return nightsBeaten >= 1 && !seen;
}
export const SPLASH = { totalSec: 17, byline: "by Planet X", bylineFadeIn: [12.7, 13.4] as const };
export function bylineOpacity(tSec: number): number {
  const [a, b] = SPLASH.bylineFadeIn;
  return tSec <= a ? 0 : tSec >= b ? 1 : (tSec - a) / (b - a);
}
/** Dev entry: 5 wordmark taps within 3s, then pink ✕ (0.12). */
export function devTapUnlock(tapTimesMs: number[]): boolean {
  const last = tapTimesMs.slice(-5);
  return last.length === 5 && last[4]! - last[0]! <= 3000;
}

// ---------- Track validation (Omni3D track.js, Three-free) ----------
export type Vec3 = [number, number, number];
export const TRACK_LIMITS = { minPoints: 8, minLength: 100, maxTurnDeg: 140, arenaMaxTurnDeg: 90, arenaWindow: 0.05 };
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export function segmentTurns(points: Vec3[], closed = false): { index: number; t: number; degrees: number }[] {
  const n = points.length; const segCount = closed ? n : n - 1; const segs: Vec3[] = [];
  for (let i = 0; i < segCount; i++) { const d = sub(points[(i + 1) % n]!, points[i]!); const l = len(d) || 1; segs.push([d[0] / l, d[1] / l, d[2] / l]); }
  const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
  const out = [];
  if (closed) for (let j = 0; j < n; j++) out.push({ index: j, t: j / n, degrees: angle(segs[(j - 1 + n) % n]!, segs[j]!) });
  else for (let j = 1; j < segCount; j++) out.push({ index: j, t: j / segCount, degrees: angle(segs[j - 1]!, segs[j]!) });
  return out;
}
export function validateTrack(points: Vec3[], opts: { closed?: boolean; strict?: boolean; bossAt?: number; stallAt?: number; finishAt?: number } = {}):
  { ok: boolean; reason?: string; length: number; maxTurnDeg: number } {
  const closed = !!opts.closed;
  if (!Array.isArray(points) || points.some(p => !Array.isArray(p) || p.length !== 3 || p.some(v => !Number.isFinite(v))))
    return { ok: false, reason: "Track points must be finite [x,y,z]", length: 0, maxTurnDeg: 0 };
  if (opts.strict && points.length < TRACK_LIMITS.minPoints)
    return { ok: false, reason: `Needs at least ${TRACK_LIMITS.minPoints} control points`, length: 0, maxTurnDeg: 0 };
  if (points.length < 2) return { ok: false, reason: "Needs at least 2 control points", length: 0, maxTurnDeg: 0 };
  let length = 0; const segCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < segCount; i++) { const d = len(sub(points[(i + 1) % points.length]!, points[i]!));
    if (d < 0.01) return { ok: false, reason: `Points ${i + 1} and ${((i + 1) % points.length) + 1} are on top of each other`, length, maxTurnDeg: 0 };
    length += d; }
  if (opts.strict && length < TRACK_LIMITS.minLength)
    return { ok: false, reason: `Ride is ${length.toFixed(1)} units, needs ${TRACK_LIMITS.minLength}`, length, maxTurnDeg: 0 };
  const turns = segmentTurns(points, closed);
  const maxTurnDeg = turns.length ? Math.max(...turns.map(t => t.degrees)) : 0;
  if (maxTurnDeg > TRACK_LIMITS.maxTurnDeg)
    return { ok: false, reason: `Turn ${maxTurnDeg.toFixed(1)}° exceeds ${TRACK_LIMITS.maxTurnDeg}°`, length, maxTurnDeg };
  const bossAt = opts.bossAt ?? 0.9, stallAt = opts.stallAt ?? 0.87, finishAt = opts.finishAt ?? 0.985;
  if (!(stallAt < finishAt) || !(bossAt < finishAt) || !(bossAt - 0.12 <= stallAt))
    return { ok: false, reason: "Boss-arena ordering broken (stall/finish/boss engage)", length, maxTurnDeg };
  const arena = turns.filter(t => Math.abs(t.t - bossAt) <= TRACK_LIMITS.arenaWindow);
  if (arena.some(t => t.degrees > TRACK_LIMITS.arenaMaxTurnDeg))
    return { ok: false, reason: `Boss arena turn exceeds ${TRACK_LIMITS.arenaMaxTurnDeg}°`, length, maxTurnDeg };
  return { ok: true, length, maxTurnDeg };
}
export function addTrackPoint(points: Vec3[], index: number, closed = false): Vec3[] {
  const pts = points.map(p => [...p] as Vec3); const n = pts.length; const i = ((index % n) + n) % n;
  if (closed || i < n - 1) { const a = pts[i]!, b = pts[(i + 1) % n]!;
    pts.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); }
  else { const a = pts[n - 2]!, b = pts[n - 1]!; pts.push([b[0] + b[0] - a[0], b[1] + b[1] - a[1], b[2] + b[2] - a[2]]); }
  return pts;
}

// ---------- Level overrides (Omni3D levels.js contract) ----------
export const OVERRIDE_KEYS = ["difficulty", "speed", "enemyCount", "waveSize", "track", "timeline", "bossRules", "music", "roster", "storyLines", "colours"] as const;
export type OverrideKey = typeof OVERRIDE_KEYS[number];
export function validateOverrides(o: Record<string, unknown>): string[] {
  const errs: string[] = [];
  for (const [k, v] of Object.entries(o)) {
    if (!(OVERRIDE_KEYS as readonly string[]).includes(k)) { errs.push(`unknown override "${k}"`); continue; }
    if (["difficulty", "speed", "enemyCount", "waveSize"].includes(k) && (typeof v !== "number" || !Number.isFinite(v))) errs.push(`override "${k}" must be a finite number`);
    if (k === "enemyCount" && typeof v === "number" && (!Number.isInteger(v) || v < 0)) errs.push("enemyCount must be an integer >= 0");
    if (k === "waveSize" && typeof v === "number" && (!Number.isInteger(v) || v < 1)) errs.push("waveSize must be an integer >= 1");
    if (k === "speed" && typeof v === "number" && v <= 0) errs.push("speed must be > 0");
  }
  return errs;
}
export function nextLevelName(existing: string[], highWater = 0): string {
  let highest = Math.max(existing.length, highWater);
  for (const name of existing) { const m = /^Level\s+(\d+)$/.exec(name.trim()); if (m) highest = Math.max(highest, Number(m[1])); }
  let n = highest + 1; while (existing.includes(`Level ${n}`)) n++;
  return `Level ${n}`;
}

// ---------- Save migration (0.12: coins + underglowOn) ----------
export interface DreamSave { version: 3; coins: number; owned: string[]; underglowOn: boolean;
  nightsBeaten: number; foundParts: string[]; equippedParts: string[]; cartStage: number; }
export function migrateDreamSave(raw: unknown): DreamSave {
  const o = (raw ?? {}) as Record<string, unknown>;
  const owned = Array.isArray(o.owned) ? o.owned.filter((x): x is string => typeof x === "string" && x !== "ability-lantern") : [];
  return { version: 3,
    coins: typeof o.coins === "number" ? o.coins : typeof o.chaosCoins === "number" ? o.chaosCoins : 0,
    owned,
    // Old saves: owned + no value → ON; otherwise OFF.
    underglowOn: typeof o.underglowOn === "boolean" ? o.underglowOn : owned.includes("neon-underglow"),
    nightsBeaten: typeof o.nightsBeaten === "number" ? o.nightsBeaten : 0,
    foundParts: Array.isArray(o.foundParts) ? o.foundParts as string[] : [],
    equippedParts: Array.isArray(o.equippedParts) ? o.equippedParts as string[] : [],
    cartStage: typeof o.cartStage === "number" ? o.cartStage : 1 };
}

// ---------- Phase 3-5: Wonderland encounters (structural, schema-free) ----------
/** Mirrors @dreamworld/schema EncounterDef without a package dependency, so
 *  game-logic stays pure/standalone; schema objects satisfy this shape. */
export interface EncounterLike {
  id: string; kind: string; name: string; role: "enemy" | "mini-boss" | "boss" | "cameo";
  hostile: boolean; at: number; altitude: number; scale: number; hp: number;
  locomotion: "ground" | "air" | "air-ground"; patrolRadius: number; patrolPeriodSec: number;
}
export interface PlannedEncounter<T extends EncounterLike = EncounterLike> {
  encounter: T; order: number; triggerSec: number; triggerDistanceU: number;
  wakeSec: number; isBoss: boolean; isCameo: boolean;
}
/** Sort by rail progress and stamp trigger/wake times for the ride timeline. */
export function planEncounters<T extends EncounterLike>(encounters: readonly T[],
  opts: { durationSec: number; trackLengthU: number; wakeLeadSec?: number }): PlannedEncounter<T>[] {
  const lead = opts.wakeLeadSec ?? 6;
  return [...encounters].sort((a, b) => a.at - b.at).map((encounter, order) => {
    const triggerSec = encounter.at * opts.durationSec;
    return { encounter, order, triggerSec, triggerDistanceU: encounter.at * opts.trackLengthU,
      wakeSec: Math.max(0, triggerSec - lead),
      isBoss: encounter.role === "boss", isCameo: encounter.role === "cameo" };
  });
}
export function encounterPlanSummary(plan: readonly PlannedEncounter[]):
  { total: number; hostile: number; cameos: number; totalHp: number; bossId: string | null } {
  return { total: plan.length,
    hostile: plan.filter(p => p.encounter.hostile).length,
    cameos: plan.filter(p => p.isCameo).length,
    totalHp: plan.reduce((s, p) => s + p.encounter.hp, 0),
    bossId: plan.find(p => p.isBoss)?.encounter.id ?? null };
}
/** Logic-level mirror of the schema encounter gates (queen last, Alice
 *  non-hostile cameo, air/air-ground altitude > 0, hostile scale large). */
export function validateEncounterPlan(encounters: readonly EncounterLike[]): string[] {
  const e: string[] = []; const sorted = [...encounters].sort((a, b) => a.at - b.at);
  for (const x of encounters) {
    if (x.kind === "alice-caged" && (x.hostile || x.role !== "cameo")) e.push("Alice must be a non-hostile cameo");
    if (x.locomotion !== "ground" && !(x.altitude > 0)) e.push(`${x.id}: ${x.locomotion} altitude must be > 0`);
    if (x.hostile && x.scale < 1.6) e.push(`${x.id}: hostile scale must be >= 1.6 (large)`);
    if (x.hostile && !(x.hp > 0)) e.push(`${x.id}: hostile hp must be > 0`);
  }
  const queen = encounters.find(x => x.kind === "red-queen");
  if (queen && sorted[sorted.length - 1] !== queen) e.push("Red Queen must be the last encounter");
  return e;
}

// ---------- Air / ground patrol + gravity settle ----------
export interface PatrolBody { altitude: number; velocityY: number; grounded: boolean; groundedForSec: number; phaseRad: number; }
export interface PatrolConfig {
  locomotion: "ground" | "air" | "air-ground"; baseAltitude: number;
  patrolRadius: number; patrolPeriodSec: number;
  gravity?: number; hopVelocity?: number; hoverAmplitude?: number; groundDwellSec?: number;
}
export function createPatrolBody(x: Pick<EncounterLike, "altitude" | "locomotion">): PatrolBody {
  return { altitude: x.altitude, velocityY: 0, grounded: x.locomotion === "ground" || x.altitude <= 0,
    groundedForSec: 0, phaseRad: 0 };
}
/** One deterministic patrol step. Ground: stays settled at 0. Air: hovers
 *  around baseAltitude. Air-ground: dwells, hops, falls under gravity and
 *  settles back to exactly altitude 0 / velocityY 0 on landing. */
export function stepPatrol(body: PatrolBody, cfg: PatrolConfig, dtSec: number):
  { body: PatrolBody; lateral: number; forward: number; altitude: number } {
  const b = { ...body }; const gravity = cfg.gravity ?? 22;
  const period = Math.max(0.1, cfg.patrolPeriodSec);
  let remaining = Math.max(0, dtSec);
  while (remaining > 0) { // substep so big frames cannot tunnel through ground
    const dt = Math.min(remaining, 1 / 30); remaining -= dt;
    b.phaseRad = (b.phaseRad + (2 * Math.PI * dt) / period) % (2 * Math.PI);
    if (cfg.locomotion === "ground") { b.altitude = 0; b.velocityY = 0; b.grounded = true; }
    else if (cfg.locomotion === "air") {
      const amp = cfg.hoverAmplitude ?? Math.min(1.2, cfg.baseAltitude / 3);
      b.altitude = Math.max(0.5, cfg.baseAltitude + Math.sin(b.phaseRad * 2) * amp);
      b.velocityY = Math.cos(b.phaseRad * 2) * amp * (4 * Math.PI / period); b.grounded = false;
    } else if (b.grounded) {
      b.altitude = 0; b.velocityY = 0; b.groundedForSec += dt;
      if (b.groundedForSec >= (cfg.groundDwellSec ?? period / 4)) {
        b.velocityY = cfg.hopVelocity ?? Math.sqrt(2 * gravity * Math.max(0.1, cfg.baseAltitude));
        b.grounded = false; b.groundedForSec = 0;
      }
    } else {
      b.velocityY -= gravity * dt; b.altitude += b.velocityY * dt;
      if (b.altitude <= 0) { b.altitude = 0; b.velocityY = 0; b.grounded = true; b.groundedForSec = 0; }
    }
  }
  return { body: b, lateral: Math.sin(b.phaseRad) * cfg.patrolRadius,
    forward: Math.cos(b.phaseRad) * cfg.patrolRadius * 0.35, altitude: b.altitude };
}

// ---------- Boss phases (Red Queen finale) ----------
export type BossPhase = 0 | 1 | 2 | 3; // 0 = defeated
export const BOSS_PHASES: Record<Exclude<BossPhase, 0>,
  { hpAbove: number; speedScale: number; fireScale: number; summons: number; label: string }> = {
  1: { hpAbove: 2 / 3, speedScale: 1, fireScale: 1, summons: 0, label: "Royal Decree" },
  2: { hpAbove: 1 / 3, speedScale: 1.25, fireScale: 1.35, summons: 2, label: "Off With Their Wheels" },
  3: { hpAbove: 0, speedScale: 1.5, fireScale: 1.7, summons: 4, label: "Final Tantrum" },
};
export function bossPhaseForHp(hp: number, maxHp: number): BossPhase {
  if (maxHp <= 0 || hp <= 0) return 0;
  const f = hp / maxHp;
  return f > BOSS_PHASES[1].hpAbove ? 1 : f > BOSS_PHASES[2].hpAbove ? 2 : 3;
}
/** Returns the new phase only when a hit crosses a threshold, else null. */
export function bossPhaseTransition(prevHp: number, newHp: number, maxHp: number): BossPhase | null {
  const a = bossPhaseForHp(prevHp, maxHp), b = bossPhaseForHp(newHp, maxHp);
  return a === b ? null : b;
}

// ---------- Dialogue timeline: 37 lines, hint-only, no spoilers ----------
export type DialogueSpeaker = "xFactor" | "Cheshire" | "Card Sentry" | "Card Spades" | "Mad Teapot" | "Mad Hatter" | "Alice" | "Red Queen";
export interface DialogueLine { line: number; speaker: DialogueSpeaker; at: number; text: string; cue: string; rewordOwed?: boolean; }
/** Draft timeline for the Wonderland ride (voice recording is Phase 5 work;
 *  line 37 reword is still owed, flagged below). Canon: the player builds
 *  the kart, xFactor rides it; the waking-world tie is hinted, never told. */
const D = (speaker: DialogueSpeaker, at: number, cue: string, text: string): Omit<DialogueLine, "line"> =>
  ({ speaker, at, cue, text });
export const DIALOGUE_TIMELINE: DialogueLine[] = [
  D("xFactor", 0.01, "ride-start", "Okay. Dream rules: I build the kart, I ride the kart."),
  D("Cheshire", 0.03, "cheshire-intro", "And such a lovely kart it is, builder."),
  D("xFactor", 0.05, "cheshire-intro", "You can see it?"),
  D("Cheshire", 0.07, "cheshire-intro", "I can see where it has been. And where it is going."),
  D("Card Sentry", 0.11, "sentry-challenge", "Halt! No wheels past the Burrow gate!"),
  D("xFactor", 0.13, "sentry-challenge", "Then I will go around the gate."),
  D("Card Sentry", 0.15, "sentry-challenge", "That is... not in the rule book."),
  D("xFactor", 0.17, "sentry-challenge", "Write it in."),
  D("Cheshire", 0.20, "sentry-aftermath", "The cards dislike new pages."),
  D("Card Spades", 0.27, "spades-ambush", "Spades up! The Queen wants that kart stopped!"),
  D("xFactor", 0.29, "spades-ambush", "She can want. I am still rolling."),
  D("Cheshire", 0.33, "spades-aftermath", "Careful. Wanting is her favourite weapon."),
  D("Mad Teapot", 0.44, "teapot-party", "Tea? Tea! You are late for tea!"),
  D("xFactor", 0.46, "teapot-party", "I am on a rail, teapot."),
  D("Mad Teapot", 0.48, "teapot-party", "Then have a cup at speed!"),
  D("xFactor", 0.50, "teapot-party", "That is not how cups work!"),
  D("Cheshire", 0.54, "teapot-aftermath", "In Wonderland, it is exactly how cups work."),
  D("Mad Hatter", 0.65, "hatter-riddle", "Why is a kart like a writing desk?"),
  D("xFactor", 0.68, "hatter-riddle", "Because both of us are going somewhere?"),
  D("Mad Hatter", 0.71, "hatter-riddle", "Wrong. But interestingly wrong."),
  D("xFactor", 0.74, "hatter-riddle", "Then tell me the answer."),
  D("Mad Hatter", 0.76, "hatter-riddle", "I have not the slightest idea."),
  D("Cheshire", 0.79, "hatter-aftermath", "He never does. That is the riddle."),
  D("Alice", 0.85, "alice-cage", "Please... the cage only opens from the Queen's side."),
  D("xFactor", 0.87, "alice-cage", "Hold on. I am coming past her first."),
  D("Alice", 0.89, "alice-cage", "Then do not let her stop the kart."),
  D("Cheshire", 0.91, "alice-promise", "A promise, builder. Dreams remember those."),
  D("Red Queen", 0.95, "queen-finale", "Who dares roll through my Burrow?"),
  D("xFactor", 0.96, "queen-finale", "xFactor. And this kart is mine. I built it."),
  D("Red Queen", 0.965, "queen-finale", "Built things can be broken!"),
  D("xFactor", 0.97, "queen-finale", "Then you will have to catch it."),
  D("Red Queen", 0.975, "queen-phase-2", "Off with his wheels!"),
  D("Cheshire", 0.98, "queen-phase-3", "Now, builder. Show her the road you made."),
  D("Red Queen", 0.985, "queen-defeat", "Impossible! No one outruns the Queen!"),
  D("xFactor", 0.99, "queen-defeat", "I am not outrunning you. I am finishing the ride."),
  D("Alice", 0.995, "alice-free", "The cage... it is opening."),
  { ...D("Cheshire", 1, "closing-hint", "Keep the kart close, builder. Some roads follow you home."), rewordOwed: true },
].map((l, i) => ({ ...l, line: i + 1 }));
export const SPOILER_TERMS = ["christopher", "waking world", "real world", "wake up", "you are dreaming"] as const;
export function validateDialogueTimeline(lines: readonly DialogueLine[] = DIALOGUE_TIMELINE): string[] {
  const e: string[] = [];
  if (lines.length !== 37) e.push(`dialogue timeline must have 37 lines, has ${lines.length}`);
  lines.forEach((l, i) => {
    if (l.line !== i + 1) e.push(`dialogue line ${i + 1} is numbered ${l.line}`);
    if (!(l.at >= 0 && l.at <= 1)) e.push(`dialogue line ${l.line} at must be 0..1`);
    if (i > 0 && l.at < lines[i - 1]!.at) e.push(`dialogue line ${l.line} is out of timeline order`);
    if (!l.text.trim()) e.push(`dialogue line ${l.line} has no text`);
    const lower = l.text.toLowerCase();
    for (const term of SPOILER_TERMS) if (lower.includes(term)) e.push(`dialogue line ${l.line} breaks hint-only canon ("${term}")`);
  });
  return e;
}
export function dialogueAt(progress: number, lines: readonly DialogueLine[] = DIALOGUE_TIMELINE): DialogueLine | null {
  let current: DialogueLine | null = null;
  for (const l of lines) { if (l.at <= progress) current = l; else break; }
  return current;
}
export function dialogueBetween(fromExclusive: number, toInclusive: number,
  lines: readonly DialogueLine[] = DIALOGUE_TIMELINE): DialogueLine[] {
  return lines.filter(l => l.at > fromExclusive && l.at <= toInclusive);
}

// ---------- Online coop: join codes, roles, aim, Heartbreaker Mortar ----------
// Pure logic only — the network transport (signalling/relay) lives in the app
// and reuses the CoopMessage validation below. P1 is always the host.
export type CoopRole = "p1" | "p2";
export type PlayerRole = CoopRole;
export const COOP_HOST_ROLE: CoopRole = "p1";
export function isCoopRole(v: unknown): v is CoopRole { return v === "p1" || v === "p2"; }

/** 6-char join code over an unambiguous alphabet: no 0/O, 1/I/L, so a code
 *  read aloud or off a TV screen cannot be mistyped into a different code. */
export const JOIN_CODE_LENGTH = 6;
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function generateJoinCode(rng: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i++) {
    const idx = Math.min(JOIN_CODE_ALPHABET.length - 1,
      Math.max(0, Math.floor(rng() * JOIN_CODE_ALPHABET.length)));
    code += JOIN_CODE_ALPHABET[idx];
  }
  return code;
}
/** Canonical form (uppercase, separators stripped) or null if not a valid
 *  code. Accepts "abc-def", "ABC DEF", surrounding whitespace. Ambiguous
 *  characters (0/O/1/I/L) are rejected, never guessed into another code. */
export function normalizeJoinCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const compact = input.toUpperCase().replace(/[\s-]/g, "");
  if (compact.length !== JOIN_CODE_LENGTH) return null;
  for (const ch of compact) if (!JOIN_CODE_ALPHABET.includes(ch)) return null;
  return compact;
}
export function isValidJoinCode(input: unknown): boolean { return normalizeJoinCode(input) !== null; }
/** Display form "ABC-DEF", or null for an invalid code. */
export function formatJoinCode(input: unknown): string | null {
  const code = normalizeJoinCode(input);
  return code ? `${code.slice(0, 3)}-${code.slice(3)}` : null;
}
/** Transport room name for a join code ("join-abcdef"), or null if invalid.
 *  Satisfies the coop room pattern used by coopChannelName. */
export function coopRoomForJoinCode(input: unknown): string | null {
  const code = normalizeJoinCode(input);
  return code ? `join-${code.toLowerCase()}` : null;
}

// P1 aim: "manual" is the solo drag-to-aim default; "auto" locks the nearest
// target so P1 can drive/peek while P2 works the mortar.
export type AimMode = "auto" | "manual";
export const AIM_MODES = ["auto", "manual"] as const;
export const P1_AIM_MODES = AIM_MODES;
export const DEFAULT_P1_AIM_MODE: AimMode = "manual";
export function isAimMode(v: unknown): v is AimMode { return v === "auto" || v === "manual"; }
export function toggleAimMode(mode: AimMode): AimMode { return mode === "auto" ? "manual" : "auto"; }
/** Which target P1's reticle is on: auto takes the nearest candidate,
 *  manual takes only what the player pointed at (null = no lock). */
export function resolveAimTarget(mode: AimMode, manualTargetId: string | null,
  nearestTargetId: string | null): string | null {
  return mode === "auto" ? nearestTargetId : manualTargetId;
}

export type WeaponId = "primary" | "heartbreaker-mortar";
export interface WeaponDef {
  id: WeaponId; name: string; damage: number; cooldownSec: number;
  aoeRadius: number; chargeSec: number; falloff: "linear" | "none";
  coopOnly: boolean; allowedRoles: readonly CoopRole[];
}
/** P2-only coop mortar: slow, huge, charged. 120 centre damage falling
 *  linearly to 0 at the 9u edge, 0.8s charge, 2.4s between shots. */
export const HEARTBREAKER_MORTAR = {
  id: "heartbreaker-mortar", name: "Heartbreaker Mortar",
  damage: 120, cooldownSec: 2.4, aoeRadius: 9, chargeSec: 0.8,
  falloff: "linear", coopOnly: true, allowedRoles: ["p2"],
} as const satisfies WeaponDef;
/** The mortar exists only in coop and only in P2's hands; the primary
 *  weapon is usable by either role, solo or coop. Unknown ids: false. */
export function canUseWeapon(role: CoopRole | string, weapon: WeaponId | string, coop: boolean): boolean {
  if (weapon === HEARTBREAKER_MORTAR.id) return coop && role === "p2";
  if (weapon === "primary") return isCoopRole(role);
  return false;
}
/** Mortar splash at `distance` units from the blast centre: full 120 at
 *  centre, linear falloff to 0 at aoeRadius, 0 beyond. `charge` (0..1,
 *  from mortarChargeFraction) scales the whole blast. */
export function splashDamage(distance: number, charge = 1): number {
  if (!Number.isFinite(distance) || distance < 0) return 0;
  const c = Math.min(1, Math.max(0, Number.isFinite(charge) ? charge : 0));
  const f = Math.max(0, 1 - distance / HEARTBREAKER_MORTAR.aoeRadius);
  return HEARTBREAKER_MORTAR.damage * f * c;
}
/** Charge fraction after holding the mortar trigger for `heldSec`. */
export function mortarChargeFraction(heldSec: number): number {
  if (!Number.isFinite(heldSec) || heldSec <= 0) return 0;
  return Math.min(1, heldSec / HEARTBREAKER_MORTAR.chargeSec);
}
export function mortarCooldownLeft(lastFiredAtSec: number | null, nowSec: number): number {
  if (lastFiredAtSec === null) return 0;
  return Math.max(0, HEARTBREAKER_MORTAR.cooldownSec - (nowSec - lastFiredAtSec));
}
export function isMortarReady(lastFiredAtSec: number | null, nowSec: number): boolean {
  return mortarCooldownLeft(lastFiredAtSec, nowSec) <= 0;
}

// ---------- Coop shared state (host-authoritative) ----------
export interface CoopEnemyState {
  id: string; hp: number; maxHp?: number; alive?: boolean; progress?: number;
}
/** The one ride state both players render. P1 (host) owns every field;
 *  `rev` increases on each host publish so stale packets can be dropped. */
export interface CoopSharedState {
  rev: number; hostId: string; started: boolean; p2Connected: boolean;
  progress: number; hp: number; coins: number; combo: number;
  aimMode: AimMode; bossPhase: BossPhase; dialogueLine: number;
  enemies: CoopEnemyState[]; updatedAt: number;
}
export function createCoopSharedState(hostId: string,
  init: Partial<CoopSharedState> = {}): CoopSharedState {
  return sanitizeCoopSharedState({
    rev: 0, hostId, started: false, p2Connected: false, progress: 0, hp: 100,
    coins: 0, combo: 0, aimMode: DEFAULT_P1_AIM_MODE, bossPhase: 1,
    dialogueLine: 0, enemies: [], updatedAt: 0, ...init,
  });
}
function sanitizeCoopSharedState(s: CoopSharedState): CoopSharedState {
  const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
  const nonNeg = (n: number) => Math.max(0, Number.isFinite(n) ? n : 0);
  return {
    rev: Math.max(0, Math.floor(nonNeg(s.rev))),
    hostId: typeof s.hostId === "string" ? s.hostId : "",
    started: !!s.started, p2Connected: !!s.p2Connected,
    progress: clamp01(s.progress), hp: nonNeg(s.hp),
    coins: Math.floor(nonNeg(s.coins)), combo: Math.floor(nonNeg(s.combo)),
    aimMode: isAimMode(s.aimMode) ? s.aimMode : DEFAULT_P1_AIM_MODE,
    bossPhase: [0, 1, 2, 3].includes(s.bossPhase) ? s.bossPhase : 1,
    dialogueLine: Math.min(37, Math.floor(nonNeg(s.dialogueLine))),
    enemies: (Array.isArray(s.enemies) ? s.enemies : [])
      .filter(e => e && typeof e.id === "string" && !!e.id)
      .map(e => ({ ...e, hp: nonNeg(e.hp), alive: e.alive ?? e.hp > 0 })),
    updatedAt: nonNeg(s.updatedAt),
  };
}
/** Merge an incoming shared state into the local one, host-authoritatively:
 *  - From P1 (host) with rev >= local: adopt it wholesale (sanitized).
 *  - From P1 with an older rev: stale packet, local state wins.
 *  - From P2 (guest): authoritative fields are NEVER overwritten — the only
 *    thing a guest message proves is that P2 is connected.
 *  Always returns a new object; inputs are not mutated. */
export function mergeCoopSharedState(local: CoopSharedState, incoming: CoopSharedState,
  senderRole: CoopRole): CoopSharedState {
  if (senderRole !== COOP_HOST_ROLE)
    return { ...local, enemies: local.enemies.map(e => ({ ...e })), p2Connected: true };
  if (incoming.rev < local.rev)
    return { ...local, enemies: local.enemies.map(e => ({ ...e })) };
  return sanitizeCoopSharedState(incoming);
}

// ---------- Coop messages + BroadcastChannel transport (Phase 5) ----------
/** Local coop first: BroadcastChannel syncs tabs/windows on one device.
 *  This is NOT internet multiplayer — a network transport implements the
 *  same CoopTransport interface later without changing message validation. */
export const COOP_MESSAGE_TYPES = ["hello", "state", "shot", "encounter-hit", "boss-phase", "dialogue", "aim", "mortar", "start", "ping", "pong", "bye"] as const;
export type CoopMessageType = typeof COOP_MESSAGE_TYPES[number];
/** v1 envelope, extended additively for online coop: existing types keep
 *  their required fields (new fields are optional), so older peers still
 *  validate; aim/mortar/start are new types old peers simply reject. */
export interface CoopPayloads {
  hello: { name: string; role?: CoopRole; joinCode?: string };
  state: { progress: number; hp: number;
    // Host-authoritative shared-state snapshot (all optional, additive):
    rev?: number; hostId?: string; started?: boolean; p2Connected?: boolean;
    coins?: number; combo?: number; aimMode?: AimMode; bossPhase?: BossPhase;
    dialogueLine?: number; enemies?: CoopEnemyState[] };
  shot: { targetId: string; weapon?: WeaponId; aimMode?: AimMode };
  "encounter-hit": { encounterId: string; damage: number };
  "boss-phase": { phase: BossPhase }; dialogue: { line: number };
  /** P1 aim mode / lock change. */
  aim: { mode: AimMode; targetId?: string | null; x?: number; y?: number };
  /** P2 fired the Heartbreaker Mortar; charge is 0..1 at release. */
  mortar: { charge: number; targetId?: string | null; x?: number; y?: number; z?: number };
  /** Host starts the ride for both players. */
  start: { night: number; seed?: number; aimMode: AimMode; joinCode?: string };
  ping: { nonce: string }; pong: { nonce: string }; bye: Record<string, never>;
}
export type CoopMessage = { [T in CoopMessageType]: {
  v: 1; type: T; room: string; senderId: string; seq: number; sentAt: number; payload: CoopPayloads[T];
} }[CoopMessageType];
const ROOM_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
export function coopChannelName(room: string): string {
  if (!ROOM_RE.test(room)) throw new Error(`invalid coop room "${room}" (lowercase letters, digits, dashes, <=32)`);
  return `dreamworld-coop-${room}`;
}
export function validateCoopMessage(raw: unknown): { ok: true; message: CoopMessage } | { ok: false; errors: string[] } {
  const e: string[] = []; const o = raw as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return { ok: false, errors: ["message must be an object"] };
  if (o.v !== 1) e.push("v must be 1");
  if (!(COOP_MESSAGE_TYPES as readonly string[]).includes(o.type as string)) e.push(`unknown type ${String(o.type)}`);
  if (typeof o.room !== "string" || !ROOM_RE.test(o.room)) e.push("room invalid");
  if (typeof o.senderId !== "string" || !o.senderId || o.senderId.length > 64) e.push("senderId required (<=64 chars)");
  if (!Number.isInteger(o.seq) || (o.seq as number) < 0) e.push("seq must be an integer >= 0");
  if (typeof o.sentAt !== "number" || !Number.isFinite(o.sentAt) || o.sentAt <= 0) e.push("sentAt must be a positive timestamp");
  const p = o.payload as Record<string, unknown> | null;
  if (!p || typeof p !== "object") e.push("payload must be an object");
  else switch (o.type) {
    case "hello":
      if (typeof p.name !== "string" || !p.name) e.push("hello payload.name required");
      if (p.role !== undefined && !isCoopRole(p.role)) e.push("hello payload.role must be p1|p2");
      if (p.joinCode !== undefined && !isValidJoinCode(p.joinCode)) e.push("hello payload.joinCode invalid"); break;
    case "state":
      if (typeof p.progress !== "number" || p.progress < 0 || p.progress > 1) e.push("state payload.progress must be 0..1");
      if (typeof p.hp !== "number" || p.hp < 0) e.push("state payload.hp must be >= 0");
      if (p.rev !== undefined && (!Number.isInteger(p.rev) || (p.rev as number) < 0)) e.push("state payload.rev must be an integer >= 0");
      if (p.hostId !== undefined && typeof p.hostId !== "string") e.push("state payload.hostId must be a string");
      if (p.started !== undefined && typeof p.started !== "boolean") e.push("state payload.started must be boolean");
      if (p.p2Connected !== undefined && typeof p.p2Connected !== "boolean") e.push("state payload.p2Connected must be boolean");
      if (p.coins !== undefined && (typeof p.coins !== "number" || !Number.isFinite(p.coins) || p.coins < 0)) e.push("state payload.coins must be >= 0");
      if (p.combo !== undefined && (typeof p.combo !== "number" || !Number.isFinite(p.combo) || p.combo < 0)) e.push("state payload.combo must be >= 0");
      if (p.aimMode !== undefined && !isAimMode(p.aimMode)) e.push("state payload.aimMode must be auto|manual");
      if (p.bossPhase !== undefined && ![0, 1, 2, 3].includes(p.bossPhase as number)) e.push("state payload.bossPhase must be 0..3");
      if (p.dialogueLine !== undefined && (!Number.isInteger(p.dialogueLine) || (p.dialogueLine as number) < 0 || (p.dialogueLine as number) > 37)) e.push("state payload.dialogueLine must be 0..37");
      if (p.enemies !== undefined) {
        if (!Array.isArray(p.enemies) || p.enemies.length > 128) e.push("state payload.enemies must be an array (<=128)");
        else for (const en of p.enemies as Record<string, unknown>[])
          if (!en || typeof en !== "object" || typeof en.id !== "string" || !en.id
            || typeof en.hp !== "number" || !Number.isFinite(en.hp) || en.hp < 0)
            { e.push("state payload.enemies[] need id + hp >= 0"); break; }
      } break;
    case "shot":
      if (typeof p.targetId !== "string" || !p.targetId) e.push("shot payload.targetId required");
      if (p.weapon !== undefined && p.weapon !== "primary" && p.weapon !== HEARTBREAKER_MORTAR.id) e.push("shot payload.weapon unknown");
      if (p.aimMode !== undefined && !isAimMode(p.aimMode)) e.push("shot payload.aimMode must be auto|manual"); break;
    case "aim":
      if (!isAimMode(p.mode)) e.push("aim payload.mode must be auto|manual");
      if (p.targetId !== undefined && p.targetId !== null && typeof p.targetId !== "string") e.push("aim payload.targetId must be string|null");
      if (p.x !== undefined && (typeof p.x !== "number" || !Number.isFinite(p.x))) e.push("aim payload.x must be finite");
      if (p.y !== undefined && (typeof p.y !== "number" || !Number.isFinite(p.y))) e.push("aim payload.y must be finite"); break;
    case "mortar":
      if (typeof p.charge !== "number" || !(p.charge >= 0 && p.charge <= 1)) e.push("mortar payload.charge must be 0..1");
      if (p.targetId !== undefined && p.targetId !== null && typeof p.targetId !== "string") e.push("mortar payload.targetId must be string|null");
      for (const k of ["x", "y", "z"] as const)
        if (p[k] !== undefined && (typeof p[k] !== "number" || !Number.isFinite(p[k]))) e.push(`mortar payload.${k} must be finite`);
      break;
    case "start":
      if (!Number.isInteger(p.night) || (p.night as number) < 1) e.push("start payload.night must be an integer >= 1");
      if (p.seed !== undefined && (!Number.isInteger(p.seed) || (p.seed as number) < 0)) e.push("start payload.seed must be an integer >= 0");
      if (!isAimMode(p.aimMode)) e.push("start payload.aimMode must be auto|manual");
      if (p.joinCode !== undefined && !isValidJoinCode(p.joinCode)) e.push("start payload.joinCode invalid"); break;
    case "encounter-hit":
      if (typeof p.encounterId !== "string" || !p.encounterId) e.push("encounter-hit payload.encounterId required");
      if (typeof p.damage !== "number" || !(p.damage > 0)) e.push("encounter-hit payload.damage must be > 0"); break;
    case "boss-phase": if (![0, 1, 2, 3].includes(p.phase as number)) e.push("boss-phase payload.phase must be 0..3"); break;
    case "dialogue": if (!Number.isInteger(p.line) || (p.line as number) < 1 || (p.line as number) > 37) e.push("dialogue payload.line must be 1..37"); break;
    case "ping": case "pong": if (typeof p.nonce !== "string" || !p.nonce) e.push(`${o.type} payload.nonce required`); break;
  }
  return e.length ? { ok: false, errors: e } : { ok: true, message: o as unknown as CoopMessage };
}
export function createCoopMessage<T extends CoopMessageType>(type: T, room: string, senderId: string,
  seq: number, payload: CoopPayloads[T], sentAt: number = Date.now()): CoopMessage {
  const msg = { v: 1, type, room, senderId, seq, sentAt, payload } as CoopMessage;
  const check = validateCoopMessage(msg);
  if (!check.ok) throw new Error("invalid coop message: " + check.errors.join("; "));
  return msg;
}
export interface CoopTransport {
  readonly room: string; readonly droppedInvalid: number;
  post(message: CoopMessage): void;
  subscribe(handler: (message: CoopMessage) => void): () => void;
  close(): void;
}
export interface BroadcastChannelLike {
  postMessage(data: unknown): void; close(): void;
  addEventListener(type: "message", handler: (ev: { data: unknown }) => void): void;
  removeEventListener(type: "message", handler: (ev: { data: unknown }) => void): void;
}
export class BroadcastChannelCoopTransport implements CoopTransport {
  readonly room: string; droppedInvalid = 0;
  private channel: BroadcastChannelLike;
  private handlers = new Set<(m: CoopMessage) => void>();
  private onMessage = (ev: { data: unknown }) => {
    const check = validateCoopMessage(ev.data);
    if (!check.ok || check.message.room !== this.room) { this.droppedInvalid++; return; }
    for (const h of this.handlers) h(check.message);
  };
  constructor(room: string, factory?: (name: string) => BroadcastChannelLike) {
    this.room = room;
    const name = coopChannelName(room);
    const make = factory ?? ((n: string) => {
      const BC = (globalThis as { BroadcastChannel?: new (name: string) => BroadcastChannelLike }).BroadcastChannel;
      if (!BC) throw new Error("BroadcastChannel unavailable in this runtime — use MemoryCoopHub or a network transport");
      return new BC(n);
    });
    this.channel = make(name);
    this.channel.addEventListener("message", this.onMessage);
  }
  post(message: CoopMessage): void {
    const check = validateCoopMessage(message);
    if (!check.ok) throw new Error("refusing to post invalid coop message: " + check.errors.join("; "));
    if (message.room !== this.room) throw new Error(`message room ${message.room} != transport room ${this.room}`);
    this.channel.postMessage(message);
  }
  subscribe(handler: (m: CoopMessage) => void): () => void {
    this.handlers.add(handler); return () => { this.handlers.delete(handler); };
  }
  close(): void { this.channel.removeEventListener("message", this.onMessage); this.channel.close(); this.handlers.clear(); }
}
/** In-process hub with BroadcastChannel semantics (no echo to sender) for
 *  tests and single-page coop simulation. */
export class MemoryCoopHub {
  private peers = new Set<MemoryCoopTransport>();
  createTransport(room: string): CoopTransport {
    coopChannelName(room); // validates room
    const t = new MemoryCoopTransport(room, this); this.peers.add(t); return t;
  }
  deliver(from: MemoryCoopTransport, message: CoopMessage): void {
    for (const peer of this.peers) if (peer !== from && peer.room === message.room) peer.receive(message);
  }
  release(t: MemoryCoopTransport): void { this.peers.delete(t); }
}
class MemoryCoopTransport implements CoopTransport {
  droppedInvalid = 0;
  private handlers = new Set<(m: CoopMessage) => void>();
  constructor(readonly room: string, private hub: MemoryCoopHub) {}
  post(message: CoopMessage): void {
    const check = validateCoopMessage(message);
    if (!check.ok) throw new Error("refusing to post invalid coop message: " + check.errors.join("; "));
    this.hub.deliver(this, structuredClone(message));
  }
  receive(message: CoopMessage): void {
    const check = validateCoopMessage(message);
    if (!check.ok) { this.droppedInvalid++; return; }
    for (const h of this.handlers) h(check.message);
  }
  subscribe(handler: (m: CoopMessage) => void): () => void {
    this.handlers.add(handler); return () => { this.handlers.delete(handler); };
  }
  close(): void { this.hub.release(this); this.handlers.clear(); }
}

// ---------- xFactor weapon progression (0.16) ----------
// He starts slow with a single thrown star; each Night upgrades the
// launcher until Night 4+, where it IS his DREAMFALL X-Shuriken Launcher
// (47 dmg / 380ms / mag 12 canon).
export interface XWeaponTier { tier:number; name:string; damage:number; cooldownSec:number;
  projectileSpeed:number; starScale:number; launcherScale:number; mag:number; desc:string }
export const X_WEAPON_TIERS: XWeaponTier[] = [
  { tier:1, name:"Single Star", damage:18, cooldownSec:0.95, projectileSpeed:55, starScale:0.8, launcherScale:0.55, mag:4,
    desc:"One slow thrown X-star. He is still learning the dream." },
  { tier:2, name:"Star Slinger", damage:26, cooldownSec:0.7, projectileSpeed:68, starScale:1, launcherScale:0.7, mag:6,
    desc:"A crude slinger frame — faster stars, surer hands." },
  { tier:3, name:"Proto-Launcher", damage:36, cooldownSec:0.52, projectileSpeed:80, starScale:1.2, launcherScale:0.85, mag:9,
    desc:"The drum appears. Almost the weapon he carries in DREAMFALL." },
  { tier:4, name:"X-Shuriken Launcher", damage:47, cooldownSec:0.38, projectileSpeed:95, starScale:1.45, launcherScale:1, mag:12,
    desc:"His DREAMFALL weapon, fully formed: 47 dmg, 380ms, mag 12." },
];
/** Tier for a Night (1-based); nights beyond 4 keep the full launcher. */
export function xWeaponForNight(night:number): XWeaponTier {
  const n = Number.isFinite(night) ? Math.floor(night) : 1;
  return X_WEAPON_TIERS[Math.min(X_WEAPON_TIERS.length, Math.max(1, n)) - 1]!;
}
/** Tier earned by nights already cleared (clear Night 1 -> ride Night 2
 *  with tier 2). Replaying Night 1 after clearing it keeps the upgrade. */
export function xWeaponForProgress(nightsCleared:number): XWeaponTier {
  return xWeaponForNight((Number.isFinite(nightsCleared) ? Math.max(0, Math.floor(nightsCleared)) : 0) + 1);
}

// ---------- Controller (0.16): standard-mapping gamepad, pure mapping ----------
export const PAD_DEADZONE = 0.18;
export function padAxis(v:number, deadzone = PAD_DEADZONE): number {
  if (!Number.isFinite(v) || Math.abs(v) <= deadzone) return 0;
  const s = Math.sign(v); return s * Math.min(1, (Math.abs(v) - deadzone) / (1 - deadzone));
}
export interface PadState { aimX:number; aimY:number; moveX:number; moveY:number;
  fire:boolean; zoom:boolean; melee:boolean; equipment:boolean; switchWeapon:boolean;
  reload:boolean; jump:boolean; sprint:boolean;
  confirm:boolean; back:boolean; pause:boolean; up:boolean; down:boolean; left:boolean; right:boolean }
/** Halo default layout (standard mapping): RT fire, LT zoom/precision aim,
 *  RB melee, LB equipment, Y switch weapon/aim mode, X reload/interact,
 *  A jump (menu confirm), B back/crouch, LS move + click sprint, RS aim,
 *  dpad menu, Start/Menu pause. */
export function mapGamepad(axes: readonly number[], buttons: readonly {pressed:boolean;value:number}[]): PadState {
  const ax = (i:number)=>padAxis(axes[i] ?? 0);
  const btn = (i:number)=>!!buttons[i]?.pressed || (buttons[i]?.value ?? 0) > 0.4;
  const lx=ax(0), ly=ax(1), rx=ax(2), ry=ax(3);
  return {
    aimX: rx || lx, aimY: ry || ly, moveX: lx, moveY: ly,
    fire: btn(7), zoom: btn(6), melee: btn(5), equipment: btn(4),
    switchWeapon: btn(3), reload: btn(2), jump: btn(0), sprint: btn(10),
    confirm: btn(0), back: btn(1), pause: btn(9),
    up: btn(12) || ly < -0.55, down: btn(13) || ly > 0.55,
    left: btn(14) || lx < -0.55, right: btn(15) || lx > 0.55,
  };
}
/** Menu focus step from pad intent: +1 down/right, -1 up/left, else 0. */
export function padMenuStep(p: Pick<PadState,"up"|"down"|"left"|"right">): number {
  return (p.down || p.right ? 1 : 0) - (p.up || p.left ? 1 : 0);
}
