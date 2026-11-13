import * as THREE from 'three';
import { ARCH } from './engine.js';

const CSS = `.o3p{position:fixed;inset:0;display:flex;flex-direction:column;background:linear-gradient(#1d0630,#06020e 60%,#020105);color:#fff;font:14px system-ui,sans-serif;user-select:none}
.o3p *{box-sizing:border-box}.o3p-top{display:flex;justify-content:space-between;align-items:center;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 6px}
.o3p-top b{font-size:15px;letter-spacing:.1em}.o3p-play{border:0;border-radius:12px;padding:10px 18px;font:900 13px system-ui;letter-spacing:.1em;color:#fff;background:linear-gradient(90deg,#ff007f,#b700ff)}
.o3p-view{position:relative;height:32%;min-height:160px}.o3p-view canvas{width:100%;height:100%;display:block}.o3p-cap{position:absolute;left:14px;right:14px;bottom:8px;font-size:12px;color:#cbd5e1}
.o3p-tabs{display:flex;gap:6px;padding:8px 10px;overflow-x:auto}.o3p-tab{flex:none;padding:8px 12px;border-radius:99px;border:1px solid rgba(255,255,255,.2);background:#130724;color:#cbd5e1;font:700 12px system-ui}
.o3p-tab.on{border-color:#00f3ff;color:#00f3ff}.o3p-grid{flex:1;overflow:auto;padding:6px 12px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;align-content:start}
.o3p-card{padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:#110622;text-align:left;color:#fff;font:inherit;position:relative}
.o3p-card.on{border-color:#ff007f;box-shadow:0 0 0 1px #ff007f inset}.o3p-card small{display:block;color:#9ca3af;font-size:11px;margin-top:3px}
.o3p-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}.o3p-n{position:absolute;top:8px;right:10px;font:900 12px system-ui;color:#ff007f}
.o3p-sw{display:flex;gap:4px;margin-top:8px}.o3p-sw i{flex:1;height:14px;border-radius:5px}
.o3p-row{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;font-size:12px;color:#cbd5e1}.o3p-row input[type=range]{width:100%}
.o3p-row input[type=text]{background:#130724;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:10px;font:inherit}
.o3p-imp{grid-column:1/-1;display:flex;gap:8px;align-items:center;padding:10px;border:1px dashed rgba(0,243,255,.5);border-radius:14px;font-size:12px;color:#00f3ff}
.o3p-imp select{background:#130724;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:6px}
.o3p-ctl{display:flex;gap:6px;margin-top:8px}.o3p-ctl button,.o3p-btns button{flex:1;padding:7px;border-radius:9px;border:1px solid rgba(255,255,255,.2);background:#1a0a30;color:#fff;font:700 11px system-ui}
.o3p-btns{grid-column:1/-1;display:flex;gap:8px}.o3p-btns button{border-color:#00f3ff;color:#00f3ff;padding:10px}.o3p-sum{grid-column:1/-1;font-size:12px;color:#9ca3af}`;
const AT = ['0%', '20%', '38%', '58%'];                    // when each lineup slot starts appearing on the track
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

/**
 * Touch-friendly asset picker with a rotating 3D preview.
 *   new AssetPicker(container, AssetLibrary.withDefaults(), { onPlay(config, selection){...} })
 * Tabs: Worlds, Lineup (reorder/remove enemies, boss, weapon, palette, story; world preview; share/save/load), Enemies, Bosses, Weapons, Palettes, Story, Feel.
 * Share = link (#build=...) or JSON file. Imported .glb models can't travel in a link (they are local to the device).
 */
export class AssetPicker {
  constructor(container, library, { onPlay, onChange, maxGrunts = 4, readHash = true } = {}) {
    this.lib = library; this.cb = { onPlay, onChange }; this.max = maxGrunts; this.tab = 'worlds'; this._ci = -1;
    if (!document.getElementById('o3p-css')) { const s = document.createElement('style'); s.id = 'o3p-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.sel = { world: null, grunts: [], boss: null, weapon: null, palette: null, story: null, name: '', tuning: {}, baseSpeed: null };
    const first = library.list('world')[0]; if (first) this._applyWorld(first.id);
    if (readHash && location.hash.startsWith('#build=')) { try { this.importBuild(unb64(location.hash.slice(7))); } catch (e) { /* ignore bad link */ } }
    container.innerHTML = '';
    this.el = document.createElement('div'); this.el.className = 'o3p';
    this.el.innerHTML = '<div class="o3p-top"><b>ASSET PICKER</b><button class="o3p-play">PLAY ▶</button></div><div class="o3p-view"><canvas></canvas><div class="o3p-cap"></div></div><div class="o3p-tabs"></div><div class="o3p-grid"></div>';
    container.appendChild(this.el);
    this.tabsEl = this.el.querySelector('.o3p-tabs'); this.grid = this.el.querySelector('.o3p-grid'); this.cap = this.el.querySelector('.o3p-cap');
    this.el.querySelector('.o3p-play').onclick = () => this.cb.onPlay && this.cb.onPlay(this.config(), this.exportBuild().selection);
    this._initPreview(); this._render(); this._show(this.lib.get('boss', this.sel.boss), 'boss'); this._loop();
  }
  config() { return this.lib.buildWorld(this.sel); }
  /** {v, name, selection} — plain JSON you can store anywhere. */
  exportBuild() { return { v: 1, name: this.sel.name || '', selection: JSON.parse(JSON.stringify(this.sel)) }; }
  importBuild(b) { if (!b || !b.selection) throw new Error('not a build'); Object.assign(this.sel, b.selection, { name: b.name || b.selection.name || '' }); if (this.grid) this._changed(); }
  shareLink() { return location.origin + location.pathname + '#build=' + b64(this.exportBuild()); }
  _changed() { this.cb.onChange && this.cb.onChange(this.exportBuild().selection); this._render(); }
  _applyWorld(id) {
    const w = this.lib.get('world', id); if (!w) return;
    Object.assign(this.sel, { world: id, grunts: [...w.enemyIds], boss: w.bossId, weapon: w.weaponId, story: w.storyId ?? null, palette: null, baseSpeed: null, tuning: {}, name: '' });
  }
  _initPreview() {
    this.r = new THREE.WebGLRenderer({ canvas: this.el.querySelector('canvas'), antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100); this.cam.position.set(0, 1.2, 9);
    this.sc.add(new THREE.AmbientLight(0xffffff, 2)); const d = new THREE.DirectionalLight(0xffffff, 3); d.position.set(3, 5, 4); this.sc.add(d);
    this.holder = new THREE.Group(); this.sc.add(this.holder);
  }
  _world() { const w = this.lib.get('world', this.sel.world); return w ? w.world : {}; }
  _colors() {
    const w = this._world(), p = this.lib.get('palette', this.sel.palette), ph = p ? p.primaryHex : w.primaryHex || '#ff007f', sh = p ? p.secondaryHex : w.secondaryHex || '#00f3ff';
    return [new THREE.Color(ph).getHex(), new THREE.Color(sh).getHex()];
  }
  _fog() { const p = this.lib.get('palette', this.sel.palette); return (p && p.fogColor) ?? this._world().fogColor ?? 0x05010d; }
  _clearHolder() {
    this.holder.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    this.holder.clear();
  }
  _show(asset, extra) {
    this._clearHolder(); this.sc.background = new THREE.Color(this._fog());      // preview sits in the world's fog colour
    if (!asset || !asset.build) { this.cap.textContent = extra || ''; return; }
    const [P, Q] = this._colors(), m = asset.build(P, Q), box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3());
    m.scale.multiplyScalar(3.3 / Math.max(s.x, s.y, s.z, 1e-6)); box.setFromObject(m); m.position.sub(box.getCenter(new THREE.Vector3())); this.holder.add(m);
    this.cap.textContent = `${asset.name}${asset.kind ? ' • ' + asset.kind : ''}${extra && extra !== 'boss' ? ' • ' + extra : extra === 'boss' ? ' • boss' : ''}`;
  }
  _loop() {
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      const cv = this.r.domElement, w = cv.clientWidth, h = cv.clientHeight;
      if (w && h && (cv.width !== Math.floor(w * this.r.getPixelRatio()) || cv.height !== Math.floor(h * this.r.getPixelRatio()))) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
      if (this.tab === 'lineup') {                                              // world preview: cycle the whole lineup
        const list = [...this.sel.grunts.map((id) => this.lib.get('enemy', id)).filter(Boolean), this.lib.get('boss', this.sel.boss)].filter(Boolean);
        const i = list.length ? Math.floor(performance.now() / 2400) % list.length : 0;
        if (i !== this._ci || this._cl !== list.length) { this._ci = i; this._cl = list.length; this._show(list[i], i < list.length - 1 || !this.sel.boss ? `slot ${i + 1}, from ~${AT[i] || '58%'}` : 'boss'); }
      }
      this.holder.rotation.y += 0.012; this.r.render(this.sc, this.cam);
    };
    tick();
  }
  _render() {
    if (this.tab !== 'lineup') this._ci = -1;
    const tabs = [['worlds', 'Worlds'], ['lineup', 'Lineup'], ['enemies', 'Enemies'], ['bosses', 'Bosses'], ['weapons', 'Weapons'], ['palettes', 'Palettes'], ['story', 'Story'], ['feel', 'Feel']];
    this.tabsEl.innerHTML = ''; this.grid.innerHTML = '';
    tabs.forEach(([id, label]) => { const b = document.createElement('button'); b.className = 'o3p-tab' + (this.tab === id ? ' on' : ''); b.textContent = label; b.onclick = () => { this.tab = id; this._render(); }; this.tabsEl.appendChild(b); });
    const card = (html, on, fn) => { const b = document.createElement('button'); b.className = 'o3p-card' + (on ? ' on' : ''); b.innerHTML = html; b.onclick = fn; this.grid.appendChild(b); return b; };
    const sw = (a, b) => `<div class="o3p-sw"><i style="background:${a}"></i><i style="background:${b}"></i></div>`;
    const bossShow = () => this._show(this.lib.get('boss', this.sel.boss), 'boss');
    if (this.tab === 'worlds') this.lib.list('world').forEach((w) => card(`<b>${w.name}</b><small>${w.enemyIds.length} enemies + boss</small>${sw(w.world.primaryHex, w.world.secondaryHex)}`, this.sel.world === w.id, () => { this._applyWorld(w.id); this._changed(); bossShow(); }));
    else if (this.tab === 'lineup') this._renderLineup(card);
    else if (this.tab === 'enemies' || this.tab === 'bosses') {
      const isB = this.tab === 'bosses', imp = document.createElement('label'); imp.className = 'o3p-imp';
      imp.innerHTML = `Import .glb model as ${isB ? 'boss' : '<select>' + Object.keys(ARCH).map((k) => `<option>${k}</option>`).join('') + '</select>'}<input type="file" accept=".glb,.gltf" style="display:none">`;
      imp.querySelector('input').onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return; this.cap.textContent = 'Loading model...';
        try { const a = await this.lib.importModel(f, { kind: isB ? 'boss' : imp.querySelector('select').value, as: isB ? 'boss' : 'enemy' }); if (isB) this.sel.boss = a.id; else if (this.sel.grunts.length < this.max) this.sel.grunts.push(a.id); this._changed(); this._show(a, ''); }
        catch (err) { this.cap.textContent = 'Could not load model: ' + err.message; }
      };
      this.grid.appendChild(imp);
      this.lib.list(isB ? 'boss' : 'enemy').forEach((a) => {
        const idx = this.sel.grunts.indexOf(a.id), on = isB ? this.sel.boss === a.id : idx >= 0, col = '#' + ((ARCH[a.kind] || { col: 0xff0055 }).col).toString(16).padStart(6, '0');
        card(`<span class="o3p-dot" style="background:${col}"></span><b>${a.name}</b><small>${isB ? 'boss' : a.kind} • ${a.pack || ''}</small>${!isB && idx >= 0 ? `<span class="o3p-n">${idx + 1}</span>` : ''}`, on, () => {
          if (isB) this.sel.boss = a.id; else if (idx >= 0) this.sel.grunts.splice(idx, 1); else if (this.sel.grunts.length < this.max) this.sel.grunts.push(a.id);
          this._changed(); this._show(a, '');
        });
      });
    } else if (this.tab === 'weapons') this.lib.list('weapon').forEach((a) => { const w = a.weapon; card(`<b>${a.name}</b><small>${w.shots.length} shot${w.shots.length > 1 ? 's' : ''} • dmg ${w.dmg}${w.splash ? ' • splash' : ''}${w.pierce ? ' • pierce' : ''}${w.homing ? ' • homing' : ''}</small>`, this.sel.weapon === a.id, () => { this.sel.weapon = a.id; this._changed(); }); });
    else if (this.tab === 'palettes') this.lib.list('palette').forEach((p) => card(`<b>${p.name}</b>${sw(p.primaryHex, p.secondaryHex)}`, this.sel.palette === p.id, () => { this.sel.palette = this.sel.palette === p.id ? null : p.id; this._changed(); bossShow(); }));
    else if (this.tab === 'story') {
      card('<b>No story</b><small>silent ride</small>', !this.sel.story, () => { this.sel.story = null; this._changed(); });
      this.lib.list('story').forEach((s) => { const first = (s.story.lines.find((l) => l.text || l.beats) || {}); const txt = first.beats ? first.beats[0].text : [].concat(first.text || '')[0]; card(`<b>${s.name}</b><small>${s.story.lines.length} lines • "${esc(txt)}"</small>`, this.sel.story === s.id, () => { this.sel.story = s.id; this._changed(); this.cap.textContent = `"${txt}"`; }); });
    } else {
      const cfg = this.config(), T = cfg.tuning || {};
      [['Ride speed (lower = slower crawl)', 'baseSpeed', 0.004, 0.02, 0.0005, cfg.baseSpeed, false], ['Enemy fire delay x', 'enemyFireScale', 0.5, 3, 0.1, T.enemyFireScale ?? 1, true], ['Enemy shot speed x', 'orbSpeedScale', 0.5, 1.5, 0.05, T.orbSpeedScale ?? 1, true], ['Fog thickness', 'fogDensity', 0.005, 0.04, 0.001, T.fogDensity ?? 0.021, true], ['Decoys (fake enemies)', 'decoys', 0, 50, 1, T.decoys ?? 34, true], ['Enemies on the track', 'enemyCount', 8, 60, 4, T.enemyCount ?? 36, true]].forEach(([label, key, min, max, step, val, tun]) => {
        const row = document.createElement('div'); row.className = 'o3p-row'; row.innerHTML = `<span>${label}: <b>${val}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
        row.querySelector('input').oninput = (e) => { const v = parseFloat(e.target.value); row.querySelector('b').textContent = v; if (tun) this.sel.tuning[key] = v; else this.sel.baseSpeed = v; this.cb.onChange && this.cb.onChange(this.exportBuild().selection); };
        this.grid.appendChild(row);
      });
    }
  }
  _renderLineup(card) {
    const row = (html) => { const d = document.createElement('div'); d.className = 'o3p-row'; d.innerHTML = html; this.grid.appendChild(d); return d; };
    const nm = row(`<span>Build name</span><input type="text" placeholder="My nightmare" value="${esc(this.sel.name)}">`);
    nm.querySelector('input').oninput = (e) => { this.sel.name = e.target.value; };
    for (let i = 0; i < this.max; i++) {
      const id = this.sel.grunts[i], a = id && this.lib.get('enemy', id), c = document.createElement('div'); c.className = 'o3p-card' + (a ? ' on' : '');
      c.innerHTML = a ? `<b>${i + 1}. ${a.name}</b><small>${a.kind} • from ~${AT[i]}</small><div class="o3p-ctl"><button data-a="l">◀</button><button data-a="r">▶</button><button data-a="x">✕</button></div>` : `<b>${i + 1}. (empty)</b><small>tap to add • from ~${AT[i]}</small>`;
      c.onclick = (e) => {
        const act = e.target.dataset && e.target.dataset.a, g = this.sel.grunts;
        if (!a) { this.tab = 'enemies'; this._render(); return; }
        if (act === 'l' && i > 0) [g[i - 1], g[i]] = [g[i], g[i - 1]]; else if (act === 'r' && i < g.length - 1) [g[i + 1], g[i]] = [g[i], g[i + 1]]; else if (act === 'x') g.splice(i, 1); else return;
        this._ci = -1; this._changed();
      };
      this.grid.appendChild(c);
    }
    const sum = (id, type, label, tab) => { const a = id && this.lib.get(type, id); card(`<small>${label}</small><b>${a ? a.name : 'none'}</b>`, !!a, () => { this.tab = tab; this._render(); }); return a; };
    sum(this.sel.boss, 'boss', 'Boss', 'bosses'); sum(this.sel.weapon, 'weapon', 'Weapon', 'weapons'); sum(this.sel.palette, 'palette', 'Palette (tap to change)', 'palettes'); sum(this.sel.story, 'story', 'Story', 'story');
    const cfg = this.config(), T = cfg.tuning || {}, lap = (1 / (cfg.baseSpeed || 0.0065) / 60).toFixed(1);
    row(`<div class="o3p-sum">${cfg.name} • ride ≈ ${lap} min • ${T.enemyCount ?? 36} enemies in waves • ${(cfg.enemies?.grunts || []).length} designs + boss${cfg.story ? ' • story on' : ''}</div>`);
    const bar = document.createElement('div'); bar.className = 'o3p-btns';
    bar.innerHTML = '<button data-a="link">SHARE LINK</button><button data-a="save">SAVE FILE</button><button data-a="load">LOAD FILE</button><input type="file" accept=".json,application/json" style="display:none">';
    bar.onclick = async (e) => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === 'link') { const l = this.shareLink(); try { await navigator.clipboard.writeText(l); this.cap.textContent = 'Build link copied (imported .glb models are not included).'; } catch (err) { this.cap.textContent = l; } }
      else if (a === 'save') { const blob = new Blob([JSON.stringify(this.exportBuild(), null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), x = document.createElement('a'); x.href = u; x.download = (this.sel.name || 'omni3d-build').replace(/\W+/g, '-') + '.json'; x.click(); URL.revokeObjectURL(u); }
      else if (a === 'load') bar.querySelector('input').click();
    };
    bar.querySelector('input').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { this.importBuild(JSON.parse(await f.text())); this.cap.textContent = 'Build loaded.'; } catch (err) { this.cap.textContent = 'Could not load build: ' + err.message; } };
    this.grid.appendChild(bar);
  }
  dispose() { cancelAnimationFrame(this.raf); this._clearHolder(); this.r.dispose(); this.el.remove(); }
}
