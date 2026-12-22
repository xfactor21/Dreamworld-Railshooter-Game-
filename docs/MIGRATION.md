# Migration plan — Omni3D legacy → production monorepo (no gameplay loss)
Phase 1 (done, 0.13.0): scaffolding, schema/manifest, engine-core, builder shell, rail proof scene, CI+audit gates.
Phase 2 (done Dec 22, 0.13.1): pure logic in packages/game-logic — waves/rosters, darkness, coins, upgrades, abilities, kart parts, doors/guide, track validation, level overrides, save migration — diffed vs live 0.12 per docs/PHASE2-CHECKLIST.md. Serialize/project importer remains Phase 4.
Phase 3: port rendering (engine.js, hub, particles, pbr) behind engine-core interfaces; GLB/KTX2 asset pipeline; replace embedded media with manifest streaming.
Phase 4: builder picker/viewport/timeline into apps/dream-engine; project format = GameProject manifest (legacy preset/project JSON importer).
Phase 5: dialogue/voice manifest, coop transport, PWA service worker + offline, Electron/Capacitor packaging, itch/Vercel milestone deploy (Chris approval; splash rule stands).
Each phase: tests green + audit pass + Chris playtest verdict before it replaces live 0.12. Live site untouched until milestone.
