import * as THREE from 'three';
import { SpatialAudioEngine } from './audio.js';
import { TextureFactory } from './textures.js';
import { Narrator } from './narrator.js';
import { QuestState, mulberry32, placeAround } from './quest.js';
import { buildCartParts } from './cart.js';

const mat = (c, g = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: g, roughness: 0.4, metalness: 0.5 });
const M = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); return x; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Stand-in "Ego" (dark suit, glowing visor and X). Replace with your animated .glb via config.avatar = {build, clips}. Faces +Z. */
export function defaultAvatar(P, Q) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x14081e, roughness: 0.5, metalness: 0.4 });
  g.add(M(new THREE.CylinderGeometry(0.42, 0.5, 1.4, 12), dark, [0, 1.15, 0]), M(new THREE.SphereGeometry(0.4, 14, 12), dark, [0, 2.1, 0]), M(new THREE.BoxGeometry(0.62, 0.14, 0.1), mat(Q, 1.4), [0, 2.12, 0.34]),
    M(new THREE.BoxGeometry(0.1, 0.8, 0.06), mat(P, 1.2), [0, 1.3, 0.5], [0, 0, 0.6]), M(new THREE.BoxGeometry(0.1, 0.8, 0.06), mat(P, 1.2), [0, 1.3, 0.5], [0, 0, -0.6]),
    M(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), dark, [-0.22, 0.45, 0]), M(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), dark, [0.22, 0.45, 0]),
    M(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), dark, [-0.62, 1.2, 0]), M(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), dark, [0.62, 1.2, 0]));
  return g;
}
const ITEMS = {
  gear: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.55, 0.16, 8, 16), mat(P, 0.8))); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(M(new THREE.BoxGeometry(0.2, 0.3, 0.2), mat(Q, 0.8), [Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0], [0, 0, a])); } return g; },
  wheel: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.6, 0.14, 8, 20), mat(P, 0.8)), M(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), mat(Q, 0.9), [0, 0, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 4; i++) g.add(M(new THREE.BoxGeometry(1.15, 0.12, 0.12), mat(Q, 0.8), [0, 0, 0], [0, 0, (i / 4) * Math.PI])); return g; },
  gem: (P) => M(new THREE.OctahedronGeometry(0.6), mat(P, 1)),
  xsign: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(1.5, 0.2, 0.2), mat(Q, 1.5), [0, 0, 0], [0, 0, 0.785]), M(new THREE.BoxGeometry(1.5, 0.2, 0.2), mat(P, 1.5), [0, 0, 0], [0, 0, -0.785])); return g; },
  lamp: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.4, 12, 10), mat(0xffe08a, 1.4)), M(new THREE.CylinderGeometry(0.3, 0.38, 0.4, 10), mat(Q, 0.5), [0, -0.5, 0])); return g; },
  lever: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), mat(Q, 0.7), [0, 0, 0], [0, 0, 0.5]), M(new THREE.SphereGeometry(0.2, 10, 8), mat(P, 1), [-0.3, 0.55, 0])); return g; },
};
const npcDefault = (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.ConeGeometry(0.9, 2.6, 10), new THREE.MeshStandardMaterial({ color: 0x1a0a28, roughness: 0.6 }), [0, 1.3, 0]), M(new THREE.SphereGeometry(0.45, 12, 10), mat(Q, 0.6), [0, 2.9, 0]), M(new THREE.SphereGeometry(0.1, 8, 6), mat(0xffffff, 1.5), [-0.16, 2.95, 0.38]), M(new THREE.SphereGeometry(0.1, 8, 6), mat(0xffffff, 1.5), [0.16, 2.95, 0.38])); return g; };

/**
 * Walkable third-person quest area ("the non-rail part"). Data-driven:
 *   new QuestScene(container, { name, primaryHex, secondaryHex, fogColor, area:{radius,style:'burrow'|'clockwork'|'void'|'monolith'}, seed,
 *     objectives:[{id,type:'collect'|'talk'|'activate'|'reach',label,count?,requires?,item?:{shape|build},npc?:{name,build},at?:[[x,z]]}],
 *     cartParts:[...], avatar?:{build,clips}, story?:StoryScript, settings }, { onState, onDialogue, onComplete })
 * Events: pickup, objective, talk, questComplete, state, dialogue. Controls: joystick via setMoveInput(x,y), drag to turn the camera, tap to walk, WASD.
 */
export class QuestScene {
  constructor(container, config = {}, callbacks = {}) {
    this.cb = callbacks; this.listeners = {}; this.plugins = []; this.timers = []; this.paused = false; this.timeScale = 1; this.finished = false;
    const c = (this.cfg = { name: 'Quest', primaryHex: '#ff007f', secondaryHex: '#00f3ff', fogColor: 0x07020f, objectives: [], seed: 1, settings: { sensitivity: 1 }, cartParts: [], ...config });
    c.area = { radius: 26, style: 'burrow', ...(config.area || {}) };
    c.primaryColor = new THREE.Color(c.primaryHex).getHex(); c.secondaryColor = new THREE.Color(c.secondaryHex).getHex();
    this.audio = new SpatialAudioEngine(); this.audio.init(); this.audio.isMuted = !!(c.settings && c.settings.muted); this.audio.startAmbient();
    this.clock = new THREE.Clock(); this.quest = new QuestState(c.objectives); this.rand = mulberry32(c.seed);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(c.fogColor); this.scene.fog = new THREE.FogExp2(c.fogColor, 0.018);
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 300);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.renderer.setSize(innerWidth, innerHeight); this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.innerHTML = ''; container.appendChild(this.renderer.domElement);
    this._onResize = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); }; addEventListener('resize', this._onResize);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.9)); const sun = new THREE.DirectionalLight(c.secondaryColor, 3); sun.position.set(10, 30, 12); this.scene.add(sun);
    this.glow = new THREE.PointLight(c.primaryColor, 8, 40, 0); this.scene.add(this.glow);
    this.pos = new THREE.Vector3(0, 0, c.area.radius * 0.55); this.yaw = this.targetYaw = 0; this.move = { x: 0, y: 0 }; this.keys = {}; this.walkTarget = null; this.lastState = 0; this.lastLocked = 0; this.shakeT = 0;
    this._buildArea(); this._buildProps(); this._buildAvatar(); this._bind(); this._loop();
    if (c.story) this.use(new Narrator(c.story));
  }
  // ---- emitter / narrator-compatible surface
  on(evt, fn) { (this.listeners[evt] || (this.listeners[evt] = [])).push(fn); return () => this.off(evt, fn); }
  off(evt, fn) { this.listeners[evt] = (this.listeners[evt] || []).filter((f) => f !== fn); }
  _emit(evt, d) { (this.listeners[evt] || []).forEach((f) => f(d, this)); }
  use(p) { if (typeof p === 'function') { p(this); return this; } this.plugins.push(p); if (p.install) p.install(this); return this; }
  pause() { this.paused = true; } resume() { this.paused = false; } setTimeScale(s) { this.timeScale = Math.max(0, s); } _emitHud() {}
  shake(p = 0.5) { this.shakeT = p; }
  focus(target, seconds = 3) { const o = target === 'cart' ? this.cart : target && target.isObject3D ? target : null, pos = o ? o.position.clone() : Array.isArray(target) ? new THREE.Vector3(...target) : null; if (pos) { this.focusPos = pos; this.focusUntil = performance.now() / 1000 + seconds; } }
  setMoveInput(x, y) { this.move.x = x; this.move.y = y; }
  setCartParts(parts) { this.cfg.cartParts = parts; this._rebuildCart(); }
  // ---- world
  _buildArea() {
    const R = this.cfg.area.radius, st = this.cfg.area.style, c = this.cfg, tex = (st === 'burrow' || st === 'clockwork') ? TextureFactory.createMarbleChecker('#08030f', c.primaryHex, c.secondaryHex) : TextureFactory.createTechGrid('#030710', c.primaryHex, c.secondaryHex);
    tex.repeat.set(R / 6, R / 6);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 6, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.6 })); ground.rotation.x = -Math.PI / 2; this.scene.add(ground); this.ground = ground;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 4, R + 4, 14, 40, 1, true), new THREE.MeshBasicMaterial({ color: c.fogColor, side: THREE.BackSide })); wall.position.y = 7; this.scene.add(wall);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, h = 6 + this.rand() * 7, col = i % 2 ? c.primaryColor : c.secondaryColor; this.scene.add(M(new THREE.BoxGeometry(0.5, h, 0.5), mat(col, 0.7), [Math.cos(a) * (R + 2), h / 2, Math.sin(a) * (R + 2)])); }
    for (let i = 0; i < 46; i++) {
      const a = this.rand() * Math.PI * 2, r = 5 + this.rand() * (R - 3), x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.6 + this.rand() * 1.4; let o;
      if (st === 'burrow') o = i % 3 === 0 ? M(new THREE.CylinderGeometry(0.2 * s, 0.5 * s, 4 * s, 7), new THREE.MeshStandardMaterial({ color: 0x2a1236, roughness: 0.8 }), [x, 2 * s, z], [0.12, 0, 0.1]) : i % 3 === 1 ? (() => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 1.2 * s, 6), mat(0xffffff, 0.3), [0, 0.6 * s, 0]), M(new THREE.ConeGeometry(0.8 * s, 0.7 * s, 10), mat(c.primaryColor, 0.7), [0, 1.4 * s, 0])); g.position.set(x, 0, z); return g; })() : M(new THREE.BoxGeometry(1.4 * s, 2 * s, 0.06), mat(i % 2 ? c.primaryColor : c.secondaryColor, 0.5), [x, 1.4 + this.rand() * 2, z], [0.2, this.rand() * 6, 0.1]);
      else if (st === 'clockwork') o = M(new THREE.TorusGeometry(1.2 * s, 0.25 * s, 6, 14), mat(c.primaryColor, 0.5), [x, 1.2 * s, z], [Math.PI / 2 * this.rand(), this.rand() * 3, 0]);
      else if (st === 'monolith') o = M(new THREE.BoxGeometry(1.2 * s, 5 * s, 1.2 * s), new THREE.MeshStandardMaterial({ color: 0x12041f, roughness: 0.3, metalness: 0.8 }), [x, 2.5 * s, z]);
      else o = M(new THREE.OctahedronGeometry(0.9 * s), mat(i % 2 ? c.primaryColor : c.secondaryColor, 0.8), [x, 1 + this.rand() * 3, z]);
      this.scene.add(o);
    }
    this.cart = new THREE.Group(); this.cart.position.set(0, 0, 0); this.scene.add(this.cart); this._rebuildCart();
  }
  _rebuildCart() {
    this.cart.clear(); const c = this.cfg, base = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.2, 24), mat(c.secondaryColor, 0.35)); base.position.y = 0.1; this.cart.add(base);
    const parts = buildCartParts(c.cartParts, c.primaryColor, c.secondaryColor); parts.scale.setScalar(1.5); parts.position.y = 1.9; this.cart.add(parts);
    const post = M(new THREE.CylinderGeometry(0.06, 0.06, 7, 6), new THREE.MeshBasicMaterial({ color: c.secondaryColor, transparent: true, opacity: 0.35 }), [0, 3.5, 0]); this.cart.add(post);
  }
  _buildProps() {
    const c = this.cfg, R = c.area.radius, P = c.primaryColor, Q = c.secondaryColor; this.props = [];
    c.objectives.forEach((o, oi) => {
      const n = o.type === 'collect' ? o.count || 1 : 1, spots = (o.at && o.at.length ? o.at.map(([x, z]) => ({ x, z })) : placeAround(n, R, this.rand, 8));
      for (let k = 0; k < n; k++) {
        const s = spots[k % spots.length]; let obj, r = 3.0;
        if (o.type === 'collect') { const it = o.item || {}; obj = it.build ? it.build(P, Q) : (ITEMS[it.shape || 'gem'] || ITEMS.gem)(P, Q); obj.position.set(s.x, 1.6, s.z); }
        else if (o.type === 'talk') { obj = (o.npc && o.npc.build ? o.npc.build(P, Q) : npcDefault(P, Q)); obj.position.set(s.x, 0, s.z); r = 3.6; }
        else if (o.type === 'activate') { obj = new THREE.Group(); obj.add(M(new THREE.CylinderGeometry(0.7, 0.9, 1, 12), new THREE.MeshStandardMaterial({ color: 0x1a0a28 }), [0, 0.5, 0]), M(new THREE.SphereGeometry(0.4, 12, 10), mat(P, 1.2), [0, 1.3, 0])); obj.position.set(s.x, 0, s.z); r = 2.8; }
        else { obj = new THREE.Group(); obj.add(M(new THREE.TorusGeometry(2.6, 0.12, 8, 30), mat(Q, 1), [0, 0.15, 0], [Math.PI / 2, 0, 0])); obj.position.set(s.x, 0, s.z); r = 2.8; }
        if (o.type === 'collect' || o.type === 'activate') obj.scale.setScalar(2); // P6: pick-up props ×2
        const beam = M(new THREE.CylinderGeometry(0.22, 0.22, 30, 6), new THREE.MeshBasicMaterial({ color: o.type === 'talk' ? Q : P, transparent: true, opacity: 0.55 }), [0, 14, 0]); obj.add(beam);
        let ring = null;
        if (o.type !== 'reach') { // reach already has its own floor torus
          ring = M(new THREE.RingGeometry(1.3, 1.6, 32), new THREE.MeshBasicMaterial({ color: o.type === 'talk' ? Q : P, transparent: true, opacity: 0.5, side: THREE.DoubleSide }), [s.x, 0.06, s.z], [-Math.PI / 2, 0, 0]);
          this.scene.add(ring);
        }
        this.scene.add(obj); this.props.push({ obj, o, r, taken: false, baseY: obj.position.y, ph: this.rand() * 6, idx: oi, ring });
      }
    });
  }
  _buildAvatar() {
    const c = this.cfg, a = c.avatar && c.avatar.build ? c.avatar.build(c.primaryColor, c.secondaryColor) : defaultAvatar(c.primaryColor, c.secondaryColor);
    this._standin = (c.avatar && c.avatar.build) ? null : a;
    this.avatar = new THREE.Group(); this.avatar.add(a); this.scene.add(this.avatar); this.avatar.position.copy(this.pos);
    this.avatarRig = null;
    if (c.avatar && c.avatar.clips && c.avatar.clips.length) {
      const cl = c.avatar.clips; this.mixer = new THREE.AnimationMixer(a);
      const pick = (re) => cl.find((x) => re.test(x.name)); this.acts = { idle: this.mixer.clipAction(pick(/idle|stand|breath/i) || cl[0]) }; const w = pick(/walk|run|jog/i); if (w) this.acts.walk = this.mixer.clipAction(w);
      this.acts.idle.play(); this.cur = 'idle';
    }
  }
  /** Hot-swap the hub avatar to a loaded rig (e.g. the xFactor GLB). The
   * previous avatar's geometries are disposed; a disposed rig is refused so
   * a stale async load can never put a dead model on screen. Returns true
   * when the swap happened. The stand-in stays if rig is null/disposed. */
  setAvatar(rig) {
    if (!rig || !rig.group || rig.disposed) return false;
    const old = this.avatarRig;
    this.avatar.clear();
    if (old && old !== rig) { try { old.dispose(); } catch (e) {} }
    else if (!old) {
      // Stand-in teardown: dispose its procedural geometries/materials.
      this._disposeObject(this._standin);
    }
    this.avatar.add(rig.group);
    this.avatarRig = rig;
    return true;
  }
  _disposeObject(o) {
    if (!o) return;
    o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  _bind() {
    const ray = new THREE.Raycaster(); let drag = false, down = { x: 0, y: 0 }, last = { x: 0, y: 0 };
    this._down = (e) => { if (e.target.closest && e.target.closest('.hud-interactive')) return; drag = true; down = { x: e.clientX, y: e.clientY }; last = { ...down }; this.audio.init(); };
    this._move = (e) => { if (!drag) return; this.targetYaw -= (e.clientX - last.x) * 0.006 * ((this.cfg.settings && this.cfg.settings.sensitivity) || 1); last = { x: e.clientX, y: e.clientY }; };
    this._up = (e) => { if (!drag) return; drag = false; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) return; ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), this.camera); const h = ray.intersectObject(this.ground); if (h.length) this.walkTarget = h[0].point.clone(); };
    this._kd = (e) => { this.keys[e.key.toLowerCase()] = true; }; this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
    addEventListener('pointerdown', this._down); addEventListener('pointermove', this._move); addEventListener('pointerup', this._up); addEventListener('keydown', this._kd); addEventListener('keyup', this._ku);
  }
  _trigger(p) {
    const o = p.o, q = this.quest.get(o.id);
    if (!q || q.done) return;
    if (!this.quest.isActive(q)) { const now = performance.now(); if (now - this.lastLocked > 6000) { this.lastLocked = now; this._emit('locked', { id: o.id }); } return; }
    const r = this.quest.progress(o.id); if (!r) return;
    if (o.type === 'collect') { p.taken = true; p.obj.visible = false; this._emit('pickup', { item: o.id, objective: o.id, count: r.progress }); this.audio.playPickup(); }
    else if (o.type === 'talk') { p.taken = true; this._emit('talk', { npc: o.id }); this.audio.playPickup(); }
    else { p.taken = true; this._emit('activate', { id: o.id }); this.audio.playPickup(); }
    if (p.ring) p.ring.visible = false;
    if (r.justDone) { this._emit('objective', { id: o.id }); this.audio.playChime(); }
    if (this.quest.complete && !this.finished) {
      this.finished = true; this._emit('questComplete', {}); this.focus('cart', 3); this.audio.playChime();
      this.timers.push(setTimeout(() => this.cb.onComplete && this.cb.onComplete({ objectives: this.quest.view() }), 2600));
    }
  }
  _loop() {
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      if (this.paused) { this.clock.getDelta(); this.renderer.render(this.scene, this.camera); return; }
      const dt = Math.min(this.clock.getDelta(), 0.05) * this.timeScale, now = performance.now() / 1000, el = this.clock.elapsedTime, k = this.keys, R = this.cfg.area.radius;
      this.yaw += wrap(this.targetYaw - this.yaw) * (1 - Math.exp(-10 * dt));
      let f = this.move.y, s = this.move.x; if (k.w || k.arrowup) f = 1; if (k.s || k.arrowdown) f = -1; if (k.a || k.arrowleft) s = -1; if (k.d || k.arrowright) s = 1;
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), dir = new THREE.Vector3().addScaledVector(fwd, f).addScaledVector(right, s);
      if (dir.lengthSq() > 0.01) this.walkTarget = null;
      else if (this.walkTarget) { const d = this.walkTarget.clone().sub(this.pos); d.y = 0; if (d.length() > 0.5) dir.copy(d.normalize()); else this.walkTarget = null; }
      const moving = dir.lengthSq() > 0.01 && !this.finished;
      if (moving) { dir.normalize(); this.pos.addScaledVector(dir, 7 * dt); const rr = Math.hypot(this.pos.x, this.pos.z); if (rr > R - 1.5) this.pos.multiplyScalar((R - 1.5) / rr); this.avatar.rotation.y += wrap(Math.atan2(dir.x, dir.z) - this.avatar.rotation.y) * (1 - Math.exp(-14 * dt)); }
      this.avatar.position.copy(this.pos);
      if (this.avatarRig) {
        const yawRate = (this.yaw - (this._prevYaw ?? this.yaw)) / Math.max(dt, 1e-3); this._prevYaw = this.yaw;
        this.avatarRig.update(dt, { time: el, moving, speed: moving ? 1 : 0, turnRate: THREE.MathUtils.clamp(yawRate, -2, 2) });
      } else if (this.mixer) { this.mixer.update(dt); const want = moving && this.acts.walk ? 'walk' : 'idle'; if (want !== this.cur) { this.acts[this.cur].fadeOut(0.2); this.acts[want].reset().fadeIn(0.2).play(); this.cur = want; } } else this.avatar.position.y = moving ? Math.abs(Math.sin(el * 11)) * 0.12 : 0;
      this.props.forEach((p) => { if (p.taken) return; p.obj.rotation.y += dt * 1.2; if (p.o.type === 'collect') p.obj.position.y = p.baseY + Math.sin(el * 2 + p.ph) * 0.25; if (p.o.type === 'talk') p.obj.lookAt(this.pos.x, p.obj.position.y, this.pos.z); if (p.ring) { p.ring.scale.setScalar(1 + Math.sin(el * 2 + p.ph) * 0.12); p.ring.material.opacity = 0.35 + Math.sin(el * 2 + p.ph) * 0.15; } if (Math.hypot(p.obj.position.x - this.pos.x, p.obj.position.z - this.pos.z) < p.r) this._trigger(p); });
      const D = 8, H = 4.6, cx = this.pos.x + Math.sin(this.yaw) * D, cz = this.pos.z + Math.cos(this.yaw) * D;
      this.camera.position.lerp(new THREE.Vector3(cx, H, cz), 1 - Math.exp(-8 * dt));
      if (this.shakeT > 0) { this.camera.position.x += (Math.random() - 0.5) * this.shakeT * 0.4; this.shakeT = Math.max(0, this.shakeT - dt * 2); }
      const look = this.focusUntil && now < this.focusUntil ? this.focusPos : this.pos.clone().add(new THREE.Vector3(0, 1.6, 0)); this._look = this._look || look.clone(); this._look.lerp(look, 1 - Math.exp(-5 * dt)); this.camera.lookAt(this._look);
      this.glow.position.set(this.pos.x, 4, this.pos.z); this.audio.updateListener(this.camera);
      this.lastState += dt; if (this.lastState >= 0.1) { this.lastState = 0; this._emitState(); }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
  _emitState() {
    let best = null, bd = 1e9;
    this.props.forEach((p) => { if (p.taken) return; const q = this.quest.get(p.o.id); if (!q || q.optional || !this.quest.isActive(q)) return; const d = Math.hypot(p.obj.position.x - this.pos.x, p.obj.position.z - this.pos.z); if (d < bd) { bd = d; best = p; } });
    const target = best ? { dyaw: wrap(Math.atan2(-(best.obj.position.x - this.pos.x), -(best.obj.position.z - this.pos.z)) - this.yaw), dpitch: 0, dist: Math.round(bd), id: best.o.id, label: best.o.label } : null;
    const state = { name: this.cfg.name, objectives: this.quest.view(), remaining: this.quest.remaining, target, complete: this.quest.complete };
    if (this.cb.onState) this.cb.onState(state); this._emit('state', state);
  }
  /** Debug/skip: finish every objective now. */
  skip() { this.quest.list.forEach((o) => { o.progress = o.count; o.done = true; }); this._emitState(); if (!this.finished) { this.finished = true; this._emit('questComplete', {}); this.timers.push(setTimeout(() => this.cb.onComplete && this.cb.onComplete({ objectives: this.quest.view(), skipped: true }), 300)); } }
  dispose() {
    cancelAnimationFrame(this.raf); this.timers.forEach(clearTimeout); this.plugins.forEach((p) => p.dispose && p.dispose(this));
    removeEventListener('resize', this._onResize); removeEventListener('pointerdown', this._down); removeEventListener('pointermove', this._move); removeEventListener('pointerup', this._up); removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku);
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { ['map'].forEach((k) => m[k] && m[k].dispose()); m.dispose(); }); });
    this.renderer.dispose(); this.renderer.domElement.remove(); if (this.audio.ctx) this.audio.ctx.close().catch(() => {});
  }
}
