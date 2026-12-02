import * as THREE from 'three';
/** Visual cart parts: frame, wheels, lantern, brake, shield, engine. Returns a Group (front is -Z). */
export function buildCartParts(parts = [], P = 0xff007f, Q = 0x00f3ff) {
  // Glow rule: ONLY pink neon. NEON is the fixed xFactor pink — the world's
  // primary/secondary vary per night, so the cart parts use pink in all of them.
  const NEON = 0xff007f;
  const g = new THREE.Group(), has = (p) => parts.includes(p);
  const m = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15081f, metalness: 0.8, roughness: 0.4 });
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  if (has('frame')) { box(0.09, 0.09, 3, m(NEON, 0.35), -1.3, -1.25, -0.6); box(0.09, 0.09, 3, m(NEON, 0.35), 1.3, -1.25, -0.6); box(2.6, 0.08, 0.08, m(NEON, 0.4), 0, -1.25, -2.4); }
  if (has('wheels')) for (const [x, z] of [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.7], [1.15, -1.7]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(x, -1.4, z); g.add(w); }
  if (has('lantern')) { box(0.2, 0.2, 0.2, dark, 0, -1.0, -2.3); const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m(NEON, 1.4)); l.position.set(0, -1.0, -2.45); g.add(l); }
  if (has('brake')) { box(0.1, 0.7, 0.1, m(NEON, 0.6), 1.0, -0.6, -0.2).rotation.x = -0.5; box(0.2, 0.2, 0.2, m(NEON, 0.8), 1.0, -0.28, -0.35); }
  if (has('shield')) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 30), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.55 })); r.position.set(0, -0.2, -2.3); g.add(r); }
  if (has('engine')) { box(0.8, 0.5, 0.8, m(NEON, 0.7), 0, -0.85, 0.7); box(0.3, 0.3, 0.3, m(NEON, 1.2), 0, -0.55, 0.7); }
  return g;
}
