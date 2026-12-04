// Cutscene narration voice clips (cs-prologue, cs-d1, cs-n1-intro + n1 outro).
// Generated Dec 2, 2026 with the podcast TTS pipeline: Chris = the locked
// podcast xFactor voice (avocado_v2:vd2_r8_rep1k_0145_v068_28k_g5k, speed 110);
// Ego = "Cranky Sandpaper" (avocado_v2:vdc_NOID29, speed 110) — cast from the
// voice catalog as the nearest fixed voice to "X's voice pretending to be
// Batman": male, American, low-pitched like X, deep rasp, warm throaty
// resonant timbre, growling tone. Matched by catalog entries only; nobody
// listened to or measured any audio. If Chris wants a different Ego, he can
// pick from samples — the clip ids below are stable, so only this file
// changes. Clips are 64kbps mono MP3 (voice is intelligible at 64k; the
// 13 clips total ~454 KB raw, ~605 KB base64) and served as Blob URLs —
// data URIs are flaky for audio in some browsers; a Blob URL plays
// everywhere. Same embedding mechanism as the theme/stills/GLB so the
// single-file build carries them. Clip ids match the S4 convention
// `<cutscene-id>-<beat>` (n1 outro = `n1-outro-1`).
import p1 from '../assets/voice/cs-prologue-1.mp3.b64?raw';
import p2 from '../assets/voice/cs-prologue-2.mp3.b64?raw';
import p3 from '../assets/voice/cs-prologue-3.mp3.b64?raw';
import p4 from '../assets/voice/cs-prologue-4.mp3.b64?raw';
import p5 from '../assets/voice/cs-prologue-5.mp3.b64?raw';
import p6 from '../assets/voice/cs-prologue-6.mp3.b64?raw';
import d1 from '../assets/voice/cs-d1-1.mp3.b64?raw';
import d2 from '../assets/voice/cs-d1-2.mp3.b64?raw';
import d3 from '../assets/voice/cs-d1-3.mp3.b64?raw';
import d4 from '../assets/voice/cs-d1-4.mp3.b64?raw';
import n1 from '../assets/voice/cs-n1-intro-1.mp3.b64?raw';
import n2 from '../assets/voice/cs-n1-intro-2.mp3.b64?raw';
import o1 from '../assets/voice/n1-outro-1.mp3.b64?raw';
// Chris's own voice, recorded Dec 2, 2026 (lines 1-10 of EGO-LINES-ORDERED):
// cs-prologue-3/4/5, cs-n1-intro-1/2 and n1-outro-1 REPLACE the TTS Ego
// clips; cs-n2-intro-1/2, n2-outro-1 and cs-n3-intro-1 are NEW (those
// lines were silent before). 64kbps mono MP3, same embedding as the rest.
import n2i1 from '../assets/voice/cs-n2-intro-1.mp3.b64?raw';
import n2i2 from '../assets/voice/cs-n2-intro-2.mp3.b64?raw';
import n2o from '../assets/voice/n2-outro-1.mp3.b64?raw';
import n3i1 from '../assets/voice/cs-n3-intro-1.mp3.b64?raw';
// Chris's own voice, recorded Dec 4, 2026 (EGO lines 1-37, this file):
// lines 1-10 REPLACE the Dec 2 takes above (same clip ids, new audio);
// lines 11-16 are NEW (cs-n3-intro-2, n3-outro-1, cs-n4-intro-1/2,
// cs-ending-1/3 — those lines were TTS/silent before); the prologue cart
// line ("Alright, now let's see how this baby rides") is a NEW bonus clip
// ('prologue-cart') for the hub prologue sequence. NOTE: line 37 ("It is
// ugly. It rolls. It is mine.") was NOT in the Dec 4 recording, so
// 'n1-done-1' keeps the Dec 2 TTS Ego clip until he records it.
import n3i2 from '../assets/voice/cs-n3-intro-2.mp3.b64?raw';
import n3o from '../assets/voice/n3-outro-1.mp3.b64?raw';
import n4i1 from '../assets/voice/cs-n4-intro-1.mp3.b64?raw';
import n4i2 from '../assets/voice/cs-n4-intro-2.mp3.b64?raw';
import end1 from '../assets/voice/cs-ending-1.mp3.b64?raw';
import end3 from '../assets/voice/cs-ending-3.mp3.b64?raw';
import prologueCart from '../assets/voice/prologue-cart.mp3.b64?raw';

// In-game dialogue clips (81) — every Narrator line in the quest stories.
// Clip ids follow the Narrator's convention (narrator.js _emit): line id,
// line-id-N for multi-beat lines, --vN for cycle variants. Voices: Chris =
// the locked xFactor voice; Ego = Cranky Sandpaper (same as the cutscenes);
// Doorknob = Piqued Gravel (avocado_v2:vdc_37945 — low, raspy, playful,
// older; provisional cast); Pendulum = Measured Sundial
// (avocado_v2:qvd_00325 — low, calm, precise, slow; provisional cast).
// The Doorknob/Pendulum casts are catalog-entry matches only, flagged for
// Chris to approve or replace. All 81 clips are 64k mono MP3 (~2.04 MB
// raw, ~2.72 MB base64).
// UPDATE Dec 4: Night 1 Ego dialogue (lines 17-36: n1-sign-1/2, n1-start,
// n1-wheel-1/2, n1-door-locked--v1/v2, n1-door-talk-2, n1-door-done,
// n1-lantern, n1-idle-* and the n2/n3/n4 sign clips) is now CHRIS's own
// voice from the Dec 4 recording (same clip ids, new .b64 files). Only
// n1-done-1 (line 37, not recorded Dec 4) still uses Cranky Sandpaper TTS.
import dn1sign1 from '../assets/voice/dialogue/n1-sign-1.mp3.b64?raw';
import dn1sign2 from '../assets/voice/dialogue/n1-sign-2.mp3.b64?raw';
import dn1sign3v1 from '../assets/voice/dialogue/n1-sign-3--v1.mp3.b64?raw';
import dn1sign3v2 from '../assets/voice/dialogue/n1-sign-3--v2.mp3.b64?raw';
import dn1start from '../assets/voice/dialogue/n1-start.mp3.b64?raw';
import dn1wheel1 from '../assets/voice/dialogue/n1-wheel-1.mp3.b64?raw';
import dn1wheel2 from '../assets/voice/dialogue/n1-wheel-2.mp3.b64?raw';
import dn1doorlockedv1 from '../assets/voice/dialogue/n1-door-locked--v1.mp3.b64?raw';
import dn1doorlockedv2 from '../assets/voice/dialogue/n1-door-locked--v2.mp3.b64?raw';
import dn1doortalk1 from '../assets/voice/dialogue/n1-door-talk-1.mp3.b64?raw';
import dn1doortalk2 from '../assets/voice/dialogue/n1-door-talk-2.mp3.b64?raw';
import dn1doortalk3 from '../assets/voice/dialogue/n1-door-talk-3.mp3.b64?raw';
import dn1doornext from '../assets/voice/dialogue/n1-door-next.mp3.b64?raw';
import dn1doordone from '../assets/voice/dialogue/n1-door-done.mp3.b64?raw';
import dn1lantern from '../assets/voice/dialogue/n1-lantern.mp3.b64?raw';
import dn1idlewheelsv1 from '../assets/voice/dialogue/n1-idle-wheels--v1.mp3.b64?raw';
import dn1idlewheelsv2 from '../assets/voice/dialogue/n1-idle-wheels--v2.mp3.b64?raw';
import dn1idlewheelsv3 from '../assets/voice/dialogue/n1-idle-wheels--v3.mp3.b64?raw';
import dn1idledoorknobv1 from '../assets/voice/dialogue/n1-idle-doorknob--v1.mp3.b64?raw';
import dn1idledoorknobv2 from '../assets/voice/dialogue/n1-idle-doorknob--v2.mp3.b64?raw';
import dn1idlelanternv1 from '../assets/voice/dialogue/n1-idle-lantern--v1.mp3.b64?raw';
import dn1idlelanternv2 from '../assets/voice/dialogue/n1-idle-lantern--v2.mp3.b64?raw';
import dn1idlecartv1 from '../assets/voice/dialogue/n1-idle-cart--v1.mp3.b64?raw';
import dn1idlecartv2 from '../assets/voice/dialogue/n1-idle-cart--v2.mp3.b64?raw';
import dn1idlecartv3 from '../assets/voice/dialogue/n1-idle-cart--v3.mp3.b64?raw';
import dn1done1 from '../assets/voice/dialogue/n1-done-1.mp3.b64?raw';
import dn1done2 from '../assets/voice/dialogue/n1-done-2.mp3.b64?raw';
import dn2sign1 from '../assets/voice/dialogue/n2-sign-1.mp3.b64?raw';
import dn2sign2 from '../assets/voice/dialogue/n2-sign-2.mp3.b64?raw';
import dn2sign3v1 from '../assets/voice/dialogue/n2-sign-3--v1.mp3.b64?raw';
import dn2sign3v2 from '../assets/voice/dialogue/n2-sign-3--v2.mp3.b64?raw';
import dn2start from '../assets/voice/dialogue/n2-start.mp3.b64?raw';
import dn2coil from '../assets/voice/dialogue/n2-coil.mp3.b64?raw';
import dn2beacon from '../assets/voice/dialogue/n2-beacon.mp3.b64?raw';
import dn2lever from '../assets/voice/dialogue/n2-lever.mp3.b64?raw';
import dn2doornext from '../assets/voice/dialogue/n2-door-next.mp3.b64?raw';
import dn2idlecoilsv1 from '../assets/voice/dialogue/n2-idle-coils--v1.mp3.b64?raw';
import dn2idlecoilsv2 from '../assets/voice/dialogue/n2-idle-coils--v2.mp3.b64?raw';
import dn2idlebeaconv1 from '../assets/voice/dialogue/n2-idle-beacon--v1.mp3.b64?raw';
import dn2idlebeaconv2 from '../assets/voice/dialogue/n2-idle-beacon--v2.mp3.b64?raw';
import dn2idleleverv1 from '../assets/voice/dialogue/n2-idle-lever--v1.mp3.b64?raw';
import dn2idleleverv2 from '../assets/voice/dialogue/n2-idle-lever--v2.mp3.b64?raw';
import dn2idlecartv1 from '../assets/voice/dialogue/n2-idle-cart--v1.mp3.b64?raw';
import dn2idlecartv2 from '../assets/voice/dialogue/n2-idle-cart--v2.mp3.b64?raw';
import dn2done from '../assets/voice/dialogue/n2-done.mp3.b64?raw';
import dn3sign1 from '../assets/voice/dialogue/n3-sign-1.mp3.b64?raw';
import dn3sign2 from '../assets/voice/dialogue/n3-sign-2.mp3.b64?raw';
import dn3sign3v1 from '../assets/voice/dialogue/n3-sign-3--v1.mp3.b64?raw';
import dn3sign3v2 from '../assets/voice/dialogue/n3-sign-3--v2.mp3.b64?raw';
import dn3start from '../assets/voice/dialogue/n3-start.mp3.b64?raw';
import dn3gear from '../assets/voice/dialogue/n3-gear.mp3.b64?raw';
import dn3talk1 from '../assets/voice/dialogue/n3-talk-1.mp3.b64?raw';
import dn3talk2 from '../assets/voice/dialogue/n3-talk-2.mp3.b64?raw';
import dn3talk3 from '../assets/voice/dialogue/n3-talk-3.mp3.b64?raw';
import dn3mirror from '../assets/voice/dialogue/n3-mirror.mp3.b64?raw';
import dn3doornext from '../assets/voice/dialogue/n3-door-next.mp3.b64?raw';
import dn3idlegearsv1 from '../assets/voice/dialogue/n3-idle-gears--v1.mp3.b64?raw';
import dn3idlegearsv2 from '../assets/voice/dialogue/n3-idle-gears--v2.mp3.b64?raw';
import dn3idlependulumv1 from '../assets/voice/dialogue/n3-idle-pendulum--v1.mp3.b64?raw';
import dn3idlependulumv2 from '../assets/voice/dialogue/n3-idle-pendulum--v2.mp3.b64?raw';
import dn3idlemirrorv1 from '../assets/voice/dialogue/n3-idle-mirror--v1.mp3.b64?raw';
import dn3idlemirrorv2 from '../assets/voice/dialogue/n3-idle-mirror--v2.mp3.b64?raw';
import dn3idlecartv1 from '../assets/voice/dialogue/n3-idle-cart--v1.mp3.b64?raw';
import dn3idlecartv2 from '../assets/voice/dialogue/n3-idle-cart--v2.mp3.b64?raw';
import dn3done from '../assets/voice/dialogue/n3-done.mp3.b64?raw';
import dn4sign1 from '../assets/voice/dialogue/n4-sign-1.mp3.b64?raw';
import dn4sign2 from '../assets/voice/dialogue/n4-sign-2.mp3.b64?raw';
import dn4sign3v1 from '../assets/voice/dialogue/n4-sign-3--v1.mp3.b64?raw';
import dn4sign3v2 from '../assets/voice/dialogue/n4-sign-3--v2.mp3.b64?raw';
import dn4start1 from '../assets/voice/dialogue/n4-start-1.mp3.b64?raw';
import dn4start2 from '../assets/voice/dialogue/n4-start-2.mp3.b64?raw';
import dn4coil from '../assets/voice/dialogue/n4-coil.mp3.b64?raw';
import dn4doornext from '../assets/voice/dialogue/n4-door-next.mp3.b64?raw';
import dn4idlecoilv1 from '../assets/voice/dialogue/n4-idle-coil--v1.mp3.b64?raw';
import dn4idlecoilv2 from '../assets/voice/dialogue/n4-idle-coil--v2.mp3.b64?raw';
import dn4idlesummitv1 from '../assets/voice/dialogue/n4-idle-summit--v1.mp3.b64?raw';
import dn4idlesummitv2 from '../assets/voice/dialogue/n4-idle-summit--v2.mp3.b64?raw';
import dn4idlecartv1 from '../assets/voice/dialogue/n4-idle-cart--v1.mp3.b64?raw';
import dn4idlecartv2 from '../assets/voice/dialogue/n4-idle-cart--v2.mp3.b64?raw';
import dn4idlecartv3 from '../assets/voice/dialogue/n4-idle-cart--v3.mp3.b64?raw';
import dn4done from '../assets/voice/dialogue/n4-done.mp3.b64?raw';

const toUrl = (b64) => {
  try {
    const bin = atob(b64.trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  } catch { return ''; }
};

export const VOICE_CLIPS = {
  'cs-prologue-1': toUrl(p1), 'cs-prologue-2': toUrl(p2), 'cs-prologue-3': toUrl(p3),
  'cs-prologue-4': toUrl(p4), 'cs-prologue-5': toUrl(p5), 'cs-prologue-6': toUrl(p6),
  'cs-d1-1': toUrl(d1), 'cs-d1-2': toUrl(d2), 'cs-d1-3': toUrl(d3), 'cs-d1-4': toUrl(d4),
  'cs-n1-intro-1': toUrl(n1), 'cs-n1-intro-2': toUrl(n2), 'n1-outro-1': toUrl(o1),
  'cs-n2-intro-1': toUrl(n2i1), 'cs-n2-intro-2': toUrl(n2i2), 'n2-outro-1': toUrl(n2o),
  'cs-n3-intro-1': toUrl(n3i1),
  'cs-n3-intro-2': toUrl(n3i2), 'n3-outro-1': toUrl(n3o),
  'cs-n4-intro-1': toUrl(n4i1), 'cs-n4-intro-2': toUrl(n4i2),
  'cs-ending-1': toUrl(end1), 'cs-ending-3': toUrl(end3),
  'prologue-cart': toUrl(prologueCart),
  // In-game dialogue (Narrator clip ids)
  'n1-sign-1': toUrl(dn1sign1),
  'n1-sign-2': toUrl(dn1sign2),
  'n1-sign-3--v1': toUrl(dn1sign3v1),
  'n1-sign-3--v2': toUrl(dn1sign3v2),
  'n1-start': toUrl(dn1start),
  'n1-wheel-1': toUrl(dn1wheel1),
  'n1-wheel-2': toUrl(dn1wheel2),
  'n1-door-locked--v1': toUrl(dn1doorlockedv1),
  'n1-door-locked--v2': toUrl(dn1doorlockedv2),
  'n1-door-talk-1': toUrl(dn1doortalk1),
  'n1-door-talk-2': toUrl(dn1doortalk2),
  'n1-door-talk-3': toUrl(dn1doortalk3),
  'n1-door-next': toUrl(dn1doornext),
  'n1-door-done': toUrl(dn1doordone),
  'n1-lantern': toUrl(dn1lantern),
  'n1-idle-wheels--v1': toUrl(dn1idlewheelsv1),
  'n1-idle-wheels--v2': toUrl(dn1idlewheelsv2),
  'n1-idle-wheels--v3': toUrl(dn1idlewheelsv3),
  'n1-idle-doorknob--v1': toUrl(dn1idledoorknobv1),
  'n1-idle-doorknob--v2': toUrl(dn1idledoorknobv2),
  'n1-idle-lantern--v1': toUrl(dn1idlelanternv1),
  'n1-idle-lantern--v2': toUrl(dn1idlelanternv2),
  'n1-idle-cart--v1': toUrl(dn1idlecartv1),
  'n1-idle-cart--v2': toUrl(dn1idlecartv2),
  'n1-idle-cart--v3': toUrl(dn1idlecartv3),
  'n1-done-1': toUrl(dn1done1),
  'n1-done-2': toUrl(dn1done2),
  'n2-sign-1': toUrl(dn2sign1),
  'n2-sign-2': toUrl(dn2sign2),
  'n2-sign-3--v1': toUrl(dn2sign3v1),
  'n2-sign-3--v2': toUrl(dn2sign3v2),
  'n2-start': toUrl(dn2start),
  'n2-coil': toUrl(dn2coil),
  'n2-beacon': toUrl(dn2beacon),
  'n2-lever': toUrl(dn2lever),
  'n2-door-next': toUrl(dn2doornext),
  'n2-idle-coils--v1': toUrl(dn2idlecoilsv1),
  'n2-idle-coils--v2': toUrl(dn2idlecoilsv2),
  'n2-idle-beacon--v1': toUrl(dn2idlebeaconv1),
  'n2-idle-beacon--v2': toUrl(dn2idlebeaconv2),
  'n2-idle-lever--v1': toUrl(dn2idleleverv1),
  'n2-idle-lever--v2': toUrl(dn2idleleverv2),
  'n2-idle-cart--v1': toUrl(dn2idlecartv1),
  'n2-idle-cart--v2': toUrl(dn2idlecartv2),
  'n2-done': toUrl(dn2done),
  'n3-sign-1': toUrl(dn3sign1),
  'n3-sign-2': toUrl(dn3sign2),
  'n3-sign-3--v1': toUrl(dn3sign3v1),
  'n3-sign-3--v2': toUrl(dn3sign3v2),
  'n3-start': toUrl(dn3start),
  'n3-gear': toUrl(dn3gear),
  'n3-talk-1': toUrl(dn3talk1),
  'n3-talk-2': toUrl(dn3talk2),
  'n3-talk-3': toUrl(dn3talk3),
  'n3-mirror': toUrl(dn3mirror),
  'n3-door-next': toUrl(dn3doornext),
  'n3-idle-gears--v1': toUrl(dn3idlegearsv1),
  'n3-idle-gears--v2': toUrl(dn3idlegearsv2),
  'n3-idle-pendulum--v1': toUrl(dn3idlependulumv1),
  'n3-idle-pendulum--v2': toUrl(dn3idlependulumv2),
  'n3-idle-mirror--v1': toUrl(dn3idlemirrorv1),
  'n3-idle-mirror--v2': toUrl(dn3idlemirrorv2),
  'n3-idle-cart--v1': toUrl(dn3idlecartv1),
  'n3-idle-cart--v2': toUrl(dn3idlecartv2),
  'n3-done': toUrl(dn3done),
  'n4-sign-1': toUrl(dn4sign1),
  'n4-sign-2': toUrl(dn4sign2),
  'n4-sign-3--v1': toUrl(dn4sign3v1),
  'n4-sign-3--v2': toUrl(dn4sign3v2),
  'n4-start-1': toUrl(dn4start1),
  'n4-start-2': toUrl(dn4start2),
  'n4-coil': toUrl(dn4coil),
  'n4-door-next': toUrl(dn4doornext),
  'n4-idle-coil--v1': toUrl(dn4idlecoilv1),
  'n4-idle-coil--v2': toUrl(dn4idlecoilv2),
  'n4-idle-summit--v1': toUrl(dn4idlesummitv1),
  'n4-idle-summit--v2': toUrl(dn4idlesummitv2),
  'n4-idle-cart--v1': toUrl(dn4idlecartv1),
  'n4-idle-cart--v2': toUrl(dn4idlecartv2),
  'n4-idle-cart--v3': toUrl(dn4idlecartv3),
  'n4-done': toUrl(dn4done),
};
