import React, { useState, useEffect, useRef } from 'react';
import { Play, Zap, AlertTriangle, ArrowLeft, Award, Compass, Settings as SettingsIcon, Skull } from 'lucide-react';
import { Omni3DEngine, MirrorHub, QuestScene, buildXFactorRig, applyUpgrades, resolveConfig, UPGRADES, ABILITIES, VERSION as ENGINE_VERSION } from './engine/index.js';
import { MenuParallax } from './engine/menuParallax.js';
import wordmarkB64 from './assets/wordmark.png.b64?raw';
import themeB64 from './assets/dreamworld-theme-105s.mp3.b64?raw';
import hubB64 from './assets/dreamworld-hub-ghostx.mp3.b64?raw';
import splashChrisB64 from './assets/splash-chris.png.b64?raw';
import splashEgoB64 from './assets/splash-ego.png.b64?raw';
import splashSplitB64 from './assets/splash-split.png.b64?raw';
import splashWmChrisB64 from './assets/splash-wm-chris.png.b64?raw';
import splashWmEgoB64 from './assets/splash-wm-ego.png.b64?raw';
import splashWmXfB64 from './assets/splash-wm-xf.png.b64?raw';
import splashWmInDwB64 from './assets/splash-wm-indw.png.b64?raw';
import splashWmTapB64 from './assets/splash-wm-tap.png.b64?raw';
import splashWmBylineB64 from './assets/splash-wm-byline.png.b64?raw';
import splashBoltBigB64 from './assets/splash-bolt-big.png.b64?raw';
import splashBoltBig2B64 from './assets/splash-bolt-big2.png.b64?raw';
import splashBoltS1B64 from './assets/splash-bolt-s1.png.b64?raw';
import splashBoltS2B64 from './assets/splash-bolt-s2.png.b64?raw';
import splashBoltS3B64 from './assets/splash-bolt-s3.png.b64?raw';
import splashBoltS4B64 from './assets/splash-bolt-s4.png.b64?raw';
import { VOICE_CLIPS } from './engine/voiceClips.js';
import { loadDev, saveDev, DEV_SPEEDS, DEV_TAP_COUNT, DEV_TAP_WINDOW_MS } from './engine/devmode.js';
import { loadDifficulty, saveDifficulty, DIFFICULTIES, DIFFICULTY_IDS } from './engine/difficulty.js';
import { SandboxScene, loadSandboxDev, saveSandboxDev } from './engine/sandbox.js';
import { CUSTOM_PARTS, STAGE_NAMES, cartStage, equippedForStage } from './engine/cartCustom.js';
import { preloadGrinningHatPhantom } from './engine/grinningHatPhantom.js';

// Menu wordmark: Chris's "xFactor in Dreamworld" art, white-keyed to transparent
// (flood-fill + counters, 1px choke, 0.6 blur) with the grey letter fill lifted
// to light gunmetal so it reads on the dark menu — the pink/purple lightning
// is untouched. Embedded as base64 (same mechanism as the xFactor GLB) so the
// single-file build carries it.
const WORDMARK_SRC = 'data:image/png;base64,' + wordmarkB64;

// Title theme: Chris's Dreamworld theme song, trimmed to the first 1:45 only
// (his words: "only use up to the first minute and 45 seconds, the rest
// wasn't done well") and limited to ~-1 dB peak so it never clips. Embedded
// as base64 (same mechanism as the wordmark/stills/GLB) so the single-file
// build carries it. Served to the useMusic hook as a Blob URL — data URIs
// are flaky for audio in some browsers; a Blob URL plays everywhere.
// Format is MP3, not the source M4A: this sandbox's Chromium build has no AAC
// decoder (the original M4A fails there with DEMUXER_ERROR_NO_SUPPORTED_STREAMS),
// and MP3 plays in every browser including Safari — verified playing here.
// The M4A trim is kept as the promo master in media/dreamworld-promo/.
const THEME_URL = (() => {
  try {
    const bin = atob(themeB64.trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  } catch { return ''; }
})();
if (typeof window !== 'undefined' && THEME_URL) window.OMNI_MUSIC = { ...(window.OMNI_MUSIC || {}), theme: THEME_URL };

// Hub music: Chris's Heavy Beats "ghost X-mode" version of the Dreamworld
// theme — a creepy, distorted take on the song he already knows, made by
// him in Heavy Beats for the hub (where you build the cart). Used as
// delivered, no trim or re-processing; converted from his 70 MB WAV to
// 96k stereo MP3 for embedding (same mechanism as the theme/stills/GLB).
// Served as a Blob URL like the theme. The track itself is 243.8s.
const HUB_GHOSTX_URL = (() => {
  try {
    const bin = atob(hubB64.trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  } catch { return ''; }
})();
if (typeof window !== 'undefined' && HUB_GHOSTX_URL) window.OMNI_MUSIC = { ...(window.OMNI_MUSIC || {}), hubGhostX: HUB_GHOSTX_URL };

// Splash images (BUILD 0.10): Chris's 3 keyed character images (v4 keying,
// splash-draft-v6) + his official wordmark images (Dec 6, keyed to
// transparent; Chris/Ego inverted to white letters with their cyan/pink
// glow kept) + the new hot-pink lightning bolts (4 distinct small, 2 bold
// big, generated to match the xFactor cracked style), all embedded as
// base64 (same mechanism as the wordmark/stills/GLB) so the single-file
// build carries them. The v3 splash videos are no longer imported (their
// .b64 files stay in src/assets as history, but Vite only bundles imported
// assets, so they drop out of dist/). The old text-rendered wordmark layers
// (wm-xfactor/in/dreamworld) and the old single small bolt are no longer
// imported either (superseded by the official wordmarks).
const SPLASH_IMG = {
  chris: 'data:image/png;base64,' + splashChrisB64,
  ego: 'data:image/png;base64,' + splashEgoB64,
  split: 'data:image/png;base64,' + splashSplitB64,
  wmChris: 'data:image/png;base64,' + splashWmChrisB64,
  wmEgo: 'data:image/png;base64,' + splashWmEgoB64,
  wmXf: 'data:image/png;base64,' + splashWmXfB64,
  wmInDw: 'data:image/png;base64,' + splashWmInDwB64,
  wmTap: 'data:image/png;base64,' + splashWmTapB64,
  byline: 'data:image/png;base64,' + splashWmBylineB64,
  boltBig: 'data:image/png;base64,' + splashBoltBigB64,
  boltBig2: 'data:image/png;base64,' + splashBoltBig2B64,
  boltS1: 'data:image/png;base64,' + splashBoltS1B64,
  boltS2: 'data:image/png;base64,' + splashBoltS2B64,
  boltS3: 'data:image/png;base64,' + splashBoltS3B64,
  boltS4: 'data:image/png;base64,' + splashBoltS4B64,
};

/** Title-screen background: the procedural 4-layer parallax canvas (z-0) behind
 * the menu UI. The zoom/fade of the start transition is CSS on this wrapper —
 * the canvas keeps animating underneath for the whole transition. */
function MenuParallaxBg({ leaving }) {
  const canvasRef = useRef(null);
  const reducedRef = useRef(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const px = new MenuParallax(canvasRef.current);
    px.start();
    const onMove = (e) => px.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); px.stop(); };
  }, []);
  const reduced = reducedRef.current;
  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none" style={{
      transform: leaving && !reduced ? 'scale(1.35)' : 'scale(1)',
      opacity: leaving ? 0 : 1,
      transition: leaving ? 'transform 3s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 1.8s ease-in 0.9s' : 'none',
    }}>
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
    </div>
  );
}

/** Splash screen (BUILD 0.10): the in-code animated intro, FIRST screen
 * before the title. Chris's direction (Dec 6, verbatim): "make the
 * characters a bit bigger, and move down maybe. And really the bottoms of
 * the character need to start fading to black at some point so it doesn't
 * just look like they cut off like they do, but rather fade. So as the
 * character fades in, the name should too (Chris in the upper left side,
 * ego upper right but a bit lower than Chris was. Then xFactor in the
 * middle of the upper section). Now I also think you should include those
 * little lightnings throughout the video, make them different and not
 * repetitive. So Chris fade in and out, ego fade in and out, lightning
 * throughout, but at that black screen you need to create an actual
 * animated lighting branch with one bolt that goes all the way down and
 * right through the middle so right when it does that xFactor appears
 * whole the bolt is still there and when the lightning is gone, that bold
 * is still splitting their faces. So make the lightings (small random ones
 * and big ones+bold) match the xfactor image color and style exactly. And
 * when the lightning is gone and that's when the xFactor title appears
 * over him in the middle, and then the character fades to Black with
 * X Factor where it is and in Dreamworld appearing right under it."
 *
 * Uses his official wordmark images (Dec 6): Chris (white letters, cyan
 * glow) upper-left, Ego (white letters, pink glow) upper-right a bit
 * lower, xFactor (hot pink cracked) directly above the split face's head,
 * then "in Dreamworld" under it — the two lockup slices stack to
 * reproduce the official "xFactor in Dreamworld" lockup, centred in the
 * middle of the screen. Characters are bigger and centred (a touch below
 * middle — higher than 0.10's bottom-anchored figures), with a gradient
 * mask fading their bottoms to black so they never look cut off. The
 * split face sits lower, its head just below middle, so xFactor lands
 * directly above it. Lightning is hot pink throughout (small random
 * flickers in distinct shapes/positions, plus bold big ones), matching
 * the xFactor image's cracked pink style. At the main strike, extra
 * branches fan out and fill the sky. The bolt fades away completely
 * once the split face is in — the split is built into the face image,
 * so no bolt seam is left over.
 *
 * Beats (seconds, pitch black throughout; faster than 0.10, done ~13.4s):
 *   Chris + CHRIS wordmark:  fade in 0.6-1.3, hold, out 2.7-3.4
 *   Ego + EGO wordmark:      fade in 3.6-4.3, hold, out 5.6-6.3
 *   Lightning flickers:      small bolts 1.7, 2.2, 2.8 (Chris) /
 *                            4.6, 5.0, 5.4 (Ego), bold bolt 5.9, then
 *                            10.0, 10.8 while the split face holds
 *   Black screen:            6.3-6.9
 *   Main strike:             one bold bolt draws down the middle
 *                            6.9-7.25 plus branches fanning out to fill
 *                            the sky, pink flash peaks ~7.4; the bolt
 *                            fades away completely by 9.0 (no seam left)
 *   Split (xFactor):         fades in 7.5-8.2 as the flash dies, out
 *                            11.0-11.7
 *   Title lockup:            "xFactor" 9.2-9.9 directly above the head,
 *                            "in Dreamworld" 11.7-12.4 under it as the
 *                            face fades, "by Planet X" 12.7-13.4 under
 *                            that (about a second after "in Dreamworld"),
 *                            "tap to continue" 12.7-13.4, then holds.
 *                            Lockup centred in the middle.
 * Tap anywhere fades out (~0.6s) to the title screen; that tap is the user
 * gesture that unlocks audio, so the theme starts when the title appears
 * (same as the old video splash). It never auto-advances: after 13.4s it
 * holds on the lockup + a gently pulsing "tap to continue".
 * Test hooks (harness only): window.__splashSeek(seconds) jumps the
 * sequence to any beat and pauses the clock there;
 * window.__splashResume() restarts real-time playback;
 * window.__splashT() reads the clock. */
const SPLASH_FADE = (t, a, b, c, d) => {
  if (t < a || t >= d) return 0;
  if (t < b) return (t - a) / (b - a);
  if (t < c) return 1;
  return 1 - (t - c) / (d - c);
};
function SplashScreen({ onDone }) {
  const [isPortrait, setIsPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth);
  const [fading, setFading] = useState(false);
  const [t, setT] = useState(0);
  const timerRef = useRef(null);
  const t0Ref = useRef(typeof performance !== 'undefined' ? performance.now() : 0);
  useEffect(() => {
    const onResize = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    let raf;
    let last = -1;
    // Pause support (harness only): when pausedAt is not null the clock is
    // frozen at that beat, so the harness can probe/screenshot at leisure.
    // __splashSeek pauses; __splashResume restarts real-time playback.
    let pausedAt = null;
    const clock = () => (pausedAt !== null ? pausedAt : (performance.now() - t0Ref.current) / 1000);
    const tick = (now) => {
      const s = pausedAt !== null ? pausedAt : (now - t0Ref.current) / 1000;
      // ~30fps state updates; the 0.1s CSS opacity transitions smooth it.
      if (s - last > 0.033) { last = s; setT(s); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.__splashSeek = (s) => { pausedAt = s; last = s; setT(s); };
    window.__splashResume = () => {
      if (pausedAt !== null) { t0Ref.current = performance.now() - pausedAt * 1000; pausedAt = null; }
    };
    window.__splashT = () => clock();
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      cancelAnimationFrame(raf);
      delete window.__splashSeek;
      delete window.__splashResume;
      delete window.__splashT;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  const done = () => {
    if (fading) return;
    setFading(true);
    timerRef.current = setTimeout(onDone, 600);
  };
  // Character push-in: scale 1.00 -> 1.04 across the hold.
  const pushIn = (t0, t1) => 1 + 0.04 * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  // Bottom fade: the busts run to the bottom edge of their image, so a
  // gradient mask fades their lower third to black instead of a hard cut.
  const fadeMask = {
    WebkitMaskImage: 'linear-gradient(to bottom, #000 58%, transparent 96%)',
    maskImage: 'linear-gradient(to bottom, #000 58%, transparent 96%)',
  };
  const charStyle = (op, scale) => ({
    opacity: op, transform: `scale(${scale})`,
    transition: 'opacity 0.1s linear, transform 0.1s linear',
    height: isPortrait ? undefined : '84vh', width: isPortrait ? '94vw' : undefined,
    maxHeight: '86vh', maxWidth: '94vw', objectFit: 'contain',
    ...fadeMask,
  });
  const wmStyle = (op, w) => ({
    opacity: op, transition: 'opacity 0.1s linear',
    width: w, maxWidth: '86vw', height: 'auto',
  });
  // Chris beat (wordmark fades in with him, upper-left, not at the top).
  const oChris = SPLASH_FADE(t, 0.6, 1.3, 2.7, 3.4);
  const oWmChris = SPLASH_FADE(t, 0.8, 1.4, 2.7, 3.4);
  // Ego beat (wordmark fades in with him, upper-right a bit lower).
  const oEgo = SPLASH_FADE(t, 3.6, 4.3, 5.6, 6.3);
  const oWmEgo = SPLASH_FADE(t, 3.8, 4.4, 5.6, 6.3);
  // Lightning flickers throughout: distinct shapes, positions, rotations.
  const oF8 = SPLASH_FADE(t, 1.7, 1.78, 1.9, 2.02);   // small, Chris beat
  const oF1 = SPLASH_FADE(t, 2.2, 2.28, 2.4, 2.52);   // small, Chris beat
  const oF2 = SPLASH_FADE(t, 2.8, 2.88, 3.0, 3.12);   // small, Chris beat
  const oF9 = SPLASH_FADE(t, 4.6, 4.68, 4.8, 4.92);   // small, Ego beat
  const oF3 = SPLASH_FADE(t, 5.0, 5.08, 5.2, 5.32);   // small, Ego beat
  const oF4 = SPLASH_FADE(t, 5.4, 5.48, 5.6, 5.72);   // small, Ego beat
  const oF5 = SPLASH_FADE(t, 5.9, 5.97, 6.08, 6.22);  // BOLD, Ego beat
  const oF6 = SPLASH_FADE(t, 10.0, 10.08, 10.2, 10.32); // small, face hold
  const oF7 = SPLASH_FADE(t, 10.8, 10.88, 11.0, 11.12); // small, face hold
  // Main strike: one bold bolt draws down the middle of the black screen,
  // with branches fanning out to fill the sky. The bolt fades away
  // completely once the split face is in — the split is built into the
  // face image, so no bolt seam is left over.
  const boltDraw = Math.min(1, Math.max(0.05, (t - 6.9) / 0.35));
  const oBoltMain = t < 6.9 ? 0 : SPLASH_FADE(t, 6.9, 6.98, 8.4, 9.0);
  const oStrikeBranch = t < 6.9 ? 0 : SPLASH_FADE(t, 6.9, 6.97, 7.4, 7.9);
  const oFlash = SPLASH_FADE(t, 7.3, 7.38, 7.45, 7.9) * 0.9;
  // Split face: fades in as the flash dies; holds clean, no bolt over it.
  const oSplit = SPLASH_FADE(t, 7.5, 8.2, 11.0, 11.7);
  // Title lockup: xFactor directly above the head, then in Dreamworld
  // under it as the face fades; the complete lockup sits in the middle.
  const oXf = SPLASH_FADE(t, 9.2, 9.9, Infinity, Infinity);
  const oInDw = SPLASH_FADE(t, 11.7, 12.4, Infinity, Infinity);
  // Byline (BUILD 0.12, Chris Dec 10): "by Planet X" fades in about a
  // second after "in Dreamworld" appears, right under it in the lockup.
  const oByline = SPLASH_FADE(t, 12.7, 13.4, Infinity, Infinity);
  const oTapBase = SPLASH_FADE(t, 12.7, 13.4, Infinity, Infinity);
  const oTap = oTapBase * (t >= 13.4 ? 0.7 + 0.3 * Math.sin((t - 13.4) * 2.4) : 1);
  return (
    <div data-testid="splash" onPointerDown={done} className="absolute inset-0 z-50 bg-black cursor-pointer overflow-hidden" style={{ opacity: fading ? 0 : 1, transition: 'opacity 0.6s ease' }}>
      {/* Characters: bigger, centred a touch below middle (higher than
          0.10's bottom-anchored figures), bottoms fade to black */}
      <div className="absolute inset-0 flex items-center justify-center" style={{ pointerEvents: 'none', transform: 'translateY(4vh)' }}>
        <img data-layer="chris" src={SPLASH_IMG.chris} alt="" draggable={false} style={charStyle(oChris, pushIn(1.3, 2.7))} />
      </div>
      <div className="absolute inset-0 flex items-center justify-center" style={{ pointerEvents: 'none', transform: 'translateY(4vh)' }}>
        <img data-layer="ego" src={SPLASH_IMG.ego} alt="" draggable={false} style={charStyle(oEgo, pushIn(4.3, 5.6))} />
      </div>
      {/* Names fade in with their character: Chris upper-left, Ego
          upper-right a bit lower than Chris's — neither at the top. */}
      <img data-layer="wm-chris" src={SPLASH_IMG.wmChris} alt="Chris" draggable={false} className="absolute" style={{ ...wmStyle(oWmChris, 'min(30vw, 320px)'), top: '13vh', left: '4vw' }} />
      <img data-layer="wm-ego" src={SPLASH_IMG.wmEgo} alt="Ego" draggable={false} className="absolute" style={{ ...wmStyle(oWmEgo, 'min(26vw, 280px)'), top: '17vh', right: '4vw' }} />
      {/* Lightning flickers throughout (hot pink, distinct shapes) */}
      <img data-layer="bolt-f8" src={SPLASH_IMG.boltS3} alt="" draggable={false} className="absolute" style={{ opacity: oF8, transition: 'opacity 0.08s linear', right: '14%', top: '10%', width: '11vw', maxWidth: 130, transform: 'scaleX(-1) rotate(-14deg)' }} />
      <img data-layer="bolt-f1" src={SPLASH_IMG.boltS1} alt="" draggable={false} className="absolute" style={{ opacity: oF1, transition: 'opacity 0.08s linear', left: '10%', top: '16%', width: '11vw', maxWidth: 130, transform: 'rotate(-12deg)' }} />
      <img data-layer="bolt-f2" src={SPLASH_IMG.boltS2} alt="" draggable={false} className="absolute" style={{ opacity: oF2, transition: 'opacity 0.08s linear', right: '8%', top: '22%', width: '12vw', maxWidth: 140, transform: 'rotate(10deg)' }} />
      <img data-layer="bolt-f9" src={SPLASH_IMG.boltS1} alt="" draggable={false} className="absolute" style={{ opacity: oF9, transition: 'opacity 0.08s linear', left: '12%', top: '8%', width: '11vw', maxWidth: 130, transform: 'scaleX(-1) rotate(16deg)' }} />
      <img data-layer="bolt-f3" src={SPLASH_IMG.boltS3} alt="" draggable={false} className="absolute" style={{ opacity: oF3, transition: 'opacity 0.08s linear', right: '12%', top: '28%', width: '11vw', maxWidth: 130, transform: 'rotate(-8deg)' }} />
      <img data-layer="bolt-f4" src={SPLASH_IMG.boltS4} alt="" draggable={false} className="absolute" style={{ opacity: oF4, transition: 'opacity 0.08s linear', left: '6%', top: '32%', width: '12vw', maxWidth: 140, transform: 'rotate(14deg)' }} />
      <img data-layer="bolt-f5" src={SPLASH_IMG.boltBig2} alt="" draggable={false} className="absolute" style={{ opacity: oF5, transition: 'opacity 0.08s linear', right: '16%', top: '4vh', width: 'min(18vw, 180px)', transform: 'rotate(6deg)' }} />
      <img data-layer="bolt-f6" src={SPLASH_IMG.boltS2} alt="" draggable={false} className="absolute" style={{ opacity: oF6, transition: 'opacity 0.08s linear', left: '68%', top: '12%', width: '10vw', maxWidth: 120, transform: 'scaleX(-1) rotate(-16deg)' }} />
      <img data-layer="bolt-f7" src={SPLASH_IMG.boltS4} alt="" draggable={false} className="absolute" style={{ opacity: oF7, transition: 'opacity 0.08s linear', right: '70%', top: '18%', width: '10vw', maxWidth: 120, transform: 'scaleX(-1) rotate(6deg)' }} />
      {/* Main strike: one bold bolt all the way down the middle, plus
          branches fanning out to fill the sky */}
      <img data-layer="bolt-main" src={SPLASH_IMG.boltBig} alt="" draggable={false} className="absolute" style={{ opacity: oBoltMain, transition: 'opacity 0.08s linear', left: '50%', top: 0, height: '100%', width: 'auto', maxWidth: '36vw', objectFit: 'contain', transform: `translateX(-50%) scaleY(${boltDraw})`, transformOrigin: 'top center' }} />
      <img data-layer="bolt-strike-l" src={SPLASH_IMG.boltBig2} alt="" draggable={false} className="absolute" style={{ opacity: oStrikeBranch, transition: 'opacity 0.08s linear', left: '20%', top: 0, height: '72%', width: 'auto', maxWidth: '30vw', objectFit: 'contain', transform: 'translateX(-50%) rotate(-18deg)', transformOrigin: 'top center' }} />
      <img data-layer="bolt-strike-r" src={SPLASH_IMG.boltS2} alt="" draggable={false} className="absolute" style={{ opacity: oStrikeBranch, transition: 'opacity 0.08s linear', left: '80%', top: '4%', height: '62%', width: 'auto', maxWidth: '26vw', objectFit: 'contain', transform: 'translateX(-50%) scaleX(-1) rotate(-16deg)', transformOrigin: 'top center' }} />
      <img data-layer="bolt-strike-fl" src={SPLASH_IMG.boltS3} alt="" draggable={false} className="absolute" style={{ opacity: oStrikeBranch, transition: 'opacity 0.08s linear', left: '4%', top: '10%', width: '15vw', maxWidth: 150, transform: 'rotate(-28deg)' }} />
      <img data-layer="bolt-strike-fr" src={SPLASH_IMG.boltS4} alt="" draggable={false} className="absolute" style={{ opacity: oStrikeBranch, transition: 'opacity 0.08s linear', right: '3%', top: '14%', width: '15vw', maxWidth: 150, transform: 'scaleX(-1) rotate(-24deg)' }} />
      {/* Pink flash at the strike (hot pink, matching the xFactor style) */}
      <div data-layer="flash" className="absolute inset-0" style={{ opacity: oFlash, transition: 'opacity 0.08s linear', background: 'radial-gradient(circle at 50% 40%, rgba(255,240,248,0.95), rgba(255,46,154,0.55) 45%, rgba(255,46,154,0) 75%)' }} />
      {/* Split face: sits lower, head just below middle, so xFactor lands
          directly above it and the lockup ends up centred. Fades in as
          the flash dies; holds clean — no bolt over it (the split is
          built into the face image). */}
      <div className="absolute inset-x-0 flex justify-center" style={{ top: '46vh', pointerEvents: 'none' }}>
        <img data-layer="split" src={SPLASH_IMG.split} alt="" draggable={false} style={{ ...charStyle(oSplit, 1), filter: 'drop-shadow(0 0 18px rgba(255,46,154,0.5))' }} />
      </div>
      {/* Title lockup (official slices): xFactor directly above the
          head, then "in Dreamworld" right under it as the face fades;
          the complete lockup sits in the middle of the screen */}
      <div className="absolute left-1/2 flex flex-col items-center" style={{ top: '38vh', transform: 'translateX(-50%)', pointerEvents: 'none' }}>
        <img data-layer="wm-xfactor" src={SPLASH_IMG.wmXf} alt="xFactor" draggable={false} style={{ ...wmStyle(oXf, 'min(52vw, 460px)') }} />
        <img data-layer="wm-indreamworld" src={SPLASH_IMG.wmInDw} alt="in Dreamworld" draggable={false} style={{ ...wmStyle(oInDw, 'min(52vw, 460px)'), marginTop: '0.6vh' }} />
        <img data-layer="wm-byline" src={SPLASH_IMG.byline} alt="by Planet X" draggable={false} style={{ ...wmStyle(oByline, 'min(30vw, 260px)'), marginTop: '0.8vh' }} />
      </div>
      {/* Tap to continue, bottom-centred */}
      <div className="absolute inset-x-0 flex justify-center" style={{ bottom: '6vh', pointerEvents: 'none' }}>
        <img data-layer="wm-tap" src={SPLASH_IMG.wmTap} alt="tap to continue" draggable={false} style={{ ...wmStyle(oTap, 'min(38vw, 260px)') }} />
      </div>
    </div>
  );
}

const BUILD = '0.12'; // product build number: must match file names, the Notion Status Snapshot and Products > Version
// Preload the xFactor GLB character at app launch so the quest hub can
// hot-swap from the stand-in the moment the rig is ready. One-shot promise:
// it is cleared once a rig is consumed or disposed, because a rig's
// geometries die with its scene — the next quest visit builds a fresh rig.
let xfactorRigPromise = null;
function getXFactorRig() {
  if (!xfactorRigPromise) xfactorRigPromise = buildXFactorRig({ height: 2.3 }).catch(() => null);
  return xfactorRigPromise;
}
getXFactorRig();
// Preload Chris's Grinning Hat Phantom GLB at app launch (BUILD 0.07) so the
// CHESHIRE CAT build can serve the imported model the moment a run starts.
// If it has not finished by the first spawn, that enemy falls back to the
// procedural face for that run only.
preloadGrinningHatPhantom();
import { DREAMWORLD, NIGHTS, PROLOGUE, ENDING, SPEAKERS } from './engine/presets/dreamworld.js';

const WORLDS = DREAMWORLD.worlds;
const MODES = ['RAIL_SPLINE', 'FREE_ROAM_FPS', 'SIX_DOF_FLIGHT'];
const INIT_HUD = { coins: 0, combo: 1, health: 100, maxHealth: 100, empCharge: 100, kills: 0, shotsFired: 0, shotsHit: 0, fps: 60, mode: 'RAIL_SPLINE', progressPct: 0, combatAlert: null, damageFlash: false, bossState: null, hitDir: null, threats: [], hint: null, introFade: 1, outroFade: 0, neon: false };
const HUB_PROMPT = 'USE JOYSTICK OR TAP ANY MIRROR TO WALK UP & BE SUCKED IN';

// Bigger, ref-driven joystick: the knob moves by direct DOM style (no React
// re-render per pointermove, so there is no input lag), a small deadzone kills
// drift, and a 56px throw gives fine directional control in the 3D hub.
const STICK_R = 56;
function Joystick({ onChange }) {
  const knobRef = useRef(null);
  const baseRef = useRef(null);
  const upd = (e) => {
    const base = baseRef.current; if (!base) return;
    const r = base.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const cl = Math.min(d, STICK_R);
    const nx = (Math.cos(a) * cl) / STICK_R, ny = (Math.sin(a) * cl) / STICK_R;
    if (knobRef.current) knobRef.current.style.transform = `translate(${Math.cos(a) * cl}px, ${Math.sin(a) * cl}px)`;
    // Deadzone 0.12, then a smooth ramp to full deflection at the rim.
    const m = Math.hypot(nx, ny);
    if (m < 0.12) { onChange(0, 0); return; }
    const s = Math.min(1, (m - 0.12) / 0.88) / m;
    onChange(nx * s, -ny * s);
  };
  const end = () => { if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)'; onChange(0, 0); };
  return (
    <div ref={baseRef}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); upd(e); }}
      onPointerMove={(e) => { if (e.buttons) upd(e); }}
      onPointerUp={end} onPointerCancel={end}
      className="relative w-36 h-36 rounded-full bg-[#0e041d]/85 border-2 border-[#00f3ff]/50 flex items-center justify-center touch-none shadow-[0_0_25px_rgba(0,243,255,0.25)]"
    >
      <div ref={knobRef} className="w-14 h-14 rounded-full g-knob pointer-events-none" />
    </div>
  );
}

/** Radar minimap for the Nightmare Town sandbox: town roads, outer track
 * ring, portal markers, part markers (found = dim), and Ego's live
 * position/heading. Drawn from the sandbox HUD state (~10Hz). */
function SandboxRadar({ hud }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || !hud) return;
    const x = cv.getContext('2d'); if (!x) return;
    const S = 148, C = S / 2, k = S / 430; // world ±200m -> 148px
    const px = (wx) => C + wx * k, py = (wz) => C + wz * k;
    x.clearRect(0, 0, S, S);
    x.fillStyle = 'rgba(13,6,24,0.85)'; x.beginPath(); x.arc(C, C, C - 1, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#19e3e3'; x.lineWidth = 3; x.beginPath(); x.arc(C, C, 185 * k, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#ff2e9a'; x.lineWidth = 1; x.strokeRect(px(-85), py(-85), 170 * k, 170 * k);
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(px(0), py(-85)); x.lineTo(px(0), py(85)); x.moveTo(px(-85), py(0)); x.lineTo(px(85), py(0)); x.stroke();
    (hud.portals || []).forEach((p) => { x.fillStyle = p.color; x.beginPath(); x.arc(px(p.x), py(p.z), 4, 0, Math.PI * 2); x.fill(); });
    (hud.parts || []).forEach((p) => { x.fillStyle = p.found ? 'rgba(255,46,154,0.25)' : '#ff2e9a'; x.beginPath(); x.arc(px(p.x), py(p.z), p.found ? 2.5 : 3.5, 0, Math.PI * 2); x.fill(); });
    // Cart arrow (heading h: forward = (sin h, cos h) in world x,z).
    const cx = px(hud.x), cy = py(hud.z), a = Math.atan2(Math.sin(hud.heading), -Math.cos(hud.heading));
    x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#ffffff';
    x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(-5, 5); x.closePath(); x.fill(); x.restore();
  }, [hud]);
  return <canvas ref={canvasRef} width={148} height={148} className="rounded-full border border-[#ff2e9a]/50 bg-[#0d0618]/85" />;
}

/** Title music: the theme song (window.OMNI_MUSIC.theme, set above from the
 * embedded 105s trim). TITLE ONLY — the hook is only ever called with a key
 * on the landing screen; every other screen passes null and plays nothing.
 * There is deliberately NO fallback to theme for other keys: the title song
 * must never leak into gameplay or cutscenes. (Per-world tracks get their
 * own OMNI_MUSIC keys when they land.) Attempts play on mount; browsers block
 * autoplay with sound until a user gesture, so it also starts on the first
 * pointerdown. Fades in over 3s to 0.55; fades out over 0.6s when the screen
 * changes or mute flips. Fades run on a 50ms interval, NOT requestAnimationFrame:
 * rAF is tied to frame production and stalls on a frame-starved renderer
 * (SwiftShader desktop ran ~1fps — the fade never advanced), while the
 * interval tracks wall-clock time. The live Audio element is exposed as
 * window.__dreamworldThemeAudio for debugging. */
function useMusic(key, muted) {
  useEffect(() => {
    const m = typeof window !== 'undefined' && window.OMNI_MUSIC; if (!m || muted || !key) return;
    const src = m[key]; if (!src) return;
    const a = new Audio(src); a.loop = true; a.volume = 0; let started = false; let fadeIv = null;
    if (typeof window !== 'undefined') window.__dreamworldThemeAudio = a;
    const go = () => { if (started) return; a.play().then(() => { started = true; const t0 = performance.now(); fadeIv = setInterval(() => { a.volume = Math.min(0.55, ((performance.now() - t0) / 3000) * 0.55); if (a.volume >= 0.55) { clearInterval(fadeIv); fadeIv = null; } }, 50); }).catch(() => { /* autoplay blocked until a gesture — the pointerdown listener retries */ }); };
    go(); window.addEventListener('pointerdown', go, { once: true });
    return () => {
      if (fadeIv) { clearInterval(fadeIv); fadeIv = null; }
      window.removeEventListener('pointerdown', go);
      if (typeof window !== 'undefined') window.__dreamworldThemeAudio = null;
      // Fade out fast instead of a hard cut — the start transition runs 3s.
      if (a.paused) { a.pause(); return; }
      const v0 = a.volume, t0 = performance.now();
      const iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 600); a.volume = Math.max(0, v0 * (1 - k)); if (k >= 1) { clearInterval(iv); a.pause(); } }, 50);
    };
  }, [key, muted]);
}

/** Quest-hub background: the ghost X-mode theme (window.OMNI_MUSIC.hubGhostX).
 * HUB ONLY — the hook is only ever called with active=true on the quest
 * screen; every other screen passes false and plays nothing, so it never
 * overlaps the title theme or the cutscene narration. Each entry starts at
 * a RANDOM offset (never the beginning twice in a row, never in the last
 * 10s), fades in over ~2.5s to 0.30 (background, not loud — the title theme
 * runs 0.55), and when the track ends it fades out over ~2s and restarts
 * from a NEW random offset. Leaving the hub (or muting) fades it out and
 * stops it. Fades run on a 50ms interval, NOT requestAnimationFrame, like
 * useMusic. The live Audio element is exposed as
 * window.__dreamworldHubAudio for debugging. */
function useHubMusic(active, muted) {
  useEffect(() => {
    const m = typeof window !== 'undefined' && window.OMNI_MUSIC; if (!m || !active || muted) return;
    const src = m.hubGhostX; if (!src) return;
    const a = new Audio(src); a.loop = false; a.volume = 0; let fadeIv = null; let dead = false;
    if (typeof window !== 'undefined') window.__dreamworldHubAudio = a;
    const randomOffset = () => {
      const d = a.duration;
      if (!d || !isFinite(d) || d <= 12) return 0;
      return Math.random() * (d - 10); // never starts in the last 10s
    };
    const fadeTo = (target, ms, done) => {
      if (fadeIv) { clearInterval(fadeIv); fadeIv = null; }
      const v0 = a.volume, t0 = performance.now();
      fadeIv = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        a.volume = Math.max(0, Math.min(1, v0 + (target - v0) * k));
        if (k >= 1) { clearInterval(fadeIv); fadeIv = null; if (done) done(); }
      }, 50);
    };
    const startAtRandom = () => {
      if (dead) return;
      a.currentTime = randomOffset();
      a.play().then(() => { if (!dead) fadeTo(0.30, 2500); }).catch(() => { /* autoplay blocked until a gesture — the pointerdown listener retries */ });
    };
    const onEnded = () => { if (dead) return; fadeTo(0, 2000, () => { if (!dead) startAtRandom(); }); };
    a.addEventListener('loadedmetadata', startAtRandom);
    a.addEventListener('ended', onEnded);
    if (a.readyState >= 1) startAtRandom();
    // First-gesture retry (same as the theme): the hub is entered after a
    // tap, but a blocked autoplay still gets a second chance on pointerdown.
    const retry = () => { if (!dead && a.paused && a.volume === 0) startAtRandom(); };
    window.addEventListener('pointerdown', retry);
    return () => {
      dead = true;
      window.removeEventListener('pointerdown', retry);
      a.removeEventListener('loadedmetadata', startAtRandom);
      a.removeEventListener('ended', onEnded);
      if (typeof window !== 'undefined') window.__dreamworldHubAudio = null;
      if (fadeIv) { clearInterval(fadeIv); fadeIv = null; }
      if (a.paused) { a.pause(); return; }
      const v0 = a.volume, t0 = performance.now();
      const iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 600); a.volume = Math.max(0, v0 * (1 - k)); if (k >= 1) { clearInterval(iv); a.pause(); } }, 50);
    };
  }, [active, muted]);
}

/** Typed narration cards (or a cutscene video when a segment's cutscene.src is set). Segments play in order; tap to advance. */
// Live cutscene/narration clip: one Audio at a time, module-level so the
// App mute effect and the Cards unmount cleanup can stop it too.
let currentClipAudio = null;
function stopClipAudio() { if (currentClipAudio) { try { currentClipAudio.pause(); } catch (e) { /* already gone */ } currentClipAudio = null; } }
function Cards({ segments, onDone, playClip, stopClip }) {
  const [si, setSi] = useState(0), [i, setI] = useState(0), [n, setN] = useState(0), [fail, setFail] = useState({});
  // Multi-frame beats (e.g. prologue beat 2's reveal, beat 4's escalation):
  // frames play across the beat's hold duration with 0.4s crossfades, then
  // rest on the last frame until the user taps. Tap/skip behavior is unchanged.
  const [fi, setFi] = useState(0);
  // Slide beats (the n1 outro): the two frames stack as one tall strip and
  // slide DOWN — A exits at the bottom, B slides in from the top — so they
  // read as one long image. A holds 3s (the per-image minimum, same as the
  // crossfade beats), slides ~1.2s, B holds until tap.
  // Per-beat option (b.slide, exactly 2 frames); other multi-frame beats
  // keep their crossfades.
  const [slid, setSlid] = useState(false);
  const seg = segments[si], beats = seg.beats, b = beats[Math.min(i, beats.length - 1)] || { text: '' }, sp = SPEAKERS[b.speaker] || { name: '', color: '#9ca3af' };
  // Frames: plain strings are centered stills; {src, pos} stills carry a
  // portrait focal point (object-position x%). Stills render fit (contain)
  // on every screen so the WHOLE 16:9 image is visible — on portrait the
  // frame letterboxes (black bars top/bottom) instead of cropping the
  // sides, per Chris's playtest (Dec 2): "show it all even though it won't
  // fill the screen." The focal point still positions the contained image.
  const frames = b.img ? (Array.isArray(b.img) ? b.img : [b.img]).map((f) => (typeof f === 'string' ? { src: f, pos: '50' } : f)) : [];
  const isSlide = !!(b.slide && frames.length === 2);
  // Narration sits at the TOP for Chris (and other speakers) and at the
  // BOTTOM for Ego — the P5 dialogue convention — so the text never covers
  // a center-framed subject's face (n1 beat 2's centered text sat over Ego's
  // hood). Applies to every cutscene beat, with or without a still.
  const atTop = b.speaker !== 'ego';
  const nextSeg = () => { if (si < segments.length - 1) { setSi(si + 1); setI(0); } else onDone(); };
  useEffect(() => { setN(0); const id = setInterval(() => setN((x) => Math.min(b.text.length, x + 2)), 28); return () => clearInterval(id); }, [si, i]);
  useEffect(() => {
    setFi(0);
    setSlid(false);
    if (isSlide) { const t = setTimeout(() => setSlid(true), 3000); return () => clearTimeout(t); }
    if (!b.img || !Array.isArray(b.img) || b.img.length <= 1) return;
    // MIN_PER_IMAGE_HOLD: each still holds at least 3s, even if that runs
    // past the narration clip (Chris's playtest, Dec 2: "each image, when
    // they Auto change, to be there at least a few seconds. Even if they
    // extend past the narration"). The beat's total cycle extends as needed;
    // the last frame still rests until tap.
    const MIN_PER_IMAGE_HOLD = 3000;
    const step = Math.max(((b.hold || 3) * 1000) / b.img.length, MIN_PER_IMAGE_HOLD);
    const id = setInterval(() => setFi((x) => Math.min(x + 1, b.img.length - 1)), step);
    return () => clearInterval(id);
  }, [si, i]);
  // S4: speak each card beat through the same voice path as Narrator lines (clip `<cutscene-id>-<beat>`).
  // Silent until the voice files land (no OMNI_AUDIO_BASE) and never over a cutscene video.
  useEffect(() => { if (playClip && seg.cutscene && seg.cutscene.id && !(seg.cutscene.src && !fail[si])) playClip(`${seg.cutscene.id}-${i + 1}`); }, [si, i, fail]);
  // Stop the live clip when the cutscene is skipped/exited (unmount).
  useEffect(() => () => { if (stopClip) stopClip(); }, []);
  const tap = () => { if (n < b.text.length) setN(b.text.length); else if (i < beats.length - 1) setI(i + 1); else nextSeg(); };
  if (seg.cutscene && seg.cutscene.src && !fail[si]) return (
    <div className="absolute inset-0 z-40 bg-black"><video src={seg.cutscene.src} autoPlay playsInline onEnded={nextSeg} onError={() => setFail({ ...fail, [si]: true })} className="w-full h-full object-cover" /><button onClick={nextSeg} className="absolute top-4 right-4 px-3 py-2 rounded-xl bg-black/60 border border-white/30 text-xs font-bold">SKIP ▶▶</button></div>);
  return (
    <div onClick={tap} className="absolute inset-0 z-40 bg-black cursor-pointer">
      {frames.length > 0 && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {isSlide ? (
            // One tall strip, B on top and A below, 200% tall. It starts
            // translated up one frame (A visible) and slides down to 0 (B
            // visible): A exits at the bottom, B enters from the top, with
            // no gap at the join — the two frames read as one long image.
            <div className="absolute left-0 top-0 w-full" style={{ height: '200%', transform: slid ? 'translateY(0)' : 'translateY(-50%)', transition: 'transform 1.2s ease-in-out' }}>
              {[...frames].reverse().map((f, k) => (
                <img key={k} src={f.src} alt="" draggable={false} className="h-1/2 w-full object-contain" style={{ objectPosition: `${f.pos}% center` }} />
              ))}
            </div>
          ) : (
            frames.map((f, k) => (
              <img key={k} src={f.src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" style={{ opacity: k === fi ? 1 : 0, transition: 'opacity 0.4s ease', objectPosition: `${f.pos}% center` }} />
            ))
          )}
          <div className="absolute inset-0 bg-black/35" />
          {/* Stronger scrim behind the narration edge so the text reads over bright parts of the still. */}
          <div className={`absolute inset-x-0 h-64 pointer-events-none ${atTop ? 'top-0 bg-gradient-to-b from-black/70 via-black/30 to-transparent' : 'bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent'}`} />
        </div>
      )}
      <div className={`absolute left-0 right-0 px-8 text-center ${atTop ? 'top-16' : 'bottom-16'}`}>
        {/* Per-beat label side (b.labelSide: 'left'): only the small speaker
            label shifts — the narration text stays centered. Prologue beat 3
            nudges the EGO label left so it clears the small figure standing
            dead-center at the bottom of the frame. */}
        <p className={`text-xs font-black tracking-[0.3em] uppercase mb-4 ${b.labelSide === 'left' ? 'text-left' : ''}`} style={{ color: sp.color, textShadow: '0 1px 8px rgba(0,0,0,0.9)' }}>{sp.name}</p>
        <p className="text-xl leading-relaxed text-gray-100 max-w-md mx-auto min-h-[8rem]" style={{ fontStyle: b.speaker === 'chris' ? 'italic' : 'normal', textShadow: '0 1px 10px rgba(0,0,0,0.95), 0 0 24px rgba(0,0,0,0.8)' }}>{b.text.slice(0, n)}</p>
      </div>
      <p className="absolute bottom-10 left-0 right-0 text-center text-[11px] text-gray-500 tracking-widest">TAP TO CONTINUE</p>
      <button onClick={(e) => { e.stopPropagation(); onDone(); }} className="absolute top-4 right-4 px-3 py-2 rounded-xl bg-white/5 border border-white/20 text-[10px] font-bold">SKIP ▶▶</button>
    </div>);
}

export default function App() {
  const [screen, setScreen] = useState('splash'); // splash | landing | settings | hallway | gameplay | results
  const [level, setLevel] = useState(1);
  const [runId, setRunId] = useState(0);
  const [hud, setHud] = useState(INIT_HUD);
  const [result, setResult] = useState(null);
  const [line, setLine] = useState(null), lineTimer = useRef(null);
  // Prologue cart sequence: quest completion fades the hub to black (set by
  // the QuestScene's 'prologueFade' event) and the garage fades back in from
  // it — the black carries the hub -> garage -> level chain instead of a
  // hard cut. The level itself starts behind its own introFade.
  const [questFade, setQuestFade] = useState(0);
  const [mode, setMode] = useState('free'), [night, setNight] = useState(0), [owned, setOwned] = useState([]), ownedRef = useRef([]);
  const [cards, setCards] = useState(null), [qstate, setQstate] = useState(null), [offer, setOffer] = useState(null), questRef = useRef(null);
  // Save v1 (localStorage 'dreamworld-save-v1'): { version:1, night, owned,
  // pendingOffer?, completed?, bossesBeaten:[worldIds], mirrorsUnlocked:[mirrorIds], furthestNight }
  // night = the next night to play. Mirror N is unlocked iff boss N is beaten.
  const SAVE_KEY = 'dreamworld-save-v1', SAVE_KEY_OLD = 'xf-dreamworld-save';
  const toV1 = (s) => s ? { version: 1, night: s.night ?? 0, owned: s.owned || [], pendingOffer: s.pendingOffer, completed: !!s.completed, bossesBeaten: s.bossesBeaten || [], mirrorsUnlocked: s.mirrorsUnlocked || s.bossesBeaten || [], furthestNight: s.furthestNight ?? s.night ?? 0, mirrorOff: s.mirrorOff || [], mirrorAllOff: !!s.mirrorAllOff, hundred: !!s.hundred, coins: s.coins ?? 0, underglowOn: s.underglowOn ?? (s.owned || []).includes('neon-underglow') } : null;
  const loadSave = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) return toV1(JSON.parse(raw));
      const old = localStorage.getItem(SAVE_KEY_OLD);
      if (old) { const v1 = toV1(JSON.parse(old)); try { localStorage.setItem(SAVE_KEY, JSON.stringify(v1)); } catch (e) { /* ignore */ } return v1; }
    } catch (e) { /* ignore */ }
    return null;
  };
  const [save, setSave] = useState(loadSave);
  const saveRef = useRef(save); saveRef.current = save;
  const mirrorUnlocked = (sv, id) => !!(sv && sv.hundred) || ((sv && (sv.mirrorsUnlocked || sv.bossesBeaten)) || []).includes(id);
  const persist = (n, o, extra = {}, base) => {
    const prev = base || saveRef.current || {};
    const s = { version: 1, night: n, owned: o, bossesBeaten: prev.bossesBeaten || [], mirrorsUnlocked: prev.mirrorsUnlocked || prev.bossesBeaten || [], furthestNight: Math.max(prev.furthestNight ?? prev.night ?? 0, n), mirrorOff: prev.mirrorOff || [], mirrorAllOff: !!prev.mirrorAllOff, hundred: !!prev.hundred, coins: prev.coins ?? 0, underglowOn: prev.underglowOn ?? false, ...extra };
    setSave(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
    return s;
  };
  // Record a boss win (story AND free mode): beating boss N unlocks Mirror N.
  const recordBossWin = (bossId, base) => {
    const prev = base || saveRef.current || { night: 0, owned: ownedRef.current || [] };
    const bossesBeaten = [...new Set([...(prev.bossesBeaten || []), bossId])];
    const s = { version: 1, night: prev.night ?? 0, owned: prev.owned || [], pendingOffer: prev.pendingOffer, completed: !!prev.completed, bossesBeaten, mirrorsUnlocked: bossesBeaten, furthestNight: Math.max(prev.furthestNight ?? prev.night ?? 0, prev.night ?? 0), mirrorOff: prev.mirrorOff || [], mirrorAllOff: !!prev.mirrorAllOff, hundred: !!prev.hundred, coins: prev.coins ?? 0, underglowOn: prev.underglowOn ?? false };
    setSave(s); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
    return s;
  };
  const setOwnedBoth = (o) => { ownedRef.current = o; setOwned(o); };
  // Mirror Hub upgrades: the player's unlocked upgrades ride into mirror
  // runs. mirrorOff = upgrade ids disabled for mirrors; mirrorAllOff = all
  // of them off (just the cart). Persisted in the save so they survive a
  // reload; persist()/recordBossWin() preserve them from the previous save.
  const setMirrorToggles = (off, allOff) => {
    const prev = saveRef.current || {};
    const o = [...new Set([...(prev.owned || []), ...(ownedRef.current || [])])];
    persist(prev.night ?? 0, o, { mirrorOff: off, mirrorAllOff: allOff });
  };
  // 100% MODE (Dev panel, for promo videos): unlocks everything so
  // Chris never has to replay to reach a level, weapon or upgrade. ON grants
  // all 4 mirrors (all levels + their weapon tiers), every registered
  // upgrade (abilities, stats, weapon mods, signs, cart) with the mirror
  // toggles cleared so they all ride along, and persists the flag so it
  // survives reloads. OFF only clears the flag — what was granted stays
  // granted (it is now legitimately in the save); it never revokes anything.
  const setHundred = (on) => {
    const prev = saveRef.current || {};
    if (!on) { persist(prev.night ?? 0, prev.owned || ownedRef.current || [], { hundred: false }); return; }
    const allIds = Object.keys(UPGRADES);
    setOwnedBoth(allIds);
    persist(prev.night ?? 0, allIds, { bossesBeaten: [1, 2, 3, 4], mirrorsUnlocked: [1, 2, 3, 4], mirrorOff: [], mirrorAllOff: false, hundred: true, coins: 1010, underglowOn: true });
  };
  // BUILD 0.12 — Chaos Coin shop (garage): buy a catalog upgrade with the
  // banked coins. Deducts the price, adds the id to owned, persists.
  // Underglow defaults OFF on purchase — the player switches it on.
  const buyUpgrade = (id, price) => {
    const prev = saveRef.current || {};
    const coins = prev.coins ?? 0;
    if (coins < price || (ownedRef.current || []).includes(id)) return false;
    const o = [...(ownedRef.current || []), id];
    setOwnedBoth(o);
    persist(prev.night ?? 0, o, { coins: coins - price, underglowOn: id === 'neon-underglow' ? false : (prev.underglowOn ?? false) });
    return true;
  };
  // BUILD 0.12 — toggle the Neon Underglow on/off (garage + HUD NEON chip).
  // Persists the toggle; if a rail engine is live it updates it in place.
  const setUnderglowToggle = (on) => {
    const prev = saveRef.current || {};
    if (!(ownedRef.current || []).includes('neon-underglow')) return;
    persist(prev.night ?? 0, ownedRef.current || [], { underglowOn: !!on });
    if (engineRef.current) engineRef.current.setUnderglowOn(!!on);
  };
  // Single voice-playback path for Narrator lines AND cutscene cards (S3/S4): muted or voice-off = silent.
  // Embedded clips (voiceClips.js) play first; OMNI_AUDIO_BASE stays as the
  // fallback for future clips not yet embedded. Starting a clip stops the
  // previous one, so beats never overlap; mute/voice-off mid-beat and the
  // Cards unmount both stop the live clip (see stopClipAudio + the effect
  // below). A missing file never crashes.
  const playClip = (clip) => {
    stopClipAudio();
    if (!clip || settingsRef.current.muted || settingsRef.current.voice === false) return;
    const src = VOICE_CLIPS[clip] || (window.OMNI_AUDIO_BASE ? window.OMNI_AUDIO_BASE + clip + '.mp3' : null);
    if (!src) return;
    try { const a = new Audio(src); currentClipAudio = a; a.play().catch(() => { if (currentClipAudio === a) currentClipAudio = null; }); } catch (e) { /* no clip */ }
  };
  const showLine = (l) => {
    clearTimeout(lineTimer.current); setLine(null);
    // Dev mode: skip dialogue — no banner, no voice clips. The Narrator
    // still runs its own timers, so the boss outro still ends on schedule.
    if (devRef.current.enabled && devRef.current.skipDialogue) return;
    if (l) { setLine(l); lineTimer.current = setTimeout(() => setLine(null), (l.hold || 3) * 1000 + 800); if (l.clip) playClip(l.clip); }
  };
  // Dev: skip the quest hub / garage and ride straight from the cards.
  // Grants the night's required quest unlocks first (same as a quest
  // completion), so the cart is never missing parts on the rail.
  const grantQuestUnlocks = (n) => {
    const missing = NIGHTS[n].quest.objectives.filter((o) => !o.optional && o.unlocks && !ownedRef.current.includes(o.unlocks)).map((o) => o.unlocks);
    if (missing.length) setOwnedBoth([...ownedRef.current, ...missing]);
  };
  // Audit fix (Dec 4): rideNight is wired as onClick={rideNight} on the garage
  // RIDE THE RAIL button, so React passes the click event as `n` — the old
  // (n = night) default never applied and NIGHTS[event] was undefined, which
  // threw "Cannot read properties of undefined (reading 'world')" and left the
  // game stuck on the garage. Accept only a real night number; anything else
  // (no arg, a click event) falls back to the current night.
  const rideNight = (n) => { const nn = typeof n === 'number' ? n : night; setLine(null); setLevel(NIGHTS[nn].world); setRunId((x) => x + 1); setScreen('gameplay'); };
  const continueAfterCards = (next, opts = {}) => {
    if (next === 'quest' && devRef.current.enabled && devRef.current.skipHub) {
      const n = opts.night ?? night;
      grantQuestUnlocks(n); persist(n, ownedRef.current); rideNight(n); return;
    }
    setScreen(next);
  };
  const goCards = (segments, next, opts = {}) => { if (devRef.current.enabled && devRef.current.skipCutscenes) { continueAfterCards(next, opts); return; } setCards({ segments, next }); setScreen('cards'); };
  const segDay = (n) => ({ cutscene: NIGHTS[n].day.cutscene, beats: NIGHTS[n].day.beats }), segIntro = (n) => ({ cutscene: NIGHTS[n].cutscene, beats: NIGHTS[n].intro }), segOutro = (n) => (NIGHTS[n].outro.length ? [{ cutscene: { id: `n${n + 1}-outro` }, beats: NIGHTS[n].outro }] : []); // S4: outros get a clip id too (n1-outro-1, …)
  // Difficulty (Easy / Medium / Hard — Chris, Dec 5): picked after the title
  // screen, before the cutscenes, on a NEW game only; a Continue resumes on
  // the stored difficulty. Always changeable in Settings / the pause menu.
  const [difficulty, setDifficultyState] = useState(loadDifficulty);
  const difficultyRef = useRef(difficulty); difficultyRef.current = difficulty;
  const changeDifficulty = (m) => {
    const mode = DIFFICULTIES[m] ? m : 'medium';
    difficultyRef.current = mode; setDifficultyState(mode); saveDifficulty(mode);
    // Live engine: fire rate / orb speed / engage range / damage taken apply
    // right away; enemy health + count apply on the next ride (see difficulty.js).
    if (engineRef.current) engineRef.current.setDifficultyMode(mode);
  };
  // Fresh story start (after the difficulty pick): day card, prologue, intro,
  // then the quest hub for Night 1.
  const startStoryFresh = () => {
    setMode('story'); setNight(0); setOwnedBoth(['sign-1']); setLine(null);
    goCards([segDay(0), { cutscene: PROLOGUE.cutscene, beats: PROLOGUE.beats }, segIntro(0)], 'quest', { night: 0 });
  };
  const beginStory = (resume) => {
    if (resume && resume.completed) { beginStory(null); return; } // story finished: PLAY AGAIN starts fresh
    if (resume && resume.pendingOffer) { // won a night, quit before picking the upgrade: offer it first, then continue
      setMode('story'); setNight(resume.night - 1); setOwnedBoth(resume.owned); setLine(null);
      setOffer(resume.pendingOffer); setScreen('upgrade'); return;
    }
    if (!resume) { setScreen('difficulty'); return; } // NEW GAME: pick a difficulty first (title -> difficulty -> cutscenes)
    const n = resume.night, o = resume.owned;
    setMode('story'); setNight(n); setOwnedBoth(o); setLine(null);
    goCards([segIntro(n)], 'quest', { night: n });
  };
  const pickUpgrade = (id) => { const nn = night + 1, o = [...ownedRef.current, id, `sign-${nn + 1}`]; setOwnedBoth(o); setNight(nn); persist(nn, o); goCards([...segOutro(night), segDay(nn), segIntro(nn)], 'quest', { night: nn }); };
  const [prompt, setPrompt] = useState(HUB_PROMPT);
  const [confirmNew, setConfirmNew] = useState(false);
  const [mirrorHint, setMirrorHint] = useState(false);
  const [mirrorPanelOpen, setMirrorPanelOpen] = useState(false);
  // Start transition: on New Game / Continue the menu UI fades out fast while
  // the parallax background keeps animating, zooms in (scale 1 -> 1.35) and
  // fades out over ~3s, then the game starts as normal. Reduced-motion skips
  // the zoom (fade only). Fallback per Chris: plain 3s fade if the zoom ever
  // looks bad — the zoom is the shipped version unless the render says otherwise.
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef(null);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  const startWithTransition = (fn) => {
    if (leaving) return;
    setLeaving(true);
    leaveTimer.current = setTimeout(() => { setLeaving(false); fn(); }, 3000);
  };
  const [settings, setSettings] = useState({ invertX: true, invertY: true, sensitivity: 1.0, assist: 0.4, compass: false, muted: false, voice: true, allowSkip: false, controlMode: 'cinematic', warnings: true, questArrow: true, questControl: 'stick' });
  // Dev mode (testing only — see engine/devmode.js). Off by default; the
  // panel only exists while it is on, and nothing changes while it is off.
  // Activation is HIDDEN: tap the title wordmark 5 times fast (within
  // ~3s) on the landing screen and dev mode turns on, adding a pink ✕
  // button (top-right, every screen) that opens the dev panel. Tap the
  // wordmark 5 times fast again (or the dev panel's TURN DEV MODE OFF)
  // to turn it off.
  const [dev, setDev] = useState(loadDev);
  const devRef = useRef(dev); devRef.current = dev;
  const updateDev = (patch) => { const next = { ...devRef.current, ...patch }; devRef.current = next; setDev(next); saveDev(next); };
  const [devPanelOpen, setDevPanelOpen] = useState(false);
  const devTapTimes = useRef([]);
  const [devToast, setDevToast] = useState(null);
  const devToastTimer = useRef(null);
  const showDevToast = (t) => { setDevToast(t); clearTimeout(devToastTimer.current); devToastTimer.current = setTimeout(() => setDevToast(null), 3000); };
  const toggleDev = () => {
    const on = !devRef.current.enabled;
    updateDev({ enabled: on });
    if (!on) setDevPanelOpen(false);
    showDevToast(on ? 'DEV MODE ON — tap the pink ✕ (top-right) for the dev panel' : 'DEV MODE OFF');
  };
  // Call this from every title-wordmark tap. The wordmark has no other
  // job, so taps only count toward dev mode; the 5th rapid tap flips dev
  // mode on or off. (BUILD 0.12, playtest §7: the settings gear is no
  // longer a dev tap target — it just opens settings / pause like a
  // normal button.)
  const onWordmarkTap = () => {
    const now = performance.now();
    const recent = devTapTimes.current.filter((t) => now - t < DEV_TAP_WINDOW_MS);
    recent.push(now); devTapTimes.current = recent;
    if (recent.length >= DEV_TAP_COUNT) { devTapTimes.current = []; toggleDev(); }
  };
  // Sandbox — Nightmare Town (hidden dev-mode world). sandboxReturnRef is the
  // screen to go back to on exit (landing by default; quest/hallway when
  // returning through a portal). Parts + guide state live in the separate
  // dev key (dreamworld-sandbox-dev-v1), never in the main save.
  const sandboxRef = useRef(null);
  const sandboxReturnRef = useRef('landing');
  const [sandboxHud, setSandboxHud] = useState(null);
  const [sandboxToast, setSandboxToast] = useState(null);
  const [sandboxGuideOpen, setSandboxGuideOpen] = useState(false);
  // BUILD 0.12 — kart guide (first use / after the first level): points the
  // player at CART WORKS and explains the Chaos Coin upgrades. Shown once,
  // the first time the tavern is entered after beating Night 1; the ❓
  // KART GUIDE button in the tavern HUD re-opens it any time. The flag
  // lives under its own localStorage key (like the sandbox guide), never
  // in the main save.
  const KART_GUIDE_KEY = 'dreamworld-kart-guide-v1';
  const [kartGuideOpen, setKartGuideOpen] = useState(false);
  const dismissKartGuide = (openBuilder) => {
    try { localStorage.setItem(KART_GUIDE_KEY, 'seen'); } catch { /* ignore */ }
    setKartGuideOpen(false);
    if (openBuilder) openCartBuilder();
  };
  const [sandboxFade, setSandboxFade] = useState(0);
  const [sandboxPaused, setSandboxPaused] = useState(false);
  const sandboxToastTimer = useRef(null);
  const showSandboxToast = (t) => { clearTimeout(sandboxToastTimer.current); setSandboxToast(t); sandboxToastTimer.current = setTimeout(() => setSandboxToast(null), 3600); };
  const enterSandbox = (from) => {
    sandboxReturnRef.current = from || screen;
    setLine(null); setSandboxHud(null); setSandboxPaused(false);
    setRunId((x) => x + 1); setScreen('sandbox');
    setSandboxGuideOpen(!loadSandboxDev().guideDismissed);
  };
  const exitSandbox = () => { setSandboxPaused(false); setScreen(sandboxReturnRef.current || 'landing'); };
  const dismissSandboxGuide = () => { saveSandboxDev({ ...loadSandboxDev(), guideDismissed: true }); setSandboxGuideOpen(false); };
  // BUILD 0.12 — walk through a tavern door: fade the hub to black, then
  // switch screens. Nightmare Town = the sandbox hunt (returns to the
  // tavern); Hall of Mirrors = the Mirror Hub. The black overlay stays
  // mounted on the new screen (questFade overlay below) and fades back
  // in from it, so there is no hard cut out of the dark doorway.
  const enterDoor = (dest) => {
    setQuestFade(1);
    setTimeout(() => {
      if (dest === 'nightmare') enterSandbox('quest');
      else if (dest === 'mirrors') setScreen('hallway');
      setTimeout(() => setQuestFade(0), 150);
    }, 950);
  };
  // ---- Cart builder — CART WORKS (BUILD 0.05). Dev-mode only: the panel
  // opens over the Dream Central hub and the camera eases to the cart in
  // the east bay so the player watches it change as parts are fitted.
  // Found parts come from the sandbox (dev key); equipped parts are a
  // subset of found, stage-gated (a part only fits at or after its stage).
  // Unfound parts show as locked with NO hiding-spot hint. Equips persist
  // under the dev key only — the main save is never touched.
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderState, setBuilderState] = useState(null);
  const refreshBuilderState = () => {
    const dev = loadSandboxDev();
    const parts = applyUpgrades(resolveConfig({}), ownedRef.current).cartParts;
    // Equipped is always a subset of found AND legal at the current stage —
    // a stale stored list (e.g. Stage 4 parts kept across a new game) is
    // filtered here and the stored list self-heals to match.
    const equipped = equippedForStage((dev.equipped || []).filter((id) => (dev.parts || []).includes(id)), parts);
    if (equipped.length !== (dev.equipped || []).length) saveSandboxDev({ ...dev, equipped });
    const st = { found: dev.parts || [], equipped, stage: cartStage(parts), cartParts: parts };
    setBuilderState(st);
    return st;
  };
  const openCartBuilder = () => {
    refreshBuilderState();
    setBuilderOpen(true);
    const qs = questRef.current;
    if (qs && qs.cart) {
      const cp = qs.cart.position;
      qs.focus(qs.cart, 3600, { camPos: [cp.x - 6.5, 4.2, cp.z + 7.5] });
      qs.focusPos.y = 2.2; // look at the cart body, not the platform base
    }
  };
  const closeCartBuilder = () => { setBuilderOpen(false); questRef.current?.releaseFocus?.(); };
  const toggleEquip = (id) => {
    const def = CUSTOM_PARTS.find((p) => p.id === id);
    if (!def) return;
    const dev = loadSandboxDev();
    const found = dev.parts || [];
    const parts = applyUpgrades(resolveConfig({}), ownedRef.current).cartParts;
    const stage = cartStage(parts);
    // Backstop for the UI gating: found + stage only. Never equips a part
    // the player has not found, or one above the cart's current stage.
    if (!found.includes(id) || stage < def.minStage) return;
    const equipped = [...(dev.equipped || [])];
    const ix = equipped.indexOf(id);
    if (ix >= 0) equipped.splice(ix, 1); else equipped.push(id);
    const legal = equippedForStage(equipped, parts);
    saveSandboxDev({ ...dev, equipped: legal });
    setBuilderState({ found, equipped: legal, stage, cartParts: parts });
    questRef.current?.setSandboxParts?.(legal); // the hub cart rebuilds live
  };
  // Sandbox portal -> real destination (fade to black, then switch screens).
  // Real World is handled inside the scene (placeholder room), so it never
  // reaches this handler.
  const handleSandboxPortal = (id) => {
    setSandboxFade(1);
    setTimeout(() => {
      setSandboxFade(0);
      if (id === 'tavern') setScreen('quest');
      else if (id === 'mirror') setScreen('hallway');
      else if (id === 'nextnight') rideNight(Math.min(night + 1, 3));
    }, 500);
  };
  const [confirmResetSave, setConfirmResetSave] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [controlPickerOpen, setControlPickerOpen] = useState(false);
  const controlPickerSessionRef = useRef(false); // true once the control picker has been shown this play session
  // Pause the live scene (quest hub or rail ride) while the quick-settings
  // popup is open; resume when it closes. The frozen frame stays visible.
  const openPause = () => { if (screen === 'quest') questRef.current?.pause(); else if (screen === 'gameplay') engineRef.current?.pause(); setPauseOpen(true); };
  const closePause = () => { setPauseOpen(false); if (screen === 'quest') questRef.current?.resume(); else if (screen === 'gameplay') engineRef.current?.resume(); };
  const quitToMenu = () => { setPauseOpen(false); setMode('free'); setScreen('landing'); };
  // BUILD 0.12 — RETURN TO TAVERN (playtest §5): leave a rail run for the
  // tavern without finishing it. Story mode only — the run's Chaos Coins
  // bank first (win or loss: coins are kept, same as finish()), the night
  // does NOT advance, and there is no results screen. Free mode has no
  // tavern, so it keeps QUIT TO MENU only.
  const quitRunToTavern = () => {
    if (mode === 'story') {
      const base = saveRef.current || {};
      persist(night, ownedRef.current, { coins: (base.coins ?? 0) + (hud.coins || 0) }, base);
    }
    setPauseOpen(false); setScreen('quest');
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // Push live settings into the running rail engine so pause-menu changes
  // (control method, sensitivity, ...) take effect immediately, not next run.
  useEffect(() => { if (engineRef.current) engineRef.current.cfg.settings = settingsRef.current; }, [settings]);
  // A play session ends on the menu: the control picker asks again next session.
  useEffect(() => { if (screen === 'landing') controlPickerSessionRef.current = false; }, [screen]);
  // Dev panel key combo: Shift+D toggles it — only while dev mode is on.
  useEffect(() => {
    const onKey = (e) => { if (devRef.current.enabled && e.shiftKey && (e.key === 'D' || e.key === 'd')) setDevPanelOpen((v) => !v); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useMusic(screen === 'landing' ? 'theme' : null, settings.muted); // TITLE ONLY: the theme song plays on the landing screen; every other screen passes null and plays nothing (no theme fallback — see useMusic). Engine + hub read settings.muted live, so sliders apply instantly
  useHubMusic(screen === 'quest', settings.muted); // HUB ONLY: the ghost X-mode theme plays in the quest hub (where you build the cart) — random start each entry, fades out on leaving. Never overlaps the title theme or cutscene narration (different screens).
  // Muting (or switching voice off) mid-beat stops the live narration clip.
  useEffect(() => { if (settings.muted || settings.voice === false) stopClipAudio(); }, [settings.muted, settings.voice]);
  // All upgrades the player actually owns (save + this session), registered
  // ones only. The save is the source of truth across reloads; ownedRef
  // covers upgrades earned this session that have not been persisted yet.
  // (The save's owned is loaded on mount via loadSave; ownedRef starts empty
  // until story mode runs, so the save side is what makes mirror carry-over
  // work on a fresh page load.)
  const allOwned = [...new Set([...((save && save.owned) || []), ...ownedRef.current])].filter((id) => UPGRADES[id]);
  // Toggleable mirror upgrades: everything owned except the cart itself —
  // the cart always rides along. The master switch + per-upgrade toggles
  // live in the save (mirrorOff / mirrorAllOff).
  const mirrorOff = (save && save.mirrorOff) || [];
  const mirrorAllOff = !!(save && save.mirrorAllOff);
  const mirrorToggleIds = allOwned.filter((id) => id !== 'cart-base');
  // Mirror upgrade toggles (shared by the hallway panel + the pause menu).
  // Checked = the upgrade rides into the Mirror Hub. Master off = just the
  // cart. Changes apply to the next Mirror run (the engine config is built
  // when a run starts, so a mid-run toggle cannot change the live run).
  const renderMirrorToggles = () => (
    <div className="space-y-2">
      <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Mirror upgrades</p>
      <p className="text-[10px] text-gray-500">Upgrades you unlocked in story mode ride along into the Mirror Hub. Turn them off here — applies to your next Mirror run. Story mode is not affected. Your cart always comes with you.</p>
      <label className="flex items-center justify-between gap-3 cursor-pointer rounded-xl border border-[#ff007f]/40 bg-[#ff007f]/10 p-3">
        <span><span className="text-sm font-black">ALL UPGRADES OFF</span><span className="block text-[10px] text-gray-400">Ride mirrors with just your cart — no upgrades at all.</span></span>
        <input type="checkbox" checked={mirrorAllOff} onChange={(e) => setMirrorToggles(mirrorOff, e.target.checked)} className="w-5 h-5 shrink-0 accent-[#ff007f]" />
      </label>
      {mirrorToggleIds.length === 0 ? (
        <p className="text-xs text-gray-400">No upgrades unlocked yet — beat nights in story mode to unlock upgrades for the Mirror Hub.</p>
      ) : (
        <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
          {mirrorToggleIds.map((id) => (
            <label key={id} className={`flex items-center justify-between gap-3 cursor-pointer rounded-xl border p-3 ${mirrorAllOff ? 'opacity-40 border-white/10 bg-[#130724]' : 'border-white/15 bg-[#130724]'}`}>
              <span><span className="text-sm font-bold">{UPGRADES[id].name}</span><span className="block text-[10px] text-gray-400">{UPGRADES[id].desc}</span></span>
              <input type="checkbox" checked={!mirrorAllOff && !mirrorOff.includes(id)} disabled={mirrorAllOff} onChange={(e) => { const cur = ((saveRef.current && saveRef.current.mirrorOff) || []); const next = e.target.checked ? cur.filter((x) => x !== id) : [...new Set([...cur, id])]; setMirrorToggles(next, mirrorAllOff); }} className="w-5 h-5 shrink-0 accent-[#ff007f]" />
            </label>
          ))}
        </div>
      )}
    </div>
  );
  // BUILD 0.12 — pink ✕ (playtest §7): the dev-panel entry while dev mode
  // is on. A 44px pink X on black, top-right on every screen (in the HUD
  // button row on the 3D screens, fixed top-right elsewhere).
  const DevX = () => (
    <button onClick={() => setDevPanelOpen(true)} aria-label="Open dev panel" className="w-11 h-11 shrink-0 rounded-full bg-black border-2 border-[#ff2e9a] text-[#ff2e9a] text-xl font-black flex items-center justify-center active:scale-95 shadow-[0_0_12px_rgba(255,46,154,0.5)]">✕</button>
  );
  const mountRef = useRef(null), engineRef = useRef(null), hallRef = useRef(null), reticleRef = useRef(null);

  const startLevel = (id) => { setLine(null); setLevel(id); setRunId((n) => n + 1); setScreen('gameplay'); };
  // Dev: jump straight to a story night (skip hub, with the unlocks you'd
  // have by then) or a free-mode level — no replaying to reach it.
  const devJumpToNight = (n) => {
    const owned = new Set(['sign-1']);
    for (let k = 1; k <= n + 1; k++) owned.add(`sign-${k}`);
    for (let k = 0; k <= n; k++) NIGHTS[k].quest.objectives.forEach((o) => { if (!o.optional && o.unlocks) owned.add(o.unlocks); });
    const o = [...owned];
    setMode('story'); setNight(n); setOwnedBoth(o); setLine(null);
    persist(n, o);
    rideNight(n);
  };
  const devJumpToLevel = (id) => { setMode('free'); setLine(null); startLevel(id); };
  // Dev: erase the save entirely (two-tap confirm in the UI).
  const resetSave = () => {
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY_OLD); } catch (e) { /* ignore */ }
    setSave(null); setOwnedBoth([]); setNight(0); setMode('free');
    setConfirmResetSave(false); setDevPanelOpen(false);
  };
  // S2: the effective progress at the results screen — a win advances the save (offer pending / story done), a loss keeps the current night.
  const persistResult = (won, base) => {
    if (won && night < 3) persist(night + 1, ownedRef.current, { pendingOffer: NIGHTS[night].offer }, base);
    else if (won) persist(4, ownedRef.current, { completed: true }, base);
    else persist(night, ownedRef.current, {}, base);
  };
  // Record the win the moment the ride ends, so quitting here never replays a won night.
  // A win also records the boss beaten (both modes) — beating boss N unlocks Mirror N.
  // BUILD 0.12 — bank the run's Chaos Coins into the save (story mode,
  // win or loss: coins earned are kept). A loss keeps the current night.
  // persistResult() (the results-screen SAVE button) re-persists without
  // re-banking, so the coins are never counted twice.
  const finish = (s, won) => {
    let base = saveRef.current; if (won) base = recordBossWin(level, base);
    if (mode === 'story') {
      const banked = (base.coins ?? 0) + (s.coins || 0);
      if (won && night < 3) persist(night + 1, ownedRef.current, { pendingOffer: NIGHTS[night].offer, coins: banked }, base);
      else if (won) persist(4, ownedRef.current, { completed: true, coins: banked }, base);
      else persist(night, ownedRef.current, { coins: banked }, base);
    }
    setResult({ ...s, won }); setScreen('results');
  };

  useEffect(() => {
    if ((screen !== 'hallway' && screen !== 'gameplay' && screen !== 'quest' && screen !== 'sandbox') || !mountRef.current) return;
    const el = mountRef.current;
    if (screen === 'sandbox') {
      // Nightmare Town — hidden dev-mode world. Only reachable from the dev
      // panel or a dev-only return gate; dev mode is the gate.
      const sb = new SandboxScene(el, { settings: settingsRef.current }, {
        onHud: setSandboxHud,
        onPart: (p) => showSandboxToast(`Part found: ${p.name} — ${p.desc} (${p.found}/${p.total})`),
        onMessage: showSandboxToast,
        onPortal: handleSandboxPortal,
      });
      sandboxRef.current = sb; window.__xf = { ...(window.__xf || {}), sandbox: () => sb };
      return () => { sb.dispose(); sandboxRef.current = null; };
    }
    if (screen === 'hallway') {
      setPrompt(HUB_PROMPT);
      const h = new MirrorHub(el, WORLDS, settingsRef.current, { onPrompt: setPrompt, onEnter: startLevel, lockedIds: [1, 2, 3, 4].filter((id) => !mirrorUnlocked(saveRef.current, id)), onLockedTap: (id) => setPrompt(`MIRROR ${id} LOCKED — BEAT NIGHT ${id} TO UNLOCK`), devSandbox: devRef.current.enabled, onSandbox: () => enterSandbox('hallway') });
      hallRef.current = h; window.__xf = { ...(window.__xf || {}), hall: () => h };
      return () => { h.dispose(); hallRef.current = null; };
    }
    if (screen === 'quest') {
      setQuestFade(0);
      const N = NIGHTS[night], qc = applyUpgrades(resolveConfig({}), ownedRef.current), parts = qc.cartParts;
      // BUILD 0.05 — the hub cart carries the builder-equipped Nightmare
      // Town parts (BUILD 0.12: open to all players now, not dev-only —
      // the parts live under the sandbox key and the tavern's pink door
      // is how any player reaches the hunt). Filtered to the current
      // stage so a stale stored equip can never ride early.
      const qs = new QuestScene(el, { ...N.quest, cartParts: parts, sandboxParts: equippedForStage(loadSandboxDev().equipped || [], parts), underglowOwned: !!qc.underglowOwned, underglowOn: !!(saveRef.current && saveRef.current.underglowOn), settings: settingsRef.current, devSandbox: devRef.current.enabled }, { onState: setQstate, onDialogue: showLine, onSandbox: () => enterDoor('nightmare'), onHallway: () => enterDoor('mirrors'), onComplete: () => {
        // S1: grant the quest's required unlocks here, not only per-objective. A normal completion
        // already got them (Set dedupe = no-op); a SKIP gets them too, so the cart is never invisible.
        const missing = N.quest.objectives.filter((o) => !o.optional && o.unlocks && !ownedRef.current.includes(o.unlocks)).map((o) => o.unlocks);
        if (missing.length) setOwnedBoth([...ownedRef.current, ...missing]);
        persist(night, ownedRef.current); setScreen('garage');
        // Prologue fade: if the hub faded to black, fade the garage back in
        // from it (a skip never faded, so this is a no-op there).
        setTimeout(() => setQuestFade(0), 150);
      } });
      qs.on('prologueFade', () => setQuestFade(1)); // prologue cart sequence: fade the hub to black
      qs.on('objective', ({ id }) => { const o = N.quest.objectives.find((x) => x.id === id); if (o && o.unlocks) { const next = [...new Set([...ownedRef.current, o.unlocks])]; setOwnedBoth(next); qs.setCartParts(applyUpgrades(resolveConfig({}), next).cartParts); } });
      // BUILD 0.12 — kart guide, first tavern visit after beating Night 1
      // (once ever). Brand-new players see it after their first level;
      // existing saves with a beaten night see it on their next entry.
      try {
        const sv = saveRef.current;
        if (sv && (sv.furthestNight ?? sv.night ?? 0) >= 1 && !localStorage.getItem(KART_GUIDE_KEY)) setKartGuideOpen(true);
      } catch { /* ignore */ }
      questRef.current = qs; window.__xf = { ...(window.__xf || {}), quest: () => qs };
      // Hot-swap the hub avatar to the loaded xFactor GLB rig when ready;
      // the stand-in shows until then (and stays if the load fails).
      let avatarCancelled = false;
      getXFactorRig().then((rig) => {
        if (!rig) return;
        if (avatarCancelled) { xfactorRigPromise = null; rig.dispose(); return; }
        xfactorRigPromise = null; // consumed: the next visit builds a fresh rig
        qs.setAvatar(rig);
      });
      return () => { avatarCancelled = true; qs.dispose(); questRef.current = null; };
    }
    setHud(INIT_HUD);
    const base = { ...WORLDS[level], settings: settingsRef.current, difficultyMode: difficultyRef.current };
    // Mirror runs carry the player's story upgrades: abilities, weapon +
    // stat upgrades and signs all ride along, minus anything toggled off
    // in mirror settings (mirrorOff / mirrorAllOff). (The lantern used to
    // be listed here — removed in 0.12; the neon underglow IS the light.)
    // The cart itself ('cart-base') always rides along. Story mode is
    // unchanged (full owned list, no toggles). Toggles apply to the next
    // mirror run — the engine config is built here, when the run starts.
    const mirrorIds = mode === 'free'
      ? allOwned.filter((id) => id === 'cart-base' || (!mirrorAllOff && !mirrorOff.includes(id)))
      : ownedRef.current;
    const cfg = applyUpgrades(resolveConfig(base), mode === 'story' ? ownedRef.current : mirrorIds);
    // BUILD 0.12 — the underglow toggle: owned (from the catalog purchase,
    // or the mirror toggles in free mode) + the saved on/off state.
    // Default OFF unless the player switched it on.
    cfg.underglowOwned = (mode === 'story' ? ownedRef.current : mirrorIds).includes('neon-underglow');
    cfg.underglowOn = !!(saveRef.current && saveRef.current.underglowOn);
    // BUILD 0.05 — equipped Nightmare Town parts ride on the rail (visuals
    // + gameplay effects, see cartCustom.js). BUILD 0.12: open to all
    // players now, not dev-only — filtered to the current stage; with no
    // parts found the rail cart is the plain story cart. Applies to the
    // next ride, like the mirror toggles above.
    cfg.sandboxParts = equippedForStage(loadSandboxDev().equipped || [], cfg.cartParts);
    const e = new Omni3DEngine(el, cfg, {
      onStateUpdate: (s) => setHud((p) => ({ ...p, ...s })),
      onReticle: (x, y, lock, cine) => {
        const el = reticleRef.current; if (!el) return;
        el.style.display = 'block';
        el.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px, ${(0.5 - y * 0.5) * innerHeight}px) translate(-50%,-50%) scale(${lock ? 1.45 : 1})`;
        el.style.borderColor = lock ? '#ff0055' : cine ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.4)';
        el.firstChild.style.background = lock ? '#ff0055' : '#00f3ff';
      },
      onDialogue: showLine,
      onLevelComplete: (s) => finish(s, true),
      onGameOver: (s) => finish(s, false),
    });
    engineRef.current = e; window.__xf = { ...(window.__xf || {}), engine: () => e };
    // Dev mode: apply the live flags to the fresh engine.
    if (devRef.current.enabled) { e.setDevGod(devRef.current.god); e.setDevAutoPlay(devRef.current.autoPlay); e.setDevNoAttack(devRef.current.noAttack); e.setTimeScale(devRef.current.speed); }
    // Session-start control picker: ask once per play session which control
    // method the player wants (first rail entry of the session only).
    // Dev mode skips it — it pauses the engine, the opposite of what
    // auto-play testing needs. Controls stay on the default.
    if (!controlPickerSessionRef.current && !devRef.current.enabled) { controlPickerSessionRef.current = true; e.pause(); setControlPickerOpen(true); }
    return () => { e.dispose(); engineRef.current = null; };
  }, [screen, level, runId, night, mode]);

  // Dev mode: keep the live rail engine + quest hub in sync when a dev
  // toggle changes mid-run. Turning dev off restores normal speed + rules.
  useEffect(() => {
    const e = engineRef.current;
    if (e) { e.setDevGod(dev.enabled && dev.god); e.setDevAutoPlay(dev.enabled && dev.autoPlay); e.setDevNoAttack(dev.enabled && dev.noAttack); e.setTimeScale(dev.enabled ? dev.speed : 1); }
    const q = questRef.current;
    if (q) q.setTimeScale(dev.enabled ? dev.speed : 1);
  }, [dev]);

  const cfg = WORLDS[level];
  const openMirrors = [1, 2, 3, 4].filter((id) => mirrorUnlocked(save, id));
  const nextMirror = [1, 2, 3, 4].find((id) => !mirrorUnlocked(save, id));
  const cycleMode = () => engineRef.current?.setLocomotionMode(MODES[(MODES.indexOf(hud.mode) + 1) % MODES.length]);
  const acc = result && result.shotsFired > 0 ? Math.min(100, Math.round((result.shotsHit / result.shotsFired) * 100)) : 100;

  return (
    <div className="relative w-full h-full bg-[#040208] text-white font-sans overflow-hidden select-none">
      {screen === 'splash' && <SplashScreen onDone={() => setScreen('landing')} />}
      {(screen === 'hallway' || screen === 'gameplay' || screen === 'quest' || screen === 'sandbox') && <div ref={mountRef} className="absolute inset-0 z-0 touch-none" />}
      {screen === 'gameplay' && hud.damageFlash && <div className="absolute inset-0 z-20 pointer-events-none bg-red-600/35 border-4 border-[#ff0055]" />}
      {/* Level-intro fade-in from black (engine introFade, 1 -> 0 over ~1.5s).
          z-20 so the dialogue banner (z-30) stays readable through the fade. */}
      {screen === 'gameplay' && hud.introFade > 0 && <div className="absolute inset-0 z-20 pointer-events-none bg-black" style={{ opacity: hud.introFade, transition: 'opacity 0.12s linear' }} />}
      {/* Boss-outro fade to black (engine outroFade, 0 -> 1 over ~1s). z-40 so
          it covers the dialogue banner too, then the results screen appears. */}
      {screen === 'gameplay' && hud.outroFade > 0 && <div className="absolute inset-0 z-40 pointer-events-none bg-black" style={{ opacity: hud.outroFade, transition: 'opacity 0.12s linear' }} />}
      {/* Prologue fade: quest completion fades the hub to black, the garage
          fades back in from it, and the level's own introFade carries the
          chain the rest of the way — no hard cut anywhere. Always mounted
          on quest/garage so the opacity transition runs both ways. BUILD
          0.12: also mounted on hallway/sandbox so a tavern-door walk
          fades back in from black on the new screen (see enterDoor). */}
      {(screen === 'quest' || screen === 'garage' || screen === 'hallway' || screen === 'sandbox') && <div className="absolute inset-0 z-40 pointer-events-none bg-black" style={{ opacity: questFade, transition: 'opacity 0.9s ease' }} />}
      {line && (screen === 'gameplay' || screen === 'results' || screen === 'quest') && (
        <div className="absolute left-0 right-0 z-30 px-5 pointer-events-none" style={line.speaker === 'chris' ? { top: screen === 'results' ? 16 : 108 } : { bottom: screen === 'gameplay' ? 150 : screen === 'quest' ? 130 : 90 }}>
          <div className="max-w-lg mx-auto text-center px-4 py-3 rounded-xl bg-black/60 border" style={{ borderColor: `${line.color || '#9ca3af'}55` }}><span className="text-[13px] font-black tracking-widest uppercase mr-2" style={{ color: line.color || '#9ca3af' }}>{line.name}</span><span className="text-lg italic text-gray-100">{line.text}</span></div>
        </div>
      )}

      {screen === 'landing' && (
        <>
        <MenuParallaxBg leaving={leaving} />
        <div className="relative z-10 flex flex-col items-center justify-between h-full px-6 py-12" style={{ opacity: leaving ? 0 : 1, transition: 'opacity 0.5s ease', pointerEvents: leaving ? 'none' : 'auto' }}>
          <button onClick={() => setSettings((s) => ({ ...s, muted: !s.muted }))} aria-label={settings.muted ? 'Unmute title music' : 'Mute title music'} className="absolute top-4 right-4 z-20 w-11 h-11 rounded-full bg-[#0b0416]/85 border border-white/25 text-lg active:scale-95 flex items-center justify-center">{settings.muted ? '🔇' : '🔊'}</button>
          {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry, left of the
              mute button while dev mode is on. */}
          {dev.enabled && <div className="absolute top-4 right-[4.5rem] z-20"><DevX /></div>}
          <div className="text-center mt-6 w-full max-w-[560px]">
            {/* BUILD 0.12 — the title wordmark is the (hidden) dev-mode tap
                target now (playtest §7): 5 fast taps toggles dev mode. */}
            <img src={WORDMARK_SRC} onClick={onWordmarkTap} alt="xFactor in Dreamworld" draggable={false} className="w-full h-auto" style={{ filter: 'drop-shadow(0 0 22px rgba(216,180,254,0.28)) drop-shadow(0 2px 10px rgba(0,0,0,0.55))' }} />
          </div>
          <div className="w-full max-w-xs space-y-4">
            {confirmNew ? (
              <div className="w-full p-4 rounded-2xl bg-[#110622] border border-[#ff007f]/50 text-center space-y-3">
                <p className="text-sm font-bold">Start over? Your Night {save.night + 1} progress will be replaced.</p>
                <div className="flex gap-2">
                  <button onClick={() => { setConfirmNew(false); startWithTransition(() => beginStory(null)); }} className="flex-1 py-3 rounded-xl g-btn text-white font-black tracking-widest text-sm active:scale-95">START OVER</button>
                  <button onClick={() => setConfirmNew(false)} className="flex-1 py-3 rounded-xl bg-[#180a2e] border border-white/20 font-bold tracking-widest text-sm active:scale-95">KEEP PLAYING</button>
                </div>
              </div>
            ) : (
              <button onClick={() => { if (save) setConfirmNew(true); else startWithTransition(() => beginStory(null)); }} className="w-full py-4 rounded-2xl g-btn text-white font-black tracking-widest shadow-[0_0_30px_rgba(255,0,127,0.55)] active:scale-95 flex items-center justify-center gap-3"><Play className="w-5 h-5 fill-current" /><span>{save ? 'START NEW NIGHTMARE' : 'START NIGHTMARE'}</span></button>
            )}
            {save && !confirmNew && (save.completed
              ? <button onClick={() => startWithTransition(() => beginStory(null))} className="w-full py-4 rounded-2xl g-next text-black font-black tracking-widest active:scale-95">STORY COMPLETE • PLAY AGAIN</button>
              : <button onClick={() => startWithTransition(() => beginStory(save))} className="w-full py-4 rounded-2xl g-next text-black font-black tracking-widest active:scale-95">CONTINUE • NIGHT {save.night + 1}</button>)}
            <button onClick={() => setScreen('settings')} className="w-full py-4 rounded-2xl bg-[#130724]/90 border border-[#00f3ff]/40 text-[#00f3ff] font-bold tracking-widest active:scale-95 flex items-center justify-center gap-2"><SettingsIcon className="w-5 h-5" /><span>SETTINGS</span></button>
          </div>
          <div className="text-center space-y-2">
            {openMirrors.length === 0 ? (
              <button onClick={() => setMirrorHint((v) => !v)} className="px-4 py-2 rounded-full bg-white/5 border border-white/15 text-gray-500 text-[11px] font-black tracking-widest active:scale-95">🔒 MIRROR HUB — BEAT NIGHT {nextMirror} TO UNLOCK</button>
            ) : (
              <button onClick={() => { setMode('free'); setScreen('hallway'); }} className="px-4 py-2 rounded-full bg-[#00f3ff]/10 border border-[#00f3ff]/50 text-[#00f3ff] text-[11px] font-black tracking-widest active:scale-95">◈ MIRROR HUB — {openMirrors.length} OF 4 OPEN</button>
            )}
            {mirrorHint && openMirrors.length === 0 && <p className="text-[11px] text-gray-400">Beat Night {nextMirror} to unlock Mirror {nextMirror}. Story mode is the way in.</p>}
            {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="px-4 py-2 rounded-full bg-amber-400/10 border border-amber-400/50 text-amber-300 text-[11px] font-black tracking-widest active:scale-95">⚙ DEV PANEL</button>}
            <p className="text-[11px] text-gray-500">built with <span className="font-mono font-bold text-sm g-title">Dream Engine</span> by planet.X</p>
          </div>
        </div>
        </>
      )}

      {screen === 'difficulty' && (
        <div className="relative z-10 flex flex-col items-center justify-between h-full px-6 py-12 g-bg max-w-md mx-auto">
          <div className="text-center mt-6 space-y-2">
            <p className="text-xs font-bold text-[#ff007f] tracking-widest">BEFORE THE DREAM BEGINS</p>
            <h2 className="text-2xl font-black">CHOOSE YOUR DIFFICULTY</h2>
            <p className="text-xs text-gray-400">You can change this anytime in Settings — even mid-game.</p>
          </div>
          <div className="w-full space-y-3">
            {DIFFICULTY_IDS.map((id) => (
              <button key={id} onClick={() => { changeDifficulty(id); startStoryFresh(); }} className={`w-full p-4 rounded-2xl border text-left active:scale-95 ${difficulty === id ? 'bg-[#ff007f]/20 border-[#ff007f]' : 'bg-[#110622] border-[#ff007f]/40'}`}>
                <p className="font-black tracking-widest">{DIFFICULTIES[id].label}{difficulty === id ? ' ✓' : ''}</p>
                <p className="text-xs text-gray-400 mt-1">{DIFFICULTIES[id].tagline}</p>
              </button>
            ))}
          </div>
          <button onClick={() => setScreen('landing')} className="w-full max-w-xs py-3.5 rounded-2xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm">BACK TO MENU</button>
        </div>
      )}

      {screen === 'settings' && (
        <div className="relative z-10 flex flex-col gap-6 h-full px-6 py-8 bg-[#05020a] max-w-md mx-auto overflow-y-auto">
          <div className="sticky top-0 z-10 -mx-6 px-6 pt-2 pb-3 bg-[#05020a] shrink-0 space-y-2">
            <div className="flex items-center gap-4"><button onClick={() => setScreen('landing')} className="p-2.5 rounded-xl bg-[#140824] border border-[#00f3ff]/30 text-[#00f3ff]"><ArrowLeft className="w-5 h-5" /></button><h2 className="text-xl font-black tracking-wider">SETTINGS</h2>
              {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="ml-auto px-3 py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 text-xs font-black tracking-widest active:scale-95">⚙ DEV</button>}
              {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
              {dev.enabled && <DevX />}
            </div>
            <p className="text-[11px] text-gray-500 tracking-widest">xFactor in Dreamworld v{BUILD} • Omni3D engine {ENGINE_VERSION}</p>
          </div>
            <div className="p-5 shrink-0 rounded-2xl bg-[#0e051a] border border-[#ff007f]/30 space-y-4">
              <h3 className="text-xs font-extrabold text-[#ff007f] uppercase tracking-widest">Camera Controls</h3>
              <div className="grid grid-cols-2 gap-2">
                {[['cinematic', 'CINEMATIC', 'Camera is directed. You steer the reticle — drag to peek left / right.'], ['manual', 'MANUAL', 'You turn the camera yourself (360°).']].map(([id, label, sub]) => (
                  <button key={id} onClick={() => setSettings({ ...settings, controlMode: id })} className={`p-3 rounded-xl border text-left ${(settings.controlMode || 'cinematic') === id ? 'border-[#00f3ff] bg-[#00f3ff]/10' : 'border-white/15 bg-[#130724]'}`}><p className="text-xs font-black">{label}</p><p className="text-[10px] text-gray-400 mt-1">{sub}</p></button>
                ))}
              </div>
              <h3 className="text-xs font-extrabold text-[#ff007f] uppercase tracking-widest pt-2">Quest Hub Controls</h3>
              <div className="grid grid-cols-3 gap-2">
                {[['stick', 'JOYSTICK'], ['tap', 'TAP TO WALK'], ['keys', 'KEYS']].map(([id, label]) => (
                  <button key={id} onClick={() => setSettings({ ...settings, questControl: id })} className={`p-3 rounded-xl border text-center ${(settings.questControl || 'stick') === id ? 'border-[#00f3ff] bg-[#00f3ff]/10 text-[#00f3ff]' : 'border-white/15 bg-[#130724]'}`}><p className="text-xs font-black">{label}</p></button>
                ))}
              </div>
              <p className="-mt-2 text-[10px] text-gray-500">Joystick: on-screen stick • Tap: tap the ground to walk • Keys: WASD / arrows. Switchable mid-game from the pause menu.</p>
              {[['warnings', 'Incoming-shot warning arrows'], ['compass', 'Enemy compass arrow (easier mode)'], ['questArrow', 'Quest direction arrow'], ['invertX', 'Manual mode: drag right = look right'], ['invertY', 'Manual mode: drag down = look down'], ['muted', 'Mute audio'], ['voice', 'Voice narration (spoken lines)'], ['allowSkip', 'Allow quest skip']].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">{label}</span><input type="checkbox" checked={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} className="w-5 h-5 accent-[#ff007f]" /></label>
              ))}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs text-gray-400"><span>Manual mode: Auto-Turn Assist (0 = off)</span><span>{settings.assist.toFixed(2)}</span></div>
                <input type="range" min="0" max="1" step="0.05" value={settings.assist} onChange={(e) => setSettings({ ...settings, assist: parseFloat(e.target.value) })} className="w-full accent-[#ff007f]" />
              </div>
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs text-gray-400"><span>Reticle / Look Sensitivity</span><span>{settings.sensitivity.toFixed(2)}x</span></div>
                <input type="range" min="0.25" max="2.5" step="0.05" value={settings.sensitivity} onChange={(e) => setSettings({ ...settings, sensitivity: parseFloat(e.target.value) })} className="w-full accent-[#00f3ff]" />
              </div>
            </div>
          <div className="p-5 shrink-0 rounded-2xl bg-[#0e051a] border border-[#ff007f]/30 space-y-3">
            <h3 className="text-xs font-extrabold text-[#ff007f] uppercase tracking-widest">Difficulty</h3>
            <p className="text-[11px] text-gray-400">Easy: fewer, weaker enemies, less damage taken. Medium: the baseline ride. Hard: more, tougher, faster-firing enemies, more damage taken. Fire rate, orb speed and damage taken apply right away; enemy health &amp; count apply on your next ride.</p>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_IDS.map((id) => (
                <button key={id} onClick={() => changeDifficulty(id)} className={`p-3 rounded-xl border text-center ${difficulty === id ? 'border-[#ff007f] bg-[#ff007f]/15 text-white' : 'border-white/15 bg-[#130724]'}`}><p className="text-xs font-black">{DIFFICULTIES[id].label}{difficulty === id ? ' ✓' : ''}</p><p className="text-[10px] text-gray-400 mt-1">{DIFFICULTIES[id].tagline}</p></button>
              ))}
            </div>
          </div>
          {/* BUILD 0.12 (playtest §6): 100% Mode is dev-panel only now —
              it no longer shows in Settings, where a normal player could
              tap it by accident and unlock everything. The toggle lives
              in the Dev Panel (see below). */}
          {/* Dev settings — ONLY while dev mode is on. Dev mode itself is
              hidden: tap the title wordmark 5 times fast on the landing
              screen to turn it on (see devmode.js). Nothing here shows
              otherwise. */}
          {dev.enabled && (
            <div className="p-5 shrink-0 rounded-2xl bg-[#0e051a] border border-amber-400/40 space-y-3">
              <h3 className="text-xs font-extrabold text-amber-300 uppercase tracking-widest">Dev Settings — testing only</h3>
              <p className="text-[11px] text-gray-400">Testing tools: skip the hub, jump to any night or level, fast-forward, auto-play, god mode. Tap the title wordmark 5 times fast to turn dev mode off again — or use the button below. The dev panel opens from the pause menu, the title screen, or Shift+D.</p>
              <button onClick={() => setDevPanelOpen(true)} className="w-full py-3 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 font-black tracking-widest text-sm active:scale-95">OPEN DEV PANEL</button>
              <button onClick={() => { if (confirmResetSave) resetSave(); else setConfirmResetSave(true); }} className="w-full py-3 rounded-xl bg-[#130724] border border-red-500/50 text-red-300 font-black tracking-widest text-sm active:scale-95">{confirmResetSave ? 'TAP AGAIN TO CONFIRM — ERASE SAVE' : 'RESET SAVE DATA'}</button>
              {confirmResetSave && <p className="text-[11px] text-red-300 text-center">This erases your story progress, unlocks and mirrors. It cannot be undone.</p>}
              <button onClick={() => { updateDev({ enabled: false }); setDevPanelOpen(false); }} className="w-full py-3 rounded-xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm active:scale-95">TURN DEV MODE OFF</button>
            </div>
          )}
          <button onClick={() => setScreen('landing')} className="w-full shrink-0 py-4 rounded-2xl bg-[#ff007f] text-white font-black tracking-widest">SAVE & RETURN</button>
        </div>
      )}

      {screen === 'hallway' && (
        <div className="absolute inset-0 z-10 flex flex-col justify-between p-5 pointer-events-none">
          <div className="flex justify-between items-center pointer-events-auto hud-interactive">
            <button onClick={() => setScreen('landing')} className="px-3.5 py-2 rounded-xl bg-[#0b0416]/90 border border-[#00f3ff]/40 text-[#00f3ff] text-xs font-bold flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" /><span>MENU</span></button>
            <div className="flex gap-2">
              {/* Settings gear: opens the dev panel while dev is on, Settings
                  when it is off. (BUILD 0.12: no longer a dev tap target.) */}
              <button onClick={() => { if (devRef.current.enabled) setDevPanelOpen(true); else setScreen('settings'); }} aria-label="Settings" className="px-3 py-2 rounded-xl bg-[#0b0416]/90 border border-white/20 text-gray-300 text-xs font-bold active:scale-95"><SettingsIcon className="w-4 h-4" /></button>
              {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
              {dev.enabled && <DevX />}
              <button onClick={() => setMirrorPanelOpen((v) => !v)} className="px-3.5 py-2 rounded-xl bg-[#0b0416]/90 border border-[#ff007f]/40 text-[#ff007f] text-xs font-extrabold tracking-widest active:scale-95">⬆ UPGRADES{mirrorToggleIds.length ? ` • ${mirrorToggleIds.filter((id) => !mirrorAllOff && !mirrorOff.includes(id)).length} ON` : ''}</button>
            </div>
          </div>
          <div className="flex flex-col items-start pointer-events-auto hud-interactive">
            <Joystick onChange={(x, y) => hallRef.current?.setMoveInput(x, y)} />
          </div>
          {mirrorPanelOpen && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-5 pointer-events-auto" onClick={() => setMirrorPanelOpen(false)}>
              <div className="w-full max-w-md bg-[#0b0416] border border-[#ff007f]/40 p-4 rounded-2xl text-left max-h-[82vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-2">
                  <p className="text-sm font-black text-[#ff007f] tracking-widest">⬆ UPGRADES</p>
                  <button onClick={() => setMirrorPanelOpen(false)} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-black">✕ CLOSE</button>
                </div>
                {renderMirrorToggles()}
              </div>
            </div>
          )}
        </div>
      )}

      {screen === 'gameplay' && (
        <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 pointer-events-none">
          <div className="space-y-2">
            {/* Header (BUILD 0.07): Chaos Coin display left, level name middle,
                integrity + pause right. No HUB button in-game. */}
            <div className="flex justify-between items-start gap-2">
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#090314]/85 border border-amber-400/50">
                <div className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center font-black text-black text-lg" style={{ background: 'radial-gradient(circle at 35% 30%, #fff7cc, #ffd94d 45%, #b8860b 100%)', boxShadow: '0 0 12px rgba(255,217,77,0.55), inset 0 0 0 2px rgba(120,72,0,0.55)' }}>⬡</div>
                <div>
                  <p className="text-2xl leading-none font-mono font-black text-amber-300">{(hud.coins ?? 0).toLocaleString()}</p>
                  <p className="text-[9px] font-black tracking-[0.3em] text-amber-200/70 mt-0.5">CHAOS</p>
                </div>
              </div>
              <div className="text-center pt-1">
                <p className="text-sm font-black tracking-[0.3em] uppercase text-white/90">{cfg.name}</p>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-[10px] text-gray-400 font-bold">{hud.fps} FPS</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#ff007f]/25 text-[#ff007f] text-[10px] font-black">{hud.combo}x</span>
                </div>
              </div>
              <div className="flex items-center gap-2 pointer-events-auto hud-interactive">
                <div className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-[#00f3ff]/30 text-right"><p className="text-[9px] text-gray-400 font-bold">INTEGRITY</p><p className="text-xs font-mono font-black">{Math.round((hud.health / (hud.maxHealth || 100)) * 100)}%</p></div>
                {mode === 'free' && <button onClick={cycleMode} className="px-3 py-2 rounded-xl bg-[#160829]/90 border border-[#00f3ff]/50 text-[#00f3ff] text-[10px] font-black flex items-center gap-1"><Compass className="w-3.5 h-3.5" /><span>{hud.mode}</span></button>}
                {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="px-3 py-2.5 rounded-xl bg-[#090314]/85 border border-amber-400/50 text-amber-300 text-xs font-bold">⚙ DEV</button>}
                {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry, right
                    next to pause. */}
                {dev.enabled && <DevX />}
                {/* Settings gear: opens pause (the in-game settings). */}
                <button onClick={openPause} aria-label="Settings" className="px-3 py-2.5 rounded-xl bg-[#090314]/85 border border-white/20 text-gray-300 active:scale-95"><SettingsIcon className="w-4 h-4" /></button>
                <button onClick={openPause} className="px-3 py-2.5 rounded-xl bg-[#090314]/85 border border-white/20 text-xs font-bold">⏸ PAUSE</button>
              </div>
            </div>
            <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden"><div className="h-full g-bar" style={{ width: `${hud.progressPct}%` }} /></div>
            {hud.bossState && (
              <div className="w-full bg-[#12041f]/95 border border-[#ff0055] p-2.5 rounded-xl space-y-1 shadow-[0_0_25px_rgba(255,0,85,0.5)]">
                <div className="flex justify-between text-[10px] font-black text-[#ff0055] tracking-widest"><span>{hud.bossState.name}</span><span>{hud.bossState.hp} / {hud.bossState.maxHp} HP</span></div>
                <div className="w-full bg-black/60 h-2 rounded-full overflow-hidden"><div className="h-full g-boss" style={{ width: `${(hud.bossState.hp / hud.bossState.maxHp) * 100}%` }} /></div>
              </div>
            )}
          </div>

          {/* Side bars (BUILD 0.07): EMP-type upgrades with cooldown on the
              left and right edges, like the marked-up mockup. No portraits.
              The LANTERN ability is scrapped — the neon underglow is the
              light source, so the left bar carries a NEON chip instead, and
              the chip is a TOGGLE (BUILD 0.12): tap it to switch the
              underglow on/off mid-ride, once it is bought. The Exhaust
              Boost (catalog #7) rides the right bar with Overdrive once
              bought — tap BOOST for the 4-second burst. */}
          {(() => {
            const abs = hud.abilities || [];
            const leftAbs = abs.filter((a) => a.id === 'shield' || a.id === 'brake');
            const rightAbs = abs.filter((a) => a.id === 'overdrive' || a.id === 'exhaust');
            const barBtn = (a) => (
              <button key={a.id} onClick={() => engineRef.current?.useAbility(a.id)} className={`w-16 py-2.5 rounded-xl border text-[9px] font-black tracking-wider ${a.active ? 'border-[#ffee00] text-black bg-[#ffee00]' : a.ready ? 'border-[#00f3ff] text-[#00f3ff] bg-[#0b0416]/90' : 'border-white/15 text-gray-500 bg-[#0b0416]/80'}`} style={!a.ready && !a.active ? { backgroundImage: `linear-gradient(0deg, rgba(0,243,255,0.25) ${a.pct * 100}%, transparent 0)` } : undefined}>{a.label}</button>
            );
            const ugOwned = (ownedRef.current || []).includes('neon-underglow');
            const neonChip = (
              <div className={`flex flex-col items-center gap-1.5 px-1.5 py-2 rounded-xl border ${hud.neon ? 'border-[#ff007f]/60 bg-[#0b0416]/90' : 'border-white/15 bg-[#0b0416]/70'}`}>
                <span className={`w-2.5 h-2.5 rounded-full ${hud.neon ? 'bg-[#ff007f] shadow-[0_0_10px_#ff007f]' : 'bg-gray-600'}`} />
                <span className={`text-[9px] font-black tracking-[0.2em] ${hud.neon ? 'text-[#ff007f]' : 'text-gray-500'}`} style={{ writingMode: 'vertical-rl' }}>NEON</span>
              </div>
            );
            return (<>
              <div className="absolute left-2 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-2 pointer-events-auto hud-interactive">
                {ugOwned
                  ? <button key="neon-toggle" onClick={() => setUnderglowToggle(!hud.neon)} aria-label="Toggle Neon Underglow" className="active:scale-95">{neonChip}</button>
                  : neonChip}
                {leftAbs.map(barBtn)}
              </div>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10 flex flex-col items-center gap-2 pointer-events-auto hud-interactive">
                <div className={`flex flex-col items-center gap-1.5 px-1.5 py-2 rounded-xl border ${hud.empCharge >= 100 ? 'border-[#00f3ff]/60 bg-[#0b0416]/90' : 'border-white/15 bg-[#0b0416]/70'}`}>
                  <Zap className={`w-4 h-4 ${hud.empCharge >= 100 ? 'text-[#00f3ff]' : 'text-gray-500'}`} />
                  <span className={`text-[9px] font-black tracking-[0.2em] ${hud.empCharge >= 100 ? 'text-[#00f3ff]' : 'text-gray-500'}`} style={{ writingMode: 'vertical-rl' }}>X-EMP</span>
                  <span className="text-[9px] font-mono font-black text-gray-400">{hud.empCharge}%</span>
                </div>
                {rightAbs.map(barBtn)}
              </div>
            </>);
          })()}

          <div ref={reticleRef} className="absolute left-0 top-0 w-8 h-8 rounded-full border-2 pointer-events-none" style={{ display: 'none', transition: 'transform 60ms linear' }}><div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" /></div>

          {(() => {
            const at = (d) => { const a = Math.atan2(-d.dpitch, -d.dyaw); return { a, left: `${50 + Math.cos(a) * 43}%`, top: `${50 + Math.sin(a) * 41}%` }; };
            return (<>
              {hud.hitDir && (() => { const s = at(hud.hitDir); return <div className="absolute pointer-events-none" style={{ left: s.left, top: s.top, width: 160, height: 160, transform: 'translate(-50%,-50%)', background: 'radial-gradient(circle, rgba(255,0,60,0.8), transparent 68%)', opacity: Math.max(0, 1 - hud.hitDir.age / 1.4) }} />; })()}
              {settings.warnings !== false && hud.threats.filter((t) => !t.on).map((t, i) => { const s = at(t); return <div key={i} className="absolute pointer-events-none text-[#ff3366] font-black animate-pulse" style={{ left: s.left, top: s.top, transform: `translate(-50%,-50%) rotate(${s.a}rad)`, fontSize: 26 }}>➤</div>; })}
            </>);
          })()}
          {settings.compass && hud.hint && !hud.hint.on && (() => {
            const a = Math.atan2(-hud.hint.dpitch, -hud.hint.dyaw);
            return (
              <div className="absolute left-1/2 top-1/2 pointer-events-none" style={{ transform: `translate(${Math.cos(a) * 34}vmin, ${Math.sin(a) * 34}vmin)` }}>
                <div className="text-[#ffee00] text-3xl font-black -translate-x-1/2 -translate-y-1/2" style={{ transform: `translate(-50%,-50%) rotate(${a}rad)` }}>➤</div>
                <p className="text-[9px] font-black text-[#ffee00] whitespace-nowrap -translate-x-1/2 text-center">{hud.hint.name} • {hud.hint.dist}m</p>
              </div>
            );
          })()}
          {hud.combatAlert && <div className="self-center px-5 py-2 rounded-full bg-[#ff0055]/90 border border-white text-xs font-black tracking-widest uppercase animate-pulse flex items-center gap-2"><AlertTriangle className="w-4 h-4" /><span>{hud.combatAlert}</span></div>}

          <div className="space-y-2">
            {hud.mode !== 'RAIL_SPLINE' && (
              <div className="flex items-center justify-center gap-2 pointer-events-auto hud-interactive bg-[#090314]/85 p-2 rounded-2xl border border-[#00f3ff]/30 w-fit mx-auto">
                <button onPointerDown={() => engineRef.current?.setMoveInput(1, 0)} onPointerUp={() => engineRef.current?.setMoveInput(0, 0)} onPointerLeave={() => engineRef.current?.setMoveInput(0, 0)} className="px-4 py-2 rounded-xl bg-[#180a2e] text-xs font-black text-[#00f3ff]">▲ FWD</button>
                <button onPointerDown={() => engineRef.current?.jump()} className="px-4 py-2 rounded-xl bg-[#ff007f] text-xs font-black">JUMP / ASCEND</button>
                <button onPointerDown={() => engineRef.current?.setMoveInput(-1, 0)} onPointerUp={() => engineRef.current?.setMoveInput(0, 0)} onPointerLeave={() => engineRef.current?.setMoveInput(0, 0)} className="px-4 py-2 rounded-xl bg-[#180a2e] text-xs font-black text-gray-300">▼ BACK</button>
              </div>
            )}
            {/* Bottom row (BUILD 0.07): weapon name centered, circular EMP
                button bottom-right like the mockup. Abilities live on the
                side bars now; the LANTERN button is gone. */}
            <div className="flex items-end justify-between gap-2">
              <div className="flex-1" />
              <div className="bg-[#090314]/90 border border-[#00f3ff]/35 px-4 py-2.5 rounded-2xl pointer-events-auto hud-interactive text-center">
                <p className="text-xs font-black text-[#ff007f] uppercase">{cfg.weaponName}</p>
                <p className="text-[10px] text-gray-300">{(settings.controlMode || 'cinematic') === 'manual' ? 'Drag to look • tap to shoot • swipe UP for EMP' : 'Drag to aim & peek • tap to shoot'}</p>
              </div>
              <div className="flex-1 flex justify-end items-end gap-2 pointer-events-auto hud-interactive">
                {(settings.controlMode || 'cinematic') === 'manual' && <button onClick={() => engineRef.current?.turnAround()} className="px-3 py-2 rounded-xl bg-[#160829] border border-[#ffee00]/50 text-[#ffee00] font-black text-xs">⟲ REAR</button>}
                <button onClick={() => engineRef.current?.triggerEMP()} disabled={hud.empCharge < 100} aria-label="X-EMP" className={`w-14 h-14 shrink-0 rounded-full border-2 font-black flex flex-col items-center justify-center ${hud.empCharge >= 100 ? 'border-[#00f3ff] text-[#00f3ff] bg-[#0b0416]/90 animate-pulse' : 'border-white/15 text-gray-500 bg-[#0b0416]/80'}`}><Zap className="w-5 h-5" /><span className="text-[8px] tracking-widest">{hud.empCharge >= 100 ? 'EMP' : `${hud.empCharge}%`}</span></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {screen === 'cards' && cards && <Cards key={cards.next + cards.segments[0].beats[0].text} segments={cards.segments} playClip={playClip} stopClip={stopClipAudio} onDone={() => { if (cards.next === 'landing') setMode('free'); continueAfterCards(cards.next); }} />}

      {screen === 'quest' && (
        <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 pointer-events-none">
          <div className="flex justify-between items-start gap-2">
            <div className="px-3.5 py-2 rounded-xl bg-[#090314]/85 border border-[#00f3ff]/40 max-w-[72%] space-y-1">
              <p className="text-[10px] font-black tracking-widest text-[#ff007f] uppercase">{NIGHTS[night].title}</p>
              {qstate && qstate.objectives.map((o) => <p key={o.id} className={`text-xs ${o.done ? 'line-through text-gray-500' : o.locked ? 'text-gray-500' : 'text-white'}`}>{o.done ? '✓' : o.locked ? '🔒' : '▸'} {o.label}{o.count > 1 && !o.done ? ` (${o.progress}/${o.count})` : ''}</p>)}
            </div>
            <div className="flex gap-2 pointer-events-auto hud-interactive">
              {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-amber-400/50 text-amber-300 text-[10px] font-bold">⚙ DEV</button>}
              {/* BUILD 0.12 — CART WORKS is open to every player now (was
                  dev-only): the builder fits Nightmare Town parts onto the
                  cart in the east bay. The ❓ button re-opens the kart
                  guide that first appears after Night 1. */}
              <button onClick={openCartBuilder} className="px-3 py-2 rounded-xl bg-[#ff007f]/90 border border-[#ff2e9a] text-white text-[10px] font-black tracking-widest active:scale-95">🔧 CART WORKS</button>
              <button onClick={() => setKartGuideOpen(true)} aria-label="Kart guide" className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-[#00f3ff]/50 text-[#00f3ff] text-[10px] font-black tracking-widest active:scale-95">❓ KART GUIDE</button>
              {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
              {dev.enabled && <DevX />}
              {/* Settings gear: opens pause (the in-game settings). */}
              <button onClick={openPause} aria-label="Settings" className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-gray-300 active:scale-95"><SettingsIcon className="w-4 h-4" /></button>
              <button onClick={openPause} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-[10px] font-bold">⏸ PAUSE</button>
              {settings.allowSkip && <button onClick={() => questRef.current?.skip()} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-[10px] font-bold">SKIP ▶▶</button>}
            </div>
          </div>
          {settings.questArrow !== false && qstate && qstate.target && !qstate.complete && (() => {
            const t = qstate.target, a = -Math.PI / 2 - t.dyaw;
            const onTarget = Math.abs(t.dyaw) < 0.087; // 5° = on-target
            const acc = Math.max(0, Math.min(1, 1 - Math.abs(t.dyaw) / (Math.PI / 2)));
            return <div className="absolute pointer-events-none text-center" style={{ left: `${50 + Math.cos(a) * 30}%`, top: `${44 + Math.sin(a) * 22}%`, transform: 'translate(-50%,-50%)', transition: 'left 100ms linear, top 100ms linear' }}><div className="text-3xl font-black" style={{ color: onTarget ? '#00ff88' : '#ffee00', transform: `rotate(${a}rad)`, transition: 'transform 100ms linear' }}>➤</div><p className="text-[10px] font-black whitespace-nowrap" style={{ color: onTarget ? '#00ff88' : '#ffee00' }}>{t.label} • {t.dist}m{onTarget ? ' • ON TARGET' : ''}</p><div className="w-16 h-1 mx-auto mt-1 rounded bg-white/20 overflow-hidden"><div className="h-full rounded" style={{ width: `${Math.round(acc * 100)}%`, background: onTarget ? '#00ff88' : '#ffee00', transition: 'width 100ms linear' }} /></div></div>;
          })()}
          <div className="flex items-end justify-between">
            {(settings.questControl || 'stick') === 'stick'
              ? <div className="pointer-events-auto hud-interactive"><Joystick onChange={(x, y) => questRef.current?.setMoveInput(x, y)} /></div>
              : <div className="pointer-events-auto hud-interactive px-3.5 py-2 rounded-xl bg-[#090314]/85 border border-[#00f3ff]/30 text-[11px] font-bold text-[#00f3ff]">{(settings.questControl || 'stick') === 'tap' ? 'TAP TO WALK' : 'WASD / ARROWS TO MOVE'}</div>}
            <p className="text-[10px] text-gray-400 text-right">{(settings.questControl || 'stick') === 'stick' ? 'Left: move • drag to turn • tap to walk' : (settings.questControl || 'stick') === 'tap' ? 'Tap to walk • drag to turn' : 'WASD: move • drag to turn'}</p>
          </div>
        </div>
      )}

      {/* Cart builder — CART WORKS (BUILD 0.05; open to all players in
          0.12). Bottom sheet over the hub; the camera is already eased
          onto the cart in the east bay, so equips show live on the 3D
          cart behind this panel. Unfound parts show as locked with NO
          hiding-spot hint. */}
      {screen === 'quest' && builderOpen && builderState && (
        <div className="absolute inset-x-0 bottom-0 z-40 px-4 pb-4 pointer-events-none">
          <div className="pointer-events-auto hud-interactive max-w-md mx-auto max-h-[62vh] overflow-y-auto rounded-2xl bg-[#0e051a]/95 border border-[#ff007f]/60 p-4 space-y-3 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-black tracking-widest text-[#ff2e9a] uppercase">Dream Central • Cart Works</p>
                <h2 className="text-lg font-black tracking-widest">CUSTOMIZE THE CART</h2>
                <p className="text-[11px] text-gray-400">Stage {builderState.stage} — {STAGE_NAMES[builderState.stage]} • {builderState.found.length}/{CUSTOM_PARTS.length} found • {builderState.equipped.length} equipped</p>
              </div>
              <button onClick={closeCartBuilder} aria-label="Close cart builder" className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-gray-300 text-xs font-black shrink-0">✕</button>
            </div>
            <div className="space-y-2">
              {CUSTOM_PARTS.map((def) => {
                const isEquipped = builderState.equipped.includes(def.id);
                const isFound = builderState.found.includes(def.id);
                const stageOk = builderState.stage >= def.minStage;
                const status = isEquipped ? 'equipped' : !isFound ? 'unfound' : !stageOk ? 'stage-locked' : 'ready';
                return (
                  <div key={def.id} className={`rounded-xl border p-3 ${status === 'equipped' ? 'border-[#ff007f] bg-[#ff007f]/15' : 'border-white/15 bg-[#130724]'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span><span className="text-[9px] font-black tracking-widest text-[#00f3ff] uppercase">{def.slot}</span><span className="block text-sm font-black">{def.name}</span></span>
                      {status === 'equipped' && <button onClick={() => toggleEquip(def.id)} className="px-3 py-2 rounded-xl bg-[#ff007f] text-white text-[11px] font-black shrink-0 active:scale-95">✓ EQUIPPED — REMOVE</button>}
                      {status === 'ready' && <button onClick={() => toggleEquip(def.id)} className="px-3 py-2 rounded-xl border border-[#ff007f] bg-[#ff007f]/10 text-white text-[11px] font-black shrink-0 active:scale-95">EQUIP</button>}
                      {status === 'stage-locked' && <span className="px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-gray-500 text-[11px] font-black shrink-0">🔒 NEEDS STAGE {def.minStage}</span>}
                      {status === 'unfound' && <span className="px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-gray-500 text-[11px] font-black shrink-0">🔒 NOT FOUND YET</span>}
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">{def.effect}</p>
                    {status === 'stage-locked' && <p className="text-[10px] text-amber-300/90 mt-1">Found, but this cart is only Stage {builderState.stage} ({STAGE_NAMES[builderState.stage]}). Reach Stage {def.minStage} ({STAGE_NAMES[def.minStage]}) to fit it.</p>}
                    {status === 'unfound' && <p className="text-[10px] text-gray-500 mt-1">Find it in Nightmare Town — through the pink door in the tavern — to fit it here.</p>}
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-gray-500 text-center">Parts are found in Nightmare Town (the pink door in the tavern) and fitted here. Equipped parts ride on the rail — visuals + speed, handling, and shield effects. Open frame at every stage; Ego always visible.</p>
          </div>
        </div>
      )}

      {/* Kart guide (BUILD 0.12): first use / after the first level. Directs
          the player to the kart and explains the Chaos Coin upgrades. */}
      {screen === 'quest' && kartGuideOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-[#0e051a] border border-[#ff007f]/50 p-5 space-y-3 max-h-[86vh] overflow-y-auto">
            <h2 className="text-lg font-black tracking-widest text-center text-[#ff007f]">YOUR KART, YOUR UPGRADES</h2>
            <p className="text-[11px] text-gray-400 text-center -mt-1">The cart in the east bay is yours to build — and Chaos Coins are how you pay for it.</p>
            <div className="text-sm text-gray-200 space-y-1.5">
              <p><b className="text-white">🔧 CART WORKS:</b> tap the pink CART WORKS button up top to open the builder. It fits parts onto the cart in the east bay — you watch it change live.</p>
              <p><b className="text-white">⬡ Chaos Coins:</b> you earn them on the rail — shooters 1, divers 1, snipers 2, tanks 3, bosses 20 — and they bank at the end of every ride, win or lose. Spend them between nights in the garage shop: Neon Underglow (100 coins — top speed +8%, see further in the dark) and Exhaust Boost (90 coins — a 4-second burst on the rail).</p>
              <p><b className="text-white">Nightmare Town:</b> 7 cart parts are hidden out there — tires, rims, spoiler, shield, turbo, exhaust, glow. Walk through the pink NIGHTMARE TOWN door in the north wall of this tavern to hunt for them, then fit what you find in CART WORKS. A part only fits once your cart reaches its stage.</p>
              <p><b className="text-white">Hall of Mirrors:</b> the cyan door in the north wall takes you to the Mirror Hub, where you replay beaten nights with your upgrades riding along.</p>
            </div>
            <button onClick={() => dismissKartGuide(true)} className="w-full py-3 rounded-2xl bg-[#ff007f] text-white font-black tracking-widest">🔧 OPEN CART WORKS</button>
            <button onClick={() => dismissKartGuide(false)} className="w-full py-2.5 rounded-2xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm">GOT IT</button>
          </div>
        </div>
      )}

      {pauseOpen && (screen === 'quest' || screen === 'gameplay') && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-xs rounded-2xl bg-[#0e051a] border border-[#00f3ff]/40 p-5 space-y-4">
            <h2 className="text-lg font-black tracking-widest text-center">PAUSED</h2>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Controls — {screen === 'quest' ? 'quest hub' : 'rail'}</p>
              <div className="grid grid-cols-3 gap-2">
                {[['stick', 'JOYSTICK'], ['tap', 'TAP'], ['keys', 'KEYS']].map(([id, label]) => (
                  <button key={id} onClick={() => setSettings({ ...settings, questControl: id })} className={`py-2.5 rounded-xl border text-[11px] font-black ${(settings.questControl || 'stick') === id ? 'border-[#00f3ff] bg-[#00f3ff]/15 text-[#00f3ff]' : 'border-white/15 bg-[#130724] text-gray-300'}`}>{label}</button>
                ))}
              </div>
              <p className="text-[10px] text-gray-500">Joystick: on-screen stick • Tap: tap the ground to walk • Keys: WASD / arrows.</p>
            </div>
            {screen === 'gameplay' && (
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Rail camera</p>
                <div className="grid grid-cols-2 gap-2">
                  {[['cinematic', 'CINEMATIC', 'Directed camera. Steer the reticle.'], ['manual', 'MANUAL', 'You turn the camera (360°).']].map(([id, label, sub]) => (
                    <button key={id} onClick={() => setSettings({ ...settings, controlMode: id })} className={`p-3 rounded-xl border text-left ${(settings.controlMode || 'cinematic') === id ? 'border-[#00f3ff] bg-[#00f3ff]/10' : 'border-white/15 bg-[#130724]'}`}><p className="text-[11px] font-black">{label}</p><p className="text-[10px] text-gray-400 mt-1">{sub}</p></button>
                  ))}
                </div>
              </div>
            )}
            {screen === 'gameplay' && mode === 'free' && (
              <div className="space-y-2">
                {renderMirrorToggles()}
              </div>
            )}
            <label className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">Mute audio</span><input type="checkbox" checked={settings.muted} onChange={(e) => setSettings({ ...settings, muted: e.target.checked })} className="w-5 h-5 accent-[#ff007f]" /></label>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-400"><span>Look sensitivity</span><span>{settings.sensitivity.toFixed(2)}x</span></div>
              <input type="range" min="0.25" max="2.5" step="0.05" value={settings.sensitivity} onChange={(e) => setSettings({ ...settings, sensitivity: parseFloat(e.target.value) })} className="w-full accent-[#00f3ff]" />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Difficulty</p>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTY_IDS.map((id) => (
                  <button key={id} onClick={() => changeDifficulty(id)} className={`py-2.5 rounded-xl border text-[11px] font-black ${difficulty === id ? 'border-[#ff007f] bg-[#ff007f]/15 text-white' : 'border-white/15 bg-[#130724] text-gray-300'}`}>{DIFFICULTIES[id].label}{difficulty === id ? ' ✓' : ''}</button>
                ))}
              </div>
              <p className="text-[10px] text-gray-500">Fire rate, orb speed and damage taken apply right away; enemy health &amp; count apply on your next ride.</p>
            </div>
            <button onClick={closePause} className="w-full py-3.5 rounded-2xl bg-[#ff007f] text-white font-black tracking-widest">RESUME</button>
            {/* BUILD 0.12 — RETURN TO TAVERN (playtest §5): rail runs only,
                story mode only. Coins earned this ride bank first; the
                night stays where it is. */}
            {screen === 'gameplay' && mode === 'story' && (<>
              <button onClick={quitRunToTavern} className="w-full py-3 rounded-2xl bg-[#0e051a] border border-[#00f3ff]/50 text-[#00f3ff] font-black tracking-widest">RETURN TO TAVERN</button>
              <p className="text-[10px] text-gray-500 text-center -mt-2">Coins earned this ride are banked — the night stays where it is.</p>
            </>)}
            {dev.enabled && <button onClick={() => { closePause(); setDevPanelOpen(true); }} className="w-full py-3 rounded-2xl bg-amber-400/15 border border-amber-400/50 text-amber-200 font-black tracking-widest">⚙ DEV PANEL</button>}
            <button onClick={quitToMenu} className="w-full py-2.5 rounded-2xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm">QUIT TO MENU</button>
          </div>
        </div>
      )}

      {controlPickerOpen && screen === 'gameplay' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-xs rounded-2xl bg-[#0e051a] border border-[#00f3ff]/40 p-5 space-y-4">
            <h2 className="text-lg font-black tracking-widest text-center">CHOOSE YOUR CONTROLS</h2>
            <p className="text-[11px] text-gray-400 text-center -mt-2">Pick how you want to play this session. You can change it anytime from the pause menu.</p>
            <div className="grid grid-cols-2 gap-2">
              {[['cinematic', 'CINEMATIC', 'Camera is directed. You steer the reticle — drag to peek left / right.'], ['manual', 'MANUAL', 'You turn the camera yourself (360°).']].map(([id, label, sub]) => (
                <button key={id} onClick={() => { const next = { ...settings, controlMode: id }; setSettings(next); if (engineRef.current) engineRef.current.cfg.settings = next; setControlPickerOpen(false); engineRef.current?.resume(); }} className={`p-3 rounded-xl border text-left ${(settings.controlMode || 'cinematic') === id ? 'border-[#00f3ff] bg-[#00f3ff]/10' : 'border-white/15 bg-[#130724]'}`}><p className="text-xs font-black">{label}</p><p className="text-[10px] text-gray-400 mt-1">{sub}</p></button>
              ))}
            </div>
          </div>
        </div>
      )}

      {screen === 'garage' && (() => {
        const c = applyUpgrades(resolveConfig({}), owned), N = NIGHTS[night];
        return (
          <div className="relative z-10 h-full flex flex-col items-center justify-between px-6 py-12 g-bg max-w-md mx-auto">
            {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
            {dev.enabled && <div className="absolute top-4 right-4 z-30"><DevX /></div>}
            <div className="text-center space-y-2 mt-6"><p className="text-xs font-bold text-[#ff007f] tracking-widest">CART READY</p><h2 className="text-2xl font-black">{N.title.split(': ')[1]}</h2></div>
            <div className="w-full p-5 rounded-2xl bg-[#110622] border border-[#00f3ff]/30 space-y-2">
              <p className="text-[11px] text-gray-400 uppercase font-bold">Signs noticed</p><p className="text-sm"><b className="text-[#00f3ff]">{owned.filter((id) => /^sign-\d$/.test(id)).length}</b> of 4{owned.some((id) => id.startsWith('sign-bonus')) ? ' • the Third X found' : ''} • Ego feels stronger</p>
              <p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Cart parts</p><p className="text-sm">{c.cartParts.join(' • ') || 'none yet'}</p>
              <p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Chaos Coins</p>
              <p className="text-sm"><b className="text-amber-300 text-lg">{(save?.coins ?? 0).toLocaleString()}</b> <span className="text-gray-400">banked — earn more on the rail</span></p>
              {/* BUILD 0.12 — Chaos Coin shop: Neon Underglow + Exhaust
                  Boost are bought here with banked Chaos Coins. Underglow
                  is toggleable and defaults OFF on purchase; Exhaust Boost
                  needs Night 2 (Stage 2). */}
              <p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Neon lights</p>
              {owned.includes('neon-underglow') ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm"><b className="text-[#ff007f]">Neon Underglow</b> — top speed +8%, see further in the dark while on</p>
                  <button onClick={() => setUnderglowToggle(!(save && save.underglowOn))} className={`shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-black tracking-widest active:scale-95 ${save && save.underglowOn ? 'bg-[#ff007f] text-white' : 'bg-[#130724] border border-[#ff007f]/50 text-[#ff007f]'}`}>{save && save.underglowOn ? 'ON' : 'OFF'}</button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm"><b className="text-[#ff007f]">Neon Underglow</b> — 100 Chaos Coins • top speed +8%, see further in the dark</p>
                  <button disabled={(save?.coins ?? 0) < 100} onClick={() => buyUpgrade('neon-underglow', 100)} className="shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-black tracking-widest bg-[#ff007f] text-white active:scale-95 disabled:opacity-40 disabled:bg-gray-700">BUY 100</button>
                </div>
              )}
              <p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Boost</p>
              {owned.includes('ability-exhaust') ? (
                <p className="text-sm"><b className="text-[#00f3ff]">Exhaust Boost</b> — BOOST button on the rail: sudden burst forward for 4s</p>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm"><b className="text-[#00f3ff]">Exhaust Boost</b> — 90 Chaos Coins • sudden burst forward for 4s{night < 1 ? ' • needs Night 2 (Stage 2)' : ''}</p>
                  <button disabled={(save?.coins ?? 0) < 90 || night < 1} onClick={() => buyUpgrade('ability-exhaust', 90)} className="shrink-0 px-3 py-1.5 rounded-xl text-[10px] font-black tracking-widest bg-[#00f3ff] text-black active:scale-95 disabled:opacity-40 disabled:bg-gray-700">BUY 90</button>
                </div>
              )}
              {(() => { const kit = equippedForStage(loadSandboxDev().equipped || [], c.cartParts); return (<><p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Nightmare Town kit</p><p className="text-sm">{kit.length ? CUSTOM_PARTS.filter((p) => kit.includes(p.id)).map((p) => p.name).join(' • ') : 'none equipped — fit parts in CART WORKS in the tavern'}</p></>); })()}
              <p className="text-[11px] text-gray-400 uppercase font-bold pt-2">Abilities</p>
              {c.abilities.length ? c.abilities.map((id) => <p key={id} className="text-sm"><b className="text-[#00f3ff]">{ABILITIES[id].label}</b> — {ABILITIES[id].desc}</p>) : <p className="text-sm text-gray-400">none yet</p>}
            </div>
            <button onClick={rideNight} className="w-full max-w-xs py-4 rounded-2xl g-next text-black font-black tracking-widest">RIDE THE RAIL</button>
          </div>);
      })()}

      {screen === 'upgrade' && offer && (
        <div className="relative z-10 h-full flex flex-col items-center justify-between px-6 py-12 g-bg max-w-md mx-auto">
          <div className="text-center mt-6 space-y-2"><p className="text-xs font-bold text-[#ff007f] tracking-widest">THE CART CAN TAKE ONE MORE PART</p><h2 className="text-2xl font-black">CHOOSE AN UPGRADE</h2></div>
          <div className="w-full space-y-3">{offer.map((id) => <button key={id} onClick={() => pickUpgrade(id)} className="w-full p-4 rounded-2xl bg-[#110622] border border-[#ff007f]/40 text-left active:scale-95"><p className="font-black">{UPGRADES[id].name}</p><p className="text-xs text-gray-400 mt-1">{UPGRADES[id].desc}</p></button>)}</div>
          <div />
        </div>
      )}

      {screen === 'results' && result && (
        <div className="relative z-10 flex flex-col items-center justify-between h-full px-6 pt-12 pb-36 max-w-md mx-auto" style={{ background: `radial-gradient(120% 70% at 50% 0%, ${cfg.primaryHex}55, transparent 55%), radial-gradient(100% 60% at 50% 110%, ${cfg.secondaryHex}40, transparent 60%), #05020a` }}>
          {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
          {dev.enabled && <div className="absolute top-4 right-4 z-30"><DevX /></div>}
          <div className="text-center space-y-2 mt-6">
            {result.won ? <Award className="w-12 h-12 text-[#00f3ff] mx-auto" /> : <Skull className="w-12 h-12 text-[#ff0055] mx-auto" />}
            <p className="text-xs font-bold text-[#ff007f] tracking-widest uppercase">{result.won ? `MIRROR ${level} CONQUERED` : 'SYSTEMS FAILED'}</p>
            <h2 className="text-3xl font-black">{cfg.name}</h2>
          </div>
          <div className="w-full p-6 rounded-2xl bg-[#110622] border border-[#00f3ff]/30 space-y-4">
            {[['Chaos Coins Earned', (result.coins ?? 0).toLocaleString(), 'text-[#00f3ff]'], ['Nightmares Shattered', result.kills, 'text-white'], ['Weapon Accuracy', acc + '%', 'text-[#ff007f]']].map(([l, v, c]) => (
              <div key={l} className="flex justify-between items-center border-b border-white/10 pb-3 last:border-0 last:pb-0"><span className="text-sm text-gray-400">{l}</span><span className={`text-xl font-mono font-black ${c}`}>{v}</span></div>
            ))}
          </div>
          <div className="w-full space-y-3">
            {mode === 'story' ? (<>
              {result.won && night < 3 && <button onClick={() => { setOffer(NIGHTS[night].offer); setScreen('upgrade'); }} className="w-full py-4 rounded-2xl g-next text-black font-black tracking-widest">UPGRADE THE CART</button>}
              {result.won && night === 3 && <button onClick={() => goCards([{ cutscene: ENDING.cutscene, beats: ENDING.beats }], 'landing')} className="w-full py-4 rounded-2xl g-next text-black font-black tracking-widest">WAKE UP</button>}
              {!result.won && <button onClick={() => { setRunId((n) => n + 1); setScreen('gameplay'); }} className="w-full py-4 rounded-2xl g-btn text-white font-black tracking-widest">TRY THE RIDE AGAIN</button>}
              <button onClick={() => { if (mode === 'story' && result) persistResult(result.won); setMode('free'); setScreen('landing'); }} className="w-full py-4 rounded-2xl bg-[#180a2e] border border-[#ff007f]/40 font-bold tracking-widest">SAVE &amp; RETURN TO MENU</button>
            </>) : (<>
            {result.won && level < 4 && <button onClick={() => startLevel(level + 1)} className="w-full py-4 rounded-2xl g-next text-black font-black tracking-widest">NEXT MIRROR (WEAPON TIER {level + 1})</button>}
            {!result.won && <button onClick={() => startLevel(level)} className="w-full py-4 rounded-2xl g-btn text-white font-black tracking-widest">RETRY MIRROR {level}</button>}
            <button onClick={() => setScreen('hallway')} className="w-full py-4 rounded-2xl bg-[#180a2e] border border-[#ff007f]/40 font-bold tracking-widest">RETURN TO 3D MIRROR HALLWAY</button>
            </>)}
          </div>
        </div>
      )}
      {screen === 'sandbox' && (
        <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 pointer-events-none">
          <div className="flex justify-between items-start gap-2">
            <div className="px-3.5 py-2 rounded-xl bg-[#090314]/85 border border-[#ff2e9a]/40 space-y-1">
              <p className="text-[10px] font-black tracking-widest text-[#ff2e9a] uppercase">Nightmare Town • Cart-parts hunt</p>
              <p className="text-2xl font-mono font-black text-white leading-none">{sandboxHud ? `${sandboxHud.speedKmh} km/h` : '— km/h'}</p>
              <p className="text-xs text-[#00f3ff] font-bold">{sandboxHud ? sandboxHud.zone : 'Town Plaza'}</p>
              <p className="text-[11px] text-gray-300">Parts: <b className="text-[#ff2e9a]">{sandboxHud ? sandboxHud.partsFound.length : 0}/8</b>{sandboxHud && sandboxHud.shield ? ` • Shield: ${'●'.repeat(sandboxHud.shield.charges)}${'○'.repeat(Math.max(0, sandboxHud.shield.max - sandboxHud.shield.charges))}` : ''}{sandboxHud && sandboxHud.drifting ? ' • DRIFT!' : ''}{sandboxHud && sandboxHud.boosting ? ' • BOOST!' : ''}</p>
              <p className="text-[11px] text-gray-300">Chaos Coins: <b className="text-[#e8b84b]">⬡ {sandboxHud ? sandboxHud.coins : 0}</b>{sandboxHud && sandboxHud.onFoot ? ' • ON FOOT' : ''}</p>
            </div>
            <div className="flex gap-2 pointer-events-auto hud-interactive">
              {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-amber-400/50 text-amber-300 text-xs font-bold">⚙ DEV</button>}
              {/* BUILD 0.12 — pink ✕ (playtest §7): dev-panel entry. */}
              {dev.enabled && <DevX />}
              {/* Settings gear: opens the sandbox pause. */}
              <button onClick={() => { setSandboxPaused(true); sandboxRef.current?.setPaused(true); }} aria-label="Settings" className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-gray-300 active:scale-95"><SettingsIcon className="w-4 h-4" /></button>
              <button onClick={() => { setSandboxPaused(true); sandboxRef.current?.setPaused(true); }} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-xs font-bold">⏸ PAUSE</button>
              <button onClick={exitSandbox} className="px-3 py-2 rounded-xl bg-[#090314]/85 border border-white/20 text-xs font-bold">✕ EXIT</button>
            </div>
          </div>
          {sandboxHud && <div className="absolute top-[92px] right-4 pointer-events-none"><SandboxRadar hud={sandboxHud} /></div>}
          {sandboxToast && <div className="absolute left-1/2 top-24 -translate-x-1/2 px-4 py-2.5 rounded-xl bg-[#ff2e9a]/90 border border-white/40 text-sm font-black text-white text-center max-w-[85%]">{sandboxToast}</div>}
          <div className="flex items-end justify-between">
            <div className="pointer-events-auto hud-interactive"><Joystick onChange={(x, y) => sandboxRef.current?.setMoveInput(x, y)} /></div>
            <div className="flex flex-col items-end gap-2 pointer-events-auto hud-interactive">
              {sandboxHud?.interact && <button onClick={() => sandboxRef.current?.interact()} className="px-5 py-3.5 rounded-2xl bg-[#e8b84b]/85 border border-white/30 text-sm font-black text-black active:scale-95">✦ {sandboxHud.interact.label} (E)</button>}
              <button onClick={() => sandboxRef.current?.toggleOnFoot()} className="px-5 py-3.5 rounded-2xl bg-[#7b2fbe]/85 border border-white/30 text-sm font-black active:scale-95">{sandboxHud?.onFoot ? '🚗 GET IN THE CART (F)' : '🚶 GET OUT & WALK (F)'}</button>
              <button onPointerDown={() => sandboxRef.current?.setDrift(true)} onPointerUp={() => sandboxRef.current?.setDrift(false)} onPointerLeave={() => sandboxRef.current?.setDrift(false)} className="px-5 py-3.5 rounded-2xl bg-[#ff2e9a]/85 border border-white/30 text-sm font-black active:scale-95 touch-none">DRIFT</button>
              <div className="flex gap-2">
                <button onClick={() => sandboxRef.current?.resetCart()} className="px-3.5 py-2.5 rounded-xl bg-[#090314]/85 border border-white/20 text-xs font-bold">⟲ RESET (R)</button>
                <button onClick={() => sandboxRef.current?.toggleCamera()} className="px-3.5 py-2.5 rounded-xl bg-[#090314]/85 border border-[#00f3ff]/50 text-[#00f3ff] text-xs font-bold">CAM (C)</button>
              </div>
              <p className="text-[10px] text-gray-400 text-right pr-1">WASD drive • Space drift • R reset • C camera • F get out/in • E interact</p>
            </div>
          </div>
        </div>
      )}
      {/* Portal fade to black (sandbox -> real destination). */}
      {screen === 'sandbox' && sandboxFade > 0 && <div className="absolute inset-0 z-30 pointer-events-none bg-black" style={{ opacity: sandboxFade, transition: 'opacity 0.5s ease' }} />}
      {screen === 'sandbox' && sandboxGuideOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-[#0e051a] border border-[#ff2e9a]/50 p-5 space-y-3">
            <h2 className="text-lg font-black tracking-widest text-center text-[#ff2e9a]">NIGHTMARE TOWN</h2>
            <p className="text-[11px] text-gray-400 text-center -mt-1">The cart-parts hunt — through the pink door in the tavern.</p>
            <div className="text-sm text-gray-200 space-y-1.5">
              <p><b className="text-white">Drive:</b> WASD / arrows, or the joystick. Space = drift (release for boost). R = reset to the plaza. C = camera.</p>
              <p><b className="text-white">On foot:</b> press F to get out of the cart and walk around town. F again (near the cart) to climb back in. Drag to look around while walking.</p>
              <p><b className="text-white">Coins:</b> Chaos Coin clusters are scattered around town — collect them, they add up. The wishing well takes one coin.</p>
              <p><b className="text-white">Things to do:</b> ring the plaza bell, flip a card at the card shop, make a wish at the well — walk up and press E.</p>
              <p><b className="text-white">Portals:</b> 4 gates — Tavern (amber, south), Next Night (cyan, north), Mirror (silver, east), Real World (white, west). Each goes somewhere real, and each has a way back.</p>
              <p><b className="text-white">Parts:</b> 7 hidden cart parts to find — fit them in CART WORKS in the tavern.</p>
            </div>
            <button onClick={dismissSandboxGuide} className="w-full py-3 rounded-2xl bg-[#ff2e9a] text-white font-black tracking-widest">LET'S DRIVE</button>
          </div>
        </div>
      )}
      {screen === 'sandbox' && sandboxPaused && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6">
          <div className="w-full max-w-xs rounded-2xl bg-[#0e051a] border border-[#ff2e9a]/40 p-5 space-y-3">
            <h2 className="text-lg font-black tracking-widest text-center">PAUSED — SANDBOX</h2>
            <button onClick={() => { setSandboxPaused(false); sandboxRef.current?.setPaused(false); }} className="w-full py-3.5 rounded-2xl bg-[#ff2e9a] text-white font-black tracking-widest">RESUME</button>
            {dev.enabled && <button onClick={() => setDevPanelOpen(true)} className="w-full py-3 rounded-2xl bg-amber-400/15 border border-amber-400/50 text-amber-200 font-black tracking-widest">⚙ DEV PANEL</button>}
            <button onClick={exitSandbox} className="w-full py-2.5 rounded-2xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm">EXIT SANDBOX</button>
          </div>
        </div>
      )}
      {/* Dev-mode toggle feedback (5 fast taps on the title wordmark). */}
      {devToast && (
        <div className="absolute left-1/2 top-5 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black tracking-wide text-center max-w-[85%] shadow-[0_0_25px_rgba(255,191,0,0.5)]">{devToast}</div>
      )}
      {devPanelOpen && dev.enabled && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md bg-[#0e051a] border border-amber-400/50 rounded-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-black tracking-widest text-amber-300">⚙ DEV PANEL — TESTING ONLY</h2>
              <button onClick={() => setDevPanelOpen(false)} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-black">✕ CLOSE</button>
            </div>
            <p className="text-[11px] text-gray-400 -mt-2">Dev mode is on. Nothing here shows to normal players. Shift+D toggles this panel. The game keeps running behind it — watch the debug readout live.</p>
            <div className="rounded-xl border border-white/15 bg-[#130724] p-3 space-y-1 font-mono text-[11px]">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest font-sans">Debug</p>
              <p>Level: <span className="text-[#00f3ff]">{cfg.name}</span> • Night {night + 1} • {hud.progressPct}% • {hud.fps} FPS</p>
              <p>Enemies alive: {hud.enemiesAlive ?? '—'} • Kills: {hud.kills} • Health: {Math.round(hud.health)}/{hud.maxHealth}</p>
              <p>Boss: {hud.bossState ? `${hud.bossState.name} — ${hud.bossState.hp}/${hud.bossState.maxHp} HP` : '—'}</p>
              <p>Speed: {dev.speed}x • God: {dev.god || dev.autoPlay ? 'ON' : 'off'} • Auto-play: {dev.autoPlay ? 'ON' : 'off'} • No-attack: {dev.noAttack ? 'ON' : 'off'} • Screen: {screen}</p>
              <p>Difficulty: {DIFFICULTIES[difficulty].label} • Enemies alive includes boss</p>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Jump — story night (skips hub)</p>
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((n) => (
                  <button key={n} onClick={() => { setDevPanelOpen(false); devJumpToNight(n); }} className="py-2.5 rounded-xl border border-[#ff007f]/50 bg-[#ff007f]/10 text-xs font-black">NIGHT {n + 1}</button>
                ))}
              </div>
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest pt-1">Jump — free level / mirror</p>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((id) => (
                  <button key={id} onClick={() => { setDevPanelOpen(false); devJumpToLevel(id); }} className="py-2.5 rounded-xl border border-[#00f3ff]/50 bg-[#00f3ff]/10 text-xs font-black">LEVEL {id}</button>
                ))}
              </div>
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest pt-2">Sandbox — Nightmare Town</p>
              <button onClick={() => { setDevPanelOpen(false); enterSandbox(); }} className="w-full py-3 rounded-xl border border-[#ff2e9a]/60 bg-[#ff2e9a]/15 text-sm font-black tracking-widest">🏁 SANDBOX — NIGHTMARE TOWN</button>
              <p className="text-[10px] text-gray-500">Free-roam driving, 4 portals to real places, 7 hidden cart parts. Players reach it through the pink tavern door; this is the dev shortcut in. Found parts are fitted in the Dream Central cart builder (CART WORKS button, quest hub).</p>
              <div className="grid grid-cols-2 gap-2">
                <button disabled={screen !== 'sandbox'} onClick={() => sandboxRef.current?.testShieldHit()} className="py-2.5 rounded-xl border border-[#ff007f]/50 bg-[#ff007f]/10 text-[11px] font-black disabled:opacity-40">🛡 TEST SHIELD HIT</button>
                <button onClick={() => { const sb = sandboxRef.current; if (sb) sb.clearParts(); else { try { localStorage.setItem('dreamworld-sandbox-dev-v1', JSON.stringify({ parts: [], equipped: [], coins: [], wishes: 0, guideDismissed: false })); } catch { /* ignore */ } } }} className="py-2.5 rounded-xl border border-white/20 bg-white/5 text-[11px] font-black">CLEAR SANDBOX PARTS</button>
              </div>
              <p className="text-[10px] text-gray-500">Test hit fires one hit at the cart (also key T in the sandbox) — watch the shield absorb it. Shield: 1 charge, 8s recharge; with the Shield Booster part, 2 charges, 4s each. Clear parts resets the 7-part hunt (0/7) without touching the main save.</p>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Flow</p>
              {[['skipHub', 'Skip hub — story goes straight from cards to the rail'], ['skipCutscenes', 'Skip cutscenes — card scenes jump to the next screen'], ['skipDialogue', 'Skip dialogue — no banners or voice lines']].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">{label}</span><input type="checkbox" checked={dev[key]} onChange={(e) => updateDev({ [key]: e.target.checked })} className="w-5 h-5 accent-amber-400" /></label>
              ))}
              {screen === 'quest' && <button onClick={() => questRef.current?.skip()} className="w-full py-3 rounded-xl bg-[#130724] border border-white/20 font-black tracking-widest text-sm">SKIP QUEST NOW ▶▶</button>}
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Combat — rail only</p>
              <label className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">God mode — invincible</span><input type="checkbox" checked={dev.god} onChange={(e) => updateDev({ god: e.target.checked })} className="w-5 h-5 accent-amber-400" /></label>
              <label className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">Auto-play — level plays itself (implies god mode)</span><input type="checkbox" checked={dev.autoPlay} onChange={(e) => { const on = e.target.checked; updateDev({ autoPlay: on, speed: on && dev.speed === 1 ? 4 : dev.speed, god: on ? true : dev.god }); }} className="w-5 h-5 accent-amber-400" /></label>
              <label className="flex items-center justify-between cursor-pointer"><span className="text-sm text-gray-200">Enemies don't attack — they just exist / move (observe mode)</span><input type="checkbox" checked={dev.noAttack} onChange={(e) => updateDev({ noAttack: e.target.checked })} className="w-5 h-5 accent-amber-400" /></label>
              <div className="grid grid-cols-3 gap-2">
                <button disabled={screen !== 'gameplay'} onClick={() => engineRef.current?.devKillBoss()} className="py-2.5 rounded-xl border border-red-500/50 bg-red-500/10 text-[11px] font-black disabled:opacity-40">DEFEAT BOSS</button>
                <button disabled={screen !== 'gameplay'} onClick={() => engineRef.current?.devFinish(true)} className="py-2.5 rounded-xl border border-emerald-400/50 bg-emerald-400/10 text-[11px] font-black disabled:opacity-40">WIN LEVEL</button>
                <button disabled={screen !== 'gameplay'} onClick={() => engineRef.current?.devFinish(false)} className="py-2.5 rounded-xl border border-white/20 bg-white/5 text-[11px] font-black disabled:opacity-40">LOSE LEVEL</button>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Game speed</p>
              <div className="grid grid-cols-4 gap-2">
                {DEV_SPEEDS.map((s) => (
                  <button key={s} onClick={() => updateDev({ speed: s })} className={`py-2.5 rounded-xl border text-sm font-black ${dev.speed === s ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/15 bg-[#130724]'}`}>{s}x</button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-widest">Save</p>
              <button onClick={() => setHundred(!(save && save.hundred))} className="w-full py-3 rounded-xl bg-[#130724] border border-[#00f3ff]/50 text-[#00f3ff] font-black tracking-widest text-sm">{save && save.hundred ? '✓ 100% MODE: ON — TAP TO TURN OFF' : 'UNLOCK EVERYTHING (100% MODE)'}</button>
              <button onClick={() => { if (confirmResetSave) resetSave(); else setConfirmResetSave(true); }} className="w-full py-3 rounded-xl bg-[#130724] border border-red-500/50 text-red-300 font-black tracking-widest text-sm">{confirmResetSave ? 'TAP AGAIN TO CONFIRM — ERASE SAVE' : 'RESET SAVE DATA'}</button>
              {confirmResetSave && <p className="text-[11px] text-red-300 text-center">Erases story progress, unlocks and mirrors. Cannot be undone.</p>}
            </div>
            <button onClick={() => { updateDev({ enabled: false }); setDevPanelOpen(false); }} className="w-full py-3 rounded-2xl bg-[#180a2e] border border-white/15 font-bold tracking-widest text-sm">TURN DEV MODE OFF</button>
          </div>
        </div>
      )}
    </div>
  );
}
