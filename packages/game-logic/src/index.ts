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
