# Phase 3–5 checklist — Wonderland Night 1 support (build 0.14.0)
Date: Dec 22, 2026. Full Phase 3-5 pass Dec 22, 2026: schema/logic/builder + game rendering,
real optimized Wonderland GLBs, PWA. Chris approved push + deploy both.

## Done — schema (`@dreamworld/schema`, schemaVersion 2, build 0.14.0)
- [x] Night 1 "Wonderland Burrow": 17-point rail, **982u** (4.42× the old
  ~222u track), **durationSec 480** (~8 min ride)
- [x] `encounters` array on levels: Card Knight Sentry (0.12) + Card Knight
  Spades (0.28) variants, Mad Teapot mini-boss (0.45, air-ground), Cheshire
  (0.60, air), Mad Hatter mini-boss (0.74), **Alice caged background cameo**
  (0.86, non-hostile, hp 0, off-rail), **Red Queen end boss last** (0.96)
- [x] Large featured enemies: hostile scale 2.2–4.5 (gate ≥1.6, boss ≥3)
- [x] Asset manifest: 7 entries `models/wonderland/*.glb`, streamed,
  `placeholder: true`, realistic byte estimates 1.54–3.87 MB each
  (16.46 MB streamed total, 0 MB against initial-load budget)
- [x] Validation: queen last + boss + at ≥0.85, Alice non-hostile cameo,
  air/air-ground altitude > 0 (ground = 0), hostile scale/hp gates,
  encounters sorted by `at`, asset refs exist, Wonderland assets must be
  streamed, realistic asset bytes, duplicate-id checks
- [x] `migrateProject`: schema v1 saves upgrade to v2; a v1 Dreamworld save
  picks up the 0.14.0 Wonderland track/encounters/assets
- [x] Helpers: `trackLength`, `assetsForLevel`, `streamedBytes`, `initialAssetBytes`

## Done — game logic (`@dreamworld/game-logic`, pure/standalone)
- [x] Encounter plan: sort by progress, trigger/wake seconds + distances on
  the 480s/982u timeline, summary (hostile/cameo/total HP/boss)
- [x] Logic-level encounter validation mirroring the schema gates
- [x] Patrol step: ground settles at 0, air hovers, **air-ground dwells →
  hops → gravity → settles to exactly altitude 0 / velocity 0** (substepped)
- [x] Boss phases: thresholds at 2/3 and 1/3 HP, defeat at 0, speed/fire/
  summon scaling per phase, transition detection on threshold crossing
- [x] Dialogue timeline: **37 lines**, sequential, timeline-ordered,
  hint-only (spoiler-term validation), `dialogueAt`/`dialogueBetween`;
  line 37 flagged `rewordOwed` (draft text, no voice recorded yet)
- [x] Coop: typed message union (hello/state/shot/encounter-hit/boss-phase/
  dialogue/ping/pong/bye), full payload validation, `createCoopMessage`,
  `BroadcastChannelCoopTransport` (inbound validation, junk/wrong-room
  dropped + counted), `MemoryCoopHub` with no-echo semantics for tests

## Done — Dream Engine builder (`apps/dream-engine/src/App.tsx`)
- [x] Level selector + top-down **SVG track viewport**: drag cyan control
  points to reshape the rail (x/z, y preserved), encounter markers sized by
  scale, click to select; track length/duration/turn readout, strict track
  check on Night 1
- [x] Encounter manager: **scale / altitude / HP sliders** (+ trigger `at`,
  patrol radius, locomotion select with altitude fix-up), duplicate/remove
  (duplicating the Queen demotes the copy so she stays the only end boss)
- [x] Ride timeline: encounter markers + 37 dialogue ticks, playhead scrubber
  showing current line and next encounter
- [x] Asset readout: per-level manifest table (path/size/streamed/placeholder),
  streamed vs initial-load totals against budget
- [x] Local coop ping test button (BroadcastChannel, same-device tabs)
- [x] v1 localStorage projects auto-migrate on load; reset-to-0.14.0 button;
  prior worlds/kart/budgets/waves/upgrades/doors/import/export kept

## Tests
- [x] Schema: 9 tests (Wonderland track/encounters/assets, gate rejections, migration)
- [x] Logic: 16 tests (encounter plan, patrol settle, boss phases, dialogue, coop transports)
- [x] Typecheck: game-schema, game-logic, dream-engine (see report for run output)

## NOT done / honest limits (do not claim)
- [x] Wonderland GLBs shipped optimized (16.6MB total streamed, each <3.5MB;
  texture downscale + clip prune, tools/optimize-wonderland-models.py). Draco/KTX2 remain future
- [x] Game renders schema encounters (11 hostile air-ground + Queen boss stall),
  Alice cage cameo, dialogue overlay, hub/shop/guide/settings/pause, coop ghost
- [ ] Dialogue is draft text only — voice recording/manifest and the line 37
  reword are still owed
- [ ] Coop is same-device BroadcastChannel only — no internet transport,
  matchmaking, or authoritative state
- [ ] Builder viewport is top-down 2D schematic, not the 3D picker/viewport
- [ ] Chris playtest verdict on the 982u/480s ride before anything ships;
  live 0.12 untouched
