import * as THREE from 'three';
import { SpatialAudioEngine } from './audio.js';
import { TextureFactory } from './textures.js';
import { Narrator } from './narrator.js';
import { QuestState, mulberry32, placeAround } from './quest.js';
import { buildCartParts } from './cart.js';
import { PostFX } from './postfx.js';

const mat = (c, g = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: g, roughness: 0.4, metalness: 0.5 });
/** Distinct materials so items read apart: brushed metal, brass, glass, wood. */
const metal = (c, rough = 0.35) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.12, roughness: rough, metalness: 0.9 });
const brass = () => new THREE.MeshStandardMaterial({ color: 0xc9973f, emissive: 0x6b4a10, emissiveIntensity: 0.25, roughness: 0.3, metalness: 1.0 });
const glassMat = (c, o = 0.55) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.08, metalness: 0.2, transparent: true, opacity: o });
const M = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); return x; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Cart builder bay: the east edge of the hub (x +14.5, z 0), between the
 * grove (NE) and the hollow (SE), off every zone path and clear of the spawn
 * corridor. The centre plaza is now the tavern floor (tables, bar, hearth)
 * and the cart lives in this dedicated section, under its own "CART WORKS"
 * gateway. CART_BAY_KEEPOUT keeps random zone props out of the bay. */
const CART_BAY_X = 14.5, CART_BAY_Z = 0, CART_BAY_KEEPOUT = 5.4;

/** Stand-in "Ego" (dark suit, glowing visor and X). Replace with your animated .glb via config.avatar = {build, clips}. Faces +Z. */
export function defaultAvatar(P, Q) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x14081e, roughness: 0.5, metalness: 0.4 });
  g.add(M(new THREE.CylinderGeometry(0.42, 0.5, 1.4, 12), dark, [0, 1.15, 0]), M(new THREE.SphereGeometry(0.4, 14, 12), dark, [0, 2.1, 0]), M(new THREE.BoxGeometry(0.62, 0.14, 0.1), mat(Q, 1.4), [0, 2.12, 0.34]),
    M(new THREE.BoxGeometry(0.1, 0.8, 0.06), mat(P, 1.2), [0, 1.3, 0.5], [0, 0, 0.6]), M(new THREE.BoxGeometry(0.1, 0.8, 0.06), mat(P, 1.2), [0, 1.3, 0.5], [0, 0, -0.6]),
    M(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), dark, [-0.22, 0.45, 0]), M(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), dark, [0.22, 0.45, 0]),
    M(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), dark, [-0.62, 1.2, 0]), M(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), dark, [0.62, 1.2, 0]));
  return g;
}
/** Canvas texture of falling-code glyph columns, shared by the hub's distant
 * code-rain planes. One 256x512 canvas, scrolled via texture.offset in the tick. */
function makeCodeRainTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  const chars = '01<>/\\{}[]#$%&*+=アイウエオカキクケコサシスセソタチツテト';
  const cols = ['#00f3ff', '#ff007f', '#39ff88', '#7df9ff'];
  ctx.font = 'bold 20px monospace'; ctx.textBaseline = 'top';
  for (let col = 0; col < 16; col++) {
    const x = col * 16 + 2, n = 8 + Math.floor(Math.random() * 18);
    const color = cols[col % cols.length];
    for (let row = 0; row < n; row++) {
      const y = row * 22 + Math.floor(Math.random() * 6);
      const head = row === n - 1;
      ctx.globalAlpha = head ? 0.95 : 0.25 + Math.random() * 0.5;
      ctx.fillStyle = head ? '#ffffff' : color;
      ctx.fillText(chars[Math.floor(Math.random() * chars.length)], x, y);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
/** Canvas texture for the hanging "Dream Central" tavern sign: dark wood
 * planks, a brass border, a small pink X, and warm cream lettering. Drawn
 * once and used as both map and emissiveMap so the sign glows warmly and
 * stays legible in the dark hub. */
function makeDreamCentralSignTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#3a2412'; x.fillRect(0, 0, 512, 256);
  for (let p = 0; p < 3; p++) {
    x.fillStyle = p % 2 ? '#33200f' : '#402615'; x.fillRect(0, p * 86, 512, 86);
    x.strokeStyle = '#1a0d05'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, p * 86); x.lineTo(512, p * 86); x.stroke();
    x.strokeStyle = '#241608'; x.lineWidth = 1; x.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) { const gy = p * 86 + 10 + Math.random() * 66; x.beginPath(); x.moveTo(0, gy); x.quadraticCurveTo(256, gy + (Math.random() - 0.5) * 10, 512, gy); x.stroke(); }
    x.globalAlpha = 1;
  }
  x.strokeStyle = '#c9973f'; x.lineWidth = 8; x.strokeRect(10, 10, 492, 236);
  x.strokeStyle = '#6b4a10'; x.lineWidth = 2; x.strokeRect(24, 24, 464, 208);
  // Small pink X above the name — the Dreamworld mark, kept tiny on the sign.
  x.strokeStyle = '#ff007f'; x.lineWidth = 9; x.lineCap = 'round';
  x.shadowColor = '#ff007f'; x.shadowBlur = 12;
  x.beginPath(); x.moveTo(238, 40); x.lineTo(274, 70); x.moveTo(274, 40); x.lineTo(238, 70); x.stroke();
  x.shadowBlur = 0;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#ffe9bb'; x.shadowColor = 'rgba(255,170,80,0.8)'; x.shadowBlur = 10;
  x.font = 'bold 60px Georgia, "Times New Roman", serif';
  x.fillText('Dream Central', 256, 138);
  x.shadowBlur = 0; x.fillStyle = '#ffcf8a';
  x.font = 'italic 26px Georgia, serif';
  x.fillText('Rest awhile, dreamer', 256, 198);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
/** Small canvas texture for the cart-bay gateway sign: dark wood planks, a
 * brass border, a small pink X, and warm cream lettering — same tavern
 * language as the "Dream Central" sign, smaller and plainer. */
function makeCartWorksSignTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const x = cv.getContext('2d');
  x.fillStyle = '#3a2412'; x.fillRect(0, 0, 512, 192);
  for (let p = 0; p < 2; p++) {
    x.fillStyle = p % 2 ? '#33200f' : '#402615'; x.fillRect(0, p * 96, 512, 96);
    x.strokeStyle = '#1a0d05'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, p * 96); x.lineTo(512, p * 96); x.stroke();
  }
  x.strokeStyle = '#c9973f'; x.lineWidth = 7; x.strokeRect(9, 9, 494, 174);
  x.strokeStyle = '#ff007f'; x.lineWidth = 8; x.lineCap = 'round';
  x.shadowColor = '#ff007f'; x.shadowBlur = 10;
  x.beginPath(); x.moveTo(52, 66); x.lineTo(80, 94); x.moveTo(80, 66); x.lineTo(52, 94); x.stroke();
  x.shadowBlur = 0;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#ffe9bb'; x.shadowColor = 'rgba(255,170,80,0.8)'; x.shadowBlur = 8;
  x.font = 'bold 58px Georgia, "Times New Roman", serif';
  x.fillText('CART WORKS', 288, 96);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
/** Door sign texture (BUILD 0.12): a hanging wooden board with the door's
 * name in cream letters and a small italic subtitle, bordered in the
 * door's colour. Used by the two public tavern doors — Nightmare Town
 * (pink) and Hall of Mirrors (cyan). */
function makeDoorSignTexture(title, subtitle, colorHex) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const x = cv.getContext('2d');
  x.fillStyle = '#3a2412'; x.fillRect(0, 0, 512, 192);
  for (let p = 0; p < 2; p++) {
    x.fillStyle = p % 2 ? '#33200f' : '#402615'; x.fillRect(0, p * 96, 512, 96);
    x.strokeStyle = '#1a0d05'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, p * 96); x.lineTo(512, p * 96); x.stroke();
  }
  const hex = '#' + colorHex.toString(16).padStart(6, '0');
  x.strokeStyle = hex; x.lineWidth = 7; x.strokeRect(9, 9, 494, 174);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#ffe9bb'; x.shadowColor = 'rgba(255,170,80,0.8)'; x.shadowBlur = 8;
  x.font = 'bold 54px Georgia, "Times New Roman", serif';
  x.fillText(title, 256, 82);
  x.fillStyle = '#f5f0fa'; x.shadowBlur = 4;
  x.font = 'italic 28px Georgia, serif';
  x.fillText(subtitle, 256, 142);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
/** Soft additive glow halo so a small item reads as lit without a real light. */
const halo = (r, color, opacity = 0.14) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
const ITEMS = {
  // Every item has its own silhouette + colour + material — no two read the same.
  // gear: toothed brass wheel (N3). wheel: steel tyre + brass hub + rim glow (N1).
  gear: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.55, 0.16, 8, 16), brass())); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(M(new THREE.BoxGeometry(0.22, 0.3, 0.2), brass(), [Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0], [0, 0, a])); } g.add(M(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 10), metal(Q, 0.3), [0, 0, 0], [Math.PI / 2, 0, 0])); const cap = M(new THREE.SphereGeometry(0.12, 10, 8), mat(P, 1.4), [0, 0, 0.16]); g.add(cap, halo(0.95, P, 0.1)); return g; },
  // wheel (N1): treaded steel tyre, 6 brass spokes, brass hub with a glowing pink X cap.
  wheel: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.TorusGeometry(0.6, 0.16, 10, 24), metal(0x2a2f3a, 0.3)), M(new THREE.TorusGeometry(0.6, 0.05, 8, 24), mat(P, 1.1), [0, 0, 0.14]), M(new THREE.TorusGeometry(0.6, 0.05, 8, 24), mat(P, 1.1), [0, 0, -0.14]), M(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10), brass(), [0, 0, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 6; i++) g.add(M(new THREE.BoxGeometry(1.1, 0.09, 0.09), brass(), [0, 0, 0], [0, 0, (i / 6) * Math.PI])); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.add(M(new THREE.BoxGeometry(0.14, 0.1, 0.22), metal(0x11131a, 0.5), [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0], [0, 0, a])); } g.add(M(new THREE.BoxGeometry(0.3, 0.07, 0.05), mat(P, 1.5), [0, 0, 0.2], [0, 0, 0.785]), M(new THREE.BoxGeometry(0.3, 0.07, 0.05), mat(P, 1.5), [0, 0, 0.2], [0, 0, -0.785])); g.add(halo(0.95, P, 0.12)); return g; },
  // gem: faceted octahedron with a hot inner core + brass setting ring.
  gem: (P) => { const g = new THREE.Group(); g.add(M(new THREE.OctahedronGeometry(0.6), mat(P, 1))); g.add(M(new THREE.OctahedronGeometry(0.32), mat(0xffffff, 1.8))); const ring = M(new THREE.TorusGeometry(0.58, 0.05, 6, 20), brass(), [0, 0, 0], [Math.PI / 2, 0, 0]); g.add(ring, halo(0.9, P, 0.12)); return g; },
  // coil (N2 power coil): copper winding + cyan core + end caps. shard (N3 mirror shard): angular glass.
  // overcoil (N4 overdrive coil): violet winding + hot-pink core. Three different objects now.
  coil: (P, Q) => { const g = new THREE.Group(); const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, emissive: 0x5a2e08, emissiveIntensity: 0.3, roughness: 0.25, metalness: 1.0 }); for (let i = 0; i < 3; i++) g.add(M(new THREE.TorusGeometry(0.5 - i * 0.07, 0.11, 8, 20), copper, [0, -0.28 + i * 0.28, 0], [Math.PI / 2, 0, 0])); g.add(M(new THREE.SphereGeometry(0.3, 12, 10), mat(Q, 1.3))); g.add(M(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), metal(0x2a2f3a, 0.35), [0, 0.5, 0]), M(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), metal(0x2a2f3a, 0.35), [0, -0.5, 0])); g.add(halo(0.9, Q, 0.12)); return g; },
  shard: (P, Q) => { const g = new THREE.Group(); const s = M(new THREE.OctahedronGeometry(0.62), glassMat(Q, 0.85)); s.scale.set(0.55, 1.5, 0.28); g.add(s); const s2 = M(new THREE.OctahedronGeometry(0.4), glassMat(P, 0.8)); s2.scale.set(0.5, 1.3, 0.25); s2.position.set(-0.45, -0.2, -0.15); s2.rotation.z = 0.4; g.add(s2); g.add(M(new THREE.BoxGeometry(0.08, 1.5, 0.08), metal(0xd8e6ff, 0.15), [0.3, 0, 0], [0, 0, 0.25])); g.add(halo(0.9, Q, 0.1)); return g; },
  overcoil: (P, Q) => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) g.add(M(new THREE.TorusGeometry(0.48 - i * 0.06, 0.12, 8, 20), metal(P, 0.3), [0, -0.26 + i * 0.26, 0], [Math.PI / 2, 0, 0])); g.add(M(new THREE.OctahedronGeometry(0.34), mat(P, 1.5))); g.add(M(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), metal(0x2a2f3a, 0.35), [0, 0.48, 0]), M(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), metal(0x2a2f3a, 0.35), [0, -0.48, 0])); const ring = M(new THREE.TorusGeometry(0.62, 0.04, 6, 20), mat(P, 1.4), [0, 0, 0], [Math.PI / 2, 0, 0]); g.add(ring, halo(0.9, P, 0.12)); return g; },
  // xsign: the X mounted on a post with a plaque + frame — a sign, not a billboard.
  xsign: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8), metal(0x3a2a4a, 0.5), [0, -0.85, 0]), M(new THREE.BoxGeometry(1.7, 1.7, 0.1), metal(0x1a0a28, 0.6), [0, 0.55, 0])); g.add(M(new THREE.BoxGeometry(1.5, 0.2, 0.22), mat(Q, 1.5), [0, 0.55, 0], [0, 0, 0.785]), M(new THREE.BoxGeometry(1.5, 0.2, 0.22), mat(P, 1.5), [0, 0.55, 0], [0, 0, -0.785])); g.add(M(new THREE.BoxGeometry(1.78, 0.07, 0.12), mat(Q, 1.2), [0, 1.44, 0]), M(new THREE.BoxGeometry(1.78, 0.07, 0.12), mat(Q, 1.2), [0, -0.34, 0]), M(new THREE.BoxGeometry(0.07, 1.78, 0.12), mat(P, 1.2), [-0.88, 0.55, 0]), M(new THREE.BoxGeometry(0.07, 1.78, 0.12), mat(P, 1.2), [0.88, 0.55, 0])); g.add(M(new THREE.SphereGeometry(0.12, 10, 8), brass(), [0, 1.5, 0]), M(new THREE.BoxGeometry(1.2, 0.12, 0.7), metal(0x1a0f22, 0.5), [0, -1.72, 0])); return g; },
  // lamp: cage + warm glass + flame core + halo — the only warm light in N1.
  lamp: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.42, 12, 10), mat(0xffe08a, 1.5))); g.add(M(new THREE.SphereGeometry(0.18, 10, 8), mat(0xfff6d8, 2.2))); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(M(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6), metal(0x2a2f3a, 0.35), [Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44])); } g.add(M(new THREE.CylinderGeometry(0.3, 0.38, 0.14, 10), metal(0x2a2f3a, 0.35), [0, -0.52, 0]), M(new THREE.TorusGeometry(0.2, 0.04, 6, 12, Math.PI), metal(0x2a2f3a, 0.35), [0, 0.5, 0])); g.add(M(new THREE.ConeGeometry(0.32, 0.22, 10), brass(), [0, 0.58, 0])); g.add(halo(0.85, 0xffe08a, 0.18)); return g; },
  // lever: base plate + angled red handle with a grip ball + white band.
  lever: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.BoxGeometry(1.0, 0.1, 1.0), metal(0x1a0f22, 0.5), [0, -0.66, 0]), M(new THREE.CylinderGeometry(0.34, 0.44, 0.22, 10), metal(0x2a2f3a, 0.4), [0, -0.55, 0]), M(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), metal(0xcc2233, 0.35), [0, 0, 0], [0, 0, 0.5]), M(new THREE.SphereGeometry(0.2, 10, 8), mat(P, 1), [-0.3, 0.55, 0])); g.add(M(new THREE.SphereGeometry(0.14, 10, 8), metal(0x2a2f3a, 0.35), [0, -0.4, 0])); const band = M(new THREE.TorusGeometry(0.09, 0.03, 6, 12), mat(0xffffff, 0.9), [-0.12, 0.2, 0], [0, 0, 0.5]); g.add(band); return g; },
  // beacon (N2 reach): cyan crystal on a plinth — a vertical beacon, not a flat ring.
  beacon: (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.CylinderGeometry(0.55, 0.75, 0.9, 10), metal(0x2a2f3a, 0.4), [0, 0.45, 0])); const cr = M(new THREE.OctahedronGeometry(0.55), glassMat(Q, 0.9)); cr.scale.set(0.7, 1.6, 0.7); cr.position.set(0, 1.7, 0); g.add(cr); g.add(M(new THREE.SphereGeometry(0.22, 10, 8), mat(Q, 1.6), [0, 2.7, 0])); const ring = M(new THREE.TorusGeometry(0.62, 0.04, 6, 20), mat(Q, 1.3), [0, 1.7, 0], [Math.PI / 2, 0, 0]); const ground = M(new THREE.TorusGeometry(0.95, 0.05, 6, 24), mat(Q, 0.9), [0, 0.06, 0], [Math.PI / 2, 0, 0]); g.add(ring, ground, halo(1.1, Q, 0.12)); return g; },
  // summit (N4 reach): a stone arch / door frame with a glowing rune in the opening.
  summit: (P, Q) => { const g = new THREE.Group(); const stone = new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.9, metalness: 0.05 }); g.add(M(new THREE.BoxGeometry(0.32, 3.4, 0.32), stone, [-1.15, 1.7, 0]), M(new THREE.BoxGeometry(0.32, 3.4, 0.32), stone, [1.15, 1.7, 0]), M(new THREE.BoxGeometry(2.62, 0.32, 0.32), stone, [0, 3.4, 0])); const hex = '#' + P.toString(16).padStart(6, '0'); const runeTex = TextureFactory.createRune(hex); const rune = new THREE.MeshStandardMaterial({ map: runeTex, emissive: P, emissiveMap: runeTex, emissiveIntensity: 1.4, roughness: 0.6, side: THREE.DoubleSide }); g.add(M(new THREE.PlaneGeometry(1.7, 1.7), rune, [0, 1.7, 0])); g.add(M(new THREE.BoxGeometry(0.06, 3.0, 0.06), mat(P, 1.2), [-0.98, 1.7, 0.05]), M(new THREE.BoxGeometry(0.06, 3.0, 0.06), mat(P, 1.2), [0.98, 1.7, 0.05])); g.add(M(new THREE.BoxGeometry(2.9, 0.18, 1.0), stone, [0, 0.09, 0])); const f1 = M(new THREE.OctahedronGeometry(0.22), mat(P, 1.3), [-1.6, 1.2, 0.3]); const f2 = M(new THREE.OctahedronGeometry(0.22), mat(Q, 1.3), [1.6, 1.2, 0.3]); g.add(f1, f2, halo(1.6, P, 0.08)); return g; },
};
const npcDefault = (P, Q) => { const g = new THREE.Group(); g.add(M(new THREE.ConeGeometry(0.9, 2.6, 10), new THREE.MeshStandardMaterial({ color: 0x1a0a28, roughness: 0.6 }), [0, 1.3, 0]), M(new THREE.SphereGeometry(0.45, 12, 10), mat(Q, 0.6), [0, 2.9, 0]), M(new THREE.SphereGeometry(0.1, 8, 6), mat(0xffffff, 1.5), [-0.16, 2.95, 0.38]), M(new THREE.SphereGeometry(0.1, 8, 6), mat(0xffffff, 1.5), [0.16, 2.95, 0.38])); return g; };
/** The Doorknob, replaced by a DOOR — and now a CHARACTER, not a prop: a
 * weathered wooden door standing alone among the roots, with a face in the
 * wood. Two glowing brass-ringed eyes watch you (they blink in the tick via
 * userData.eyes), a brass knocker ring for a nose, a brass smile under it,
 * iron bands + plank seams + rivets, a glowing pink keyhole, a rune on the
 * lintel, a warm welcoming glow, and a little plank awning + root coils +
 * mushrooms framing him. He still faces +Z toward the player (talk lookAt). */
const doorNPC = (P, Q) => {
  const g = new THREE.Group();
  const woodTex = TextureFactory.createWood();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9, metalness: 0.05 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x241608, roughness: 0.85, metalness: 0.1 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.85 });
  const warmEye = mat(0xffaa33, 1.8); // amber, warm against the pink/cyan hub
  // Frame posts + lintel, with a round stone-and-timber arch above.
  g.add(M(new THREE.BoxGeometry(0.24, 3.6, 0.24), frame, [-1.05, 1.8, 0]), M(new THREE.BoxGeometry(0.24, 3.6, 0.24), frame, [1.05, 1.8, 0]), M(new THREE.BoxGeometry(2.34, 0.24, 0.24), frame, [0, 3.6, 0]));
  g.add(M(new THREE.TorusGeometry(1.3, 0.13, 8, 24, Math.PI), frame, [0, 3.7, 0]));
  g.add(M(new THREE.SphereGeometry(0.16, 10, 8), mat(P, 1.3), [0, 5.05, 0])); // keystone glow
  // Little plank awning over the lintel, pink edge trim underneath.
  const awn = M(new THREE.BoxGeometry(2.9, 0.09, 1.0), new THREE.MeshStandardMaterial({ color: 0x2e1a0c, roughness: 0.9, metalness: 0.05 }), [0, 3.98, 0.42], [-0.38, 0, 0]); g.add(awn);
  g.add(M(new THREE.BoxGeometry(2.9, 0.05, 0.05), mat(P, 1.1), [0, 3.82, 0.88], [-0.38, 0, 0]));
  // The door slab, with vertical plank seams and two iron bands + rivets.
  g.add(M(new THREE.BoxGeometry(1.9, 3.4, 0.14), wood, [0, 1.7, 0]));
  for (const sx of [-0.76, -0.38, 0, 0.38, 0.76]) g.add(M(new THREE.BoxGeometry(0.035, 3.3, 0.02), darkIron, [sx, 1.7, 0.08]));
  for (const by of [0.72, 2.98]) {
    g.add(M(new THREE.BoxGeometry(1.9, 0.16, 0.04), darkIron, [0, by, 0.09]));
    for (const rx of [-0.82, 0.82]) g.add(M(new THREE.SphereGeometry(0.05, 8, 6), brass(), [rx, by, 0.11]));
  }
  // The face: glowing amber eyes in brass rings (blink via userData.eyes),
  // a brass knocker ring for a nose, and a brass smile for a mouth.
  const eyes = [];
  for (const ex of [-0.42, 0.42]) {
    const eye = new THREE.Group(); eye.position.set(ex, 2.62, 0.1);
    eye.add(M(new THREE.TorusGeometry(0.17, 0.045, 8, 20), brass()));
    eye.add(M(new THREE.SphereGeometry(0.1, 12, 10), warmEye, [0, 0, 0.03]));
    eye.add(M(new THREE.SphereGeometry(0.035, 8, 6), mat(0xffffff, 2.0), [0.04, 0.04, 0.1]));
    g.add(eye); eyes.push(eye);
  }
  g.userData.eyes = eyes;
  g.add(M(new THREE.TorusGeometry(0.19, 0.05, 8, 20), brass(), [0, 2.18, 0.1])); // knocker nose
  g.add(M(new THREE.SphereGeometry(0.06, 8, 6), brass(), [0, 2.0, 0.12]));
  g.add(M(new THREE.TorusGeometry(0.26, 0.035, 6, 18, Math.PI), brass(), [0, 1.98, 0.1], [0, 0, Math.PI])); // smile
  // Brass knob + a proper glowing keyhole: brass escutcheon, pink keyhole
  // (circle + slot) that reads as his little glowing heart.
  g.add(M(new THREE.SphereGeometry(0.22, 14, 12), brass(), [0.62, 1.7, 0.14]), M(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), brass(), [0.62, 1.7, 0.09], [Math.PI / 2, 0, 0]));
  g.add(M(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 14), brass(), [0.62, 1.28, 0.09], [Math.PI / 2, 0, 0]));
  g.add(M(new THREE.SphereGeometry(0.055, 10, 8), mat(P, 1.8), [0.62, 1.3, 0.11]), M(new THREE.BoxGeometry(0.045, 0.1, 0.02), mat(P, 1.8), [0.62, 1.2, 0.11]));
  // Glowing rune on the lintel + warm welcoming glow spilling from the door.
  const runeTex = TextureFactory.createRune('#' + P.toString(16).padStart(6, '0'));
  const rune = new THREE.MeshStandardMaterial({ map: runeTex, emissive: P, emissiveMap: runeTex, emissiveIntensity: 1.3, roughness: 0.6, side: THREE.DoubleSide });
  g.add(M(new THREE.PlaneGeometry(1.5, 0.22), rune, [0, 3.6, 0.13]));
  g.add(halo(1.9, 0xffaa55, 0.1));
  const warm = new THREE.PointLight(0xffaa55, 5, 9, 2); warm.position.set(0, 2, 1.3); g.add(warm);
  // Roots framing him: two curled root coils at the base + pink mushrooms.
  for (const s of [-1, 1]) {
    g.add(M(new THREE.TorusGeometry(0.5, 0.09, 6, 14, Math.PI * 1.25), frame, [s * 1.35, 0.28, 0.25], [0, 0, s > 0 ? -0.5 : Math.PI + 0.5]));
    g.add(M(new THREE.SphereGeometry(0.09, 8, 6), mat(P, 1.2), [s * 1.05, 0.62, 0.3]));
    const mush = new THREE.Group(); mush.position.set(s * 1.55, 0, 0.55);
    mush.add(M(new THREE.CylinderGeometry(0.07, 0.1, 0.35, 6), mat(0xffffff, 0.3), [0, 0.17, 0]), M(new THREE.ConeGeometry(0.22, 0.2, 10), mat(P, 0.8), [0, 0.42, 0]));
    g.add(mush);
  }
  const step = M(new THREE.BoxGeometry(2.6, 0.24, 0.9), new THREE.MeshStandardMaterial({ color: 0x1a0f22, roughness: 0.9 }), [0, 0.12, 0.3]); g.add(step);
  return g;
};
/** The Pendulum, replaced by a real one: brass frame + swinging rod + bob. The bob is
 * animated in the tick via prop.obj.userData.bob. */
const pendulumNPC = (P, Q) => {
  const g = new THREE.Group();
  g.add(M(new THREE.BoxGeometry(0.22, 3.4, 0.22), brass(), [-0.85, 1.7, 0]), M(new THREE.BoxGeometry(0.22, 3.4, 0.22), brass(), [0.85, 1.7, 0]), M(new THREE.BoxGeometry(1.92, 0.22, 0.22), brass(), [0, 3.4, 0]));
  const swing = new THREE.Group(); swing.position.set(0, 3.3, 0);
  swing.add(M(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), brass(), [0, -1.3, 0]), M(new THREE.SphereGeometry(0.5, 16, 12), brass(), [0, -2.7, 0]));
  g.add(swing); g.userData.bob = swing;
  const base = M(new THREE.BoxGeometry(2.2, 0.24, 0.8), new THREE.MeshStandardMaterial({ color: 0x1a0f22, roughness: 0.9 }), [0, 0.12, 0]); g.add(base);
  return g;
};

/**
 * Walkable third-person quest area ("the non-rail part") — Dream Central,
 * the safe-haven / tavern hub where Ego builds the cart. Data-driven:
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
    this._onResize = () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); if (this.fx) this.fx.setSize(innerWidth, innerHeight); }; addEventListener('resize', this._onResize);
    // Lighting: ambient dropped (1.9 -> 1.1) so the pools + sun + tone mapping shape the
    // scene instead of flat-washing it. One shadow-casting sun, tight frustum over the hub.
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const sun = new THREE.DirectionalLight(c.secondaryColor, 3); sun.position.set(10, 30, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30; sun.shadow.camera.near = 1; sun.shadow.camera.far = 90; sun.shadow.bias = -0.002;
    this.scene.add(sun); this.sun = sun;
    this.glow = new THREE.PointLight(c.primaryColor, 8, 40, 0); this.scene.add(this.glow);
    // Motivated light pools: cart platform, and two off-centre pools so the hub has light
    // with a source and falloff (decay 2), not just the flat ambient.
    this._pools = [];
    for (const [px, py, pz, col, inten, dist] of [[0, 5, 0, c.secondaryColor, 16, 18], [-12, 4, -8, c.primaryColor, 12, 14], [12, 4, 6, c.primaryColor, 12, 14]]) {
      const pl = new THREE.PointLight(col, inten, dist, 2); pl.position.set(px, py, pz); this.scene.add(pl); this._pools.push(pl);
    }
    this.fx = new PostFX(this.renderer, this.scene, this.camera, { shadowLight: sun, managePixelRatio: true });
    this.pos = new THREE.Vector3(0, 0, c.area.radius * 0.55); this.yaw = this.targetYaw = 0; this.move = { x: 0, y: 0 }; this.keys = {}; this.walkTarget = null; this.lastState = 0; this.lastLocked = 0; this.shakeT = 0;
    this._buildArea(); this._buildProps(); this._buildAvatar();
    this._buildHubDoors(); // BUILD 0.12 — the two public tavern doors (always built, both open)
    if (c.devSandbox) this._buildSandboxGate(); // dev-only return door to Nightmare Town
    this._bind(); this._loop();
    // Doorknob close-up wiring (see _doorCloseUp): a Doorknob line zooms the
    // camera in on him for the whole line; dialogueEnd releases it early.
    this.on('dialogue', (line) => this._doorCloseUp(line));
    this.on('dialogueEnd', (d) => { if (d && d.id === this._doorZoomId) { this.focusUntil = 0; this.focusCamPos = null; this._doorZoomId = null; } });
    if (c.story) this.use(new Narrator(c.story));
  }
  // ---- emitter / narrator-compatible surface
  on(evt, fn) { (this.listeners[evt] || (this.listeners[evt] = [])).push(fn); return () => this.off(evt, fn); }
  off(evt, fn) { this.listeners[evt] = (this.listeners[evt] || []).filter((f) => f !== fn); }
  _emit(evt, d) { (this.listeners[evt] || []).forEach((f) => f(d, this)); }
  use(p) { if (typeof p === 'function') { p(this); return this; } this.plugins.push(p); if (p.install) p.install(this); return this; }
  pause() { this.paused = true; } resume() { this.paused = false; } setTimeScale(s) { this.timeScale = Math.max(0, s); } _emitHud() {}
  shake(p = 0.5) { this.shakeT = p; }
  focus(target, seconds = 3, opts = {}) {
    const o = target === 'cart' ? this.cart : target && target.isObject3D ? target : null, pos = o ? o.position.clone() : Array.isArray(target) ? new THREE.Vector3(...target) : null;
    if (pos) {
      this.focusPos = pos; this.focusUntil = performance.now() / 1000 + seconds;
      // Optional close-up: while the focus is active the camera eases toward
      // an explicit position (opts.camPos) or toward a point `dist` from the
      // target at `height` (opts.dist / opts.height, measured from the camera's
      // current side so it never swings behind the target). Without opts the
      // camera keeps following the player and only the lookAt changes — so the
      // existing focus('cart', 3) on questComplete is untouched.
      if (opts.camPos) this.focusCamPos = Array.isArray(opts.camPos) ? new THREE.Vector3(...opts.camPos) : opts.camPos.clone();
      else if (opts.dist != null) { const d = new THREE.Vector3().subVectors(this.camera.position, pos); d.y = 0; if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize(); this.focusCamPos = pos.clone().addScaledVector(d, opts.dist); this.focusCamPos.y = opts.height ?? 2.5; }
      else this.focusCamPos = null;
    }
  }
  /** Doorknob close-up: when a Doorknob line starts, ease the camera in to
   * ~4u from the door (player's side, ~2.5u high) and fix the lookAt on his
   * face for the whole line, then ease back to the follow camera when the
   * dialogue ends. First beat only (single-beat lines: clip === id;
   * multi-beat: clip === id + '-1'); the duration comes from the story
   * script so the close-up spans every beat, Ego's included. */
  _doorCloseUp(line) {
    if (!line || line.speaker !== 'doorknob') return;
    if (!(line.clip === line.id || line.clip === line.id + '-1')) return;
    const prop = (this.props || []).find((p) => p.o && p.o.id === 'doorknob');
    if (!prop) return;
    const script = ((this.cfg.story && this.cfg.story.lines) || []).find((l) => l.id === line.id);
    let dur = line.hold ?? 5;
    if (script) { const beats = script.beats || [{ hold: script.hold }]; dur = beats.reduce((s, b) => s + (b.hold ?? 4), 0) + 0.25 * (beats.length - 1) + 0.3; }
    const door = prop.obj.position;
    const dir = new THREE.Vector3(this.pos.x - door.x, 0, this.pos.z - door.z);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
    const camPos = door.clone().addScaledVector(dir, 4.2); camPos.y = 2.5;
    this._doorZoomId = line.id;
    this.focus(prop.obj, dur, { camPos });
    this.focusPos.y = 2.1; // look at his face, not the step
  }
  setMoveInput(x, y) { this.move.x = x; this.move.y = y; }
  /** Dev-only return gate to the Nightmare Town sandbox (west of the spawn
   * path, clear of the sight corridor and every quest prop pocket). Only
   * built when cfg.devSandbox is on — normal players never see it. Walking
   * into it calls cb.onSandbox(). */
  _buildSandboxGate() {
    const P = this.cfg.primaryColor;
    const g = new THREE.Group();
    for (const sx of [-1.6, 1.6]) g.add(M(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 8), metal(0x1c1426, 0.5), [sx, 1.7, 0]));
    g.add(M(new THREE.BoxGeometry(3.6, 0.3, 0.3), mat(P, 0.8), [0, 3.4, 0]));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ color: P, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    face.position.y = 1.65; g.add(face);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 8, 32), new THREE.MeshBasicMaterial({ color: P }));
    ring.position.y = 1.65; g.add(ring);
    const floorRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.5, 32), new THREE.MeshBasicMaterial({ color: P, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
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
    g.position.set(-7, 0, 11);
    this.scene.add(g);
    this._sandboxGate = { x: -7, z: 11 };
    this._sandboxGateRing = ring;
  }
  setCartParts(parts) { this.cfg.cartParts = parts; this._rebuildCart(); }
  /** BUILD 0.12 — the two public tavern doors (Chris, Dec 10): visible,
   * obvious doors in the north wall with a sign above each one —
   * NIGHTMARE TOWN (pink, west) and HALL OF MIRRORS (cyan, east).
   * Both are OPEN for now (no lock — locking until the first level is
   * complete is a later decision). Walking into a door leaves the hub
   * for the right place: Nightmare Town calls cb.onSandbox(), Hall of
   * Mirrors calls cb.onHallway(). Built for every player, every night —
   * unlike the dev-only return gate, these are never gated on dev mode.
   * Doors stand at z = -22, clear of the quest props, the mid-ring
   * singles and the spawn sight corridor; the (0, -23.5) outer accent
   * sits between them like a pillar. Each door faces +Z (the plaza). */
  _buildHubDoors() {
    const woodTex = TextureFactory.createWood();
    const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9, metalness: 0.05 });
    const frame = new THREE.MeshStandardMaterial({ color: 0x241608, roughness: 0.85, metalness: 0.1 });
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.85 });
    this._hubDoors = [];
    this._hubDoorRings = [];
    const DOORS = [
      { x: -7, z: -22, color: this.cfg.primaryColor, title: 'NIGHTMARE TOWN', subtitle: 'cart-parts hunt', dest: 'nightmare' },
      { x: 7, z: -22, color: this.cfg.secondaryColor, title: 'HALL OF MIRRORS', subtitle: 'replay beaten nights', dest: 'mirrors' },
    ];
    for (const d of DOORS) {
      const g = new THREE.Group();
      // Frame posts + lintel beam, taller than the Doorknob's so the sign
      // hangs from the beam above the slab (clearly a sign ABOVE a door).
      g.add(M(new THREE.BoxGeometry(0.24, 4.6, 0.24), frame, [-1.05, 2.3, 0]), M(new THREE.BoxGeometry(0.24, 4.6, 0.24), frame, [1.05, 2.3, 0]));
      g.add(M(new THREE.BoxGeometry(2.34, 0.24, 0.24), frame, [0, 4.6, 0]));
      g.add(M(new THREE.SphereGeometry(0.16, 10, 8), mat(d.color, 1.3), [0, 4.85, 0])); // keystone glow
      // The door slab: wood planks, seams, two iron bands + rivets, knob.
      g.add(M(new THREE.BoxGeometry(1.9, 3.4, 0.14), wood, [0, 1.7, 0]));
      for (const sx of [-0.76, -0.38, 0, 0.38, 0.76]) g.add(M(new THREE.BoxGeometry(0.035, 3.3, 0.02), darkIron, [sx, 1.7, 0.08]));
      for (const by of [0.72, 2.98]) {
        g.add(M(new THREE.BoxGeometry(1.9, 0.16, 0.04), darkIron, [0, by, 0.09]));
        for (const rx of [-0.82, 0.82]) g.add(M(new THREE.SphereGeometry(0.05, 8, 6), brass(), [rx, by, 0.11]));
      }
      g.add(M(new THREE.SphereGeometry(0.22, 14, 12), brass(), [0.62, 1.7, 0.14]));
      // The sign, hanging from the beam on two short chains, double-faced
      // so it reads from the plaza side and from behind.
      const signTex = makeDoorSignTexture(d.title, d.subtitle, d.color);
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.55, roughness: 0.8, metalness: 0.05 });
      for (const cx of [-1.2, 1.2]) g.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), darkIron, [cx, 4.35, 0]));
      g.add(M(new THREE.BoxGeometry(3.3, 1.1, 0.09), wood, [0, 3.95, 0]));
      g.add(M(new THREE.PlaneGeometry(3.1, 0.95), signMat, [0, 3.95, 0.05]));
      g.add(M(new THREE.PlaneGeometry(3.1, 0.95), signMat, [0, 3.95, -0.05], [0, Math.PI, 0]));
      // Floor ring + warm glow pool + a real light, all in the door's
      // colour, so the doorway reads from across the tavern.
      const floorRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.5, 32), new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      floorRing.rotation.x = -Math.PI / 2; floorRing.position.y = 0.07; g.add(floorRing);
      this._hubDoorRings.push(floorRing);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2, 28), new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.04, 1.2); g.add(pool);
      const light = new THREE.PointLight(d.color, 6, 11, 2); light.position.set(0, 2.4, 1.6); g.add(light);
      g.add(halo(1.9, d.color, 0.1));
      g.position.set(d.x, 0, d.z);
      g.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
      this.scene.add(g);
      this._hubDoors.push({ x: d.x, z: d.z, dest: d.dest });
    }
  }
  /** BUILD 0.05 — cart customization: fit the equipped Nightmare Town
   * parts (dev key only) onto the hub cart and rebuild it live, so the
   * player watches the cart change in the CART WORKS bay as they equip /
   * unequip in the builder panel. Story parts are untouched. */
  setSandboxParts(parts) { this.cfg.sandboxParts = [...(parts || [])]; this._rebuildCart(); }
  /** Release a focus close-up (e.g. when the cart-builder panel closes)
   * so the camera eases back to following the player. */
  releaseFocus() { this.focusUntil = 0; this.focusCamPos = null; }
  // ---- world
  _buildArea() {
    const R = this.cfg.area.radius, st = this.cfg.area.style, c = this.cfg;
    const gtex = TextureFactory.createGround(st, c.primaryHex, c.secondaryHex); gtex.repeat.set(R / 6, R / 6);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 6, 48), new THREE.MeshStandardMaterial({ map: gtex, roughness: 0.85, metalness: 0.1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground); this.ground = ground;
    const wtex = TextureFactory.createWall(st, c.primaryHex, c.secondaryHex); wtex.repeat.set(6, 1);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 4, R + 4, 14, 40, 1, true), new THREE.MeshStandardMaterial({ map: wtex, roughness: 0.9, metalness: 0.05, side: THREE.BackSide })); wall.position.y = 7; wall.receiveShadow = true; this.scene.add(wall);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, h = 6 + this.rand() * 7, col = i % 2 ? c.primaryColor : c.secondaryColor; const pil = M(new THREE.BoxGeometry(0.5, h, 0.5), mat(col, 0.7), [Math.cos(a) * (R + 2), h / 2, Math.sin(a) * (R + 2)]); pil.castShadow = true; this.scene.add(pil); }
    const runeTex = st === 'monolith' ? TextureFactory.createRune(c.primaryHex) : null;
    const cardTex = st === 'burrow' ? TextureFactory.createPlayingCard(c.primaryHex) : null;
    const spawnX = 0, spawnZ = R * 0.55; // keep props out of the spawn view (audit A9)
    const clearOfSpawn = (x, z) => Math.hypot(x - spawnX, z - spawnZ) >= 6 && (z < 0 ? Math.hypot(x, z) : z > spawnZ ? Math.hypot(x, z - spawnZ) : Math.abs(x)) >= 4;
    const shadowed = (o) => { o.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; }); return o; };
    // ---- Designed hub layout (not random scatter): a central tavern plaza
    // (tables, bar, hearth — see _buildTavernDressing / _buildHubInterior),
    // the cart builder in its own dedicated east bay, lit paths out to four
    // distinct zones, and a gate framing the spawn path — so the hub reads
    // as a place, not random shapes.
    // Plaza: stone disc + glowing rim at the centre. The cart platform's
    // glow ring moved out to the bay with the cart itself.
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40), new THREE.MeshStandardMaterial({ color: 0x20122e, roughness: 0.8, metalness: 0.15 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; plaza.receiveShadow = true; this.scene.add(plaza);
    const plazaRim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.08, 8, 48), mat(c.secondaryColor, 0.9));
    plazaRim.rotation.x = Math.PI / 2; plazaRim.position.y = 0.06; this.scene.add(plazaRim);
    const platformRing = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.85, 48), new THREE.MeshBasicMaterial({ color: c.primaryColor, transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
    platformRing.rotation.x = -Math.PI / 2; platformRing.position.set(CART_BAY_X, 0.03, CART_BAY_Z); this.scene.add(platformRing);
    // Cart bay floor: its own stone disc + rim, so the bay reads as a
    // designated workshop section rather than bare ground.
    const bayFloor = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), new THREE.MeshStandardMaterial({ color: 0x241631, roughness: 0.8, metalness: 0.2 }));
    bayFloor.rotation.x = -Math.PI / 2; bayFloor.position.set(CART_BAY_X, 0.02, CART_BAY_Z); bayFloor.receiveShadow = true; this.scene.add(bayFloor);
    const bayRim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.08, 8, 48), mat(c.secondaryColor, 0.9));
    bayRim.rotation.x = Math.PI / 2; bayRim.position.set(CART_BAY_X, 0.06, CART_BAY_Z); this.scene.add(bayRim);
    // Zone centres: grove NE, pillar court NW, card garden SW, crystal hollow SE.
    // (Spawn is at +Z / 90°, so no zone sits in the spawn view.)
    const zoneAt = (deg) => { const a = (deg * Math.PI) / 180; return { a, x: Math.cos(a) * R * 0.62, z: Math.sin(a) * R * 0.62 }; };
    const grove = zoneAt(30), court = zoneAt(150), garden = zoneAt(210), hollow = zoneAt(330);
    // Lit paths: one strip + glow line from the plaza edge to each zone, and one
    // from the plaza to the spawn point, so the ground itself reads as a layout.
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x1a0f26, roughness: 0.9, metalness: 0.1 });
    const pathTo = (tx, tz) => {
      const dx = tx, dz = tz, len = Math.hypot(dx, dz) - 5.0, mid = (5.0 + Math.hypot(dx, dz)) / 2, a = Math.atan2(dz, dx);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, len), pathMat);
      strip.position.set(Math.cos(a) * mid, 0.025, Math.sin(a) * mid); strip.rotation.y = Math.PI / 2 - a; strip.receiveShadow = true; this.scene.add(strip);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, len), mat(c.primaryColor, 0.7));
      line.position.set(Math.cos(a) * mid, 0.05, Math.sin(a) * mid); line.rotation.y = Math.PI / 2 - a; this.scene.add(line);
    };
    pathTo(grove.x, grove.z); pathTo(court.x, court.z); pathTo(garden.x, garden.z); pathTo(hollow.x, hollow.z); pathTo(0, R * 0.55); pathTo(CART_BAY_X, CART_BAY_Z); // lit path from the plaza to the cart bay (runs past the assembly pedestal at [6, 0])
    // Gate pillars flanking the spawn path where it meets the plaza.
    const gateKind = st === 'burrow' ? 'stalagmite' : st === 'clockwork' ? 'pillar' : st === 'monolith' ? 'runeSlab' : 'panel';
    // Motivated light: the cart pool now hangs over the cart bay, and the two
    // off-centre pools sit over the grove and the card garden (diagonal pair)
    // instead of at arbitrary offsets.
    if (this._pools && this._pools[0]) this._pools[0].position.set(CART_BAY_X, 5, CART_BAY_Z);
    if (this._pools && this._pools[1]) this._pools[1].position.set(grove.x, 4, grove.z);
    if (this._pools && this._pools[2]) this._pools[2].position.set(garden.x, 4, garden.z);
    // Per-style prop builders, built at the origin; placement sets x/z.
    const makeProp = (kind, s) => {
      let o;
      if (st === 'burrow') {
        if (kind === 'stalagmite') o = M(new THREE.CylinderGeometry(0.2 * s, 0.5 * s, 4 * s, 7), new THREE.MeshStandardMaterial({ color: 0x2a1236, roughness: 0.9 }), [0, 2 * s, 0], [0.12, 0, 0.1]);
        else if (kind === 'mushroom') { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 1.2 * s, 6), mat(0xffffff, 0.3), [0, 0.6 * s, 0]), M(new THREE.ConeGeometry(0.8 * s, 0.7 * s, 10), mat(c.primaryColor, 0.7), [0, 1.4 * s, 0])); for (let d = 0; d < 3; d++) { const da = (d / 3) * Math.PI * 2; gg.add(M(new THREE.SphereGeometry(0.09 * s, 6, 5), mat(0xffffff, 0.8), [Math.cos(da) * 0.45 * s, 1.45 * s, Math.sin(da) * 0.45 * s])); } o = gg; }
        else if (kind === 'crystal') { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.3 * s, 0.4 * s, 0.3 * s, 8), new THREE.MeshStandardMaterial({ color: 0x1a0f22, roughness: 0.9 }), [0, 0.15 * s, 0]), M(new THREE.OctahedronGeometry(0.55 * s), mat(c.secondaryColor, 0.9), [0, 0.9 * s, 0])); o = gg; }
        else o = M(new THREE.BoxGeometry(1.4 * s, 2 * s, 0.06), new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.3 }), [0, 1.4 + this.rand() * 2, 0], [0.2, this.rand() * 6, 0.1]);
      } else if (st === 'clockwork') {
        if (kind === 'gear') { const gg = new THREE.Group(); gg.add(M(new THREE.TorusGeometry(1.1 * s, 0.22 * s, 8, 18), brass())); for (let k = 0; k < 6; k++) { const ka = (k / 6) * Math.PI * 2; gg.add(M(new THREE.BoxGeometry(0.24 * s, 0.34 * s, 0.2 * s), brass(), [Math.cos(ka) * 1.3 * s, Math.sin(ka) * 1.3 * s, 0], [0, 0, ka])); } gg.position.set(0, 1.2 * s, 0); gg.rotation.set(0, this.rand() * 3, (this.rand() - 0.5) * 0.6); o = gg; }
        else if (kind === 'pillar') { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.32 * s, 0.32 * s, 3.4 * s, 10), metal(0x3a2f1a, 0.45), [0, 1.7 * s, 0]), M(new THREE.TorusGeometry(0.42 * s, 0.1 * s, 8, 14), brass(), [0, 3.3 * s, 0], [Math.PI / 2, 0, 0])); o = gg; }
        else { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.7 * s, 0.7 * s, 0.24 * s, 14), metal(0x2a2f3a, 0.4), [0, 1.1 * s, 0], [Math.PI / 2, 0, 0]), M(new THREE.CircleGeometry(0.55 * s, 20), mat(0xfff2c9, 0.7), [0, 1.1 * s, 0.14]), M(new THREE.BoxGeometry(0.06 * s, 0.5 * s, 0.04), mat(c.primaryColor, 1.2), [0, 1.25 * s, 0.16], [0, 0, 0.7]), M(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 1.1 * s, 6), metal(0x2a2f3a, 0.4), [0, 0.55 * s, 0])); gg.rotation.y = this.rand() * 6; o = gg; }
      } else if (st === 'monolith') {
        if (kind === 'runeSlab') o = M(new THREE.BoxGeometry(1.2 * s, 5 * s, 1.2 * s), new THREE.MeshStandardMaterial({ map: runeTex, roughness: 0.85 }), [0, 2.5 * s, 0], [0, this.rand() * 0.6, 0]);
        else if (kind === 'obelisk') { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.5 * s, 0.9 * s, 5.5 * s, 4), new THREE.MeshStandardMaterial({ color: 0x12041f, roughness: 0.85 }), [0, 2.75 * s, 0], [0, Math.PI / 4, 0]), M(new THREE.OctahedronGeometry(0.35 * s), mat(c.primaryColor, 1.2), [0, 5.8 * s, 0])); o = gg; }
        else o = M(new THREE.BoxGeometry(0.9 * s, 0.9 * s, 0.9 * s), new THREE.MeshStandardMaterial({ map: runeTex, roughness: 0.85 }), [0, 0.45 * s, 0], [0.3, this.rand() * 3, 0.2]);
      } else { // void
        if (kind === 'shard') o = M(new THREE.OctahedronGeometry(0.9 * s), mat(this.rand() < 0.5 ? c.primaryColor : c.secondaryColor, 0.8), [0, 1 + this.rand() * 3, 0]);
        else if (kind === 'panel') o = M(new THREE.BoxGeometry(1.6 * s, 2.2 * s, 0.06), new THREE.MeshStandardMaterial({ color: c.secondaryColor, emissive: c.secondaryColor, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0.85 }), [0, 1.6 * s, 0], [0, this.rand() * 6, 0]);
        else { const gg = new THREE.Group(); gg.add(M(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 1.4 * s, 6), metal(0x2a2f3a, 0.4), [0, 0.7 * s, 0]), M(new THREE.SphereGeometry(0.4 * s, 12, 10), mat(c.primaryColor, 1.1), [0, 1.7 * s, 0])); o = gg; }
      }
      return o;
    };
    // Zone rosters: what each zone is made of, per style. Same layout, native props.
    const ZONES = {
      burrow: { grove: ['mushroom', 'mushroom', 'mushroom', 'mushroom', 'mushroom', 'mushroom', 'mushroom', 'stalagmite', 'stalagmite'], court: ['stalagmite', 'stalagmite', 'stalagmite', 'stalagmite', 'stalagmite', 'crystal', 'crystal'], garden: ['card', 'card', 'card', 'card', 'card', 'card', 'crystal'], hollow: ['crystal', 'crystal', 'crystal', 'crystal', 'crystal', 'crystal', 'mushroom', 'mushroom'], accent: ['stalagmite', 'mushroom', 'crystal', 'card'], mid: ['mushroom', 'crystal', 'mushroom'] },
      clockwork: { grove: ['gear', 'gear', 'gear', 'gear', 'gear', 'gear', 'pillar'], court: ['pillar', 'pillar', 'pillar', 'pillar', 'pillar', 'gear', 'gear'], garden: ['clock', 'clock', 'clock', 'clock', 'clock', 'clock', 'pillar'], hollow: ['gear', 'gear', 'gear', 'pillar', 'pillar', 'clock', 'clock'], accent: ['gear', 'pillar', 'clock', 'gear'], mid: ['clock', 'gear', 'pillar'] },
      monolith: { grove: ['runeCube', 'runeCube', 'runeCube', 'runeCube', 'runeCube', 'obelisk'], court: ['runeSlab', 'runeSlab', 'runeSlab', 'runeSlab', 'runeSlab', 'obelisk'], garden: ['obelisk', 'obelisk', 'obelisk', 'obelisk', 'obelisk', 'runeSlab'], hollow: ['obelisk', 'obelisk', 'runeCube', 'runeCube', 'runeCube', 'runeCube'], accent: ['runeSlab', 'obelisk', 'runeCube', 'obelisk'], mid: ['runeCube', 'obelisk', 'runeCube'] },
      void: { grove: ['orb', 'orb', 'orb', 'orb', 'orb', 'shard'], court: ['panel', 'panel', 'panel', 'panel', 'panel', 'orb'], garden: ['shard', 'shard', 'shard', 'shard', 'shard', 'panel'], hollow: ['shard', 'shard', 'orb', 'orb', 'panel', 'panel'], accent: ['shard', 'panel', 'orb', 'shard'], mid: ['orb', 'shard', 'panel'] },
    };
    const zk = ZONES[st] || ZONES.burrow;
    const place = (o, x, z) => { if (!o || !clearOfSpawn(x, z)) return; if (Math.hypot(x - CART_BAY_X, z - CART_BAY_Z) < CART_BAY_KEEPOUT) return; o.position.x = x; o.position.z = z; this.scene.add(shadowed(o)); };
    const cluster = (cx, cz, kinds, spread, sMin, sMax) => { kinds.forEach((kind) => { const a = this.rand() * Math.PI * 2, r = Math.sqrt(this.rand()) * spread, s = sMin + this.rand() * (sMax - sMin); place(makeProp(kind, s), cx + Math.cos(a) * r, cz + Math.sin(a) * r); }); };
    // Arc of props on the far side of a zone, curving around it and facing the plaza.
    const arc = (cx, cz, rad, centreA, kinds, sMin, sMax) => { kinds.forEach((kind, i) => { const t = kinds.length === 1 ? 0.5 : i / (kinds.length - 1); const a = centreA - 0.9 + 1.8 * t; const s = sMin + this.rand() * (sMax - sMin); const o = makeProp(kind, s); if (o) { o.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); place(o, cx + Math.cos(a) * rad, cz + Math.sin(a) * rad); } }); };
    cluster(grove.x, grove.z, zk.grove, 4.5, 0.8, 2.0); // mushroom grove (burrow) / gear pile / cube cluster / orb cluster
    arc(court.x, court.z, 4.5, court.a, zk.court, 0.8, 1.6); // pillar court: colonnade arc
    arc(garden.x, garden.z, 5, garden.a, zk.garden, 0.9, 1.6); // card gallery: floating cards in an arc
    cluster(hollow.x, hollow.z, zk.hollow, 3.5, 0.8, 1.8); // crystal hollow
    place(makeProp(gateKind, 1.8), -4.5, 6.5); place(makeProp(gateKind, 1.8), 4.5, 6.5); // gate pillars
    // Dream Central dressing: the hub is a safe haven / tavern, not a transit
    // hall — warm lamps, a hearth, benches, and the hanging sign (see
    // _buildTavernDressing). Same zones, same layout, same quest flow.
    this._buildTavernDressing({ grove, court, garden, hollow, R });
    this._buildHubInterior({ grove, court, garden, hollow, R });
    // No accents or mid-ring singles on the east side (0°): that is the cart
    // bay now, and nothing random crowds it.
    [30, 150, 180, 210, 270, 300, 330].forEach((deg, i) => { const a = (deg * Math.PI) / 180; place(makeProp(zk.accent[i % zk.accent.length], 0.9 + this.rand() * 0.9), Math.cos(a) * (R - 2.5), Math.sin(a) * (R - 2.5)); }); // sparse outer accents, clear of the spawn sector
    [180, 270].forEach((deg, i) => { const a = (deg * Math.PI) / 180; place(makeProp(zk.mid[i % zk.mid.length], 0.9 + this.rand() * 0.7), Math.cos(a) * R * 0.35, Math.sin(a) * R * 0.35); }); // mid-ring singles between the paths
    // ---- Code rain: strings of falling code far beyond the walls, seen through
    // the fog. One shared canvas texture on 12 distant planes; the tick scrolls
    // the texture offset so the glyphs fall. Additive, dim, cheap (12 draw calls).
    const rainTex = makeCodeRainTexture(); rainTex.repeat.set(1, 2);
    const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.codeRainTex = rainTex;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + this.rand() * 0.3, r = R + 9 + this.rand() * 5;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(5 + this.rand() * 4, 13 + this.rand() * 4), rainMat);
      p.position.set(Math.cos(a) * r, 6.5, Math.sin(a) * r); p.lookAt(0, 6.5, 0); this.scene.add(p);
    }
    // Dust motes: slow-drifting atmosphere so the air has depth.
    const dn = 180, dp = new Float32Array(dn * 3);
    for (let i = 0; i < dn; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * R; dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = 0.4 + Math.random() * 7; dp[i * 3 + 2] = Math.sin(a) * r; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: c.secondaryColor, size: 0.12, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);
    this.cart = new THREE.Group(); this.cart.position.set(CART_BAY_X, 0, CART_BAY_Z); this.cartBay = new THREE.Vector3(CART_BAY_X, 0, CART_BAY_Z); this.scene.add(this.cart); this._rebuildCart();
  }
  /** Dream Central as a safe haven / tavern. ADDED dressing only — the zones,
   * layout, quest flow, Doorknob and cart platform are untouched. Warmth is
   * an added amber layer over the existing pink/cyan palette, never a
   * replacement: a hearth on the plaza's west edge, warm lamp posts beside
   * each lit path, a bench with a glow lamp in every zone, and the hanging
   * "Dream Central" sign over the spawn path. Nothing here sits in the
   * spawn sight corridor (|x| < 4, 0 < z < spawnZ) or on a quest objective:
   * the arch posts stand at |x| = 4.8, the sign hangs high (bottom 2.95u,
   * above the ~2.5u avatar, walkable under), and the hearth/benches/lamps
   * are all ≥ 6u from spawn. */
  _buildTavernDressing({ grove, court, garden, hollow, R }) {
    const c = this.cfg, P = c.primaryColor, Q = c.secondaryColor;
    const woodTex = TextureFactory.createWood();
    const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9, metalness: 0.05 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x2a2233, roughness: 0.9, metalness: 0.05 });
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.85 });
    const warmGlass = (i = 1.6) => mat(0xffe08a, i);
    // Warm ground-glow disc: a light pool that reads as warmth without a light.
    const warmPool = (x, z, r, o = 0.12) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }));
      d.rotation.x = -Math.PI / 2; d.position.set(x, 0.04, z); this.scene.add(d);
    };
    // ---- Hanging "Dream Central" sign over the spawn path (z = 9.5, between
    // the gate pillars at 6.5 and spawn at ~14.3). Two wooden posts flank the
    // path at |x| = 4.8 (outside the sight corridor), a crossbeam, chains,
    // and a double-faced board so it reads from the plaza side too. A warm
    // point light in front of the board lights the lettering for the spawn
    // camera, which faces +Z (south) toward it.
    const signTex = makeDreamCentralSignTexture();
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5, roughness: 0.8, metalness: 0.05 });
    const arch = new THREE.Group(); arch.position.set(0, 0, 9.5);
    arch.add(M(new THREE.BoxGeometry(0.28, 4.8, 0.28), wood, [-4.8, 2.4, 0]), M(new THREE.BoxGeometry(0.28, 4.8, 0.28), wood, [4.8, 2.4, 0]));
    arch.add(M(new THREE.SphereGeometry(0.2, 10, 8), brass(), [-4.8, 4.9, 0]), M(new THREE.SphereGeometry(0.2, 10, 8), brass(), [4.8, 4.9, 0]));
    arch.add(M(new THREE.BoxGeometry(10.2, 0.3, 0.3), wood, [0, 4.55, 0]));
    arch.add(M(new THREE.BoxGeometry(10.2, 0.06, 0.32), mat(P, 0.9), [0, 4.38, 0])); // pink trim under the beam
    for (const cx of [-0.95, 0.95]) arch.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), darkIron, [cx, 4.32, 0]));
    arch.add(M(new THREE.BoxGeometry(2.7, 1.35, 0.09), wood, [0, 3.62, 0]));
    arch.add(M(new THREE.PlaneGeometry(2.55, 1.2), signMat, [0, 3.62, 0.05]));
    const signBack = M(new THREE.PlaneGeometry(2.55, 1.2), signMat, [0, 3.62, -0.05], [0, Math.PI, 0]); arch.add(signBack);
    // Little glow lamps on the arch posts + a warm light washing the sign face.
    for (const s of [-1, 1]) {
      arch.add(M(new THREE.SphereGeometry(0.2, 12, 10), warmGlass(1.8), [s * 4.8, 5.15, 0]));
      arch.add(halo(0.7, 0xffe08a, 0.16));
      arch.children[arch.children.length - 1].position.set(s * 4.8, 5.15, 0);
    }
    const signLight = new THREE.PointLight(0xffc06a, 7, 11, 2); signLight.position.set(0, 3.4, 10.8); this.scene.add(signLight);
    arch.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
    this.scene.add(arch);
    // ---- Hearth on the plaza's west edge (-4.8, 2.2; r 5.28, just inside
    // the plaza rim, off the spawn path and clear of the cart objective at
    // [6, 0]). Stone firebox, glowing ember core, flame cones, crossed logs,
    // a real warm light (flickered in the tick) and a warm pool on the floor.
    const hearth = new THREE.Group(); hearth.position.set(-4.8, 0, 2.2);
    hearth.rotation.y = Math.atan2(4.8, -2.2); // opening faces the plaza centre
    hearth.add(M(new THREE.BoxGeometry(2.0, 0.5, 1.0), stone, [0, 0.25, 0]));
    hearth.add(M(new THREE.BoxGeometry(0.3, 1.7, 0.9), stone, [-0.85, 1.1, 0]), M(new THREE.BoxGeometry(0.3, 1.7, 0.9), stone, [0.85, 1.1, 0]));
    hearth.add(M(new THREE.BoxGeometry(2.0, 0.3, 0.95), stone, [0, 2.05, 0]));
    hearth.add(M(new THREE.BoxGeometry(1.4, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x120806, roughness: 1 }), [0, 1.15, -0.35]));
    hearth.add(M(new THREE.BoxGeometry(0.95, 0.7, 0.16), mat(0xff7722, 2.0), [0, 0.95, -0.28])); // ember core
    const flames = [];
    for (const [fx, fc, fs] of [[-0.22, 0xffcc44, 1], [0.22, 0xff8833, 0.8]]) {
      const f = M(new THREE.ConeGeometry(0.2 * fs, 0.65 * fs, 8), mat(fc, 2.2), [fx, 1.25, -0.2]); hearth.add(f); flames.push(f);
    }
    hearth.add(M(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), wood, [-0.3, 0.85, -0.2], [0, 0, 0.5]), M(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), wood, [0.3, 0.85, -0.2], [0, 0, -0.5]));
    hearth.add(halo(1.6, 0xff7733, 0.12));
    const hearthLight = new THREE.PointLight(0xff7733, 9, 13, 2); hearthLight.position.set(0, 1.3, 0.9); hearth.add(hearthLight);
    this._hearthLight = hearthLight; this._hearthFlames = flames;
    hearth.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
    this.scene.add(hearth);
    warmPool(-4.8, 2.2, 2.4, 0.13);
    // ---- Warm lamp posts beside each lit path (midway out, 1.9u off the
    // strip so they never stand in the walkway): post, brass cap, warm glass
    // globe + halo. Emissive, no extra real lights — the hearth and sign
    // lights carry the real warmth.
    for (const z of [grove, court, garden, hollow]) {
      const a = z.a, mx = Math.cos(a) * 10.5, mz = Math.sin(a) * 10.5;
      const px = -Math.sin(a) * 1.9, pz = Math.cos(a) * 1.9;
      const lamp = new THREE.Group(); lamp.position.set(mx + px, 0, mz + pz);
      lamp.add(M(new THREE.CylinderGeometry(0.07, 0.1, 2.4, 8), darkIron, [0, 1.2, 0]));
      lamp.add(M(new THREE.ConeGeometry(0.3, 0.25, 8), brass(), [0, 2.5, 0]));
      lamp.add(M(new THREE.SphereGeometry(0.24, 12, 10), warmGlass(1.6), [0, 2.32, 0]));
      lamp.add(halo(0.8, 0xffe08a, 0.16));
      lamp.add(M(new THREE.CylinderGeometry(0.3, 0.38, 0.16, 10), darkIron, [0, 0.08, 0]));
      this.scene.add(lamp);
    }
    // ---- A bench with a glow lamp in every zone — somewhere to sit, not just
    // scenery. Set back from the zone centre toward the plaza and 2.2u off
    // the path line, facing the plaza, with a warm pool under it.
    const benchAt = (z) => {
      const a = z.a, bx = Math.cos(a) * 11 + -Math.sin(a) * 2.2, bz = Math.sin(a) * 11 + Math.cos(a) * 2.2;
      const b = new THREE.Group(); b.position.set(bx, 0, bz); b.rotation.y = Math.atan2(-bx, -bz);
      b.add(M(new THREE.BoxGeometry(1.9, 0.14, 0.55), wood, [0, 0.55, 0]));
      b.add(M(new THREE.BoxGeometry(0.14, 0.55, 0.5), wood, [-0.75, 0.28, 0]), M(new THREE.BoxGeometry(0.14, 0.55, 0.5), wood, [0.75, 0.28, 0]));
      b.add(M(new THREE.BoxGeometry(1.9, 0.75, 0.1), wood, [0, 1.0, -0.28], [-0.12, 0, 0]));
      b.add(M(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6), darkIron, [1.05, 0.85, 0]));
      b.add(M(new THREE.SphereGeometry(0.15, 10, 8), warmGlass(1.8), [1.05, 1.15, 0]));
      b.add(halo(0.5, 0xffe08a, 0.15));
      b.children[b.children.length - 1].position.set(1.05, 1.15, 0);
      b.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
      this.scene.add(b);
      warmPool(bx, bz, 1.3, 0.1);
    };
    benchAt(grove); benchAt(court); benchAt(garden); benchAt(hollow);
  }
  /** Dream Central interior, take two: the centre plaza is a tavern floor
   * now that the cart lives in the east bay. Every item is specific and has
   * a purpose — two round tables with chairs (somewhere to sit), a bar
   * counter with a barkeep and a bottle shelf along the west wall, a workbench
   * with tools beside the cart bay (the cart-building theme), three distinct
   * NPCs (barkeep, a seated dreamer asleep at a table, a tinkerer at the
   * bench — none of them the generic cone npcDefault), a "CART WORKS"
   * gateway arch over the bay path, crates + a spare wheel in the bay, and
   * one different focal item per zone so the zones stop looking the same
   * (mushroom table / checker table / card table / telescope). Nothing here
   * sits in the spawn sight corridor (|x| < 4, 0 < z < spawnZ) or on a quest
   * objective: the tables are at z < 0, the bar is on the west wall, and the
   * focals sit on the plaza side of their zones, clear of the Doorknob and
   * Pendulum spots. The hearth, benches, sign and Doorknob are untouched. */
  _buildHubInterior({ grove, court, garden, hollow, R }) {
    const c = this.cfg, P = c.primaryColor, Q = c.secondaryColor;
    const woodTex = TextureFactory.createWood();
    const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9, metalness: 0.05 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x2a2233, roughness: 0.9, metalness: 0.05 });
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.85 });
    const felt = new THREE.MeshStandardMaterial({ color: 0x0d5c33, roughness: 0.95, metalness: 0.05 });
    const shadowed = (o) => { o.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; }); return o; };
    const add = (o, x, z, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; this.scene.add(shadowed(o)); return o; };
    const warmPool = (x, z, r, o = 0.1) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }));
      d.rotation.x = -Math.PI / 2; d.position.set(x, 0.04, z); this.scene.add(d);
    };
    // ---- A chair that faces a point (tx, tz): back at local -z, seat faces +z.
    const chair = (x, z, tx, tz) => {
      const g = new THREE.Group();
      g.add(M(new THREE.BoxGeometry(0.55, 0.09, 0.55), wood, [0, 0.48, 0]));
      g.add(M(new THREE.BoxGeometry(0.55, 0.7, 0.08), wood, [0, 0.9, -0.26], [-0.1, 0, 0]));
      for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]])
        g.add(M(new THREE.CylinderGeometry(0.04, 0.04, 0.48, 6), darkIron, [lx, 0.24, lz]));
      return add(g, x, z, Math.atan2(tx - x, tz - z));
    };
    // ---- A round tavern table: pedestal, a brass mug and a lit candle on top.
    const table = (x, z) => {
      const g = new THREE.Group();
      g.add(M(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 20), wood, [0, 0.78, 0]));
      g.add(M(new THREE.CylinderGeometry(0.09, 0.14, 0.78, 8), darkIron, [0, 0.39, 0]));
      g.add(M(new THREE.CylinderGeometry(0.5, 0.55, 0.08, 12), darkIron, [0, 0.04, 0]));
      g.add(M(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 8), brass(), [0.45, 0.92, 0.2]));
      g.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), mat(0xffffff, 0.3), [-0.35, 0.93, -0.25]));
      g.add(M(new THREE.SphereGeometry(0.05, 8, 6), mat(0xffcc66, 2.0), [-0.35, 1.06, -0.25]));
      const ch = halo(0.35, 0xffcc66, 0.15); ch.position.set(-0.35, 1.06, -0.25); g.add(ch);
      add(g, x, z);
      warmPool(x, z, 1.4, 0.08);
      return g;
    };
    // ---- Central rug + two tables with chairs (south half of the plaza, clear
    // of the spawn corridor). The dreamer sleeps in the south chair of table A.
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshStandardMaterial({ color: 0x40101f, roughness: 0.95 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.015, 0); this.scene.add(rug);
    const rugRim = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 8, 40), mat(P, 0.8));
    rugRim.rotation.x = Math.PI / 2; rugRim.position.set(0, 0.03, 0); this.scene.add(rugRim);
    table(-2.4, -2.6); table(2.6, -2.2);
    chair(-2.4, -4.1, -2.4, -2.6); chair(-3.9, -2.6, -2.4, -2.6); chair(-0.9, -2.6, -2.4, -2.6);
    chair(2.6, -3.7, 2.6, -2.2); chair(1.1, -2.2, 2.6, -2.2); chair(4.1, -2.2, 2.6, -2.2);
    // ---- The seated dreamer: a slumped hooded figure in a teal cloak,
    // asleep in table A's south chair, one arm resting toward the table.
    const dreamer = new THREE.Group();
    dreamer.add(M(new THREE.CylinderGeometry(0.3, 0.55, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x0e4a5a, roughness: 0.85 }), [0, 0.55, 0]));
    dreamer.add(M(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: 0x0e4a5a, roughness: 0.85 }), [0, 1.15, -0.05], [0.35, 0, 0]));
    dreamer.add(M(new THREE.SphereGeometry(0.2, 10, 8), mat(0x1a0a28, 0.4), [0, 1.1, 0.12]));
    dreamer.add(M(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), mat(0xffe9bb, 0.2), [0.3, 0.85, 0.3], [0.9, 0, -0.4]));
    add(dreamer, -2.4, -4.05, 0);
    // ---- The bar: counter + brass trim + bottles along the west wall, the
    // barkeep behind it, and a two-tier bottle shelf behind him.
    const bar = new THREE.Group();
    bar.add(M(new THREE.BoxGeometry(1.0, 1.05, 4.4), wood, [0, 0.53, 0]));
    bar.add(M(new THREE.BoxGeometry(1.25, 0.09, 4.7), stone, [0, 1.1, 0]));
    bar.add(M(new THREE.BoxGeometry(0.06, 0.5, 4.4), brass(), [0.52, 0.8, 0]));
    for (const [bx, bc] of [[-0.3, 0xff007f], [0.1, 0x00f3ff], [0.35, 0xffaa33]])
      bar.add(M(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), glassMat(bc, 0.8), [bx, 1.32, 1.2]));
    bar.add(M(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 8), brass(), [-0.2, 1.24, -1.4]));
    add(bar, -16, 0);
    warmPool(-16, 0, 2.2, 0.09);
    // ---- The barkeep: broad, green apron over a cream shirt, flat cap,
    // towel over one shoulder, one arm resting on the counter.
    const barkeep = new THREE.Group();
    barkeep.add(M(new THREE.CylinderGeometry(0.42, 0.62, 1.35, 12), new THREE.MeshStandardMaterial({ color: 0x1e4d2e, roughness: 0.8 }), [0, 1.05, 0]));
    barkeep.add(M(new THREE.BoxGeometry(0.62, 0.8, 0.06), mat(0xffe9bb, 0.25), [0, 1.25, 0.5]));
    barkeep.add(M(new THREE.SphereGeometry(0.32, 12, 10), mat(0xe8b88a, 0.25), [0, 2.0, 0]));
    barkeep.add(M(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.9 }), [0, 2.28, 0]));
    barkeep.add(M(new THREE.BoxGeometry(0.4, 0.04, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.9 }), [0, 2.24, 0.32]));
    barkeep.add(M(new THREE.BoxGeometry(0.16, 0.5, 0.05), mat(0xffffff, 0.3), [-0.45, 1.55, 0.25], [0, 0, 0.15]));
    barkeep.add(M(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6), mat(0x1e4d2e, 0.3), [0.55, 1.25, 0.3], [0, 0, -0.9]));
    add(barkeep, -17.4, 0, Math.PI / 2);
    const shelf = new THREE.Group();
    shelf.add(M(new THREE.BoxGeometry(0.5, 2.2, 3.6), wood, [0, 1.1, 0]));
    shelf.add(M(new THREE.BoxGeometry(0.6, 0.08, 3.6), wood, [0.05, 0.9, 0]));
    shelf.add(M(new THREE.BoxGeometry(0.6, 0.08, 3.6), wood, [0.05, 1.7, 0]));
    for (let i = 0; i < 5; i++) {
      const bc = [0xff007f, 0x00f3ff, 0xffaa33, 0x39ff88, 0xb700ff][i];
      shelf.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 8), glassMat(bc, 0.8), [0.32, 1.14, -1.4 + i * 0.7]));
      shelf.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 8), glassMat(bc, 0.8), [0.32, 1.94, -1.4 + i * 0.7]));
    }
    add(shelf, -18.6, 0); // long side runs along z like the bar; bottles face +x toward the barkeep
    // ---- The workbench, beside the cart bay (south side of the bay path):
    // tools on top, a spare gear and coil, a parts crate underneath, and a
    // little glow lamp so the tinkerer can see what he is doing.
    const bench = new THREE.Group();
    bench.add(M(new THREE.BoxGeometry(1.1, 0.12, 2.4), wood, [0, 0.95, 0]));
    for (const [lx, lz] of [[-0.45, -1.05], [0.45, -1.05], [-0.45, 1.05], [0.45, 1.05]])
      bench.add(M(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), darkIron, [lx, 0.48, lz]));
    bench.add(M(new THREE.BoxGeometry(1.0, 0.06, 2.2), wood, [0, 0.3, 0]));
    bench.add(M(new THREE.BoxGeometry(0.5, 0.5, 0.5), wood, [0, 0.58, -0.6])); // parts crate on the lower shelf
    bench.add(M(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6), wood, [-0.25, 1.06, -0.6], [0, 0, 1.2])); // hammer
    bench.add(M(new THREE.BoxGeometry(0.22, 0.09, 0.09), darkIron, [-0.02, 1.2, -0.6]));
    bench.add(M(new THREE.BoxGeometry(0.5, 0.05, 0.09), metal(0xd8d8e0, 0.25), [0.2, 1.05, 0.3], [0, 0.5, 0])); // wrench
    const spareGear = ITEMS.gear(P, Q); spareGear.scale.setScalar(0.45); spareGear.position.set(-0.2, 1.28, 0.7); spareGear.rotation.set(0.3, 0.4, 0); bench.add(spareGear);
    const spareCoil = ITEMS.coil(P, Q); spareCoil.scale.setScalar(0.35); spareCoil.position.set(0.25, 1.2, -0.2); bench.add(spareCoil);
    bench.add(M(new THREE.SphereGeometry(0.13, 10, 8), mat(0xffe08a, 1.8), [0.3, 1.18, -1.0]));
    const bl = halo(0.5, 0xffe08a, 0.15); bl.position.set(0.3, 1.18, -1.0); bench.add(bl);
    add(bench, 11.5, -3.4);
    warmPool(11.5, -3.4, 1.6, 0.09);
    // ---- The tinkerer: leaning over the bench toward the cart bay, brass
    // apron, goggles pushed up on his forehead, wrench in hand.
    const tinkerer = new THREE.Group();
    tinkerer.add(M(new THREE.CylinderGeometry(0.3, 0.38, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x4a2e12, roughness: 0.85 }), [0, 0.85, 0], [0.35, 0, 0]));
    tinkerer.add(M(new THREE.BoxGeometry(0.5, 0.7, 0.06), brass(), [0, 0.9, 0.32], [0.35, 0, 0]));
    tinkerer.add(M(new THREE.SphereGeometry(0.28, 12, 10), mat(0xe8b88a, 0.25), [0, 1.55, 0.22]));
    tinkerer.add(M(new THREE.TorusGeometry(0.09, 0.03, 6, 12), glassMat(Q, 0.9), [-0.11, 1.62, 0.42]));
    tinkerer.add(M(new THREE.TorusGeometry(0.09, 0.03, 6, 12), glassMat(Q, 0.9), [0.11, 1.62, 0.42]));
    tinkerer.add(M(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6), mat(0x4a2e12, 0.3), [0.3, 1.15, 0.45], [1.1, 0, -0.3]));
    tinkerer.add(M(new THREE.BoxGeometry(0.08, 0.5, 0.05), metal(0xd8d8e0, 0.25), [0.42, 1.05, 0.72], [1.1, 0, -0.3]));
    tinkerer.add(M(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 6), darkIron, [-0.15, 0.35, -0.1]));
    tinkerer.add(M(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 6), darkIron, [0.15, 0.35, -0.1]));
    add(tinkerer, 10.3, -3.4, Math.PI / 2);
    // ---- "CART WORKS" gateway arch over the bay path: two posts, a beam,
    // and a double-faced hanging board so it reads from the plaza side too.
    const signTex = makeCartWorksSignTexture();
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5, roughness: 0.8, metalness: 0.05 });
    const gate = new THREE.Group();
    gate.add(M(new THREE.BoxGeometry(0.24, 4.2, 0.24), wood, [0, 2.1, -2.2]), M(new THREE.BoxGeometry(0.24, 4.2, 0.24), wood, [0, 2.1, 2.2]));
    gate.add(M(new THREE.SphereGeometry(0.17, 10, 8), brass(), [0, 4.3, -2.2]), M(new THREE.SphereGeometry(0.17, 10, 8), brass(), [0, 4.3, 2.2]));
    gate.add(M(new THREE.BoxGeometry(0.26, 0.26, 5.0), wood, [0, 4.05, 0]));
    for (const cz of [-1.2, 1.2]) gate.add(M(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), darkIron, [0, 3.75, cz]));
    gate.add(M(new THREE.BoxGeometry(0.08, 1.05, 3.1), wood, [0, 3.15, 0]));
    gate.add(M(new THREE.PlaneGeometry(2.95, 0.95), signMat, [0.05, 3.15, 0], [0, Math.PI / 2, 0]));
    gate.add(M(new THREE.PlaneGeometry(2.95, 0.95), signMat, [-0.05, 3.15, 0], [0, -Math.PI / 2, 0]));
    gate.add(M(new THREE.TorusGeometry(0.28, 0.07, 8, 18), metal(0x2a2f3a, 0.3), [0, 2.45, 0], [0, Math.PI / 2, 0]));
    add(gate, 9.8, 0);
    // ---- Bay dressing: crates of parts and a spare wheel leaning on one.
    const crate = (x, z, s = 1, ry = 0, y = 0) => {
      const g = new THREE.Group();
      g.add(M(new THREE.BoxGeometry(0.9 * s, 0.9 * s, 0.9 * s), wood, [0, 0.45 * s, 0]));
      g.add(M(new THREE.BoxGeometry(0.94 * s, 0.1 * s, 0.94 * s), darkIron, [0, 0.45 * s, 0]));
      add(g, x, z, ry); g.position.y = y; return g; // y set after add(): add() resets position to ground level
    };
    crate(17.6, 2.6, 1, 0.4); crate(17.6, 2.6, 0.75, 1.1, 0.9); crate(17.2, -2.9, 0.9, 0.2);
    const spareWheel = ITEMS.wheel(P, Q); spareWheel.scale.setScalar(0.9);
    add(spareWheel, 18.3, -1.4, 0.3); spareWheel.position.y = 0.55; spareWheel.rotation.x = -0.3;
    // ---- One different focal item per zone, on the plaza side of the zone
    // (opposite the bench, which is offset the other way): grove gets a
    // mushroom-cap table with stump stools, the court a stone checker table,
    // the garden a green-felt card table with dealt cards, the hollow a brass
    // telescope on a tripod. Same zones, same layout — different furniture.
    const focalPos = (z, r, off) => { const a = z.a; return { x: Math.cos(a) * r + Math.sin(a) * off, z: Math.sin(a) * r - Math.cos(a) * off }; };
    const gf = focalPos(grove, 12.5, 2.2);
    const mushTable = new THREE.Group();
    mushTable.add(M(new THREE.CylinderGeometry(0.28, 0.36, 0.8, 8), mat(0xffffff, 0.3), [0, 0.4, 0]));
    mushTable.add(M(new THREE.CylinderGeometry(1.0, 0.85, 0.14, 16), mat(P, 0.7), [0, 0.86, 0]));
    for (let d = 0; d < 4; d++) { const da = (d / 4) * Math.PI * 2; mushTable.add(M(new THREE.SphereGeometry(0.09, 6, 5), mat(0xffffff, 0.8), [Math.cos(da) * 0.6, 0.95, Math.sin(da) * 0.6])); }
    mushTable.add(M(new THREE.SphereGeometry(0.13, 10, 8), mat(0xffe08a, 1.8), [0, 1.05, 0]));
    const mh = halo(0.5, 0xffe08a, 0.15); mh.position.set(0, 1.05, 0); mushTable.add(mh);
    add(mushTable, gf.x, gf.z);
    for (const [sx, sz] of [[1.5, 0.6], [-1.4, -0.8]]) { const stump = new THREE.Group(); stump.add(M(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 8), wood, [0, 0.25, 0])); add(stump, gf.x + sx, gf.z + sz); }
    warmPool(gf.x, gf.z, 1.6, 0.08);
    const cf = focalPos(court, 12.5, 2.2);
    const checkTable = new THREE.Group();
    checkTable.add(M(new THREE.BoxGeometry(1.5, 0.12, 1.5), stone, [0, 0.78, 0]));
    checkTable.add(M(new THREE.CylinderGeometry(0.1, 0.16, 0.78, 8), stone, [0, 0.39, 0]));
    for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 4; iz++)
      checkTable.add(M(new THREE.BoxGeometry(0.3, 0.03, 0.3), (ix + iz) % 2 ? mat(0x11131a, 0.3) : mat(0xffe9bb, 0.3), [-0.45 + ix * 0.3, 0.86, -0.45 + iz * 0.3]));
    checkTable.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), brass(), [-0.3, 0.9, 0.15]));
    checkTable.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), mat(P, 1.0), [0.3, 0.9, -0.15]));
    checkTable.add(M(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), brass(), [0.0, 0.9, 0.3]));
    add(checkTable, cf.x, cf.z, 0.5);
    chair(cf.x + 1.6, cf.z + 0.4, cf.x, cf.z); chair(cf.x - 1.6, cf.z - 0.4, cf.x, cf.z);
    warmPool(cf.x, cf.z, 1.6, 0.08);
    const gdf = focalPos(garden, 12.5, 2.2);
    const cardTable = new THREE.Group();
    cardTable.add(M(new THREE.CylinderGeometry(0.9, 0.9, 0.09, 20), felt, [0, 0.78, 0]));
    cardTable.add(M(new THREE.TorusGeometry(0.9, 0.05, 8, 24), brass(), [0, 0.78, 0], [Math.PI / 2, 0, 0]));
    cardTable.add(M(new THREE.CylinderGeometry(0.09, 0.14, 0.78, 8), darkIron, [0, 0.39, 0]));
    cardTable.add(M(new THREE.CylinderGeometry(0.5, 0.55, 0.08, 12), darkIron, [0, 0.04, 0]));
    for (const [cx, cz, cr] of [[-0.35, 0.15, 0.4], [0.3, -0.2, -0.5], [0.05, 0.35, 0.9]]) {
      cardTable.add(M(new THREE.BoxGeometry(0.28, 0.02, 0.4), mat(0xffffff, 0.4), [cx, 0.84, cz], [0, cr, 0]));
      cardTable.add(M(new THREE.BoxGeometry(0.2, 0.025, 0.3), mat(P, 1.0), [cx, 0.845, cz], [0, cr, 0]));
    }
    add(cardTable, gdf.x, gdf.z);
    chair(gdf.x + 1.5, gdf.z + 0.5, gdf.x, gdf.z); chair(gdf.x - 1.5, gdf.z - 0.5, gdf.x, gdf.z);
    warmPool(gdf.x, gdf.z, 1.6, 0.08);
    const hf = focalPos(hollow, 12, 2.6);
    const scope = new THREE.Group();
    for (let li = 0; li < 3; li++) {
      const la = (li / 3) * Math.PI * 2;
      scope.add(M(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), darkIron, [Math.cos(la) * 0.45, 0.8, Math.sin(la) * 0.45], [-Math.sin(la) * 0.38, 0, Math.cos(la) * 0.38]));
    }
    scope.add(M(new THREE.CylinderGeometry(0.22, 0.26, 1.6, 12), brass(), [0, 1.95, 0], [0.85, 0, 0]));
    scope.add(M(new THREE.CylinderGeometry(0.1, 0.14, 0.35, 8), darkIron, [0, 1.28, -0.68], [0.85, 0, 0]));
    scope.add(M(new THREE.SphereGeometry(0.16, 10, 8), glassMat(Q, 0.9), [0, 2.55, 0.68]));
    const sh = halo(0.6, Q, 0.12); sh.position.set(0, 2.55, 0.68); scope.add(sh);
    add(scope, hf.x, hf.z, 0.8);
    warmPool(hf.x, hf.z, 1.4, 0.08);
  }
  _rebuildCart() {
    this.cart.clear(); const c = this.cfg;
    // Raised stone platform + glow rim — a platform, not a puddle.
    const stone = new THREE.MeshStandardMaterial({ color: 0x1a0f22, roughness: 0.85, metalness: 0.2 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 0.5, 28), stone); base.position.y = 0.25; base.receiveShadow = true; base.castShadow = true; this.cart.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3, 0.08, 8, 40), mat(c.secondaryColor, 1.1)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.52; this.cart.add(rim);
    const parts = buildCartParts(c.cartParts, c.primaryColor, c.secondaryColor, { baseCart: true, sandboxParts: c.sandboxParts || [], underglowOwned: !!c.underglowOwned, underglowOn: !!c.underglowOn }); parts.scale.setScalar(1.5); // Wheels sit on the platform: wheel line local y=-1.4, radius 0.45, x1.5 -> centre 2.1, base 0.675, so y 3.28 puts the tyres on the platform top (0.5).
    parts.position.y = 3.28; this.cart.add(parts);
    // Dedicated bay light: a pink point light above the cart so it reads
    // clearly in its section and pops in the prologue close-up.
    const bayLight = new THREE.PointLight(c.primaryColor, 10, 14, 1.5); bayLight.position.set(0, 5.5, 1.5); this.cart.add(bayLight);
    const post = M(new THREE.CylinderGeometry(0.06, 0.06, 7, 6), new THREE.MeshBasicMaterial({ color: c.secondaryColor, transparent: true, opacity: 0.35 }), [0, 3.5, 0]); this.cart.add(post);
  }
  _buildProps() {
    const c = this.cfg, R = c.area.radius, P = c.primaryColor, Q = c.secondaryColor; this.props = [];
    // Quest items must stay clear of the spawn + the camera's initial sight
    // line, or a scaled-up item + its 30u beam fills the first screen.
    const spawnX = 0, spawnZ = R * 0.55;
    const clearSpot = (x, z) => Math.hypot(x - spawnX, z - spawnZ) >= 10 && !(Math.abs(x) < 4 && z > 0 && z < spawnZ);
    const fixSpot = (x, z) => {
      if (clearSpot(x, z)) return { x, z };
      let dx = x - spawnX, dz = z - spawnZ, d = Math.hypot(dx, dz) || 1;
      let nx = spawnX + (dx / d) * 10, nz = spawnZ + (dz / d) * 10;
      if (Math.abs(nx) < 4 && nz > 0 && nz < spawnZ) nx = nx < 0 ? -4.5 : 4.5;
      return { x: nx, z: nz };
    };
    c.objectives.forEach((o, oi) => {
      const n = o.type === 'collect' ? o.count || 1 : 1;
      let spots = (o.at && o.at.length ? o.at.map(([x, z]) => ({ x, z })) : placeAround(n, R, this.rand, 8));
      // Re-roll random spots that land on the spawn view; nudge explicit ones.
      spots = spots.map((s) => {
        if (clearSpot(s.x, s.z)) return s;
        if (o.at && o.at.length) return fixSpot(s.x, s.z);
        for (let t = 0; t < 8; t++) { const [r] = placeAround(1, R, this.rand, 8); if (clearSpot(r.x, r.z)) return r; }
        return fixSpot(s.x, s.z);
      });
      for (let k = 0; k < n; k++) {
        const s = spots[k % spots.length]; let obj, r = 3.0;
        if (o.type === 'collect') { const it = o.item || {}; obj = it.build ? it.build(P, Q) : (ITEMS[it.shape || 'gem'] || ITEMS.gem)(P, Q); obj.position.set(s.x, 1.6, s.z); }
        else if (o.type === 'talk') { obj = o.id === 'doorknob' ? doorNPC(P, Q) : o.id === 'pendulum' ? pendulumNPC(P, Q) : (o.npc && o.npc.build ? o.npc.build(P, Q) : npcDefault(P, Q)); obj.position.set(s.x, 0, s.z); r = 3.6; }
        else if (o.type === 'activate') { obj = new THREE.Group(); obj.add(M(new THREE.CylinderGeometry(0.7, 0.9, 1, 12), new THREE.MeshStandardMaterial({ color: 0x1a0a28 }), [0, 0.5, 0]), M(new THREE.SphereGeometry(0.4, 12, 10), mat(P, 1.2), [0, 1.3, 0])); obj.position.set(s.x, 0, s.z); r = 2.8; }
        else { obj = new THREE.Group(); obj.add(M(new THREE.TorusGeometry(2.6, 0.12, 8, 30), mat(Q, 1), [0, 0.15, 0], [Math.PI / 2, 0, 0])); if (ITEMS[o.id]) obj.add(ITEMS[o.id](P, Q)); obj.position.set(s.x, 0, s.z); r = 2.8; }
        if (o.type === 'collect' || o.type === 'activate') obj.scale.setScalar(2); // P6: pick-up props ×2
        obj.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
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
    a.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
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
    rig.group.traverse((m) => { if (m.isMesh && m.material && !m.material.transparent) m.castShadow = true; });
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
      this.finished = true; this._emit('questComplete', {}); this.audio.playChime();
      this._prologueCartSequence();
    }
  }
  /** Prologue cart sequence (quest complete): the cart is already standing in
   * its east-bay section — Ego turns to face it, the camera eases into a
   * real close-up from the far side of the cart (cart in the foreground,
   * Ego behind it looking at it), Ego says his line through the dialogue
   * system, then the scene fades to black and hands over to App, which
   * carries the fade through the garage and into the level. The line waits
   * for the Narrator's questComplete line to finish first (its length is
   * read from the story script with the same beat arithmetic Narrator._play
   * uses, so the two Ego lines never talk over each other). Events: the
   * 'prologueFade' emission is App's cue to fade the hub overlay to black;
   * cb.onComplete fires ~0.95s into the fade. skip() does NOT run this —
   * it stays a fast 300ms handover, so dev testing is unaffected. */
  _prologueCartSequence() {
    const cartPos = this.cart.position.clone();
    // Ego turns to face the cart and stays facing it (movement is locked
    // once finished, so the tick never turns him away again).
    this.avatar.rotation.y = Math.atan2(cartPos.x - this.pos.x, cartPos.z - this.pos.z);
    // How long the Narrator's questComplete line runs: each beat's hold plus
    // the 0.25s beat gap Narrator._play adds. Falls back to 0 (line at once)
    // when the night has no questComplete line.
    let doneMs = 0;
    const doneLine = ((this.cfg.story && this.cfg.story.lines) || []).find((l) => l.when && l.when.type === 'questComplete');
    if (doneLine) {
      const beats = doneLine.beats || [{ speaker: doneLine.speaker, text: doneLine.text, hold: doneLine.hold }];
      doneMs = beats.reduce((s, b) => s + ((b.hold ?? Math.max(2.2, (typeof b.text === 'string' ? b.text.length : 8) * 0.055)) * 1000 + 250), 0);
    }
    const lineAt = doneMs + 600;
    const fadeAt = lineAt + 3800; // the line has ~3.8s on screen to be read
    const totalMs = fadeAt + 950; // ~0.95s of black before the handover
    // Close-up: camera on the far side of the cart from Ego, offset to one
    // side for a 3/4 view, low enough to see the cart, not the sky — closer
    // than the old 3s follow-camera focus (about 5.5u out instead of 8u).
    const toEgo = new THREE.Vector3(this.pos.x - cartPos.x, 0, this.pos.z - cartPos.z);
    if (toEgo.lengthSq() < 1e-4) toEgo.set(-1, 0, 0); toEgo.normalize();
    const side = new THREE.Vector3(-toEgo.z, 0, toEgo.x);
    const camPos = cartPos.clone().addScaledVector(toEgo, -5.2).addScaledVector(side, 2.1); camPos.y = 3.0;
    this.focus(this.cart, totalMs / 1000, { camPos });
    this.focusPos.y = 2.6; // look at the cart body, not the platform base
    // Ego's line, through the same dialogue path as every Narrator line
    // (cb.onDialogue -> App showLine -> the dialogue banner). The clip is
    // Chris's own Dec 4 recording ('prologue-cart'); showLine plays l.clip.
    this.timers.push(setTimeout(() => {
      const line = { id: 'prologue-cart', speaker: 'ego', name: 'Ego', color: '#00f3ff', text: "Alright, now let's see how this baby rides", hold: 4.2, clip: 'prologue-cart' };
      if (this.cb.onDialogue) this.cb.onDialogue(line); this._emit('dialogue', line);
    }, lineAt));
    // Fade to black, then hand over (App fades the garage back in from it).
    this.timers.push(setTimeout(() => this._emit('prologueFade', {}), fadeAt));
    this.timers.push(setTimeout(() => this.cb.onComplete && this.cb.onComplete({ objectives: this.quest.view() }), totalMs));
  }
  _loop() {
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      if (this.paused) { this.clock.getDelta(); this.fx.render(true); return; }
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
      this.props.forEach((p) => {
        // Talk props keep facing the player (and the Doorknob keeps blinking)
        // even after the talk triggers, so he stays facing Ego through the
        // whole close-up dialogue instead of freezing mid-turn.
        if (p.o.type === 'talk') p.obj.lookAt(this.pos.x, p.obj.position.y, this.pos.z);
        if (p.obj.userData.eyes) { const bt = (el + p.ph) % 3.7; const es = bt < 0.14 ? 0.12 : 1; p.obj.userData.eyes.forEach((e) => { e.scale.y = es; }); }
        if (p.taken) return;
        if (p.o.type !== 'talk') p.obj.rotation.y += dt * 1.2; // talk props face the player via lookAt above, never spin
        if (p.o.type === 'collect') p.obj.position.y = p.baseY + Math.sin(el * 2 + p.ph) * 0.25;
        if (p.obj.userData.bob) p.obj.userData.bob.rotation.z = Math.sin(el * 1.4 + p.ph) * 0.45;
        if (p.ring) { p.ring.scale.setScalar(1 + Math.sin(el * 2 + p.ph) * 0.12); p.ring.material.opacity = 0.35 + Math.sin(el * 2 + p.ph) * 0.15; }
        if (Math.hypot(p.obj.position.x - this.pos.x, p.obj.position.z - this.pos.z) < p.r) this._trigger(p);
      });
      const D = 8, H = 4.6, cx = this.pos.x + Math.sin(this.yaw) * D, cz = this.pos.z + Math.cos(this.yaw) * D;
      // While a focus close-up is active the camera eases toward the close-up
      // position instead of the follow position (same smoothing, so it eases
      // in and back out); otherwise it follows the player as before.
      const focusCam = this.focusCamPos && this.focusUntil && now < this.focusUntil ? this.focusCamPos : null;
      if (!focusCam) this.focusCamPos = null;
      this.camera.position.lerp(focusCam || new THREE.Vector3(cx, H, cz), 1 - Math.exp(-8 * dt));
      if (this.shakeT > 0) { this.camera.position.x += (Math.random() - 0.5) * this.shakeT * 0.4; this.shakeT = Math.max(0, this.shakeT - dt * 2); }
      const look = this.focusUntil && now < this.focusUntil ? this.focusPos : this.pos.clone().add(new THREE.Vector3(0, 1.6, 0)); this._look = this._look || look.clone(); this._look.lerp(look, 1 - Math.exp(-5 * dt)); this.camera.lookAt(this._look);
      this.glow.position.set(this.pos.x, 4, this.pos.z); this.audio.updateListener(this.camera);
      if (this._sandboxGateRing) this._sandboxGateRing.rotation.z += dt * 0.8;
      if (this._hubDoorRings) this._hubDoorRings.forEach((r) => { r.rotation.z += dt * 0.8; });
      // BUILD 0.12 — the two public tavern doors: walking into one leaves
      // the hub for the right place (fires once; the scene is disposed on
      // the switch). Both are open — no lock yet.
      if (this._hubDoors && !this._doorFired) {
        for (const d of this._hubDoors) {
          if (Math.hypot(this.pos.x - d.x, this.pos.z - d.z) < 2.8) {
            this._doorFired = true;
            if (d.dest === 'nightmare' && this.cb.onSandbox) this.cb.onSandbox();
            else if (d.dest === 'mirrors' && this.cb.onHallway) this.cb.onHallway();
            break;
          }
        }
      }
      // Dev-only return gate to the sandbox: walking into it leaves the hub
      // for Nightmare Town (fires once; the scene is disposed on the switch).
      if (this.cfg.devSandbox && this._sandboxGate && !this._sandboxFired) {
        if (Math.hypot(this.pos.x - this._sandboxGate.x, this.pos.z - this._sandboxGate.z) < 3) { this._sandboxFired = true; if (this.cb.onSandbox) this.cb.onSandbox(); }
      }
      if (this.dust) this.dust.rotation.y += dt * 0.01;
      if (this._hearthLight) this._hearthLight.intensity = 9 + Math.sin(el * 7.3) * 1.4 + Math.sin(el * 13.1) * 0.8; // hearth flicker
      if (this._hearthFlames) this._hearthFlames.forEach((f, i) => { const s = 1 + Math.sin(el * 9 + i * 2.1) * 0.12; f.scale.set(s, 1 + Math.sin(el * 11 + i) * 0.18, s); });
      if (this.codeRainTex) this.codeRainTex.offset.y += dt * 0.035; // code rain falls
      this.lastState += dt; if (this.lastState >= 0.1) { this.lastState = 0; this._emitState(); }
      this.fx.render();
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
    if (this.fx) this.fx.dispose();
    this.renderer.dispose(); this.renderer.domElement.remove(); if (this.audio.ctx) this.audio.ctx.close().catch(() => {});
  }
}
