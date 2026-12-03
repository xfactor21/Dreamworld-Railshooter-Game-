import * as THREE from 'three';
import { STORY } from './dreamworld.story.js';
import { TextureFactory } from '../textures.js';

// 4 unique grunt designs per world (none repeat across worlds) + 1 boss each.
// kind = role: shooter / diver (kamikaze) / sniper / tank. face = model turns to face the player.
const mat = (c, g = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: g, roughness: 0.35, metalness: 0.6, ...o });
const dark = (c = 0x15081f) => mat(c, 0.05);
const M = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); return x; };
const G = (...k) => { const g = new THREE.Group(); if (k.length) g.add(...k); return g; };
const B = THREE.BoxGeometry, C = THREE.CylinderGeometry, T = THREE.TorusGeometry, K = THREE.ConeGeometry;
const S = (r) => new THREE.SphereGeometry(r, 14, 12);
const tx = {}; const card = () => (tx.card ||= TextureFactory.createPlayingCard('#ff0055'));
const spike = (g, dir, len, m) => { const s = M(new K(0.28, len, 6), m); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); s.position.copy(dir).multiplyScalar(1.8 + len / 2); g.add(s); };

export const ENEMY_DEFS = {
  1: { // Burrow Floor
    grunts: [
      { name: 'CARD KNIGHT', kind: 'shooter', face: true, build: (P, Q) => G(M(new B(1.9, 2.9, 0.28), new THREE.MeshStandardMaterial({ map: card(), roughness: 0.3 })), M(S(0.65), mat(Q, 0.6), [0, 2.1, 0]), M(new C(0.06, 0.06, 4.4), dark(0xcccccc), [1.5, 0.2, 0.2]), M(new K(0.3, 0.9, 8), mat(P, 0.9), [1.5, 2.6, 0.2])) },
      { name: 'MAD TEAPOT', kind: 'diver', build: (P, Q) => G(M(S(1.3), mat(P, 0.5)), M(new C(0.2, 0.45, 1.5), mat(Q, 0.6), [1.5, 0.4, 0], [0, 0, -0.9]), M(new T(0.65, 0.14, 8, 16), mat(Q, 0.6), [-1.4, 0.1, 0]), M(new K(0.4, 0.6, 10), mat(0xffffff, 0.8), [0, 1.5, 0])) },
      { name: 'GRIN WATCHER', kind: 'sniper', face: true, build: (P, Q) => G(M(new T(1.8, 0.28, 8, 24, Math.PI), mat(Q, 0.9), [0, -0.3, 0], [0, 0, Math.PI]), M(S(0.38), mat(0xffffff, 1), [-0.8, 0.9, 0]), M(S(0.38), mat(0xffffff, 1), [0.8, 0.9, 0]), M(new B(0.3, 0.3, 2.8), dark(), [0, 0.3, 1.4])) },
      { name: 'ROOK GUARD', kind: 'tank', build: (P, Q) => { const g = G(M(new C(1.5, 1.8, 3.2, 10), dark(0x2a0b3f)), M(new C(1.8, 1.8, 0.4, 10), mat(P, 0.7), [0, 1.7, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(M(new B(0.6, 0.8, 0.6), mat(Q, 0.6), [Math.cos(a) * 1.3, 2.2, Math.sin(a) * 1.3])); } return g; } },
    ],
    boss: { name: "OBSIDIAN AUTOMATON", build: (P, Q) => { const g = G(M(new K(3.2, 5.2, 16), mat(P, 0.35), [0, -1.2, 0]), M(S(1.3), dark(0x2a0b3f), [0, 2.2, 0]), M(new T(1.2, 0.18, 8, 20), mat(Q, 0.9), [0, 3.6, 0], [Math.PI / 2, 0, 0]), M(new B(0.7, 3, 0.7), dark(), [-2.2, 1.2, 0]), M(new B(0.7, 3, 0.7), dark(), [2.2, 1.2, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(M(new K(0.3, 0.9, 6), mat(Q, 1), [Math.cos(a) * 1.2, 4.1, Math.sin(a) * 1.2])); } return g; } },
  },
  2: { // Neon Void
    grunts: [
      { name: 'SCOUT DRONE', kind: 'shooter', build: (P, Q) => G(M(new C(1.7, 1.7, 0.35, 18), dark(0x061a2a)), M(S(0.7), mat(Q, 1), [0, 0.35, 0]), M(new B(1.2, 0.12, 0.5), mat(P, 0.8), [-2, 0, 0]), M(new B(1.2, 0.12, 0.5), mat(P, 0.8), [2, 0, 0])) },
      { name: 'VOID DART', kind: 'diver', face: true, build: (P, Q) => { const g = G(M(new K(0.9, 3.4, 8), mat(P, 0.7), [0, 0, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(M(new B(0.12, 1.2, 0.9), mat(Q, 0.9), [Math.cos(a) * 0.8, Math.sin(a) * 0.8, -1.2], [0, 0, a])); } return g; } },
      { name: 'SENTINEL', kind: 'sniper', face: true, build: (P, Q) => G(M(new B(0.8, 0.8, 4.6), dark(0x061a2a)), M(new T(1.1, 0.15, 8, 20), mat(Q, 0.9), [0, 0, 0.4]), M(S(0.55), mat(Q, 1), [0, 0, 2.5]), M(new B(2.6, 0.15, 0.15), mat(P, 0.8), [0, 0, -1])) },
      { name: 'HIVE MOTHER', kind: 'tank', build: (P, Q) => { const g = G(M(new THREE.IcosahedronGeometry(1.8, 0), mat(P, 0.35))); for (let i = 0; i < 12; i++) { const y = 1 - (i / 11) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; spike(g, new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), 0.9, mat(Q, 0.9)); } return g; } },
    ],
    boss: { name: 'CYBER-LEVIATHAN', build: (P, Q) => {
      // Cyber-leviathan, readable at a distance: a long segmented serpent
      // (bright alternating neon, glowing rings between segments, dorsal
      // spikes), a big angular skull with huge glowing eyes and an open jaw,
      // a crown of spikes, and a blade tail fin.
      const g = G();
      const seg = [[0, 3.4, 0, 2.5], [2.2, 2.0, -0.9, 2.3], [3.6, 0.4, -1.8, 2.1], [3.4, -1.4, -2.7, 1.9], [2.0, -3.0, -3.6, 1.7], [0.0, -4.4, -4.5, 1.5], [-2.0, -5.6, -5.4, 1.3], [-3.6, -6.6, -6.3, 1.1]];
      seg.forEach((s, i) => {
        g.add(M(S(s[3]), mat(i % 2 ? Q : P, 0.85), [s[0], s[1], s[2]]));
        if (i < seg.length - 1) { const n = seg[i + 1]; g.add(M(new T(s[3] * 0.8, 0.22, 8, 20), mat(Q, 1.2), [(s[0] + n[0]) / 2, (s[1] + n[1]) / 2, (s[2] + n[2]) / 2], [Math.PI / 2, 0, 0.6])); }
        g.add(M(new K(0.4, 1.6, 6), mat(Q, 1.2), [s[0], s[1] + s[3] * 0.95, s[2]]));
      });
      // Skull: angular pyramid snout, open lower jaw, huge glowing eyes.
      g.add(M(new K(2.0, 4.0, 4), mat(P, 0.9), [0, 6.2, 0.8], [0.4, Math.PI / 4, 0]));
      g.add(M(new B(2.4, 0.9, 2.8), mat(Q, 1.0), [0, 4.9, 1.8]));
      g.add(M(S(0.6), mat(0xffffff, 1.8), [-1.0, 5.9, 2.2]));
      g.add(M(S(0.6), mat(0xffffff, 1.8), [1.0, 5.9, 2.2]));
      g.add(M(new B(1.8, 0.25, 0.2), mat(Q, 1.4), [0, 5.2, 2.6]));
      for (let i = -1; i <= 1; i++) g.add(M(new K(0.32, 2.0, 6), mat(Q, 1.3), [i * 1.1, 7.6, 0.4]));
      // Tail fin: flattened pink blade.
      g.add(M(new K(1.1, 2.6, 4), mat(Q, 1.0), [-4.4, -7.4, -6.8], [0, 0, 2.4]));
      return g;
    } },
  },
  3: { // Clockwork Tower
    grunts: [
      { name: 'COG SPRITE', kind: 'shooter', face: true, build: (P, Q) => { const g = G(M(new T(1.5, 0.35, 8, 20), mat(P, 0.5)), M(S(0.6), mat(Q, 0.9))); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(M(new B(0.5, 0.7, 0.4), mat(P, 0.5), [Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0], [0, 0, a])); } return g; } },
      { name: 'TICK BOMB', kind: 'diver', build: (P, Q) => G(M(S(1.4), dark(0x3a2406)), M(new C(0.12, 0.12, 0.9), mat(0xcccccc, 0.3), [0, 1.6, 0]), M(S(0.28), mat(Q, 1.4), [0, 2.2, 0]), M(new T(1.4, 0.1, 8, 24), mat(P, 0.8), [0, 0, 0], [Math.PI / 2, 0, 0])) },
      { name: 'MINUTE HAND', kind: 'sniper', face: true, build: (P, Q) => G(M(new B(0.35, 4.4, 0.2), mat(P, 0.6), [0, 1.4, 0]), M(new K(0.35, 0.9, 3), mat(Q, 1), [0, 3.9, 0]), M(new C(0.55, 0.55, 0.3, 16), dark(0x3a2406), [0, -0.7, 0], [Math.PI / 2, 0, 0]), M(new B(0.5, 1.1, 0.2), mat(Q, 0.7), [0, -1.5, 0])) },
      { name: 'BRASS GOLEM', kind: 'tank', face: true, build: (P, Q) => G(M(new B(2.4, 2.4, 1.7), mat(0x6b4a10, 0.25)), M(new B(1.3, 1.1, 1.2), mat(0x8a6420, 0.25), [0, 1.9, 0]), M(new B(0.7, 0.25, 0.2), mat(Q, 1.4), [0, 1.95, 0.65]), M(new B(0.8, 2.2, 0.8), mat(P, 0.4), [-1.8, 0, 0]), M(new B(0.8, 2.2, 0.8), mat(P, 0.4), [1.8, 0, 0])) },
    ],
    boss: { name: 'CHRONOS TITAN', face: true, build: (P, Q) => { const g = G(M(new C(3.8, 3.8, 0.7, 32), dark(0x3a2406), [0, 0, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(M(new B(0.28, i % 3 === 0 ? 0.9 : 0.5, 0.25), mat(P, 1), [Math.sin(a) * 3.1, Math.cos(a) * 3.1, 0.4], [0, 0, -a])); } g.add(M(new B(0.3, 2.4, 0.2), mat(Q, 0.9), [0, 1.2, 0.5]), M(new B(0.3, 1.7, 0.2), mat(P, 0.9), [1.0, 0, 0.5], [0, 0, -1.57]), M(new C(0.08, 0.08, 4.5), dark(0x6b4a10), [0, -5.8, 0]), M(S(1.2), mat(Q, 0.9), [0, -8.2, 0])); return g; } },
  },
  4: { // Monolith
    grunts: [
      { name: 'SHARD', kind: 'shooter', build: (P, Q) => G(M(new THREE.TetrahedronGeometry(1.9), mat(P, 0.6)), M(new THREE.OctahedronGeometry(0.9), mat(Q, 1.2))) },
      { name: 'WRAITH', kind: 'diver', build: (P, Q) => G(M(new K(1.2, 3, 8), mat(P, 0.5), [0, 0, 0], [Math.PI, 0, 0]), M(S(0.55), mat(Q, 1.2), [0, 0.8, 0]), M(new K(0.3, 1.8, 6), mat(P, 0.6), [0.7, 2, 0]), M(new K(0.3, 1.8, 6), mat(P, 0.6), [-0.7, 2, 0]), M(new K(0.3, 2.2, 6), mat(Q, 0.6), [0, 2.3, 0.5])) },
      { name: 'VOID WATCHER', kind: 'sniper', face: true, build: (P, Q) => G(M(S(1.3), mat(0xffffff, 0.5)), M(S(0.6), mat(Q, 1.3), [0, 0, 1.05]), M(new T(1.9, 0.1, 8, 28), mat(P, 0.9)), M(new T(1.9, 0.1, 8, 28), mat(Q, 0.9), [0, 0, 0], [Math.PI / 2, 0, 0])) },
      { name: 'MONOLITH', kind: 'tank', face: true, build: (P, Q) => { const g = G(M(new B(1.5, 4.4, 1.5), dark(0x12041f)), M(new B(0.25, 3.2, 0.1), mat(Q, 1.4), [0, 0, 0.8])); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; g.add(M(new B(0.5, 0.5, 0.5), mat(P, 0.9), [Math.cos(a) * 2.2, Math.sin(a * 2) * 1.4, Math.sin(a) * 2.2])); } return g; } },
    ],
    boss: { name: 'OMEGA SERAPH', build: (P, Q) => { const g = G(M(new THREE.IcosahedronGeometry(2.2, 1), mat(P, 0.5)), M(new T(3.2, 0.15, 8, 36), mat(Q, 1), [0, 0, 0], [Math.PI / 2, 0, 0])); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) g.add(M(new B(0.35, 4.2 - j * 0.7, 1.0), mat(j % 2 ? Q : P, 0.7), [s * (2.6 + j * 0.9), 0.4 - j * 0.5, 0], [0, 0, s * (0.5 + j * 0.3)])); return g; } },
  },
};

const num=(h)=>parseInt(h.slice(1),16);
const W=(id,o)=>({id,difficulty:id,enemies:ENEMY_DEFS[id],story:STORY[id],primaryColor:num(o.primaryHex),secondaryColor:num(o.secondaryHex),...o});
/** The four "xFactor in Dreamworld" worlds: palettes, bosses, scenery kit, enemy roster, speed. Use as-is or as a template. */
export const DREAMWORLD={
  name:'xFactor in Dreamworld',
  worlds:{
    1:W(1,{name:"Burrow Floor",bossName:"THE OBSIDIAN AUTOMATON",primaryHex:'#ff007f',secondaryHex:'#00f3ff',fogColor:0x070210,weaponName:'Tier 1: Dual X-Shuriken • single shot',baseSpeed:0.0065,landmarkStyle:'cards',tuning:{fogDensity:0.016}}),
    2:W(2,{name:'Neon Void',bossName:'CYBER-LEVIATHAN OVERMIND',primaryHex:'#00f3ff',secondaryHex:'#ff007f',fogColor:0x020814,weaponName:'Tier 2: Twin Plasma X-Cutters • dual spread',baseSpeed:0.0072,landmarkStyle:'towers',track:{kind:'figure8'},tuning:{waveSize:3,enemyCount:33,fogDensity:0.018},unlock:[0,0.12,0.28,0.45],bossRules:{hpBase:85,shot:'fan5'},bossArchetype:{dmg:20,cd:1.4}}),
    3:W(3,{name:'Clockwork Tower',bossName:'CHRONOS PENDULUM TITAN',primaryHex:'#ffaa00',secondaryHex:'#ff0055',fogColor:0x110802,weaponName:'Tier 3: Chrono-Burst X-Glaive • triple + splash',baseSpeed:0.0080,landmarkStyle:'gears',track:{kind:'ascent',rise:70},tuning:{waveSize:5,enemyCount:35,fogDensity:0.016},ambushes:[{a:0.35,b:0.45,timeout:16}],bossRules:{shot:'fan5'}}),
    4:W(4,{name:'Monolith',bossName:'OMEGA TESSERACT SERAPH',primaryHex:'#b700ff',secondaryHex:'#00f3ff',fogColor:0x060012,weaponName:'Tier 4: Omega Hyper-X • triple, piercing, homing',baseSpeed:0.0088,landmarkStyle:'shards',track:{kind:'ascent',rise:120,turns:4},tuning:{waveSize:5,enemyCount:40,fogDensity:0.017},ambushes:[{a:0.3,b:0.38,timeout:18},{a:0.6,b:0.68}],bossRules:{hpBase:34,shot:'ring'},rules:{damageScale:1.15}})
  }
};

export { NIGHTS, PROLOGUE, ENDING, SPEAKERS } from './dreamworld.campaign.js';
