import * as THREE from 'three';
/**
 * Visual cart parts: frame, wheels, lantern, brake, shield, engine. Returns a Group (front is -Z).
 *
 * The cart is ALWAYS the workshop go-kart from the prologue reference: a low, dark,
 * open go-kart with chunky off-road wheels, glowing pink rims, pink neon trim, a
 * glowing pink X on the front, purple crystal accents and an exposed engine at the
 * rear. No roof, no doors, no rails wrapping it, no armor — Ego sits visibly in
 * the open seat. It is built in full whether or not `opts.baseCart` is passed:
 * the quest hub and the third-person rig pass `{ baseCart: true }`, and the rail
 * cockpit calls this WITHOUT baseCart (its own hood/hands are the cart) — all
 * three get the same complete go-kart.
 *
 * Each collected part visibly upgrades the kart: wheels swap the plain dark set
 * for chunky pink-rim off-road wheels, frame lays the dark chassis + pink neon
 * trim, lantern adds the caged pink glow orb up front, brake adds the lever,
 * shield adds the shield rings + the glowing pink X emblem, engine bolts the
 * exposed block + twin exhausts on the rear. Further parts add skirts, underglow
 * and polish, so the kart reads noticeably nicer as pieces come in across levels.
 */
export function buildCartParts(parts = [], P = 0xff007f, Q = 0x00f3ff, opts = {}) {
  // Glow rule: ONLY pink neon. NEON is the fixed xFactor pink — the world's
  // primary/secondary vary per night, so the cart parts use pink in all of them.
  const NEON = 0xff007f;
  const g = new THREE.Group(), has = (p) => parts.includes(p);
  const m = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15081f, metalness: 0.8, roughness: 0.4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c1426, metalness: 0.85, roughness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.6, roughness: 0.6 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x241028, metalness: 0.4, roughness: 0.7 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9b30ff, emissive: 0x8a2be2, emissiveIntensity: 1.3, metalness: 0.2, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d0d12, metalness: 0.1, roughness: 0.9 });
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  const wheelAt = (x, y, z, r, t, mat, tilt = 0) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 14), mat); w.rotation.z = Math.PI / 2 + tilt; w.position.set(x, y, z); g.add(w); return w; };
  const crystal = (x, y, z, s, ry = 0, rz = 0) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), crystalMat); c.position.set(x, y, z); c.rotation.y = ry; c.rotation.z = rz; g.add(c); return c; };

  // ---- Base go-kart (always built): low dark chassis, open seat, steering,
  // plain dark wheels until the real ones are collected, purple crystal accents.
  // Floor pan + low body tub.
  box(1.7, 0.12, 2.7, metal, 0, -1.12, -0.6);
  box(0.12, 0.35, 2.7, dark, -0.85, -0.95, -0.6);
  box(0.12, 0.35, 2.7, dark, 0.85, -0.95, -0.6);
  // Nose: narrower front body + hood panel.
  box(1.5, 0.32, 0.6, dark, 0, -0.98, -2.05);
  box(1.3, 0.1, 0.5, metal, 0, -0.8, -2.0);
  // Rear deck behind the seat, where the engine will sit.
  box(1.7, 0.1, 0.7, metal, 0, -0.92, 0.55);
  // Open seat: base + backrest, Ego sits visibly in it.
  box(1.0, 0.14, 0.75, seatMat, 0, -0.82, 0.1);
  const back = box(1.0, 0.65, 0.14, seatMat, 0, -0.55, 0.5); back.rotation.x = -0.15;
  box(1.0, 0.05, 0.05, m(NEON, 0.8), 0, -0.24, 0.46);
  // Steering column + wheel.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), steel);
  column.position.set(0, -0.62, -1.25); column.rotation.x = 0.6; g.add(column);
  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), dark);
  steer.position.set(0, -0.48, -1.45); steer.rotation.x = -0.5; g.add(steer);
  const steerHub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m(NEON, 1.0));
  steerHub.position.set(0, -0.48, -1.45); g.add(steerHub);
  // Straight axles, front (z=-1.7) and rear (z=0.5). Wheel line y=-1.4.
  for (const z of [0.5, -1.7]) { const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), steel); ax.rotation.z = Math.PI / 2; ax.position.set(0, -1.4, z); g.add(ax); }
  // Plain dark wheels until the chunky pink-rim set is collected.
  if (!has('wheels')) {
    for (const [x, z] of [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.7], [1.15, -1.7]]) {
      wheelAt(x, -1.4, z, 0.42, 0.2, tireMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 10), steel); hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
    }
  }
  // Purple crystal cluster mounted on the hood, like the workshop reference.
  crystal(0, -0.62, -1.95, 0.18, 0.4, 0.15);
  crystal(-0.28, -0.68, -1.85, 0.11, 0.9, -0.2);
  crystal(0.3, -0.68, -1.85, 0.12, 0.2, 0.25);

  if (has('frame')) {
    // Dark chassis plate + pink neon trim along the body edges.
    box(1.6, 0.06, 2.6, metal, 0, -1.22, -0.6);
    box(0.05, 0.05, 2.7, m(NEON, 0.9), -0.92, -0.82, -0.6);
    box(0.05, 0.05, 2.7, m(NEON, 0.9), 0.92, -0.82, -0.6);
    box(1.5, 0.05, 0.05, m(NEON, 0.9), 0, -0.82, -2.36);
    box(1.7, 0.05, 0.05, m(NEON, 0.9), 0, -0.82, 0.78);
    // Neon crossbars on the deck.
    box(1.7, 0.05, 0.08, m(NEON, 0.6), 0, -0.86, -1.95);
    box(1.7, 0.05, 0.08, m(NEON, 0.6), 0, -0.86, 0.75);
  }
  if (has('wheels')) {
    // Chunky off-road wheels with glowing pink rims + pink neon hubs.
    for (const [x, z] of [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.7], [1.15, -1.7]]) {
      wheelAt(x, -1.4, z, 0.45, 0.32, tireMat);
      // Tread blocks around the tire.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const t = box(0.34, 0.06, 0.14, tireMat, x, -1.4 + Math.cos(a) * 0.42, z + Math.sin(a) * 0.42);
        t.rotation.x = -a;
      }
      // Glowing pink rim ring on the outer face + neon hub.
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 24), m(NEON, 1.5));
      rim.rotation.y = Math.PI / 2; rim.position.set(x + (x < 0 ? -0.17 : 0.17), -1.4, z); g.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 10), m(NEON, 1.6));
      hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
    }
  }
  if (has('lantern')) {
    // Front lantern: pink glow orb in a small cage on the nose.
    box(0.2, 0.2, 0.2, dark, 0, -1.0, -2.3);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), m(NEON, 1.4)); l.position.set(0, -1.0, -2.45); g.add(l);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), dark); bar.position.set(Math.cos(a) * 0.16, -1.0, -2.45 + Math.sin(a) * 0.16); g.add(bar); }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), dark); cap.position.set(0, -0.82, -2.45); g.add(cap);
  }
  if (has('brake')) {
    // Brake lever on the right of the seat, pink-tipped.
    box(0.1, 0.7, 0.1, m(NEON, 0.6), 1.0, -0.6, -0.2).rotation.x = -0.5;
    box(0.2, 0.2, 0.2, m(NEON, 0.8), 1.0, -0.28, -0.35);
    const grip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), dark); grip.position.set(1.0, -0.24, -0.38); g.add(grip);
  }
  if (has('shield')) {
    // Shield rings up front + the glowing pink X emblem on the nose.
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 30), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.55 })); r.position.set(0, -0.2, -2.3); g.add(r);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 8, 30), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.4 })); r2.position.set(0, -0.2, -2.3); g.add(r2);
    const x1 = box(0.5, 0.09, 0.05, m(NEON, 1.8), 0, -0.98, -2.38); x1.rotation.z = 0.785;
    const x2 = box(0.5, 0.09, 0.05, m(NEON, 1.8), 0, -0.98, -2.38); x2.rotation.z = -0.785;
  }
  if (has('engine')) {
    // Exposed engine block at the rear: dark metal, pink glowing details, twin exhausts.
    box(0.9, 0.5, 0.7, metal, 0, -0.75, 0.75);
    box(0.92, 0.08, 0.1, m(NEON, 1.2), 0, -0.6, 0.38);
    box(0.5, 0.18, 0.4, m(NEON, 0.7), 0, -0.42, 0.75);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), dark);
    head.position.set(0, -0.42, 0.75); g.add(head);
    const headGlow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 20), m(NEON, 1.2));
    headGlow.rotation.x = Math.PI / 2; headGlow.position.set(0, -0.28, 0.75); g.add(headGlow);
    // Twin exhaust pipes with hot pink tips.
    for (const x of [-0.28, 0.28]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), dark); p.position.set(x, -0.5, 1.05); g.add(p); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), m(NEON, 1.6)); tip.position.set(x, -0.24, 1.05); g.add(tip); }
  }
  // ---- Polish tiers: the kart keeps getting nicer as more pieces come in.
  const n = parts.length;
  if (n >= 2) {
    // Under-body cross braces.
    box(1.6, 0.07, 0.12, dark, 0, -1.28, -1.5); box(1.6, 0.07, 0.12, dark, 0, -1.28, 0.3);
  }
  if (n >= 3) {
    // Dark side skirts with a pink lower edge.
    box(0.06, 0.3, 2.6, metal, -0.92, -1.0, -0.6);
    box(0.06, 0.3, 2.6, metal, 0.92, -1.0, -0.6);
    box(0.05, 0.04, 2.6, m(NEON, 0.8), -0.95, -1.16, -0.6);
    box(0.05, 0.04, 2.6, m(NEON, 0.8), 0.95, -1.16, -0.6);
  }
  if (n >= 5) {
    // Neon underglow + polished front deck.
    box(1.5, 0.05, 2.3, m(NEON, 1.1), 0, -1.38, -0.6);
    box(1.7, 0.04, 1.6, new THREE.MeshStandardMaterial({ color: 0x3a2a4a, metalness: 0.95, roughness: 0.2 }), 0, -0.88, -1.4);
  }
  if (n >= 6) {
    // Finished kart: a second glowing pink X on the rear engine cover.
    const x1 = box(0.45, 0.08, 0.05, m(NEON, 1.8), 0, -0.75, 1.12); x1.rotation.z = 0.785;
    const x2 = box(0.45, 0.08, 0.05, m(NEON, 1.8), 0, -0.75, 1.12); x2.rotation.z = -0.785;
  }
  // ---- Pass 3 detail: rivets along the body sides + a soft pink ground
  // glow under the kart so it reads as lit even before the n>=5 underglow.
  for (const sx of [-1, 1]) {
    for (const rz of [-1.9, -1.1, -0.3, 0.4]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), steel);
      rivet.position.set(sx * 0.92, -0.95, rz); g.add(rivet);
    }
  }
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowDisc.rotation.x = -Math.PI / 2; glowDisc.position.set(0, -1.42, -0.6); g.add(glowDisc);
  return g;
}
