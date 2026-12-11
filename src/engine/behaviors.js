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
['shooter', 'sniper', 'tank'].forEach((k) => registerBehavior(k, standard));
// Boss: fast, erratic, and NEVER crowding the cart. It sweeps a wide orbit
// around its standoff anchor (radius breathing 6..12, angular speed varying),
// darts to a new random point every couple of seconds, and is shoved back
// out if it ever gets within 16u of the player. It fires fan volleys and,
// every 3rd volley, a full ring burst — and below half HP it fires ~30% faster.
registerBehavior('boss', {
  update(e, en, u, dt, dist) {
    const t = e.clock.elapsedTime, anchor = u.anchorPos;
    u.bossPhase = (u.bossPhase || 0) + dt * (2.2 + Math.sin(t * 0.9) * 1.0);
    const r = 9 + Math.sin(t * 0.7) * 3;
    const target = anchor.clone().add(new THREE.Vector3(Math.cos(u.bossPhase) * r, Math.sin(t * 1.1) * 3.5, Math.sin(u.bossPhase) * r));
    u.dartT = (u.dartT || 0) - dt;
    if (u.dartT <= 0) {
      u.dartT = 1.6 + Math.random() * 1.8;
      u.dartTarget = anchor.clone().add(new THREE.Vector3((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 22));
    }
    if (u.dartTarget) target.lerp(u.dartTarget, 0.35);
    const toPlayer = en.position.clone().sub(e.camera.position), dPlayer = toPlayer.length();
    if (dPlayer < 16) target.addScaledVector(toPlayer.normalize(), (16 - dPlayer) * 1.5);
    u.body.applyForce(target.sub(en.position).multiplyScalar(40 * u.body.mass));
    u.core.lookAt(e.camera.position);
    if (dist < e.cfg.tuning.engageRange) {
      u.cooldown -= dt;
      if (u.cooldown <= 0) {
        u.cooldown = u.cd * e.cfg.tuning.enemyFireScale * (u.isBoss && u.health < u.maxHealth * 0.5 ? 0.7 : 1);
        u.shotCount = (u.shotCount || 0) + 1;
        u.shot = (u.shotCount % 3 === 0) ? 'ring' : 'fan5';
        e._enemyFire(en);
      }
    }
  }
});
registerBehavior('diver', {   // kamikaze: creeps in and explodes on contact
  update(e, en, u, dt, dist) {
    if (e.dev && e.dev.noAttack) { orbitAnchor(e, en, u); return; }
    // BUILD 0.12 (playtest §1.3): telegraph the dive — under 32u the role
    // ring flashes white/orange so the player sees it coming; the dive
    // itself starts under 22u (was 26, with no warning at all).
    if (u.diving || dist < 22) {
      u.diving = true; u.ring.material.color.setHex(0xffffff);
      u.body.applyForce(e._leadPoint(en.position, 10).sub(en.position).normalize().multiplyScalar(16 * u.body.mass));
      if (dist < 2.6) { e._playerHit(u.dmg, 'KAMIKAZE IMPACT!', en.position); e._killEnemy(en, false); return true; }
    } else if (dist < 32) {
      u.ring.material.color.setHex(Math.sin(e.clock.elapsedTime * 10) > 0 ? 0xffffff : 0xff8800);
      orbitAnchor(e, en, u);
    } else {
      u.ring.material.color.setHex(0xff8800);
      orbitAnchor(e, en, u);
    }
  },
});
