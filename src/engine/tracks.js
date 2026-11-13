import * as THREE from 'three';
/** Track generators: gen(trackOptions, config) -> { points: Vector3[], closed: boolean }. Register your own, select with config.track.kind. */
export const TRACKS = {};
export function registerTrack(id, gen) { return (TRACKS[id] = gen); }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
registerTrack('spiral', (T, cfg) => {      // closed spiral loop (the original)
  const n = 96, freq = T.freq || (4 + cfg.difficulty * 2), pts = [];
  for (let i = 0; i < n; i++) { const t = i / n, a = t * Math.PI * freq, r = T.radius + Math.sin(t * Math.PI * 6) * T.wobble; pts.push(V(Math.cos(a) * r, Math.sin(t * Math.PI * 10) * T.hills + T.height, Math.sin(a) * r)); }
  return { points: pts, closed: true };
});
registerTrack('ascent', (T) => {           // open helix that climbs and tightens: "climbing out of the burrow"
  const n = 120, turns = T.turns || 3.2, rise = T.rise ?? 90, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * 2 * turns, r = T.radius * (1 - 0.45 * t) + Math.sin(t * Math.PI * 8) * T.wobble * 0.5; pts.push(V(Math.cos(a) * r, T.height + t * rise + Math.sin(t * Math.PI * 10) * T.hills * 0.5, Math.sin(a) * r)); }
  return { points: pts, closed: false };
});
registerTrack('figure8', (T) => {          // closed lemniscate with gentle hills
  const n = 96, pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, d = 1 + Math.sin(a) ** 2, R = T.radius * 1.5; pts.push(V((R * Math.cos(a)) / d, T.height + Math.sin(a * 3) * T.hills, (R * Math.sin(a) * Math.cos(a)) / d)); }
  return { points: pts, closed: true };
});
registerTrack('descent', (T) => {          // open helix that drops into a pit
  const g = TRACKS.ascent({ ...T, rise: -(T.rise ?? 60) }); g.points.forEach((p) => { p.y += (T.rise ?? 60); }); return g;
});
