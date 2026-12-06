import * as THREE from 'three';
/**
 * Visual cart parts: frame, wheels, lantern, brake, shield, engine (+ sandbox
 * extras via opts.sandboxParts). Returns a Group (front is -Z).
 *
 * BUILD 0.04 — the promo-look cart. The cart is the sleek low race kart from
 * the promo images (cart-workshop.png, the v3 poster), NOT a wagon:
 * tapered low onyx chassis with a sloped nose and curved fenders, chunky
 * off-road tires with glowing pink rim rings, 3 purple crystal octahedrons
 * on the hood, pink-hub steering wheel, lantern orb in a 4-bar cage, pink
 * neon brake lever, two translucent pink shield rings + glowing X on the
 * nose, exposed engine with pink core + twin vertical exhausts with
 * hot-pink tips. Open frame at every stage, Ego always visible in the open
 * bucket seat — no roof, no doors, no armor.
 *
 * Story-mode stages (the six part gates, redefined per the cart plan):
 *   Stage 0 (no parts) — the Phase 1 base cart, raw: tapered chassis,
 *     fenders, chunky pink-rim wheels, crystals, open seat, steering,
 *     ground glow. No lantern light, no lever, no rings, covered engine bay.
 *   Stage 1 (frame, wheels, lantern) — lantern cage + orb + real pink
 *     light; chassis neon piping lights up; polished front deck; wheel
 *     hubs go pink neon and rim rings brighten. (+25 max health, in
 *     upgrades.js — unchanged.)
 *   Stage 2 (brake) — pink neon brake lever + grip, brake line to the
 *     rear axle, brake-glow rings on the rear wheels (flare when braking).
 *   Stage 3 (shield) — two translucent pink rings + glowing X on the nose.
 *   Stage 4 (engine) — exposed engine block, pink core, twin vertical
 *     exhausts with hot-pink tips, brighter underglow, rear X.
 * The count-gated polish tiers (n>=2/3/5/6) are retired: the base cart now
 * IS the polished cart.
 *
 * Sandbox extras (opts.sandboxParts, Nightmare Town only — a separate gate
 * from the story `parts` array, so story and sandbox upgrades never mix):
 *   turbo, underglow, tires, spoiler, headlight, rims, exhaust, shield.
 *
 * Dynamic refs for the scenes that animate the cart are on
 * g.userData.fx: { flames, underglowDisc, shieldRings, shieldX,
 * brakeGlow, lanternLight, headlightBeam }. Materials that glow on
 * ability state carry userData tags (brakeGlow / overdriveGlow /
 * shieldRing / shieldX) so the rail engine can brighten them.
 *
 * Glow rule: ONLY pink neon on the cart. NEON is the fixed xFactor pink —
 * the world's primary/secondary vary per night, so the cart parts use pink
 * in all of them. Cyan is for the world, not the cart.
 *
 * It is built in full whether or not `opts.baseCart` is passed: the quest
 * hub and the third-person rig pass `{ baseCart: true }`, and the rail
 * cockpit calls this WITHOUT baseCart (its own hood/hands are the cart) —
 * all three get the same complete go-kart.
 */
export function buildCartParts(parts = [], P = 0xff007f, Q = 0x00f3ff, opts = {}) {
  const NEON = 0xff007f;
  const g = new THREE.Group(), has = (p) => parts.includes(p);
  const sb = new Set(opts.sandboxParts || []);
  const hasSb = (id) => sb.has(id);
  const m = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15081f, metalness: 0.8, roughness: 0.4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c1426, metalness: 0.85, roughness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.6, roughness: 0.6 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x241028, metalness: 0.4, roughness: 0.7 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9b30ff, emissive: 0x8a2be2, emissiveIntensity: 2.0, metalness: 0.2, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0d0d12, metalness: 0.1, roughness: 0.9 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 1, roughness: 0.15 });
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  const crystal = (x, y, z, s, ry = 0, rz = 0) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), crystalMat); c.position.set(x, y, z); c.rotation.y = ry; c.rotation.z = rz; g.add(c); return c; };
  const fx = { flames: [], underglowDisc: null, shieldRings: [], shieldX: null, brakeGlow: [], lanternLight: null, headlightBeam: null };
  const tag = (mat, key) => { mat.userData[key] = true; return mat; };

  // ---- Tapered floor pan: widest at the rear (~1.7), narrowing toward
  // the nose (~1.2), rounded nose tip. The single biggest silhouette fix:
  // the old cart was a uniform 1.7-wide rectangle. Extruded plan shape.
  const panShape = new THREE.Shape();
  panShape.moveTo(-0.85, 0.75); panShape.lineTo(0.85, 0.75);
  panShape.lineTo(0.6, -1.9);
  panShape.quadraticCurveTo(0, -2.4, -0.6, -1.9);
  panShape.closePath();
  const panGeo = new THREE.ExtrudeGeometry(panShape, { depth: 0.12, bevelEnabled: false });
  const pan = new THREE.Mesh(panGeo, metal);
  pan.rotation.x = Math.PI / 2; // shape Y -> cart Z, extrusion -> cart -Y
  pan.position.y = -1.06;
  g.add(pan);
  // Rounded nose cone (bumper) on the pan tip.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), metal);
  nose.scale.set(0.55, 0.22, 0.3); nose.position.set(0, -1.05, -2.1); g.add(nose);
  // Sloped hood panel: slopes down toward the front (rotation.x < 0 drops
  // the -Z edge), instead of the old flat hood.
  const hood = box(1.15, 0.06, 1.0, metal, 0, -0.92, -1.55); hood.rotation.x = -0.28;
  // Pink neon piping around the nose edge (base look — bold, not hairline).
  const nosePipe = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 24), m(NEON, 1.4));
  nosePipe.rotation.x = Math.PI / 2; nosePipe.scale.set(1, 0.62, 1); nosePipe.position.set(0, -1.0, -2.05); g.add(nosePipe);
  // Under-body cross braces (base look now, was n>=2).
  box(1.6, 0.07, 0.12, dark, 0, -1.28, -1.5); box(1.6, 0.07, 0.12, dark, 0, -1.28, 0.3);
  // Neon underglow plate under the chassis (base look now, was n>=5).
  const underglowMat = m(NEON, has('engine') ? 1.8 : 1.1);
  box(1.5, 0.05, 2.3, underglowMat, 0, -1.38, -0.6);

  // ---- Wheels: chunky off-road tires with glowing pink rim rings are the
  // BASE look now (the old cart gated them behind `wheels` and read as a
  // wagon until then). Wheel line y=-1.4; front axle z=-1.7, rear z=0.5.
  // Wide stance: wheels sit outboard, tucked just under the fenders.
  const WHEELS = [[-1.15, 0.5], [1.15, 0.5], [-1.15, -1.7], [1.15, -1.7]];
  const racing = hasSb('tires');
  const chrome = hasSb('rims');
  for (const [x, z] of WHEELS) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, racing ? 0.36 : 0.34, 16), tireMat);
    tire.rotation.z = Math.PI / 2; tire.position.set(x, -1.4, z); g.add(tire);
    // Tread blocks: chunky off-road (10 blocks) or racing (6 larger,
    // smoother blocks) when the Racing Tires sandbox part is fitted.
    const blocks = racing ? 6 : 10;
    for (let i = 0; i < blocks; i++) {
      const a = (i / blocks) * Math.PI * 2;
      const t = box(racing ? 0.38 : 0.34, 0.06, racing ? 0.2 : 0.14, tireMat, x, -1.4 + Math.cos(a) * 0.42, z + Math.sin(a) * 0.42);
      t.rotation.x = -a;
    }
    // Glowing pink rim ring on the outer face — the single most
    // recognizable feature in the promo images. Brighter once the `wheels`
    // story part is fitted.
    const rimMat = m(NEON, has('wheels') ? 2.2 : 1.2);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 24), rimMat);
    rim.rotation.y = Math.PI / 2; rim.position.set(x + (x < 0 ? -0.18 : 0.18), -1.4, z); g.add(rim);
    // Racing pinstripe ring on the sidewall (sandbox Racing Tires only).
    if (racing) {
      const pin = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 6, 24), m(NEON, 1.4));
      pin.rotation.y = Math.PI / 2; pin.position.set(x + (x < 0 ? -0.19 : 0.19), -1.4, z); g.add(pin);
    }
    // Hub: dark steel at base; pink neon once the `wheels` story part is
    // fitted; polished chrome (with 5 spokes) once the Chrome Rims sandbox
    // part is fitted. The pink rim rings always stay pink.
    if (chrome) {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.38, 10), chromeMat);
      hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
      for (let i = 0; i < 5; i++) {
        const sp = box(0.04, 0.52, 0.09, chromeMat, x + (x < 0 ? -0.2 : 0.2), -1.4, z);
        sp.rotation.x = (i / 5) * Math.PI;
      }
    } else if (has('wheels')) {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 10), m(NEON, 1.8));
      hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
    } else {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 10), steel);
      hub.rotation.z = Math.PI / 2; hub.position.set(x, -1.4, z); g.add(hub);
    }
    // Straight axles, front (z=-1.7) and rear (z=0.5) — once per axle, not per wheel.
    if (x < 0) {
      const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), steel);
      ax.rotation.z = Math.PI / 2; ax.position.set(0, -1.4, z); g.add(ax);
    }
  }
  // Curved fenders arching over all four wheels, with a pink neon pipe
  // tracing each arch line. The second-biggest silhouette fix: they break
  // the flat side wall into wheel shapes.
  for (const [x, z] of WHEELS) {
    // Torus starts in the local XY plane; rotation.y puts the arch in the
    // YZ plane over the wheel, so widening it along the axle (world X) is
    // the LOCAL Z scale (local Z maps to world X after the rotation).
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.1, 8, 20, Math.PI), metal);
    fender.rotation.y = Math.PI / 2; fender.scale.z = 1.7; fender.position.set(x, -1.4, z); g.add(fender);
    const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 6, 20, Math.PI), m(NEON, 1.5));
    pipe.rotation.y = Math.PI / 2; pipe.scale.z = 1.7; pipe.position.set(x + (x < 0 ? -0.05 : 0.05), -1.4, z); g.add(pipe);
  }
  // Dark side skirts with a pink lower edge, between the wheels (base look
  // now, was n>=3). Slightly angled to follow the pan taper.
  for (const sx of [-1, 1]) {
    const skirt = box(0.06, 0.3, 1.3, metal, sx * 0.8, -1.05, -0.55); skirt.rotation.y = -sx * 0.12;
    const edge = box(0.05, 0.04, 1.3, m(NEON, 0.8), sx * 0.83, -1.2, -0.55); edge.rotation.y = -sx * 0.12;
  }

  // ---- Open bucket seat: sunk low between the rear fenders, Ego visible.
  // No roof, no doors, no side panels above the skirt line, no roll cage.
  box(1.0, 0.14, 0.75, seatMat, 0, -0.86, 0.1);
  const back = box(1.0, 0.65, 0.14, seatMat, 0, -0.58, 0.5); back.rotation.x = -0.15;
  box(1.0, 0.05, 0.05, m(NEON, 0.8), 0, -0.27, 0.46);
  for (const sx of [-1, 1]) box(0.12, 0.3, 0.6, seatMat, sx * 0.5, -0.7, 0.1); // bucket bolsters
  // Steering column + wheel with a glowing pink hub (brighter, larger).
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), steel);
  column.position.set(0, -0.62, -1.25); column.rotation.x = 0.6; g.add(column);
  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), dark);
  steer.position.set(0, -0.48, -1.45); steer.rotation.x = -0.5; g.add(steer);
  const steerHub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m(NEON, 1.6));
  steerHub.position.set(0, -0.48, -1.45); g.add(steerHub);
  // Purple crystal cluster on the sloped hood: one large centre crystal,
  // two smaller flanking it, sunk into the hood so they look mounted.
  crystal(0, -0.88, -1.7, 0.18, 0.4, 0.15);
  crystal(-0.28, -0.92, -1.6, 0.11, 0.9, -0.2);
  crystal(0.3, -0.92, -1.6, 0.12, 0.2, 0.25);

  if (has('frame')) {
    // Stage 1 "Assembled": the chassis neon piping lights up + the
    // polished front deck appears. (The tapered pan itself is base.)
    box(0.05, 0.05, 2.7, m(NEON, 0.9), -0.92, -0.82, -0.6);
    box(0.05, 0.05, 2.7, m(NEON, 0.9), 0.92, -0.82, -0.6);
    box(1.5, 0.05, 0.05, m(NEON, 0.9), 0, -0.82, -2.36);
    box(1.7, 0.05, 0.05, m(NEON, 0.9), 0, -0.82, 0.78);
    box(1.7, 0.05, 0.08, m(NEON, 0.6), 0, -0.86, -1.95);
    box(1.7, 0.05, 0.08, m(NEON, 0.6), 0, -0.86, 0.75);
    box(1.15, 0.04, 0.9, new THREE.MeshStandardMaterial({ color: 0x3a2a4a, metalness: 0.95, roughness: 0.2 }), 0, -0.88, -1.5);
  }
  if (has('lantern')) {
    // Stage 1 "Assembled": the lantern cage + glow orb mounts on the nose
    // and its pink light comes on (real point light, throws pink light
    // ahead in the fog). Headlight Orb (sandbox) makes it bigger, brighter,
    // twin-orb, with a visible beam + spotlight.
    const headlight = hasSb('headlight');
    box(0.2, 0.2, 0.2, dark, 0, -1.0, -2.3);
    const orbR = headlight ? 0.19 : 0.13;
    const l = new THREE.Mesh(new THREE.SphereGeometry(orbR, 12, 10), m(NEON, headlight ? 2.2 : 1.4));
    l.position.set(0, -1.0, -2.45); g.add(l);
    if (headlight) {
      const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m(NEON, 2.0));
      l2.position.set(0.24, -1.0, -2.45); g.add(l2);
    }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), dark); bar.position.set(Math.cos(a) * 0.16, -1.0, -2.45 + Math.sin(a) * 0.16); g.add(bar); }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), dark); cap.position.set(0, -0.82, -2.45); g.add(cap);
    const pl = new THREE.PointLight(NEON, headlight ? 14 : 6, headlight ? 22 : 12, 1.5);
    pl.position.set(0, -1.0, -2.45); g.add(pl); fx.lanternLight = pl;
    if (headlight) {
      // Visible pink beam cone ahead of the lantern + a real spotlight.
      const beamMat = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.95, 6, 12, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2; beam.position.set(0, -1.05, -5.4); g.add(beam); fx.headlightBeam = beam;
      const spot = new THREE.SpotLight(NEON, 30, 30, 0.35, 0.5, 1.2);
      spot.position.set(0, -1.0, -2.45);
      const tgt = new THREE.Object3D(); tgt.position.set(0, -1.6, -12); g.add(tgt);
      spot.target = tgt; g.add(spot);
    }
  }
  if (has('brake')) {
    // Stage 2 "Brakes": the pink neon brake lever (longer, brighter) with
    // a dark grip, a thin pink brake line down to the rear axle, and
    // brake-glow rings on the rear wheels that flare when braking.
    box(0.1, 0.8, 0.1, m(NEON, 1.0), 1.0, -0.58, -0.2).rotation.x = -0.5;
    box(0.2, 0.2, 0.2, m(NEON, 1.0), 1.0, -0.24, -0.35);
    const grip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), dark); grip.position.set(1.0, -0.2, -0.38); g.add(grip);
    box(0.03, 0.03, 0.9, m(NEON, 0.9), 1.0, -0.85, 0.15); // brake line
    for (const x of [-1.15, 1.15]) {
      const bgMat = tag(m(NEON, 0.8), 'brakeGlow');
      const bg = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 24), bgMat);
      bg.rotation.y = Math.PI / 2; bg.position.set(x + (x < 0 ? -0.2 : 0.2), -1.4, 0.5); g.add(bg);
      fx.brakeGlow.push(bgMat);
    }
  }
  if (has('shield')) {
    // Stage 3 "Mirror Shield": two translucent pink rings + the glowing
    // pink X emblem on the nose face — the cart gains its face. Shield
    // Booster (sandbox) adds a third, larger, fainter outer ring and a
    // brighter X.
    const booster = hasSb('shield');
    const ringMat1 = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: booster ? 0.7 : 0.55 });
    const ringMat2 = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: booster ? 0.55 : 0.4 });
    tag(ringMat1, 'shieldRing'); tag(ringMat2, 'shieldRing');
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 30), ringMat1); r.position.set(0, -0.2, -2.3); g.add(r);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 8, 30), ringMat2); r2.position.set(0, -0.2, -2.3); g.add(r2);
    fx.shieldRings.push(ringMat1, ringMat2);
    if (booster) {
      const ringMat3 = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.3 });
      tag(ringMat3, 'shieldRing');
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.05, 8, 30), ringMat3); r3.position.set(0, -0.2, -2.3); g.add(r3);
      fx.shieldRings.push(ringMat3);
    }
    const xMat = tag(m(NEON, booster ? 2.4 : 1.8), 'shieldX');
    const x1 = box(0.5, 0.09, 0.05, xMat, 0, -0.98, -2.38); x1.rotation.z = 0.785;
    const x2 = box(0.5, 0.09, 0.05, xMat, 0, -0.98, -2.38); x2.rotation.z = -0.785;
    fx.shieldX = xMat;
  }
  if (has('engine')) {
    // Stage 4 "Overdrive": the rear engine bay opens — exposed dark-metal
    // block, pink face strip + glowing core, cylinder head with pink glow
    // ring, twin vertical exhausts with hot-pink tips, rear X on the
    // engine cover. Turbo Engine (sandbox) adds a turbo housing on top of
    // the block and a larger, brighter core.
    const turbo = hasSb('turbo');
    box(0.9, 0.5, 0.7, metal, 0, -0.75, 0.75);
    box(0.92, 0.08, 0.1, m(NEON, 1.2), 0, -0.6, 0.38);
    box(turbo ? 0.6 : 0.5, turbo ? 0.22 : 0.18, turbo ? 0.45 : 0.4, m(NEON, turbo ? 1.4 : 0.7), 0, -0.42, 0.75);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), dark);
    head.position.set(0, -0.42, 0.75); g.add(head);
    const headGlow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 20), m(NEON, 1.2));
    headGlow.rotation.x = Math.PI / 2; headGlow.position.set(0, -0.28, 0.75); g.add(headGlow);
    if (turbo) {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.35, 12), dark);
      housing.position.set(0, -0.32, 0.75); g.add(housing);
      const hring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), m(NEON, 1.6));
      hring.rotation.x = Math.PI / 2; hring.position.set(0, -0.16, 0.75); g.add(hring);
    }
    // Twin exhaust pipes with hot-pink tips. Exhaust Tips (sandbox) make
    // the tips larger, flared, brighter, and add flame puffs on hard
    // acceleration (also when Turbo is fitted).
    const flared = hasSb('exhaust');
    for (const x of [-0.28, 0.28]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), dark);
      p.position.set(x, -0.4, 1.05); g.add(p);
      const tipMat = tag(m(NEON, flared ? 2.0 : 1.6), 'overdriveGlow');
      const tip = flared
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.12, 10), tipMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), tipMat);
      tip.position.set(x, flared ? -0.02 : -0.05, 1.05); g.add(tip);
      if (flared || turbo) {
        const flameMat = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 8), flameMat);
        flame.position.set(x, 0.22, 1.05); flame.scale.setScalar(0.001); g.add(flame);
        fx.flames.push(flame);
      }
    }
    // Second glowing pink X on the rear engine cover (Stage 4).
    const x1 = box(0.45, 0.08, 0.05, m(NEON, 1.8), 0, -0.75, 1.12); x1.rotation.z = 0.785;
    const x2 = box(0.45, 0.08, 0.05, m(NEON, 1.8), 0, -0.75, 1.12); x2.rotation.z = -0.785;
  } else {
    // Stages 0–3: the rear deck carries a covered engine bay — dark,
    // closed, no pipes yet.
    box(1.4, 0.22, 0.6, dark, 0, -0.98, 0.55);
  }
  if (hasSb('spoiler')) {
    // Spoiler Wing (sandbox): a wide, low, dark wing on two short struts
    // above the engine, pink neon strip along its trailing edge, small pink
    // X on its top face. Low and behind Ego — it never blocks him.
    box(0.08, 0.58, 0.08, dark, -0.6, -0.21, 1.15);
    box(0.08, 0.58, 0.08, dark, 0.6, -0.21, 1.15);
    box(1.6, 0.08, 0.45, metal, 0, 0.12, 1.15);
    box(1.6, 0.06, 0.06, m(NEON, 1.5), 0, 0.12, 1.39);
    const sx1 = box(0.25, 0.04, 0.04, m(NEON, 1.6), 0, 0.17, 1.15); sx1.rotation.y = 0.785;
    const sx2 = box(0.25, 0.04, 0.04, m(NEON, 1.6), 0, 0.17, 1.15); sx2.rotation.y = -0.785;
  }
  // ---- Pass 3 detail: rivets along the body sides + a soft pink ground
  // glow under the kart so it reads as lit even before the underglow.
  // Neon Underglow (sandbox part, or the BUILD 0.06 story reward lit in
  // the Neon Void) makes the glow pool bigger and brighter, and adds a real
  // pink point light under the cart so the track ahead is lit, not just
  // the disc. The two sources never double up — one glow, either way.
  for (const sx of [-1, 1]) {
    for (const rz of [-1.9, -1.1, -0.3, 0.4]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), steel);
      rivet.position.set(sx * 0.92, -0.95, rz); g.add(rivet);
    }
  }
  const glow = hasSb('underglow') || !!opts.storyUnderglow;
  const glowMat = new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: glow ? 0.22 : 0.1, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(glow ? 2.6 : 1.5, 28), glowMat);
  glowDisc.rotation.x = -Math.PI / 2; glowDisc.position.set(0, -1.42, -0.6); g.add(glowDisc);
  fx.underglowDisc = glowMat;
  if (glow) { const gl = new THREE.PointLight(NEON, 4, 8, 1.5); gl.position.set(0, -1.3, -0.6); g.add(gl); fx.underglowLight = gl; }
  g.userData.fx = fx;
  return g;
}
