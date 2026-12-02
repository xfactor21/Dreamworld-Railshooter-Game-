/**
 * MenuParallax — procedural 4-layer vertical parallax for the Dreamworld menu.
 *
 * Ported from Chris's standalone Dreamworld_Seamless_4-Layer_Vertical_Parallax_Background
 * HTML (Dec 2, 2026). The engine is procedural canvas 2D: zero image assets.
 * Four seamless vertically-tiling layers via offscreen tile canvases + wrapMod.
 *
 * DROPPED from the source file: the debug "Parallax Rig" drawer (sliders,
 * telemetry, pause/seams/copy buttons) and the external deps (Tailwind CDN,
 * Google Fonts Inter). Vanilla JS only — the game is a single-file build.
 *
 * ADDED for the menu: pointer parallax (layers shift with the pointer, far
 * layers move less) + gentle idle drift (the background breathes on touch
 * devices with no hover pointer). The zoom/fade of the start transition is
 * CSS on the wrapper in App.jsx — this engine just keeps animating underneath.
 *
 * Layers (art direction kept as Chris shipped it):
 *  L1, 14 px/s:  deep purple/magenta smoke, tarot cards, Cheshire grin, lightning
 *  L2, 34 px/s:  gothic clockwork spires, gears, shattered pocket watch
 *  L3, 72 px/s:  glowing mushrooms, playing cards, neon grid floor
 *  L4, 138 px/s: large soft foreground embers & out-of-focus dream shards
 */
export class MenuParallax {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tile1Canvas = document.createElement('canvas');
    this.tile1Ctx = this.tile1Canvas.getContext('2d');
    this.tile2Canvas = document.createElement('canvas');
    this.tile2Ctx = this.tile2Canvas.getContext('2d');
    this.tile3Canvas = document.createElement('canvas');
    this.tile3Ctx = this.tile3Canvas.getContext('2d');

    this.config = {
      layerSpeeds: { l1: 14, l2: 34, l3: 72, l4: 138 },
    };
    this.state = {
      time: 0,
      lastTs: 0,
      scroll: { l1: 0, l2: 0, l3: 0, l4: 0 },
      width: 0,
      height: 0,
      dpr: 1,
      tileW: 640,
      tileH1: 960,
      tileH2: 960,
      tileH3: 960,
      needsTileRebuild: true,
    };
    // Pointer parallax: normalized pointer (-1..1), smoothed toward target.
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.raf = 0;
    this.running = false;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._onResize = () => this.handleResize();
    this._frame = (ts) => this.frame(ts);
    this.l4Embers = [];
    this._buildProps();
  }

  setPointer(nx, ny) {
    this.pointer.tx = Math.max(-1, Math.min(1, nx || 0));
    this.pointer.ty = Math.max(-1, Math.min(1, ny || 0));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.handleResize();
    window.addEventListener('resize', this._onResize);
    if (this.reducedMotion) {
      // One static frame, no loop — the background still shows, it just doesn't move.
      this.state.lastTs = 0;
      this.frame(performance.now());
      return;
    }
    this.state.lastTs = 0;
    this.raf = requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this._onResize);
  }

  // Deterministic PRNG for repeatable organic layout
  static createRng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  static wrapMod(v, m) {
    return ((v % m) + m) % m;
  }

  _buildProps() {
    const rng = MenuParallax.createRng(902107);
    this.l1Smoke = Array.from({ length: 18 }, () => ({
      x: rng(),
      y: rng(),
      r: 95 + rng() * 155,
      hue: rng() > 0.42 ? 285 : 318,
      alpha: 0.08 + rng() * 0.09,
    }));
    this.l1Tarot = Array.from({ length: 12 }, (_, i) => ({
      x: 0.08 + rng() * 0.84,
      y: rng(),
      w: 32 + rng() * 16,
      h: 52 + rng() * 22,
      rot: (rng() - 0.5) * 0.85,
      kind: i % 4,
    }));
    this.l2Spires = Array.from({ length: 14 }, (_, i) => ({
      x: (i + 0.5) / 14 + (rng() - 0.5) * 0.04,
      y: rng(),
      w: 28 + rng() * 38,
      h: 110 + rng() * 160,
      gearR: 10 + rng() * 16,
    }));
    this.l2Watches = Array.from({ length: 3 }, (_, i) => ({
      x: 0.2 + i * 0.3 + (rng() - 0.5) * 0.06,
      y: (i + 0.45) / 3,
      r: 42 + rng() * 20,
      tilt: (rng() - 0.5) * 0.25,
    }));
    this.l3Mushrooms = Array.from({ length: 12 }, () => ({
      x: 0.07 + rng() * 0.86,
      y: rng(),
      scale: 0.65 + rng() * 0.85,
      tilt: (rng() - 0.5) * 0.22,
      magenta: rng() > 0.35,
    }));
    this.l3Cards = Array.from({ length: 10 }, () => ({
      x: 0.1 + rng() * 0.8,
      y: rng(),
      w: 22 + rng() * 12,
      h: 34 + rng() * 16,
      rot: (rng() - 0.5) * 1.0,
      red: rng() > 0.5,
    }));
  }

  initForegroundEmbers() {
    const pRng = MenuParallax.createRng(133799);
    const count = Math.max(18, Math.min(34, Math.round((this.state.width * this.state.height) / 32000)));
    this.l4Embers = Array.from({ length: count }, () => ({
      x: pRng() * this.state.width,
      y: pRng() * this.state.height,
      radius: 16 + pRng() * 44,
      speedScale: 0.72 + pRng() * 0.68,
      driftFreq: 0.6 + pRng() * 1.1,
      driftAmp: 12 + pRng() * 26,
      phase: pRng() * Math.PI * 2,
      hue: pRng() > 0.32 ? 314 : 276,
      alpha: 0.1 + pRng() * 0.16,
      isShard: pRng() > 0.45,
      shardAngle: pRng() * Math.PI * 2,
      spinRate: (pRng() - 0.5) * 0.6,
    }));
  }

  // --- drawing helpers for gothic wonderland motifs ---
  drawCardMotif(g, x, y, w, h, rot, glow, kind) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.shadowColor = glow;
    g.shadowBlur = 12;
    const grad = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    grad.addColorStop(0, '#2c0b42');
    grad.addColorStop(1, '#11041c');
    g.fillStyle = grad;
    g.strokeStyle = 'rgba(244, 114, 182, 0.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 5);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(192, 132, 252, 0.32)';
    g.lineWidth = 0.8;
    g.strokeRect(-w / 2 + 3.5, -h / 2 + 3.5, w - 7, h - 7);
    g.fillStyle = 'rgba(249, 168, 212, 0.75)';
    g.beginPath();
    if (kind === 0) {
      g.arc(0, -1, Math.min(w, h) * 0.18, 0, Math.PI * 2);
    } else if (kind === 1) {
      g.moveTo(0, -7);
      g.lineTo(5.5, 0);
      g.lineTo(0, 7);
      g.lineTo(-5.5, 0);
      g.closePath();
    } else {
      g.moveTo(0, -7);
      g.lineTo(6.5, 5.5);
      g.lineTo(-6.5, 5.5);
      g.closePath();
    }
    g.fill();
    g.restore();
  }

  drawGearMotif(g, cx, cy, r, teeth, color, rot) {
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.fillStyle = color;
    g.beginPath();
    const innerR = r * 0.72;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = a0 + (Math.PI / teeth) * 0.45;
      const a2 = a0 + (Math.PI / teeth) * 0.9;
      const a3 = a0 + (Math.PI / teeth) * 1.35;
      const outer = i % 2 === 0 ? r : r * 0.88;
      g.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      g.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
      g.lineTo(Math.cos(a2) * outer, Math.sin(a2) * outer);
      g.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#0b0316';
    g.beginPath();
    g.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  drawWatchMotif(g, x, y, r, tilt) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.strokeStyle = 'rgba(192, 132, 252, 0.35)';
    g.lineWidth = 1.8;
    g.beginPath();
    for (let i = 0; i <= 6; i++) {
      const cy = -r - i * 10;
      const cx = Math.sin(i * 1.15) * 5;
      if (i === 0) g.moveTo(cx, cy);
      else g.lineTo(cx, cy);
    }
    g.stroke();
    const aura = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
    aura.addColorStop(0, 'rgba(217, 70, 239, 0.25)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#140724';
    g.strokeStyle = 'rgba(216, 180, 254, 0.52)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r, 0.35, Math.PI * 1.88);
    g.lineTo(r * 0.2, r * 0.14);
    g.closePath();
    g.fill();
    g.stroke();
    this.drawGearMotif(g, -r * 0.14, -r * 0.08, r * 0.36, 10, 'rgba(139, 92, 246, 0.42)', 0.4);
    this.drawGearMotif(g, r * 0.18, r * 0.12, r * 0.24, 8, 'rgba(236, 72, 153, 0.45)', -0.7);
    g.strokeStyle = 'rgba(244, 114, 182, 0.85)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(r * 0.45, -r * 0.32);
    g.moveTo(0, 0);
    g.lineTo(-r * 0.55, r * 0.38);
    g.stroke();
    g.restore();
  }

  drawMushroomMotif(g, x, y, scale, tilt, magenta) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.rotate(tilt);
    const stemGrad = g.createLinearGradient(0, -8, 0, 42);
    stemGrad.addColorStop(0, '#3b145c');
    stemGrad.addColorStop(1, '#10041d');
    g.fillStyle = stemGrad;
    g.beginPath();
    g.moveTo(-9, 0);
    g.quadraticCurveTo(-5, 20, -12, 42);
    g.lineTo(12, 42);
    g.quadraticCurveTo(5, 20, 9, 0);
    g.closePath();
    g.fill();
    const glowGrad = g.createRadialGradient(0, 4, 3, 0, 4, 52);
    glowGrad.addColorStop(0, magenta ? 'rgba(236, 72, 153, 0.52)' : 'rgba(168, 85, 247, 0.52)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = glowGrad;
    g.beginPath();
    g.arc(0, 4, 52, 0, Math.PI * 2);
    g.fill();
    const capGrad = g.createLinearGradient(0, -36, 0, 8);
    if (magenta) {
      capGrad.addColorStop(0, '#2a0944');
      capGrad.addColorStop(0.65, '#86198f');
      capGrad.addColorStop(1, '#f472b6');
    } else {
      capGrad.addColorStop(0, '#1e0838');
      capGrad.addColorStop(0.65, '#6b21a8');
      capGrad.addColorStop(1, '#c084fc');
    }
    g.fillStyle = capGrad;
    g.beginPath();
    g.moveTo(-36, 4);
    g.bezierCurveTo(-34, -30, 34, -30, 36, 4);
    g.quadraticCurveTo(0, 11, -36, 4);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 228, 247, 0.72)';
    [
      [-13, -13, 3],
      [8, -17, 3.8],
      [18, -7, 2.4],
      [-2, -7, 2.6],
    ].forEach(([sx, sy, sr]) => {
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    });
    g.restore();
  }

  /**
   * Build seamless tileable offscreen canvases for Layers 1, 2, and 3.
   * Symmetric vertical mirroring (y and tileH - y) so top and bottom edges
   * share identical values and prevent any visible seam line.
   */
  rebuildSeamlessTiles() {
    const state = this.state;
    const w = Math.max(360, Math.ceil(state.width));
    const h1 = Math.max(720, Math.ceil(state.height * 1.15));
    const h2 = Math.max(720, Math.ceil(state.height * 1.1));
    const h3 = Math.max(680, Math.ceil(state.height));
    state.tileW = w;
    state.tileH1 = h1;
    state.tileH2 = h2;
    state.tileH3 = h3;

    // --- LAYER 1 TILE: Deep cosmic smoke, tarot cards & Cheshire grin ---
    const tile1Canvas = this.tile1Canvas;
    const tile1Ctx = this.tile1Ctx;
    tile1Canvas.width = w;
    tile1Canvas.height = h1;
    tile1Ctx.clearRect(0, 0, w, h1);
    const baseSky = tile1Ctx.createLinearGradient(0, 0, 0, h1);
    baseSky.addColorStop(0, '#090312');
    baseSky.addColorStop(0.5, '#19062c');
    baseSky.addColorStop(1, '#090312');
    tile1Ctx.fillStyle = baseSky;
    tile1Ctx.fillRect(0, 0, w, h1);
    this.l1Smoke.forEach((c) => {
      const cx = c.x * w;
      const cyA = c.y * h1;
      const cyB = h1 - cyA;
      [cyA, cyB].forEach((cy) => {
        const grad = tile1Ctx.createRadialGradient(cx, cy, c.r * 0.1, cx, cy, c.r);
        grad.addColorStop(0, `hsla(${c.hue}, 84%, 46%, ${c.alpha * 0.85})`);
        grad.addColorStop(0.65, `hsla(${c.hue - 14}, 76%, 24%, ${c.alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        tile1Ctx.fillStyle = grad;
        tile1Ctx.beginPath();
        tile1Ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
        tile1Ctx.fill();
      });
    });
    this.l1Tarot.forEach((card) => {
      const cx = card.x * w;
      const cy = 60 + card.y * (h1 - 120);
      this.drawCardMotif(tile1Ctx, cx, cy, card.w, card.h, card.rot, 'rgba(217, 70, 239, 0.34)', card.kind);
    });
    const grinX = w * 0.5;
    const grinY = h1 * 0.5;
    tile1Ctx.save();
    tile1Ctx.translate(grinX, grinY);
    tile1Ctx.globalAlpha = 0.24;
    tile1Ctx.fillStyle = '#f0abfc';
    tile1Ctx.shadowColor = '#e879f9';
    tile1Ctx.shadowBlur = 18;
    tile1Ctx.beginPath();
    tile1Ctx.ellipse(-24, -12, 8, 4.5, -0.22, 0, Math.PI * 2);
    tile1Ctx.ellipse(24, -12, 8, 4.5, 0.22, 0, Math.PI * 2);
    tile1Ctx.fill();
    tile1Ctx.strokeStyle = '#f5d0fe';
    tile1Ctx.lineWidth = 2.6;
    tile1Ctx.beginPath();
    tile1Ctx.arc(0, -4, 36, 0.25 * Math.PI, 0.75 * Math.PI);
    tile1Ctx.stroke();
    tile1Ctx.restore();

    // --- LAYER 2 TILE: Gothic clockwork spires & shattered pocket watches ---
    const tile2Canvas = this.tile2Canvas;
    const tile2Ctx = this.tile2Ctx;
    tile2Canvas.width = w;
    tile2Canvas.height = h2;
    tile2Ctx.clearRect(0, 0, w, h2);
    this.l2Spires.forEach((sp) => {
      const sx = sp.x * w;
      const sy = 120 + sp.y * (h2 - 200);
      tile2Ctx.save();
      tile2Ctx.fillStyle = '#0d041a';
      tile2Ctx.strokeStyle = 'rgba(168, 85, 247, 0.22)';
      tile2Ctx.lineWidth = 1;
      tile2Ctx.fillRect(sx - sp.w * 0.35, sy - sp.h * 0.42, sp.w * 0.7, sp.h * 0.62);
      tile2Ctx.beginPath();
      tile2Ctx.moveTo(sx - sp.w * 0.5, sy - sp.h * 0.42);
      tile2Ctx.lineTo(sx, sy - sp.h * 0.9);
      tile2Ctx.lineTo(sx + sp.w * 0.5, sy - sp.h * 0.42);
      tile2Ctx.closePath();
      tile2Ctx.fill();
      tile2Ctx.stroke();
      this.drawGearMotif(tile2Ctx, sx, sy - sp.h * 0.2, sp.gearR, 8, 'rgba(126, 34, 206, 0.35)', 0.2);
      tile2Ctx.restore();
    });
    this.l2Watches.forEach((pw) => {
      const px = pw.x * w;
      const py = 110 + pw.y * (h2 - 190);
      this.drawWatchMotif(tile2Ctx, px, py, pw.r, pw.tilt);
    });

    // --- LAYER 3 TILE: Glowing mushrooms, playing cards & neon grid bands ---
    const tile3Canvas = this.tile3Canvas;
    const tile3Ctx = this.tile3Ctx;
    tile3Canvas.width = w;
    tile3Canvas.height = h3;
    tile3Ctx.clearRect(0, 0, w, h3);
    const gridStep = 68;
    const rows = Math.ceil(h3 / gridStep);
    tile3Ctx.save();
    for (let r = 0; r < rows; r++) {
      const gy = r * gridStep;
      tile3Ctx.strokeStyle = r % 2 === 0 ? 'rgba(217, 70, 239, 0.14)' : 'rgba(56, 189, 248, 0.12)';
      tile3Ctx.lineWidth = 1;
      tile3Ctx.beginPath();
      tile3Ctx.moveTo(0, gy);
      tile3Ctx.lineTo(w, gy);
      tile3Ctx.stroke();
    }
    const cols = 11;
    for (let c = -cols; c <= cols; c++) {
      const topX = w * 0.5 + c * (w * 0.042);
      const botX = w * 0.5 + c * (w * 0.11);
      tile3Ctx.strokeStyle = 'rgba(168, 85, 247, 0.1)';
      tile3Ctx.beginPath();
      tile3Ctx.moveTo(topX, 0);
      tile3Ctx.lineTo(botX, h3);
      tile3Ctx.stroke();
    }
    tile3Ctx.restore();
    this.l3Mushrooms.forEach((m) => {
      const mx = m.x * w;
      const my = 55 + m.y * (h3 - 110);
      this.drawMushroomMotif(tile3Ctx, mx, my, m.scale, m.tilt, m.magenta);
    });
    this.l3Cards.forEach((pc) => {
      const cx = pc.x * w;
      const cy = 50 + pc.y * (h3 - 100);
      this.drawCardMotif(
        tile3Ctx,
        cx,
        cy,
        pc.w,
        pc.h,
        pc.rot,
        pc.red ? 'rgba(244, 114, 182, 0.42)' : 'rgba(56, 189, 248, 0.34)',
        pc.red ? 1 : 2
      );
    });

    state.needsTileRebuild = false;
  }

  /** Draw a tiled canvas layer vertically across the viewport without seams. */
  drawTiledLayer(sourceCanvas, tileH, scrollPx, alpha, xOff, yOff) {
    const ctx = this.ctx;
    const state = this.state;
    const w = state.width;
    const h = state.height;
    const offset = MenuParallax.wrapMod(scrollPx, tileH);
    ctx.save();
    ctx.globalAlpha = alpha;
    // Two horizontal draws cover the viewport for any small pointer x-offset.
    for (let y = offset - tileH + yOff; y < h + tileH; y += tileH) {
      for (let x = xOff - w; x < w; x += w) {
        ctx.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, tileH, x, y, w, tileH);
      }
    }
    ctx.restore();
  }

  /** Update and draw Layer 4: continuous foreground embers & dream shards. */
  updateAndDrawLayer4(dt, effectiveSpeed, xOff, yOff) {
    const ctx = this.ctx;
    const state = this.state;
    const w = state.width;
    const h = state.height;
    const margin = 70;
    ctx.save();
    for (let i = 0; i < this.l4Embers.length; i++) {
      const p = this.l4Embers[i];
      p.y += this.config.layerSpeeds.l4 * p.speedScale * effectiveSpeed * dt;
      p.shardAngle += p.spinRate * effectiveSpeed * dt;
      if (p.y > h + margin) {
        p.y = -margin - ((p.y - (h + margin)) % (h + margin * 2));
      } else if (p.y < -margin) {
        p.y = h + margin;
      }
      const swayX = Math.sin(state.time * p.driftFreq + p.phase) * p.driftAmp;
      const px = MenuParallax.wrapMod(p.x + swayX + margin, w + margin * 2) - margin + xOff;
      const py = p.y + yOff;
      ctx.save();
      ctx.translate(px, py);
      if (p.isShard) {
        ctx.rotate(p.shardAngle);
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius);
        grad.addColorStop(0, `hsla(${p.hue}, 95%, 68%, ${p.alpha * 1.2})`);
        grad.addColorStop(0.65, `hsla(${p.hue - 18}, 86%, 40%, ${p.alpha * 0.5})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-p.radius * 0.72, -p.radius * 0.28);
        ctx.quadraticCurveTo(0, -p.radius * 0.85, p.radius * 0.75, -p.radius * 0.15);
        ctx.quadraticCurveTo(p.radius * 0.35, p.radius * 0.72, -p.radius * 0.55, p.radius * 0.45);
        ctx.closePath();
        ctx.fill();
      } else {
        const bokehGrad = ctx.createRadialGradient(0, 0, p.radius * 0.15, 0, 0, p.radius);
        bokehGrad.addColorStop(0, `hsla(${p.hue}, 95%, 72%, ${p.alpha})`);
        bokehGrad.addColorStop(0.7, `hsla(${p.hue}, 85%, 52%, ${p.alpha * 0.35})`);
        bokehGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bokehGrad;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  frame(ts) {
    const state = this.state;
    const ctx = this.ctx;
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min((ts - state.lastTs) / 1000, 0.05);
    state.lastTs = ts;
    if (state.needsTileRebuild) this.rebuildSeamlessTiles();

    const effectiveSpeed = 1;
    state.time += dt * effectiveSpeed;
    state.scroll.l1 += this.config.layerSpeeds.l1 * effectiveSpeed * dt;
    state.scroll.l2 += this.config.layerSpeeds.l2 * effectiveSpeed * dt;
    state.scroll.l3 += this.config.layerSpeeds.l3 * effectiveSpeed * dt;
    state.scroll.l4 += this.config.layerSpeeds.l4 * effectiveSpeed * dt;

    // Pointer parallax, smoothed: far layers move less than near ones.
    const p = this.pointer;
    const k = Math.min(1, dt * 4);
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
    // Gentle idle drift so the background breathes with no pointer input.
    const driftX = Math.sin(state.time * 0.11) * 5;
    const driftY = Math.cos(state.time * 0.07) * 3;
    const off = [
      { x: p.x * 6 + driftX * 0.3, y: p.y * 3 + driftY * 0.3 },
      { x: p.x * 12 + driftX * 0.6, y: p.y * 6 + driftY * 0.6 },
      { x: p.x * 20 + driftX, y: p.y * 10 + driftY },
      { x: p.x * 28 + driftX * 1.4, y: p.y * 14 + driftY * 1.4 },
    ];

    ctx.fillStyle = '#06020b';
    ctx.fillRect(0, 0, state.width, state.height);

    // Layer 1: Far nebula smoke, tarot arcana & grinning eyes
    this.drawTiledLayer(this.tile1Canvas, state.tileH1, state.scroll.l1, 1.0, off[0].x, off[0].y);

    // Occasional crackling purple lightning across the upper/mid sky
    const boltPulse = Math.sin(state.time * 2.9);
    if (boltPulse > 0.84) {
      ctx.save();
      ctx.strokeStyle = `rgba(216, 180, 254, ${(boltPulse - 0.84) * 4.5})`;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;
      let lx = state.width * (0.5 + Math.sin(state.time * 0.7) * 0.28);
      let ly = state.height * 0.08;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 6; s++) {
        lx += Math.sin(s * 7.3 + Math.floor(state.time * 6)) * 22;
        ly += state.height * 0.065;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Layer 2: Midground gothic clockwork spires & shattered pocket watches
    this.drawTiledLayer(this.tile2Canvas, state.tileH2, state.scroll.l2, 0.92, off[1].x, off[1].y);

    // Layer 3: Near-mid glowing mushrooms, playing cards & neon grid
    this.drawTiledLayer(this.tile3Canvas, state.tileH3, state.scroll.l3, 0.96, off[2].x, off[2].y);

    // Layer 4: Extreme foreground out-of-focus embers & shards
    this.updateAndDrawLayer4(dt, effectiveSpeed, off[3].x, off[3].y);

    if (!this.reducedMotion && this.running) {
      this.raf = requestAnimationFrame(this._frame);
    }
  }

  handleResize() {
    const canvas = this.canvas;
    const w = Math.max(1, canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    this.state.width = w;
    this.state.height = h;
    this.state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * this.state.dpr);
    canvas.height = Math.floor(h * this.state.dpr);
    this.ctx.setTransform(this.state.dpr, 0, 0, this.state.dpr, 0, 0);
    this.state.needsTileRebuild = true;
    this.initForegroundEmbers();
  }
}
