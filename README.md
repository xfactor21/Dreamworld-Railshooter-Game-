# xFactor in Dreamworld (Vite + React)

`npm install && npm run dev` — or `npm run build` for a single playable `dist/index.html`.

**Story mode:** Chris sleeps; Ego (his alter ego) wakes at the bottom of the Dreamworld and builds a cart to ride the old dream-rail up four layers. Each night: narration -> quest segment (find parts) -> garage -> rail ride + boss -> upgrade -> next night. Free play (mirror hallway) is still there.

- `src/App.jsx` is the game (screens, HUD, settings, story flow). `src/engine/` is the Omni3D engine (v2.0).
- Campaign + quests + narration: `src/engine/presets/dreamworld.campaign.js`; rail commentary: `dreamworld.story.js`; worlds/enemies/bosses/rules: `dreamworld.js`.
- Voice clips and cutscenes: see `docs/PRODUCTION.md` in the engine package (clip names are stable). Set `window.OMNI_AUDIO_BASE` to play `<clip>.mp3`; put a video URL in a cutscene's `src` to play it.
- Saves to localStorage (`xf-dreamworld-save`).
- Real audio: put files in `public/audio/` and uncomment the two `window.OMNI_*` lines in index.html (`theme.wav` plays on loop; `<clip>.mp3` voice lines).

- Build number: **v0.01** (shown on the landing screen and in Settings). File names: `xFactor-in-Dreamworld_vX.XX_keyword_Mon-DD`.
- Voice files: see `src/engine/../tools` in the engine repo (`split_voice.py`) to cut generated files into named clips.
