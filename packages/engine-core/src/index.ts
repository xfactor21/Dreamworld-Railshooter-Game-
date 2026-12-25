
// Dream Engine core: framework-agnostic, no React, no DOM assumptions beyond guards.
export type QualityTier = "low"|"medium"|"high"|"ultra";
export interface QualityProfile { tier: QualityTier; pixelRatioCap: number; shadows: boolean; bloom: boolean; particleScale: number; anisotropy: number; }
export const QUALITY: Record<QualityTier, QualityProfile> = {
  low:    { tier:"low",    pixelRatioCap:1,    shadows:false, bloom:false, particleScale:0.35, anisotropy:1 },
  medium: { tier:"medium", pixelRatioCap:1.5,  shadows:true,  bloom:false, particleScale:0.65, anisotropy:4 },
  high:   { tier:"high",   pixelRatioCap:2,    shadows:true,  bloom:true,  particleScale:1,    anisotropy:8 },
  ultra:  { tier:"ultra",  pixelRatioCap:2.5,  shadows:true,  bloom:true,  particleScale:1.4,  anisotropy:16 },
};
export function detectQuality(): QualityTier {
  if (typeof navigator === "undefined") return "medium";
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  if (touch && (cores <= 4 || mem <= 3)) return "low";
  if (touch) return "medium";
  return cores >= 8 && mem >= 8 ? "ultra" : "high";
}
/** WebGPU when available, WebGL2 fallback — never assume. */
export async function detectRenderer(): Promise<"webgpu"|"webgl2"|"none"> {
  const nav = navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } };
  if (nav.gpu) { try { if (await nav.gpu.requestAdapter()) return "webgpu"; } catch { /* fall through */ } }
  try { const c = document.createElement("canvas"); return c.getContext("webgl2") ? "webgl2" : "none"; } catch { return "none"; }
}
/** Fixed-step simulation decoupled from render rate (deterministic gameplay). */
export class FixedLoop {
  private acc = 0; private last = 0; private raf = 0; running = false;
  constructor(private stepHz: number, private update: (dt: number) => void, private render: (alpha: number) => void) {}
  start() { this.running = true; this.last = performance.now();
    const tick = (now: number) => { if (!this.running) return;
      const frame = Math.min(0.25, (now - this.last) / 1000); this.last = now; this.acc += frame;
      const step = 1 / this.stepHz; let n = 0;
      while (this.acc >= step && n < 5) { this.update(step); this.acc -= step; n++; }
      if (n === 5) this.acc = 0; // spiral-of-death guard
      this.render(this.acc / step); this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
}
/** Rolling frame-time monitor that auto-steps quality down/up (hysteresis). */
export class PerfGovernor {
  private samples: number[] = []; tier: QualityTier;
  constructor(initial: QualityTier) { this.tier = initial; }
  push(frameMs: number): QualityTier {
    this.samples.push(frameMs); if (this.samples.length > 90) this.samples.shift();
    if (this.samples.length < 90) return this.tier;
    const sorted = [...this.samples].sort((a,b)=>a-b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 16.7;
    const order: QualityTier[] = ["low","medium","high","ultra"]; const i = order.indexOf(this.tier);
    if (p95 > 22 && i > 0) { this.tier = order[i-1]!; this.samples = []; }
    else if (p95 < 11 && i < 3) { this.tier = order[i+1]!; this.samples = []; }
    return this.tier;
  }
}
export class EventBus<T extends Record<string, unknown>> {
  private map = new Map<keyof T, Set<(v: never) => void>>();
  on<K extends keyof T>(k: K, fn: (v: T[K]) => void) { const s = this.map.get(k) ?? new Set(); s.add(fn as never); this.map.set(k, s); return () => s.delete(fn as never); }
  emit<K extends keyof T>(k: K, v: T[K]) { this.map.get(k)?.forEach(fn => (fn as (v: T[K]) => void)(v)); }
}
/** Versioned save with migration chain — never break a player's kart. */
export interface SaveData { version: number; chaosCoins: number; unlockedParts: string[]; equipped: Record<string,string>; nightsCleared: number; }
export const SAVE_VERSION = 2;
export function migrateSave(raw: unknown): SaveData {
  const o = (raw ?? {}) as Partial<SaveData> & { coins?: number };
  return { version: SAVE_VERSION, chaosCoins: o.chaosCoins ?? o.coins ?? 0,
    unlockedParts: o.unlockedParts ?? [], equipped: o.equipped ?? {}, nightsCleared: o.nightsCleared ?? 0 };
}
export class SaveStore {
  constructor(private key = "dreamworld.save") {}
  load(): SaveData { try { return migrateSave(JSON.parse(localStorage.getItem(this.key) ?? "null")); } catch { return migrateSave(null); } }
  save(d: SaveData) { try { localStorage.setItem(this.key, JSON.stringify(d)); } catch { /* private mode */ } }
}
/** Asset manifest: stream by level, never base64-embed the game into one HTML file again. */
export interface AssetEntry { id: string; url: string; kind: "glb"|"texture"|"audio"|"video"; bytes: number; levelId?: string; }
export function assetsForLevel(manifest: AssetEntry[], levelId: string): AssetEntry[] {
  return manifest.filter(a => !a.levelId || a.levelId === levelId);
}
export function manifestBytes(manifest: AssetEntry[]): number { return manifest.reduce((s,a)=>s+a.bytes,0); }
/** Unified input: touch / mouse / keyboard / gamepad, device-detected. */
export interface InputState { aimX: number; aimY: number; fire: boolean; dodge: boolean; pause: boolean; source: "touch"|"mouse"|"gamepad"|"keyboard"; }
export function detectInputSource(): InputState["source"] {
  if (typeof navigator !== "undefined" && navigator.getGamepads?.().some(g => g?.connected)) return "gamepad";
  if (typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches) return "touch";
  return "mouse";
}
/** Audio buses with ducking (music under dialogue/SFX), WebAudio graph. */
export class AudioBuses {
  ctx: AudioContext | null = null; music: GainNode | null = null; sfx: GainNode | null = null; voice: GainNode | null = null;
  init() { if (this.ctx) return; this.ctx = new AudioContext();
    const mk = (v: number) => { const g = this.ctx!.createGain(); g.gain.value = v; g.connect(this.ctx!.destination); return g; };
    this.music = mk(0.55); this.sfx = mk(0.9); this.voice = mk(1); }
  duckMusic(on: boolean) { if (this.ctx && this.music) this.music.gain.linearRampToValueAtTime(on ? 0.18 : 0.55, this.ctx.currentTime + 0.25); }
}
