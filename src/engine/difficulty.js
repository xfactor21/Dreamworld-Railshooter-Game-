// Difficulty modes for Dreamworld (Chris, Dec 5, 2026): Easy / Medium / Hard.
// Picked AFTER the title screen, BEFORE the cutscenes (new game only — a
// Continue resumes on the stored difficulty), and ALWAYS changeable in
// Settings (and the pause menu) — a mid-game change takes effect on the live
// run's fire rate / orb speed / engage range / damage taken, and on enemy
// health + count from the next ride. Stored in localStorage so it survives
// reloads; Medium is the baseline (all multipliers 1.0).
//
// Multipliers (applied in engine.js resolveConfig + setDifficultyMode):
//   count  — enemyCount scale (how many enemies spawn on the track)
//   hp     — grunt archetype HP scale (boss HP via bossRules.hpBase scale)
//   dmg    — grunt archetype damage scale (boss damage via bossArchetype scale)
//   fire   — enemyFireScale multiplier (LOWER = shorter cooldown = faster fire)
//   orb    — orbSpeedScale multiplier (faster orbs = more shots land)
//   engage — engageRange multiplier (how close the cart must be before they fire)
//   player — rules.damageScale multiplier (damage the PLAYER takes per hit)
export const DIFF_KEY = 'dreamworld-difficulty-v1';
export const DIFFICULTIES = {
  easy: {
    id: 'easy', label: 'EASY', tagline: 'Fewer, weaker enemies. Less damage taken.',
    count: 0.7, hp: 0.75, dmg: 0.7, fire: 1.35, orb: 0.9, engage: 0.9, player: 0.7,
  },
  medium: {
    id: 'medium', label: 'MEDIUM', tagline: 'The baseline ride — as the levels were tuned.',
    count: 1, hp: 1, dmg: 1, fire: 1, orb: 1, engage: 1, player: 1,
  },
  hard: {
    id: 'hard', label: 'HARD', tagline: 'More, tougher, faster-firing enemies. More damage taken.',
    count: 1.25, hp: 1.3, dmg: 1.3, fire: 0.75, orb: 1.15, engage: 1.1, player: 1.35,
  },
};
export const DIFFICULTY_IDS = ['easy', 'medium', 'hard'];
export const DEFAULT_DIFFICULTY = 'medium';
export function normalizeDifficulty(v) {
  return DIFFICULTIES[v] ? v : DEFAULT_DIFFICULTY;
}
export function loadDifficulty() {
  try {
    return normalizeDifficulty(localStorage.getItem(DIFF_KEY));
  } catch { return DEFAULT_DIFFICULTY; }
}
export function saveDifficulty(mode) {
  try { localStorage.setItem(DIFF_KEY, normalizeDifficulty(mode)); } catch { /* ignore */ }
}

/** Scale a resolved engine config for a difficulty mode. Mutates + returns
 * the config. The pre-scaling values are snapshotted into
 * cfg.difficultyBase so setDifficultyMode() can re-scale live from the same
 * base instead of compounding multipliers. Enemy HP / count / boss HP only
 * take effect for enemies spawned after the call (i.e. the next ride);
 * fire rate, orb speed, engage range and player damage are read per-shot /
 * per-tick, so they apply to the live run immediately. */
export function applyDifficultyToConfig(cfg, mode) {
  const m = DIFFICULTIES[normalizeDifficulty(mode)] || DIFFICULTIES.medium;
  const b = cfg.difficultyBase || (cfg.difficultyBase = {
    enemyCount: cfg.tuning.enemyCount,
    enemyFireScale: cfg.tuning.enemyFireScale,
    orbSpeedScale: cfg.tuning.orbSpeedScale,
    engageRange: cfg.tuning.engageRange,
    damageScale: cfg.rules.damageScale,
    bossHpBase: cfg.bossRules.hpBase,
    bossDmg: cfg.bossArchetype ? cfg.bossArchetype.dmg : undefined,
    archetypes: Object.fromEntries(
      Object.entries(cfg.archetypes).map(([k, a]) => [k, { hp: a.hp, dmg: a.dmg }]),
    ),
  });
  cfg.difficultyMode = m.id;
  cfg.tuning.enemyCount = Math.max(4, Math.round(b.enemyCount * m.count));
  cfg.tuning.enemyFireScale = b.enemyFireScale * m.fire;
  cfg.tuning.orbSpeedScale = b.orbSpeedScale * m.orb;
  cfg.tuning.engageRange = b.engageRange * m.engage;
  cfg.rules.damageScale = b.damageScale * m.player;
  cfg.bossRules.hpBase = Math.max(1, Math.round(b.bossHpBase * m.hp));
  if (cfg.bossArchetype && b.bossDmg != null) cfg.bossArchetype.dmg = Math.round(b.bossDmg * m.dmg * 10) / 10;
  for (const [k, base] of Object.entries(b.archetypes)) {
    if (!cfg.archetypes[k]) continue;
    cfg.archetypes[k].hp = Math.max(0.1, base.hp * m.hp);
    cfg.archetypes[k].dmg = Math.round(base.dmg * m.dmg * 10) / 10;
  }
  return cfg;
}
