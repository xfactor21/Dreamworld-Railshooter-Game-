import { describe, expect, it } from "vitest";
import { ABILITIES, AbilityState, CUSTOM_PARTS, CoinBank, HUD_HINT, NIGHTS, TAVERN_DOORS, UPGRADES,
  buyUpgrade, bylineOpacity, coinPayout, devTapUnlock, migrateDreamSave, nextLevelName, partState,
  planWaves, projectileTtl, railSpeedMultiplier, seeRange, shouldShowKartGuide, validateOverrides, validateTrack } from "./index";

describe("0.12 waves", () => {
  it("counts 36/36/38/42 with phase mixes", () => {
    expect(NIGHTS.map(n => planWaves(n).length)).toEqual([36, 36, 38, 42]);
    const n1 = planWaves(NIGHTS[0]!);
    const by = (p: number) => n1.filter(s => s.phase === p);
    expect(by(1).every(s => s.archetypeId === "card-knight")).toBe(true);
    expect(by(2).filter(s => s.archetypeId === "cheshire")).toHaveLength(9);
    expect(by(3).filter(s => s.archetypeId === "mad-teapot")).toHaveLength(9);
  });
  it("one side per wave, power scaling, spawn fluctuation", () => {
    const n1 = planWaves(NIGHTS[0]!);
    for (const w of new Set(n1.map(s => s.wave)))
      expect(new Set(n1.filter(s => s.wave === w).map(s => s.side)).size).toBe(1);
    expect(n1.find(s => s.phase === 3)!.damage).toBeGreaterThan(6);
    expect(Math.max(...n1.map(s => Math.hypot(s.lateral, s.forward)))).toBeGreaterThan(15);
    expect(planWaves(NIGHTS[0]!)).toEqual(n1); // deterministic
  });
});
describe("darkness, coins, upgrades", () => {
  it("see range 30/45, no lantern anywhere", () => {
    expect(seeRange(false, false)).toBe(30); expect(seeRange(true, true)).toBe(45); expect(seeRange(true, false)).toBe(30);
    expect(UPGRADES.some(u => /lantern/i.test(u.id + u.name))).toBe(false);
    expect(HUD_HINT).toContain("tap to shoot");
    expect(projectileTtl(100, 50)).toBe(1.4);
  });
  it("coins combo cap + bank once", () => {
    expect(coinPayout(3, 9)).toBe(12);
    const b = new CoinBank(); b.kill(1); b.bossKill();
    expect(b.bankInto(10)).toBe(10 + b.runCoins); expect(b.bankInto(999)).toBe(999);
  });
  it("shop gates + underglow defaults off + exhaust 4s", () => {
    let s = { coins: 250, owned: [] as string[], underglowOn: false, night: 1 };
    expect(buyUpgrade(s, "exhaust-boost").ok).toBe(false); // stage 2
    s = buyUpgrade(s, "neon-underglow").state;
    expect(s.coins).toBe(150); expect(s.underglowOn).toBe(false);
    s = { ...s, night: 2 }; s = buyUpgrade(s, "exhaust-boost").state;
    expect(s.coins).toBe(60);
    expect(ABILITIES.exhaust).toEqual({ label: "BOOST", durationSec: 4, cooldownSec: 20 });
    expect(railSpeedMultiplier({ owned: ["neon-underglow"], underglowOn: true }, true)).toBeCloseTo(1.944);
    const a = new AbilityState(); expect(a.use("exhaust", 0)).toBe(true);
    expect(a.active("exhaust", 3.9)).toBe(true); expect(a.use("exhaust", 5)).toBe(false);
  });
});
describe("kart, doors, guide, splash, dev", () => {
  it("7 parts, stage gating, doors open, guide after night 1", () => {
    expect(CUSTOM_PARTS).toHaveLength(7);
    expect(partState(CUSTOM_PARTS[5]!, ["turbo"], [], 1)).toBe("needs-stage");
    expect(partState(CUSTOM_PARTS[0]!, [], [], 4)).toBe("not-found");
    expect(TAVERN_DOORS.map(d => d.dest)).toEqual(["sandbox", "hallway"]);
    expect(TAVERN_DOORS.every(d => d.open)).toBe(true);
    expect(shouldShowKartGuide(0, false)).toBe(false);
    expect(shouldShowKartGuide(1, false)).toBe(true);
    expect(bylineOpacity(12)).toBe(0); expect(bylineOpacity(14)).toBe(1);
    expect(devTapUnlock([0, 500, 1000, 1500, 2000])).toBe(true);
    expect(devTapUnlock([0, 1000, 2000, 3000, 4000])).toBe(false);
  });
});
describe("track + levels + save", () => {
  it("validates turns/boss ordering", () => {
    const straight = Array.from({ length: 9 }, (_, i) => [0, 0, -i * 20] as [number, number, number]);
    expect(validateTrack(straight, { strict: true }).ok).toBe(true);
    expect(validateTrack([[0,0,0],[10,0,0],[0,0,0]], {}).ok).toBe(false); // hairpin
    expect(validateTrack(straight, { bossAt: 0.99 }).ok).toBe(false);
  });
  it("overrides + naming + save migration drops lantern", () => {
    expect(validateOverrides({ enemyCount: 36, bogus: 1 })).toHaveLength(1);
    expect(nextLevelName(["Level 1", "Level 3"])).toBe("Level 4");
    const s = migrateDreamSave({ coins: 60, owned: ["neon-underglow", "ability-lantern"] });
    expect(s.owned).toEqual(["neon-underglow"]); expect(s.underglowOn).toBe(true); expect(s.version).toBe(3);
  });
});
