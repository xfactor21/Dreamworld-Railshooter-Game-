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
  static createPlayingCard(suit = '#ff0055') {
    const [c, x] = mk(256, 384);
    x.fillStyle = '#12071f'; x.fillRect(0, 0, 256, 384);
    x.strokeStyle = suit; x.lineWidth = 12; x.strokeRect(10, 10, 236, 364);
    x.fillStyle = suit; x.font = '900 130px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('X', 128, 192);
    return tex(c, false);
  }
}
