# Dreamworld Production Architecture — BUILD 0.13.0 scaffolding

## Stack decision (highest graphics/performance in browser, proven in DREAMFALL)
**pnpm monorepo · TypeScript strict · Vite 7 · React 19 (UI shell only) · Three.js 0.180**
- React never renders per-frame game state; simulation/render live outside React.
- Renderer: WebGPU detected at runtime, WebGL2 fallback (`detectRenderer`). Three's WebGPURenderer adoption is a drop-in behind this gate when it exits experimental status for our materials; today WebGL2 path is the shipping path — honest, measured.
- Why not Godot/Unity/Babylon: existing Omni3D + DREAMFALL code, GLB pipeline, PWA/itch/Vercel distribution, and Chris's React/TS stack all carry over. Native wrappers (Electron/Capacitor) package the same build later, DREAMFALL-style.

## Layout
- `apps/dreamworld` — the game. Code-split (three/react chunks), PWA manifest, ACES tone mapping, instanced rail/shards (whole rail = ~4 draw calls in proof scene).
- `apps/dream-engine` — Rail Shooter Studio builder. Edits the exact manifest the game consumes; template-create new games; import/export JSON; budget gates enforced live.
- `packages/engine-core` — framework-agnostic: FixedLoop (60Hz deterministic sim, spiral guard), PerfGovernor (p95 frame-time quality stepping w/ hysteresis), Quality tiers, EventBus, versioned SaveStore+migrations, per-level asset manifest streaming, unified input detection, WebAudio buses with dialogue ducking.
- `packages/game-schema` — GameProject manifest + validator + Dreamworld canon data (4 worlds/nights, Kart Works parts, budgets). Single source of truth shared by game AND builder — they can never drift.

## Performance budgets (enforced in validator + CI audit, not aspirations)
≤250 draw calls · ≤900k triangles · ≤128MB textures · ≤20MB initial load (stream per level) · 60fps target · total JS <2.5MB, biggest chunk <1.2MB, index.html <100KB (the 31MB base64 single-file era is over).
Mobile-first: touch starts Low/Medium by cores/memory, governor steps down before it stutters.

## Asset pipeline (next phase)
GLB + Draco/meshopt compression, KTX2/Basis textures, per-level manifest entries (`assetsForLevel`), CDN hosting with immutable hashed filenames, LODs + instancing for repeat enemies/props. No base64 embedding. xFactor rider GLB replaces capsule placeholder; kart parts become GLB swaps keyed by manifest part id.

## Canon lock
Player builds the kart in Kart Works; xFactor rides it. Waking-world/Chris tie hinted only, no spoilers. Validator rejects projects that break `playerBuildsKart`.
