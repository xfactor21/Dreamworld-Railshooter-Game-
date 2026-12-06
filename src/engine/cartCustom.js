// Dreamworld cart customization — BUILD 0.05.
//
// The 8 Nightmare Town parts (found in the dev-mode sandbox) wired into the
// Dream Central cart builder (CART WORKS). This module is the builder's
// catalog: what each part is, which slot it fills, what it does, and which
// story stage unlocks it. It carries NO hiding-spot locations — the builder
// UI must never name where a part hides; unfound parts show as locked.
//
// State lives under the sandbox dev key ('dreamworld-sandbox-dev-v1', see
// sandbox.js): `parts` = found in the sandbox, `equipped` = fitted in the
// builder (a subset of found). The main save ('dreamworld-save-v1') is
// NEVER touched by any of this.
//
// Stage gating (builder's pick — each part bolts onto the story part it
// needs, so a Night 1 cart can never equip a Stage 4 part):
//   Stage 1 (Assembled: frame/wheels/lantern) — Racing Tires + Chrome Rims
//     bolt onto the wheels; Headlight Orb onto the lantern; Neon Underglow
//     onto the Stage 1 neon piping.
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
//   Headlight Orb lantern 6->14, range 12->22m is the cart's own lantern
//     light (cart.js, already gated on sandboxParts); on the rail it also
//     makes the LANTERN ability burn longer (6s -> 10s) and brighter.
//   Shield Booster: absorbs 2 hits (2 charges) — the BUILD 0.04 pick.
//
// NO AI anywhere. No network, no models, no keys.

export const STAGE_NAMES = [
  'The Workshop Build', // 0 — Prologue
  'Assembled',          // 1 — Night 1: frame + wheels + lantern
  'Brakes',             // 2 — Night 2: + brake
  'Mirror Shield',      // 3 — Night 3: + shield
  'Overdrive',          // 4 — Night 4: + engine
];

/** The 8 customizable parts. No locations — never show where one hides. */
export const CUSTOM_PARTS = [
  { id: 'turbo', name: 'Turbo Engine', slot: 'Engine', minStage: 4,
    effect: 'Top speed +30% on the rail. Bigger pink core + turbo housing, flame puffs on hard acceleration.' },
  { id: 'underglow', name: 'Neon Underglow', slot: 'Glow', minStage: 1,
    effect: 'Top speed +8%. A bigger, brighter pink glow pool under the cart that pulses with speed.' },
  { id: 'tires', name: 'Racing Tires', slot: 'Tires', minStage: 1,
    effect: 'Sharper steering, tighter drift. Smoother tread, lower profile, pink sidewall pinstripe.' },
  { id: 'spoiler', name: 'Spoiler Wing', slot: 'Aero', minStage: 2,
    effect: 'Top speed +5% on the rail, steadier at speed. Wide low wing with a pink trailing edge.' },
  { id: 'headlight', name: 'Headlight Orb', slot: 'Light', minStage: 1,
    effect: 'Lantern burns longer (10s instead of 6s) and brighter. Twin-orb lantern + visible pink beam.' },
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
  if (has('lantern') || has('frame') || has('wheels')) return 1;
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
 * BUILD 0.06 — the story Neon Underglow (lit in the Neon Void, Night 2)
 * grants the same +8% as the dev-mode part, but the two NEVER stack: the
 * x1.08 applies once whether the glow comes from the story reward, the
 * equipped sandbox part, or both. */
export function railSpeedMult(equipped = [], storyUnderglow = false) {
  let m = 1;
  if (equipped.includes('turbo')) m *= 1.30;
  if (equipped.includes('underglow') || storyUnderglow) m *= 1.08;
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

/** LANTERN ability duration on the rail (Headlight Orb: 6s -> 10s). */
export function railLanternDurationMs(equipped = []) {
  return equipped.includes('headlight') ? 10000 : 6000;
}

/** SHIELD ability charges on the rail (Shield Booster: 1 -> 2). */
export function railShieldCharges(equipped = []) {
  return equipped.includes('shield') ? 2 : 1;
}
