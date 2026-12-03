const pick = (a, last) => { if (!Array.isArray(a)) return a; if (a.length === 1) return a[0]; let v; do { v = a[Math.floor(Math.random() * a.length)]; } while (v === last); return v; };   // random, never the same twice in a row

/**
 * Story / commentary plugin. Data-driven: pass a script, it listens to engine events and speaks lines.
 *   script = { speakers:{id:{name,color}}, minGap:5, lines:[ { id, when:{type,...}, speaker, text|[variants], hold, priority, once, repeat, cooldown, queue, fx:[...], beats:[{speaker,text,hold,fx}] } ] }
 * when.type: start | progress{at} | kill{count|every|name|kind|boss} | damage{below?} | health{below} | wake{name|kind|boss} | bossPhase | bossDead | combo{at} | lull{seconds} | levelComplete | gameOver
 * fx (cutscene cues): {focus:'boss'|'nearest'|[x,y,z], seconds} {timeScale:0.4, seconds} {shake:0.6} {flash:true}
 * Output: engine.on('dialogue', line) and callbacks.onDialogue(line)  where line = {id,speaker,name,color,text,hold}
 */
export class Narrator {
  constructor(script = {}) {
    this.script = script; this.lines = (script.lines || []).map((l, i) => ({ id: l.id || 'line' + i, ...l }));
    this.fired = new Set(); this.lastAt = new Map(); this.queue = []; this.timers = []; this.offs = [];
    this.current = null; this.lastEnd = 0; this.minGap = script.minGap ?? 5; this.kills = 0; this.lastKill = 0; this.lastProgress = 0; this.lastText = new Map(); this.cycles = new Map();
  }
  install(e) {
    this.e = e; const on = (ev, fn) => this.offs.push(e.on(ev, fn));
    on('state', (s) => { const sinceKill = (performance.now() - this.lastKill) / 1000; this._trigger('progress', { p: s.progressPct / 100 }); this._trigger('health', { health: s.health }); this._trigger('combo', { combo: s.combo }); if (s.progressPct > 4) this._trigger('lull', { sinceKill }); const act = (s.objectives || []).find((o) => !o.done && !o.locked); this._trigger('idle', { sinceProgress: (performance.now() - this.lastProgress) / 1000, active: act && act.id }); });
    on('pickup', (d) => { this.lastProgress = performance.now(); this._trigger('pickup', d); });
    on('objective', (d) => { this.lastProgress = performance.now(); this._trigger('objective', d); });
    on('talk', (d) => { this.lastProgress = performance.now(); this._trigger('talk', d); });
    on('questComplete', () => this._trigger('questComplete', {}));
    on('locked', (d) => this._trigger('locked', d));
    on('kill', (k) => { this.kills++; this.lastKill = performance.now(); this.lastProgress = this.lastKill; this._trigger('kill', { ...k, count: this.kills }); if (k.boss) this._trigger('bossDead', k); });
    on('damage', (d) => this._trigger('damage', d)); on('enemyWake', (w) => this._trigger('wake', w)); on('bossPhase', (p) => this._trigger('bossPhase', p));
    on('levelComplete', () => this._trigger('levelComplete', {})); on('gameOver', () => this._trigger('gameOver', {}));
    on('bossOutro', () => this._trigger('bossOutro', {}));
    this.lastKill = this.lastProgress = performance.now(); this._trigger('start', {});
  }
  dispose() { this.offs.forEach((f) => f()); this.timers.forEach(clearTimeout); this.timers = []; this.queue = []; }
  _match(w, type, d) {
    switch (type) {
      case 'progress': return d.p >= w.at;
      case 'kill': return w.count != null ? d.count === w.count : w.every ? d.count % w.every === 0 : w.name ? d.name === w.name : w.kind ? d.kind === w.kind : w.boss ? !!d.boss : true;
      case 'damage': return w.below != null ? d.health <= w.below : true;
      case 'health': return d.health <= w.below;
      case 'wake': return w.boss ? !!d.boss : w.name ? d.name === w.name : w.kind ? d.kind === w.kind : true;
      case 'combo': return d.combo >= w.at;
      case 'lull': return d.sinceKill >= w.seconds;
      case 'idle': return d.sinceProgress >= w.seconds && (!w.active || d.active === w.active);
      case 'locked': return w.id ? d.id === w.id : true;
      case 'pickup': return (w.item ? d.item === w.item : true) && (w.count ? d.count === w.count : true);
      case 'objective': return w.id ? d.id === w.id : true;
      case 'talk': return w.npc ? d.npc === w.npc : true;
      default: return true;
    }
  }
  _trigger(type, data) {
    const now = performance.now();
    for (const line of this.lines) {
      if (!line.when || line.when.type !== type) continue;
      if (line.repeat) { if (now - (this.lastAt.get(line.id) || -1e9) < (line.cooldown ?? 30) * 1000) continue; }
      else if (line.once !== false && this.fired.has(line.id)) continue;
      if (!this._match(line.when, type, data)) continue;
      this._say(line);
    }
  }
  _say(line) {
    const now = performance.now(), p = line.priority ?? 1;
    if (this.current) {
      if (p > this.current.priority) this._stop();
      else { if (line.queue && this.queue.length < 3 && !this.queue.includes(line)) { this.queue.push(line); this.fired.add(line.id); } return; }
    } else if (p < 2 && now - this.lastEnd < this.minGap * 1000) return;
    this.fired.add(line.id); this.lastAt.set(line.id, now); this._play(line);
  }
  _play(line) {
    const beats = line.beats || [{ speaker: line.speaker, text: line.text, hold: line.hold }];
    this.current = { id: line.id, priority: line.priority ?? 1 }; let t = 0;
    beats.forEach((b, i) => {
      const key = line.id + ':' + i; let text; if (line.cycle && Array.isArray(b.text)) { const n = (this.cycles.get(key) || 0) % b.text.length; this.cycles.set(key, n + 1); text = b.text[n]; } else text = pick(b.text, this.lastText.get(key)); this.lastText.set(key, text); const vi = Array.isArray(b.text) ? b.text.indexOf(text) : -1; const hold = b.hold ?? Math.max(2.2, text.length * 0.055), run = () => this._emit(b, text, line, i === 0 ? line.fx : null, i, beats.length, vi);
      if (i === 0) run(); else this.timers.push(setTimeout(run, t));
      t += hold * 1000 + 250;
    });
    this.timers.push(setTimeout(() => { this.current = null; this.lastEnd = performance.now(); this.e._emit('dialogueEnd', { id: line.id }); if (this.e.cb.onDialogue) this.e.cb.onDialogue(null); this._drain(); }, t));
  }
  _drain() { const l = this.queue.shift(); if (l) this._play(l); }
  _stop() { this.timers.forEach(clearTimeout); this.timers = []; this.current = null; }
  _emit(beat, text, line, lineFx, idx = 0, total = 1, vi = -1) {
    const sp = (this.script.speakers || {})[beat.speaker] || { name: beat.speaker || '' };
    const out = { id: line.id, speaker: beat.speaker, name: sp.name, color: sp.color, text, hold: beat.hold, clip: (total > 1 ? `${line.id}-${idx + 1}` : line.id) + (vi >= 0 ? `--v${vi + 1}` : ''), audio: beat.audio || line.audio };
    [...(lineFx || []), ...(beat.fx || [])].forEach((f) => this._fx(f));
    if (this.e.cb.onDialogue) this.e.cb.onDialogue(out); this.e._emit('dialogue', out);
  }
  _fx(f) {
    const e = this.e;
    if (f.focus != null) e.focus(f.focus, f.seconds ?? 3, { fast: false });
    if (f.timeScale != null) { e.setTimeScale(f.timeScale); this.timers.push(setTimeout(() => e.setTimeScale(1), (f.seconds ?? 2) * 1000)); }
    if (f.shake) e.shake(f.shake);
    if (f.flash) e._emitHud('', true);
  }
}
