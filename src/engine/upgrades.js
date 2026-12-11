/**
 * Upgrades change a RESOLVED config (resolveConfig(cfg)) before a run:  const run = applyUpgrades(resolveConfig(world), ['armor','ability-brake'])
 * def: {name, desc, kind, ability?, cart?:[parts], apply?(cfg)}. Register your own with registerUpgrade.
 */
export const UPGRADES = {};
export function registerUpgrade(id, def) { return (UPGRADES[id] = { id, kind: 'stat', ...def }); }
export function applyUpgrades(cfg, ids = []) {
  const c = { ...cfg, abilities: [...(cfg.abilities || [])], cartParts: [...(cfg.cartParts || [])] };
  for (const id of ids) {
    const u = UPGRADES[id]; if (!u) continue;
    if (u.ability && !c.abilities.includes(u.ability)) c.abilities.push(u.ability);
    (u.cart || []).forEach((p) => { if (!c.cartParts.includes(p)) c.cartParts.push(p); });
    if (u.apply) u.apply(c);
  }
  return c;
}
const rules = (c, o) => { c.rules = { ...c.rules, ...o }; };
const weapon = (c, o) => { c.weapon = { ...c.weapon, ...o }; };
// cart parts that unlock abilities
registerUpgrade('ability-brake', { name: 'Brake Lever', desc: 'Unlocks BRAKE: slow the ride for a few seconds.', kind: 'ability', ability: 'brake', cart: ['brake'] });
registerUpgrade('ability-shield', { name: 'Mirror Shield', desc: 'Unlocks SHIELD: absorb the next hit.', kind: 'ability', ability: 'shield', cart: ['shield'] });
// BUILD 0.12 — Exhaust Boost (Chris, Dec 7): catalog #7, 90 Chaos Coins,
// Stage 2. Unlocks BOOST: a sudden burst forward for 4s. The cart part
// 'exhaust' builds the twin exhaust pipes + tips + flames (cart.js).
// There is NO 'ability-lantern' — the lantern was scrapped Dec 6 and
// removed entirely in 0.12 (the neon IS the lantern).
registerUpgrade('ability-exhaust', { name: 'Exhaust Boost', desc: 'Unlocks BOOST: sudden burst forward for 4s.', kind: 'ability', ability: 'exhaust', cart: ['exhaust'] });
registerUpgrade('ability-overdrive', { name: 'Overdrive Coil', desc: 'Unlocks OVERDRIVE: faster, harder shots.', kind: 'ability', ability: 'overdrive', cart: ['engine'] });
// stat upgrades
registerUpgrade('armor', { name: 'Plated Frame', desc: '+25 max health.', cart: ['frame'], apply: (c) => rules(c, { playerHealth: c.rules.playerHealth + 25 }) });
registerUpgrade('capacitor', { name: 'Fast Capacitor', desc: 'EMP recharges 60% faster.', apply: (c) => rules(c, { empRegen: c.rules.empRegen * 1.6 }) });
registerUpgrade('repair', { name: 'Self-Repair', desc: 'Slowly regain health while riding.', apply: (c) => rules(c, { regen: Math.max(c.rules.regen, 0.6) }) });
// weapon upgrades
registerUpgrade('weapon-twin', { name: 'Twin Barrels', desc: 'Fire two shots at once.', kind: 'weapon', apply: (c) => { if (c.weapon.shots.length < 2) weapon(c, { shots: [-0.05, 0.05] }); } });
registerUpgrade('weapon-hardened', { name: 'Hardened Shots', desc: '+1 damage.', kind: 'weapon', apply: (c) => weapon(c, { dmg: c.weapon.dmg + 1 }) });
registerUpgrade('weapon-splash', { name: 'Burst Rounds', desc: 'Shots explode on impact.', kind: 'weapon', apply: (c) => weapon(c, { splash: Math.max(c.weapon.splash, 6) }) });
registerUpgrade('weapon-pierce', { name: 'Piercing Rounds', desc: 'Shots pass through one extra enemy.', kind: 'weapon', apply: (c) => weapon(c, { pierce: Math.max(c.weapon.pierce, 1) }) });
registerUpgrade('weapon-homing', { name: 'Seeker Rounds', desc: 'Shots curve toward enemies.', kind: 'weapon', apply: (c) => weapon(c, { homing: Math.max(c.weapon.homing, 2.5) }) });
// base cart (always present once built)
registerUpgrade('cart-base', { name: 'Rail Cart', desc: 'A cart that can ride the rail.', kind: 'cart', cart: ['frame', 'wheels'] });
// BUILD 0.06 — story Neon Underglow: lit in the Neon Void when Night 2's
// hub cart is fitted. Main-progression reward, NOT the dev-mode Nightmare
// Town part (that one stays separate, in the CART WORKS builder). apply()
// sets a flag on the resolved config; cart.js / engine.js read it. It is a
// registered upgrade so it rides into Mirror runs like the others
// (toggleable), and so the garage panel can name it.
// BUILD 0.12 — the Neon Underglow is a CATALOG purchase (100 Chaos Coins,
// Stage 1), bought in the garage — it is no longer a free story reward
// (the quest2 grant was removed). Buying it sets underglowOwned; it does
// NOT switch it on — the player toggles it on/off (default OFF on
// purchase) via the NEON chip in the HUD or the garage toggle. While on:
// top speed +8% and see/shoot range +15u on the rail.
registerUpgrade('neon-underglow', { name: 'Neon Underglow', desc: 'Neon lights under the cart. Toggle on/off — top speed +8%, see further in the dark while on.', kind: 'cart', apply: (c) => { c.underglowOwned = true; } });

// Signs: each day Chris notices a sign (rule of three, and X's) and Ego gets stronger; finding all 3 X-signs in a night's quest gives a bonus.
for (let i = 1; i <= 4; i++) {
  registerUpgrade(`sign-${i}`, { name: `Sign ${i}`, desc: 'Ego feels it. +10 max health, slightly faster EMP.', kind: 'sign', apply: (c) => rules(c, { playerHealth: c.rules.playerHealth + 10, empRegen: c.rules.empRegen * 1.1 }) });
  registerUpgrade(`sign-bonus-${i}`, { name: 'The Third X', desc: 'All three signs found. +15 max health.', kind: 'sign', apply: (c) => rules(c, { playerHealth: c.rules.playerHealth + 15 }) });
}
