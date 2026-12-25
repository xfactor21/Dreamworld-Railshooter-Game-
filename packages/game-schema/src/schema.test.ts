
import { describe, it, expect } from "vitest";
import { DREAMWORLD_PROJECT, validateProject, createTemplateProject, migrateProject,
  trackLength, assetsForLevel, streamedBytes, initialAssetBytes, ENCOUNTER_GATES } from "./index";
describe("Dreamworld manifest", () => {
  it("is valid and canon-locked", () => {
    expect(validateProject(DREAMWORLD_PROJECT)).toEqual([]);
    expect(DREAMWORLD_PROJECT.canon.playerBuildsKart).toBe(true);
    expect(DREAMWORLD_PROJECT.worlds).toHaveLength(4);
  });
  it("rejects budget blowouts", () => {
    const p = structuredClone(DREAMWORLD_PROJECT); p.budgets.drawCalls = 900;
    expect(validateProject(p).join(" ")).toMatch(/drawCall/);
  });
  it("rejects dangling level world refs", () => {
    const p = structuredClone(DREAMWORLD_PROJECT); p.levels[0]!.worldId = "nope";
    expect(validateProject(p).length).toBeGreaterThan(0);
  });
  it("template creates valid new games", () => {
    expect(validateProject(createTemplateProject("Sky Kart Panic!"))).toEqual([]);
  });
});

describe("0.16.0 Crooked Court Night 1", () => {
  const n1 = () => DREAMWORLD_PROJECT.levels.find(l => l.id === "night-1")!;
  it("build 0.16.0, track >=4x old ~222u (~960u), duration ~480", () => {
    expect(DREAMWORLD_PROJECT.build).toBe("0.16.0");
    expect(n1().name).toContain("Crooked Court");
    expect(trackLength(n1().trackPoints)).toBeGreaterThanOrEqual(4 * 222);
    expect(trackLength(n1().trackPoints)).toBeGreaterThan(950);
    expect(n1().durationSec).toBe(480);
    expect(n1().trackPoints.length).toBeGreaterThanOrEqual(8);
  });
  it("encounters: 2 card knights, teapot, cheshire, hatter, alice cameo, queen last", () => {
    const kinds = n1().encounters.map(x => x.kind);
    expect(kinds).toEqual(["card-knight-sentry", "card-knight-spades", "card-knight-hearts", "mad-teapot",
      "cheshire", "card-knight-sentry", "card-knight-spades", "mad-hatter",
      "mad-teapot", "cheshire", "phantom-trickster", "mad-hatter", "alice-caged", "red-queen"]);
    expect(n1().encounters[n1().encounters.length-1]!.scale).toBeGreaterThanOrEqual(7); // extra-giant Queen
    // Chris: every enemy functions in the air as if on land.
    for (const x of n1().encounters.filter(x => x.hostile)) {
      expect(x.locomotion).toBe("air-ground"); expect(x.altitude).toBeGreaterThan(0);
    }
    const alice = n1().encounters.find(x => x.kind === "alice-caged")!;
    expect(alice.hostile).toBe(false); expect(alice.role).toBe("cameo"); expect(alice.hp).toBe(0);
    const queen = n1().encounters[n1().encounters.length - 1]!;
    expect(queen.kind).toBe("red-queen"); expect(queen.role).toBe("boss");
    for (const x of n1().encounters.filter(x => x.hostile))
      expect(x.scale).toBeGreaterThanOrEqual(ENCOUNTER_GATES.minHostileScale);
    for (const x of n1().encounters.filter(x => x.locomotion !== "ground"))
      expect(x.altitude).toBeGreaterThan(0);
  });
  it("asset manifest: streamed wonderland GLBs (real optimized models), realistic bytes, off initial load", () => {
    const a = assetsForLevel(DREAMWORLD_PROJECT, "night-1");
    expect(a).toHaveLength(11);
    for (const x of a) {
      expect(x.path).toMatch(/^models\/wonderland\/[a-z-]+\.glb$/);
      expect(x.streamed).toBe(true); expect(x.placeholder).toBe(false);
      expect(x.bytes).toBeGreaterThanOrEqual(100_000);
      expect(x.bytes).toBeLessThanOrEqual(5_000_000);
    }
    expect(streamedBytes(DREAMWORLD_PROJECT, "night-1")).toBeGreaterThan(4_000_000);
    expect(initialAssetBytes(DREAMWORLD_PROJECT)).toBe(0);
    for (const x of n1().encounters) expect(a.some(m => m.id === x.assetId)).toBe(true);
  });
  it("validation rejects queen-not-last, hostile Alice, grounded air unit, small enemy", () => {
    const clone = () => structuredClone(DREAMWORLD_PROJECT);
    let p = clone(); const enc = p.levels[1]!.encounters;
    [enc[enc.length-2], enc[enc.length-1]] = [enc[enc.length-1]!, enc[enc.length-2]!]; // queen before alice
    expect(validateProject(p).join(" ")).toMatch(/Red Queen must be the last/);
    p = clone(); p.levels[1]!.encounters.find(x => x.kind === "alice-caged")!.hostile = true;
    expect(validateProject(p).join(" ")).toMatch(/Alice is a caged background cameo/);
    p = clone(); p.levels[1]!.encounters.find(x => x.kind === "cheshire")!.altitude = 0;
    expect(validateProject(p).join(" ")).toMatch(/altitude must be > 0/);
    p = clone(); p.levels[1]!.encounters[0]!.scale = 1;
    expect(validateProject(p).join(" ")).toMatch(/too small/);
    p = clone(); p.assets[0]!.streamed = false;
    expect(validateProject(p).join(" ")).toMatch(/must be streamed/);
    p = clone(); p.levels[1]!.encounters[0]!.assetId = "nope";
    expect(validateProject(p).join(" ")).toMatch(/unknown asset/);
  });
  it("migrates a v1 project to v2 with Wonderland data", () => {
    const v1 = structuredClone(DREAMWORLD_PROJECT) as unknown as Record<string, unknown>;
    v1.schemaVersion = 1; delete v1.assets;
    for (const l of v1.levels as { encounters?: unknown; trackPoints?: unknown; durationSec?: number }[]) {
      delete l.encounters;
    }
    (v1.levels as { trackPoints: unknown; durationSec: number }[])[1]!.trackPoints = [[0,0,0],[0,4,-220]];
    (v1.levels as { durationSec: number }[])[1]!.durationSec = 180;
    const m = migrateProject(v1);
    expect(validateProject(m)).toEqual([]);
    expect(m.build).toBe("0.16.0");
    expect(trackLength(m.levels[1]!.trackPoints)).toBeGreaterThan(950);
  });
});
