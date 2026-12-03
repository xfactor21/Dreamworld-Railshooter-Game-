import * as THREE from 'three';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, repeat = true) => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
export class TextureFactory {
  static createMarbleChecker(c1 = '#0b0317', c2 = '#230938', vein = '#ff007f') {
    const [c, x] = mk(512, 512);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      x.fillStyle = (i + j) % 2 === 0 ? c1 : c2; x.fillRect(i * 64, j * 64, 64, 64);
      x.strokeStyle = vein; x.lineWidth = 2; x.strokeRect(i * 64 + 2, j * 64 + 2, 60, 60);
    }
    return tex(c);
  }
  static createTechGrid(bg = '#020710', primary = '#00f3ff', secondary = '#ff007f') {
    const [c, x] = mk(512, 512);
    x.fillStyle = bg; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = primary; x.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
    x.strokeStyle = secondary; x.lineWidth = 3;
    for (let i = 32; i < 512; i += 128) x.strokeRect(i - 12, i - 12, 24, 24);
    return tex(c);
  }
  static createVortexPortal(p = '#ff007f', s = '#00f3ff') {
    const [c, x] = mk(512, 512);
    const g = x.createRadialGradient(256, 256, 8, 256, 256, 250);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, s); g.addColorStop(0.6, p); g.addColorStop(0.95, '#070110'); g.addColorStop(1, '#000000');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = '#ffffff'; x.lineWidth = 3;
    for (let r = 24; r < 230; r += 26) { x.beginPath(); x.arc(256, 256, r, r * 0.1, r * 0.1 + Math.PI * 1.35); x.stroke(); }
    return tex(c, false);
  }
  /** Mirror-hub portal face: a real mirror, not a vortex. Bright silver
   * gradient + a diagonal shine streak, with a FAINT stylized glimpse of
   * the level inside — a coaster rail sweeping across the bottom and the
   * level's boss floating nearby, in the level's theme colours. The image
   * is deliberately faint and stylized, not a screenshot of the level.
   * bossKind: 'automaton' | 'leviathan' | 'titan' | 'seraph'. */
  static createMirrorFace(P = '#ff007f', Q = '#00f3ff', bossKind = 'automaton') {
    const [c, x] = mk(512, 512);
    // Silver mirror base: bright top-left, darker bottom-right.
    const g = x.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#eef4fa'); g.addColorStop(0.45, '#b9c9da'); g.addColorStop(0.8, '#6d7f92'); g.addColorStop(1, '#43536a');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    // Diagonal shine streak (the mirror catch-light).
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath(); x.moveTo(60, 512); x.lineTo(300, 0); x.lineTo(380, 0); x.lineTo(140, 512); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.beginPath(); x.moveTo(330, 512); x.lineTo(512, 60); x.lineTo(512, 140); x.lineTo(410, 512); x.closePath(); x.fill();
    // Faint coaster rail sweeping across the lower half (two rails + ties).
    x.globalAlpha = 0.4; x.strokeStyle = Q; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(20, 430); x.bezierCurveTo(150, 330, 260, 470, 380, 380); x.bezierCurveTo(440, 340, 480, 380, 500, 360); x.stroke();
    x.lineWidth = 7;
    x.beginPath(); x.moveTo(20, 462); x.bezierCurveTo(150, 362, 260, 502, 380, 412); x.bezierCurveTo(440, 372, 480, 412, 500, 392); x.stroke();
    x.globalAlpha = 0.3; x.lineWidth = 4;
    for (let t = 0.08; t < 0.95; t += 0.09) {
      const px = 20 + t * 480, py = 446 - Math.sin(t * Math.PI * 1.6) * 46;
      x.beginPath(); x.moveTo(px - 8, py - 12); x.lineTo(px + 8, py + 20); x.stroke();
    }
    // Faint boss silhouette floating upper-centre, in the level's primary colour.
    x.globalAlpha = 0.34; x.strokeStyle = P; x.fillStyle = P; x.lineWidth = 6;
    const cx = 256, cy = 185;
    if (bossKind === 'leviathan') {
      // Cyber-Leviathan: a wavy chain of shrinking segments.
      for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(cx - 110 + i * 44, cy + Math.sin(i * 1.1) * 42, 26 - i * 3, 0, 7); x.stroke(); }
      x.beginPath(); x.moveTo(cx + 150, cy - 42); x.lineTo(cx + 178, cy - 70); x.lineTo(cx + 150, cy - 14); x.closePath(); x.fill();
    } else if (bossKind === 'titan') {
      // Chronos Titan: a clock face with hands.
      x.beginPath(); x.arc(cx, cy, 72, 0, 7); x.stroke();
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); x.lineTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70); x.stroke(); }
      x.lineWidth = 8; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy - 46); x.stroke(); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 34, cy + 12); x.stroke();
    } else if (bossKind === 'seraph') {
      // Omega Seraph: nested diamonds (tesseract).
      x.save(); x.translate(cx, cy); x.rotate(Math.PI / 4);
      x.strokeRect(-58, -58, 116, 116); x.strokeRect(-30, -30, 60, 60);
      x.beginPath(); x.moveTo(-58, -58); x.lineTo(-30, -30); x.moveTo(58, -58); x.lineTo(30, -30); x.moveTo(-58, 58); x.lineTo(-30, 30); x.moveTo(58, 58); x.lineTo(30, 30); x.stroke();
      x.restore();
    } else {
      // Obsidian Automaton: a dark angular cone with a halo ring.
      x.beginPath(); x.moveTo(cx, cy - 78); x.lineTo(cx + 52, cy + 52); x.lineTo(cx - 52, cy + 52); x.closePath(); x.stroke();
      x.beginPath(); x.arc(cx, cy - 10, 84, 0, 7); x.stroke();
      x.beginPath(); x.arc(cx, cy - 26, 10, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    // Soft dark vignette so the disc reads as a mirror set in a frame.
    const v = x.createRadialGradient(256, 256, 150, 256, 256, 256);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.38)');
    x.fillStyle = v; x.fillRect(0, 0, 512, 512);
    return tex(c, false);
  }
  /** Floating level label for a mirror-hub portal: "LEVEL 1" on its own
   * line, with the level name on a SECOND line underneath — two clearly
   * separated lines, so the name never reads as part of one long label
   * and nothing gets clipped by the hallway frame. Transparent background. */
  static createLevelLabel(line1, line2, color = '#ff007f') {
    const [c, x] = mk(512, 200);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 10; x.shadowOffsetY = 3;
    x.fillStyle = color; x.font = '900 62px sans-serif';
    x.fillText(line1, 256, 55);
    x.fillStyle = '#f2f6ff'; x.font = '800 42px sans-serif';
    x.fillText(line2, 256, 142);
    return tex(c, false);
  }
  static createPlayingCard(suit = '#ff0055') {
    const [c, x] = mk(256, 384);
    x.fillStyle = '#12071f'; x.fillRect(0, 0, 256, 384);
    x.strokeStyle = suit; x.lineWidth = 12; x.strokeRect(10, 10, 236, 364);
    x.fillStyle = suit; x.font = '900 130px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('X', 128, 192);
    return tex(c, false);
  }
  // ---- Visual-upgrade textures (Dec 2): per-world grounds, walls, wood, runes, sky, runner.
  // All procedural canvas — no binary assets, no weight in the single-file dist.
  static _speckle(x, n, w, h, colors, aMax = 0.3, rMax = 2) {
    for (let i = 0; i < n; i++) { x.fillStyle = colors[(Math.random() * colors.length) | 0]; x.globalAlpha = Math.random() * aMax; const r = 0.5 + Math.random() * rMax; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, r, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  static _glowPatch(x, px, py, r, color, a) {
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = a; x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.globalAlpha = 1;
  }
  /** Per-world hub floor. style: 'burrow' | 'void' | 'clockwork' | 'monolith'. */
  static createGround(style, P = '#ff007f', Q = '#00f3ff') {
    const [c, x] = mk(512, 512);
    if (style === 'burrow') {
      x.fillStyle = '#0b0612'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 10; i++) this._glowPatch(x, Math.random() * 512, Math.random() * 512, 40 + Math.random() * 60, '#05030a', 0.7);
      x.strokeStyle = '#2a1a12'; x.lineCap = 'round';
      for (let i = 0; i < 24; i++) { x.globalAlpha = 0.35 + Math.random() * 0.3; x.lineWidth = 2 + Math.random() * 3; const sx = Math.random() * 512, sy = Math.random() * 512; x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + (Math.random() - 0.5) * 160, sy + (Math.random() - 0.5) * 160, sx + (Math.random() - 0.5) * 220, sy + (Math.random() - 0.5) * 220); x.stroke(); }
      x.globalAlpha = 1;
      for (let i = 0; i < 14; i++) this._glowPatch(x, Math.random() * 512, Math.random() * 512, 10 + Math.random() * 30, P, 0.10 + Math.random() * 0.15);
      this._speckle(x, 300, 512, 512, ['#c9a0c9', P, '#5a3a5a']);
    } else if (style === 'void') {
      x.fillStyle = '#02060d'; x.fillRect(0, 0, 512, 512);
      x.strokeStyle = Q; x.globalAlpha = 0.08; x.lineWidth = 1;
      for (let i = 0; i <= 512; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
      x.globalAlpha = 1;
      for (let i = 0; i < 20; i++) {
        x.strokeStyle = Q; x.globalAlpha = 0.25 + Math.random() * 0.25; x.lineWidth = 1.5;
        let px = Math.random() * 512, py = Math.random() * 512; x.beginPath(); x.moveTo(px, py);
        for (let k = 0; k < 3; k++) { if (Math.random() < 0.5) px += (Math.random() - 0.5) * 160; else py += (Math.random() - 0.5) * 160; x.lineTo(px, py); }
        x.stroke(); x.fillStyle = Q; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill();
      }
      x.globalAlpha = 1;
      for (let i = 0; i < 5; i++) this._glowPatch(x, Math.random() * 512, Math.random() * 512, 20 + Math.random() * 30, Q, 0.15);
    } else if (style === 'clockwork') {
      x.fillStyle = '#171006'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) this._glowPatch(x, Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, '#000000', 0.4);
      x.strokeStyle = '#000000'; x.lineWidth = 3;
      for (let i = 0; i <= 512; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
      x.strokeStyle = '#8a6420'; x.lineWidth = 1; x.globalAlpha = 0.5;
      for (let i = 0; i <= 512; i += 128) { x.beginPath(); x.moveTo(i + 3, 0); x.lineTo(i + 3, 512); x.stroke(); }
      x.globalAlpha = 1;
      x.fillStyle = '#8a6420';
      for (let i = 0; i <= 512; i += 128) for (let j = 0; j <= 512; j += 128) { x.beginPath(); x.arc(i + 10, j + 10, 3, 0, 7); x.fill(); x.beginPath(); x.arc(i - 10 < 0 ? 502 : i - 10, j - 10 < 0 ? 502 : j - 10, 3, 0, 7); x.fill(); }
      x.strokeStyle = '#ffaa00'; x.globalAlpha = 0.22; x.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const cx = Math.random() * 512, cy = Math.random() * 512, r = 14 + Math.random() * 26; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7)); x.stroke(); } }
      x.globalAlpha = 1;
    } else { // monolith
      x.fillStyle = '#0a0616'; x.fillRect(0, 0, 512, 512);
      this._speckle(x, 500, 512, 512, ['#3a2a55', '#241a3a', '#6a4a8a'], 0.25);
      x.strokeStyle = '#000000'; x.globalAlpha = 0.6; x.lineWidth = 2;
      for (let i = 0; i < 10; i++) { let px = Math.random() * 512, py = Math.random() * 512; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (Math.random() - 0.5) * 120; py += (Math.random() - 0.5) * 120; x.lineTo(px, py); } x.stroke(); }
      x.globalAlpha = 1; x.strokeStyle = P; x.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) { let px = Math.random() * 512, py = Math.random() * 512; x.globalAlpha = 0.35 + Math.random() * 0.25; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { px += (Math.random() - 0.5) * 90; py += (Math.random() - 0.5) * 90; x.lineTo(px, py); } x.stroke(); }
      x.globalAlpha = 1;
    }
    return tex(c);
  }
  /** Per-world hub wall (wraps the cylinder, repeat 6x1). */
  static createWall(style, P = '#ff007f', Q = '#00f3ff') {
    const [c, x] = mk(512, 512);
    if (style === 'burrow') {
      x.fillStyle = '#0d0716'; x.fillRect(0, 0, 512, 512);
      x.strokeStyle = '#241408'; x.lineCap = 'round';
      for (let i = 0; i < 30; i++) { x.globalAlpha = 0.4 + Math.random() * 0.3; x.lineWidth = 2 + Math.random() * 4; const sx = Math.random() * 512; x.beginPath(); x.moveTo(sx, -10); x.quadraticCurveTo(sx + (Math.random() - 0.5) * 40, 256, sx + (Math.random() - 0.5) * 60, 522); x.stroke(); }
      x.globalAlpha = 1; x.strokeStyle = P; x.shadowColor = P; x.shadowBlur = 12;
      for (let i = 0; i < 6; i++) { let px = Math.random() * 512, py = Math.random() * 512; x.globalAlpha = 0.4 + Math.random() * 0.2; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (Math.random() - 0.5) * 50; py += 40 + Math.random() * 60; x.lineTo(px, py); } x.stroke(); }
      x.globalAlpha = 1; x.shadowBlur = 0;
    } else if (style === 'void') {
      x.fillStyle = '#030710'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 512; i += 85) { x.fillStyle = '#000000'; x.fillRect(i, 0, 3, 512); x.fillStyle = Q; x.globalAlpha = 0.35; x.fillRect(i + 3, 0, 1, 512); x.globalAlpha = 1; }
      x.fillStyle = Q;
      for (let i = 0; i < 24; i++) { x.globalAlpha = 0.2 + Math.random() * 0.5; x.beginPath(); x.arc(Math.random() * 512, Math.random() * 512, 2, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    } else if (style === 'clockwork') {
      x.fillStyle = '#140d05'; x.fillRect(0, 0, 512, 512);
      x.fillStyle = '#000000'; x.fillRect(0, 250, 512, 4);
      for (let i = 0; i < 512; i += 128) { x.fillRect(i, 0, 3, 512); }
      x.fillStyle = '#8a6420';
      for (let i = 0; i < 512; i += 128) for (let j = 64; j < 512; j += 192) { x.beginPath(); x.arc(i + 8, j, 3, 0, 7); x.fill(); }
      x.strokeStyle = '#ffaa00'; x.globalAlpha = 0.28; x.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const cx = 60 + Math.random() * 392, cy = 100 + Math.random() * 312, r = 26 + Math.random() * 30; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9)); x.stroke(); } }
      x.globalAlpha = 1;
    } else { // monolith
      x.fillStyle = '#080512'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 512; i += 102) { x.fillStyle = '#000000'; x.fillRect(i, 0, 4, 512); }
      x.strokeStyle = P; x.lineWidth = 2.5;
      for (let i = 0; i < 10; i++) { x.globalAlpha = 0.4 + Math.random() * 0.25; const px = 20 + Math.random() * 472, py = 40 + Math.random() * 432; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 40, py + 22); x.lineTo(px + (Math.random() - 0.5) * 40, py + 44); x.stroke(); }
      x.globalAlpha = 1;
    }
    return tex(c);
  }
  /** Weathered wooden door planks. */
  static createWood() {
    const [c, x] = mk(256, 512);
    x.fillStyle = '#3a2412'; x.fillRect(0, 0, 256, 512);
    for (let p = 0; p < 4; p++) {
      x.fillStyle = p % 2 ? '#33200f' : '#402615'; x.fillRect(p * 64, 0, 64, 512);
      x.strokeStyle = '#1a0d05'; x.lineWidth = 3; x.beginPath(); x.moveTo(p * 64, 0); x.lineTo(p * 64, 512); x.stroke();
      x.strokeStyle = '#241608'; x.lineWidth = 1; x.globalAlpha = 0.5;
      for (let i = 0; i < 10; i++) { const gx = p * 64 + 8 + Math.random() * 48; x.beginPath(); x.moveTo(gx, 0); x.quadraticCurveTo(gx + (Math.random() - 0.5) * 14, 256, gx + (Math.random() - 0.5) * 10, 512); x.stroke(); }
      x.globalAlpha = 1;
    }
    x.fillStyle = '#1a0d05';
    for (let i = 0; i < 3; i++) { const kx = 30 + Math.random() * 196, ky = 60 + Math.random() * 392; x.beginPath(); x.ellipse(kx, ky, 7, 11, 0, 0, 7); x.fill(); x.strokeStyle = '#5a3a1e'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(kx, ky, 11, 16, 0, 0, 7); x.stroke(); }
    return tex(c, false);
  }
  /** Monolith slab face with a purple rune. */
  static createRune(P = '#b700ff') {
    const [c, x] = mk(256, 256);
    x.fillStyle = '#0d0618'; x.fillRect(0, 0, 256, 256);
    this._speckle(x, 200, 256, 256, ['#2a1a45', '#1a0f2e'], 0.3);
    x.strokeStyle = P; x.lineWidth = 4; x.globalAlpha = 0.75; x.shadowColor = P; x.shadowBlur = 10;
    const px = 128, py = 128;
    x.beginPath(); x.moveTo(px, py - 70); x.lineTo(px, py + 70); x.moveTo(px, py - 40); x.lineTo(px - 42, py - 70); x.moveTo(px, py - 40); x.lineTo(px + 42, py - 70); x.moveTo(px, py + 10); x.lineTo(px - 42, py + 40); x.moveTo(px, py + 10); x.lineTo(px + 42, py + 40); x.stroke();
    x.shadowBlur = 0; x.globalAlpha = 0.4; x.lineWidth = 2; x.strokeRect(10, 10, 236, 236);
    x.globalAlpha = 1;
    return tex(c, false);
  }
  /** Rail backdrop: dark zenith, world-colour horizon glow, stars up top. */
  static createSky(P = '#ff007f', Q = '#00f3ff', fog = '#070210') {
    const [c, x] = mk(512, 256);
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#000000'); g.addColorStop(0.45, fog); g.addColorStop(0.72, P); g.addColorStop(0.8, Q); g.addColorStop(0.86, fog); g.addColorStop(1, '#000000');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) { x.globalAlpha = 0.25 + Math.random() * 0.75; x.beginPath(); x.arc(Math.random() * 512, Math.random() * 110, 0.6 + Math.random() * 1.1, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    return tex(c, false);
  }
  /** Mirror-hallway floor runner: dark with a centre guide line. */
  static createRunner() {
    const [c, x] = mk(256, 512);
    x.fillStyle = '#0a0414'; x.fillRect(0, 0, 256, 512);
    this._speckle(x, 200, 256, 512, ['#241a3a', '#120a24'], 0.3);
    x.strokeStyle = '#ff007f'; x.globalAlpha = 0.55; x.lineWidth = 2;
    x.beginPath(); x.moveTo(100, 0); x.lineTo(100, 512); x.stroke(); x.beginPath(); x.moveTo(156, 0); x.lineTo(156, 512); x.stroke();
    x.globalAlpha = 0.2; x.lineWidth = 1;
    for (let j = 0; j < 512; j += 64) { x.beginPath(); x.moveTo(100, j); x.lineTo(156, j); x.stroke(); }
    x.globalAlpha = 1;
    const g = x.createLinearGradient(0, 0, 40, 0); g.addColorStop(0, 'rgba(255,0,127,0.18)'); g.addColorStop(1, 'rgba(255,0,127,0)');
    x.fillStyle = g; x.fillRect(0, 0, 40, 512);
    const g2 = x.createLinearGradient(256, 0, 216, 0); g2.addColorStop(0, 'rgba(0,243,255,0.14)'); g2.addColorStop(1, 'rgba(0,243,255,0)');
    x.fillStyle = g2; x.fillRect(216, 0, 40, 512);
    return tex(c);
  }
}
