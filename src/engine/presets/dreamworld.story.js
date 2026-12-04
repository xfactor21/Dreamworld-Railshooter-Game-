// Rail-level commentary (Ego = the player, Chris = the sleeper). First-pass rewrite (P5, Dec 2):
// Chris short + steady, Ego dry + wry. Repeating lines alternate (cycle) and never repeat back-to-back.
const S = { voice: { name: '???', color: '#9ca3af' }, ego: { name: 'Ego', color: '#00f3ff' }, chris: { name: 'Chris', color: '#ff9ecf' }, automaton: { name: 'The Automaton', color: '#ff007f' }, leviathan: { name: 'Overmind', color: '#00f3ff' }, chronos: { name: 'Chronos', color: '#ffaa00' }, seraph: { name: 'Seraph', color: '#b700ff' } };
const common = (n, o) => [
  { id: `w${n}-intro`, when: { type: 'start' }, priority: 2, beats: o.intro },
  { id: `w${n}-hit`, when: { type: 'damage' }, speaker: 'ego', text: 'Hit. Where did that even come from?' },
  { id: `w${n}-hit-again`, when: { type: 'combo', at: 5 }, speaker: 'ego', text: ['There is the rhythm. I have it now.', 'Five in a row. Like a drum fill.'], cycle: true },
  { id: `w${n}-low`, when: { type: 'health', below: 35 }, priority: 2, speaker: 'ego', text: ['Hold together. Almost there.', 'Not yet. Not this close to the top.'], cycle: true, repeat: true, cooldown: 40 },
  { id: `w${n}-lull`, when: { type: 'lull', seconds: 22 }, repeat: true, cooldown: 38, cycle: true, speaker: 'ego', text: o.lull },
  { id: `w${n}-boss`, when: { type: 'wake', boss: true }, priority: 3, fx: [{ focus: 'boss', seconds: 3.5 }, { timeScale: 0.5, seconds: 2 }], beats: [{ speaker: o.who, text: o.bossIntro, hold: 3 }] },
  { id: `w${n}-half`, when: { type: 'bossPhase' }, priority: 3, speaker: o.who, text: o.half },
  // Boss outro: fired by the engine ~3s after the boss dies (event 'bossOutro').
  // TEXT-ONLY — no TTS: Chris records Ego himself, so there is no clip to
  // generate. The clip id is the line id, so his recording slots in later.
  { id: `w${n}-outro`, when: { type: 'bossOutro' }, priority: 3, speaker: 'ego', text: o.outro },
  { id: `w${n}-win`, when: { type: 'levelComplete' }, priority: 3, beats: o.win },
  { id: `w${n}-dead`, when: { type: 'gameOver' }, priority: 3, beats: [{ speaker: 'voice', text: 'The glass keeps what it takes.' }, { speaker: 'chris', text: 'Not yet. Again, Ego.' }] },
  ...(o.extra || []),
];
export const STORY = {
  1: { speakers: S, minGap: 6, lines: common(1, {
    intro: [{ speaker: 'chris', text: 'Steady, Ego. Breathe. Then ride.', hold: 2.2 }, { speaker: 'ego', text: "Cart's moving. Eyes forward. Do not look down.", hold: 3.4 }],
    lull: ['Quiet. I hate the quiet.', 'Where did everything go?', 'Too quiet. Somebody is loading a gun made of cards.'],
    who: 'automaton', bossIntro: 'I was built to keep you down here. I do not fail.', half: 'You are not the first thing to crack in this place.',
    win: [{ speaker: 'ego', text: 'One mirror down. The rail goes up.' }],
    outro: "One down. Three to go. Honestly? I wasn't sure I'd make it this far.",
    extra: [
      { id: 'w1-first', when: { type: 'wake', kind: 'shooter' }, speaker: 'ego', text: 'Cards. Of course it is cards.', fx: [{ focus: 'nearest', seconds: 2.5 }] },
      { id: 'w1-teapot', when: { type: 'wake', name: 'MAD TEAPOT' }, speaker: 'ego', text: ['That teapot is not pouring tea. It is pouring trouble.', 'Whistling. Getting closer.'], cycle: true, repeat: true, cooldown: 25 },
      { id: 'w1-grin', when: { type: 'wake', name: 'CHESHIRE CAT' }, speaker: 'voice', text: 'It smiles first. Then it shoots.' },
    ] }) },
  2: { speakers: S, minGap: 6, lines: common(2, {
    intro: [{ speaker: 'ego', text: 'Brake on the left. Rail ahead. The rest is just distance.', hold: 3.4 }],
    lull: ['Nothing on the scope. That is worse than something.', 'The void is holding its breath.', 'Static. Just static.'],
    who: 'leviathan', bossIntro: 'I have been awake since the first reflection. You are late.', half: 'Break me and I only multiply.',
    win: [{ speaker: 'ego', text: 'Static in my teeth. Next mirror.' }],
    outro: "Static's gone quiet. Two more mirrors — and the void can keep its secrets.",
    extra: [{ id: 'w2-dart', when: { type: 'wake', name: 'VOID DART' }, speaker: 'ego', text: ['Dart. Closing fast. Too fast.', 'That one is coming for me.'], cycle: true, repeat: true, cooldown: 25 },
      // Shoot-through-buildings: the rail runs through 4 towers (t 0.25 /
      // 0.38 / 0.5 / 0.68). Each has pink cracks — shoot the crack core to
      // bore a tunnel through it. The first line prompts the mechanic; the
      // next three remind.
      { id: 'w2-crack1', when: { type: 'progress', at: 0.22 }, priority: 2, speaker: 'ego', text: 'Oh crap. I better hope my Xs can get me through that.' },
      { id: 'w2-crack1b', when: { type: 'progress', at: 0.34 }, priority: 2, speaker: 'ego', text: 'Another one. Keep aiming for the pink.' },
      { id: 'w2-crack2', when: { type: 'progress', at: 0.47 }, priority: 2, speaker: 'ego', text: "Let's try this again." },
      { id: 'w2-crack3', when: { type: 'progress', at: 0.65 }, priority: 2, speaker: 'ego', text: 'Again. Aim for the pink.' }] }) },
  3: { speakers: S, minGap: 6, lines: common(3, {
    intro: [{ speaker: 'chris', text: 'Every tick is a step closer. Keep stepping.', hold: 2.8 }, { speaker: 'ego', text: "Then I'll out-tick it.", hold: 2.4 }],
    lull: ['The ticking stopped. Why did it stop?', 'Waiting. Everything here is waiting.', 'Counting down. Something is counting down.'],
    who: 'chronos', bossIntro: 'Late again. You are always late.', half: 'Time bends. You will not.',
    win: [{ speaker: 'ego', text: 'Time. I took some back.' }],
    outro: "The clock's still ticking, but now it's ticking for me. One mirror left.",
    extra: [{ id: 'w3-bomb', when: { type: 'wake', name: 'TICK BOMB' }, speaker: 'ego', text: ['Tick bomb. Do not let it finish.', 'That ticking is for me.'], cycle: true, repeat: true, cooldown: 25 }] }) },
  4: { speakers: S, minGap: 6, lines: common(4, {
    intro: [{ speaker: 'chris', text: 'The last mirror shows what you are. Look anyway.', hold: 3 }],
    lull: ['Almost there. Do not look back.', 'I can hear the alarm. Or is that my heart?', 'Climb. Just climb.'],
    who: 'seraph', bossIntro: 'Come closer. Let me see you.', half: 'Every wing is a door.',
    win: [{ speaker: 'ego', text: 'The surface. I can see it.' }],
    outro: "Last mirror down. The surface is right there. Don't wake me up yet.",
    extra: [{ id: 'w4-mono', when: { type: 'wake', name: 'MONOLITH' }, speaker: 'voice', text: 'It has been standing here since before you slept. It is not leaving.' }] }) },
};
