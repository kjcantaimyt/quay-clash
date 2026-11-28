// Original soundtrack in AFROBEATS styles, written as data and played by the
// synth sequencer in audio.js: syncopated kick and clap, rim, shekere-style
// shaker, congas, warm off-beat keys, sub bass or amapiano log drums, and
// marimba / synth / guitar leads. Some tracks lean afro-pop, afro-swing,
// amapiano or afro-fusion highlife. All notes and patterns are written for
// this game. Real recordings can replace any track: see assets/music/README.md.
//
// Fields
//   steps 16 (4/4, 16th notes) or 12 (12/8, eighth notes; bpm counts dotted quarters)
//   prog  chord per bar          bass  semitones above the root per step (null = rest)
//   bassWave  sub (sine sub bass) | log (amapiano log drum) | default triangle
//   melody  one token per step ('-' holds, '.' rests)
//   leadWave  marimba | synth | pluck (guitar) | p25 | p12       harm 1 = guitar harmony under the lead
//   keys  off-beat chord stabs (keysLen = length in steps)        guitar  1/3/5/8 chord-tone ostinato
//   kick snare clap rim hat conga shaker horn bell arp stab: 'x' accent, 'o' soft, '.' rest
//   gong  double bell 'x' high 'o' low     drum  b bass / t tone / s slap     talk  talking drum u d U x
//   talkEvery N = talking drum only every Nth bar      swing 0..0.3 delays the off-steps
export const CHORDS = {
  C: [48, 52, 55], Cm: [48, 51, 55], D: [50, 54, 57], Dm: [50, 53, 57], E: [52, 56, 59], Em: [52, 55, 59], F: [53, 57, 60],
  G: [55, 59, 62], Gm: [55, 58, 62], A: [57, 61, 64], Am: [57, 60, 64], Bb: [58, 62, 65], Bm: [59, 62, 66], Ab: [56, 60, 63], Eb: [51, 55, 58],
  'F#m': [54, 57, 61], 'C#m': [49, 52, 56], Fm: [53, 56, 60],
};
const _ = null;
export const TRACKS = {
  // ── menus ──
  menu: { title: 'Old Quay Evening', style: 'Afrobeats (mellow)', bpm: 100, prog: ['Am', 'F', 'C', 'G'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, _, _, 0, _, _, _, 5, _],
    kick: 'x......x..x.....', clap: '....x.......x...', rim: '...x..x.....x...', shaker: 'xoxoxoxoxoxoxoxo', conga: '..o..x....o..x.o', keys: 'o..x..o...x..o..',
    melody: ['E5 - - . E5 D5 C5 - D5 - E5 - . . . .', 'A4 - - . C5 - D5 - C5 - A4 - . . . .', 'G5 - - . G5 E5 D5 - E5 - G5 - A5 - . .', 'G5 - E5 - D5 - . . B4 - - - . . . .'] },
  select: { title: 'Pick Your Corner', style: 'Afrobeats', bpm: 112, prog: ['Dm', 'Bb', 'F', 'C'], leadWave: 'synth', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 0, _, _, _, 7, _, 10, _, 7, _],
    kick: 'x.....x...x.....', clap: '....x.......x...', rim: '..x..x..x..x..x.', shaker: 'xooxxooxxooxxoox', conga: '.x..x..x..x.x..x', keys: '..x..x....x..x..',
    melody: ['D5 - F5 - A5 - . . G5 F5 - D5 - . . .', 'D5 - F5 - Bb5 - . . A5 G5 - F5 - . . .', 'C5 - F5 - A5 - . . C6 A5 - F5 - . . .', 'E5 - G5 - C6 - Bb5 - A5 - G5 - E5 - . .'] },

  // ── arenas ──
  // Lantern Quay (Ato): bright afro-pop with a highlife guitar underneath
  quay: { title: 'Lantern Quay', style: 'Afro-pop', bpm: 108, prog: ['G', 'Em', 'C', 'D'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 12, _, _],
    kick: 'x......x..x.....', clap: '....x.......x...', rim: '...x..x.......x.', shaker: 'xoxoxoxoxoxoxoxo', conga: '..x...ox..x...o.', guitar: '8.5.3.5.8.5.3.5.', keys: '.....x.......x..',
    melody: ['B5 - - . A5 G5 - E5 D5 - - . E5 - G5 -', 'B5 - - . A5 G5 - E5 G5 - - - . . . .', 'E5 - - . G5 - A5 - G5 - E5 - D5 - . .', 'D5 - - . E5 - D5 - B4 - A4 - . . . .'] },
  // Salt Lane Market: moody afrobeats in the rain
  market: { title: 'Closing Time Rain', style: 'Afrobeats (moody)', bpm: 102, prog: ['Dm', 'Am', 'Bb', 'C'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, _, 0, _, _, 7, _, _, 0, _, _, _, 5, _],
    kick: 'x.......x.x.....', clap: '....x.......x...', rim: '..x...x...x...x.', shaker: 'o.oxo.oxo.oxo.ox', conga: '...x..x....x..o.', keys: '..x...x...x...x.',
    melody: ['F5 - E5 D5 - . A4 - D5 - - . . . . .', 'E5 - D5 C5 - . A4 - C5 - - . . . . .', 'D5 - - F5 - - Bb5 - A5 - G5 - F5 - . .', 'E5 - - G5 - - C6 - Bb5 - G5 - E5 - . .'] },
  // Auntie Akua's Roof: afro-fusion highlife — guitars in thirds over an afrobeats groove
  roof: { title: 'Garden Eggs', style: 'Afro-fusion highlife', bpm: 110, prog: ['F', 'Dm', 'Bb', 'C'], leadWave: 'pluck', harm: 1, bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 10, _, _],
    kick: 'x......x..x.....', clap: '....x.......x...', shaker: 'xoxoxoxoxoxoxoxo', conga: '..o..x....o..x..', guitar: '3.5.8.5.3.5.8.5.', gong: 'x..x..x...x..x..', keys: '...x.......x....',
    melody: ['A5 - C6 - A5 - F5 - G5 - A5 - - - . .', 'F5 - A5 - F5 - D5 - E5 - F5 - - - . .', 'D6 - C6 - Bb5 - A5 - G5 - F5 - D5 - . .', 'E5 - G5 - C6 - - - Bb5 - A5 - G5 - . .'] },
  // Nsuo FM Courtyard (Yaw): late-night afrobeats with a talking drum
  radio: { title: '98.3 After Dark', style: 'Afrobeats (night)', bpm: 104, prog: ['Em', 'C', 'G', 'D'], leadWave: 'synth', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, _, _, 0, _, 10, _, _, _],
    kick: 'x.....x...x.....', clap: '....x.......x...', rim: '.x.....x..x.....', shaker: 'xoxoxoxoxoxoxoxo', conga: '..x..o..x..o..x.', keys: '..x...x...x...x.', talk: '............u.d.', talkEvery: 2,
    melody: ['B4 - E5 - G5 - - . F#5 - E5 - . . . .', 'C5 - E5 - G5 - - . A5 - G5 - . . . .', 'B5 - - . A5 - G5 - D5 - E5 - G5 - . .', 'F#5 - - - E5 - D5 - B4 - A4 - . . . .'] },
  // Tetteh Boatyard (Kwame): laid-back afro-swing
  boat: { title: 'Wawa Wood', style: 'Afro-swing', bpm: 98, swing: 0.22, prog: ['D', 'Bm', 'G', 'A'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, _, 5, _, 7, _],
    kick: 'x......x..x.....', clap: '....x.......x...', shaker: 'xoxoxoxoxoxoxoxo', conga: '.o..x..o.o..x...', keys: '..x.....x.x.....', gong: 'x.x.x..x.x.x..x.',
    melody: ['F#5 - - A5 - F#5 E5 - D5 - - . . . . .', 'D5 - - F#5 - D5 B4 - A4 - - . . . . .', 'B4 - D5 - G5 - - F#5 E5 - D5 - B4 - . .', 'C#5 - E5 - A5 - - - G5 - F#5 - E5 - . .'] },
  // Berth 9 Cranes (Efua): amapiano-style log drums for the night shift
  crane: { title: 'Night Shift Current', style: 'Amapiano', bpm: 112, prog: ['Cm', 'Ab', 'Eb', 'Bb'], leadWave: 'synth', bassWave: 'log',
    bass: [0, _, _, 0, _, _, 0, _, _, _, 7, _, _, 10, _, _],
    kick: 'x...x...x...x...', clap: '....x.......x...', rim: '..x..x..x..x..x.', shaker: 'oxooxoxooxooxoxo', keys: 'x.....x.....x...', keysLen: 2.5,
    melody: ['G5 - - . Eb5 - - . C5 - D5 - Eb5 - . .', 'C6 - - . Ab5 - - . Eb5 - F5 - G5 - . .', 'Bb5 - - . G5 - - . Eb5 - F5 - G5 - . .', 'F5 - - - D5 - - - Bb4 - C5 - D5 - . .'] },
  // Old Quay Lorry Park (Adjoa): upbeat afrobeats with a street guitar
  station: { title: 'Next Stop', style: 'Afrobeats (upbeat)', bpm: 116, prog: ['A', 'F#m', 'D', 'E'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 12, _, _],
    kick: 'x.....x...x.....', clap: '....x.......x...', rim: '..x..x....x..x..', shaker: 'xoxoxoxoxoxoxoxo', conga: 'o..x..o...x..x..', guitar: '5.3.1.3.5.3.1.3.', keys: '...x.......x....', talk: '..........U.d.u.', talkEvery: 4,
    melody: ['E5 - A5 - C#6 - B5 A5 - - E5 - F#5 - . .', 'C#5 - F#5 - A5 - G#5 F#5 - - C#5 - E5 - . .', 'D5 - F#5 - A5 - B5 A5 - - F#5 - D5 - . .', 'E5 - G#5 - B5 - - - E6 - D6 - B5 - . .'] },
  // Nsuo Lagoon Stilts (Kofi): chilled dawn afrobeats, soft marimba
  lagoon: { title: 'Mist on the Lagoon', style: 'Afrobeats (chill)', bpm: 94, prog: ['Am', 'Em', 'F', 'G'], leadWave: 'marimba', bassWave: 'sub',
    bass: [0, _, _, _, 0, _, _, 7, _, _, _, _, 5, _, _, _],
    kick: 'x.......x.......', clap: '....o.......o...', rim: '...o..o.....o...', shaker: 'o.o.o.o.o.o.o.o.', keys: 'x.......x.......', keysLen: 4,
    melody: ['E5 - - - - . C5 - D5 - E5 - . . . .', 'B4 - - - - . G4 - A4 - B4 - . . . .', 'C5 - - - A4 - - . C5 - D5 - E5 - . .', 'D5 - - - - - B4 - - - - - . . . .'] },
  // Sandlot Pitch: match-day afro-dance with horns
  pitch: { title: 'Sandlot Stomp', style: 'Afro-dance', bpm: 118, prog: ['G', 'D', 'Em', 'C'], leadWave: 'synth', bassWave: 'sub',
    bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 7, _, _],
    kick: 'x...x...x...x...', clap: '....x.......x...', rim: '..x..x..x..x..x.', shaker: 'xoxoxoxoxoxoxoxo', conga: 'o.x..o.x..o.x..x', horn: 'x.....x.....x...', keys: '..x...x...x...x.',
    melody: ['D6 - B5 - G5 - - . A5 - B5 - D6 - . .', 'A5 - F#5 - D5 - - . E5 - F#5 - A5 - . .', 'B5 - G5 - E5 - - . F#5 - G5 - B5 - . .', 'C6 - B5 - A5 - G5 - E5 - D5 - . . . .'] },
  // Suya Smoke Row (Esi): amapiano log drums and piano keys, late at the grill
  grill: { title: 'Suya Smoke', style: 'Amapiano', bpm: 110, prog: ['Dm', 'Gm', 'C', 'F'], leadWave: 'marimba', bassWave: 'log',
    bass: [0, _, _, 0, _, _, 0, _, _, _, 7, _, _, 5, _, _],
    kick: 'x...x...x...x...', clap: '....x.......x...', rim: '...x..x...x..x..', shaker: 'oxooxoxooxooxoxo', keys: 'x.....x.....x...', keysLen: 2.5,
    melody: ['A5 - - . F5 - - . D5 - E5 - F5 - . .', 'Bb5 - - . G5 - - . D5 - F5 - G5 - . .', 'G5 - - . E5 - - . C5 - D5 - E5 - . .', 'A5 - - - F5 - - - C5 - - - . . . .'] },
};
