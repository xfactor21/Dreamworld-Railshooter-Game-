import { describe, expect, it } from "vitest";
import { ABILITIES, AbilityState, CUSTOM_PARTS, CoinBank, HUD_HINT, NIGHTS, TAVERN_DOORS, UPGRADES,
  buyUpgrade, bylineOpacity, coinPayout, devTapUnlock, migrateDreamSave, nextLevelName, partState,
  planWaves, projectileTtl, X_WEAPON_TIERS, xWeaponForNight, xWeaponForProgress, mapGamepad, padAxis, padMenuStep, railSpeedMultiplier, seeRange, shouldShowKartGuide, validateOverrides, validateTrack } from "./index";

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

import { planEncounters, encounterPlanSummary, validateEncounterPlan, createPatrolBody, stepPatrol,
  bossPhaseForHp, bossPhaseTransition, DIALOGUE_TIMELINE, validateDialogueTimeline, dialogueAt, dialogueBetween,
  validateCoopMessage, createCoopMessage, coopChannelName, BroadcastChannelCoopTransport, MemoryCoopHub,
  type EncounterLike, type BroadcastChannelLike } from "./index";

const WONDERLAND: EncounterLike[] = [
  { id:"sentry", kind:"card-knight-sentry", name:"Sentry", role:"enemy", hostile:true, at:0.12, altitude:0, scale:2.2, hp:90, locomotion:"ground", patrolRadius:4, patrolPeriodSec:6 },
  { id:"spades", kind:"card-knight-spades", name:"Spades", role:"enemy", hostile:true, at:0.28, altitude:0, scale:2.4, hp:120, locomotion:"ground", patrolRadius:6, patrolPeriodSec:5 },
  { id:"teapot", kind:"mad-teapot", name:"Teapot", role:"mini-boss", hostile:true, at:0.45, altitude:3.5, scale:3.2, hp:260, locomotion:"air-ground", patrolRadius:8, patrolPeriodSec:7 },
  { id:"cheshire", kind:"cheshire", name:"Cheshire", role:"enemy", hostile:true, at:0.60, altitude:9, scale:2.6, hp:180, locomotion:"air", patrolRadius:10, patrolPeriodSec:8 },
  { id:"hatter", kind:"mad-hatter", name:"Hatter", role:"mini-boss", hostile:true, at:0.74, altitude:0, scale:2.8, hp:320, locomotion:"ground", patrolRadius:7, patrolPeriodSec:6 },
  { id:"alice", kind:"alice-caged", name:"Alice", role:"cameo", hostile:false, at:0.86, altitude:0, scale:1.4, hp:0, locomotion:"ground", patrolRadius:0, patrolPeriodSec:12 },
  { id:"queen", kind:"red-queen", name:"Red Queen", role:"boss", hostile:true, at:0.96, altitude:0, scale:4.5, hp:900, locomotion:"ground", patrolRadius:9, patrolPeriodSec:9 },
];
describe("Phase 3-5 encounter plan", () => {
  it("orders triggers on the 480s / 982u ride, queen last, alice cameo", () => {
    const plan = planEncounters([...WONDERLAND].reverse(), { durationSec: 480, trackLengthU: 982 });
    expect(plan.map(p => p.encounter.id)).toEqual(["sentry","spades","teapot","cheshire","hatter","alice","queen"]);
    expect(plan[6]!.triggerSec).toBeCloseTo(460.8); expect(plan[6]!.isBoss).toBe(true);
    expect(plan[5]!.isCameo).toBe(true); expect(plan[0]!.wakeSec).toBeCloseTo(0.12 * 480 - 6);
    expect(encounterPlanSummary(plan)).toEqual({ total: 7, hostile: 6, cameos: 1, totalHp: 1870, bossId: "queen" });
    expect(validateEncounterPlan(WONDERLAND)).toEqual([]);
  });
  it("rejects queen-not-last / hostile alice / grounded air / small enemy", () => {
    const bad = structuredClone(WONDERLAND);
    bad[6]!.at = 0.5; bad[5]!.hostile = true; bad[3]!.altitude = 0; bad[0]!.scale = 1;
    const errs = validateEncounterPlan(bad).join(" ");
    expect(errs).toMatch(/Red Queen must be the last/); expect(errs).toMatch(/Alice/);
    expect(errs).toMatch(/altitude/); expect(errs).toMatch(/scale/);
  });
});
describe("patrol + gravity settle", () => {
  it("ground stays settled, air hovers above 0, air-ground hops and settles", () => {
    let g = createPatrolBody(WONDERLAND[0]!);
    for (let i = 0; i < 120; i++) g = stepPatrol(g, { locomotion:"ground", baseAltitude:0, patrolRadius:4, patrolPeriodSec:6 }, 1/60).body;
    expect(g.altitude).toBe(0); expect(g.grounded).toBe(true);
    let a = createPatrolBody(WONDERLAND[3]!); let minAir = Infinity;
    for (let i = 0; i < 480; i++) { const r = stepPatrol(a, { locomotion:"air", baseAltitude:9, patrolRadius:10, patrolPeriodSec:8 }, 1/60); a = r.body; minAir = Math.min(minAir, r.altitude); }
    expect(minAir).toBeGreaterThan(0); expect(a.grounded).toBe(false);
    // Teapot: start airborne, gravity settles it, dwell, hop, settle again.
    let t = createPatrolBody(WONDERLAND[2]!); const cfg = { locomotion:"air-ground" as const, baseAltitude:3.5, patrolRadius:8, patrolPeriodSec:7 };
    let sawAir = false, landings = 0, wasGrounded = t.grounded, maxAlt = 0;
    for (let i = 0; i < 60 * 12; i++) { t = stepPatrol(t, cfg, 1/60).body;
      if (!t.grounded) sawAir = true; maxAlt = Math.max(maxAlt, t.altitude);
      if (t.grounded && !wasGrounded) { landings++; expect(t.altitude).toBe(0); expect(t.velocityY).toBe(0); }
      wasGrounded = t.grounded; }
    expect(sawAir).toBe(true); expect(landings).toBeGreaterThanOrEqual(2); expect(maxAlt).toBeGreaterThan(2.5);
  });
});
describe("boss phases", () => {
  it("thresholds at 2/3 and 1/3, defeat at 0, transitions only on crossing", () => {
    expect(bossPhaseForHp(900, 900)).toBe(1); expect(bossPhaseForHp(601, 900)).toBe(1);
    expect(bossPhaseForHp(600, 900)).toBe(2); expect(bossPhaseForHp(301, 900)).toBe(2);
    expect(bossPhaseForHp(300, 900)).toBe(3); expect(bossPhaseForHp(0, 900)).toBe(0);
    expect(bossPhaseTransition(700, 650, 900)).toBeNull();
    expect(bossPhaseTransition(650, 500, 900)).toBe(2);
    expect(bossPhaseTransition(100, 0, 900)).toBe(0);
  });
});
describe("dialogue timeline (37 lines, hint-only)", () => {
  it("is valid, sequential, spoiler-free; line 37 reword flagged", () => {
    expect(DIALOGUE_TIMELINE).toHaveLength(37);
    expect(validateDialogueTimeline()).toEqual([]);
    expect(DIALOGUE_TIMELINE[36]!.rewordOwed).toBe(true);
    expect(dialogueAt(0)).toBeNull();
    expect(dialogueAt(0.12)!.line).toBe(5);
    expect(dialogueAt(1)!.line).toBe(37);
    expect(dialogueBetween(0.84, 0.92).map(l => l.line)).toEqual([24, 25, 26, 27]);
    const spoiled = structuredClone(DIALOGUE_TIMELINE); spoiled[0]!.text = "Time to wake up, Christopher.";
    expect(validateDialogueTimeline(spoiled).join(" ")).toMatch(/hint-only/);
  });
});
describe("coop messages + transports", () => {
  it("validates messages and rejects malformed payloads", () => {
    const m = createCoopMessage("encounter-hit", "night-1", "rider-a", 3, { encounterId: "red-queen", damage: 25 }, 1000);
    expect(validateCoopMessage(m).ok).toBe(true);
    expect(validateCoopMessage({ ...m, payload: { encounterId: "red-queen", damage: -1 } }).ok).toBe(false);
    expect(validateCoopMessage({ ...m, type: "teleport" }).ok).toBe(false);
    expect(validateCoopMessage({ ...m, room: "Bad Room!" }).ok).toBe(false);
    expect(validateCoopMessage(null).ok).toBe(false);
    expect(coopChannelName("night-1")).toBe("dreamworld-coop-night-1");
    expect(() => coopChannelName("NOPE")).toThrow();
  });
  it("BroadcastChannel transport: validates inbound, drops junk, no wrong-room", () => {
    const sent: unknown[] = []; let listener: ((ev: { data: unknown }) => void) | null = null;
    const fake: BroadcastChannelLike = { postMessage: d => { sent.push(d); }, close: () => {},
      addEventListener: (_t, h) => { listener = h; }, removeEventListener: () => { listener = null; } };
    const t = new BroadcastChannelCoopTransport("night-1", () => fake);
    const got: string[] = []; t.subscribe(m => got.push(m.type));
    listener!({ data: createCoopMessage("ping", "night-1", "rider-b", 0, { nonce: "x" }, 1) });
    listener!({ data: { junk: true } });
    listener!({ data: createCoopMessage("ping", "other-room", "rider-b", 1, { nonce: "y" }, 1) });
    expect(got).toEqual(["ping"]); expect(t.droppedInvalid).toBe(2);
    t.post(createCoopMessage("hello", "night-1", "rider-a", 0, { name: "xFactor" }, 1));
    expect(sent).toHaveLength(1);
    expect(() => t.post(createCoopMessage("hello", "other-room", "rider-a", 0, { name: "x" }, 1))).toThrow(/room/);
    t.close(); expect(listener).toBeNull();
  });
  it("memory hub delivers to peers only, same room", () => {
    const hub = new MemoryCoopHub();
    const a = hub.createTransport("night-1"), b = hub.createTransport("night-1"), c = hub.createTransport("night-2");
    const seen: string[] = [];
    a.subscribe(() => seen.push("a")); b.subscribe(m => seen.push("b:" + m.type)); c.subscribe(() => seen.push("c"));
    a.post(createCoopMessage("boss-phase", "night-1", "rider-a", 0, { phase: 2 }, 1));
    expect(seen).toEqual(["b:boss-phase"]);
    b.close(); a.post(createCoopMessage("bye", "night-1", "rider-a", 1, {}, 2));
    expect(seen).toEqual(["b:boss-phase"]);
  });
});

import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, generateJoinCode, normalizeJoinCode, isValidJoinCode,
  formatJoinCode, coopRoomForJoinCode, AIM_MODES, DEFAULT_P1_AIM_MODE, toggleAimMode, resolveAimTarget,
  HEARTBREAKER_MORTAR, canUseWeapon, splashDamage, mortarChargeFraction, mortarCooldownLeft, isMortarReady,
  createCoopSharedState, mergeCoopSharedState, COOP_MESSAGE_TYPES, mulberry32 } from "./index";

describe("online coop join codes", () => {
  it("generates 6 unambiguous chars, deterministic under a seeded rng", () => {
    expect(JOIN_CODE_LENGTH).toBe(6);
    expect(JOIN_CODE_ALPHABET).not.toMatch(/[01OIL]/);
    const a = generateJoinCode(mulberry32(42));
    expect(a).toHaveLength(6);
    expect([...a].every(c => JOIN_CODE_ALPHABET.includes(c))).toBe(true);
    expect(generateJoinCode(mulberry32(42))).toBe(a);
    for (let seed = 0; seed < 200; seed++) expect(isValidJoinCode(generateJoinCode(mulberry32(seed)))).toBe(true);
    expect(generateJoinCode(() => 0)).toBe("AAAAAA");
    expect(generateJoinCode(() => 0.999999)).toBe("999999");
  });
  it("normalizes case/separators, rejects ambiguous or wrong-length codes", () => {
    expect(normalizeJoinCode("abc-def")).toBe("ABCDEF");
    expect(normalizeJoinCode(" abc def ")).toBe("ABCDEF");
    expect(normalizeJoinCode("ABCDEF")).toBe("ABCDEF");
    for (const bad of ["ABCDE", "ABCDEFG", "ABCDE0", "ABCDEO", "ABCDE1", "ABCDEI", "ABCDEL", "", 123456, null, undefined])
      expect(normalizeJoinCode(bad)).toBeNull();
    expect(formatJoinCode("abcdef")).toBe("ABC-DEF");
    expect(formatJoinCode("nope!")).toBeNull();
    expect(coopRoomForJoinCode("ABC-DEF")).toBe("join-abcdef");
    expect(coopChannelName(coopRoomForJoinCode("ABCDEF")!)).toBe("dreamworld-coop-join-abcdef");
    expect(coopRoomForJoinCode("bad")).toBeNull();
  });
});
describe("P1 aim modes + Heartbreaker Mortar", () => {
  it("auto locks nearest, manual locks only the pointed target", () => {
    expect(AIM_MODES).toEqual(["auto", "manual"]);
    expect(DEFAULT_P1_AIM_MODE).toBe("manual");
    expect(toggleAimMode("auto")).toBe("manual"); expect(toggleAimMode("manual")).toBe("auto");
    expect(resolveAimTarget("auto", "pointed", "nearest")).toBe("nearest");
    expect(resolveAimTarget("manual", "pointed", "nearest")).toBe("pointed");
    expect(resolveAimTarget("manual", null, "nearest")).toBeNull();
  });
  it("mortar def: P2-only coop, 120 dmg, 2.4s cooldown, 9u AoE, charge", () => {
    expect(HEARTBREAKER_MORTAR).toMatchObject({ id: "heartbreaker-mortar", name: "Heartbreaker Mortar",
      damage: 120, cooldownSec: 2.4, aoeRadius: 9, coopOnly: true, allowedRoles: ["p2"] });
    expect(HEARTBREAKER_MORTAR.chargeSec).toBeGreaterThan(0);
    expect(canUseWeapon("p2", "heartbreaker-mortar", true)).toBe(true);
    expect(canUseWeapon("p1", "heartbreaker-mortar", true)).toBe(false);
    expect(canUseWeapon("p2", "heartbreaker-mortar", false)).toBe(false);
    expect(canUseWeapon("p1", "primary", false)).toBe(true);
    expect(canUseWeapon("p2", "primary", true)).toBe(true);
    expect(canUseWeapon("p2", "railgun", true)).toBe(false);
  });
  it("splash falls off linearly to 0 at the edge and scales with charge", () => {
    expect(splashDamage(0)).toBe(120);
    expect(splashDamage(4.5)).toBe(60);
    expect(splashDamage(9)).toBe(0);
    expect(splashDamage(12)).toBe(0);
    expect(splashDamage(-1)).toBe(0);
    expect(splashDamage(0, 0.5)).toBe(60);
    expect(splashDamage(0, 2)).toBe(120); // charge clamped
    expect(mortarChargeFraction(0)).toBe(0);
    expect(mortarChargeFraction(HEARTBREAKER_MORTAR.chargeSec / 2)).toBeCloseTo(0.5);
    expect(mortarChargeFraction(99)).toBe(1);
    expect(isMortarReady(null, 0)).toBe(true);
    expect(isMortarReady(10, 12)).toBe(false);
    expect(isMortarReady(10, 12.4)).toBe(true);
    expect(mortarCooldownLeft(10, 11)).toBeCloseTo(1.4);
  });
});
describe("coop shared state (host-authoritative merge)", () => {
  it("defaults, sanitizes, host rev wins, stale host dropped, guest cannot overwrite", () => {
    const local = createCoopSharedState("host-a", { rev: 5, progress: 0.4, hp: 80, coins: 30,
      enemies: [{ id: "queen", hp: 500, maxHp: 900 }] });
    expect(local).toMatchObject({ started: false, p2Connected: false, aimMode: "manual", bossPhase: 1 });
    const hostNext = createCoopSharedState("host-a", { rev: 6, started: true, p2Connected: true,
      progress: 0.5, hp: 72, coins: 44, combo: 3, aimMode: "auto", bossPhase: 2, dialogueLine: 28,
      enemies: [{ id: "queen", hp: 380, maxHp: 900 }, { id: "spades", hp: 0 }] });
    const merged = mergeCoopSharedState(local, hostNext, "p1");
    expect(merged).toMatchObject({ rev: 6, coins: 44, aimMode: "auto", bossPhase: 2 });
    expect(merged.enemies[1]).toMatchObject({ id: "spades", hp: 0, alive: false });
    // Stale host packet and guest forgery both leave authoritative fields alone.
    expect(mergeCoopSharedState(merged, local, "p1").rev).toBe(6);
    const forged = createCoopSharedState("guest-b", { rev: 99, progress: 1, hp: 999, coins: 9999, enemies: [] });
    const afterGuest = mergeCoopSharedState(local, forged, "p2");
    expect(afterGuest).toMatchObject({ rev: 5, progress: 0.4, hp: 80, coins: 30, p2Connected: true });
    expect(afterGuest.enemies).toHaveLength(1);
    expect(afterGuest).not.toBe(local); // no mutation / aliasing
    afterGuest.enemies[0]!.hp = 1; expect(local.enemies[0]!.hp).toBe(500);
    // Out-of-range host values are clamped, not trusted.
    const wild = mergeCoopSharedState(local,
      { ...hostNext, rev: 7, progress: 4, coins: -5, hp: -1 }, "p1");
    expect(wild).toMatchObject({ progress: 1, coins: 0, hp: 0 });
  });
});
describe("coop messages: aim/mortar/start + enriched state (backward compat)", () => {
  it("old v1 payloads still validate; new types and fields validate too", () => {
    expect(COOP_MESSAGE_TYPES).toEqual(expect.arrayContaining(["aim", "mortar", "start"]));
    // Pre-extension shapes, exactly as older peers send them:
    expect(validateCoopMessage(createCoopMessage("hello", "join-abcdef", "a", 0, { name: "xFactor" }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("state", "join-abcdef", "a", 1, { progress: 0.5, hp: 80 }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("shot", "join-abcdef", "a", 2, { targetId: "queen" }, 1)).ok).toBe(true);
    // New:
    expect(validateCoopMessage(createCoopMessage("hello", "join-abcdef", "b", 0,
      { name: "guest", role: "p2", joinCode: "ABC-DEF" }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("aim", "join-abcdef", "a", 3,
      { mode: "auto", targetId: "queen" }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("mortar", "join-abcdef", "b", 1,
      { charge: 1, x: 3, y: 2, z: -40 }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("start", "join-abcdef", "a", 4,
      { night: 1, seed: 12, aimMode: "auto", joinCode: "ABCDEF" }, 1)).ok).toBe(true);
    expect(validateCoopMessage(createCoopMessage("state", "join-abcdef", "a", 5,
      { progress: 0.5, hp: 80, rev: 6, hostId: "a", started: true, p2Connected: true, coins: 44,
        combo: 3, aimMode: "auto", bossPhase: 2, dialogueLine: 28,
        enemies: [{ id: "queen", hp: 380, maxHp: 900, alive: true }] }, 1)).ok).toBe(true);
  });
  it("rejects malformed new payloads", () => {
    const base = { v: 1, room: "join-abcdef", senderId: "a", seq: 0, sentAt: 1 };
    expect(validateCoopMessage({ ...base, type: "aim", payload: { mode: "turbo" } }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "mortar", payload: { charge: 1.5 } }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "mortar", payload: {} }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "start", payload: { night: 0, aimMode: "auto" } }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "start", payload: { night: 1, aimMode: "auto", joinCode: "O0O0O0" } }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "state",
      payload: { progress: 0.5, hp: 80, coins: -1 } }).ok).toBe(false);
    expect(validateCoopMessage({ ...base, type: "state",
      payload: { progress: 0.5, hp: 80, enemies: [{ id: "queen", hp: -5 }] } }).ok).toBe(false);
    expect(() => createCoopMessage("mortar", "join-abcdef", "b", 0, { charge: 2 }, 1)).toThrow(/charge/);
  });
});

describe("0.16 weapon progression + controller",()=>{
 it("weapon starts slow, upgrades each night to DREAMFALL launcher",()=>{
  expect(xWeaponForNight(1).cooldownSec).toBeGreaterThan(xWeaponForNight(2).cooldownSec);
  expect(xWeaponForNight(4)).toMatchObject({name:"X-Shuriken Launcher",damage:47,cooldownSec:0.38,mag:12});
  expect(xWeaponForNight(99).tier).toBe(4); expect(xWeaponForProgress(0).tier).toBe(1);
  expect(xWeaponForProgress(1).tier).toBe(2); expect(X_WEAPON_TIERS).toHaveLength(4);});
 it("gamepad mapping: sticks aim, RT fire, dpad menu, deadzone",()=>{
  const b=Array.from({length:17},()=>({pressed:false,value:0})); b[7]={pressed:true,value:1}; b[13]={pressed:true,value:1};
  const p=mapGamepad([0,0,0.8,-0.5],b); expect(p.fire).toBe(true); expect(p.zoom).toBe(false); b[6]={pressed:true,value:1}; expect(mapGamepad([0,0,0,0],b).zoom).toBe(true); expect(p.aimX).toBeGreaterThan(0.5);
  expect(padMenuStep(p)).toBe(1); expect(padAxis(0.05)).toBe(0); expect(mapGamepad([],[]).fire).toBe(false);});
});
