// Nightmare Town — hidden dev-mode sandbox world (Dec 5, 2026).
//
// A free-roam driving world built directly into the Dream Engine (Three.js):
// the workshop go-kart + Ego drive around a ~400m nightmare town, race the
// outer track ring, walk/drive through 4 bidirectional portals to REAL
// destinations, and collect 8 hidden cart parts.
//
// DEV-MODE ONLY. Nothing here is reachable when dev mode is off: the App
// only constructs this scene from the dev panel, and the return gates in
// Dream Central / the Mirror Hub are only built when devSandbox is on.
// Parts + guide state live under a SEPARATE dev key
// ('dreamworld-sandbox-dev-v1') — the main save ('dreamworld-save-v1') is
// never touched.
//
// NO AI anywhere in this file. No network, no models, no keys.
import * as THREE from 'three';
import { SpatialAudioEngine } from './audio.js';
import { buildCartParts } from './cart.js';
import { PostFX } from './postfx.js';

export const SANDBOX_DEV_KEY = 'dreamworld-sandbox-dev-v1';
export function loadSandboxDev() {
  try {
    const raw = localStorage.getItem(SANDBOX_DEV_KEY);
    if (!raw) return { parts: [], equipped: [], guideDismissed: false, coins: [], wishes: 0 };
    const d = JSON.parse(raw);
    // BUILD 0.05: `equipped` = parts fitted in the Dream Central cart
    // builder (a subset of found `parts`). Intersected with found on load
    // so a stale entry can never equip a part that was cleared or never
    // found. Lives under the dev key only — never the main save.
    const parts = Array.isArray(d.parts) ? d.parts : [];
    const equipped = (Array.isArray(d.equipped) ? d.equipped : []).filter((id) => parts.includes(id));
    const coins = (Array.isArray(d.coins) ? d.coins : []).filter((id) => typeof id === 'string');
    return { parts, equipped, guideDismissed: !!d.guideDismissed, coins, wishes: Number.isFinite(d.wishes) ? d.wishes : 0 };
  } catch { return { parts: [], equipped: [], guideDismissed: false, coins: [], wishes: 0 }; }
}
export function saveSandboxDev(d) {
  try { localStorage.setItem(SANDBOX_DEV_KEY, JSON.stringify(d)); } catch { /* ignore */ }
}

// Palette (reference sheet): brand pink #FF2E9A, dark purple #2A0E4A,
// onyx #0D0618, neon cyan #19E3E3, pearl #F5F0FA, royal gold #E8B84B,
// warm amber #FFB347, crystal violet #7B2FBE.
const PINK = 0xff2e9a, PINK_DK = 0xff007f, PURPLE = 0x2a0e4a, ONYX = 0x0d0618;
const CYAN = 0x19e3e3, PEARL = 0xf5f0fa, GOLD = 0xe8b84b, AMBER = 0xffb347, VIOLET = 0x7b2fbe;

const WORLD_R = 200;          // ~400m across
const TRACK_R = 185;          // outer racing ring centreline
const TRACK_HALF = 4.5;       // track is ~9m wide

const mat = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.45, metalness: 0.5 });
const dark = (c = 0x15081f, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.3 });
const M = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); return x; };

/** Canvas texture: a black playing card with a glowing pink X. */
function makeXCardTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 192;
  const x = cv.getContext('2d');
  x.fillStyle = '#0d0618'; x.fillRect(0, 0, 128, 192);
  x.strokeStyle = '#ff2e9a'; x.lineWidth = 4; x.strokeRect(6, 6, 116, 180);
  x.strokeStyle = '#ff2e9a'; x.lineWidth = 10; x.lineCap = 'round';
  x.shadowColor = '#ff2e9a'; x.shadowBlur = 14;
  x.beginPath(); x.moveTo(44, 66); x.lineTo(84, 106); x.moveTo(84, 66); x.lineTo(44, 106); x.stroke();
  x.shadowBlur = 0; x.fillStyle = '#f5f0fa'; x.font = 'bold 20px Georgia, serif'; x.textAlign = 'center';
  x.fillText('X', 64, 150);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
/** Canvas texture for a floating label sprite (portal names, reserved signs). */
function makeLabelTexture(text, sub, colorHex) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const x = cv.getContext('2d');
  x.clearRect(0, 0, 512, 160);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = colorHex; x.shadowColor = colorHex; x.shadowBlur = 16;
  x.font = 'bold 52px Georgia, serif';
  x.fillText(text, 256, 62);
  if (sub) { x.shadowBlur = 6; x.fillStyle = '#f5f0fa'; x.font = 'italic 28px Georgia, serif'; x.fillText(sub, 256, 122); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function makeLabelSprite(text, sub, colorHex, scale = [7, 2.2]) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture(text, sub, colorHex), transparent: true, depthWrite: false }));
  s.scale.set(scale[0], scale[1], 1); return s;
}

/** The four portals. Positions: -Z is north. Tavern sits in the south plaza;
 * the other three sit just inside the outer track ring. */
export const SANDBOX_PORTALS = [
  { id: 'tavern', label: 'TAVERN', sub: 'Dream Central', color: AMBER, hex: '#ffb347', pos: [0, 95] },
  { id: 'nextnight', label: 'NEXT NIGHT', sub: 'the next level', color: CYAN, hex: '#19e3e3', pos: [0, -172] },
  { id: 'mirror', label: 'MIRROR', sub: 'Mirror Hub', color: PEARL, hex: '#f5f0fa', pos: [172, 0] },
  { id: 'realworld', label: 'REAL WORLD', sub: 'placeholder — win to unlock', color: 0xffffff, hex: '#ffffff', pos: [-172, 0] },
];

/** The 8 hidden parts (map numbers in the reference sheet). */
export const SANDBOX_PARTS = [
  { id: 'turbo', name: 'Turbo Engine', desc: 'More top speed on the track', pos: [0, -44], y: 1.6 },
  { id: 'underglow', name: 'Neon Underglow', desc: 'Glow + a small speed shimmer', pos: [-150, 5], y: 1.6 },
  { id: 'tires', name: 'Racing Tires', desc: 'Better grip, tighter drift', pos: [14, -140], y: 1.6 },
  { id: 'spoiler', name: 'Spoiler Wing', desc: 'Downforce, steadier at speed', pos: [62, -10], y: 3.2 },
  { id: 'headlight', name: 'Headlight Orb', desc: 'Brighter light, see further in fog', pos: [45, 41], y: 1.6 },
  { id: 'rims', name: 'Chrome Rims', desc: 'Style + a little handling', pos: [7, 103], y: 1.6 },
  { id: 'exhaust', name: 'Exhaust Tips', desc: 'More acceleration off the line', pos: [0, -185], y: 1.6 },
  { id: 'shield', name: 'Shield Booster', desc: 'Stronger shield, longer boost', pos: [-146, 0], y: 1.6 },
];
/** Reserved spots for parts 9 and 10 (marked, empty). */
const RESERVED_SPOTS = [
  { label: 'RESERVED', sub: 'part 9 — hollow tree', pos: [140, 90] },
  { label: 'RESERVED', sub: 'part 10 — the well', pos: [-130, -85] },
];

/** BUILD 0.08 — Chaos Coin clusters: 10 clusters x 5 coins = 50 coins,
 * scattered at named spots so the town has something to hunt besides the
 * 8 parts. Coins persist under the dev key (separate from the main save);
 * the wishing well spends one. Cluster names show in the +5 toast. */
const COIN_CLUSTERS = [
  { name: 'Plaza NE corner', pos: [16, -16] },
  { name: 'Plaza SW corner', pos: [-16, 16] },
  { name: 'Mushroom Grove', pos: [132, 0] },
  { name: 'Cart Graveyard', pos: [-30, -120] },
  { name: 'North Curve', pos: [12, -178] },
  { name: 'Broken Bridge', pos: [-120, 8] },
  { name: 'Hollow Tree', pos: [140, 90] },
  { name: 'The Well', pos: [-130, -85] },
  { name: 'Card Shop Alley', pos: [45, 48] },
  { name: 'South Straight', pos: [30, 178] },
];

/** BUILD 0.08 — simple interactives: approach + press E (or the INTERACT
 * button). Each is one small cause-and-effect, no quest system. */
const FORTUNES = [
  'The card shows the X — good luck, apparently.',
  'The card shows a moon — the next night will be long.',
  'The card shows a star — something is watching. Nicely.',
  'The card shows a key — it opens nothing here. Yet.',
];
const WISH_LINES = [
  'You wish for a faster cart.',
  'You wish for more coins.',
  'The well glints. Something is listening.',
  'You wish the town was bigger. It might be, one day.',
];

/** Small part silhouettes — each reads apart at a glance. */
function buildPartShape(id) {
  const g = new THREE.Group();
  const pink = mat(PINK_DK, 1.2), steel = dark(0x2a2f3a, 0.4), chrome = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 1, roughness: 0.15 });
  if (id === 'turbo') {
    g.add(M(new THREE.BoxGeometry(0.9, 0.5, 0.7), steel, [0, 0, 0]), M(new THREE.BoxGeometry(0.5, 0.18, 0.4), pink, [0, 0.3, 0]));
    for (const sx of [-0.28, 0.28]) g.add(M(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), steel, [sx, 0.4, 0.2]), M(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), pink, [sx, 0.66, 0.2]));
  } else if (id === 'underglow') {
    g.add(M(new THREE.TorusGeometry(0.6, 0.09, 8, 28), pink, [0, 0, 0], [Math.PI / 2, 0, 0]));
    g.add(M(new THREE.TorusGeometry(0.35, 0.06, 8, 24), mat(CYAN, 1.2), [0, 0, 0], [Math.PI / 2, 0, 0]));
  } else if (id === 'tires') {
    const t = M(new THREE.TorusGeometry(0.55, 0.24, 10, 24), dark(0x0d0d12, 0.9), [0, 0, 0]);
    g.add(t, M(new THREE.TorusGeometry(0.32, 0.04, 6, 24), pink, [0, 0, 0.2]), M(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10), pink, [0, 0, 0], [Math.PI / 2, 0, 0]));
  } else if (id === 'spoiler') {
    const w = M(new THREE.BoxGeometry(1.5, 0.08, 0.45), dark(0x1c1426, 0.35), [0, 0.25, 0]);
    g.add(w, M(new THREE.BoxGeometry(1.5, 0.06, 0.06), pink, [0, 0.25, -0.24]));
    g.add(M(new THREE.BoxGeometry(0.08, 0.35, 0.4), steel, [-0.6, 0.05, 0]), M(new THREE.BoxGeometry(0.08, 0.35, 0.4), steel, [0.6, 0.05, 0]));
  } else if (id === 'headlight') {
    g.add(M(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe08a, emissiveIntensity: 2.2, roughness: 0.2 })));
    g.add(M(new THREE.TorusGeometry(0.45, 0.05, 8, 24), chrome, [0, 0, 0]));
  } else if (id === 'rims') {
    g.add(M(new THREE.TorusGeometry(0.55, 0.1, 8, 28), chrome, [0, 0, 0]));
    for (let i = 0; i < 5; i++) g.add(M(new THREE.BoxGeometry(1.0, 0.09, 0.09), chrome, [0, 0, 0], [0, 0, (i / 5) * Math.PI]));
    g.add(M(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10), pink, [0, 0, 0], [Math.PI / 2, 0, 0]));
  } else if (id === 'exhaust') {
    for (const sx of [-0.22, 0.22]) g.add(M(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 10), steel, [sx, 0, 0]), M(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), pink, [sx, 0.38, 0]));
  } else { // shield
    const r1 = M(new THREE.TorusGeometry(0.7, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.7 }));
    const r2 = M(new THREE.TorusGeometry(0.5, 0.04, 8, 28), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.5 }));
    const x1 = M(new THREE.BoxGeometry(0.5, 0.09, 0.05), pink, [0, 0, 0.05], [0, 0, 0.785]);
    const x2 = M(new THREE.BoxGeometry(0.5, 0.09, 0.05), pink, [0, 0, 0.05], [0, 0, -0.785]);
    g.add(r1, r2, x1, x2);
  }
  return g;
}

/** Seated chibi Ego driving the kart (same look as the Mirror Hub figure:
 * pink/black striped beanie, glowing pink X eyes, dark outfit with pink
 * stripes, pink X on the chest). Built in cart-local space: front is -Z,
 * seat top is around y -0.7. */
function buildSeatedEgo() {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1226, emissive: 0x0d0618, emissiveIntensity: 0.6, roughness: 0.8 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: PINK_DK, emissive: PINK_DK, emissiveIntensity: 1.4, roughness: 0.4 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.9 });
  const pinkGlow = new THREE.MeshBasicMaterial({ color: PINK_DK });
  const makeX = (w, t) => {
    const xg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b1.rotation.z = Math.PI / 4;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b2.rotation.z = -Math.PI / 4;
    xg.add(b1, b2); return xg;
  };
  // Legs: bent forward toward the pedals.
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 12), darkMat);
    leg.position.set(sx * 0.13, -0.08, -0.3); leg.rotation.x = -1.15; g.add(leg);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 20), pinkMat);
    stripe.rotation.x = Math.PI / 2; stripe.position.set(sx * 0.13, -0.14, -0.42); g.add(stripe);
  }
  // Torso + chest X.
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), darkMat);
  torso.scale.set(1.05, 0.9, 0.85); torso.position.set(0, 0.28, 0); g.add(torso);
  const chestX = makeX(0.22, 0.045); chestX.position.set(0, 0.3, 0.25); g.add(chestX);
  // Arms reaching forward to the steering wheel.
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 6, 12), darkMat);
    arm.position.set(sx * 0.2, 0.3, -0.42); arm.rotation.x = -1.25; g.add(arm);
  }
  // Head + striped beanie + glowing X eyes.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), darkMat);
  head.position.set(0, 0.72, 0); g.add(head);
  const bands = [
    [0.78, 0.34, 0.36, pinkMat], [0.86, 0.31, 0.34, blackMat],
    [0.94, 0.27, 0.31, pinkMat], [1.01, 0.22, 0.27, blackMat],
  ];
  for (const [y, rT, rB, m] of bands) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, 0.09, 24), m);
    band.position.y = y; g.add(band);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pinkMat);
  cap.scale.y = 0.55; cap.position.y = 1.03; g.add(cap);
  for (const sx of [-1, 1]) {
    const eye = makeX(0.15, 0.035);
    eye.position.set(sx * 0.13, 0.73, 0.32); eye.rotation.y = sx * 0.3; g.add(eye);
  }
  g.scale.setScalar(0.72);
  return g;
}

/** BUILD 0.08 — standing Ego for on-foot exploring: same look as the
 * seated driver (striped beanie, glowing X eyes, dark outfit, pink X on
 * the chest) but legs straight and arms at his sides. Faces +Z. */
function buildStandingEgo() {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1226, emissive: 0x0d0618, emissiveIntensity: 0.6, roughness: 0.8 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: PINK_DK, emissive: PINK_DK, emissiveIntensity: 1.4, roughness: 0.4 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.9 });
  const pinkGlow = new THREE.MeshBasicMaterial({ color: PINK_DK });
  const makeX = (w, t) => {
    const xg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b1.rotation.z = Math.PI / 4;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.02), pinkGlow); b2.rotation.z = -Math.PI / 4;
    xg.add(b1, b2); return xg;
  };
  // Legs: straight down to the ground.
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), darkMat);
    leg.position.set(sx * 0.13, 0.24, 0); g.add(leg);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 20), pinkMat);
    stripe.rotation.x = Math.PI / 2; stripe.position.set(sx * 0.13, 0.1, 0); g.add(stripe);
  }
  // Torso + chest X.
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), darkMat);
  torso.scale.set(1.05, 1.05, 0.85); torso.position.set(0, 0.78, 0); g.add(torso);
  const chestX = makeX(0.22, 0.045); chestX.position.set(0, 0.8, 0.26); g.add(chestX);
  // Arms hanging at his sides, slightly out.
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 6, 12), darkMat);
    arm.position.set(sx * 0.36, 0.72, 0); arm.rotation.z = sx * 0.12; g.add(arm);
  }
  // Head + striped beanie + glowing X eyes.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), darkMat);
  head.position.set(0, 1.32, 0); g.add(head);
  const bands = [
    [1.38, 0.34, 0.36, pinkMat], [1.46, 0.31, 0.34, blackMat],
    [1.54, 0.27, 0.31, pinkMat], [1.61, 0.22, 0.27, blackMat],
  ];
  for (const [y, rT, rB, m] of bands) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, 0.09, 24), m);
    band.position.y = y; g.add(band);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pinkMat);
  cap.scale.y = 0.55; cap.position.y = 1.63; g.add(cap);
  for (const sx of [-1, 1]) {
    const eye = makeX(0.15, 0.035);
    eye.position.set(sx * 0.13, 1.33, 0.32); eye.rotation.y = sx * 0.3; g.add(eye);
  }
  return g;
}

export class SandboxScene {
  constructor(container, config = {}, callbacks = {}) {
    this.cb = callbacks;
    this.cfg = { settings: { sensitivity: 1 }, ...config };
    this.dev = loadSandboxDev();
    this.collected = new Set(this.dev.parts || []);
    // BUILD 0.08 — Chaos Coins collected (dev key, separate from the save).
    this.coinSet = new Set(this.dev.coins || []);
    this.paused = false;
    this.timeScale = 1;
    this.audio = new SpatialAudioEngine(); this.audio.init(); this.audio.isMuted = !!(this.cfg.settings && this.cfg.settings.muted);
    this.clock = new THREE.Clock();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x150828);
    this.scene.fog = new THREE.FogExp2(0x150828, 0.0038);
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 900);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.innerHTML = ''; container.appendChild(this.renderer.domElement);
    this._onResize = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); if (this.fx) this.fx.setSize(innerWidth, innerHeight); };
    addEventListener('resize', this._onResize);

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.05));
    const moon = new THREE.DirectionalLight(0x19e3e3, 2.2); moon.position.set(-40, 80, -60); this.scene.add(moon);
    const plazaLight = new THREE.PointLight(AMBER, 22, 46, 1.8); plazaLight.position.set(0, 6, 0); this.scene.add(plazaLight);
    const monumentLight = new THREE.PointLight(PINK_DK, 16, 34, 1.8); monumentLight.position.set(0, 5, -6); this.scene.add(monumentLight);
    const trackLight = new THREE.PointLight(CYAN, 14, 40, 1.8); trackLight.position.set(0, 6, -185); this.scene.add(trackLight);
    this.fx = new PostFX(this.renderer, this.scene, this.camera, { shadowLight: moon, managePixelRatio: true });

    // ---- cart state (arcade physics; forward = (sin h, 0, cos h))
    this.pos = new THREE.Vector3(0, 0, 8); // Town Plaza, facing north (-Z)
    this.heading = Math.PI; // forward (sin PI, cos PI) = (0,-1) -> -Z
    this.speed = 0; this.steer = 0; this.throttle = 0; this.keys = {};
    this.drifting = false; this.driftCharge = 0; this.boostT = 0;
    this.camMode = 'chase';
    // Shield (sandbox test ability): the cart carries the story Mirror
    // Shield (1 charge, 8s recharge); the Shield Booster part makes it
    // 2 charges, 4s each. testShieldHit() (dev panel / T) fires a test hit
    // so Chris can watch the shield absorb it (no enemies in the sandbox).
    this.shieldMax = 1; this.shieldCharges = 1; this.shieldRechargeT = 0; this.shieldFlareUntil = 0;
    this._throttle = 0; this._braking = false;
    this.inRoom = false; this._portalCooldown = 0;
    this._hudT = 0;
    // BUILD 0.08 — Ego on foot: F exits the cart and walks the town.
    // camYaw is the camera orbit angle (also the walk-forward direction);
    // footYaw is the direction Ego himself faces (eases toward movement).
    this.onFoot = false;
    this.footPos = new THREE.Vector3(0, 0, 10);
    this.camYaw = Math.PI; this.footYaw = Math.PI;
    this._footMoving = false;
    this.nearInteractive = null;

    this._buildWorld(); this._buildTown(); this._buildTrack(); this._buildOutskirts();
    this._buildTownDetail(); this._buildPortalApproaches(); this._buildTrackDetail(); this._buildOutskirtsDetail();
    this._buildPortals(); this._buildParts(); this._buildCoins(); this._buildInteractives(); this._buildCart(); this._buildRoom();
    this._refreshShield(); // a loaded save with the Shield Booster gets 2 charges
    this._bind(); this._loop();
  }

  // ---- world shell: ground, sky, moon, X cards, fireflies, cyan rings
  _buildWorld() {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(WORLD_R + 8, 64), new THREE.MeshStandardMaterial({ color: 0x1c0d33, roughness: 0.95, metalness: 0.05 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    // Pink moon + halo, low in the northern sky.
    const moonBall = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 18), new THREE.MeshBasicMaterial({ color: 0xff5da2 }));
    moonBall.position.set(-140, 110, -260); this.scene.add(moonBall);
    const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 18), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    moonHalo.position.copy(moonBall.position); this.scene.add(moonHalo);
    // Stars.
    const sn = 260, sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) { const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.1, r = 420; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r * 0.6 + 20; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xf5f0fa, size: 1.4, transparent: true, opacity: 0.8, sizeAttenuation: false })));
    // Floating black X cards drifting overhead (BUILD 0.08: 12 -> 18).
    const cardTex = makeXCardTexture();
    this.xcards = [];
    for (let i = 0; i < 18; i++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.5, side: THREE.DoubleSide }));
      const a = (i / 18) * Math.PI * 2, r = 40 + Math.random() * 140;
      c.position.set(Math.cos(a) * r, 14 + Math.random() * 18, Math.sin(a) * r);
      c.rotation.set(0.2, Math.random() * Math.PI, 0.1);
      this.scene.add(c); this.xcards.push({ m: c, ph: Math.random() * 6, baseY: c.position.y });
    }
    // Pink fireflies.
    const fn = 120, fp = new Float32Array(fn * 3); this._fireflyBase = [];
    for (let i = 0; i < fn; i++) { const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 170; const p = [Math.cos(a) * r, 0.8 + Math.random() * 4, Math.sin(a) * r]; this._fireflyBase.push(p); fp.set(p, i * 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ color: PINK, size: 0.35, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.fireflies);
    // Glowing cyan rings on the ground.
    for (const [x, z, r] of [[-60, 60, 6], [70, -60, 5], [120, -40, 4]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 40), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.06, z); this.scene.add(ring);
    }
  }

  // ---- town centre: plaza + X monument, streets, buildings, landmarks, lamps
  _buildTown() {
    this.colliders = [];
    // Town disc + street strips.
    const disc = new THREE.Mesh(new THREE.CircleGeometry(85, 48), new THREE.MeshStandardMaterial({ color: 0x241145, roughness: 0.9, metalness: 0.05 }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; disc.receiveShadow = true; this.scene.add(disc);
    const streetMat = new THREE.MeshStandardMaterial({ color: 0x1a0f26, roughness: 0.95 });
    const strip = (w, l, x, z) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, l), streetMat); s.position.set(x, 0.03, z); this.scene.add(s); };
    strip(10, 170, 0, 0); strip(170, 10, 0, 0); strip(6, 170, 40, 0); strip(6, 170, -40, 0); strip(170, 6, 0, 40); strip(170, 6, 0, -40);
    // Plaza: big glowing pink X on a dark pedestal.
    const ped = M(new THREE.CylinderGeometry(3.2, 3.8, 1.1, 24), dark(0x1a0f22, 0.8), [0, 0.55, 0]); this.scene.add(ped);
    const xMat = mat(PINK_DK, 1.8);
    const x1 = M(new THREE.BoxGeometry(7.5, 0.55, 0.55), xMat, [0, 3.4, 0], [0, 0, 0.785]);
    const x2 = M(new THREE.BoxGeometry(7.5, 0.55, 0.55), xMat, [0, 3.4, 0], [0, 0, -0.785]);
    this.scene.add(x1, x2);
    const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(9, 0.12, 8, 48), mat(CYAN, 0.9));
    plazaRing.rotation.x = Math.PI / 2; plazaRing.position.y = 0.08; this.scene.add(plazaRing);
    // Buildings: crooked dark-purple blocks with pink windows + teal trim.
    const building = (x, z, w, d, h, tilt = 0) => {
      const g = new THREE.Group();
      const body = M(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0x2a0e4a, roughness: 0.85, metalness: 0.1 }), [0, h / 2, 0]);
      g.add(body);
      const roof = M(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.35, 4), dark(0x12081f, 0.9), [0, h + h * 0.16, 0], [0, Math.PI / 4, 0]);
      g.add(roof);
      const trim = M(new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), mat(CYAN, 0.7), [0, h * 0.62, 0]);
      g.add(trim);
      // Pink-lit windows on the street faces.
      const win = new THREE.PlaneGeometry(1.1, 1.4);
      const winMat = new THREE.MeshBasicMaterial({ color: PINK });
      for (const [wx, wy, wz, ry] of [[-w / 4, h * 0.55, d / 2 + 0.02, 0], [w / 4, h * 0.55, d / 2 + 0.02, 0], [-w / 4, h * 0.55, -d / 2 - 0.02, Math.PI], [w / 4, h * 0.55, -d / 2 - 0.02, Math.PI]]) {
        const p = new THREE.Mesh(win, winMat); p.position.set(wx, wy, wz); p.rotation.y = ry; g.add(p);
      }
      g.position.set(x, 0, z); g.rotation.z = tilt; g.rotation.y = (Math.random() - 0.5) * 0.12;
      this.scene.add(g);
      this.colliders.push({ minX: x - w / 2 - 0.5, maxX: x + w / 2 + 0.5, minZ: z - d / 2 - 0.5, maxZ: z + d / 2 + 0.5 });
    };
    building(-25, -55, 14, 12, 9, 0.03); building(25, -55, 12, 12, 7, -0.04);
    building(-58, -25, 12, 14, 8, 0.02); building(60, -58, 12, 12, 8, -0.03);
    building(60, 25, 12, 12, 7, 0.04); building(-25, 55, 14, 12, 9, -0.02);
    building(25, 58, 12, 10, 6, 0.03); building(-58, 55, 12, 12, 8, -0.04);
    building(58, 58, 12, 12, 7, 0.02); building(-58, -58, 14, 14, 10, 0.03);
    // Clock tower (north plaza): tall block + clock face + spire. Part 1 hides behind it.
    const tower = new THREE.Group();
    tower.add(M(new THREE.BoxGeometry(6, 22, 6), new THREE.MeshStandardMaterial({ color: 0x2a0e4a, roughness: 0.85 }), [0, 11, 0]));
    tower.add(M(new THREE.ConeGeometry(4.6, 4, 4), dark(0x12081f, 0.9), [0, 24, 0], [0, Math.PI / 4, 0]));
    const face = M(new THREE.CircleGeometry(2.1, 28), new THREE.MeshStandardMaterial({ color: PEARL, emissive: 0xfff2c9, emissiveIntensity: 0.9, roughness: 0.4 }), [0, 18.5, 3.05]);
    tower.add(face);
    tower.add(M(new THREE.BoxGeometry(0.16, 1.7, 0.06), dark(0x0d0618, 0.6), [0, 18.9, 3.1], [0, 0, 0.5]));
    tower.add(M(new THREE.BoxGeometry(0.16, 1.2, 0.06), dark(0x0d0618, 0.6), [0, 18.5, 3.1], [0, 0, -1.1]));
    tower.position.set(0, 0, -32); this.scene.add(tower);
    this.colliders.push({ minX: -3.5, maxX: 3.5, minZ: -35.5, maxZ: -28.5 });
    // Mushroom house (east town): stem + pink caps. Part 4 is on its roof edge.
    const mush = new THREE.Group();
    mush.add(M(new THREE.CylinderGeometry(2.2, 2.8, 4.5, 10), new THREE.MeshStandardMaterial({ color: 0xf5f0fa, roughness: 0.7 }), [0, 2.25, 0]));
    mush.add(M(new THREE.ConeGeometry(4.2, 3.2, 12), mat(PINK, 0.8), [0, 6, 0]));
    mush.add(M(new THREE.ConeGeometry(2.2, 1.8, 10), mat(VIOLET, 0.9), [2.6, 5.2, 1.2]));
    mush.add(M(new THREE.BoxGeometry(1.4, 2.2, 0.2), dark(0x241608, 0.85), [0, 1.1, 2.75]));
    mush.position.set(55, 0, -10); this.scene.add(mush);
    this.colliders.push({ minX: 51.5, maxX: 58.5, minZ: -13.5, maxZ: -6.5 });
    // Little visual ramp up to the mushroom-house roof (part 4's perch).
    const ramp = M(new THREE.BoxGeometry(3, 0.3, 9), new THREE.MeshStandardMaterial({ color: 0x1a0f26, roughness: 0.9 }), [62, 1.6, -4], [-0.42, 0, 0]);
    this.scene.add(ramp);
    // Card shop (east street): dark shop + floating black X cards above the door.
    const shop = new THREE.Group();
    shop.add(M(new THREE.BoxGeometry(9, 6, 7), new THREE.MeshStandardMaterial({ color: 0x1a0a28, roughness: 0.85 }), [0, 3, 0]));
    shop.add(M(new THREE.BoxGeometry(9.6, 0.4, 8), mat(GOLD, 0.6), [0, 6.1, 0]));
    const shopWin = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ color: PINK }));
    shopWin.position.set(-2, 3, 3.55); shop.add(shopWin);
    shop.add(M(new THREE.BoxGeometry(1.8, 3, 0.2), dark(0x241608, 0.85), [2.2, 1.5, 3.55]));
    const cardTex = makeXCardTexture();
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.5, side: THREE.DoubleSide }));
      c.position.set(-2 + i * 2, 7.6 + (i % 2) * 0.5, 0); c.rotation.y = (i - 1) * 0.5;
      shop.add(c); this.xcards.push({ m: c, ph: i * 2, baseY: c.position.y, local: true, parent: shop });
    }
    shop.position.set(45, 0, 35); this.scene.add(shop);
    this.colliders.push({ minX: 40, maxX: 50, minZ: 31, maxZ: 39 });
    // Warm amber street lamps around the plaza.
    const lampPositions = [[15, 15], [-15, 15], [15, -15], [-15, -15], [15, 0], [-15, 0], [0, 15], [0, -15]];
    for (const [lx, lz] of lampPositions) {
      const lamp = new THREE.Group();
      lamp.add(M(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), dark(0x1c1c22, 0.5), [0, 1.6, 0]));
      lamp.add(M(new THREE.SphereGeometry(0.32, 12, 10), mat(AMBER, 1.8), [0, 3.4, 0]));
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.05; lamp.add(pool);
      lamp.position.set(lx, 0, lz); this.scene.add(lamp);
    }
  }

  // ---- outer racing ring: asphalt loop, neon edges, start/finish, shortcuts
  _buildTrack() {
    const road = new THREE.Mesh(new THREE.RingGeometry(TRACK_R - TRACK_HALF, TRACK_R + TRACK_HALF, 96), new THREE.MeshStandardMaterial({ color: 0x14101f, roughness: 0.9 }));
    road.rotation.x = -Math.PI / 2; road.position.y = 0.04; this.scene.add(road);
    const edge = (rIn, rOut, color) => {
      const e = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 96), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      e.rotation.x = -Math.PI / 2; e.position.y = 0.05; this.scene.add(e);
    };
    edge(TRACK_R - TRACK_HALF, TRACK_R - TRACK_HALF + 0.5, PINK_DK);
    edge(TRACK_R + TRACK_HALF - 0.5, TRACK_R + TRACK_HALF, CYAN);
    // Start/finish line on the south straight: checkered strip across the road.
    for (let i = 0; i < 9; i++) {
      const sq = M(new THREE.BoxGeometry(1, 0.06, 1.4), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x0d0618 : PEARL, roughness: 0.6 }), [-4 + i, 0.07, TRACK_R]);
      this.scene.add(sq);
    }
    // Two shortcut dirt strips (visual; drivable ground, off-road speed).
    const shortMat = new THREE.MeshStandardMaterial({ color: 0x2e1a3a, roughness: 1 });
    for (const sx of [60, -60]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 95), shortMat);
      s.position.set(sx, 0.03, 130); this.scene.add(s);
    }
  }

  // ---- outskirts: mushroom grove (E), broken bridge (W), cart graveyard (N)
  _buildOutskirts() {
    // Mushroom grove, east.
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 32, s = 0.7 + Math.random() * 1.6;
      const x = 130 + Math.cos(a) * r, z = Math.sin(a) * r;
      const m = new THREE.Group();
      m.add(M(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 1.6 * s, 8), new THREE.MeshStandardMaterial({ color: 0xf5f0fa, roughness: 0.7 }), [0, 0.8 * s, 0]));
      m.add(M(new THREE.ConeGeometry(1.1 * s, 0.9 * s, 10), mat(i % 2 ? PINK : VIOLET, 0.8), [0, 1.9 * s, 0]));
      m.position.set(x, 0, z); this.scene.add(m);
    }
    // Broken bridge, west: two deck segments with a gap, on tall posts.
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x2e1a0c, roughness: 0.9 });
    for (const [cx, len] of [[-128, 16], [-162, 14]]) {
      const deck = M(new THREE.BoxGeometry(len, 0.4, 4), deckMat, [cx, 3.6, 0]);
      this.scene.add(deck);
      for (const px of [cx - len / 2 + 1, cx + len / 2 - 1]) {
        this.scene.add(M(new THREE.CylinderGeometry(0.3, 0.35, 3.6, 8), dark(0x1c1c22, 0.6), [px, 1.8, -1.6]));
        this.scene.add(M(new THREE.CylinderGeometry(0.3, 0.35, 3.6, 8), dark(0x1c1c22, 0.6), [px, 1.8, 1.6]));
      }
    }
    // Graveyard of old carts, north: wrecked silhouettes, tilted and dark.
    for (let i = 0; i < 5; i++) {
      const x = -28 + i * 14 + (Math.random() - 0.5) * 4, z = -138 + (Math.random() - 0.5) * 10;
      const w = new THREE.Group();
      w.add(M(new THREE.BoxGeometry(1.8, 0.5, 2.6), dark(0x120a18, 0.9), [0, 0.5, 0], [0.1, 0, 0.15]));
      for (const [wx, wz] of [[-0.9, 0.8], [0.9, 0.8], [-0.9, -0.8], [0.9, -0.8]]) {
        w.add(M(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 10), dark(0x0a0a10, 0.9), [wx, 0.4, wz], [0, 0, Math.PI / 2]));
      }
      w.position.set(x, 0, z); w.rotation.y = Math.random() * Math.PI; this.scene.add(w);
      this.colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6 });
    }
    // Reserved spots: hollow tree (SE) + well (NW), each with a sign.
    const tree = new THREE.Group();
    tree.add(M(new THREE.CylinderGeometry(1.1, 1.5, 5, 10), dark(0x241608, 0.9), [0, 2.5, 0]));
    tree.add(M(new THREE.CylinderGeometry(0.9, 1.1, 1.6, 8), dark(0x0d0618, 1), [0, 1.2, 1.0], [Math.PI / 2, 0, 0]));
    tree.add(M(new THREE.ConeGeometry(2.6, 3, 8), mat(PURPLE, 0.4), [0, 6.2, 0]));
    tree.position.set(140, 0, 90); this.scene.add(tree);
    const well = new THREE.Group();
    well.add(M(new THREE.CylinderGeometry(1.4, 1.5, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0x2a2233, roughness: 0.9 }), [0, 0.6, 0]));
    well.add(M(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), dark(0x241608, 0.9), [-1.2, 1.8, 0]));
    well.add(M(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), dark(0x241608, 0.9), [1.2, 1.8, 0]));
    well.add(M(new THREE.ConeGeometry(2, 1.2, 4), dark(0x12081f, 0.9), [0, 3.4, 0], [0, Math.PI / 4, 0]));
    well.position.set(-130, 0, -85); this.scene.add(well);
    for (const spot of RESERVED_SPOTS) {
      const sign = makeLabelSprite(spot.label, spot.sub, '#9a8fb0', [6, 1.9]);
      sign.position.set(spot.pos[0], 3.4, spot.pos[1]); this.scene.add(sign);
    }
  }

  // ---- portals: freestanding glowing gates (~3m tall, distinct colour + label)
  _buildPortals() {
    this.portalMeshes = [];
    for (const p of SANDBOX_PORTALS) {
      const g = new THREE.Group();
      const col = p.color;
      // Two posts + top bar + glowing face + floor ring.
      for (const sx of [-1.6, 1.6]) g.add(M(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 8), dark(0x1c1426, 0.5), [sx, 1.7, 0]));
      g.add(M(new THREE.BoxGeometry(3.6, 0.3, 0.3), mat(col, 0.8), [0, 3.4, 0]));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      face.position.y = 1.65; g.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 8, 32), new THREE.MeshBasicMaterial({ color: col }));
      ring.position.y = 1.65; g.add(ring);
      const floorRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.5, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.07; g.add(floorRing);
      const label = makeLabelSprite(p.label, p.sub, p.hex, [7.5, 2.3]);
      label.position.y = 4.6; g.add(label);
      g.position.set(p.pos[0], 0, p.pos[1]);
      // Face the town centre so the gate reads on approach.
      g.rotation.y = Math.atan2(-p.pos[0], -p.pos[1]);
      this.scene.add(g);
      this.portalMeshes.push({ ...p, group: g, face, ring });
    }
  }

  // ---- hidden parts: floating pickups with a pink ring + sparkle
  _buildParts() {
    this.partMeshes = [];
    for (const def of SANDBOX_PARTS) {
      const g = new THREE.Group();
      g.add(buildPartShape(def.id));
      const ring = M(new THREE.TorusGeometry(1.15, 0.06, 8, 28), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.8 }), [0, 0, 0], [Math.PI / 2, 0, 0]);
      g.add(ring);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(halo);
      g.position.set(def.pos[0], def.y, def.pos[1]);
      const found = this.collected.has(def.id);
      g.visible = !found;
      this.scene.add(g);
      this.partMeshes.push({ ...def, group: g, ring, ph: Math.random() * 6, found });
    }
  }

  // ---- BUILD 0.08 — town detail: fill the empty street corners so the
  // town reads as a place, not a plaza with a few boxes. More buildings
  // (with signs), benches, crates, barrels, and lamps along the streets.
  // FUTURE: new districts hook in here — another _buildDistrict() call
  // beside this one, same pattern, new street grid.
  _buildTownDetail() {
    const b = (x, z, w, d, h, tilt = 0) => {
      const g = new THREE.Group();
      g.add(M(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0x2a0e4a, roughness: 0.85, metalness: 0.1 }), [0, h / 2, 0]));
      g.add(M(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.35, 4), dark(0x12081f, 0.9), [0, h + h * 0.16, 0], [0, Math.PI / 4, 0]));
      g.add(M(new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), mat(CYAN, 0.7), [0, h * 0.62, 0]));
      const win = new THREE.PlaneGeometry(1.1, 1.4);
      const winMat = new THREE.MeshBasicMaterial({ color: PINK });
      for (const [wx, wy, wz, ry] of [[-w / 4, h * 0.55, d / 2 + 0.02, 0], [w / 4, h * 0.55, d / 2 + 0.02, 0]]) {
        const p = new THREE.Mesh(win, winMat); p.position.set(wx, wy, wz); p.rotation.y = ry; g.add(p);
      }
      g.position.set(x, 0, z); g.rotation.z = tilt; g.rotation.y = (Math.random() - 0.5) * 0.12;
      this.scene.add(g);
      this.colliders.push({ minX: x - w / 2 - 0.5, maxX: x + w / 2 + 0.5, minZ: z - d / 2 - 0.5, maxZ: z + d / 2 + 0.5 });
      return g;
    };
    b(-58, 10, 12, 12, 7, 0.02); b(58, 10, 12, 12, 8, -0.03);
    b(-10, -58, 12, 10, 6, -0.02); b(10, 58, 12, 10, 7, 0.03);
    b(-25, 25, 10, 10, 6, 0.04); b(25, -25, 10, 10, 7, -0.03);
    b(-70, -40, 10, 10, 6, 0.02); b(70, 40, 10, 10, 6, -0.02);
    // Shop signs over three of the new buildings.
    for (const [text, x, z, h] of [['INN', -58, 10, 9.5], ['MASKS', 58, 10, 10.5], ['TOYS', 25, -25, 9.5]]) {
      const s = makeLabelSprite(text, null, '#ffb347', [6, 1.9]);
      s.position.set(x, h, z); this.scene.add(s);
    }
    // Plaza benches (two boxes each; small colliders so the cart bumps, not clips).
    for (const [bx, bz, ry] of [[8, 12, 0.4], [-8, -12, -0.4]]) {
      const bench = new THREE.Group();
      bench.add(M(new THREE.BoxGeometry(2.4, 0.18, 0.7), dark(0x241608, 0.85), [0, 0.55, 0]));
      bench.add(M(new THREE.BoxGeometry(2.4, 0.7, 0.16), dark(0x241608, 0.85), [0, 0.95, -0.3]));
      for (const sx of [-1, 1]) bench.add(M(new THREE.BoxGeometry(0.14, 0.55, 0.6), dark(0x1c1c22, 0.6), [sx * 1.05, 0.28, 0]));
      bench.position.set(bx, 0, bz); bench.rotation.y = ry; this.scene.add(bench);
      this.colliders.push({ minX: bx - 1.4, maxX: bx + 1.4, minZ: bz - 0.6, maxZ: bz + 0.6 });
    }
    // Crates + barrels tucked against buildings.
    const crate = (x, z, s = 1) => {
      const c = M(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: 0x3a2410, roughness: 0.95 }), [x, s / 2, z], [0, Math.random(), 0]);
      this.scene.add(c);
      this.colliders.push({ minX: x - s / 2, maxX: x + s / 2, minZ: z - s / 2, maxZ: z + s / 2 });
    };
    const barrel = (x, z) => {
      const b2 = M(new THREE.CylinderGeometry(0.55, 0.6, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x2e1a0c, roughness: 0.9 }), [x, 0.55, z]);
      this.scene.add(b2);
      this.colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6 });
    };
    crate(-20, 48); crate(-19, 48.8, 0.7); barrel(20, -48); barrel(21.2, -47.2); crate(48, -20); barrel(-48, 20);
    // Extra lamps along the N-S and E-W streets (same pattern as the plaza).
    for (const [lx, lz] of [[6, 60], [-6, -60], [6, -60], [-6, 60], [60, 6], [-60, -6]]) {
      const lamp = new THREE.Group();
      lamp.add(M(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), dark(0x1c1c22, 0.5), [0, 1.6, 0]));
      lamp.add(M(new THREE.SphereGeometry(0.32, 12, 10), mat(AMBER, 1.8), [0, 3.4, 0]));
      lamp.position.set(lx, 0, lz); this.scene.add(lamp);
    }
  }

  // ---- BUILD 0.08 — portal approaches: a stone approach + flanking
  // lanterns so each gate reads as a real doorway you walk through,
  // not a floating ring in a field.
  _buildPortalApproaches() {
    for (const p of SANDBOX_PORTALS) {
      const [px, pz] = p.pos;
      const len = Math.hypot(px, pz);
      const dx = -px / len, dz = -pz / len; // toward the town centre
      const ry = Math.atan2(dx, dz);
      const slab = M(new THREE.BoxGeometry(5, 0.08, 13), new THREE.MeshStandardMaterial({ color: 0x2e2140, roughness: 0.9 }), [px + dx * 7, 0.05, pz + dz * 7], [0, ry, 0]);
      this.scene.add(slab);
      // Two lantern posts flanking the approach start.
      const perp = [-dz, dx];
      for (const s of [-1, 1]) {
        const lx = px + dx * 12 + perp[0] * 2.6 * s, lz = pz + dz * 12 + perp[1] * 2.6 * s;
        const lamp = new THREE.Group();
        lamp.add(M(new THREE.CylinderGeometry(0.09, 0.12, 2.6, 8), dark(0x1c1c22, 0.5), [0, 1.3, 0]));
        lamp.add(M(new THREE.SphereGeometry(0.3, 12, 10), mat(p.color, 1.8), [0, 2.8, 0]));
        lamp.position.set(lx, 0, lz); this.scene.add(lamp);
      }
    }
  }

  // ---- BUILD 0.08 — track dressing: neon pylons around the ring,
  // chevron arrows on the road, and a start/finish gantry on the south
  // straight so the ring feels like a race track, not a bare loop.
  _buildTrackDetail() {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.cos(a) * (TRACK_R + 7), z = Math.sin(a) * (TRACK_R + 7);
      const col = i % 2 ? CYAN : PINK_DK;
      const pylon = new THREE.Group();
      pylon.add(M(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 8), dark(0x1c1c22, 0.5), [0, 1.3, 0]));
      pylon.add(M(new THREE.SphereGeometry(0.34, 12, 10), mat(col, 1.8), [0, 2.8, 0]));
      pylon.position.set(x, 0, z); this.scene.add(pylon);
    }
    // Chevrons on the road, pointing counter-clockwise (the racing line).
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const x = Math.cos(a) * TRACK_R, z = Math.sin(a) * TRACK_R;
      const chev = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 3), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0.75 }));
      chev.rotation.x = -Math.PI / 2; chev.rotation.z = a + Math.PI / 2;
      chev.position.set(x, 0.08, z); this.scene.add(chev);
    }
    // Start/finish gantry on the south straight (z = +TRACK_R).
    const gantry = new THREE.Group();
    for (const sx of [-6, 6]) gantry.add(M(new THREE.CylinderGeometry(0.22, 0.26, 5.5, 10), dark(0x1c1c22, 0.5), [sx, 2.75, 0]));
    gantry.add(M(new THREE.BoxGeometry(13, 1.1, 0.4), new THREE.MeshStandardMaterial({ color: 0x1a0f22, roughness: 0.7 }), [0, 5.6, 0]));
    const start = makeLabelSprite('START', null, '#f5f0fa', [6, 1.9]);
    start.position.set(0, 5.6, 0.3); gantry.add(start);
    gantry.position.set(0, 0, TRACK_R); this.scene.add(gantry);
    this.colliders.push({ minX: -6.4, maxX: -5.6, minZ: TRACK_R - 0.4, maxZ: TRACK_R + 0.4 });
    this.colliders.push({ minX: 5.6, maxX: 6.4, minZ: TRACK_R - 0.4, maxZ: TRACK_R + 0.4 });
  }

  // ---- BUILD 0.08 — outskirts dressing: a denser mushroom grove with
  // glowing spores + sign, a collapsed span + sign on the broken bridge,
  // and a fenced cart graveyard with more wrecks + sign.
  _buildOutskirtsDetail() {
    // Bigger mushrooms in the grove (east).
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 26, s = 1.8 + Math.random() * 1.2;
      const x = 132 + Math.cos(a) * r, z = Math.sin(a) * r;
      const m = new THREE.Group();
      m.add(M(new THREE.CylinderGeometry(0.4 * s, 0.55 * s, 2.6 * s, 8), new THREE.MeshStandardMaterial({ color: 0xf5f0fa, roughness: 0.7 }), [0, 1.3 * s, 0]));
      m.add(M(new THREE.ConeGeometry(1.8 * s, 1.5 * s, 10), mat(i % 2 ? PINK : VIOLET, 1.0), [0, 3.1 * s, 0]));
      m.position.set(x, 0, z); this.scene.add(m);
      this.colliders.push({ minX: x - 0.6 * s, maxX: x + 0.6 * s, minZ: z - 0.6 * s, maxZ: z + 0.6 * s });
    }
    // Glowing spores drifting over the grove.
    const sn = 40, sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) { sp[i * 3] = 110 + Math.random() * 50; sp[i * 3 + 1] = 0.5 + Math.random() * 3; sp[i * 3 + 2] = -40 + Math.random() * 80; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: PINK, size: 0.4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));
    const groveSign = makeLabelSprite('MUSHROOM GROVE', null, '#ff2e9a', [7, 2.2]);
    groveSign.position.set(110, 4, 30); this.scene.add(groveSign);
    // Collapsed middle span on the broken bridge (west) + sign.
    const fallen = M(new THREE.BoxGeometry(9, 0.4, 3.6), new THREE.MeshStandardMaterial({ color: 0x2e1a0c, roughness: 0.9 }), [-145, 1.1, 0.8], [0.25, 0.3, 0.5]);
    this.scene.add(fallen);
    const bridgeSign = makeLabelSprite('BROKEN BRIDGE', 'mind the gap', '#e8b84b', [7, 2.2]);
    bridgeSign.position.set(-115, 4, 8); this.scene.add(bridgeSign);
    // More wrecks + a crooked fence around the graveyard (north) + sign.
    for (let i = 0; i < 3; i++) {
      const x = -42 + i * 14 + (Math.random() - 0.5) * 4, z = -128 + (Math.random() - 0.5) * 8;
      const w = new THREE.Group();
      w.add(M(new THREE.BoxGeometry(1.8, 0.5, 2.6), dark(0x120a18, 0.9), [0, 0.5, 0], [0.1, 0, -0.2]));
      for (const [wx, wz] of [[-0.9, 0.8], [0.9, 0.8], [-0.9, -0.8], [0.9, -0.8]]) {
        w.add(M(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 10), dark(0x0a0a10, 0.9), [wx, 0.4, wz], [0, 0, Math.PI / 2]));
      }
      w.position.set(x, 0, z); w.rotation.y = Math.random() * Math.PI; this.scene.add(w);
      this.colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6 });
    }
    for (let i = 0; i < 9; i++) {
      const x = -52 + i * 13, z = -118;
      const post = M(new THREE.BoxGeometry(0.18, 1.4, 0.18), dark(0x241608, 0.9), [x, 0.7, z], [0, 0, (Math.random() - 0.5) * 0.2]);
      this.scene.add(post);
      if (i < 8) this.scene.add(M(new THREE.BoxGeometry(13, 0.12, 0.12), dark(0x241608, 0.9), [x + 6.5, 1.0, z], [0, 0, 0.06]));
    }
    const graveSign = makeLabelSprite('OLD CARTS', 'rest in pieces', '#9a8fb0', [6, 1.9]);
    graveSign.position.set(-10, 4, -122); this.scene.add(graveSign);
  }

  // ---- BUILD 0.08 — Chaos Coin clusters (10 x 5 = 50). Each coin is a
  // spinning gold disc; proximity collects it (cart or on foot). A
  // finished cluster toasts +5. Coins persist under the dev key.
  _buildCoins() {
    this.coinMeshes = [];
    const goldMat = () => new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.9, metalness: 0.9, roughness: 0.25 });
    for (let ci = 0; ci < COIN_CLUSTERS.length; ci++) {
      const cl = COIN_CLUSTERS[ci];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const id = `c${ci}-${i}`;
        const g = new THREE.Group();
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20), goldMat());
        coin.rotation.x = Math.PI / 2; // face out; the group spin shows it
        g.add(coin);
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 24), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.5 })));
        g.position.set(cl.pos[0] + Math.cos(a) * 1.3, 1.1, cl.pos[1] + Math.sin(a) * 1.3);
        const taken = this.coinSet.has(id);
        g.visible = !taken;
        this.scene.add(g);
        this.coinMeshes.push({ id, cluster: ci, clusterName: cl.name, group: g, ph: Math.random() * 6, taken });
      }
    }
  }
  _collectCoin(c) {
    c.taken = true; c.group.visible = false;
    this.coinSet.add(c.id);
    this.dev = { ...loadSandboxDev(), coins: [...this.coinSet] };
    saveSandboxDev(this.dev);
    try { this.audio.playPickup(); } catch { /* no audio */ }
    const clusterTaken = this.coinMeshes.filter((m) => m.cluster === c.cluster && m.taken).length;
    if (clusterTaken === 5 && this.cb.onMessage) this.cb.onMessage(`Chaos Coins +5 — ${c.clusterName}.`);
  }

  // ---- BUILD 0.08 — interactives: bell (plaza), card flip (card shop),
  // wishing well (the reserved well spot). Approach + press E, or the
  // INTERACT button on touch. FUTURE: new activities register here —
  // { id, label, pos, trigger } — same prompt + cooldown pattern.
  _buildInteractives() {
    this.interactives = [];
    // Plaza bell on a post.
    const bell = new THREE.Group();
    bell.add(M(new THREE.CylinderGeometry(0.1, 0.14, 3, 8), dark(0x1c1c22, 0.5), [0, 1.5, 0]));
    bell.add(M(new THREE.BoxGeometry(1.4, 0.2, 0.2), dark(0x1c1c22, 0.5), [0, 3.1, 0]));
    const bellHead = new THREE.Group();
    bellHead.add(M(new THREE.ConeGeometry(0.55, 0.7, 12), new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.7, metalness: 0.9, roughness: 0.3 }), [0, 0, 0]));
    bellHead.position.set(0, 2.7, 0);
    bell.add(bellHead);
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 32), new THREE.MeshBasicMaterial({ color: PINK_DK, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.08; bell.add(ripple);
    bell.position.set(12, 0, -8); this.scene.add(bell);
    this.interactives.push({ id: 'bell', label: 'RING THE BELL', pos: [12, -8], cooldownUntil: 0, swingT: 0, rippleT: 0, bellHead, ripple });
    // Card flip stand in front of the card shop.
    const cardStand = new THREE.Group();
    cardStand.add(M(new THREE.BoxGeometry(0.3, 1.1, 0.3), dark(0x241608, 0.9), [0, 0.55, 0]));
    const cardTex = makeXCardTexture();
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.7), new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.5, side: THREE.DoubleSide }));
    card.position.set(0, 2.6, 0);
    cardStand.add(card);
    cardStand.position.set(40, 0, 42); this.scene.add(cardStand);
    this.interactives.push({ id: 'card', label: 'FLIP A CARD', pos: [40, 42], cooldownUntil: 0, flipT: 0, card, baseY: 0 });
    // Wishing well (the reserved well spot, already built) — gold burst.
    const burst = new THREE.Group();
    const burstMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0 });
    const burstBits = [];
    for (let i = 0; i < 8; i++) {
      const bit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), burstMat);
      bit.position.set(0, 1.2, 0);
      burst.add(bit);
      burstBits.push({ m: bit, vx: (Math.random() - 0.5) * 2.4, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 2.4 });
    }
    burst.position.set(-130, 0, -85); this.scene.add(burst);
    this.interactives.push({ id: 'well', label: 'TOSS A COIN (1 ⬡)', pos: [-130, -85], cooldownUntil: 0, burstT: 0, burst, burstBits, burstMat });
  }
  /** Trigger the nearby interactive (E key or the INTERACT button). */
  interact() {
    const it = this.nearInteractive;
    if (!it) return;
    const now = performance.now();
    if (now < (it.cooldownUntil || 0)) return;
    it.cooldownUntil = now + 2500;
    if (it.id === 'bell') {
      it.swingT = 1; it.rippleT = 0.001;
      try { this.audio.playChime(); } catch { /* no audio */ }
      if (this.cb.onMessage) this.cb.onMessage('The bell rings across Nightmare Town.');
    } else if (it.id === 'card') {
      it.flipT = 0.001;
      const f = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      try { this.audio.playPickup(); } catch { /* no audio */ }
      if (this.cb.onMessage) this.cb.onMessage(f);
    } else if (it.id === 'well') {
      if (this.coinSet.size < 1) {
        if (this.cb.onMessage) this.cb.onMessage('You need a Chaos Coin to make a wish.');
        return;
      }
      // Spend one coin; its mesh comes back so it can be re-collected.
      const first = [...this.coinSet][0];
      this.coinSet.delete(first);
      const cm = this.coinMeshes.find((c) => c.id === first);
      if (cm) { cm.taken = false; cm.group.visible = true; }
      this.dev = { ...loadSandboxDev(), coins: [...this.coinSet], wishes: (this.dev.wishes || 0) + 1 };
      saveSandboxDev(this.dev);
      it.burstT = 0.001;
      for (const b of it.burstBits) b.m.position.set(0, 1.2, 0);
      const w = WISH_LINES[Math.floor(Math.random() * WISH_LINES.length)];
      try { this.audio.playChime(); } catch { /* no audio */ }
      if (this.cb.onMessage) this.cb.onMessage(w);
    }
  }
  _updateInteractives(dt, el) {
    for (const it of this.interactives) {
      if (it.id === 'bell') {
        if (it.swingT > 0) {
          it.swingT = Math.max(0, it.swingT - dt * 0.9);
          it.bellHead.rotation.z = Math.sin(it.swingT * 12) * 0.35 * it.swingT;
        }
        if (it.rippleT > 0) {
          it.rippleT += dt;
          const p = Math.min(1, it.rippleT / 1.1);
          it.ripple.scale.setScalar(1 + p * 7);
          it.ripple.material.opacity = 0.6 * (1 - p);
          if (p >= 1) it.rippleT = 0;
        }
      } else if (it.id === 'card') {
        if (it.flipT > 0) {
          it.flipT += dt;
          const p = Math.min(1, it.flipT / 0.6);
          it.card.rotation.y = it.baseY + p * Math.PI;
          if (p >= 1) { it.flipT = 0; it.baseY = (it.baseY + Math.PI) % (Math.PI * 2); }
        }
      } else if (it.id === 'well') {
        if (it.burstT > 0) {
          it.burstT += dt;
          const p = Math.min(1, it.burstT / 1.2);
          it.burstMat.opacity = 0.9 * (1 - p);
          for (const b of it.burstBits) {
            b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
            b.vy -= 5 * dt;
          }
          if (p >= 1) it.burstT = 0;
        }
      }
    }
  }

  // ---- BUILD 0.08 — Ego on foot. F exits the cart (Ego walks the town);
  // F again near the cart gets back in. Walking is camera-relative
  // (WASD / joystick move along the camera yaw; drag orbits the camera),
  // third-person, ~7 m/s. No combat — walk, look, collect, interact.
  actorPos() { return this.onFoot ? this.footPos : this.pos; }
  exitCart() {
    if (this.onFoot || this.inRoom) return;
    const fwdX = Math.sin(this.heading), fwdZ = Math.cos(this.heading);
    const rx = -fwdZ, rz = fwdX; // right of the cart
    this.footPos.set(this.pos.x + rx * 1.8, 0, this.pos.z + rz * 1.8);
    this.footYaw = this.heading; this.camYaw = this.heading;
    this.onFoot = true;
    if (this.cb.onMessage) this.cb.onMessage('On foot — WASD to walk, drag to look, F to get back in the cart.');
  }
  enterCart() {
    if (!this.onFoot) return;
    if (Math.hypot(this.footPos.x - this.pos.x, this.footPos.z - this.pos.z) > 4) {
      if (this.cb.onMessage) this.cb.onMessage('Get closer to the cart to climb back in.');
      return;
    }
    this.heading = this.footYaw;
    this.onFoot = false;
  }
  toggleOnFoot() { if (this.onFoot) this.enterCart(); else this.exitCart(); }
  _updateFoot(dt) {
    const k = this.keys;
    let iy = this.throttle, ix = this.steer;
    if (k.w || k.arrowup) iy = 1;
    if (k.s || k.arrowdown) iy = -1;
    if (k.a || k.arrowleft) ix = -1;
    if (k.d || k.arrowright) ix = 1;
    const fwd = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const dir = new THREE.Vector3().addScaledVector(fwd, iy).addScaledVector(right, ix);
    const moving = dir.lengthSq() > 0.01;
    if (moving) {
      dir.normalize();
      this.footPos.addScaledVector(dir, 7 * dt);
      const targetYaw = Math.atan2(dir.x, dir.z);
      let d = targetYaw - this.footYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.footYaw += d * (1 - Math.exp(-12 * dt));
      this._resolveColliders(this.footPos, false);
      if (this.inRoom) {
        const rr = Math.hypot(this.footPos.x, this.footPos.z - 500);
        if (rr > 11.5) { const s = 11.5 / rr; this.footPos.x *= s; this.footPos.z = 500 + (this.footPos.z - 500) * s; }
      }
    }
    this._footMoving = moving;
  }

  // ---- the cart: the full workshop go-kart (all story parts on) + seated
  // Ego. Rebuilt whenever a sandbox part is collected, so the new part's
  // visual + effect appear on the cart immediately (no need to return to
  // a builder — the Dream Central cart-builder wiring is a later build).
  _buildCart() {
    this.cartGroup = new THREE.Group();
    this.scene.add(this.cartGroup);
    this._rebuildCart();
  }
  _rebuildCart() {
    // Dispose the old cart's GPU resources before clearing it.
    this.cartGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => { if (mm.map) mm.map.dispose(); mm.dispose(); }); });
    this.cartGroup.clear();
    const parts = buildCartParts(['frame', 'wheels', 'lantern', 'brake', 'shield', 'engine'], PINK_DK, CYAN, { baseCart: true, sandboxParts: [...this.collected] });
    this.cartGroup.add(parts);
    this.cartFx = parts.userData.fx || {};
    const ego = buildSeatedEgo();
    ego.position.set(0, -0.72, 0.15);
    this.cartGroup.add(ego);
    this.ego = ego;
    // BUILD 0.08 — standing Ego for on-foot exploring (hidden until F).
    // Lives on the scene, not the cart group, so cart rebuilds never
    // dispose it.
    if (!this.footEgo) {
      this.footEgo = buildStandingEgo();
      this.footEgo.visible = false;
      this.scene.add(this.footEgo);
    }
    // Wheel line local y=-1.4, radius 0.45 -> group y 1.85 puts the tyres
    // on the ground. Racing Tires sit a fraction lower (1.82).
    this.cartBaseY = this.collected.has('tires') ? 1.82 : 1.85;
    this.cartGroup.position.set(this.pos.x, this.cartBaseY, this.pos.z);
  }
  /** Shield max/charges follow the collected parts (Shield Booster = 2). */
  _refreshShield() {
    const max = this.collected.has('shield') ? 2 : 1;
    if (max > this.shieldMax) this.shieldCharges = Math.min(this.shieldCharges + 1, max); // the new charge is ready
    this.shieldMax = max;
    this.shieldCharges = Math.min(this.shieldCharges, max);
  }
  /** Dev-mode test hit (dev panel button or T): fires one hit at the cart
   * so Chris can watch the shield absorb it. No enemies in the sandbox. */
  testShieldHit() {
    const now = performance.now();
    if (this.shieldCharges > 0) {
      this.shieldCharges -= 1;
      this.shieldFlareUntil = now + 700;
      if (this.cb.onMessage) this.cb.onMessage(`Shield absorbed the test hit! (${this.shieldCharges}/${this.shieldMax} charges left)`);
      try { this.audio.playChime(); } catch { /* no audio */ }
    } else {
      this.shieldFlareUntil = now + 300;
      if (this.cb.onMessage) this.cb.onMessage('Shield DOWN — the test hit got through! Wait for it to recharge.');
    }
  }
  /** Clear all 8 sandbox parts (dev panel) — the hunt starts over. Never
   * touches the main save (dreamworld-save-v1). Also clears the builder's
   * equipped set (BUILD 0.05): equipped is a subset of found, so a cleared
   * hunt cannot leave a part fitted that no longer exists. */
  clearParts() {
    this.collected = new Set();
    this.dev = { ...loadSandboxDev(), parts: [], equipped: [], coins: [] };
    saveSandboxDev(this.dev);
    // Restore the part meshes too — _collectPart hides them (found=true,
    // visible=false) and the pickup loop skips found parts, so without this
    // the hunt could never be re-run after a clear.
    for (const p of this.partMeshes) { p.found = false; p.group.visible = true; }
    // BUILD 0.08 — the coin hunt resets too (wishes stay as a stat).
    this.coinSet = new Set();
    for (const c of this.coinMeshes) { c.taken = false; c.group.visible = true; }
    this.shieldCharges = 1; this.shieldRechargeT = 0;
    this._refreshShield();
    this._rebuildCart();
    if (this.cb.onMessage) this.cb.onMessage('Sandbox parts cleared — the hunt starts over (0/8).');
  }

  // ---- Real World placeholder room (the real scene does not exist yet).
  // A small bright room far outside the town (z +500), with a return portal.
  // NOTE: in the full game this portal locks until the player wins.
  _buildRoom() {
    const room = new THREE.Group();
    room.position.set(0, 0, 500);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshStandardMaterial({ color: 0xd8d2e8, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; room.add(floor);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 7, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xf5f0fa, roughness: 0.85, side: THREE.BackSide }));
    wall.position.y = 3.5; room.add(wall);
    const sun = new THREE.Mesh(new THREE.CircleGeometry(2.5, 28), new THREE.MeshBasicMaterial({ color: 0xffdf6b }));
    sun.position.set(0, 4.5, -12.8); room.add(sun);
    const sign = makeLabelSprite('REAL WORLD', 'placeholder — win the game to unlock the real one', '#2a0e4a', [9, 2.8]);
    sign.position.set(0, 5.2, -10); room.add(sign);
    // Return portal (white, north edge of the room).
    const ret = new THREE.Group();
    for (const sx of [-1.6, 1.6]) ret.add(M(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 8), dark(0x1c1426, 0.5), [sx, 1.7, 0]));
    ret.add(M(new THREE.BoxGeometry(3.6, 0.3, 0.3), mat(0xffffff, 0.8), [0, 3.4, 0]));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    face.position.y = 1.65; ret.add(face);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ring.position.y = 1.65; ret.add(ring);
    const label = makeLabelSprite('BACK TO', 'Nightmare Town', '#ffffff', [7, 2.2]);
    label.position.y = 4.6; ret.add(label);
    ret.position.set(0, 0, -10);
    room.add(ret);
    room.visible = true; // far outside the fogged town; only reachable by portal
    this.scene.add(room);
    this.room = room;
    this.roomReturn = { x: 0, z: 490 };
  }

  _bind() {
    this._kd = (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      this.keys[k] = true;
      if (k === 'r') this.resetCart();
      if (k === 'c') this.toggleCamera();
      if (k === 't') this.testShieldHit(); // dev-mode shield test hit
      if (k === 'f') this.toggleOnFoot(); // BUILD 0.08 — get out / back in
      if (k === 'e') this.interact(); // BUILD 0.08 — bell / card / well
    };
    this._ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
    addEventListener('keydown', this._kd);
    addEventListener('keyup', this._ku);
    // BUILD 0.08 — drag on the canvas orbits the foot camera (on foot
    // only; the cart chase cam is fixed). The joystick is a DOM overlay,
    // so it never reaches the canvas.
    this._pd = null;
    this._pdown = (e) => { this._pd = { x: e.clientX, y: e.clientY }; };
    this._pmove = (e) => {
      if (!this._pd || !this.onFoot) return;
      const dx = e.clientX - this._pd.x;
      this._pd = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.005;
    };
    this._pup = () => { this._pd = null; };
    this.renderer.domElement.addEventListener('pointerdown', this._pdown);
    addEventListener('pointermove', this._pmove);
    addEventListener('pointerup', this._pup);
  }

  setMoveInput(x, y) { this.steer = x; this.throttle = y; }
  setDrift(b) { this.touchDrift = !!b; }
  setPaused(b) { this.paused = !!b; }
  pause() { this.paused = true; }
  resume() { this.paused = false; }
  toggleCamera() { this.camMode = this.camMode === 'chase' ? 'hood' : 'chase'; }
  resetCart() {
    if (this.inRoom) this._leaveRoom(true);
    this.pos.set(0, 0, 8); this.heading = Math.PI; this.speed = 0; this.boostT = 0; this.driftCharge = 0;
    // BUILD 0.08 — resetting puts Ego back in the cart at the plaza.
    this.onFoot = false;
    this.footPos.set(0, 0, 10); this.footYaw = Math.PI; this.camYaw = Math.PI;
  }
  teleport(x, z, heading = this.heading) {
    if (this.inRoom) this._leaveRoom(true);
    this.pos.set(x, 0, z); this.heading = heading; this.speed = 0;
    // BUILD 0.08 — a teleport drops Ego back in the cart (harness /
    // dev-panel use), so foot state never dangles far from the cart.
    this.onFoot = false;
    this.footPos.set(x, 0, z + 2); this.footYaw = heading; this.camYaw = heading;
  }
  getState() {
    return {
      x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), heading: +this.heading.toFixed(3),
      speedKmh: Math.round(Math.abs(this.speed) * 3.6), zone: this._zone(), camera: this.camMode,
      inRoom: this.inRoom, drifting: this.drifting, boosting: this.boostT > 0,
      partsFound: [...this.collected], partsTotal: SANDBOX_PARTS.length,
      shield: { charges: this.shieldCharges, max: this.shieldMax },
      // BUILD 0.08 — coins, on-foot mode, and the interaction prompt.
      coins: this.coinSet.size, coinsTotal: COIN_CLUSTERS.length * 5,
      onFoot: this.onFoot,
      nearCart: this.onFoot ? Math.hypot(this.footPos.x - this.pos.x, this.footPos.z - this.pos.z) < 4 : false,
      interact: this.nearInteractive ? { id: this.nearInteractive.id, label: this.nearInteractive.label } : null,
    };
  }

  _surfaceAt(x, z) {
    const r = Math.hypot(x, z);
    if (Math.abs(r - TRACK_R) <= TRACK_HALF + 1.5) return 'track';
    if (Math.abs(x) < 85 && Math.abs(z) < 85) return 'town';
    return 'offroad';
  }
  _zone() {
    if (this.inRoom) return 'Real World — Placeholder';
    const { x, z } = this.pos, r = Math.hypot(x, z);
    if (Math.abs(r - TRACK_R) < TRACK_HALF + 1.5) return 'Outer Track';
    if (r < 20) return 'Town Plaza';
    if (x > 100 && z > -80 && z < 80) return 'Mushroom Grove';
    if (z < -110) return 'Cart Graveyard';
    if (x < -100) return 'Broken Bridge';
    if (Math.abs(x) < 85 && Math.abs(z) < 85) return 'Nightmare Town';
    return 'Outskirts';
  }
  _resolveColliders(p = this.pos, isCart = true) {
    if (this.inRoom) return;
    for (const c of this.colliders) {
      if (p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ) {
        const dxl = p.x - c.minX, dxr = c.maxX - p.x;
        const dzl = p.z - c.minZ, dzr = c.maxZ - p.z;
        const m = Math.min(dxl, dxr, dzl, dzr);
        if (m === dxl) p.x = c.minX; else if (m === dxr) p.x = c.maxX;
        else if (m === dzl) p.z = c.minZ; else p.z = c.maxZ;
        if (isCart) this.speed *= 0.4; // bump: shed speed, never get stuck
      }
    }
    const r = Math.hypot(p.x, p.z);
    if (r > WORLD_R - 4) { p.multiplyScalar((WORLD_R - 4) / r); if (isCart) this.speed *= 0.5; }
  }
  _collectPart(p) {
    p.found = true; p.group.visible = false;
    this.collected.add(p.id);
    this.dev = { ...loadSandboxDev(), parts: [...this.collected] };
    saveSandboxDev(this.dev);
    // The new part's visual + effect appear on the cart immediately.
    this._refreshShield();
    this._rebuildCart();
    try { this.audio.playPickup(); } catch { /* no audio */ }
    if (this.cb.onPart) this.cb.onPart({ id: p.id, name: p.name, desc: p.desc, found: this.collected.size, total: SANDBOX_PARTS.length });
    if (this.collected.size === SANDBOX_PARTS.length) {
      try { this.audio.playChime(); } catch { /* no audio */ }
      if (this.cb.onMessage) this.cb.onMessage('All 8 parts found — the cart builder will love these.');
    }
  }
  _enterRoom() {
    this.inRoom = true;
    this.pos.set(0, 0, 508); this.heading = Math.PI; this.speed = 0;
    // BUILD 0.08 — Ego walks through on foot the same way.
    this.footPos.set(0, 0, 508); this.footYaw = Math.PI; this.camYaw = Math.PI;
    this._portalCooldown = 1.5;
    if (this.cb.onMessage) this.cb.onMessage('Real World — placeholder room. The real one unlocks when you win the game.');
  }
  _leaveRoom(silent) {
    this.inRoom = false;
    this.pos.set(-172, 0, 8); this.heading = Math.PI / 2; this.speed = 0;
    // BUILD 0.08 — Ego walks back out on foot the same way.
    this.footPos.set(-172, 0, 8); this.footYaw = Math.PI / 2; this.camYaw = Math.PI / 2;
    this._portalCooldown = 1.5;
    if (!silent && this.cb.onMessage) this.cb.onMessage('Back in Nightmare Town.');
  }
  _enterPortal(p) {
    this._portalCooldown = 1.5;
    try { this.audio.playPortalWarp(); } catch { /* no audio */ }
    if (p.id === 'realworld') { this._enterRoom(); return; }
    if (this.cb.onPortal) this.cb.onPortal(p.id);
  }

  /** Animate the cart's fitted-part effects each frame: exhaust flames on
   * hard acceleration, underglow pulsing with speed, shield rings flaring
   * on a test hit, brake-glow rings flaring while braking. The refs live
   * on the cart group's userData.fx (see cart.js). */
  _updateCartFx(dt, el) {
    const fx = this.cartFx || {};
    const now = performance.now();
    if (fx.flames && fx.flames.length) {
      const on = (this.collected.has('exhaust') || this.collected.has('turbo')) && (this._throttle || 0) > 0 && Math.abs(this.speed) > 2;
      const both = this.collected.has('exhaust') && this.collected.has('turbo');
      const target = on ? (both ? 1.4 : 1) * (0.85 + 0.3 * Math.sin(el * 40)) : 0;
      for (const f of fx.flames) {
        const s = f.scale.x + (target - f.scale.x) * Math.min(1, dt * 12);
        f.scale.setScalar(Math.max(0.001, s));
      }
    }
    if (fx.underglowDisc && this.collected.has('underglow')) {
      fx.underglowDisc.opacity = 0.18 + 0.06 * Math.sin(el * 3) + 0.04 * Math.min(1, Math.abs(this.speed) / 38);
    }
    if (fx.shieldRings && fx.shieldRings.length) {
      const flaring = now < this.shieldFlareUntil;
      const base = this.collected.has('shield') ? [0.7, 0.55, 0.3] : [0.55, 0.4];
      fx.shieldRings.forEach((mat, i) => {
        const b = base[i] ?? 0.3;
        mat.opacity = flaring ? Math.min(1, b + 0.45) : b + 0.06 * Math.sin(el * 2 + i);
      });
      if (fx.shieldX) fx.shieldX.emissiveIntensity = flaring ? 3.2 : (this.collected.has('shield') ? 2.4 : 1.8);
    }
    if (fx.brakeGlow && fx.brakeGlow.length) {
      for (const mat of fx.brakeGlow) mat.emissiveIntensity = this._braking ? 2.2 : 0.8;
    }
  }

  _loop() {
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05) * this.timeScale;
      const el = this.clock.elapsedTime;
      if (!this.paused) {
        const actor = this.actorPos();
        // BUILD 0.08 — on foot, Ego walks (camera-relative); otherwise
        // the cart physics below run. Both share the actor position for
        // pickups, coins, interactives, and portals.
        if (this.onFoot) this._updateFoot(dt);
        else {
        // ---- input
        const k = this.keys;
        let throttle = this.throttle, steer = this.steer;
        if (k.w || k.arrowup) throttle = 1;
        if (k.s || k.arrowdown) throttle = -1;
        if (k.a || k.arrowleft) steer = -1;
        if (k.d || k.arrowright) steer = 1;
        const wantDrift = !!(k[' '] || this.touchDrift);
        // ---- arcade physics (sandbox tuning, BUILD 0.04 — see build
        // notes for the numbers). Turbo Engine x1.30 top speed; Neon
        // Underglow x1.08; Spoiler Wing x1.05 on the track only + steadier
        // off-road (bump x0.4); Exhaust Tips +21% launch acceleration.
        const sb = this.collected, hasSb = (id) => sb.has(id);
        const surface = this._surfaceAt(this.pos.x, this.pos.z);
        let topMult = 1;
        if (hasSb('turbo')) topMult *= 1.30;
        if (hasSb('underglow')) topMult *= 1.08;
        let top = (surface === 'track' ? 38 : surface === 'town' ? 22 : 16) * topMult;
        if (surface === 'track' && hasSb('spoiler')) top *= 1.05;
        if (this.boostT > 0) { top += 12; this.boostT -= dt; }
        const accel = hasSb('exhaust') ? 17 : 14;
        if (throttle > 0) this.speed += accel * dt;
        else if (throttle < 0) this.speed += this.speed > 0.5 ? -22 * dt : -8 * dt;
        else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 6 * dt);
        this.speed -= this.speed * 0.35 * dt; // rolling drag
        if (this.speed > top) this.speed = top;
        if (this.speed < -9) this.speed = -9;
        this.drifting = wantDrift && Math.abs(this.speed) > 8 && steer !== 0;
        if (this.drifting) this.driftCharge = Math.min(1.5, this.driftCharge + dt);
        else if (this.driftCharge > (hasSb('tires') ? 0.45 : 0.6)) { this.boostT = 1.2; this.driftCharge = 0; }
        else this.driftCharge = 0;
        // Racing Tires: sharper steering (x1.08) + tighter drift (turn
        // 1.55 -> 1.30, faster recovery into boost). Chrome Rims: a little
        // sharper still (x1.05).
        const steerRate = 1.9 * (hasSb('tires') ? 1.08 : 1) * (hasSb('rims') ? 1.05 : 1);
        const steerAuthority = THREE.MathUtils.clamp(Math.abs(this.speed) / 8, 0, 1);
        this.heading += steer * steerRate * dt * steerAuthority * Math.sign(this.speed || 1) * (this.drifting ? (hasSb('tires') ? 1.30 : 1.55) : 1);
        this._throttle = throttle;
        this._braking = throttle < 0 && this.speed > 0.5;
        // ---- shield recharge (1 charge / 8s, or 2 charges / 4s with the
        // Shield Booster). Charges refill one at a time while driving.
        if (this.shieldCharges < this.shieldMax) {
          this.shieldRechargeT += dt;
          const perCharge = this.collected.has('shield') ? 4 : 8;
          if (this.shieldRechargeT >= perCharge) { this.shieldCharges += 1; this.shieldRechargeT = 0; }
        } else this.shieldRechargeT = 0;
        const fwdX = Math.sin(this.heading), fwdZ = Math.cos(this.heading);
        this.pos.x += fwdX * this.speed * dt;
        this.pos.z += fwdZ * this.speed * dt;
        this._resolveColliders();
        if (this.inRoom) {
          const rr = Math.hypot(this.pos.x, this.pos.z - 500);
          if (rr > 11.5) { const s = 11.5 / rr; this.pos.x *= s; this.pos.z = 500 + (this.pos.z - 500) * s; this.speed *= 0.5; }
        }
        } // end cart-mode else (BUILD 0.08)
        // ---- parts (3D distance so the roof part collects when driven under it)
        for (const p of this.partMeshes) {
          if (p.found) continue;
          const dx = p.group.position.x - actor.x, dz = p.group.position.z - actor.z;
          const dy = p.group.position.y - 1.6;
          if (Math.hypot(dx, dz, dy) < 3.4) this._collectPart(p);
        }
        // ---- Chaos Coins (BUILD 0.08): collectible clusters, cart or on foot
        for (const c of this.coinMeshes) {
          if (c.taken) continue;
          const dx = c.group.position.x - actor.x, dz = c.group.position.z - actor.z;
          if (Math.hypot(dx, dz) < 2.4) this._collectCoin(c);
        }
        // ---- interactives (BUILD 0.08): nearest one in range = the prompt
        this.nearInteractive = null;
        if (!this.inRoom) {
          let best = 5;
          for (const it of this.interactives) {
            const d = Math.hypot(it.pos[0] - actor.x, it.pos[1] - actor.z);
            if (d < best) { best = d; this.nearInteractive = it; }
          }
        }
        // ---- portals
        this._portalCooldown = Math.max(0, this._portalCooldown - dt);
        if (this._portalCooldown <= 0) {
          if (this.inRoom) {
            if (Math.hypot(actor.x - this.roomReturn.x, actor.z - this.roomReturn.z) < 4.2) this._leaveRoom();
          } else {
            for (const p of this.portalMeshes) {
              if (Math.hypot(actor.x - p.pos[0], actor.z - p.pos[1]) < 4.2) { this._enterPortal(p); break; }
            }
          }
        }
      }
      // ---- visuals (run even while paused so the scene stays alive)
      // Spoiler Wing: downforce steadies the cart off-road (bump x0.4).
      const bumpBase = !this.paused && this._surfaceAt(this.pos.x, this.pos.z) === 'offroad' ? Math.abs(Math.sin(el * 13)) * 0.1 * Math.min(1, Math.abs(this.speed) / 16) : 0;
      const bump = bumpBase * (this.collected.has('spoiler') ? 0.4 : 1);
      this.cartGroup.position.set(this.pos.x, this.cartBaseY + bump, this.pos.z);
      this._updateCartFx(dt, el);
      this.cartGroup.rotation.y = Math.PI + this.heading;
      this.cartGroup.rotation.z = -this.steer * 0.05 * Math.min(1, Math.abs(this.speed) / 20);
      if (this.ego) this.ego.rotation.y = this.steer * 0.12;
      // BUILD 0.08 — foot Ego follows the walk position + facing; the
      // seated driver hides while Ego is out of the cart.
      if (this.footEgo) {
        this.footEgo.visible = this.onFoot;
        if (this.onFoot) {
          this.footEgo.position.copy(this.footPos);
          this.footEgo.rotation.y = this.footYaw;
          this.footEgo.position.y = this._footMoving ? Math.abs(Math.sin(el * 11)) * 0.08 : 0;
        }
      }
      if (this.ego) this.ego.visible = !this.onFoot;
      // BUILD 0.08 — spinning coins + interactive animations.
      for (const c of this.coinMeshes) {
        if (c.taken) continue;
        c.group.rotation.y += dt * 2;
        c.group.position.y = 1.1 + Math.sin(el * 2 + c.ph) * 0.15;
      }
      this._updateInteractives(dt, el);
      for (const c of this.xcards) {
        if (c.local) { c.m.rotation.y += dt * 0.4; c.m.position.y = c.baseY + Math.sin(el * 1.5 + c.ph) * 0.25; }
        else { c.m.rotation.y += dt * 0.15; c.m.position.y = c.baseY + Math.sin(el * 0.7 + c.ph) * 1.2; }
      }
      for (const p of this.partMeshes) {
        if (p.found) continue;
        p.group.rotation.y += dt * 1.1;
        p.group.position.y = (p.y ?? 1.6) + Math.sin(el * 2 + p.ph) * 0.25;
        p.ring.material.opacity = 0.55 + Math.sin(el * 3 + p.ph) * 0.25;
      }
      for (const p of this.portalMeshes) {
        p.ring.rotation.z += dt * 0.8;
        p.face.material.opacity = 0.3 + Math.sin(el * 2 + p.pos[0]) * 0.08;
      }
      if (this.fireflies) {
        const attr = this.fireflies.geometry.attributes.position;
        for (let i = 0; i < this._fireflyBase.length; i++) {
          const b = this._fireflyBase[i];
          attr.array[i * 3] = b[0] + Math.sin(el * 0.5 + i) * 1.5;
          attr.array[i * 3 + 1] = b[1] + Math.sin(el * 0.9 + i * 1.7) * 0.6;
          attr.array[i * 3 + 2] = b[2] + Math.cos(el * 0.4 + i) * 1.5;
        }
        attr.needsUpdate = true;
      }
      // ---- camera
      const fwdX = Math.sin(this.heading), fwdZ = Math.cos(this.heading);
      if (this.onFoot) {
        // BUILD 0.08 — third-person foot camera: behind Ego, lerped.
        const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
        const target = new THREE.Vector3(this.footPos.x - fx * 5.2, 2.7, this.footPos.z - fz * 5.2);
        this.camera.position.lerp(target, 1 - Math.exp(-8 * dt));
        this.camera.lookAt(this.footPos.x + fx * 4, 1.5, this.footPos.z + fz * 4);
      } else if (this.camMode === 'hood') {
        const target = new THREE.Vector3(this.pos.x + fwdX * 1.2, 3.5, this.pos.z + fwdZ * 1.2);
        this.camera.position.lerp(target, 1 - Math.exp(-14 * dt));
        this.camera.lookAt(this.pos.x + fwdX * 30, 2.2, this.pos.z + fwdZ * 30);
      } else {
        const target = new THREE.Vector3(this.pos.x - fwdX * 9, 4.6, this.pos.z - fwdZ * 9);
        this.camera.position.lerp(target, 1 - Math.exp(-6 * dt));
        this.camera.lookAt(this.pos.x + fwdX * 7, 2, this.pos.z + fwdZ * 7);
      }
      // ---- HUD @ ~10Hz
      this._hudT += dt;
      if (this._hudT >= 0.1) {
        this._hudT = 0;
        if (this.cb.onHud) this.cb.onHud({
          ...this.getState(),
          parts: this.partMeshes.map((p) => ({ id: p.id, x: p.pos[0], z: p.pos[1], found: p.found })),
          portals: SANDBOX_PORTALS.map((p) => ({ id: p.id, x: p.pos[0], z: p.pos[1], color: p.hex })),
        });
      }
      this.fx.render(this.paused);
    };
    tick();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this._onResize);
    removeEventListener('keydown', this._kd);
    removeEventListener('keyup', this._ku);
    // BUILD 0.08 — foot-camera drag listeners.
    this.renderer.domElement.removeEventListener('pointerdown', this._pdown);
    removeEventListener('pointermove', this._pmove);
    removeEventListener('pointerup', this._pup);
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
    if (this.fx) this.fx.dispose();
    this.renderer.dispose(); this.renderer.domElement.remove();
    if (this.audio.ctx) this.audio.ctx.close().catch(() => {});
  }
}
