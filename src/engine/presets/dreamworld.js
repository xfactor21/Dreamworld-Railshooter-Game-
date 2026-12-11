import * as THREE from 'three';
import { STORY } from './dreamworld.story.js';
import { TextureFactory } from '../textures.js';
import { buildGrinningHatPhantom } from '../grinningHatPhantom.js';

// 4 unique grunt designs per world (none repeat across worlds) + 1 boss each.
// kind = role: shooter / diver (kamikaze) / sniper / tank. face = model turns to face the player.
const mat = (c, g = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: g, roughness: 0.35, metalness: 0.6, ...o });
const dark = (c = 0x15081f) => mat(c, 0.05);
const M = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.rotation.set(...r); return x; };
const G = (...k) => { const g = new THREE.Group(); if (k.length) g.add(...k); return g; };
const B = THREE.BoxGeometry, C = THREE.CylinderGeometry, T = THREE.TorusGeometry, K = THREE.ConeGeometry;
const S = (r) => new THREE.SphereGeometry(r, 14, 12);
// Shared geometry cache (Burrow Floor builds): a build runs per spawn (live
// enemies + decoys), so reusing geometry keeps the visual upgrade near-free.
// Materials stay fresh per mesh — _spawnDecoys dims emissiveIntensity per
// material, and shared materials would compound-dim across instances.
const _geo = new Map();
const cg = (key, make) => { let g = _geo.get(key); if (!g) { g = make(); _geo.set(key, g); } return g; };
const gB = (w, h, d) => cg(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const gS = (r, w = 14, h = 12) => cg(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
const gC = (rt, rb, h, s = 12) => cg(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const gK = (r, h, s = 10) => cg(`k${r}|${h}|${s}`, () => new THREE.ConeGeometry(r, h, s));
const gT = (r, t, rs = 8, ts = 20, arc = Math.PI * 2) => cg(`t${r}|${t}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
const tx = {}; const card = () => (tx.card ||= TextureFactory.createPlayingCard('#ff0055'));
const spike = (g, dir, len, m) => { const s = M(new K(0.28, len, 6), m); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); s.position.copy(dir).multiplyScalar(1.8 + len / 2); g.add(s); };

export const ENEMY_DEFS = {
  1: { // Burrow Floor
    grunts: [
      { name: 'NEON ROYAL CARD', kind: 'shooter', face: true, build: (P, Q) => {
        const g = G();
        const CRIM = 0xdc0033, GOLD = 0xd4af37;
        const gold = (e = 0.8) => mat(GOLD, e);
        const pearl = (e = 0.8) => mat(0xffffff, e);
        const crim = (e = 0.7) => mat(CRIM, e);
        // Red Ace card body: dark backing plate + crimson acrylic face.
        g.add(M(gB(2.1, 3.1, 0.14), dark(0x1a0b26), [0, 0, -0.08]));
        g.add(M(gB(1.9, 2.9, 0.28), new THREE.MeshStandardMaterial({ map: card(), roughness: 0.3 })));
        // Gold filigree frame around the card face.
        g.add(M(gB(1.98, 0.1, 0.06), gold(0.9), [0, 1.42, 0.16]));
        g.add(M(gB(1.98, 0.1, 0.06), gold(0.9), [0, -1.42, 0.16]));
        g.add(M(gB(0.1, 2.9, 0.06), gold(0.9), [-0.95, 0, 0.16]));
        g.add(M(gB(0.1, 2.9, 0.06), gold(0.9), [0.95, 0, 0.16]));
        // Embossed crimson heart + gold ring on the card face.
        const heart = G();
        const hl = M(gS(0.3), crim(1.0), [-0.26, 0.18, 0]); hl.scale.set(1, 0.9, 0.45); heart.add(hl);
        const hr = M(gS(0.3), crim(1.0), [0.26, 0.18, 0]); hr.scale.set(1, 0.9, 0.45); heart.add(hr);
        heart.add(M(gK(0.42, 0.7, 4), crim(1.0), [0, -0.28, 0], [Math.PI, 0, Math.PI / 4]));
        heart.position.set(0, 0.1, 0.2); g.add(heart);
        g.add(M(gT(0.72, 0.05, 8, 24), gold(1.0), [0, 0.1, 0.2]));
        // Pearl head + teal eyes, floating above a cyan ring.
        g.add(M(gS(0.55), pearl(0.85), [0, 2.15, 0]));
        g.add(M(gS(0.17), mat(Q, 1.4), [-0.2, 2.18, 0.48]));
        g.add(M(gS(0.17), mat(Q, 1.4), [0.2, 2.18, 0.48]));
        g.add(M(gS(0.08), dark(0x06121a), [-0.2, 2.18, 0.62]));
        g.add(M(gS(0.08), dark(0x06121a), [0.2, 2.18, 0.62]));
        g.add(M(gT(0.5, 0.06, 8, 24), mat(Q, 1.2), [0, 1.7, 0], [Math.PI / 2, 0, 0]));
        // Black/gold crown with a red heart jewel.
        g.add(M(gC(0.5, 0.55, 0.28, 12), gold(0.9), [0, 2.6, 0]));
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(M(gK(0.09, 0.34, 6), gold(1.0), [Math.cos(a) * 0.48, 2.85, Math.sin(a) * 0.48])); }
        g.add(M(gS(0.14), crim(1.2), [0, 2.7, 0.48]));
        // Red gauntlets with cyan rings.
        for (const s of [-1, 1]) {
          g.add(M(gS(0.42), crim(0.6), [s * 1.25, 1.15, 0]));
          g.add(M(gB(0.42, 0.85, 0.42), crim(0.6), [s * 1.35, 0.35, 0.15]));
          g.add(M(gT(0.3, 0.06, 8, 20), mat(Q, 1.2), [s * 1.35, 0.0, 0.15], [Math.PI / 2, 0, 0]));
        }
        // Baroque crystal scepter with a neon core.
        const sep = G();
        sep.add(M(gC(0.07, 0.07, 3.6, 8), gold(0.9), [0, 0, 0]));
        sep.add(M(new THREE.OctahedronGeometry(0.42), mat(P, 1.3), [0, 2.05, 0]));
        sep.add(M(new THREE.OctahedronGeometry(0.2), mat(Q, 1.4), [0, 2.05, 0]));
        sep.add(M(gT(0.3, 0.05, 8, 20), gold(1.0), [0, 1.7, 0], [Math.PI / 2, 0, 0]));
        sep.position.set(1.7, 0.6, 0.3); sep.rotation.z = -0.18; g.add(sep);
        // Red boots with gold + cyan rings.
        for (const s of [-1, 1]) {
          g.add(M(gB(0.45, 0.4, 0.75), crim(0.6), [s * 0.5, -2.1, 0.1]));
          g.add(M(gT(0.3, 0.05, 8, 20), gold(1.0), [s * 0.5, -1.75, 0.1], [Math.PI / 2, 0, 0]));
          g.add(M(gT(0.28, 0.05, 8, 20), gold(1.0), [s * 0.5, -1.9, 0.1], [Math.PI / 2, 0, 0]));
          g.add(M(gT(0.3, 0.05, 8, 20), mat(Q, 1.1), [s * 0.5, -2.3, 0.1], [Math.PI / 2, 0, 0]));
        }
        // Bat wings.
        for (const s of [-1, 1]) {
          const wing = M(gB(0.12, 1.5, 1.1), dark(0x1a0510), [s * 1.15, 0.6, -0.45], [0, 0, s * -0.5]);
          wing.rotation.y = s * 0.5; g.add(wing);
          g.add(M(gK(0.3, 0.9, 4), dark(0x1a0510), [s * 1.7, -0.2, -0.5], [0, 0, s * -0.9]));
        }
        // Cyan levitation ring underfoot.
        g.add(M(gT(1.15, 0.09, 8, 28), mat(Q, 1.1), [0, -2.4, 0], [Math.PI / 2, 0, 0]));
        return g;
      } },
      { name: 'CHESHIRE CAT', kind: 'sniper', face: true, build: (P, Q) => {
        // BUILD 0.07 — Chris's Grinning Hat Phantom GLB (Cheshire Cat + Mad
        // Hatter) replaces the procedural floating face. Just this one for
        // now, mixed in with the procedural enemies; GOLDEN CHESHIRE stays
        // procedural. Falls back to the procedural build if the GLB has not
        // loaded yet (it preloads at app launch; see App.jsx).
        try { const phantom = buildGrinningHatPhantom(); if (phantom) return phantom; } catch (e) { /* fall through to the procedural build */ }
        const g = G();
        const MAG = 0xe600b8, PINK = 0xff4fd8;
        // Top hat: big magenta crown + wide brim, glowing cyan band (design 1).
        const hat = G();
        hat.add(M(gC(0.95, 1.05, 1.5, 16), mat(MAG, 0.75), [0, 0, 0]));
        hat.add(M(gC(0.95, 0.95, 0.1, 16), mat(MAG, 0.9), [0, 0.78, 0]));
        hat.add(M(gC(1.75, 1.75, 0.12, 20), mat(MAG, 0.7), [0, -0.78, 0]));
        hat.add(M(gC(1.02, 1.06, 0.34, 16), mat(Q, 1.6), [0, -0.55, 0]));
        // Moon + star details on the crown.
        hat.add(M(gT(0.22, 0.05, 8, 16, Math.PI * 1.4), mat(Q, 1.4), [-0.55, 0.35, 0.95], [0, 0.3, 0.6]));
        hat.add(M(new THREE.OctahedronGeometry(0.12), mat(Q, 1.5), [0.45, 0.45, 0.92]));
        hat.add(M(new THREE.OctahedronGeometry(0.09), mat(0xffffff, 1.4), [0.7, 0.05, 0.85]));
        hat.position.set(0, 2.75, 0); hat.rotation.z = 0.1; g.add(hat);
        // Playing cards orbiting the hat on a glowing ring.
        const orbit = G();
        orbit.add(M(gT(2.0, 0.04, 8, 32), mat(Q, 1.2), [0, 0, 0], [Math.PI / 2, 0, 0]));
        const cardMat = new THREE.MeshStandardMaterial({ map: card(), roughness: 0.3 });
        [[0, 0.15], [1.7, -0.2], [3.4, 0.25], [4.9, -0.1]].forEach(([a, dy]) => {
          orbit.add(M(gB(0.55, 0.8, 0.04), cardMat, [Math.cos(a) * 2.0, dy, Math.sin(a) * 2.0], [0, -a, 0.35]));
        });
        orbit.position.set(0, 2.6, 0); orbit.rotation.x = 0.25; g.add(orbit);
        // Eyes: big glowing pink/purple orbs with vertical slit pupils.
        for (const s of [-1, 1]) {
          g.add(M(gS(0.44), mat(0xff2fd6, 1.5), [s * 0.85, 0.9, 0.35]));
          const pupil = M(gS(0.17), dark(0x12000c), [s * 0.85, 0.9, 0.72]); pupil.scale.set(0.35, 1.5, 0.5); g.add(pupil);
          g.add(M(gS(0.07), mat(0xffffff, 1.6), [s * 0.85 - 0.12, 1.05, 0.72]));
        }
        // The grin: a huge glowing pink crescent, studded with sharp teeth.
        g.add(M(gT(1.95, 0.3, 8, 28, Math.PI), mat(PINK, 1.6), [0, -0.45, 0.35], [0, 0, Math.PI]));
        // Faint glow halo behind the grin so it reads as lit, not flat.
        const haloDisc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
        haloDisc.position.set(0, -0.45, 0.1); g.add(haloDisc);
        for (let i = 0; i < 8; i++) {
          const a = Math.PI + (i + 0.5) / 8 * Math.PI;
          g.add(M(gK(0.17, 0.5, 4), mat(0xffffff, 1.3), [Math.cos(a) * 1.95, -0.45 + Math.sin(a) * 1.95, 0.4], [0, 0, a + Math.PI / 2]));
        }
        for (let i = 0; i < 4; i++) {
          g.add(M(gK(0.14, 0.42, 4), mat(0xffffff, 1.3), [-1.05 + i * 0.7, -0.75, 0.4], [Math.PI, 0, 0]));
        }
        // Smoke: teal + pink wisps curling below the grin.
        const smoke = (x, y, z, r, c, o = 0.5) => { const s = M(gS(r), mat(c, 0.5, { transparent: true, opacity: o }), [x, y, z]); s.scale.set(1.5, 0.55, 0.8); g.add(s); };
        smoke(-0.9, -2.6, -0.2, 0.7, Q);
        smoke(0.7, -2.9, 0.1, 0.85, P);
        smoke(0.1, -3.3, -0.3, 0.6, Q, 0.4);
        smoke(-0.3, -3.0, 0.35, 0.45, PINK, 0.45);
        // Sniper rifle: long barrel, scope, glowing muzzle.
        g.add(M(gC(0.13, 0.13, 3.4, 10), dark(0xcccccc), [0, 0.3, 1.6], [Math.PI / 2, 0, 0]));
        g.add(M(gB(0.34, 0.22, 0.7), dark(0x2a0b3f), [0, 0.55, 1.2]));
        g.add(M(gS(0.2), mat(P, 1.4), [0, 0.3, 3.35]));
        return g;
      } },
      { name: 'MAD TEAPOT', kind: 'diver', build: (P, Q) => {
        const g = G();
        // Squashed round body, cyan band, lid + knob.
        const body = M(gS(1.3), mat(P, 0.5)); body.scale.y = 0.82; g.add(body);
        g.add(M(gT(1.28, 0.09, 8, 24), mat(Q, 0.9), [0, -0.1, 0], [Math.PI / 2, 0, 0]));
        const lid = M(gS(0.72), mat(Q, 0.55)); lid.scale.y = 0.5; lid.position.set(0, 1.12, 0); g.add(lid);
        g.add(M(gS(0.26), mat(0xffffff, 1.0), [0, 1.5, 0]));
        // Spout: two angled segments + flared tip, pouring forward.
        g.add(M(gC(0.22, 0.34, 1.1, 10), mat(P, 0.55), [1.35, 0.35, 0], [0, 0, -0.9]));
        g.add(M(gC(0.16, 0.22, 0.9, 10), mat(Q, 0.7), [1.85, 0.95, 0], [0, 0, -0.45]));
        g.add(M(gK(0.3, 0.5, 10), mat(P, 0.9), [2.05, 1.35, 0], [0, 0, -0.45]));
        // Handle: loop on the far side.
        g.add(M(gT(0.65, 0.14, 8, 16), mat(Q, 0.6), [-1.45, 0.1, 0]));
        // Mad face: glowing white eyes, pink pupils, angry brow bars.
        g.add(M(gS(0.17), mat(0xffffff, 1.2), [-0.45, 0.4, 1.12]));
        g.add(M(gS(0.17), mat(0xffffff, 1.2), [0.45, 0.4, 1.12]));
        g.add(M(gS(0.08), mat(P, 1.4), [-0.45, 0.4, 1.26]));
        g.add(M(gS(0.08), mat(P, 1.4), [0.45, 0.4, 1.26]));
        g.add(M(gB(0.4, 0.09, 0.06), dark(), [-0.45, 0.62, 1.0], [0, 0, 0.35]));
        g.add(M(gB(0.4, 0.09, 0.06), dark(), [0.45, 0.62, 1.0], [0, 0, -0.35]));
        // Hover ring: the little pot floats on a pink glow ring.
        g.add(M(gT(0.9, 0.08, 8, 24), mat(P, 1.1), [0, -1.25, 0], [Math.PI / 2, 0, 0]));
        return g;
      } },
      { name: 'GOLDEN CHESHIRE', kind: 'sniper', face: true, build: (P, Q) => {
        const g = G();
        const GOLD = 0xd4af37, RED = 0xff1a1a;
        const gold = (e = 0.9) => mat(GOLD, e);
        // Top hat: black crown + brim, gold filigree band, red feather (design 2).
        const hat = G();
        hat.add(M(gC(0.95, 1.05, 1.5, 16), dark(0x0d0d12), [0, 0, 0]));
        hat.add(M(gC(0.95, 0.95, 0.1, 16), dark(0x14141a), [0, 0.78, 0]));
        hat.add(M(gC(1.75, 1.75, 0.12, 20), dark(0x0d0d12), [0, -0.78, 0]));
        hat.add(M(gC(1.0, 1.04, 0.3, 16), gold(1.0), [0, -0.55, 0]));
        hat.add(M(gT(1.0, 0.06, 8, 24), gold(1.1), [0, -0.5, 0], [Math.PI / 2, 0, 0]));
        // Filigree points ringing the band.
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; hat.add(M(gK(0.09, 0.4, 6), gold(1.2), [Math.cos(a) * 1.0, -0.28, Math.sin(a) * 1.0])); }
        // Red feather tucked into the band.
        const feather = M(gK(0.16, 1.1, 6), mat(0xcc0022, 0.9), [-1.15, 0.15, 0], [0, 0, 0.9]); feather.scale.set(1, 1, 0.35); hat.add(feather);
        hat.position.set(0, 2.75, 0); hat.rotation.z = -0.08; g.add(hat);
        // Eyes: glowing red orbs with vertical slit pupils.
        for (const s of [-1, 1]) {
          g.add(M(gS(0.44), mat(RED, 1.6), [s * 0.85, 0.9, 0.35]));
          const pupil = M(gS(0.17), dark(0x12000c), [s * 0.85, 0.9, 0.72]); pupil.scale.set(0.35, 1.5, 0.5); g.add(pupil);
          g.add(M(gS(0.07), mat(0xffffff, 1.6), [s * 0.85 - 0.12, 1.05, 0.72]));
        }
        // The grin: a huge glowing gold crescent, studded with sharp teeth.
        g.add(M(gT(1.95, 0.3, 8, 28, Math.PI), gold(1.7), [0, -0.45, 0.35], [0, 0, Math.PI]));
        // Faint glow halo behind the grin so it reads as lit, not flat.
        const haloDisc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
        haloDisc.position.set(0, -0.45, 0.1); g.add(haloDisc);
        for (let i = 0; i < 8; i++) {
          const a = Math.PI + (i + 0.5) / 8 * Math.PI;
          g.add(M(gK(0.17, 0.5, 4), mat(0xfff2cc, 1.3), [Math.cos(a) * 1.95, -0.45 + Math.sin(a) * 1.95, 0.4], [0, 0, a + Math.PI / 2]));
        }
        for (let i = 0; i < 4; i++) {
          g.add(M(gK(0.14, 0.42, 4), mat(0xfff2cc, 1.3), [-1.05 + i * 0.7, -0.75, 0.4], [Math.PI, 0, 0]));
        }
        // Smoke: dark wisps below the grin, gold sparkles drifting in it.
        const smoke = (x, y, z, r, o = 0.55) => { const s = M(gS(r), mat(0x1a1426, 0.25, { transparent: true, opacity: o }), [x, y, z]); s.scale.set(1.5, 0.55, 0.8); g.add(s); };
        smoke(-0.9, -2.6, -0.2, 0.7);
        smoke(0.7, -2.9, 0.1, 0.85);
        smoke(0.1, -3.3, -0.3, 0.6, 0.45);
        [[-1.3, -2.4, 0.3], [1.2, -2.6, -0.2], [0.2, -3.5, 0.2], [-0.5, -2.9, 0.4]].forEach(([x, y, z]) => g.add(M(gS(0.07), gold(1.5), [x, y, z])));
        // Sniper rifle: long barrel, scope, glowing muzzle.
        g.add(M(gC(0.13, 0.13, 3.4, 10), dark(0xcccccc), [0, 0.3, 1.6], [Math.PI / 2, 0, 0]));
        g.add(M(gB(0.34, 0.22, 0.7), dark(0x2a0b3f), [0, 0.55, 1.2]));
        g.add(M(gS(0.2), mat(P, 1.4), [0, 0.3, 3.35]));
        return g;
      } },
      { name: 'ROOK GUARD', kind: 'tank', build: (P, Q) => {
        const g = G();
        // Fortress base + stepped tower body.
        g.add(M(gC(2.0, 2.25, 0.7, 10), dark(0x1a0b26), [0, -1.75, 0]));
        g.add(M(gC(1.5, 1.8, 3.2, 10), dark(0x2a0b3f), [0, 0, 0]));
        // Glowing stone bands top and bottom of the tower.
        g.add(M(gT(1.72, 0.09, 8, 20), mat(P, 0.9), [0, 1.35, 0], [Math.PI / 2, 0, 0]));
        g.add(M(gT(1.85, 0.09, 8, 20), mat(Q, 0.8), [0, -1.35, 0], [Math.PI / 2, 0, 0]));
        // Crenellated crown: pink cap + glowing tips on each merlon.
        g.add(M(gC(1.8, 1.8, 0.4, 10), mat(P, 0.7), [0, 1.7, 0]));
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2;
          g.add(M(gB(0.6, 0.8, 0.6), mat(Q, 0.6), [Math.cos(a) * 1.3, 2.2, Math.sin(a) * 1.3]));
          g.add(M(gB(0.62, 0.14, 0.62), mat(P, 1.2), [Math.cos(a) * 1.3, 2.66, Math.sin(a) * 1.3]));
        }
        // Card shield on the chest + visor slit above it.
        g.add(M(gB(1.4, 2.0, 0.22), new THREE.MeshStandardMaterial({ map: card(), roughness: 0.3 }), [0, 0.1, 1.62]));
        g.add(M(gB(0.9, 0.1, 0.08), mat(Q, 1.4), [0, 1.25, 1.6]));
        // Side buttresses.
        g.add(M(gB(0.5, 2.4, 0.9), dark(0x1a0b26), [-1.95, -0.2, 0]));
        g.add(M(gB(0.5, 2.4, 0.9), dark(0x1a0b26), [1.95, -0.2, 0]));
        return g;
      } },
    ],
    boss: { name: "OBSIDIAN AUTOMATON", build: (P, Q) => {
      const g = G();
      // Layered obsidian skirt with glowing rings.
      g.add(M(gK(3.2, 5.2, 16), mat(P, 0.35), [0, -1.2, 0]));
      g.add(M(gT(2.6, 0.1, 8, 28), mat(P, 1.0), [0, -2.4, 0], [Math.PI / 2, 0, 0]));
      g.add(M(gT(2.0, 0.1, 8, 28), mat(Q, 0.9), [0, -0.6, 0], [Math.PI / 2, 0, 0]));
      // Armored torso with a glowing power core in a cyan ring.
      g.add(M(gC(1.9, 2.3, 2.2, 12), dark(0x2a0b3f), [0, 1.4, 0]));
      g.add(M(gS(0.62), mat(P, 1.5), [0, 1.5, 1.9]));
      g.add(M(gT(0.85, 0.09, 8, 20), mat(Q, 1.0), [0, 1.5, 1.9]));
      // Pauldrons + arms ending in pink claws.
      for (const s of [-1, 1]) {
        g.add(M(gS(0.85), dark(0x1a0b26), [s * 2.3, 2.7, 0]));
        g.add(M(gB(0.7, 3, 0.7), dark(), [s * 2.3, 1.2, 0]));
        g.add(M(gK(0.35, 1.1, 8), mat(P, 1.0), [s * 2.3, -0.75, 0], [Math.PI, 0, 0]));
      }
      // Head: dark dome, white eyes, halo ring, crown of spikes.
      g.add(M(gS(1.3), dark(0x2a0b3f), [0, 3.4, 0]));
      g.add(M(gS(0.3), mat(0xffffff, 1.6), [-0.5, 3.55, 1.05]));
      g.add(M(gS(0.3), mat(0xffffff, 1.6), [0.5, 3.55, 1.05]));
      g.add(M(gT(1.7, 0.16, 8, 24), mat(Q, 1.1), [0, 4.6, 0], [Math.PI / 2, 0, 0]));
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; g.add(M(gK(0.3, 1.0, 6), mat(Q, 1), [Math.cos(a) * 1.2, 4.9, Math.sin(a) * 1.2])); }
      return g;
    } },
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
    1:W(1,{name:"Burrow Floor",bossName:"THE OBSIDIAN AUTOMATON",primaryHex:'#ff007f',secondaryHex:'#00f3ff',fogColor:0x070210,weaponName:'Tier 1: Dual X-Shuriken • single shot',baseSpeed:0.0065,landmarkStyle:'cards',tuning:{fogDensity:0.016,enemyCount:36,decoys:12,enemyFireScale:0.4,orbSpeedScale:1.3,wakeLead:0.1,engageRange:60},track:{kind:'spiral',hills:4,wobble:22},unlock:[0,0.30,0.55,0.55,0.72]}),
    2:W(2,{name:'Neon Void',bossName:'CYBER-LEVIATHAN OVERMIND',primaryHex:'#00f3ff',secondaryHex:'#ff007f',fogColor:0x020814,weaponName:'Tier 2: Twin Plasma X-Cutters • dual spread',baseSpeed:0.0072,landmarkStyle:'towers',track:{kind:'figure8'},tuning:{waveSize:3,enemyCount:36,fogDensity:0.018,enemyFireScale:0.6},unlock:[0,0.30,0.55,0.72],bossRules:{hpBase:85,shot:'fan5'},bossArchetype:{dmg:20,cd:1.4}}),
    3:W(3,{name:'Clockwork Tower',bossName:'CHRONOS PENDULUM TITAN',primaryHex:'#ffaa00',secondaryHex:'#ff0055',fogColor:0x110802,weaponName:'Tier 3: Chrono-Burst X-Glaive • triple + splash',baseSpeed:0.0080,landmarkStyle:'gears',track:{kind:'ascent',rise:70},tuning:{waveSize:5,enemyCount:38,fogDensity:0.016,enemyFireScale:0.6},unlock:[0,0.30,0.55,0.72],ambushes:[{a:0.35,b:0.45,timeout:16}],bossRules:{shot:'fan5'}}),
    4:W(4,{name:'Monolith',bossName:'OMEGA TESSERACT SERAPH',primaryHex:'#b700ff',secondaryHex:'#00f3ff',fogColor:0x060012,weaponName:'Tier 4: Omega Hyper-X • triple, piercing, homing',baseSpeed:0.0088,landmarkStyle:'shards',track:{kind:'ascent',rise:120,turns:4},tuning:{waveSize:5,enemyCount:42,fogDensity:0.017,enemyFireScale:0.6},unlock:[0,0.30,0.55,0.72],ambushes:[{a:0.3,b:0.38,timeout:18},{a:0.6,b:0.68}],bossRules:{hpBase:34,shot:'ring'},rules:{damageScale:1.15}})
  }
};

export { NIGHTS, PROLOGUE, ENDING, SPEAKERS } from './dreamworld.campaign.js';
