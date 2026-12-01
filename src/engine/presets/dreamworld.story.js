// DRAFT rail-level commentary (Ego = the player, Chris = the sleeper). Placeholder lines to rewrite. Repeating lines alternate (cycle) and never repeat back-to-back.
const S = { voice: { name: '???', color: '#9ca3af' }, ego: { name: 'Ego', color: '#00f3ff' }, chris: { name: 'Chris', color: '#f3f4f6' }, automaton: { name: 'The Automaton', color: '#ff007f' }, leviathan: { name: 'Overmind', color: '#00f3ff' }, chronos: { name: 'Chronos', color: '#ffaa00' }, seraph: { name: 'Seraph', color: '#b700ff' } };
const common = (n, o) => [
  { id: `w${n}-intro`, when: { type: 'start' }, priority: 2, beats: o.intro },
  { id: `w${n}-hit`, when: { type: 'damage' }, speaker: 'ego', text: 'Something hit me. Where did that come from?' },
  { id: `w${n}-hit-again`, when: { type: 'combo', at: 5 }, speaker: 'ego', text: ['Rhythm. I have a rhythm.', 'Five in a row. Like a drum fill.'], cycle: true },
  { id: `w${n}-low`, when: { type: 'health', below: 35 }, priority: 2, speaker: 'ego', text: ['Hold together. Hold together.', 'Not yet. Not this close.'], cycle: true, repeat: true, cooldown: 40 },
  { id: `w${n}-lull`, when: { type: 'lull', seconds: 22 }, repeat: true, cooldown: 38, cycle: true, speaker: 'ego', text: o.lull },
  { id: `w${n}-boss`, when: { type: 'wake', boss: true }, priority: 3, fx: [{ focus: 'boss', seconds: 3.5 }, { timeScale: 0.5, seconds: 2 }], beats: [{ speaker: o.who, text: o.bossIntro, hold: 3 }] },
  { id: `w${n}-half`, when: { type: 'bossPhase' }, priority: 3, speaker: o.who, text: o.half },
  { id: `w${n}-win`, when: { type: 'levelComplete' }, priority: 3, beats: o.win },
  { id: `w${n}-dead`, when: { type: 'gameOver' }, priority: 3, beats: [{ speaker: 'voice', text: 'The glass keeps what it takes.' }, { speaker: 'chris', text: 'Not yet. Try again, Ego.' }] },
  ...(o.extra || []),
];
export const STORY = {
  1: { speakers: S, minGap: 6, lines: common(1, {
    intro: [{ speaker: 'chris', text: "Hold on, Ego.", hold: 2.2 }, { speaker: 'ego', text: "Cart's moving. Don't look down. Don't look at anything.", hold: 3.4 }],
    lull: ['Quiet. I hate quiet.', 'Where did everything go?', 'Too quiet. Somebody is loading a gun made of cards.'],
    who: 'automaton', bossIntro: 'I was built to keep you down here.', half: 'You are not the first thing to crack in this place.',
    win: [{ speaker: 'ego', text: 'One mirror down. The rail goes up.' }],
    extra: [
      { id: 'w1-first', when: { type: 'wake', kind: 'shooter' }, speaker: 'ego', text: "Cards. Of course it's cards.", fx: [{ focus: 'nearest', seconds: 2.5 }] },
      { id: 'w1-teapot', when: { type: 'wake', name: 'MAD TEAPOT' }, speaker: 'ego', text: ['That teapot is not pouring tea.', 'Whistling. Getting closer.'], cycle: true, repeat: true, cooldown: 25 },
      { id: 'w1-grin', when: { type: 'wake', name: 'GRIN WATCHER' }, speaker: 'voice', text: 'It smiles before it shoots.' },
    ] }) },
  2: { speakers: S, minGap: 6, lines: common(2, {
    intro: [{ speaker: 'ego', text: 'Brake on the left, rail ahead. Everything else is distance.', hold: 3.4 }],
    lull: ['Nothing on the scope. That is worse.', 'The void is holding its breath.', 'Static. Just static.'],
    who: 'leviathan', bossIntro: 'I have been awake since the first reflection.', half: 'Break me and I only multiply.',
    win: [{ speaker: 'ego', text: 'Static in my teeth. Next mirror.' }],
    extra: [{ id: 'w2-dart', when: { type: 'wake', name: 'VOID DART' }, speaker: 'ego', text: ['Dart. Closing fast. Slowly.', 'That one is coming for me.'], cycle: true, repeat: true, cooldown: 25 }] }) },
  3: { speakers: S, minGap: 6, lines: common(3, {
    intro: [{ speaker: 'chris', text: 'Every tick is a step closer.', hold: 2.8 }, { speaker: 'ego', text: 'Then I will out-tick it.', hold: 2.4 }],
    lull: ['The ticking stopped. Why did it stop?', 'Waiting. Everything here is waiting.', 'Counting down. Something is counting down.'],
    who: 'chronos', bossIntro: 'You are late. You have always been late.', half: 'Time bends. You will not.',
    win: [{ speaker: 'ego', text: 'Time. I took some back.' }],
    extra: [{ id: 'w3-bomb', when: { type: 'wake', name: 'TICK BOMB' }, speaker: 'ego', text: ['Tick bomb. Do not let it finish ticking.', 'That ticking is for me.'], cycle: true, repeat: true, cooldown: 25 }] }) },
  4: { speakers: S, minGap: 6, lines: common(4, {
    intro: [{ speaker: 'chris', text: 'The last mirror shows what you are.', hold: 3 }],
    lull: ['Almost there. Do not look back.', 'I can hear the alarm. Or is that me?', 'Climb. Just climb.'],
    who: 'seraph', bossIntro: 'Come closer. Be seen.', half: 'Every wing is a door.',
    win: [{ speaker: 'ego', text: 'The surface. I can see it.' }],
    extra: [{ id: 'w4-mono', when: { type: 'wake', name: 'MONOLITH' }, speaker: 'voice', text: 'It has been standing here since before you slept.' }] }) },
};
