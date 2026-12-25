# Dreamworld 0.16.0 — The Queen's Crooked Court
- Level renamed (was Night 1 — Wonderland Burrow): **Night 1 — The Queen's Crooked Court**, Dreamworld's own Wonderland.
- Controller everywhere, Halo default layout: RT fire, LT zoom/precision aim, RB melee, LB equipment/boost, Y switch aim mode, X reload, A jump/menu-confirm, B back, LS move + click sprint, RS aim reticle, dpad menus, Start pause; hub/Nightmare Town/Hall stick-orbit xFactor. Touch/mouse unchanged.
- xFactor B2 .04 (best recent model) in rail gameplay, hub, Nightmare Town and Hall of Mirrors, with Weapon_Idle/Fire/WallLean/Victory clips, launcher on WeaponSocket_R, .04 launcher/star/impact SFX.
- Weapon progression: tier 1 Single Star (slow, 18dmg/950ms) -> tier 2 Star Slinger -> tier 3 Proto-Launcher -> tier 4 X-Shuriken Launcher (DREAMFALL canon 47/380ms/mag12), upgrading each Night cleared; launcher model scales up with tier.
- All DREAMFALL Wonderland enemies: Card Knights (Sentry/Spades/Hearts), Neon Royal Teapot (growing tiers), Cheshire, Mad Hatter, Phantom Trickster, extra-giant Red Queen (scale 7, ~28u, guards the track exit and opposes riders leaving her realm).
- Alice in her cage floats noticeable in the background the whole level — non-interactable DREAMFALL foreshadowing; she is not an objective here.
- Graphics: meshopt/WebP optimized models (6.1MB total), shadows, ACES, existing sky/islands/arches/rail pass.
- Assets ship .gz.b64 + tools/decode-assets.mjs at build (binary cannot snapshot-push).
Honest limits: March Hare has no model (Hatter summon referenced in DREAMFALL only); Nights 2-4 are data, only Night 1 playable, so tiers 2-4 unlock as nights clear / future nights land; controller + two-phone coop need Chris device verdict.
