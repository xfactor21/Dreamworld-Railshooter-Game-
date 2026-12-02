import * as THREE from 'three';
/** Enemy shot patterns: fn(engine, enemy, data, ctx). ctx = {base: aimed direction, up, spd, col, dmg, size}. Select per role with archetypes.<kind>.shot or bossRules.shot. */
export const SHOTS = {};
export function registerShot(id, fn) { return (SHOTS[id] = fn); }
const fan = (n, spread) => (e, en, u, c) => { for (let k = 0; k < n; k++) e._spawnOrb(en, c.base.clone().applyAxisAngle(c.up, (k - (n - 1) / 2) * spread), c); };
registerShot('single', fan(1, 0)); registerShot('spread3', fan(3, 0.2)); registerShot('fan5', fan(5, 0.17));
registerShot('ring', (e, en, u, c) => { for (let k = 0; k < 8; k++) e._spawnOrb(en, c.base.clone().applyAxisAngle(c.up, (k * Math.PI) / 4), { ...c, spd: c.spd * 0.7 }); });
registerShot('boss', (e, en, u, c) => (u.health < u.maxHealth * 0.5 ? SHOTS.spread3 : SHOTS.single)(e, en, u, c));

/** Player projectile visuals: builder(config, tier) -> Object3D. Select with weapon.projectile. */
export const PROJECTILES = {};
export function registerProjectile(id, build) { return (PROJECTILES[id] = build); }
registerProjectile('star', (cfg, tier) => {
  // X-shuriken: BOTH bars pink neon (fixed xFactor pink, not the world's
  // primary/secondary — the weapon reads pink on every night).
  const NEON = 0xff007f;
  const g = new THREE.Group(), sc = 0.78 + tier * 0.15, geo = new THREE.BoxGeometry(sc * 1.7, 0.14, 0.3);
  const a = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: NEON })); a.rotation.y = Math.PI / 4;
  const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: NEON })); b.rotation.y = -Math.PI / 4;
  g.add(a, b); return g;
});
registerProjectile('bolt', (cfg) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.6), new THREE.MeshBasicMaterial({ color: cfg.secondaryColor })), new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.5), new THREE.MeshBasicMaterial({ color: cfg.primaryColor }))); return g; });
registerProjectile('orb', (cfg) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshBasicMaterial({ color: cfg.primaryColor })), new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), new THREE.MeshBasicMaterial({ color: cfg.secondaryColor, transparent: true, opacity: 0.35 }))); return g; });
