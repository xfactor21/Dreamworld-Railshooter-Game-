/** Abilities the player can unlock and trigger mid-ride. def: {label, desc, cooldown(s), duration(s), start(engine), end(engine)}. Add your own with registerAbility. Enable per run via config.abilities = ['brake', ...]. */
import { railShieldCharges } from './cartCustom.js';
export const ABILITIES = {};
export function registerAbility(id, def) { return (ABILITIES[id] = { id, cooldown: 12, duration: 0, ...def }); }
registerAbility('brake', { label: 'BRAKE', desc: 'Slow the ride so you can think.', cooldown: 14, duration: 4, start: (e) => { e.speedScale = 0.4; }, end: (e) => { e.speedScale = 1; } });
registerAbility('shield', { label: 'SHIELD', desc: 'Absorb the next hit.', cooldown: 16, duration: 6, start: (e) => { e.shieldUntil = performance.now() + 6000; e.shieldCharges = railShieldCharges(e.cfg.sandboxParts || []); }, end: (e) => { e.shieldUntil = 0; e.shieldCharges = 0; } });
registerAbility('lantern', { label: 'LANTERN', desc: 'Burn off the fog and show what is real.', cooldown: 18, duration: 6, start: (e) => { e.lantern = true; e.setLanternFog(true); }, end: (e) => { e.lantern = false; e.setLanternFog(false); } });
registerAbility('overdrive', { label: 'OVERDRIVE', desc: 'Faster, harder shots.', cooldown: 16, duration: 6, start: (e) => { e.overdrive = true; }, end: (e) => { e.overdrive = false; } });
