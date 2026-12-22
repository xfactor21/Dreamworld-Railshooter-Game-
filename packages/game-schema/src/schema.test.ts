
import { describe, it, expect } from "vitest";
import { DREAMWORLD_PROJECT, validateProject, createTemplateProject } from "./index";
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
