// The four new residents of Port Nsuo: Efua (harbour electrician), Nana Yaw
// (community radio host), Kwame (boatbuilder) and Akua (rooftop gardener).
// Each has a distinct silhouette: hard hat + hi-vis, headphones + mic,
// broad shoulders + mallet, headwrap + long hoe.
import { PAL } from '../palette.js';
import { dir, add, P, solve, inkCapsule, torsoPoly, foot, drawHead, generic, prop } from './common.js';

function sparks(b, at, n = 5, col = PAL.elec) {
  for (let k = 0; k < n; k++) {
    const a = k * 1.37 + 0.4, l = 3 + (k % 3) * 2;
    b.capsule(at[0], at[1], at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, 0.5, k % 2 ? col : PAL.white);
  }
}
function zigzag(b, from, ang, len, col) {
  const d = dir(ang), pp = [d[1], -d[0]];
  let prev = from;
  for (let k = 1; k <= 6; k++) {
    const base = add(from, d, (len * k) / 6), off = (k % 2 ? 3 : -3) * (k < 6 ? 1 : 0);
    const pt = add(base, pp, off);
    b.capsule(prev[0], prev[1], pt[0], pt[1], 0.9, col); b.capsule(prev[0], prev[1], pt[0], pt[1], 0.3, PAL.white);
    prev = pt;
  }
}

// ── EFUA "LIVE WIRE" OWUSU ──────────────────────────────────────────────────
const efBody = { thigh: 12, shin: 12, foot: 5, torso: 18, neck: 2, ua: 9, fa: 8, chest: 17, waist: 13,
  r: { thigh: 3.0, shin: 2.6, ua: 2.6, fa: 2.3, hand: 2.7, foot: 2.3 } };
const efHead = {
  rows: ['...yyyyyy...', '..yyyyyyyy..', '.yyyyyyyyyLL', 'YYYYYYYYYYYY', '.hsssssssss.', '.hsssssKsK..',
    '.ssssswpwp..', '.dssssssssn.', '..dssssss...', '...sssmss...', '....ssss....'],
  cols: { y: PAL.yel1, Y: PAL.yel0, L: PAL.lampHi, h: PAL.ink2, s: PAL.skC2, d: PAL.skC1, K: PAL.ink, w: PAL.white, p: PAL.ink, n: PAL.skC1, m: PAL.skC0 },
};
export function drawEfua(b, Q, H = efHead) {
  const B = efBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.nav0);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.nav0);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.yel0);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.nav0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.nav0);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot + 0.4, PAL.ink2);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.nav1);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.nav1);
  const kneeS = add(J.legN[1], dir(J.shinAngN), 3); b.disc(kneeS[0], kneeS[1], 1.2, PAL.hvs);
  foot(b, J.legN[2], J.shinAngN, B.foot + 1, R.foot + 0.5, PAL.char0);
  // coverall + hi-vis vest with reflective bands
  const p = torsoPoly(b, J, B, PAL.nav1);
  const v = [add(J.H, p, B.waist / 2), add(J.Sh, p, B.chest / 2 - 1), add(J.Sh, p, -B.chest / 2 + 2), add(J.H, p, -B.waist / 2 + 1)];
  b.poly(v, PAL.hv1);
  for (const f of [0.35, 0.7]) { const a = add(add(J.H, dir(J.td), B.torso * f), p, -B.waist / 2 + 1), c = add(add(J.H, dir(J.td), B.torso * f), p, B.waist / 2); b.capsule(a[0], a[1], c[0], c[1], 0.8, PAL.hvs); }
  // tool belt with a pouch
  const bl = add(J.H, p, -B.waist / 2), br = add(J.H, p, B.waist / 2);
  b.capsule(bl[0], bl[1] + 1, br[0], br[1] + 1, 1.2, PAL.gold0);
  const pouch = add(J.H, p, -B.waist / 2 - 1); b.capsule(pouch[0], pouch[1], pouch[0], pouch[1] - 4, 2.2, PAL.wd1);
  drawHead(b, H, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.nav2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.nav2);
  if (Q.tool === 'wrench') { const z = prop(b, J, J.foreAngN, 9, 1.1, PAL.grey); b.disc(z[0], z[1], 2, PAL.grey); }
  if (Q.tool === 'cable') { const z = prop(b, J, J.foreAngN + 8, 22, 0.9, PAL.hv1); b.disc(z[0], z[1], 1.6, PAL.grey); }
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.yel1);
  if (Q.arc) zigzag(b, J.armN[2], J.foreAngN, 34, PAL.elec);
  if (Q.spark) { sparks(b, J.armN[2]); sparks(b, J.armF[2], 3); }
  return J;
}
const stE = { t: 6, n: [30, 108], f: [50, 98], ln: [18, -22], lf: [-16, -8] };
const E = generic(stE);
Object.assign(E, {
  idle: [stE, P(stE, { dy: -1 }), P(stE, { n: [32, 104], spark: 1 }), P(stE, { dy: -1 })],
  walk: [P(stE, { ln: [30, -20], lf: [-22, -12] }), P(stE, { dy: -1, ln: [8, -32], lf: [-6, -28] }), P(stE, { ln: [-14, -12], lf: [26, -24] }), P(stE, { dy: -1, ln: [4, -28], lf: [6, -34] })],
  win: [P(stE, { t: 0, n: [168, -70], f: [70, -20] }), P(stE, { t: 0, n: [160, -60], f: [150, 10], spark: 1 })],
  intro: [P(stE, { n: [120, 40], f: [130, 30], spark: 1 }), P(stE, { n: [100, 60], f: [110, 50], spark: 1 })],
});
E.moves = {
  '5L': { s: [P(stE, { n: [60, 60], tool: 'wrench' })], a: [P(stE, { t: 12, n: [90, 0], tool: 'wrench' })], r: [P(stE, { n: [60, 40], tool: 'wrench' })] },
  '5H': { s: [P(stE, { t: -6, n: [-40, 100], tool: 'cable' }), P(stE, { t: -10, n: [-80, 80], tool: 'cable' })],
    a: [{ t: 18, n: [94, -4], f: [20, 100], ln: [34, -16], lf: [-34, -2], tool: 'cable' }], r: [P(stE, { t: 10, n: [70, 30], tool: 'cable' }), stE] },
  '2L': { s: [P(E.crouch, { n: [40, 60] })], a: [P(E.crouch, { n: [70, 4] })], r: [E.crouch] },
  '2H': { s: [P(E.crouch, { n: [10, 120], spark: 1 })], a: [{ t: 36, n: [70, 30], f: [40, 90], ln: [84, -124], lf: [36, -126], spark: 1 }], r: [E.crouch] },
  jL: { s: [E.jumpUp], a: [P(E.jumpUp, { t: 40, n: [40, 120] })], r: [E.jumpUp] },
  jH: { s: [P(E.jumpUp, { n: [170, 10], f: [160, 20] })], a: [P(E.jumpDn, { t: 20, n: [70, 0], f: [60, 6], spark: 1 })], r: [E.jumpDn] },
  sp: { s: [P(E.crouch, { n: [-30, 60] }), P(E.crouch, { n: [20, 40] })], a: [P(E.crouch, { t: 30, n: [76, 6], spark: 1 })], r: [P(E.crouch, { n: [50, 40] }), stE] },
  spF: { s: [P(stE, { t: -8, n: [-60, 90], spark: 1 })], a: [{ t: 14, n: [92, 0], f: [10, 100], ln: [32, -16], lf: [-30, -2], arc: 1 }], r: [P(stE, { t: 8, n: [70, 20], spark: 1 }), stE] },
  spD: { s: [P(E.squat, { n: [20, 140], f: [30, 130], spark: 1 })], a: [{ t: -4, n: [164, 10], f: [150, 20], ln: [16, -14], lf: [-16, -4], spark: 1 }], r: [P(stE, { n: [120, 40] }), stE] },
  su: { s: [{ t: -6, n: [176, 0], f: [166, 10], ln: [24, -28], lf: [-24, -8], glint: 1, spark: 1 }], a: [{ t: 26, n: [70, 0], f: [60, 10], ln: [40, -50], lf: [-24, -40], spark: 1 }],
    r: [P(E.crouch, { spark: 1 }), stE] },
  throw: { s: [P(stE, { t: 14, n: [60, 40], f: [70, 30] })], a: [P(stE, { t: 20, n: [86, 10], f: [80, 14], spark: 1 })], r: [P(stE, { t: 14, n: [60, 40], f: [70, 30] })] },
};

// ── NANA YAW "BIG SIGNAL" DARKO ─────────────────────────────────────────────
const ywBody = { thigh: 11, shin: 11, foot: 5, torso: 19, neck: 2, ua: 9, fa: 8, chest: 21, waist: 19,
  r: { thigh: 3.4, shin: 3.0, ua: 3.0, fa: 2.6, hand: 2.8, foot: 2.2 } };
const ywHead = {
  rows: ['...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', '.hsssssssss.', '.ssssGGGGGG.', '.sssssGGsGG.',
    '.dssssssssnn', '.dsbbsssbbn.', '..dbbbmmbb..', '...bbbbbb...'],
  cols: { h: PAL.ink2, s: PAL.skD2, d: PAL.skD1, G: PAL.ink, b: PAL.ink2, n: PAL.skD1, m: PAL.skD3 },
};
function drawYaw(b, Q) {
  const B = ywBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.pur0);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.skD1);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.skD1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.kh0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.kh0);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.wd0);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.kh1);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, PAL.kh1);
  foot(b, J.legN[2], J.shinAngN, B.foot + 1, R.foot, PAL.wd1);
  // printed short-sleeve shirt (original geometric print) over a big belly
  const p = torsoPoly(b, J, B, PAL.pur1, PAL.pur1, 5);
  for (let k = 0; k < 9; k++) {
    const q = add(add(J.H, dir(J.td), 3 + (k % 3) * 6), p, -B.waist / 2 + 4 + ((k / 3) | 0) * 6);
    b.put(b.bx(q[0]), b.by(q[1]), k % 2 ? PAL.lim1 : PAL.lim2); b.put(b.bx(q[0]) + 1, b.by(q[1]) + 1, PAL.pur3);
  }
  // headphones around the neck
  const nk = add(J.Sh, dir(J.td), 1);
  b.capsule(nk[0] - 5, nk[1], nk[0] + 5, nk[1], 1.2, PAL.ink); b.disc(nk[0] + 5, nk[1] - 1, 2.2, PAL.red2); b.disc(nk[0] - 5, nk[1] - 1, 2.2, PAL.red1);
  drawHead(b, ywHead, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.pur2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.skD2);
  // handheld microphone with a cord
  const z = prop(b, J, J.foreAngN + (Q.micUp ? 0 : 0), 6, 1.2, PAL.ink);
  b.disc(z[0], z[1], 2.2, PAL.grey); b.put(b.bx(z[0]), b.by(z[1]), PAL.white);
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.skD2);
  if (Q.shout) for (let k = 0; k < 3; k++) { const c = add(J.N, dir(J.td - 90), 8 + k * 5); b.capsule(c[0], c[1] - 4 - k, c[0] + 1, c[1] + 5 + k, 0.5, PAL.fxP); }
  return J;
}
const stY = { t: 4, n: [30, 112], f: [36, 90], ln: [18, -22], lf: [-18, -8] };
const Y = generic(stY);
Object.assign(Y, {
  idle: [stY, P(stY, { dy: -1, n: [26, 120] }), P(stY, { n: [20, 140] }), P(stY, { dy: -1 })],
  walk: [P(stY, { ln: [28, -20], lf: [-22, -12] }), P(stY, { dy: -1, ln: [8, -30], lf: [-6, -26] }), P(stY, { ln: [-12, -12], lf: [24, -22] }), P(stY, { dy: -1, ln: [4, -28], lf: [6, -32] })],
  win: [P(stY, { t: -6, n: [20, 150], f: [160, 20], shout: 1 }), P(stY, { t: -4, n: [20, 150], f: [140, 40], shout: 1, dy: 1 })],
  intro: [P(stY, { n: [18, 152], shout: 1 }), P(stY, { n: [24, 146], f: [100, 40] })],
});
Y.moves = {
  '5L': { s: [P(stY, { n: [50, 80] })], a: [P(stY, { t: 12, n: [92, 0] })], r: [P(stY, { n: [60, 50] })] },
  '5H': { s: [P(stY, { t: -6, f: [-40, 90] })], a: [{ t: 18, n: [40, 90], f: [92, -10], ln: [32, -18], lf: [-30, -2] }], r: [P(stY, { t: 8, f: [60, 30] }), stY] },
  '2L': { s: [Y.crouch], a: [{ t: 10, n: [30, 100], f: [40, 90], ln: [86, 0], lf: [32, -120] }], r: [Y.crouch] },
  '2H': { s: [P(Y.crouch, { f: [-20, 60] })], a: [{ t: -8, n: [40, 110], f: [160, 0], ln: [20, -16], lf: [-16, -4] }], r: [P(stY, { f: [120, 30] }), Y.squat] },
  jL: { s: [Y.jumpUp], a: [P(Y.jumpUp, { t: 34, n: [30, 100], f: [50, 80] })], r: [Y.jumpUp] },
  jH: { s: [P(Y.jumpUp, { n: [170, 0], f: [160, 10] })], a: [P(Y.jumpDn, { t: 24, n: [60, 0], f: [50, 0] })], r: [Y.jumpDn] },
  sp: { s: [P(stY, { t: -8, n: [16, 152], shout: 1 })], a: [{ t: 20, n: [64, 20], f: [-40, 40], ln: [40, -60], lf: [-14, -40], shout: 1 }], r: [P(stY, { n: [40, 80] }), stY] },
  spF: { s: [P(stY, { t: -10, n: [10, 140], f: [-20, 120] })], a: [{ t: 14, n: [88, -6], f: [80, 0], ln: [32, -16], lf: [-32, -2], shout: 1 }], r: [P(stY, { t: 8, n: [70, 20], f: [60, 20] }), stY] },
  spD: { s: [P(Y.squat, { n: [160, 10] })], a: [P(Y.jumpDn, { t: 30, n: [70, 10], f: [80, 0] })], r: [Y.squat] },
  su: { s: [{ t: -10, n: [16, 154], f: [150, 30], ln: [26, -30], lf: [-24, -8], glint: 1, shout: 1 }], a: [{ t: 16, n: [88, 10], f: [-120, 20], ln: [40, -30], lf: [-36, -4], shout: 1 }],
    r: [P(stY, { t: 10, n: [60, 40], shout: 1 }), stY] },
  throw: { s: [P(stY, { t: 14, n: [60, 40], f: [70, 30] })], a: [P(stY, { t: 20, n: [86, 10], f: [80, 14] })], r: [P(stY, { t: 14, n: [60, 40], f: [70, 30] })] },
};

// ── KWAME "KEEL" TETTEH ─────────────────────────────────────────────────────
const kwBody = { thigh: 13, shin: 13, foot: 6, torso: 21, neck: 2, ua: 10, fa: 9, chest: 24, waist: 19,
  r: { thigh: 3.8, shin: 3.2, ua: 3.4, fa: 3.0, hand: 3.4, foot: 2.4 } };
const kwHead = {
  rows: ['...ssssss...', '..sSssssss..', '.sSssssssss.', '.sssssssssss', 'dssssWWsWWs.', 'dsssssKssKs.',
    'dssssssssssn', '.dsWWWsssWWn', '.dWWWWWmmWW.', '..WWWWWWWW..', '...WWWWWW...', '....WWWW....'],
  cols: { s: PAL.skA2, S: PAL.skA3, d: PAL.skA1, W: PAL.white, K: PAL.ink, n: PAL.skA1, m: PAL.skA0 },
};
export function drawKwame(b, Q, H = kwHead) {
  const B = kwBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.skA1);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.skA1);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.skA1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, PAL.wd0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.skA1);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.skA1);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, PAL.wd1);
  const mid = add(J.legN[1], dir(J.shinAngN), 4);
  inkCapsule(b, J.legN[1], mid, R.shin + 0.4, PAL.wd1);
  inkCapsule(b, mid, J.legN[2], R.shin, PAL.skA2, false);
  foot(b, J.legN[2], J.shinAngN, B.foot, R.foot, PAL.skA2);
  // striped sailor singlet
  const p = torsoPoly(b, J, B, PAL.sgl1);
  for (let k = 1; k < 7; k++) { const y = B.torso * k / 7; const a = add(add(J.H, dir(J.td), y), p, -B.waist / 2), c = add(add(J.H, dir(J.td), y), p, B.waist / 2 + k * 0.7); b.capsule(a[0], a[1], c[0], c[1], 0.6, PAL.strp); }
  drawHead(b, H, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.skA2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.skA2);
  if (Q.mallet !== 0) {
    const ang = J.foreAngN + (Q.ma || 0);
    const z = prop(b, J, ang, 13, 1.2, PAL.wd1, 2);
    const pd = dir(ang + 90);
    b.capsule(z[0] - pd[0] * 5, z[1] - pd[1] * 5, z[0] + pd[0] * 5, z[1] + pd[1] * 5, 4.2, PAL.ink);
    b.capsule(z[0] - pd[0] * 5, z[1] - pd[1] * 5, z[0] + pd[0] * 5, z[1] + pd[1] * 5, 3.2, PAL.wd2);
  }
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.skA2);
  return J;
}
const stK = { t: 10, n: [24, 70], f: [46, 84], ln: [20, -24], lf: [-18, -10], ma: 40 };
const K = generic(stK, { k: 0.95 });
Object.assign(K, {
  idle: [stK, P(stK, { dy: -1 })],
  walk: [P(stK, { ln: [26, -20], lf: [-20, -12] }), P(stK, { dy: -1, ln: [8, -28], lf: [-6, -24] }), P(stK, { ln: [-12, -12], lf: [22, -20] }), P(stK, { dy: -1, ln: [4, -24], lf: [6, -28] })],
  block: P(stK, { t: 0, n: [60, 110], f: [70, 100], ma: 90 }),
  win: [P(stK, { t: -4, n: [160, -120], f: [40, 60] }), P(stK, { t: -4, n: [150, -110], f: [170, 0] })],
  intro: [P(stK, { n: [140, 60], ma: 0 }), P(stK, { n: [100, 0], ma: 80 })],
  throwSeq: [P(stK, { t: 12, n: [82, 20], f: [76, 24], mallet: 0 }), P(stK, { t: -18, n: [168, 10], f: [160, 20], mallet: 0 }), P(stK, { t: 34, n: [100, -10], f: [92, 0], mallet: 0 })],
});
K.moves = {
  '5L': { s: [P(stK, { n: [50, 60] })], a: [P(stK, { t: 14, n: [90, 0], ma: 90 })], r: [P(stK, { n: [60, 40] })] },
  '5H': { s: [P(stK, { t: -8, n: [170, 10], ma: 0 }), P(stK, { t: -12, n: [180, 20], ma: 0 })], a: [{ t: 26, n: [96, 0], f: [40, 80], ln: [36, -18], lf: [-34, -2], ma: 0 }],
    r: [P(stK, { t: 16, n: [60, 0], ma: 0 }), stK] },
  '2L': { s: [K.crouch], a: [P(K.crouch, { n: [74, 0], ma: 90 })], r: [K.crouch] },
  '2H': { s: [P(K.crouch, { n: [-60, 40] })], a: [{ t: 30, n: [76, 0], f: [40, 60], ln: [80, -120], lf: [34, -124], ma: 80 }], r: [K.crouch] },
  jL: { s: [K.jumpUp], a: [P(K.jumpUp, { t: 20, ln: [100, -140] })], r: [K.jumpUp] },
  jH: { s: [P(K.jumpUp, { n: [176, 0], ma: 0 })], a: [P(K.jumpDn, { t: 30, n: [60, 0], ma: 0 })], r: [K.jumpDn] },
  sp: { s: [P(stK, { t: -4, n: [10, 40], f: [20, 30], mallet: 0 })], a: [P(stK, { t: 18, n: [86, 0], f: [80, 4], mallet: 0 })], r: [P(stK, { t: 8, n: [60, 30], mallet: 0 }), stK] },
  spF: { s: [P(stK, { t: 0, n: [60, 60], f: [70, 50], mallet: 0 }), P(stK, { t: 6, n: [80, 30], f: [86, 20], mallet: 0 })], a: [P(stK, { t: 24, n: [94, 0], f: [90, 6], mallet: 0 })],
    r: [P(stK, { t: 20, n: [70, 40], f: [66, 40], mallet: 0 }), stK] },
  spD: { s: [P(stK, { t: -14, n: [178, 0], f: [172, 4], ma: 0 }), P(stK, { t: -16, n: [184, 0], f: [176, 4], ma: 0, dy: 1 })], a: [{ t: 40, n: [60, 0], f: [56, 0], ln: [50, -70], lf: [-20, -50], ma: 0 }],
    r: [P(K.squat, { n: [50, 20], ma: 0 }), stK] },
  su: { s: [{ t: -8, n: [120, 10], f: [-110, 20], ln: [30, -40], lf: [-30, -10], glint: 1, mallet: 0 }], a: [P(stK, { t: 26, n: [96, 0], f: [92, 0], mallet: 0 })],
    r: [P(stK, { t: 10, mallet: 0 }), stK] },
  throw: { s: [P(stK, { t: 14, n: [60, 40], f: [70, 30], mallet: 0 })], a: [P(stK, { t: 20, n: [86, 10], f: [80, 14], mallet: 0 })], r: [P(stK, { t: 14, n: [60, 40], f: [70, 30], mallet: 0 })] },
};

// ── AKUA "GREEN THUMB" SARPONG ──────────────────────────────────────────────
const akBody = { thigh: 10, shin: 10, foot: 5, torso: 17, neck: 2, ua: 8, fa: 8, chest: 16, waist: 15,
  r: { thigh: 2.9, shin: 2.3, ua: 2.3, fa: 2.1, hand: 2.2, foot: 2.1 } };
const akHead = {
  rows: ['...gGgGgg...', '..gGgGgGgGg.', '.gGgGgGgGgG.', '.ggggggggg..', '.hsssssssss.', '.ssssOKsOK..',
    '.dsssssssssn', '.dssssssssn.', '..dsssmsss..', '...dssss....'],
  cols: { g: PAL.grn1, G: PAL.grn2, h: PAL.ink2, s: PAL.skB2, O: PAL.gold1, K: PAL.ink, d: PAL.skB1, n: PAL.skB1, m: PAL.skB0 },
};
function drawAkua(b, Q) {
  const B = akBody, J = solve(B, Q), R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, PAL.mag0);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, PAL.skB1);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, PAL.skB1);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh + 0.8, PAL.grn0);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, PAL.skB1);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, PAL.wd0);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh + 0.8, PAL.grn1);
  const knee = add(J.legN[1], dir(J.shinAngN), 2);
  inkCapsule(b, J.legN[1], knee, R.shin + 1, PAL.grn1);
  inkCapsule(b, knee, J.legN[2], R.shin, PAL.skB2, false);
  foot(b, J.legN[2], J.shinAngN, B.foot, R.foot, PAL.wd1);
  const p = torsoPoly(b, J, B, PAL.mag1);
  // apron with a pocket of seed packets
  const ap = [add(J.H, p, B.waist / 2 + 1), add(add(J.H, dir(J.td), 9), p, B.waist / 2), add(add(J.H, dir(J.td), 9), p, -2), add(J.H, p, -3)];
  b.poly(ap, PAL.bone);
  const pk = add(add(J.H, dir(J.td), 4), p, 3); b.put(b.bx(pk[0]), b.by(pk[1]), PAL.grn2); b.put(b.bx(pk[0]) + 1, b.by(pk[1]), PAL.mag2);
  drawHead(b, akHead, J, Q);
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, PAL.mag2);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, PAL.skB2);
  if (Q.hoe !== 0) {
    const ang = J.foreAngN + (Q.ha || 0);
    const z = prop(b, J, ang, 24, 0.9, PAL.wd2, 8);
    const bd = dir(ang + 90);
    b.capsule(z[0], z[1], z[0] + bd[0] * 5, z[1] + bd[1] * 5, 1.6, PAL.ink); b.capsule(z[0], z[1], z[0] + bd[0] * 5, z[1] + bd[1] * 5, 1.0, PAL.grey);
  }
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, PAL.skB2);
  if (Q.hedge) for (let k = 0; k < 4; k++) { const x = J.H[0] + 16 + k * 4, h = 18 + (k % 2) * 14; b.capsule(x, 0, x + 2, h, 1.4, PAL.ink); b.capsule(x, 0, x + 2, h, 0.9, k % 2 ? PAL.grn2 : PAL.grn1); b.put(b.bx(x + 2), b.by(h), PAL.mag2); }
  if (Q.seed) b.disc(J.armN[2][0] + 3, J.armN[2][1] + 2, 1, PAL.soil);
  return J;
}
const stK2 = { t: 14, n: [40, 40], f: [46, 90], ln: [16, -20], lf: [-14, -8], ha: 160 };
const G = generic(stK2);
Object.assign(G, {
  idle: [stK2, P(stK2, { dy: -1 }), P(stK2, { f: [60, 70] }), P(stK2, { dy: -1 })],
  walk: [P(stK2, { ln: [26, -18], lf: [-20, -12] }), P(stK2, { dy: -1, ln: [8, -28], lf: [-6, -24] }), P(stK2, { ln: [-12, -12], lf: [22, -20] }), P(stK2, { dy: -1, ln: [4, -24], lf: [6, -28] })],
  win: [P(stK2, { t: 4, n: [150, -20], f: [140, 20], ha: 0 }), P(stK2, { t: 2, n: [120, 40], f: [150, 10], ha: 0, seed: 1 })],
  intro: [P(stK2, { n: [120, 20], ha: 30, seed: 1 }), P(stK2, { n: [90, 30], ha: 60 })],
  throwSeq: [P(stK2, { t: 12, n: [82, 20], f: [76, 24], hoe: 0 }), P(stK2, { t: -16, n: [150, 20], f: [140, 30], hoe: 0 }), P(stK2, { t: 30, n: [100, -10], f: [90, 0], hoe: 0 })],
});
G.moves = {
  '5L': { s: [P(stK2, { n: [60, 40], seed: 1 })], a: [P(stK2, { t: 16, n: [88, 0], ha: 150 })], r: [stK2] },
  '5H': { s: [P(stK2, { t: -6, n: [150, 20], ha: 0 }), P(stK2, { t: -8, n: [170, 10], ha: 0 })], a: [{ t: 20, n: [96, -10], f: [60, 30], ln: [32, -16], lf: [-30, -2], ha: 40 }],
    r: [P(stK2, { t: 14, n: [70, 0], ha: 60 }), stK2] },
  '2L': { s: [G.crouch], a: [P(G.crouch, { n: [76, 0], ha: 90 })], r: [G.crouch] },
  '2H': { s: [P(G.crouch, { n: [-30, 60], ha: 40 })], a: [{ t: 30, n: [86, 0], f: [50, 40], ln: [80, -120], lf: [34, -124], ha: 60 }], r: [G.crouch] },
  jL: { s: [G.jumpUp], a: [P(G.jumpUp, { t: 20, n: [60, 40] })], r: [G.jumpUp] },
  jH: { s: [P(G.jumpUp, { n: [160, 10] })], a: [P(G.jumpDn, { t: 22, n: [80, -10], ha: 30 })], r: [G.jumpDn] },
  sp: { s: [P(G.crouch, { n: [10, 60], seed: 1, hoe: 0 })], a: [P(G.crouch, { t: 26, n: [80, 0], seed: 1, hoe: 0 })], r: [P(G.crouch, { hoe: 0 }), stK2] },
  spF: { s: [P(stK2, { t: -6, n: [-40, 120], hoe: 0, seed: 1 })], a: [P(stK2, { t: 16, n: [110, -10], hoe: 0 })], r: [P(stK2, { t: 8, n: [70, 20], hoe: 0 }), stK2] },
  spD: { s: [P(G.crouch, { n: [20, 120], f: [30, 110], hoe: 0 })], a: [P(stK2, { t: -4, n: [140, 10], f: [130, 20], hoe: 0, hedge: 1 })], r: [P(stK2, { hoe: 0, hedge: 1 }), stK2] },
  su: { s: [{ t: -8, n: [172, 0], f: [164, 10], ln: [22, -26], lf: [-22, -8], ha: 0, glint: 1 }], a: [{ t: 34, n: [80, 0], f: [70, 10], ln: [40, -50], lf: [-24, -40], ha: 0, hedge: 1 }],
    r: [P(G.crouch, { ha: 60 }), stK2] },
  throw: { s: [P(stK2, { t: 14, n: [60, 40], f: [70, 30], hoe: 0 })], a: [P(stK2, { t: 20, n: [86, 10], f: [80, 14], hoe: 0 })], r: [P(stK2, { t: 14, n: [60, 40], f: [70, 30], hoe: 0 })] },
};

// follow-ups
E.moves.spF2 = { s: [P(stE, { t: -4, n: [60, 40], spark: 1 })], a: [{ t: 22, n: [96, -4], f: [30, 90], ln: [36, -16], lf: [-34, -2], arc: 1 }, { t: 18, n: [86, 6], f: [40, 80], ln: [34, -18], lf: [-32, -2], arc: 1 }], r: [P(stE, { t: 6, n: [50, 40], spark: 1 }), stE], spin: 1 };
Y.moves.spF2 = { s: [P(stY, { t: -12, n: [16, 152], f: [-30, 120], shout: 1 })], a: [{ t: 18, n: [92, -4], f: [84, 0], ln: [34, -16], lf: [-34, -2], shout: 1 }, { t: 12, n: [100, 10], f: [96, 10], ln: [30, -16], lf: [-30, -2], shout: 1 }], r: [P(stY, { t: 6, shout: 1 }), stY], spin: 1 };
K.moves.spD2 = { s: [K.moves['5H'].s[1]], a: [P(K.moves['5H'].a[0], { t: 32, n: [100, 0] })], r: K.moves['5H'].r };
G.moves.spD2 = { s: [P(G.crouch, { n: [100, 20], hoe: 0, hedge: 1 })], a: [P(G.crouch, { t: 30, n: [80, 0], f: [70, 0], hoe: 0, hedge: 1 })], r: [P(G.crouch, { hoe: 0 }), stK2] };
export const EFUA = { id: 'efua', draw: drawEfua, poses: E };
export const YAW = { id: 'yaw', draw: drawYaw, poses: Y };
export const KWAME = { id: 'kwame', draw: drawKwame, poses: K };
export const AKUA = { id: 'akua', draw: drawAkua, poses: G };
