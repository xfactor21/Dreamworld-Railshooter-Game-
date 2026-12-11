/** Abilities the player can unlock and trigger mid-ride. def: {label, desc, cooldown(s), duration(s), start(engine), end(engine)}. Add your own with registerAbility. Enable per run via config.abilities = ['brake', ...]. */
import { railShieldCharges } from './cartCustom.js';
export const ABILITIES = {};
export function registerAbility(id, def) { return (ABILITIES[id] = { id, cooldown: 12, duration: 0, ...def }); }
registerAbility('brake', { label: 'BRAKE', desc: 'Slow the ride so you can think.', cooldown: 14, duration: 4, start: (e) => { e.speedScale = 0.4; }, end: (e) => { e.speedScale = 1; } });
registerAbility('shield', { label: 'SHIELD', desc: 'Absorb the next hit.', cooldown: 16, duration: 6, start: (e) => { e.shieldUntil = performance.now() + 6000; e.shieldCharges = railShieldCharges(e.cfg.sandboxParts || []); }, end: (e) => { e.shieldUntil = 0; e.shieldCharges = 0; } });
// BUILD 0.12 — Exhaust Boost (Chris, Dec 7): a sudden burst forward for
// 4 seconds (design said 5s; Chris corrected to 4s). The boost sets
// boostUntil; the main loop multiplies the rail speed while it runs.
// There is NO lantern ability — the lantern was scrapped Dec 6 (the neon
// IS the lantern) and removed entirely in 0.12.
registerAbility('exhaust', { label: 'BOOST', desc: 'Sudden burst forward for 4s.', cooldown: 20, duration: 4, start: (e) => { e.boostUntil = performance.now() + 4000; }, end: (e) => { e.boostUntil = 0; } });
registerAbility('overdrive', { label: 'OVERDRIVE', desc: 'Faster, harder shots.', cooldown: 16, duration: 6, start: (e) => { e.overdrive = true; }, end: (e) => { e.overdrive = false; } });
