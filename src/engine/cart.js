import * as THREE from 'three';
/**
 * Visual cart parts: frame, wheels, lantern, brake, shield, engine. Returns a Group (front is -Z).
 *
 * There is ALWAYS a cart now: with zero parts the hub used to show only a bare stone
 * platform (`buildCartParts([])` returned an empty group). Pass `{ baseCart: true }`
 * (the quest hub does) and the group always contains a rough, rickety "crappy little
 * cart" — crooked planks, mismatched wobbly wheels, a bent pull-handle — so the player
 * always sees what they are building. Each collected part visibly improves it:
 * wheels replace the wobbly set with matched steel + neon hubs, frame lays a clean
 * deck + neon rails over the rough planks, and further parts add skirts, underglow
 * and polish, so the cart reads noticeably nicer as pieces come in across levels.
 * The rail cockpit calls this WITHOUT baseCart (its own hood/hands are the cart),
 * so the cockpit is unchanged.
 */
export function buildCartParts(parts = [], P = 0xff007f, Q = 0x00f3ff, opts = {}) {
  // Glow rule: ONLY pink neon. NEON is the fixed xFactor pink — the world's
  // primary/secondary vary per night, so the cart parts use pink in all of them.
  const NEON = 0xff007f;
  const g = new THREE.Group(), has = (p) => parts.includes(p);
  const m = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15081f, metalness: 0.8, roughness: 0.4 });
  const wood = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0.05 });
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  const wheelAt = (x, y, z, r, t, mat, tilt = 0) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 14), mat); w.rotation.z = Math.PI / 2 + tilt; w.position.set(x, y, z); g.add(w); return w; };

  // ---- Base cart (hub only): a crappy little cart. Crooked plank bed, mismatched
  // wobbly wheels on bent axles, rickety side rails, a bent pull-handle. Dull, no neon.
  if (opts.baseCart) {
    const plankTones = [0x4a2f1d, 0x5a3a22, 0x3d2718, 0x54401f, 0x452c1a];
    for (let i = 0; i < 5; i++) {
      const p = box(0.5, 0.08, 2.6, wood(plankTones[i]), -1.1 + i * 0.55, -0.98 + [-0.02, 0.03, 0, -0.03, 0.02][i], -0.6);
      p.rotation.z = [-0.02, 0.03, -0.01, 0.025, -0.02][i]; p.rotation.y = [0.02, -0.015, 0.01, -0.02, 0.015][i];
    }
    // Rickety side rails, visibly crooked.
    const railL = box(0.08, 0.18, 2.6, wood(0x3d2718), -1.32, -0.82, -0.6); railL.rotation.x = 0.06; railL.rotation.z = 0.05;
    const railR = box(0.08, 0.18, 2.6, wood(0x4a2f1d), 1.32, -0.84, -0.6); railR.rotation.x = -0.05; railR.rotation.z = -0.04;
    // Crooked rear board.
    const rear = box(2.5, 0.5, 0.08, wood(0x54401f), 0, -0.7, 0.72); rear.rotation.z = 0.04;
    // Bent axles.
    const axleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.6, roughness: 0.6 });
    for (const z of [0.5, -1.7]) { const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), axleMat); ax.rotation.z = Math.PI / 2; ax.rotation.y = 0.05; ax.position.set(0, -1.4, z); g.add(ax); }
    // Bent pull-handle at the front (-Z): a leaning bar + grip.
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8), wood(0x3d2718));
    handle.position.set(0.15, -0.6, -2.3); handle.rotation.x = 0.9; handle.rotation.z = 0.08; g.add(handle);
    box(0.5, 0.07, 0.07, wood(0x4a2f1d), 0.28, -0.02, -2.85).rotation.z = 0.08;
    // Mismatched wobbly wheels — only while the real wheels are not collected.
    if (!has('wheels')) {
      wheelAt(-1.15, -1.4, 0.5, 0.34, 0.16, wood(0x2e1c10), 0.12);
      wheelAt(1.15, -1.4, 0.5, 0.3, 0.14, new THREE.MeshStandardMaterial({ color: 0x241a12, metalness: 0.3, roughness: 0.8 }), -0.1);
      wheelAt(-1.15, -1.4, -1.7, 0.44, 0.18, wood(0x3a2415), 0.08);
      wheelAt(1.15, -1.4, -1.7, 0.38, 0.16, wood(0x2e1c10), -0.14);
    }
  }

  if (has('frame')) {
    box(0.09, 0.09, 3, m(NEON, 0.35), -1.3, -1.25, -0.6); box(0.09, 0.09, 3, m(NEON, 0.35), 1.3, -1.25, -0.6); box(2.6, 0.08, 0.08, m(NEON, 0.4), 0, -1.25, -2.4);
    // Clean deck plate over the rough planks + neon crossbars: the frame straightens the cart.
    box(2.5, 0.06, 2.7, new THREE.MeshStandardMaterial({ color: 0x241a30, metalness: 0.85, roughness: 0.3 }), 0, -0.9, -0.6);
    box(2.6, 0.06, 0.1, m(NEON, 0.6), 0, -0.88, -1.95); box(2.6, 0.06, 0.1, m(NEON, 0.6), 0, -0.88, 0.75);
  }
  if (has('wheels')) {
    // Matched steel wheels with pink neon hubs + rims replace the wobbly wooden set.
    for (const [x, z] of [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.7], [1.15, -1.7]]) {
      wheelAt(x, -1.4, z, 0.45, 0.2, dark);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10), m(NEON, 1.4)); hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 20), m(NEON, 1.0)); rim.rotation.y = Math.PI / 2; rim.position.set(x + (x < 0 ? -0.11 : 0.11), -1.4, z); g.add(rim);
      const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), dark); ax.rotation.z = Math.PI / 2; ax.position.set(0, -1.4, z); g.add(ax);
    }
  }
  if (has('lantern')) {
    box(0.2, 0.2, 0.2, dark, 0, -1.0, -2.3);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m(NEON, 1.4)); l.position.set(0, -1.0, -2.45); g.add(l);
    // Cage bars + a warm glass cap so the lantern reads as a lantern, not a ball.
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), dark); bar.position.set(Math.cos(a) * 0.16, -1.0, -2.45 + Math.sin(a) * 0.16); g.add(bar); }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), dark); cap.position.set(0, -0.82, -2.45); g.add(cap);
  }
  if (has('brake')) {
    box(0.1, 0.7, 0.1, m(NEON, 0.6), 1.0, -0.6, -0.2).rotation.x = -0.5;
    box(0.2, 0.2, 0.2, m(NEON, 0.8), 1.0, -0.28, -0.35);
    const grip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xcc2233, emissive: 0xcc2233, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.3 })); grip.position.set(1.0, -0.24, -0.38); g.add(grip);
  }
  if (has('shield')) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 30), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.55 })); r.position.set(0, -0.2, -2.3); g.add(r);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 8, 30), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.4 })); r2.position.set(0, -0.2, -2.3); g.add(r2);
  }
  if (has('engine')) {
    box(0.8, 0.5, 0.8, m(NEON, 0.7), 0, -0.85, 0.7); box(0.3, 0.3, 0.3, m(NEON, 1.2), 0, -0.55, 0.7);
    // Twin exhaust pipes with hot pink tips.
    for (const x of [-0.28, 0.28]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), dark); p.position.set(x, -0.5, 0.95); g.add(p); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), m(NEON, 1.6)); tip.position.set(x, -0.24, 0.95); g.add(tip); }
  }
  // ---- Polish tiers: the cart keeps getting nicer as more pieces come in.
  const n = parts.length;
  if (n >= 2 && opts.baseCart) {
    // Under-bed cross braces.
    box(2.4, 0.07, 0.12, dark, 0, -1.18, -1.5); box(2.4, 0.07, 0.12, dark, 0, -1.18, 0.3);
  }
  if (n >= 3 && opts.baseCart) {
    // Side skirts hide the rickety plank edges.
    box(0.06, 0.35, 2.6, new THREE.MeshStandardMaterial({ color: 0x1c1426, metalness: 0.85, roughness: 0.35 }), -1.32, -1.05, -0.6);
    box(0.06, 0.35, 2.6, new THREE.MeshStandardMaterial({ color: 0x1c1426, metalness: 0.85, roughness: 0.35 }), 1.32, -1.05, -0.6);
  }
  if (n >= 5 && opts.baseCart) {
    // Neon underglow + polished top deck.
    box(2.2, 0.05, 2.4, m(NEON, 1.1), 0, -1.38, -0.6);
    box(2.5, 0.04, 2.7, new THREE.MeshStandardMaterial({ color: 0x3a2a4a, metalness: 0.95, roughness: 0.2 }), 0, -0.86, -0.6);
  }
  if (n >= 6 && opts.baseCart) {
    // Finished cart: a pink X emblem on the rear board.
    const x1 = box(0.5, 0.09, 0.05, m(NEON, 1.4), 0, -0.7, 0.78); x1.rotation.z = 0.785;
    const x2 = box(0.5, 0.09, 0.05, m(NEON, 1.4), 0, -0.7, 0.78); x2.rotation.z = -0.785;
  }
  return g;
}
