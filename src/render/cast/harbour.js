// Two more Old Quay regulars: Esi (trotro mate) and Kofi (lighthouse keeper).
// Silhouettes: Esi is slim and forward-leaning with a red cap and a money pouch;
// Kofi is tall in a knit cap and heavy jumper, always carrying a brass lantern.
import { PAL } from '../palette.js';
import { dir, add, P, solve, inkCapsule, torsoPoly, foot, drawHead, generic, prop } from './common.js';

// ── ESI "FARE" BOATENG ──────────────────────────────────────────────────────
const esBody = { thigh: 11, shin: 12, foot: 5, torso: 17, neck: 2, ua: 9, fa: 8, chest: 16, waist: 12,
  r: { thigh: 2.8, shin: 2.4, ua: 2.4, fa: 2.1, hand: 2.5, foot: 2.3 } };
const esHead = {
  rows: ['...cccccc...', '..ccccccccC.', '.hcccccccCCC', '.hssssssss..', '.hsssssKss..',
    '..ssssswss..', '..dsssssssn.', '..dssssmss..', '...dssss....', '....ss......'],
  cols: { c: PAL.red2, C: PAL.red1, h: PAL.ink2, s: PAL.skC2, d: PAL.skC1, K: PAL.ink, w: PAL.white, n: PAL.skC1, m: PAL.skC0 },
};
function coins(b, at, n = 3) {
  for (let k = 0; k < n; k++) { const a = k * 2.1 + 0.6, l = 3 + k * 2; b.disc(at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, 0.9, k % 2 ? PAL.gold2 : PAL.sgl1); }
}
function drawEsi(b, Q) {
  const B = esBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.es1);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.skC1);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.skC1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.dn0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.dn0);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.sgl0);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.dn1);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.dn1);
  foot(b, J.legN[2], J.shinAngN, B.foot + 1, R.foot, PAL.white);
  // football-style jersey with a white chest band and the number 7
  const p = torsoPoly(b, J, B, PAL.es2);
  const ba = add(add(J.H, dir(J.td), B.torso * 0.62), p, -B.waist / 2), bb = add(add(J.H, dir(J.td), B.torso * 0.62), p, B.chest / 2 - 1);
  b.capsule(ba[0], ba[1], bb[0], bb[1], 1.2, PAL.white);
  const sh = add(J.Sh, p, -B.chest / 2 + 1); b.capsule(sh[0], sh[1], sh[0], sh[1] - 3, 1.0, PAL.es1);
  // money pouch on a strap across the hips
  const bl = add(J.H, p, -B.waist / 2), br = add(J.H, p, B.waist / 2);
  b.capsule(bl[0], bl[1] + 1, br[0], br[1] + 1, 1.0, PAL.ink2);
  const pouch = add(J.H, p, B.waist / 2 - 2); b.capsule(pouch[0], pouch[1] + 1, pouch[0], pouch[1] - 2, 2.4, PAL.ink2); b.disc(pouch[0], pouch[1], 0.8, PAL.gold1);
  drawHead(b, esHead, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.es2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.skC2);
  if (Q.purse) { b.disc(J.armN[2][0], J.armN[2][1] + 2, 3, PAL.wd1); b.disc(J.armN[2][0], J.armN[2][1] + 4, 1.2, PAL.gold2); }
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.skC2);
  if (Q.coins) coins(b, J.armN[2]);
  if (Q.rush) for (let k = 0; k < 4; k++) { const c = add(J.H, dir(J.td - 90), -10 - k * 5); b.capsule(c[0], c[1] + 6 - k * 4, c[0] - 6, c[1] + 6 - k * 4, 0.5, PAL.es3); }
  return J;
}
const stS = { t: 10, n: [34, 110], f: [56, 96], ln: [20, -24], lf: [-18, -10] };
const ES = generic(stS);
Object.assign(ES, {
  idle: [stS, P(stS, { dy: -1 }), P(stS, { n: [40, 100], coins: 1 }), P(stS, { dy: -1 })],
  walk: [P(stS, { ln: [32, -22], lf: [-24, -12] }), P(stS, { dy: -1, ln: [8, -34], lf: [-6, -30] }), P(stS, { ln: [-16, -12], lf: [28, -26] }), P(stS, { dy: -1, ln: [4, -30], lf: [6, -36] })],
  win: [P(stS, { t: 0, n: [170, -10], f: [60, 60], coins: 1 }), P(stS, { t: 0, n: [150, -40], f: [70, 50], coins: 1 })],
  intro: [P(stS, { t: 4, n: [140, 40], f: [50, 80] }), P(stS, { t: 4, n: [120, 60], f: [50, 80], coins: 1 })],
});
ES.moves = {
  '5L': { s: [P(stS, { n: [60, 70] })], a: [P(stS, { t: 14, n: [92, 0] })], r: [P(stS, { n: [60, 50] })] },
  '5H': { s: [P(stS, { t: -6, n: [10, 120] })], a: [{ t: 20, n: [96, -6], f: [30, 90], ln: [36, -18], lf: [-30, -4] }], r: [P(stS, { t: 12, n: [70, 30] }), stS] },
  '2L': { s: [ES.crouch], a: [{ t: 18, n: [40, 90], f: [50, 90], ln: [96, -6], lf: [32, -118] }], r: [ES.crouch] },
  '2H': { s: [P(ES.crouch, { n: [20, 100] })], a: [{ t: 10, n: [20, 100], f: [40, 90], hy: 12, ln: [100, -2], lf: [-10, -110] }], r: [ES.crouch] },
  jL: { s: [ES.jumpUp], a: [P(ES.jumpUp, { t: 30, ln: [90, -10] })], r: [ES.jumpUp] },
  jH: { s: [P(ES.jumpUp, { n: [160, 20] })], a: [P(ES.jumpDn, { t: 24, n: [84, -6], f: [70, 0] })], r: [ES.jumpDn] },
  // Next Stop: sprint (startup), then a backward elbow (active) — the arm points behind her
  sp: { s: [P(ES.dash, { rush: 1 }), P(ES.dash, { t: 34, rush: 1, ln: [60, -40], lf: [-44, -6] })],
    a: [{ t: -8, n: [-96, 40], f: [30, 100], ln: [12, -20], lf: [-24, -12] }], r: [P(stS, { t: 0, n: [-40, 80] }), stS] },
  sp2: { s: [P(stS, { t: -4, n: [-60, 100] })], a: [{ t: -14, n: [-104, 10], f: [-60, 60], ln: [10, -18], lf: [-26, -10] }, { t: -6, n: [-80, 30], f: [-100, 20], ln: [14, -20], lf: [-22, -12] }],
    r: [P(stS, { t: 0, n: [-30, 80] }), stS], spin: 1 },
  spF: { s: [P(stS, { t: -6, n: [-30, 110], purse: 1 })], a: [P(stS, { t: 10, n: [130, -10], coins: 1 })], r: [P(stS, { t: 6, n: [90, 20] }), stS] },
  spD: { s: [P(ES.squat, { n: [20, 120] })], a: [{ t: 6, n: [150, 10], f: [40, 90], ln: [100, -120], lf: [-6, -20] }], r: [P(ES.jumpDn, {}), stS] },
  su: { s: [{ t: -6, n: [168, 10], f: [60, 80], ln: [24, -28], lf: [-24, -8], glint: 1, coins: 1 }], a: [P(ES.dash, { n: [96, 0], rush: 1 })], r: [P(ES.crouch, {}), stS] },
  throw: { s: [P(stS, { t: 14, n: [60, 40], f: [70, 30] })], a: [P(stS, { t: 20, n: [86, 10], f: [80, 14] })], r: [P(stS, { t: 14, n: [60, 40], f: [70, 30] })] },
};

// ── KOFI "BEACON" ANSAH ─────────────────────────────────────────────────────
const kfBody = { thigh: 12, shin: 12, foot: 5, torso: 19, neck: 2, ua: 10, fa: 9, chest: 20, waist: 16,
  r: { thigh: 3.2, shin: 2.8, ua: 2.9, fa: 2.5, hand: 2.7, foot: 2.6 } };
const kfHead = {
  rows: ['...kkkkkk...', '..kkkkkkkk..', '..KKKKKKKK..', '..gsssssss..', '..gsssseSs..',
    '..gsssssssn.', '..bbssssbb..', '..bbbbmbbb..', '...bbbbbb...', '....bbbb....'],
  cols: { k: PAL.nav1, K: PAL.nav0, g: PAL.grey, s: PAL.skD2, n: PAL.skD1, e: PAL.ink, S: PAL.white, b: PAL.bone, m: PAL.skD0 },
};
function lantern(b, at, lit) {
  const top = [at[0], at[1] - 2];
  b.capsule(at[0], at[1], top[0], top[1], 0.5, PAL.brs0);
  const c = [at[0], at[1] - 6];
  b.capsule(c[0] - 3, c[1] + 3, c[0] + 3, c[1] + 3, 0.8, PAL.brs1);
  b.capsule(c[0] - 3, c[1] - 3, c[0] + 3, c[1] - 3, 0.8, PAL.brs1);
  b.capsule(c[0], c[1] - 2, c[0], c[1] + 2, 2.4, lit ? PAL.lampHi : PAL.lamp);
  if (lit) for (let k = 0; k < 6; k++) { const a = k * 1.05; b.capsule(c[0] + Math.cos(a) * 5, c[1] + Math.sin(a) * 5, c[0] + Math.cos(a) * 8, c[1] + Math.sin(a) * 8, 0.4, PAL.lamp); }
}
function drawKofi(b, Q) {
  const B = kfBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.kf0);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.kf0);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.skD1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.char0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.char0);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot + 0.3, PAL.ink2);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.char1);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.char1);
  foot(b, J.legN[2], J.shinAngN, B.foot + 1, R.foot + 0.4, PAL.wd0);
  // cable-knit jumper: maroon with vertical rib lines
  const p = torsoPoly(b, J, B, PAL.kf1);
  for (let k = 0; k < 3; k++) { const a = add(J.H, p, -B.waist / 2 + 3 + k * 5), c = add(J.Sh, p, -B.chest / 2 + 4 + k * 5); b.capsule(a[0], a[1], c[0], c[1], 0.5, PAL.kf2); }
  const col = add(J.Sh, dir(J.td), -1); b.capsule(col[0] - 4, col[1], col[0] + 4, col[1], 1.3, PAL.kf2);
  drawHead(b, kfHead, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.kf2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.kf1);
  if (Q.scope) { const z = prop(b, J, J.foreAngN, 18, 1.4, PAL.brs1, 2); b.disc(z[0], z[1], 1.8, PAL.brs2); }
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.skD2);
  if (!Q.scope && !Q.noLamp) lantern(b, Q.lampUp ? add(J.armN[2], dir(J.foreAngN), 6) : [J.armN[2][0], J.armN[2][1] - 1], !!Q.lit);
  if (Q.beam) { const d = dir(J.foreAngN), s0 = add(J.armN[2], d, 8); for (let k = 0; k < 3; k++) b.capsule(s0[0], s0[1] - 2 + k * 2, s0[0] + d[0] * 30, s0[1] + d[1] * 30 - 4 + k * 4, 0.6, k === 1 ? PAL.lampHi : PAL.lamp); }
  return J;
}
const stF = { t: 4, n: [26, 100], f: [40, 90], ln: [16, -20], lf: [-16, -8] };
const KF = generic(stF, { k: 0.95 });
Object.assign(KF, {
  idle: [stF, P(stF, { dy: -1 }), P(stF, { n: [30, 96], lit: 1 }), P(stF, { dy: -1 })],
  walk: [P(stF, { ln: [24, -18], lf: [-20, -10] }), P(stF, { dy: -1, ln: [6, -28], lf: [-6, -24] }), P(stF, { ln: [-12, -10], lf: [22, -20] }), P(stF, { dy: -1, ln: [4, -24], lf: [6, -28] })],
  win: [P(stF, { t: 0, n: [170, 0], f: [40, 80], lampUp: 1, lit: 1 }), P(stF, { t: 0, n: [160, 10], f: [40, 80], lampUp: 1, lit: 1, dy: -1 })],
  intro: [P(stF, { n: [100, 40], lit: 1 }), P(stF, { n: [120, 30], lit: 1, lampUp: 1 })],
});
KF.moves = {
  '5L': { s: [P(stF, { n: [60, 50] })], a: [P(stF, { t: 10, n: [92, 0], lampUp: 1 })], r: [P(stF, { n: [60, 40] })] },
  '5H': { s: [P(stF, { t: -8, n: [-40, 110], scope: 1 })], a: [{ t: 16, n: [96, -6], f: [40, 80], ln: [30, -16], lf: [-28, -4], scope: 1 }], r: [P(stF, { t: 10, n: [70, 20], scope: 1 }), stF] },
  '2L': { s: [KF.crouch], a: [{ t: 16, n: [30, 90], f: [40, 90], ln: [92, -8], lf: [32, -120] }], r: [KF.crouch] },
  '2H': { s: [P(KF.crouch, { n: [-10, 90] })], a: [{ t: 26, n: [150, 10], f: [50, 60], ln: [70, -100], lf: [30, -110], lampUp: 1, lit: 1 }], r: [KF.crouch] },
  jL: { s: [KF.jumpUp], a: [P(KF.jumpUp, { t: 24, ln: [86, -8] })], r: [KF.jumpUp] },
  jH: { s: [P(KF.jumpUp, { n: [170, 10] })], a: [P(KF.jumpDn, { t: 22, n: [90, -10], lit: 1 })], r: [KF.jumpDn] },
  sp: { s: [P(stF, { t: -4, n: [40, 60], lit: 1 })], a: [P(stF, { t: 10, n: [90, 0], lampUp: 1, lit: 1, beam: 1 })], r: [P(stF, { n: [70, 20], lit: 1 }), stF] },
  spF: { s: [P(KF.crouch, { n: [20, 90], lit: 1 })], a: [P(stF, { t: -6, n: [140, 0], lampUp: 1, lit: 1 })], r: [P(stF, { n: [110, 20] }), stF] },
  spD: { s: [P(stF, { t: -12, n: [170, 10], lampUp: 1 }), P(stF, { t: -16, n: [180, 0], lampUp: 1, lit: 1 })],
    a: [{ t: 30, n: [100, 0], f: [60, 40], ln: [36, -24], lf: [-30, -4], lampUp: 1, lit: 1 }], r: [P(stF, { t: 18, n: [80, 10], lampUp: 1 }), stF] },
  spD2: { s: [P(stF, { t: 20, n: [90, 0], lampUp: 1, lit: 1 })], a: [P(stF, { t: 24, n: [94, -4], lampUp: 1, lit: 1, beam: 1 }), P(stF, { t: 18, n: [86, 4], lampUp: 1, lit: 1 })],
    r: [P(stF, { t: 8, n: [70, 20], lit: 1 }), stF], spin: 1 },
  su: { s: [{ t: -8, n: [176, 0], f: [160, 10], ln: [22, -26], lf: [-22, -8], lampUp: 1, lit: 1, glint: 1 }], a: [{ t: 14, n: [92, 0], f: [70, 20], ln: [34, -30], lf: [-24, -10], lampUp: 1, lit: 1, beam: 1 }],
    r: [P(stF, { lit: 1 }), stF] },
  throw: { s: [P(stF, { t: 14, n: [60, 40], f: [70, 30], noLamp: 1 })], a: [P(stF, { t: 20, n: [86, 10], f: [80, 14], noLamp: 1 })], r: [P(stF, { t: 14, n: [60, 40], f: [70, 30], noLamp: 1 })] },
};

export const ESI = { id: 'esi', draw: drawEsi, poses: ES };
export const KOFI = { id: 'kofi', draw: drawKofi, poses: KF };
