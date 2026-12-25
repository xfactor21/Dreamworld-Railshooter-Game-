# Phase 2 checklist — Omni3D v2.6.0 → production, diffed vs live BUILD 0.12
Date: Dec 22, 2026. Method (Chris-approved option 3): port local pure logic,
diff every module against BUILD-0.12-NOTES.md / memory, port the gaps.
Live 0.12 untouched; no deploy.

## Ported (packages/game-logic, typed, tested)
- [x] Waves: 3-phase progression, fixed composition (3 / 3+1 / 3+1+1), power 1/1.15/1.3, counts 36/36/38/42, rosters per night, rare slot-3 variants, one-side-per-wave, fluctuating spawn offsets + wake jitter (seeded/deterministic)
- [x] Darkness: see/shoot range 30u, +15u underglow ON only; projectile TTL clamp; stall-range rule documented in logic (canHit)
- [x] No autofire: tap-to-fire only wired in game shell; HUD hint exact
- [x] Chaos Coins: payouts 1/1/2/3, boss 20, combo cap 4×, bank-once per ride
- [x] Upgrades 0.12: Underglow 100c Night1+ purchase+toggle defaults OFF (+8% speed, +15u); Exhaust 90c Night2+ BOOST ×1.8/4s/20s cd; quest/design/sandbox/legacy kinds; **lantern absent** (asserted in tests); full catalog 1010
- [x] Abilities: exhaust/brake/shield/overdrive/EMP cooldown+duration state
- [x] Kart Works: 7 Nightmare Town parts (lantern part removed), stage gating, not-found hides spots; 4-wheel Night 1 quest constant
- [x] Tavern doors: NIGHTMARE TOWN→sandbox, HALL OF MIRRORS→hallway, both open, positions/signs
- [x] Kart guide gating: after Night 1, once, own key; byline splash timing 12.7–13.4s of 17s; dev entry 5 taps/3s
- [x] Track validation (Omni3D track.js): min points/length strict gate, 140° turn, 90° boss arena, boss/stall/finish ordering, point add
- [x] Level overrides contract (Omni3D levels.js): 11 keys, validation, next-level naming high-water
- [x] Save migration v3: coins, underglowOn old-save rule, lantern stripped
- [x] Schema enemy budgets updated to 0.12 counts; build 0.13.1
- [x] Builder manages: projects, worlds, levels (add/duplicate/remove, budgets), kart parts, perf budgets, wave/upgrade/door/track readouts, import/export, template creation
- [x] Game shell consumes logic: instanced enemies from wave plan, tap-fire, coins/shots/see-range HUD

## NOT ported yet (honest — Phase 3-5, do not claim)
- [ ] Rendering: hub/tavern 3D, Phantom GLB brightening, particles/PBR, cart 3D builder visuals, splash art
- [ ] Dialogue/voice timeline (lines 1–37; line 37 reword still owed), cutscenes, quest flow in 3D
- [ ] Coop/multiplayer transport, builder viewport/picker/timeline drag editing
- [ ] Shop/guide/pause UI screens (logic ready, screens Phase 3), RETURN TO TAVERN flow, settings/dev panel UI
- [ ] Asset streaming pipeline (GLB/KTX2/audio manifest), PWA offline, packaging
- [ ] Chris playtest verdict on 0.13.1 before anything replaces live 0.12

## Open decisions carried (not decided here)
Shield Booster keeper; dialogue line 37; door locking after Night 1 (later).
