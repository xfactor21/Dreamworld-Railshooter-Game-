import * as THREE from 'three';
import { TextureFactory } from './textures.js';
import { SpatialAudioEngine } from './audio.js';
import { PostFX } from './postfx.js';

// Walkable 3D mirror hub: pick a world by walking (or tapping) into a mirror.
/** Walkable 3D mirror hallway level picker. levels = {id:{name,primaryColor,secondaryColor,primaryHex,secondaryHex}}; calls cb.onEnter(id). */
export class MirrorHub {
  constructor(container, levels, settings, cb = {}) {
    this.levels = levels; this.settings = settings; this.cb = cb;
    this.devSandbox = !!cb.devSandbox; // dev-only: a return gate to Nightmare Town at the far end
    this.audio = new SpatialAudioEngine(); this.audio.init(); this.audio.isMuted = !!settings.muted;
    this.clock = new THREE.Clock();
    const sc = (this.scene = new THREE.Scene());
    sc.background = new THREE.Color(0x05020a); sc.fog = new THREE.FogExp2(0x05020a, 0.025);
    this.camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.1, 700);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(innerWidth, innerHeight); this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.innerHTML = ''; container.appendChild(this.renderer.domElement);
    this._onResize = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); if (this.fx) this.fx.setSize(innerWidth, innerHeight); };
    addEventListener('resize', this._onResize);

    sc.add(new THREE.AmbientLight(0xffffff, 1.0));
    this.light = new THREE.PointLight(0xff007f, 6, 65, 0); sc.add(this.light);
    const rim = new THREE.DirectionalLight(0x00f3ff, 3.5); rim.position.set(15, 35, 20);
    rim.shadow.mapSize.set(1024, 1024); rim.shadow.camera.left = -30; rim.shadow.camera.right = 30; rim.shadow.camera.top = 30; rim.shadow.camera.bottom = -30; rim.shadow.camera.near = 1; rim.shadow.camera.far = 120; rim.shadow.bias = -0.002;
    sc.add(rim);
    this.fx = new PostFX(this.renderer, this.scene, this.camera, { shadowLight: rim, managePixelRatio: true });

    const n = Object.keys(levels).length; this.zMin = -4 - (n - 1) * 9 - 4;
    const hallLen = 14 - (this.zMin - 10), zMid = (14 + (this.zMin - 10)) / 2;
    const ft = TextureFactory.createRunner(); ft.repeat.set(2, hallLen / 8);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(18, hallLen), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.6, metalness: 0.2 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.z = zMid; this.floor.receiveShadow = true; sc.add(this.floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(18, hallLen), new THREE.MeshStandardMaterial({ color: 0x0a0512, roughness: 0.9, metalness: 0.1 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 9.5, zMid); sc.add(ceil);
    // Ceiling light panels (emissive, alternating) so the ceiling has light with a source.
    for (let z = 10; z >= this.zMin - 10; z -= 10) {
      const pcol = z % 20 === 0 ? 0xff007f : 0x00f3ff;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.4), new THREE.MeshBasicMaterial({ color: pcol }));
      panel.rotation.x = Math.PI / 2; panel.position.set(0, 9.45, z); sc.add(panel);
    }

    for (let z = 10; z >= this.zMin - 10; z -= 5) {
      const col = z % 10 === 0 ? 0xff007f : 0x00f3ff;
      const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.85, metalness: 0.8 });
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 0.4), m); l.position.set(-8.4, 4.75, z);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 0.4), m); r.position.set(8.4, 4.75, z);
      const t = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.35, 0.4), m); t.position.set(0, 9.3, z);
      sc.add(l, r, t);
    }
    // Real walls between the frames (audit A3: the hallway was a black void with floating
    // neon rectangles). Dark panels + a glow strip along the top edge, same 5u rhythm.
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x120a24, roughness: 0.85, metalness: 0.1 });
    for (let z = 7.5; z >= this.zMin - 10; z -= 5) {
      const col = (z - 2.5) % 10 === 0 ? 0xff007f : 0x00f3ff;
      for (const sx of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9.5, 4.7), wallMat); panel.position.set(sx * 8.9, 4.75, z); panel.receiveShadow = true; sc.add(panel);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.7), new THREE.MeshBasicMaterial({ color: col })); strip.position.set(sx * 8.7, 8.8, z); sc.add(strip);
      }
    }

    const specs = Object.keys(levels).map((id, i) => [+id, i % 2 ? 5.4 : -5.4, -4 - i * 9, i % 2 ? -1 : 1]);
    this.lockedIds = new Set(cb.lockedIds || []);
    const bossKindById = { 1: 'automaton', 2: 'leviathan', 3: 'titan', 4: 'seraph' };
    this.portals = specs.map(([id, x, z, side]) => {
      const cfg = levels[id], g = new THREE.Group();
      const locked = this.lockedIds.has(id);
      // Mirror, not vortex: a chrome frame ring around the neon ring, and a
      // silver mirror face with a faint stylized glimpse of the level inside
      // (coaster rail + the level's boss, in theme colours — not a screenshot).
      const frame = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.1, 12, 48), new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 1, roughness: 0.12, emissive: 0x222222, emissiveIntensity: 0.4 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.2, 16, 48), new THREE.MeshStandardMaterial({ color: cfg.primaryColor, emissive: cfg.primaryColor, emissiveIntensity: locked ? 0.15 : 0.9, metalness: 0.9, roughness: 0.1 }));
      const halo = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 12, 36), new THREE.MeshBasicMaterial({ color: cfg.secondaryColor, wireframe: true, transparent: locked, opacity: locked ? 0.25 : 1 }));
      const glass = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), new THREE.MeshBasicMaterial({ map: TextureFactory.createMirrorFace(cfg.primaryHex, cfg.secondaryHex, bossKindById[id] || 'automaton'), side: THREE.DoubleSide, transparent: locked, opacity: locked ? 0.3 : 1 }));
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x18092c, metalness: 0.85, roughness: 0.2 }));
      ped.position.y = -2.45;
      // Level label floating above the mirror (sprite, so it always faces the player).
      // Two lines: "LEVEL n" over the level name. Dropped a touch lower
      // (y 3.40) so the top line clears the pink hallway frame.
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: TextureFactory.createLevelLabel(`LEVEL ${id}`, (cfg.name || '').toUpperCase(), cfg.primaryHex), transparent: true, depthWrite: false }));
      label.scale.set(5.2, 2.03, 1); label.position.set(0, 3.4, 0);
      g.add(frame, ring, halo, glass, ped, label);
      let lockMark = null;
      if (locked) {
        lockMark = new THREE.Group();
        const grey = new THREE.MeshStandardMaterial({ color: 0x888888, emissive: 0x222222, metalness: 0.8, roughness: 0.4 });
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 20, Math.PI), grey); shackle.position.y = 0.28;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.18), grey); body.position.y = -0.05;
        lockMark.add(shackle, body);
        lockMark.position.set(0, -2.05, 0.45);
        g.add(lockMark);
      }
      g.position.set(x, 3.3, z); g.rotation.y = side * Math.PI / 5; sc.add(g);
      // Light pool on the floor under each portal, in the portal's own colour.
      const disc = new THREE.Mesh(new THREE.CircleGeometry(2.9, 24), new THREE.MeshBasicMaterial({ color: cfg.primaryColor, transparent: true, opacity: locked ? 0.06 : 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; disc.position.set(x, 0.06, z); sc.add(disc);
      return { g, glass, halo, ring, id, cfg, locked, lockMark };
    });

    if (this.devSandbox) this._buildSandboxGate(); // dev-only return gate at the far end

    this.pos = new THREE.Vector3(0, 2.3, 9);
    this.yaw = this.tYaw = 0; this.pitch = this.tPitch = 0;
    this.move = { x: 0, y: 0 }; this.keys = {}; this.walkTarget = null; this.sucked = null; this.bob = 0; this.done = false; this.lastPrompt = '';
    // P4: persistent third-person character — proper chibi Ego, the real Ego
    // from gameplay (NOT the old hooded silhouette with a flat pink visor bar):
    // big round head, pink/black horizontally striped beanie, two glowing pink
    // X eyes, small dark body with pink-striped arms/legs and a pink X on the
    // chest. Short and squat. Front is local +Z. Readable from behind too:
    // the beanie bands and limb stripes wrap all the way round, and the back
    // carries a smaller pink X mirroring the chest.
    this.char = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1226, emissive: 0x0d0618, emissiveIntensity: 0.6, roughness: 0.8, metalness: 0.1 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xff007f, emissive: 0xff007f, emissiveIntensity: 1.4, roughness: 0.4 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.9, metalness: 0.05 });
    const pinkGlow = new THREE.MeshBasicMaterial({ color: 0xff007f });
    // One glowing pink X from two crossed thin bars.
    const makeX = (w, t) => {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b1.rotation.z = Math.PI / 4;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b2.rotation.z = -Math.PI / 4;
      g.add(b1, b2); return g;
    };
    const charParts = [shadow];
    // Legs: short dark capsules, each with a pink ring stripe, plus dark shoes.
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.14, 6, 12), dark);
      leg.position.set(sx * 0.14, 0.22, 0); charParts.push(leg);
      const legStripe = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 20), pinkMat);
      legStripe.rotation.x = Math.PI / 2; legStripe.position.set(sx * 0.14, 0.24, 0); charParts.push(legStripe);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), dark);
      shoe.scale.set(1, 0.6, 1.35); shoe.position.set(sx * 0.14, 0.07, 0.04); charParts.push(shoe);
    }
    // Torso: small squashed dark sphere (compact chibi body, not a tall capsule).
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), dark);
    torso.scale.set(1.05, 0.88, 0.85); torso.position.y = 0.6; charParts.push(torso);
    // Pink X on the chest (front) and a smaller one on the back.
    const chestX = makeX(0.24, 0.05); chestX.position.set(0, 0.62, 0.29); charParts.push(chestX);
    const backX = makeX(0.2, 0.045); backX.position.set(0, 0.62, -0.29); backX.rotation.y = Math.PI; charParts.push(backX);
    // Arms: short dark capsules tilted slightly outward, each with a pink ring stripe.
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sx * 0.36, 0.62, 0); arm.rotation.z = sx * -0.18;
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 6, 12), dark); arm.add(limb);
      const armStripe = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 20), pinkMat);
      armStripe.rotation.x = Math.PI / 2; armStripe.position.y = -0.02; arm.add(armStripe);
      charParts.push(arm);
    }
    // Head: big round dark sphere.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), dark);
    head.position.y = 1.12; charParts.push(head);
    // Beanie: alternating pink/black horizontal bands following the head's
    // curve, pink brim ring at the bottom, pink dome cap on top.
    const beanieBands = [
      [1.18, 0.4, 0.425, pinkMat], [1.28, 0.36, 0.4, blackMat],
      [1.38, 0.3, 0.36, pinkMat], [1.47, 0.235, 0.3, blackMat],
    ];
    for (const [y, rTop, rBottom, mat] of beanieBands) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, 0.11, 24), mat);
      band.position.y = y; charParts.push(band);
    }
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 10, 24), pinkMat);
    brim.rotation.x = Math.PI / 2; brim.position.y = 1.14; charParts.push(brim);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pinkMat);
    cap.scale.y = 0.55; cap.position.y = 1.5; charParts.push(cap);
    // Two glowing pink X eyes on the face (real crossed-bar X's, not a visor bar),
    // tilted slightly to hug the curve of the head.
    for (const sx of [-1, 1]) {
      const eye = makeX(0.17, 0.04);
      eye.position.set(sx * 0.16, 1.13, 0.38); eye.rotation.y = sx * 0.35; charParts.push(eye);
    }
    this.char.add(...charParts);
    this.char.position.set(this.pos.x, 0, this.pos.z);
    sc.add(this.char);
    this._bind(); this._loop();
  }
  /** Dev-only return gate to the Nightmare Town sandbox, at the far end of
   * the hallway (z -36.5, past the last mirror). Only built when
   * cb.devSandbox is on — normal players never see it. Walking into it
   * calls cb.onSandbox(); tapping it walks the player there. */
  _buildSandboxGate() {
    const g = new THREE.Group();
    for (const sx of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x1c1426, roughness: 0.5, metalness: 0.5 }));
      post.position.set(sx, 1.7, 0); g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xff007f, emissive: 0xff007f, emissiveIntensity: 0.8, roughness: 0.4 }));
    bar.position.y = 3.4; g.add(bar);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ color: 0xff007f, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    face.position.y = 1.65; g.add(face);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 8, 32), new THREE.MeshBasicMaterial({ color: 0xff007f }));
    ring.position.y = 1.65; g.add(ring);
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.5, 32), new THREE.MeshBasicMaterial({ color: 0xff007f, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.07; g.add(floorRing);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#ff007f'; x.shadowColor = '#ff007f'; x.shadowBlur = 14; x.font = 'bold 56px Georgia, serif';
    x.fillText('SANDBOX', 256, 52);
    x.fillStyle = '#f5f0fa'; x.shadowBlur = 6; x.font = 'italic 26px Georgia, serif';
    x.fillText('Nightmare Town — dev only', 256, 102);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    label.scale.set(6, 1.5, 1); label.position.y = 4.4; g.add(label);
    g.position.set(0, 0, -36.5);
    this.scene.add(g);
    this._sandboxGateGroup = g;
    this._sandboxGateRing = ring;
  }
  setMoveInput(x, y) { this.move.x = x; this.move.y = y; }
  _prompt(t) { if (t !== this.lastPrompt) { this.lastPrompt = t; this.cb.onPrompt && this.cb.onPrompt(t); } }
  _bind() {
    const ray = new THREE.Raycaster(); let drag = false, down = { x: 0, y: 0 }, last = { x: 0, y: 0 };
    this._down = (e) => { if (e.target.closest && e.target.closest('.hud-interactive')) return; drag = true; down = { x: e.clientX, y: e.clientY }; last = { ...down }; };
    this._move = (e) => {
      if (!drag) return;
      const s = this.settings, K = 0.0032 * s.sensitivity;
      this.tYaw += (e.clientX - last.x) * K * (s.invertX ? 1 : -1);
      this.tPitch += (e.clientY - last.y) * K * (s.invertY ? -1 : 1);
      last = { x: e.clientX, y: e.clientY };
    };
    this._up = (e) => {
      if (!drag) return; drag = false;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) return;
      ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), this.camera);
      let h = ray.intersectObjects(this.portals.map((p) => p.g), true);
      if (h.length) {
        let o = h[0].object; while (o.parent && o.parent !== this.scene) o = o.parent;
        const p = this.portals.find((q) => q.g === o);
        if (p && p.locked) { this.cb.onLockedTap && this.cb.onLockedTap(p.id); }
      }
      // Dev-only sandbox gate: tapping it walks the player to it (proximity
      // in the loop then fires the return).
      if (!h.length && this._sandboxGateGroup) {
        const hg = ray.intersectObject(this._sandboxGateGroup, true);
        if (hg.length) { this.walkTarget = new THREE.Vector3(0, this.pos.y, -36.5); return; }
      }
      if (!h.length) h = ray.intersectObject(this.floor);
      if (h.length) { this.walkTarget = h[0].point.clone(); this.walkTarget.y = this.pos.y; }
    };
    this._kd = (e) => { this.keys[e.key.toLowerCase()] = true; };
    this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
    addEventListener('pointerdown', this._down); addEventListener('pointermove', this._move); addEventListener('pointerup', this._up);
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku);
  }
  _loop() {
    const tick = () => {
      this.animId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05), cam = this.camera, k = this.keys;
      this.portals.forEach((p, i) => { p.glass.rotation.z -= (2.4 + i * 0.36) * dt; p.halo.rotation.z += 1.5 * dt; });
      if (this._sandboxGateRing) this._sandboxGateRing.rotation.z += dt * 0.8;
      if (!this.sucked) {
        const sm = 1 - Math.exp(-16 * dt);
        this.tPitch = Math.max(-0.55, Math.min(0.55, this.tPitch));
        this.yaw += (this.tYaw - this.yaw) * sm; this.pitch += (this.tPitch - this.pitch) * sm;
        let f = this.move.y, s = this.move.x;
        if (k.w || k.arrowup) f = 1; if (k.s || k.arrowdown) f = -1; if (k.a || k.arrowleft) s = -1; if (k.d || k.arrowright) s = 1;
        const moving = Math.abs(f) > 0.05 || Math.abs(s) > 0.05; if (moving) this.walkTarget = null;
        const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), right = new THREE.Vector3(Math.cos(this.yaw), 0, Math.sin(this.yaw));
        if (this.walkTarget) {
          const d = this.walkTarget.clone().sub(this.pos); d.y = 0;
          if (d.length() > 0.4) { this.pos.addScaledVector(d.normalize(), 9.6 * dt); this.bob += 10.8 * dt; } else this.walkTarget = null;
        } else {
          this.pos.addScaledVector(fwd, f * 10 * dt); this.pos.addScaledVector(right, s * 7.8 * dt);
          if (moving) this.bob += 12 * dt;
        }
        this.pos.x = Math.max(-6.6, Math.min(6.6, this.pos.x)); this.pos.z = Math.max(this.devSandbox ? -38.5 : this.zMin, Math.min(11, this.pos.z));
        let near = null, min = 999;
        this.portals.forEach((p) => { const d = this.pos.distanceTo(p.g.position); if (d < min) { min = d; near = p; } });
        if (near && min < 6.2) {
          if (near.locked) {
            this._prompt(`MIRROR ${near.id} LOCKED — BEAT NIGHT ${near.id} TO UNLOCK`);
          } else {
            const pull = near.g.position.clone().sub(this.pos); pull.y = 0; this.pos.addScaledVector(pull.normalize(), 2.1 * dt);
            this._prompt(`STEP CLOSER TO ENTER MIRROR ${near.id}: ${near.cfg.name.toUpperCase()}`);
          }
        } else this._prompt('USE JOYSTICK OR TAP ANY MIRROR TO WALK UP & BE SUCKED IN');
        // Dev-only sandbox gate at the far end (after the mirror prompt, so
        // its prompt wins when near): prompt when near, enter on contact.
        if (this._sandboxGateGroup && !this.done) {
          const gd = Math.hypot(this.pos.x, this.pos.z + 36.5);
          if (gd < 3.5) { this.done = true; this.cb.onSandbox && this.cb.onSandbox(); }
          else if (gd < 8) this._prompt('DEV ONLY — SANDBOX GATE: WALK IN TO ENTER NIGHTMARE TOWN');
        }
        if (near && min < 3.6 && !near.locked) { this.sucked = near; this.audio.playPortalWarp(); this._prompt(`VORTEX LOCKED! PULLING xFACTOR INTO ${near.cfg.name.toUpperCase()}!`); }
        // P4: third-person camera — behind the character, looking over their shoulder.
        // Framing note: the plan's 4.2/look-6 setup put the character behind the
        // joystick + prompt panel on portrait phones, so the camera sits a touch
        // further back and lower, aimed at the character, so the figure reads.
        const camFwd = new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const camPos = this.pos.clone().addScaledVector(camFwd, -4.8);
        camPos.y = this.pos.y + 1.6 + Math.sin(this.bob) * 0.08;
        cam.position.copy(camPos);
        const look = this.pos.clone().addScaledVector(camFwd, 2.5);
        look.y = this.pos.y - 0.2 + this.pitch * 4;
        cam.lookAt(look);
        this.light.position.copy(cam.position);
        // character follows the player position and faces the same way
        this.char.position.set(this.pos.x, 0, this.pos.z);
        this.char.rotation.y = Math.PI - this.yaw;
        const walking = moving || !!this.walkTarget;
        this.char.position.y = walking ? Math.abs(Math.sin(this.bob)) * 0.08 : 0;
      } else {
        const t = this.sucked.g.position;
        // P4: character turns to face the portal and shrinks into the vortex
        const dx = t.x - this.char.position.x, dz = t.z - this.char.position.z;
        this.char.rotation.y = Math.atan2(dx, dz);
        this.char.scale.setScalar(Math.max(0.05, 1 - cam.position.distanceTo(t) / 6));
        cam.position.lerp(t, 1 - Math.exp(-8 * dt)); cam.rotation.z += 10 * dt;
        cam.fov = Math.max(28, cam.fov - 80 * dt); cam.updateProjectionMatrix();
        if (!this.done && cam.position.distanceTo(t) < 0.45) { this.done = true; this.cb.onEnter && this.cb.onEnter(this.sucked.id); }
      }
      this.fx.render();
    };
    tick();
  }
  dispose() {
    cancelAnimationFrame(this.animId);
    removeEventListener('resize', this._onResize); removeEventListener('pointerdown', this._down); removeEventListener('pointermove', this._move); removeEventListener('pointerup', this._up);
    removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku);
    if (this.fx) this.fx.dispose();
    this.renderer.dispose(); this.renderer.domElement.remove();
    if (this.audio.ctx) this.audio.ctx.close().catch(() => {});
  }
}
