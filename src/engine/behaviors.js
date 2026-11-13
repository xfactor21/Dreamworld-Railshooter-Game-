import * as THREE from 'three';
/**
 * Enemy behaviours are swappable per role. update(engine, enemyGroup, userData, dt, distToPlayer) may return true if the enemy was removed.
 * Register new roles with registerBehavior('ghost', {update(){...}}) and give them an archetype in config.archetypes.ghost.
 */
export const BEHAVIORS = {};
export function registerBehavior(kind, behavior) { return (BEHAVIORS[kind] = behavior); }

export function orbitAnchor(e, en, u) {
  const t = u.anchorPos.clone().add(new THREE.Vector3(Math.cos(u.orbitAngle) * 2.5, Math.sin(u.orbitAngle * 1.5) * 1.8, Math.sin(u.orbitAngle) * 2.5));
  u.body.applyForce(t.sub(en.position).multiplyScalar(18 * u.body.mass));
}
export function fireWhenReady(e, en, u, dt, dist) {
  if (dist >= e.cfg.tuning.engageRange) return;
  u.cooldown -= dt;
  if (u.cooldown <= 0) { u.cooldown = u.cd * e.cfg.tuning.enemyFireScale * (u.isBoss && u.health < u.maxHealth * 0.5 ? 0.75 : 1); e._enemyFire(en); }
}
const standard = { update(e, en, u, dt, dist) { orbitAnchor(e, en, u); fireWhenReady(e, en, u, dt, dist); } };
['shooter', 'sniper', 'tank', 'boss'].forEach((k) => registerBehavior(k, standard));
registerBehavior('diver', {   // kamikaze: creeps in and explodes on contact
  update(e, en, u, dt, dist) {
    if (u.diving || dist < 26) {
      u.diving = true; u.ring.material.color.setHex(0xffffff);
      u.body.applyForce(e._leadPoint(en.position, 10).sub(en.position).normalize().multiplyScalar(16 * u.body.mass));
      if (dist < 2.6) { e._playerHit(u.dmg, 'KAMIKAZE IMPACT!', en.position); e._killEnemy(en, false); return true; }
    } else orbitAnchor(e, en, u);
  },
});
