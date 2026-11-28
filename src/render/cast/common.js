// Shared skeleton, drawing helpers and a generic pose library for the cast.
// Pose fields (degrees; 0 = straight down, +90 = forward, 180 = up):
//   t torso lean (+fwd)   n/f near/far arm [shoulder, elbow-bend]
//   ln/lf near/far leg [hip, knee-bend]   dy hip offset   hy fixed hip height   hx hip shift
//   hd head offset   prop: per-character prop state (e.g. weapon raised)
import { PAL } from '../palette.js';

const D2R = Math.PI / 180;
export const dir = (deg) => [Math.sin(deg * D2R), -Math.cos(deg * D2R)];
export const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
export const P = (base, o) => ({ ...base, ...o });

export function solve(B, Q) {
  const legRel = (l) => { const k = dir(l[0]); const kn = [k[0] * B.thigh, k[1] * B.thigh]; const a = add(kn, dir(l[0] + l[1]), B.shin); return [kn, a]; };
  const [knN, anN] = legRel(Q.ln), [knF, anF] = legRel(Q.lf);
  let hipY = Q.hy !== undefined ? Q.hy : 2 - Math.min(anN[1], anF[1]);
  hipY += Q.dy || 0;
  const H = [Q.hx || 0, hipY];
  const td = 180 - Q.t;
  const Sh = add(H, dir(td), B.torso);
  const N = add(Sh, dir(180 - Q.t * 0.6), B.neck);
  const shN = add(Sh, dir(td), -2), shF = [shN[0] - 1, shN[1]];
  const arm = (sh, a) => { const e = add(sh, dir(a[0]), B.ua); const h = add(e, dir(a[0] + a[1]), B.fa); return [e, h]; };
  const [elN, hdN] = arm(shN, Q.n), [elF, hdF] = arm(shF, Q.f);
  const leg = (kn, an, off) => [[H[0] + off, H[1]], [H[0] + kn[0] + off, H[1] + kn[1]], [H[0] + an[0] + off, H[1] + an[1]]];
  return {
    H, Sh, N, td,
    legN: leg(knN, anN, 1), legF: leg(knF, anF, -1), shinAngN: Q.ln[0] + Q.ln[1], shinAngF: Q.lf[0] + Q.lf[1],
    armN: [shN, elN, hdN], armF: [shF, elF, hdF], foreAngN: Q.n[0] + Q.n[1], foreAngF: Q.f[0] + Q.f[1],
  };
}
export function inkCapsule(b, a, c, r, col, ink = true) { if (ink) b.capsule(a[0], a[1], c[0], c[1], r + 1, PAL.ink); b.capsule(a[0], a[1], c[0], c[1], r, col); }
export function torsoPoly(b, J, B, col, bellyCol, belly = 4) {
  const p = dir(J.td - 90);
  const hf = add(J.H, p, B.waist / 2), hb = add(J.H, p, -B.waist / 2);
  const sf = add(J.Sh, p, B.chest / 2), sb = add(J.Sh, p, -B.chest / 2);
  b.poly([hf, sf, sb, hb], col);
  if (bellyCol) { const mid = add(add(J.H, dir(J.td), B.torso * 0.35), p, B.waist / 2 - 1); b.disc(mid[0], mid[1], belly, bellyCol); }
  return p;
}
export function foot(b, ankle, shinAng, len, r, col, ink = true) {
  const fd = dir(shinAng + 90);
  const toe = add(ankle, fd, len);
  inkCapsule(b, [ankle[0] - fd[0], ankle[1] - fd[1]], toe, r, col, ink);
  return toe;
}
export function drawHead(b, hd, J, Q) {
  const rot = Math.round((J.td - 180) / 90);
  const hh = hd.rows.length;
  const c = add(J.N, dir(J.td), hh / 2 - 1 + (Q.hd || 0));
  b.map(hd.rows, hd.cols, b.bx(c[0] + (rot % 2 ? 0 : 1)), b.by(c[1]), rot);
}
// simple limb set: far arm, far leg, near leg (with colours) — torso/head/near arm are per character
export function limbs(b, J, B, c) {
  const R = B.r;
  inkCapsule(b, J.armF[0], J.armF[1], R.ua, c.armF);
  inkCapsule(b, J.armF[1], J.armF[2], R.fa, c.foreF || c.armF);
  inkCapsule(b, J.armF[2], J.armF[2], R.hand, c.handF);
  inkCapsule(b, J.legF[0], J.legF[1], R.thigh, c.thighF);
  inkCapsule(b, J.legF[1], J.legF[2], R.shin, c.shinF);
  foot(b, J.legF[2], J.shinAngF, B.foot, R.foot, c.footF);
  inkCapsule(b, J.legN[0], J.legN[1], R.thigh, c.thighN);
  inkCapsule(b, J.legN[1], J.legN[2], R.shin, c.shinN);
  return foot(b, J.legN[2], J.shinAngN, B.foot, R.foot, c.footN);
}
export function nearArm(b, J, B, c) {
  const R = B.r;
  inkCapsule(b, J.armN[0], J.armN[1], R.ua, c.armN);
  inkCapsule(b, J.armN[1], J.armN[2], R.fa, c.foreN || c.armN);
  inkCapsule(b, J.armN[2], J.armN[2], R.hand, c.handN);
}
// a straight prop (tool handle) gripped at the near hand, pointing along `ang`
export function prop(b, J, ang, len, r, col, back = 0) {
  const d = dir(ang), h = J.armN[2];
  const a = add(h, d, -back), z = add(h, d, len);
  inkCapsule(b, a, z, r, col);
  return z;
}

// ── generic poses (shared timing language for every fighter) ───────────────
export function generic(stance, opts = {}) {
  const k = opts.k || 1; // knee depth multiplier for heavier builds
  return {
    stance,
    crouch: { t: 24, n: [22, 120], f: [45, 104], ln: [78, -118 * k], lf: [32, -122 * k] },
    squat: { t: 16, n: [22, 118], f: [42, 100], ln: [52, -84], lf: [8, -82] },
    jumpUp: { t: 6, n: [34, 106], f: [62, 88], ln: [74, -116], lf: [42, -120] },
    jumpDn: { t: 4, n: [26, 110], f: [55, 94], ln: [32, -44], lf: [-12, -30] },
    dash: { t: 28, n: [10, 112], f: [64, 80], ln: [50, -34], lf: [-38, -8] },
    bdash: { t: -10, n: [22, 120], f: [42, 108], ln: [8, -22], lf: [-32, -26] },
    block: P(stance, { t: -1, n: [38, 132], f: [48, 128], hd: -1 }),
    blockC: { t: 14, n: [38, 132], f: [48, 128], ln: [78, -118 * k], lf: [32, -122 * k] },
    hit1: P(stance, { t: -20, hd: -1, n: [-28, 52], f: [2, 62] }),
    hit2: P(stance, { t: -9, n: [2, 90], f: [26, 80] }),
    hitC: { t: 6, n: [0, 80], f: [20, 70], ln: [78, -118 * k], lf: [32, -122 * k] },
    snared: P(stance, { t: -4, n: [60, 40], f: [80, 30], ln: [6, -4], lf: [-6, -2], dy: -2 }),
    airhit: { t: -58, n: [-104, 30], f: [-76, 20], ln: [60, -30], lf: [40, -52] },
    down: { t: -95, hy: 4, n: [-160, 10], f: [-142, 18], ln: [88, -4], lf: [83, -12] },
    getup: { t: 32, n: [62, 40], f: [40, 40], ln: [82, -132], lf: [58, -140] },
    thrown: P(stance, { t: -32, dy: 5, n: [62, 30], f: [82, 18] }),
    throwSeq: [P(stance, { t: 12, n: [82, 20], f: [76, 24] }), P(stance, { t: -16, n: [150, 20], f: [140, 30] }), P(stance, { t: 30, n: [100, -10], f: [90, 0] })],
  };
}
