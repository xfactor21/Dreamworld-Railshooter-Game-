/** Pure quest logic (no rendering): objectives with counts and prerequisites. */
export class QuestState {
  /** objectives: [{id, type:'collect'|'talk'|'activate'|'reach', label, count?, requires?:[ids], optional?}] */
  constructor(objectives = []) { this.list = objectives.map((o) => ({ count: 1, ...o, progress: 0, done: false })); }
  get(id) { return this.list.find((o) => o.id === id); }
  isActive(o) { return !o.done && (o.requires || []).every((id) => (this.get(id) || { done: true }).done); }
  /** Advance an objective; returns the objective (with .justDone) or null if locked/unknown/already done. */
  progress(id, n = 1) { const o = this.get(id); if (!o || o.done || !this.isActive(o)) return null; o.progress += n; o.justDone = o.progress >= o.count; if (o.justDone) o.done = true; return o; }
  get complete() { return this.list.filter((o) => !o.optional).every((o) => o.done); }
  get remaining() { return this.list.filter((o) => !o.optional && !o.done).length; }
  view() { return this.list.map((o) => ({ id: o.id, type: o.type, label: o.label, progress: o.progress, count: o.count, done: o.done, locked: !o.done && !this.isActive(o), optional: !!o.optional })); }
}
export const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Fixed or seeded-random positions inside an annulus: returns [{x,z}] */
export function placeAround(n, radius, rand, minR = 7) { return Array.from({ length: n }, () => { const a = rand() * Math.PI * 2, r = minR + rand() * (radius - minR - 2); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; }); }
