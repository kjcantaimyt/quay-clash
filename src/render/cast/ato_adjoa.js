// Ato "Anchor" Quaye and Adjoa "Spokes" Mensah — the original pair.
import { PAL } from '../palette.js';
import { dir, add, P, solve, inkCapsule, torsoPoly, foot, drawHead, generic } from './common.js';

// ── ATO ─────────────────────────────────────────────────────────────────────
const atoBody = { thigh: 11, shin: 11, foot: 5, torso: 19, neck: 2, ua: 9, fa: 8, chest: 21, waist: 16,
  r: { thigh: 3.6, shin: 3.1, ua: 3.1, fa: 2.7, hand: 4.3, foot: 2.1 } };
const atoHead = {
  rows: ['...hhhhhh...', '..hhhhhhhh..', '.hHHhhhhhhh.', '.Hsssssssss.', 'dsssssssssss', 'dssssssKKsKs',
    'ddssssswpswp', '.dssssssssnn', '.dsbbbsssbn.', '.dbbbbmmmbb.', '..bbbbbbbb..', '...bbbbbb...'],
  cols: { h: PAL.bone, H: PAL.grey, s: PAL.skA2, d: PAL.skA1, K: PAL.ink, w: PAL.white, p: PAL.ink, n: PAL.skA1, b: PAL.bone, m: PAL.skA0 },
};
function drawAto(b, Q) {
  const B = atoBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.red0);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.red0);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.red1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.char1);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.char1);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.bone);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.char2);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.char2);
  b.capsule(J.legN[0][0], J.legN[0][1], J.legN[1][0], J.legN[1][1], 0.6, PAL.red2);
  b.capsule(J.legN[1][0], J.legN[1][1], J.legN[2][0], J.legN[2][1], 0.6, PAL.red2);
  const toe = foot(b, J.legN[2], J.shinAngN, B.foot, R.foot, PAL.white);
  b.disc(toe[0] - 1, toe[1], 1, PAL.red2);
  const p = torsoPoly(b, J, B, PAL.red1, PAL.red1);
  const v0 = add(add(J.H, p, 2), dir(J.td), 3), v1 = add(add(J.Sh, p, 3), dir(J.td), -2);
  b.capsule(v0[0], v0[1], v1[0], v1[1], 2.2, PAL.white);
  b.capsule(v0[0] + p[0] * 2.6, v0[1] + p[1] * 2.6, v1[0] + p[0] * 2.6, v1[1] + p[1] * 2.6, 0.6, PAL.gold1);
  const t0 = add(J.Sh, p, -B.chest / 2 + 1), t1 = add(J.Sh, p, B.chest / 2 - 2);
  b.capsule(t0[0], t0[1], t1[0], t1[1], 2.0, PAL.white);
  for (let k = 0; k < 4; k++) { const q = add(t0, p, 2 + k * 4); b.put(b.bx(q[0]), b.by(q[1]), [PAL.gold1, PAL.teal1, PAL.red2, PAL.gold1][k]); }
  const dang = add(t1, dir(J.td), -7);
  b.capsule(t1[0], t1[1], dang[0], dang[1], 1.4, PAL.white);
  b.put(b.bx(dang[0]), b.by(dang[1]), PAL.gold1);
  drawHead(b, atoHead, J, Q);
  const w = add(add(J.Sh, p, 4), dir(J.td), -6); b.put(b.bx(w[0]), b.by(w[1]), PAL.gold2);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.red2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.red2);
  const cuff = add(J.armN[2], dir(J.foreAngN), -2.5);
  b.disc(cuff[0], cuff[1], 2.4, PAL.white);
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.red2);
  b.disc(J.armN[2][0] - 1, J.armN[2][1] + 1, 1.4, PAL.red3);
  if (Q.charge) for (const [x, y] of [[-8, 40], [9, 46], [0, 54]]) b.disc(J.H[0] + x, J.H[1] + y - 20, 1, PAL.gold2);
  return J;
}
const stA = { t: 8, n: [25, 115], f: [50, 95], ln: [22, -28], lf: [-16, -10] };
const A = generic(stA);
Object.assign(A, {
  idle: [stA, P(stA, { dy: -1, n: [22, 120], f: [48, 100] })],
  walk: [P(stA, { ln: [30, -22], lf: [-22, -14] }), P(stA, { dy: -1, ln: [8, -34], lf: [-6, -30] }), P(stA, { ln: [-12, -14], lf: [26, -26] }), P(stA, { dy: -1, ln: [4, -30], lf: [6, -36] })],
  crouch: { t: 24, n: [20, 125], f: [45, 105], ln: [78, -118], lf: [30, -122] },
  block: { t: 0, n: [38, 132], f: [48, 128], ln: [16, -24], lf: [-22, -10], hd: -1 },
  win: [{ t: -3, n: [176, -8], f: [30, 100], ln: [18, -12], lf: [-18, -4] }, { t: -3, n: [168, 18], f: [30, 100], ln: [18, -12], lf: [-18, -4] }],
  intro: [P(stA, { t: 0, n: [150, 40], f: [40, 110] }), P(stA, { t: 4, n: [120, 60], f: [44, 104] })],
  throwSeq: [P(stA, { t: 12, n: [82, 20], f: [76, 24] }), P(stA, { t: -16, n: [150, 20], f: [140, 30], ln: [12, -14], lf: [-26, -4] }), P(stA, { t: 32, n: [102, -10], f: [92, 0], ln: [40, -16], lf: [-40, 0] })],
});
A.blockC = P(A.crouch, { t: 14, n: [38, 132], f: [48, 128] });
A.moves = {
  '5L': { s: [P(stA, { t: 10, f: [56, 78] })], a: [P(stA, { t: 13, f: [92, 0] })], r: [P(stA, { t: 11, f: [72, 40] })] },
  '5H': { s: [P(stA, { t: -2, n: [-25, 125] }), P(stA, { t: -4, n: [-38, 130], ln: [16, -26] })], a: [{ t: 24, n: [88, 0], f: [30, 112], ln: [36, -14], lf: [-38, 0] }],
    r: [{ t: 18, n: [72, 30], f: [30, 112], ln: [32, -18], lf: [-32, -4] }, P(stA, { t: 10, n: [40, 90] })] },
  '2L': { s: [P(A.crouch, { f: [52, 70] })], a: [P(A.crouch, { f: [76, 0] })], r: [P(A.crouch, { f: [60, 50] })] },
  '2H': { s: [{ t: 30, n: [4, 40], f: [40, 110], ln: [82, -122], lf: [34, -126] }], a: [{ t: -6, n: [150, 8], f: [35, 120], ln: [20, -14], lf: [-16, -4] }],
    r: [{ t: 0, n: [140, 40], f: [35, 115], ln: [20, -16], lf: [-16, -6] }, A.squat] },
  jL: { s: [P(A.jumpUp, { n: [80, 100] })], a: [P(A.jumpUp, { t: 26, n: [58, 150] })], r: [A.jumpUp] },
  jH: { s: [P(A.jumpUp, { t: -10, n: [176, 20], f: [166, 30] })], a: [P(A.jumpDn, { t: 22, n: [72, 10], f: [62, 12] })], r: [P(A.jumpDn, { t: 12, n: [50, 60] })] },
  sp: { s: [{ t: 20, n: [44, 118], f: [54, 112], ln: [44, -64], lf: [-8, -44], dy: -2, charge: 1 }],
    a: [{ t: -4, n: [96, -8], f: [82, -16], ln: [34, -18], lf: [-34, 0], charge: 1 }],
    r: [P(stA, { t: 2, n: [72, 20], f: [64, 26] }), stA] },
  spF: { s: [{ t: -6, n: [-50, 100], f: [50, 110], ln: [16, -20], lf: [-26, -6] }, { t: 6, n: [-62, 95], f: [50, 112], ln: [32, -26], lf: [-36, 0] }],
    a: [{ t: 30, n: [96, 44], f: [20, 120], ln: [46, -20], lf: [-46, 0] }],
    r: [{ t: 22, n: [80, 60], f: [20, 120], ln: [40, -24], lf: [-40, -2] }, P(stA, { t: 12, n: [40, 100] })] },
  spD: { s: [P(A.block, { t: -2 })], a: [{ t: -8, n: [30, 146], f: [42, 140], ln: [10, -20], lf: [-30, -6], glint: 1 }], r: [P(A.block, { t: 0 }), stA] },
  ctr: { s: [], a: [{ t: -8, n: [172, 8], f: [30, 110], ln: [26, -10], lf: [-20, 0] }], r: [{ t: -4, n: [160, 22], f: [30, 110], ln: [24, -12], lf: [-20, 0] }, { t: 2, n: [120, 50], f: [30, 105], ln: [22, -20], lf: [-18, -6] }, stA] },
  // Super: gloves crossed high, then a charging straight
  su: { s: [{ t: -8, n: [-18, 150], f: [22, 146], ln: [22, -30], lf: [-22, -10], glint: 1, charge: 1 }],
    a: [{ t: 30, n: [92, 0], f: [20, 120], ln: [48, -30], lf: [-42, -6] }], r: [P(stA, { t: 20, n: [70, 30] }), stA] },
  throw: { s: [P(stA, { t: 14, n: [60, 40], f: [70, 30] })], a: [P(stA, { t: 20, n: [86, 10], f: [80, 14] })], r: [P(stA, { t: 14, n: [60, 40], f: [70, 30] })] },
};

// ── ADJOA ───────────────────────────────────────────────────────────────────
const adjBody = { thigh: 13, shin: 14, foot: 5, torso: 19, neck: 2, ua: 9, fa: 9, chest: 15, waist: 12,
  r: { thigh: 2.9, shin: 2.3, ua: 2.2, fa: 2.0, hand: 2.2, foot: 2.0 } };
const adjHead = {
  rows: ['....tttttt...', '..ttwwtttttt.', '.ttttttttttt.', 'ttttttttttkkk', 'bb.sssssssss.', 'bbssssssKsK..',
    'b.sssssswpwp.', 'bbssssssssn..', 'b..ssssssss..', 'y..sssssmss..', '.....sssss...'],
  cols: { t: PAL.teal2, w: PAL.white, k: PAL.ink2, b: PAL.ink2, s: PAL.skB2, K: PAL.ink, p: PAL.ink, n: PAL.skB1, m: PAL.skB0, y: PAL.gold2 },
};
function drawAdjoa(b, Q) {
  const B = adjBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.skB1);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.skB1);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.ink2);
  const pB = dir(J.td - 90);
  const bag = add(add(J.H, pB, -6), dir(J.td), 3);
  b.capsule(bag[0] - 2, bag[1] - 1, bag[0] + 2, bag[1] + 2, 3.6, PAL.ink);
  b.capsule(bag[0] - 2, bag[1] - 1, bag[0] + 2, bag[1] + 2, 2.6, PAL.olv0);
  b.capsule(bag[0] - 2, bag[1] + 2, bag[0] + 2, bag[1] + 2, 1.0, PAL.org1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.olv0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.skB1);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.yel0);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh + 0.3, PAL.olv1);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.skB2);
  const sock = add(J.legN[2], dir(J.shinAngN), -2);
  b.disc(sock[0], sock[1], R.shin, PAL.white);
  foot(b, J.legN[2], J.shinAngN, B.foot + 1, R.foot + 0.3, PAL.yel1);
  const p = torsoPoly(b, J, B, PAL.teal1);
  for (let k = 0; k < 5; k++) {
    const q = add(add(J.H, dir(J.td), 3 + k * 3), p, -B.waist / 2 + 2 + (k % 2));
    b.put(b.bx(q[0]), b.by(q[1]), k % 2 ? PAL.org1 : PAL.yel1);
    b.put(b.bx(q[0]) + 1, b.by(q[1]), PAL.yel1);
  }
  const s0 = add(J.Sh, p, B.chest / 2 - 2), s1 = add(J.H, p, -B.waist / 2 + 1);
  b.capsule(s0[0], s0[1], s1[0], s1[1], 0.7, PAL.org1);
  drawHead(b, adjHead, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.skB2);
  b.disc(J.armN[0][0], J.armN[0][1], R.ua + 0.6, PAL.teal2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.skB2);
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.ink2);
  if (Q.wind) for (let k = 0; k < 3; k++) { const y = J.H[1] + 6 + k * 8; b.capsule(J.H[0] - 22 - k * 3, y, J.H[0] - 12 - k * 3, y, 0.6, PAL.white); }
  return J;
}
const stJ = { t: 4, n: [25, 106], f: [40, 100], ln: [14, -14], lf: [-14, -6] };
const J = generic(stJ);
Object.assign(J, {
  idle: [stJ, P(stJ, { dy: -1 }), P(stJ, { dy: -2, n: [22, 110] }), P(stJ, { dy: -1 })],
  walk: [P(stJ, { ln: [30, -16], lf: [-24, -10] }), P(stJ, { dy: -1, ln: [6, -36], lf: [-4, -24] }), P(stJ, { ln: [-18, -10], lf: [30, -22] }), P(stJ, { dy: -1, ln: [2, -24], lf: [6, -38] })],
  crouch: { t: 22, n: [30, 110], f: [50, 100], ln: [82, -122], lf: [36, -126] },
  jumpUp: { t: 8, n: [40, 100], f: [70, 80], ln: [86, -130], lf: [50, -130] },
  dash: { t: 30, n: [-20, 100], f: [70, 60], ln: [56, -38], lf: [-40, -10] },
  win: [{ t: 0, n: [30, 120], f: [175, 0], ln: [14, -10], lf: [-14, -4] }, { t: 0, n: [30, 120], f: [165, 20], ln: [8, -16], lf: [-12, -4] }],
  intro: [P(stJ, { n: [160, 20] }), P(stJ, { n: [150, 40], dy: -1 })],
  throwSeq: [P(stJ, { t: 10, n: [82, 20], f: [76, 24] }), P(stJ, { t: -20, n: [-60, 40], f: [-40, 30], ln: [30, -20], lf: [-20, -4] }), P(stJ, { t: 10, n: [60, 20], f: [50, 30], ln: [92, -4], lf: [-20, 0] })],
});
J.blockC = P(J.crouch, { t: 12, n: [40, 128], f: [50, 124] });
J.moves = {
  '5L': { s: [P(stJ, { t: 0, ln: [86, -122], n: [10, 90], f: [-10, 80] })], a: [P(stJ, { t: -8, ln: [90, -2], lf: [-14, 0], n: [0, 70], f: [-30, 60] })], r: [P(stJ, { t: -2, ln: [80, -110], n: [10, 90] })] },
  '5H': { s: [P(stJ, { t: -6, ln: [70, -100], lf: [-6, -4] }), P(stJ, { t: -14, ln: [106, -126], lf: [-12, 0], n: [-20, 80], f: [-40, 70] })],
    a: [{ t: -28, hx: 5, ln: [112, 0], lf: [-18, 0], n: [-40, 60], f: [-70, 40] }], r: [P(stJ, { t: -16, ln: [96, -110], lf: [-12, 0] }), P(stJ, { t: -4, ln: [40, -60] })] },
  '2L': { s: [P(J.crouch, { ln: [70, -90] })], a: [{ t: 18, n: [30, 110], f: [50, 100], ln: [86, 4], lf: [32, -126] }], r: [P(J.crouch, { ln: [70, -80] })] },
  '2H': { s: [{ t: 12, n: [30, 100], f: [50, 90], ln: [70, -60], lf: [20, -110] }], a: [{ t: -46, hy: 6, n: [-80, 30], f: [-110, 20], ln: [87, 0], lf: [30, -112] }],
    r: [{ t: -20, hy: 8, n: [-40, 60], f: [-60, 40], ln: [60, -60], lf: [20, -120] }, J.crouch] },
  jL: { s: [J.jumpUp], a: [P(J.jumpUp, { t: 10, ln: [116, -150], lf: [-10, -40], n: [20, 100], f: [-20, 90] })], r: [J.jumpUp] },
  jH: { s: [P(J.jumpUp, { t: -10, ln: [80, -130], lf: [10, -90] })], a: [{ t: -20, n: [-30, 80], f: [-60, 70], ln: [62, 0], lf: [-10, -110] }], r: [P(J.jumpDn, { t: -5, ln: [60, -90] })] },
  // Updraft (ground signature): coil, then the jump poses take over
  sp: { s: [{ t: 20, n: [-40, 60], f: [-62, 40], ln: [62, -104], lf: [22, -112], wind: 1 }], a: [P(J.jumpUp, { wind: 1 })], r: [J.jumpUp] },
  // Wind Burst (air signature): streamlined dash with wind lines
  jS: { s: [P(J.jumpUp, { t: 20, wind: 1 })], a: [{ t: 40, n: [-70, 30], f: [-90, 24], ln: [24, -26], lf: [-28, -10], wind: 1 }], r: [P(J.jumpDn, { wind: 1 })] },
  spF: { s: [P(stJ, { t: -12, n: [-80, -20], ln: [20, -16], lf: [-20, -6] }), P(stJ, { t: -16, n: [-124, -28], ln: [24, -16], lf: [-22, -4] })],
    a: [P(stJ, { t: 18, n: [100, -6], f: [10, 90], ln: [30, -20], lf: [-30, 0] })], r: [P(stJ, { t: 12, n: [72, 10] }), P(stJ, { t: 6, n: [40, 60] })] },
  spD: { s: [{ t: 22, n: [30, 120], f: [50, 110], ln: [62, -100], lf: [30, -112] }],
    a: [{ t: -20, n: [-60, 40], f: [-90, 30], ln: [150, 0], lf: [0, -60] }, { t: -10, n: [60, 40], f: [90, 20], ln: [200, -10], lf: [20, -80] }, { t: -30, n: [-30, 40], f: [-80, 20], ln: [120, -10], lf: [-20, -70] }],
    r: [J.jumpDn], spin: 1 },
  // Super: sprinter's crouch, then a flurry of flying kicks
  su: { s: [{ t: 28, n: [-34, 92], f: [-64, 60], ln: [72, -122], lf: [-24, -20], glint: 1, wind: 1 }],
    a: [{ t: -18, n: [-40, 60], f: [-70, 40], ln: [96, 0], lf: [-10, -100], wind: 1 }, { t: -6, n: [-20, 70], f: [-60, 40], ln: [80, -10], lf: [20, -110], wind: 1 }],
    r: [P(stJ, { t: 6 })], spin: 1 },
  throw: { s: [P(stJ, { t: 12, n: [60, 40], f: [70, 30] })], a: [P(stJ, { t: 18, n: [86, 10], f: [80, 14] })], r: [P(stJ, { t: 12, n: [60, 40], f: [70, 30] })] },
};

// follow-ups
A.moves.spF2 = { s: [A.moves['2H'].s[0]], a: [P(A.moves['2H'].a[0], { t: -12, n: [158, 4] })], r: A.moves['2H'].r };
J.moves.spD2 = { s: [P(J.jumpUp, { t: 24 })], a: [{ t: 22, n: [-30, 80], f: [-60, 70], ln: [44, 0], lf: [-10, -110], wind: 1 }], r: [J.jumpDn] };
export const ATO = { id: 'ato', draw: drawAto, poses: A };
export const ADJOA = { id: 'adjoa', draw: drawAdjoa, poses: J };
