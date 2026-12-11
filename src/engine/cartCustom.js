// Dreamworld cart customization — BUILD 0.05.
//
// The 7 Nightmare Town parts (found in Nightmare Town, through the pink
// door in the Dream Central tavern) wired into the Dream Central cart
// builder (CART WORKS). This module is the builder's catalog: what each
// part is, which slot it fills, what it does, and which story stage
// unlocks it. It carries NO hiding-spot locations — the builder UI must
// never name where a part hides; unfound parts show as locked.
//
// State lives under the sandbox dev key ('dreamworld-sandbox-dev-v1', see
// sandbox.js): `parts` = found in the sandbox, `equipped` = fitted in the
// builder (a subset of found). The main save ('dreamworld-save-v1') is
// NEVER touched by any of this.
//
// Stage gating (builder's pick — each part bolts onto the story part it
// needs, so a Night 1 cart can never equip a Stage 4 part):
//   Stage 1 (Assembled: frame/wheels) — Racing Tires + Chrome Rims
//     bolt onto the wheels; Neon Underglow onto the Stage 1 neon piping.
//     (There is NO Headlight Orb and NO lantern — the lantern was scrapped
//     Dec 6 and removed entirely in 0.12; the neon IS the lantern.)
//   Stage 2 (Brakes) — Spoiler Wing: the handling tier, unlocked once the
//     cart has brakes (control at speed).
//   Stage 3 (Mirror Shield) — Shield Booster bolts onto the shield rings.
//   Stage 4 (Overdrive: engine) — Turbo Engine + Exhaust Tips bolt onto
//     the engine and its exhausts.
//
// Rail effects use the BUILD 0.04 sandbox tuning numbers, mapped onto the
// rail where the sandbox physics does not exist:
//   Turbo +30% top speed, Underglow +8%, Spoiler +5% -> baseRailSpeed x
//     (1.30 x 1.08 x 1.05 = 1.4742 full kit).
//   Exhaust Tips +21% launch -> the rail speed ramp (speedCur) reaches
//     cruise 21% quicker (locomotion rampRate 3 -> 3.63).
//   Racing Tires steer x1.08 + Chrome Rims steer x1.05 -> the cart banks
//     harder and faster into rail turns (bank rate 4 -> 4.54, bank max
//     0.35 -> 0.40). Spoiler bump x0.4 has no rail equivalent (no bumps
//     on the rail) — sandbox only.
//   Shield Booster: absorbs 2 hits (2 charges) — the BUILD 0.04 pick.
//
// NO AI anywhere. No network, no models, no keys.

export const STAGE_NAMES = [
  'The Workshop Build', // 0 — Prologue
  'Assembled',          // 1 — Night 1: frame + wheels
  'Brakes',             // 2 — Night 2: + brake
  'Mirror Shield',      // 3 — Night 3: + shield
  'Overdrive',          // 4 — Night 4: + engine
];

/** The 7 customizable parts. No locations — never show where one hides.
 * (Was 8 — the Headlight Orb is GONE with the lantern, removed in 0.12.) */
export const CUSTOM_PARTS = [
  { id: 'turbo', name: 'Turbo Engine', slot: 'Engine', minStage: 4,
    effect: 'Top speed +30% on the rail. Bigger pink core + turbo housing, flame puffs on hard acceleration.' },
  { id: 'underglow', name: 'Neon Underglow', slot: 'Glow', minStage: 1,
    effect: 'Top speed +8%. A bigger, brighter pink glow pool under the cart that pulses with speed.' },
  { id: 'tires', name: 'Racing Tires', slot: 'Tires', minStage: 1,
    effect: 'Sharper steering, tighter drift. Smoother tread, lower profile, pink sidewall pinstripe.' },
  { id: 'spoiler', name: 'Spoiler Wing', slot: 'Aero', minStage: 2,
    effect: 'Top speed +5% on the rail, steadier at speed. Wide low wing with a pink trailing edge.' },
  { id: 'rims', name: 'Chrome Rims', slot: 'Wheels', minStage: 1,
    effect: 'Sharper steering still. Polished chrome hubs + spokes; the pink rim rings stay pink.' },
  { id: 'exhaust', name: 'Exhaust Tips', slot: 'Exhaust', minStage: 4,
    effect: 'Faster launch — the cart reaches cruise speed 21% quicker. Flared hot-pink tips, flame puffs.' },
  { id: 'shield', name: 'Shield Booster', slot: 'Shield', minStage: 3,
    effect: 'Shield absorbs 2 hits instead of 1. Third outer ring, brighter X.' },
];

/** Story stage (0–4) from the story cart parts array. */
export function cartStage(cartParts = []) {
  const has = (p) => cartParts.includes(p);
  if (has('engine')) return 4;
  if (has('shield')) return 3;
  if (has('brake')) return 2;
  if (has('frame') || has('wheels')) return 1;
  return 0;
}

/** Equipped parts that are legal at the cart's current stage. The stored
 * dev-key list can go stale (e.g. a Stage 4 part equipped, then a new game
 * starts at Stage 1) — every read point filters through here so a part
 * above the stage can never ride, even if it is still stored. */
export function equippedForStage(equipped = [], cartParts = []) {
  const stage = cartStage(cartParts);
  const ok = new Set(CUSTOM_PARTS.filter((p) => p.minStage <= stage).map((p) => p.id));
  return equipped.filter((id) => ok.has(id));
}

/** Rail top-speed multiplier from the equipped parts (full kit 1.4742).
 * BUILD 0.06 — the catalog Neon Underglow (bought with Chaos Coins, see
 * cartCustom.js / upgrades.js) grants the same +8% as the dev-mode part,
 * but the two NEVER stack: the x1.08 applies once whether the glow comes
 * from the catalog purchase (owned AND switched on), the equipped sandbox
 * part, or both. */
export function railSpeedMult(equipped = [], underglowOn = false) {
  let m = 1;
  if (equipped.includes('turbo')) m *= 1.30;
  if (equipped.includes('underglow') || underglowOn) m *= 1.08;
  if (equipped.includes('spoiler')) m *= 1.05;
  return m;
}

/** Rail speed-ramp rate: Exhaust Tips reach cruise 21% quicker. */
export function railRampRate(equipped = []) {
  return equipped.includes('exhaust') ? 3 * 1.21 : 3;
}

/** Rail banking from the handling parts (tires x1.08, rims x1.05). */
export function railBank(equipped = []) {
  let m = 1;
  if (equipped.includes('tires')) m *= 1.08;
  if (equipped.includes('rims')) m *= 1.05;
  return { rate: 4 * m, max: 0.35 * m };
}

/** SHIELD ability charges on the rail (Shield Booster: 1 -> 2). */
export function railShieldCharges(equipped = []) {
  return equipped.includes('shield') ? 2 : 1;
}
