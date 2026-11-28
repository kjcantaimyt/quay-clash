// Shop-exclusive fighters, the two rival crew captains from the story.
// Each is built on an existing body rig (so their animation matches the cast)
// with a new head, a colour remap applied when frames are baked, and their
// own move set. Captain Naa uses the Efua rig; Kwesi "Tugboat" uses the Kwame rig.
import { PAL } from '../palette.js';
import { P } from './common.js';
import { EFUA, KWAME, drawEfua, drawKwame } from './newcast.js';

const clonePoses = (Q, moves) => ({ ...Q, moves });

// ── CAPTAIN NAA ADJELEY: captain's cap, teal coat, red sash with gold braid ──
const naHead = {
  rows: ['...wwwwww...', '..wwwwwwww..', '.wwwwwGwwww.', '.KKKKKKKKKKK', '.hsssssssss.', '.hsssssKsK..',
    '.ssssswpwp..', '.dssssssssn.', '..dssssss...', '...sssmss...', '....ssss....'],
  cols: { w: PAL.white, G: PAL.gold2, K: PAL.ink, h: PAL.ink2, s: PAL.skB2, d: PAL.skB1, p: PAL.ink, n: PAL.skB1, m: PAL.skB0 },
};
const naRemap = {
  [PAL.nav0]: PAL.teal0, [PAL.nav1]: PAL.teal1, [PAL.nav2]: PAL.teal2, [PAL.hv1]: PAL.red2, [PAL.hv2]: PAL.red3, [PAL.hvs]: PAL.gold2,
  [PAL.yel0]: PAL.bone, [PAL.yel1]: PAL.white, [PAL.yel2]: PAL.white, [PAL.elec]: PAL.white, [PAL.elec2]: PAL.teal3,
  [PAL.skC0]: PAL.skB0, [PAL.skC1]: PAL.skB1, [PAL.skC2]: PAL.skB2, [PAL.skC3]: PAL.skB3,
};
const E = EFUA.poses;
export const NAA = {
  id: 'naa', draw: (b, Q) => drawEfua(b, Q, naHead), remap: naRemap,
  poses: clonePoses(E, {
    '5L': E.moves['5L'], '5H': E.moves['5H'], '2L': E.moves['2L'], '2H': E.moves['2H'], jL: E.moves.jL, jH: E.moves.jH, throw: E.moves.throw,
    sp: E.moves.spF, sp2: E.moves.spF2, spF: E.moves['5H'], spD: E.moves.spD, su: E.moves.su,
  }),
};

// ── KWESI "TUGBOAT" ASANTE: hi-vis orange vest, navy overalls, steel tow hook, shades ──
const kwsHead = {
  rows: ['...ssssss...', '..sSssssss..', '.sSssssssss.', '.sssssssssss', 'dssGGGsGGGs.', 'dssGgGGGgGs.',
    'dssssssssssn', '.dsbbbsssbbn', '.dbbbbbmmbb.', '..bbbbbbbb..', '...bbbbbb...'],
  cols: { s: PAL.skD2, S: PAL.skD3, d: PAL.skD1, G: PAL.ink, g: PAL.grey, b: PAL.ink2, n: PAL.skD1, m: PAL.skD0 },
};
const kwsRemap = {
  [PAL.sgl1]: PAL.hv1, [PAL.sgl0]: PAL.hv2, [PAL.strp]: PAL.hvs, [PAL.wd0]: PAL.nav0, [PAL.wd1]: PAL.nav1, [PAL.wd2]: PAL.grey, [PAL.wd3]: PAL.sgl1,
  [PAL.skA0]: PAL.skD0, [PAL.skA1]: PAL.skD1, [PAL.skA2]: PAL.skD2, [PAL.skA3]: PAL.skD3,
};
const K = KWAME.poses;
export const KWESI = {
  id: 'kwesi', draw: (b, Q) => drawKwame(b, Q, kwsHead), remap: kwsRemap,
  poses: clonePoses(K, {
    '5L': K.moves['5L'], '5H': K.moves['5H'], '2L': K.moves['2L'], '2H': K.moves['2H'], jL: K.moves.jL, jH: K.moves.jH, throw: K.moves.throw,
    sp: { s: [P(K.dash, { mallet: 0, t: 20 })], a: [P(K.dash, { mallet: 0, t: 38, n: [70, 30], f: [60, 40] })], r: [P(K.squat, { mallet: 0 }), K.stance] },
    spF: K.moves.spF, spD: K.moves.spD, su: K.moves['5H'],
  }),
};
