// Original soundtrack, written as data and played by the chip sequencer in
// audio.js. Each arena leans on a West African popular or traditional style:
// Ghanaian highlife (interlocking guitars, parallel-third harmony, bell),
// palm-wine guitar, afrobeat (horn stabs, shekere, busy drums), kpanlogo,
// 12/8 Ewe-style bell ensembles, and the gyil/balafon xylophone. All notes,
// melodies and patterns are written for this game; no recordings are used.
//
// Fields
//   steps 16 (4/4, 16th notes) or 12 (12/8, eighth notes; bpm counts dotted quarters)
//   prog  chord per bar          bass  semitones above the root per step (null = rest)
//   melody  one token per step ('-' holds, '.' rests)   leadWave  p25 | p12 | pluck (guitar)
//   harm  1 = highlife harmony: a guitar plays a chord tone a third or so under the melody
//   guitar  second guitar ostinato: 1/3/5 = chord tone, 8 = octave, '.' rest
//   kick snare hat bell conga arp stab horn shaker: 'x' accent, 'o' soft, '.' rest
//   gong  double bell (gankogui): 'x' high, 'o' low
//   drum  djembe / kpanlogo: b bass, t tone, s slap
//   talk  talking drum: u rise, d fall, U big rise, x flat;  talkEvery N = only every Nth bar
//   arpWave gyil = balafon/xylophone voice for the arp line;  swing 0..0.3 delays off-steps
export const CHORDS = {
  C: [48, 52, 55], Cm: [48, 51, 55], D: [50, 54, 57], Dm: [50, 53, 57], E: [52, 56, 59], Em: [52, 55, 59], F: [53, 57, 60],
  G: [55, 59, 62], Gm: [55, 58, 62], A: [57, 61, 64], Am: [57, 60, 64], Bb: [58, 62, 65], Bm: [59, 62, 66], Ab: [56, 60, 63], Eb: [51, 55, 58],
};
const _ = null;
export const TRACKS = {
  // ── menus ──
  menu: { title: 'Old Quay Evening', style: 'Highlife', bpm: 108, prog: ['C', 'Am', 'F', 'G'], leadWave: 'pluck', harm: 1, swing: 0.12,
    bass: [0, _, _, 7, _, _, 0, _, 0, _, _, 7, _, 12, _, _],
    kick: 'x.....o.x.......', snare: '....o.......o...', gong: 'x.x.xo.x.x.x.xo.', shaker: 'o.o.x.o.o.o.x.o.',
    guitar: '8.5.3.5.8.5.3.5.', talk: '............u.d.', talkEvery: 4,
    melody: ['E5 - - G5 - E5 D5 - C5 - - - . . . .', 'C5 - E5 - A5 - G5 - E5 - - - . . . .', 'F5 - - A5 - G5 F5 - E5 - D5 - C5 - . .', 'D5 - - E5 - D5 - B4 - - G4 - - - . .'] },
  select: { title: 'Pick Your Corner', style: 'Afrobeat', bpm: 126, prog: ['Am', 'F', 'C', 'G'],
    bass: [0, _, 0, _, 7, _, 0, _, 0, _, 0, _, 10, _, 7, _],
    kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..o...o...o...o.', shaker: 'xoxoxoxoxoxoxoxo',
    drum: 'b..t.s..b.t..s..', horn: '..x...o...x...o.', guitar: '1.1..5.1.3..5.3.', talk: '..........u.d.U.', talkEvery: 2,
    melody: ['A5 - . A5 G5 - E5 - . . C5 D5 E5 - . .', 'F5 - . F5 E5 - C5 - . . A4 C5 D5 - . .', 'E5 - . E5 D5 - C5 - . . G4 A4 C5 - . .', 'D5 - . B4 - G4 - . A4 - B4 - D5 - . .'] },

  // ── arenas ──
  // Lantern Quay (Ato): bright highlife, two guitars in thirds over a bell
  quay: { title: 'Lantern Quay', style: 'Highlife', bpm: 124, prog: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], leadWave: 'pluck', harm: 1, swing: 0.1,
    bass: [0, _, _, 7, _, _, 12, _, 0, _, _, 7, _, 5, _, _],
    kick: 'x..o..x.x..o....', snare: '....x..o....x.o.', gong: 'x.x.xx.x.x.x.xx.', shaker: 'o.ox.o.ox.o.ox.o', conga: '..x..o....x..o..',
    guitar: '1.3.5.3.8.5.3.5.', talk: '............u.ud', talkEvery: 2,
    melody: ['D5 - - B4 - D5 E5 - D5 - B4 - A4 - G4 -', 'E5 - - G5 - E5 D5 - C5 - - E5 - D5 - -', 'D5 - B4 - G4 - B4 D5 - - E5 - D5 B4 - -', 'A4 - - F#4 - A4 C5 - B4 - A4 - F#4 - D4 -',
      'G4 - B4 D5 - G5 - - F#5 - E5 - D5 - B4 -', 'C5 - E5 G5 - E5 - C5 - - D5 - E5 - - -', 'F#5 - - E5 - D5 - C5 - A4 - - F#4 - A4 -', 'G4 - - - B4 - D5 - G5 - - - . . . .'] },
  // Salt Lane Market: palm-wine guitar in 12/8 while the rain comes down
  market: { title: 'Closing Time Rain', style: 'Palm-wine, 12/8', steps: 12, bpm: 84, prog: ['Dm', 'Bb', 'C', 'Am'], leadWave: 'pluck', harm: 1,
    bass: [0, _, _, 7, _, _, 0, _, _, 5, _, 7],
    kick: 'x.....x.....', gong: 'x.x.xx.x.x.x', shaker: 'x.ox.ox.ox.o', guitar: '1.5.3.8.5.3.',
    talk: '.........u.d', talkEvery: 4,
    melody: ['D5 - - F5 - E5 D5 - - A4 - -', 'Bb4 - - D5 - C5 Bb4 - A4 - - -', 'C5 - E5 - G5 - E5 - - C5 - -', 'A4 - - C5 - E5 D5 - - - . .'] },
  // Auntie Akua's Roof: sunny highlife with a gentle swing
  roof: { title: 'Garden Eggs', style: 'Highlife', bpm: 120, prog: ['F', 'Bb', 'C', 'F'], leadWave: 'pluck', harm: 1, swing: 0.14,
    bass: [0, _, 7, _, 12, _, 7, _, 0, _, 7, _, 12, _, 10, _],
    kick: 'x.......x.o.....', snare: '....x.......x...', gong: 'x..x..x...x..x..', shaker: 'o.o.o.o.o.o.o.o.',
    guitar: '3.5.8.5.3.5.8.5.', arp: '...x.......x....',
    melody: ['A5 - C6 - A5 - F5 - G5 - A5 - - - . .', 'Bb5 - - A5 - G5 - F5 - - D5 - - - . .', 'C6 - Bb5 - A5 - G5 - E5 - G5 - C6 - . .', 'A5 - - - G5 - - - F5 - - - . . . .'] },
  // Nsuo FM Courtyard (Yaw): night-broadcast afrobeat, horns and talking drum
  radio: { title: '98.3 After Dark', style: 'Afrobeat', bpm: 112, prog: ['Em', 'Em', 'C', 'D'],
    bass: [0, _, _, 0, _, 10, _, 0, _, _, 7, _, 10, _, 12, _],
    kick: 'x..x....x..x....', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', shaker: 'xoxoxoxoxoxoxoxo',
    drum: 'b.t.s.t.b.t.s.tt', horn: '.x...o...x...x..', guitar: '1..1..5.1..1.3..', talk: 'u.d.....U...d...', talkEvery: 2,
    melody: ['E5 - . G5 - . B5 - A5 - G5 - E5 - . .', 'E5 - . G5 - . B5 - D6 - B5 - - - . .', 'C6 - B5 - A5 - G5 - E5 - - - . . . .', 'D5 - . E5 - F#5 - G5 - A5 - B5 - - . .'] },
  // Tetteh Boatyard (Kwame): Ewe-style 12/8 bell ensemble on the beach
  boat: { title: 'Wawa Wood', style: 'Ewe bell ensemble, 12/8', steps: 12, bpm: 88, prog: ['D', 'G', 'A', 'D'], leadWave: 'pluck',
    bass: [0, _, _, 7, _, _, 0, _, 12, 7, _, _],
    gong: 'x.x.xx.x.x.x', shaker: 'x..x..x..x..', drum: 'b..t.tb..t.t', talk: '...u.....d..', talkEvery: 2,
    arpWave: 'gyil', arp: '.x..x..x..x.',
    melody: ['F#5 - A5 - F#5 - E5 - D5 - - -', 'D5 - G5 - B5 - A5 - G5 - - -', 'E5 - A5 - C#6 - B5 - A5 - - -', 'D5 - F#5 - A5 - F#5 - D5 - . .'] },
  // Berth 9 Cranes (Efua): electric afro-house for the night shift
  crane: { title: 'Night Shift Current', style: 'Afro-house', bpm: 124, prog: ['Cm', 'Ab', 'Bb', 'G'], leadWave: 'p12',
    bass: [0, _, 12, _, 0, _, 12, _, 0, _, 12, _, 0, _, 10, _],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', shaker: 'oxoooxoooxoooxoo',
    drum: '..t..s....t..s.t', gong: 'x..x..x...x.x...', arp: 'x.x.x.x.x.x.x.x.', talk: '.......x.......U', talkEvery: 2,
    melody: ['G5 - - Eb5 - - C5 - D5 - Eb5 - G5 - - -', 'Ab5 - - G5 - - Eb5 - C5 - - - . . . .', 'Bb5 - - Ab5 - - G5 - F5 - G5 - Bb5 - - -', 'G5 - F5 - D5 - B4 - G4 - - - . . . .'] },
  // Old Quay Lorry Park (Adjoa): fast kpanlogo-style street groove
  station: { title: 'Next Stop', style: 'Kpanlogo', bpm: 134, prog: ['A', 'D', 'E', 'A'],
    bass: [0, _, 7, _, 0, 7, _, 12, 0, _, 7, _, 0, _, 7, _],
    kick: 'x..x..x...x..x..', snare: '....x..x....x...', gong: 'x..x..x...x.x...', shaker: 'oooxoooxoooxooox',
    drum: 's.ttb.s.s.ttb.s.', conga: '..x...x...x...x.', guitar: '5.3.1.3.5.3.1.3.', talk: '..........U.d.u.', talkEvery: 2,
    melody: ['E5 - A5 - C#6 - B5 A5 - - E5 - F#5 - . .', 'F#5 - A5 - D6 - C#6 B5 - - A5 - F#5 - . .', 'G#5 - B5 - E6 - D6 C#6 - - B5 - G#5 - . .', 'A5 - - - E5 - C#5 - A4 - - - . . . .'] },
  // Nsuo Lagoon Stilts (Kofi): misty dawn, gyil (xylophone) in a slow 12/8
  lagoon: { title: 'Mist on the Lagoon', style: 'Gyil, 12/8', steps: 12, bpm: 66, prog: ['Am', 'F', 'G', 'Em'], arpWave: 'gyil', leadWave: 'pluck',
    bass: [0, _, _, _, _, _, 7, _, _, 5, _, _],
    gong: 'x.....x.....', shaker: '..o..o..o..o', arp: 'x.xx.x.xx.x.', talk: '.........d..', talkEvery: 4,
    melody: ['E5 - - - D5 - C5 - - A4 - -', 'C5 - - - A4 - G4 - - F4 - -', 'D5 - - B4 - - G4 - D5 E5 - -', 'E5 - - - - - . . . . . .'] },
  // Sandlot Pitch: match-day afrobeats with horns and whistle-bright lead
  pitch: { title: 'Sandlot Stomp', style: 'Afrobeats', bpm: 138, prog: ['G', 'Em', 'C', 'D'],
    bass: [0, _, 0, 7, _, 0, 7, _, 0, _, 0, 7, _, 12, 7, _],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x.x.', shaker: 'xoxoxoxoxoxoxoxo', conga: 'o.x..o.x..o.x..x',
    drum: '...t..s....t..s.', horn: 'x...o...x...o.x.', talk: '............UdUd', talkEvery: 4,
    melody: ['B5 - G5 - D5 - G5 - B5 - - D6 - B5 - .', 'G5 - E5 - B4 - E5 - G5 - - B5 - G5 - .', 'E5 - C5 - G4 - C5 - E5 - G5 - C6 - . .', 'A5 - F#5 - D5 - F#5 - A5 - - - . . . .'] },
  // Suya Smoke Row (Esi): late-night highlife from a roadside speaker, djembe on the corner
  grill: { title: 'Suya Smoke', style: 'Highlife / hiplife', bpm: 116, prog: ['Dm', 'Dm', 'Gm', 'A'], leadWave: 'pluck', harm: 1, swing: 0.16,
    bass: [0, _, 0, _, _, 10, _, 0, _, 0, _, _, 7, _, 5, _],
    kick: 'x...x..x..x.x...', snare: '....x.......x...', shaker: 'oxooxoooxoxooxoo', gong: 'x.x.xx.x.x.x.xx.',
    drum: 'b.s.t.s.b.t.s.st', guitar: '.5.3.5.1.5.3.5.8', talk: 'U.....d.........', talkEvery: 4,
    melody: ['D5 - F5 - A5 - - G5 F5 - E5 - D5 - . .', 'A5 - - G5 F5 - E5 - F5 - D5 - - - . .', 'G5 - Bb5 - D6 - - C6 Bb5 - A5 - G5 - . .', 'A5 - - - C#6 - - - E6 - - - . . . .'] },
};
