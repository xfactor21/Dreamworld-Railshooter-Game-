// Dev mode for Dreamworld testing (Chris, Dec 4, 2026): hidden testing tools
// so he can check a level, a boss, a cutscene or a hub section without
// playing the whole game to reach it. OFF by default; NOTHING about the game
// changes while it is off. Persisted in localStorage so it survives reloads.
// The toggle lives in Settings (labelled testing-only); the panel itself is
// reachable from the pause menu, the title screen, or Shift+D — only while
// dev mode is on. Normal players never see any of it.
export const DEV_KEY = 'dreamworld-dev-v1';
export const DEFAULT_DEV = {
  enabled: false,      // master switch — everything below is inert while false
  skipHub: false,      // story: jump straight from cards to the rail, no quest hub / garage
  skipCutscenes: false, // skip card cutscenes entirely (goes to the next screen)
  skipDialogue: false, // hide dialogue banners + voice clips (Narrator still runs its timers)
  god: false,          // invincible on the rail
  noAttack: false,     // enemies do not attack or engage — they just exist / move; observe mode; separate from god mode
  autoPlay: false,     // auto-fire + god + boss assist: the level plays itself
  speed: 1,            // game speed multiplier (1x / 2x / 4x / 8x)
};
export const DEV_SPEEDS = [1, 2, 4, 8];
export function loadDev() {
  try {
    const raw = localStorage.getItem(DEV_KEY);
    if (!raw) return { ...DEFAULT_DEV };
    return { ...DEFAULT_DEV, ...JSON.parse(raw) };
  } catch { return { ...DEFAULT_DEV }; }
}
export function saveDev(dev) {
  try { localStorage.setItem(DEV_KEY, JSON.stringify(dev)); } catch { /* ignore */ }
}
