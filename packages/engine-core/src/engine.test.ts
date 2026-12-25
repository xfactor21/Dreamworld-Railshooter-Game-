
import { describe, it, expect } from "vitest";
import { PerfGovernor, migrateSave, assetsForLevel, manifestBytes, EventBus } from "./index";
describe("PerfGovernor", () => {
  it("steps down under sustained slow frames", () => {
    const g = new PerfGovernor("high"); let t = g.tier;
    for (let i = 0; i < 90; i++) t = g.push(40);
    expect(t).toBe("medium");
  });
  it("steps up when fast", () => {
    const g = new PerfGovernor("low"); let t = g.tier;
    for (let i = 0; i < 90; i++) t = g.push(8);
    expect(t).toBe("medium");
  });
});
describe("save migration", () => {
  it("preserves legacy coins and kart", () => {
    const s = migrateSave({ coins: 500, unlockedParts: ["turbo-chaos"] });
    expect(s.chaosCoins).toBe(500); expect(s.unlockedParts).toContain("turbo-chaos"); expect(s.version).toBe(2);
  });
  it("survives garbage", () => { expect(migrateSave("nope").chaosCoins).toBe(0); });
});
describe("asset manifest", () => {
  const m = [{id:"a",url:"/a.glb",kind:"glb" as const,bytes:100},
             {id:"b",url:"/b.glb",kind:"glb" as const,bytes:200,levelId:"night-1"},
             {id:"c",url:"/c.glb",kind:"glb" as const,bytes:300,levelId:"night-2"}];
  it("streams per level", () => { expect(assetsForLevel(m,"night-1").map(a=>a.id)).toEqual(["a","b"]); });
  it("sums bytes", () => { expect(manifestBytes(m)).toBe(600); });
});
describe("event bus", () => {
  it("delivers and unsubscribes", () => {
    const bus = new EventBus<{ hit: number }>(); let n = 0;
    const off = bus.on("hit", v => { n += v; }); bus.emit("hit", 3); off(); bus.emit("hit", 10);
    expect(n).toBe(3);
  });
});
