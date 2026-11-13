import * as THREE from 'three';
import { WEAPONS } from './engine.js';
import { GENERIC_ENEMIES } from './presets/generic.js';
import { DREAMWORLD } from './presets/dreamworld.js';

/**
 * Registry of reusable pieces: enemy / boss / world / weapon / palette.
 * Every asset has {id, name}. Enemies & bosses have build(primaryColor, secondaryColor) -> Object3D.
 * buildWorld(selection) turns a selection of asset ids into a WorldConfig for Omni3DEngine.
 */
export class AssetLibrary {
  constructor() { this.items = { enemy: [], boss: [], world: [], weapon: [], palette: [], story: [], avatar: [] }; }
  add(type, asset) {
    const list = this.items[type]; if (!list) throw new Error('Omni3D AssetLibrary: unknown type ' + type);
    const i = list.findIndex((a) => a.id === asset.id); if (i >= 0) list[i] = asset; else list.push(asset);
    return asset;
  }
  list(type) { return (this.items[type] || []).slice(); }
  get(type, id) { return (this.items[type] || []).find((a) => a.id === id) || null; }

  /** Built-ins: the 4 Dreamworld worlds with their enemies/bosses/palettes, a generic pack, and the 4 weapon tiers. */
  static withDefaults() {
    const lib = new AssetLibrary();
    for (const w of Object.values(DREAMWORLD.worlds)) {
      const n = w.id, enemyIds = w.enemies.grunts.map((_, i) => `dw${n}-${i}`);
      w.enemies.grunts.forEach((g, i) => lib.add('enemy', { id: enemyIds[i], name: g.name, kind: g.kind, face: g.face, build: g.build, pack: w.name }));
      lib.add('boss', { id: `dw${n}-boss`, name: w.enemies.boss.name, face: w.enemies.boss.face, build: w.enemies.boss.build, pack: w.name });
      lib.add('palette', { id: `pal-dw${n}`, name: w.name, primaryHex: w.primaryHex, secondaryHex: w.secondaryHex, fogColor: w.fogColor });
      if (w.story) lib.add('story', { id: `story-dw${n}`, name: `${w.name}: draft story`, story: w.story });
      lib.add('world', { id: `dw${n}`, name: w.name, world: w, enemyIds, bossId: `dw${n}-boss`, weaponId: `tier${Math.min(4, n)}`, storyId: w.story ? `story-dw${n}` : null });
    }
    GENERIC_ENEMIES.grunts.forEach((g, i) => lib.add('enemy', { id: `generic-${i}`, name: g.name, kind: g.kind, face: g.face, build: g.build, pack: 'Generic' }));
    lib.add('boss', { id: 'generic-boss', name: GENERIC_ENEMIES.boss.name, build: GENERIC_ENEMIES.boss.build, pack: 'Generic' });
    const wn = ['Single X-Shuriken', 'Twin Spread', 'Triple + Splash', 'Piercing + Homing'];
    for (let t = 1; t <= 4; t++) lib.add('weapon', { id: `tier${t}`, name: `Tier ${t}: ${wn[t - 1]}`, weapon: WEAPONS[t] });
    return lib;
  }

  /** Load an animated .glb (File, Blob or URL) as the player avatar. Clips named like idle/walk/run are used automatically. Returns {id,name,build,clips}. */
  async importAvatar(source, { name, height = 2.3, id } = {}) {
    const [{ GLTFLoader }, { clone }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/utils/SkeletonUtils.js')]);
    const url = typeof source === 'string' ? source : URL.createObjectURL(source), gltf = await new GLTFLoader().loadAsync(url), root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), k = height / Math.max(size.y, 1e-6), minY = box.min.y;
    const asset = { id: id || `avatar-${Date.now()}`, name: name || (source.name || 'Avatar').replace(/\.[^.]+$/, ''), clips: gltf.animations || [],
      build: () => { const g = new THREE.Group(), c = clone(root); c.position.y = -minY; const w = new THREE.Group(); w.add(c); w.scale.setScalar(k); g.add(w); return g; } };
    return this.add('avatar', asset);
  }

  /** Load a .glb/.gltf (File, Blob or URL) as an enemy (or boss with {as:'boss'}). Auto-scaled to ~3 units and centered. */
  async importModel(source, { name, kind = 'shooter', scale = 1, face = false, id, as = 'enemy' } = {}) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    const gltf = await new GLTFLoader().loadAsync(url);
    const root = gltf.scene, box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const k = (3 / Math.max(size.x, size.y, size.z, 1e-6)) * scale;
    const asset = {
      id: id || `model-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, name: name || (source.name || 'Model').replace(/\.[^.]+$/, ''),
      kind, face, pack: 'Imported', imported: true,
      build: () => { const g = new THREE.Group(), c = root.clone(true); c.position.sub(center); const w = new THREE.Group(); w.add(c); w.scale.setScalar(k); g.add(w); return g; },
    };
    return this.add(as === 'boss' ? 'boss' : 'enemy', asset);
  }

  /**
   * selection: {world, grunts:[enemyIds in unlock order], boss, weapon, palette, story, baseSpeed, tuning, landmarkStyle, name}
   * Anything omitted falls back to the chosen world (then to engine defaults).
   */
  buildWorld(sel = {}) {
    const w = sel.world ? this.get('world', sel.world) : null, cfg = { ...(w ? w.world : {}) };
    cfg.name = sel.name || cfg.name || 'Custom World';
    const grunts = (sel.grunts || []).map((id) => this.get('enemy', id)).filter(Boolean);
    const boss = sel.boss ? this.get('boss', sel.boss) : null;
    const strip = ({ name, kind, face, build }) => ({ name, kind, face, build });
    const base = cfg.enemies || { grunts: [], boss: GENERIC_ENEMIES.boss };
    if (grunts.length || boss) cfg.enemies = { grunts: grunts.length ? grunts.map(strip) : base.grunts, boss: boss ? { name: boss.name, face: boss.face, build: boss.build } : base.boss };
    const weapon = sel.weapon ? this.get('weapon', sel.weapon) : null; if (weapon) cfg.weapon = { ...weapon.weapon };
    const pal = sel.palette ? this.get('palette', sel.palette) : null;
    if (pal) { cfg.primaryHex = pal.primaryHex; cfg.secondaryHex = pal.secondaryHex; if (pal.fogColor != null) cfg.fogColor = pal.fogColor; delete cfg.primaryColor; delete cfg.secondaryColor; }
    if (sel.story !== undefined) { const st = sel.story ? this.get('story', sel.story) : null; cfg.story = st ? st.story : undefined; }
    if (sel.baseSpeed) cfg.baseSpeed = sel.baseSpeed;
    if (sel.landmarkStyle) cfg.landmarkStyle = sel.landmarkStyle;
    if (sel.tuning) cfg.tuning = { ...(cfg.tuning || {}), ...sel.tuning };
    return cfg;
  }
}
