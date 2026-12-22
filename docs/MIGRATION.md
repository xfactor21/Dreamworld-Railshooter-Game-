# Migration plan — Omni3D legacy → production monorepo (no gameplay loss)
Phase 1 (done, 0.13.0): scaffolding, schema/manifest, engine-core, builder shell, rail proof scene, CI+audit gates.
Phase 2 (done Dec 22, 0.13.1): pure logic in packages/game-logic — waves/rosters, darkness, coins, upgrades, abilities, kart parts, doors/guide, track validation, level overrides, save migration — diffed vs live 0.12 per docs/PHASE2-CHECKLIST.md. Serialize/project importer remains Phase 4.
Phase 3 (done Dec 22, 0.14.0): Wonderland GLB rendering, air-ground encounters, Alice cage, visual/perf passes. Original plan: port rendering (engine.js, hub, particles, pbr) behind engine-core interfaces; GLB/KTX2 asset pipeline; replace embedded media with manifest streaming.
Phase 4 (done Dec 22): builder track viewport drag, encounter sliders, timeline, asset readout. Original: builder picker/viewport/timeline into apps/dream-engine; project format = GameProject manifest (legacy preset/project JSON importer).
Phase 5 (done Dec 22 except voice/packaging): dialogue timeline, coop BroadcastChannel ghost, PWA SW+offline, Vercel deploy approved by Chris. Voice recording + Electron/Capacitor remain.
Each phase: tests green + audit pass + Chris playtest verdict before it replaces live 0.12. Live site untouched until milestone.
