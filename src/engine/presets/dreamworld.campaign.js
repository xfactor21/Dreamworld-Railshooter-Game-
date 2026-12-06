// DRAFT campaign for "xFactor in Dreamworld". Premise: every night Chris sleeps and his alter ego, Ego, wakes at the bottom of the Dreamworld.
// Tonight Ego decides to stop running and build a cart to ride the old dream-rail up through four layers to the surface (waking).
// Together they are xFactor. All lines are placeholders to rewrite. Line ids are stable so voice clips can be named after them.

// Prologue stills (cs-prologue): 10 frames, 16:9, compressed to JPEG (each
// <= ~300 KB, ~2.1 MB total) and embedded as base64 so the single-file build
// carries them — same mechanism as the menu wordmark. Beat 2 is a 3-frame
// reveal (black -> eyes -> full); beat 4 is a 3-image escalation
// (run -> danger -> wheel). Stills attach per beat via B()'s img argument;
// cutscene.src stays '' (no video — videos are a later build).
import csB1 from '../../assets/cs-prologue-beat-1.jpg.b64?raw';
import csB2a from '../../assets/cs-prologue-beat-2-frame1-black.jpg.b64?raw';
import csB2b from '../../assets/cs-prologue-beat-2-frame2-eyes.jpg.b64?raw';
import csB2c from '../../assets/cs-prologue-beat-2-frame3-full.jpg.b64?raw';
import csB3 from '../../assets/cs-prologue-beat-3.jpg.b64?raw';
import csB4 from '../../assets/cs-prologue-beat-4.jpg.b64?raw';
import csB4b from '../../assets/cs-prologue-beat-4b-danger.jpg.b64?raw';
import csB4c from '../../assets/cs-prologue-beat-4c-wheel.jpg.b64?raw';
import csB5 from '../../assets/cs-prologue-beat-5.jpg.b64?raw';
import csB6 from '../../assets/cs-prologue-beat-6.jpg.b64?raw';

// Night 1 intro stills (cs-n1-intro): 5 frames, 16:9, compressed to JPEG (each
// <= ~300 KB, ~1.4 MB total) and embedded as base64 — same mechanism as the
// prologue stills. Beat 1 is a 2-frame sequence (topdown fall -> Ego on the
// rail); the outro is a 2-frame sequence (cart rising -> Chris asleep, floor
// cracked open). Stills attach per beat via B()'s img argument;
// cutscene.src stays '' (no video — videos are a later build).
import csN1a from '../../assets/cs-n1-intro-beat-1a-topdown.jpg.b64?raw';
import csN1b from '../../assets/cs-n1-intro-beat-1b-ego-back.jpg.b64?raw';
import csN2 from '../../assets/cs-n1-intro-beat-2.jpg.b64?raw';
import csN1oa from '../../assets/cs-n1-intro-outro-a.jpg.b64?raw';
import csN1ob from '../../assets/cs-n1-intro-outro-b.jpg.b64?raw';

// Day 1 stills (cs-d1): 9 frames, 16:9, compressed to JPEG (each <= ~300 KB,
// ~2.3 MB total) and embedded as base64 — same mechanism as the prologue/n1
// stills. Beat 1 is the approved table still (broken string, set list,
// missed-call phone); beat 2 is a 2-frame sequence (grey triptych of the
// three things -> Chris crouched in the corner); beat 3 is a 2-frame
// sequence (Chris from behind under the giant pink X -> high sky-angle
// pull-back of the neon clockwork city); beat 4 (sign) is a 4-frame
// sequence (streetlights flicker on one by one -> he turns to face the
// camera). The bed image is deliberately NOT wired — it is not in the
// approved set. Stills attach per beat via B()'s img argument (and sign()'s
// 4th argument); cutscene.src stays '' (no video — videos are a later build).
import csD1b1 from '../../assets/cs-d1-beat-1.jpg.b64?raw';
import csD1b2a from '../../assets/cs-d1-beat-2a.jpg.b64?raw';
import csD1b2b from '../../assets/cs-d1-beat-2b.jpg.b64?raw';
import csD1b3a from '../../assets/cs-d1-beat-3a.jpg.b64?raw';
import csD1b3b from '../../assets/cs-d1-beat-3b.jpg.b64?raw';
import csD1b4a from '../../assets/cs-d1-beat-4a.jpg.b64?raw';
import csD1b4b from '../../assets/cs-d1-beat-4b.jpg.b64?raw';
import csD1b4c from '../../assets/cs-d1-beat-4c.jpg.b64?raw';
import csD1b4d from '../../assets/cs-d1-beat-4d.jpg.b64?raw';
const IMG = (b64) => 'data:image/jpeg;base64,' + b64;
// F(src, pos): a still with a portrait focal point — object-position x% used
// when the 16:9 frame is shown full-bleed (cover) on a portrait phone, so
// the subject stays in the visible slice. pos is measured off the stills
// (beat 1: Chris's head ~28%; beat 4: Ego running ~35%; beat 4b ~40%;
// beat 4c: Ego + wheel ~40%; beat 5: Ego at the bench ~42%; beat 6: Chris
// reaching ~45%; n1 beat 1a: Chris's head ~50%; n1 beat 1b: Ego ~50%;
// n1 beat 2: Ego crouched ~65%; n1 outro-a: cart ~50%; n1 outro-b:
// Chris's head ~60%; d1 beat 1: Chris's face ~55% (focal 50); d1 beat 2a:
// triptych centre ~50%; d1 beat 2b: Chris crouched ~40%; d1 beat 3a: giant
// pink X ~50%; d1 beat 3b: city centre ~50%; d1 beat 4a–4d: streetlights /
// Chris facing camera ~50%). Plain strings default to 50% (center).
const F = (src, pos) => ({ src, pos: String(pos) });

export const SPEAKERS = {
  chris: { name: 'Chris', color: '#ff9ecf' }, ego: { name: 'Ego', color: '#00f3ff' }, voice: { name: '???', color: '#9ca3af' },
  doorknob: { name: 'The Doorknob', color: '#ffaa00' }, automaton: { name: 'The Automaton', color: '#ff007f' }, leviathan: { name: 'Overmind', color: '#00f3ff' },
  chronos: { name: 'Chronos', color: '#ffaa00' }, seraph: { name: 'Seraph', color: '#b700ff' }, pendulum: { name: 'The Pendulum', color: '#ffaa00' },
};
const B = (speaker, text, hold, img, opts) => ({ speaker, text, ...(hold ? { hold } : {}), ...(img ? { img } : {}), ...(opts || {}) });
// Slide option (opts.slide): a multi-frame beat whose frames stack as one tall
// strip and slide DOWN — first frame exits at the bottom, next slides in from
// the top — so the frames read as one long image instead of crossfading.
// Only the beats that set it slide; every other multi-frame beat crossfades.
const sign = (text, s, hold, img) => ({ speaker: 'chris', text, sign: s, hold: hold || 4.6, ...(img ? { img } : {}) });
const signLines = (n) => [
  { id: `n${n}-sign-1`, when: { type: 'pickup', item: 'signs', count: 1 }, speaker: 'ego', text: 'One.' },
  { id: `n${n}-sign-2`, when: { type: 'pickup', item: 'signs', count: 2 }, speaker: 'ego', text: 'Two.' },
  { id: `n${n}-sign-3`, hold: 3.5, when: { type: 'objective', id: 'signs' }, priority: 2, speaker: 'chris', text: ['Three. It was always going to be three.', 'Three. The universe finishes its sentences.'], cycle: true },
];
const signObj = (n) => ({ id: 'signs', type: 'collect', count: 3, optional: true, label: 'Find the 3 signs (X)', item: { shape: 'xsign' }, unlocks: `sign-bonus-${n}` });
const idle = (night, active, texts, hold) => ({ id: `n${night}-idle-${active}`, when: { type: 'idle', seconds: 13, active }, repeat: true, cooldown: 16, cycle: true, speaker: 'ego', text: texts, ...(hold ? { hold } : {}) });

// Three things went wrong. Chris remembered he used to follow the universe's signs: threes, and X's. Each day he notices one, and Ego gets stronger.
const DAYS = [
  { cutscene: { id: 'cs-d1', src: '' }, beats: [B('chris', 'Three things went wrong this week.', 2.8, F(IMG(csD1b1), 50)), B('chris', 'The breakup. The set that fell apart on stage. And a third thing I am not ready to say out loud.', 6.9, [F(IMG(csD1b2a), 50), F(IMG(csD1b2b), 40)]), B('chris', "Then I remembered what I used to believe: the universe talks in threes. And in X's.", 6.1, [F(IMG(csD1b3a), 50), F(IMG(csD1b3b), 50)]), sign('So today I started looking. Three streetlights, flickering in one rhythm.', 'Three streetlights, one rhythm', 5.4, [F(IMG(csD1b4a), 50), F(IMG(csD1b4b), 50), F(IMG(csD1b4c), 50), F(IMG(csD1b4d), 50)])] },
  { cutscene: { id: 'cs-d2', src: '' }, beats: [B('chris', 'Yesterday I would have walked past it.', 2.6), sign('Today I saw an X, where two crosswalk lines crossed and a third had worn away.', 'An X where the third line wore away'), B('chris', 'I did not feel better. But I felt seen.', 3)] },
  { cutscene: { id: 'cs-d3', src: '' }, beats: [sign('Three clocks in a waiting room, all stopped at the same minute.', 'Three clocks, one stopped minute'), B('chris', 'Someone is leaving me messages in the shape of the world.', 3.6)] },
  { cutscene: { id: 'cs-d4', src: '' }, beats: [sign('I stopped counting. Everything came in threes. Everything had an X in it.', 'The pattern shows itself'), B('chris', 'I think the signs were never for me. I think they were for him.', 4.4)] },
];
export const PROLOGUE = {
  cutscene: { id: 'cs-prologue', src: '' },
  beats: [
    B('chris', 'Every night I close my eyes.', 3.1, F(IMG(csB1), 28)),
    B('chris', 'And every night, he opens his.', 3.3, [IMG(csB2a), IMG(csB2b), IMG(csB2c)]),
    B('ego', 'Same hole. Same dark. Same feeling that the floor is looking at me.', 4.6, IMG(csB3), { labelSide: 'left' }),
    B('ego', 'Every night I wake up down here, and I run until the alarm pulls me out.', 5.3, [F(IMG(csB4), 35), F(IMG(csB4b), 40), F(IMG(csB4c), 40)]),
    B('ego', 'Not tonight. Tonight I build something, and I ride it all the way up.', 4.9, F(IMG(csB5), 42)),
    B('chris', "I can feel him down there. I just can't reach him.", 3.4, F(IMG(csB6), 45)),
  ],
};
export const ENDING = {
  cutscene: { id: 'cs-ending', src: '' },
  beats: [
    B('ego', 'Light. Real light. A ceiling fan, turning.', 3.4), B('chris', 'Somewhere a phone buzzes. The alarm.', 3), B('ego', 'See you tonight.', 2.4),
    B('chris', 'Good morning, xFactor.', 3), B('voice', 'The glass keeps what it takes. Almost always.', 3.4),
  ],
};

const quest1 = {
  name: 'The Burrow Floor', area: { style: 'burrow', radius: 26 }, primaryHex: '#ff007f', secondaryHex: '#00f3ff', fogColor: 0x070210, seed: 11,
  objectives: [
    { id: 'wheels', type: 'collect', count: 4, label: 'Find 4 cart wheels', item: { shape: 'wheel' }, unlocks: 'cart-base' },
    { id: 'doorknob', type: 'talk', label: 'Talk to the Doorknob', requires: ['wheels'], npc: { name: 'The Doorknob' }, at: [[-14, -8]] },
    { id: 'lantern', type: 'collect', label: 'Find the lantern', requires: ['doorknob'], item: { shape: 'lamp' }, unlocks: 'ability-lantern' },
    { id: 'cart', type: 'activate', label: 'Assemble the cart', requires: ['wheels', 'lantern'], at: [[11.5, 0]] },
    signObj(1),
  ],
  story: { speakers: SPEAKERS, minGap: 3, lines: [
    ...signLines(1),
    { id: 'n1-start', hold: 3.5, when: { type: 'start' }, priority: 2, speaker: 'ego', text: 'Wheels first. Anything round. Anything that rolls.' },
    { id: 'n1-wheel-1', hold: 4.6, when: { type: 'pickup', item: 'wheels', count: 1 }, speaker: 'ego', text: 'One wheel. This is going to be a very sad tricycle.' },
    // BUILD 0.06 — the tavern quest is now 4 wheels, not 2. The recorded
    // "Two." line (n1-wheel-2) now fires on the 2nd pickup instead of on
    // objective completion, so Chris's voice stays in sync with the count.
    // n1-wheel-3/4 are NEW lines (text-only until he records them).
    { id: 'n1-wheel-2', hold: 4.9, when: { type: 'pickup', item: 'wheels', count: 2 }, priority: 2, speaker: 'ego', text: 'Two. It rolls. That is more than I expected from this place.' },
    { id: 'n1-wheel-3', hold: 4.6, when: { type: 'pickup', item: 'wheels', count: 3 }, speaker: 'ego', text: 'Three. One more and this is a cart.' },
    { id: 'n1-wheel-4', hold: 4.9, when: { type: 'objective', id: 'wheels' }, priority: 2, speaker: 'ego', text: 'Four. Every wheel. Now build the thing.' },
    { id: 'n1-door-locked', hold: 3.6, when: { type: 'locked', id: 'doorknob' }, repeat: true, cooldown: 10, cycle: true, speaker: 'ego', text: ['The doorknob is staring at me. Wheels first.', "I'm not talking to a doorknob with empty hands."] },
    { id: 'n1-door-talk', when: { type: 'talk', npc: 'doorknob' }, priority: 2, queue: true, beats: [B('doorknob', 'Turn me and I will tell you a secret.', 3.4), B('ego', "I'm not turning you.", 2), B('doorknob', 'Then for free: the lantern hangs where the dream thins. Past the mushrooms. Do not trust the cards.', 7.3)] },
    // Queued behind n1-door-talk (same talk trigger): once he has told Ego
    // where the lantern is, he describes the layer below. queue:true is what
    // lets both lines share one talk instead of the second being dropped.
    { id: 'n1-door-next', hold: 6.2, when: { type: 'talk', npc: 'doorknob' }, priority: 2, queue: true, speaker: 'doorknob', text: 'The Burrow Floor. Pink mushrooms, card knights, and the Automaton, wound up tight.' },
    { id: 'n1-door-done', hold: 4.3, when: { type: 'objective', id: 'doorknob' }, speaker: 'ego', text: 'Past the mushrooms. Do not trust the cards. Great.' },
    { id: 'n1-lantern', hold: 4.1, when: { type: 'pickup', item: 'lantern' }, priority: 2, speaker: 'ego', text: 'Light. The first real light I have seen down here.' },
    idle(1, 'wheels', ['Something round is humming in the dark. Find it.', 'Wheels. Look for the glow.', "The cart won't build itself. Probably."], 4.1),
    idle(1, 'doorknob', ['The doorknob is waiting. Go and talk to it.', 'Somewhere a door handle is very pleased with itself.'], 4.3),
    idle(1, 'lantern', ['Past the mushrooms, it said.', 'A warm light, somewhere. Follow the glow.'], 3.4),
    idle(1, 'cart', ['Everything is here. Build the cart.', 'The cart is waiting. So is the dark.', 'Three X marks are glowing out there. The universe wants me to look. Before I build?'], 5.9),
    { id: 'n1-done', when: { type: 'questComplete' }, priority: 3, beats: [B('ego', 'It is ugly. It rolls. It is mine.', 3.6), B('chris', 'The first piece of the way home.', 3)] },
  ] },
};
const quest2 = {
  name: 'The Neon Void', area: { style: 'void', radius: 28 }, primaryHex: '#00f3ff', secondaryHex: '#ff007f', fogColor: 0x020814, seed: 22,
  objectives: [
    { id: 'coils', type: 'collect', count: 2, label: 'Find 2 power coils', item: { shape: 'coil' } },
    // The Doorknob stands in every night's Dream Central as a permanent talkable
    // fixture: optional, no requires, so he never gates or blocks progress.
    { id: 'doorknob', type: 'talk', optional: true, label: 'Talk to the Doorknob', npc: { name: 'The Doorknob' }, at: [[14, 10]] },
    { id: 'beacon', type: 'reach', label: 'Reach the beacon', requires: ['coils'], at: [[0, -16]] },
    { id: 'lever', type: 'collect', label: 'Find the brake lever', requires: ['beacon'], item: { shape: 'lever' }, unlocks: 'ability-brake' },
    // BUILD 0.06 — fitting the new parts in the Neon Void also lights the
    // kart's neon underglow (story reward, main progression — not the
    // dev-mode Nightmare Town part). Granted here and on questComplete.
    { id: 'cart', type: 'activate', label: 'Fit the new parts', requires: ['lever'], at: [[11.5, 0]], unlocks: 'neon-underglow' },
    signObj(2),
  ],
  story: { speakers: SPEAKERS, minGap: 3, lines: [
    ...signLines(2),
    { id: 'n2-start', hold: 5.5, when: { type: 'start' }, priority: 2, speaker: 'ego', text: 'No floor here. Only distance. Coils first, so the cart can climb.' },
    { id: 'n2-coil', hold: 4.6, when: { type: 'objective', id: 'coils' }, priority: 2, speaker: 'ego', text: 'Humming. They are humming a tune I almost know.' },
    { id: 'n2-beacon', hold: 3.1, when: { type: 'objective', id: 'beacon' }, speaker: 'chris', text: 'I know that melody. Keep going, Ego.' },
    { id: 'n2-lever', hold: 4.7, when: { type: 'pickup', item: 'lever' }, priority: 2, speaker: 'ego', text: 'A brake. For the first time, I can make this thing slow down.' },
    { id: 'n2-door-next', hold: 6.4, when: { type: 'talk', npc: 'doorknob' }, priority: 2, queue: true, speaker: 'doorknob', text: 'The Neon Void. No floor, only light — and the Overmind, humming your name.' },
    idle(2, 'coils', ['Two coils. They glow. Find them.', 'The hum is louder to the left. Or right. Everything is a little left.'], 6.1),
    idle(2, 'beacon', ['Follow the light on the ground.', 'The beacon is on the far side. Of course it is.'], 4.3),
    idle(2, 'lever', ['A lever. Small, shiny, probably important.', 'Look for the glow.'], 4.6),
    idle(2, 'cart', ['Fit the new parts.', 'Three X marks are glowing out there. Look first, build after.'], 4.7),
    { id: 'n2-done', hold: 3.5, when: { type: 'questComplete' }, priority: 3, speaker: 'ego', text: 'Faster, with a brake. Two things I never had.' },
  ] },
};
const quest3 = {
  name: 'Clockwork Tower', area: { style: 'clockwork', radius: 28 }, primaryHex: '#ffaa00', secondaryHex: '#ff0055', fogColor: 0x110802, seed: 33,
  objectives: [
    { id: 'gears', type: 'collect', count: 3, label: 'Find 3 clock gears', item: { shape: 'gear' } },
    // The Doorknob stands in every night's Dream Central as a permanent talkable
    // fixture: optional, no requires, so he never gates or blocks progress.
    { id: 'doorknob', type: 'talk', optional: true, label: 'Talk to the Doorknob', npc: { name: 'The Doorknob' }, at: [[-14, 10]] },
    { id: 'pendulum', type: 'talk', label: 'Talk to the Pendulum', requires: ['gears'], npc: { name: 'The Pendulum' }, at: [[12, -10]] },
    { id: 'mirror', type: 'collect', label: 'Take the mirror shard', requires: ['pendulum'], item: { shape: 'shard' }, unlocks: 'ability-shield' },
    { id: 'cart', type: 'activate', label: 'Fit the shield', requires: ['mirror'], at: [[11.5, 0]] },
    signObj(3),
  ],
  story: { speakers: SPEAKERS, minGap: 3, lines: [
    ...signLines(3),
    { id: 'n3-start', hold: 4.5, when: { type: 'start' }, priority: 2, speaker: 'ego', text: 'Everything here ticks. Even the silence. Gears first.' },
    { id: 'n3-gear', hold: 4.5, when: { type: 'objective', id: 'gears' }, priority: 2, speaker: 'ego', text: 'Three gears. Somebody has to be in charge of all this ticking.' },
    { id: 'n3-talk', when: { type: 'talk', npc: 'pendulum' }, priority: 2, beats: [B('pendulum', 'Tick. You are late. Tock. You were always late.', 4.3), B('ego', 'I need something that turns a hit around.', 3.1), B('pendulum', 'Then take the glass. It remembers every hit.', 4.1)] },
    { id: 'n3-mirror', hold: 5.4, when: { type: 'pickup', item: 'mirror' }, priority: 2, speaker: 'ego', text: 'A shard of mirror. It shows me something behind me. I do not turn around.' },
    { id: 'n3-door-next', hold: 6.4, when: { type: 'talk', npc: 'doorknob' }, priority: 2, queue: true, speaker: 'doorknob', text: 'The Clockwork Tower. Chronos swings his pendulum like he owns time. He nearly does.' },
    idle(3, 'gears', ['Tick. Tock. Gears. Find them.', 'Something small and round, spinning for no reason.'], 4.1),
    idle(3, 'pendulum', ['The big swinging thing wants a word.', 'Follow the ticking.'], 3.2),
    idle(3, 'mirror', ['The glass is calling. Follow the glow.', 'It remembers every hit.'], 3.3),
    idle(3, 'cart', ['Fit the shield.', 'Three X marks in the dark. The clocks want me to see them.'], 4.5),
    { id: 'n3-done', hold: 3.6, when: { type: 'questComplete' }, priority: 3, speaker: 'chris', text: 'He is learning to take a hit and give it back.' },
  ] },
};
const quest4 = {
  name: 'Monolith', area: { style: 'monolith', radius: 30 }, primaryHex: '#b700ff', secondaryHex: '#00f3ff', fogColor: 0x060012, seed: 44,
  objectives: [
    { id: 'coil', type: 'collect', label: 'Take the overdrive coil', item: { shape: 'overcoil' }, unlocks: 'ability-overdrive' },
    // The Doorknob stands in every night's Dream Central as a permanent talkable
    // fixture: optional, no requires, so he never gates or blocks progress.
    { id: 'doorknob', type: 'talk', optional: true, label: 'Talk to the Doorknob', npc: { name: 'The Doorknob' }, at: [[14, -12]] },
    { id: 'summit', type: 'reach', label: 'Reach the summit door', requires: ['coil'], at: [[0, -20]] },
    { id: 'cart', type: 'activate', label: 'Light the engine', requires: ['summit'], at: [[11.5, 0]] },
    signObj(4),
  ],
  story: { speakers: SPEAKERS, minGap: 3, lines: [
    ...signLines(4),
    { id: 'n4-start', when: { type: 'start' }, priority: 2, beats: [B('chris', 'This is the last layer. I can hear my own alarm.', 4.1), B('ego', 'Then let us not hit snooze.', 2.7)] },
    { id: 'n4-coil', hold: 4.5, when: { type: 'pickup', item: 'coil' }, priority: 2, speaker: 'ego', text: 'It is warm. It feels like a guitar amp left on.' },
    { id: 'n4-door-next', hold: 6.2, when: { type: 'talk', npc: 'doorknob' }, priority: 2, queue: true, speaker: 'doorknob', text: 'The Monolith. Quiet stone, loud stars — and the Seraph, guarding the way out.' },
    idle(4, 'coil', ['The last coil. It is loud. Follow the sound.', 'Purple light, humming.'], 4.0),
    idle(4, 'summit', ['The door is at the top of everything.', 'Walk toward the quiet.'], 3.3),
    idle(4, 'cart', ['Light the engine.', 'One more switch.', 'Three X marks left in the dark. Last chance to look.'], 4.1),
    { id: 'n4-done', hold: 4.3, when: { type: 'questComplete' }, priority: 3, speaker: 'ego', text: 'Everything I have is bolted to this cart. Time to go up.' },
  ] },
};

/** One entry per night. offer = upgrade ids to choose from after beating the boss. cutscene.src: put a video URL here when you have one. */
export const NIGHTS = [
  { id: 1, world: 1, day: DAYS[0], title: 'NIGHT ONE: THE BURROW FLOOR', cutscene: { id: 'cs-n1-intro', src: '' }, intro: [B('ego', 'Night one. The Burrow Floor, where every fall ends.', 4.5, [F(IMG(csN1a), 50), F(IMG(csN1b), 50)]), B('ego', 'There is a rail running through the dark. Old. Unused. If I find parts, a cart can ride it up.', 7.4, F(IMG(csN2), 65))], quest: quest1, offer: ['armor', 'capacitor', 'weapon-hardened'], outro: [B('ego', 'One layer up. I can almost feel the mattress.', 3.8, [F(IMG(csN1oa), 50), F(IMG(csN1ob), 60)], { slide: true })] },
  { id: 2, world: 2, day: DAYS[1], title: 'NIGHT TWO: THE NEON VOID', cutscene: { id: 'cs-n2-intro', src: '' }, intro: [B('ego', 'Night two. The Neon Void. Too bright to see by.', 3.4), B('ego', 'No floor. Only distance. The cart needs a brake and I need to remember how to stop.', 4.4)], quest: quest2, offer: ['weapon-splash', 'repair', 'weapon-twin'], outro: [B('ego', 'The glass is thinner up here. I can see my reflection moving without me.', 4.6)] },
  { id: 3, world: 3, day: DAYS[2], title: 'NIGHT THREE: THE CLOCKWORK TOWER', cutscene: { id: 'cs-n3-intro', src: '' }, intro: [B('ego', 'Night three. Every second is a staircase.', 3.4), B('ego', 'Tick. Tock. I never made it this far before the alarm.', 3.6)], quest: quest3, offer: ['weapon-pierce', 'armor', 'weapon-homing'], outro: [B('ego', 'Almost morning, Ego. Almost.', 3)] },
  { id: 4, world: 4, day: DAYS[3], title: 'NIGHT FOUR: THE MONOLITH', cutscene: { id: 'cs-n4-intro', src: '' }, intro: [B('ego', 'The last layer. The core of the dream. It knows your name.', 4), B('ego', 'Then it can say it to my face.', 2.6)], quest: quest4, offer: [], outro: [] },
];
