// Character sprite engine: picks a key pose from simulation state, bakes it
// once into crisp pixels (ink outline + rim light) and caches it. The cast
// itself — bodies, heads, clothing, props and key poses — lives in ./cast/.
import { PixBuf } from './pixbuf.js';
import { PAL, ALT } from './palette.js';
import { S, FD } from '../sim/sim.js';
import { ATO, ADJOA } from './cast/ato_adjoa.js';
import { EFUA, YAW, KWAME, AKUA } from './cast/newcast.js';
import { ESI, KOFI } from './cast/harbour.js';
import { NAA, KWESI } from './cast/exclusive.js';

const SZ = 128, OX = 64, OY = 110;
const CAST = Object.fromEntries([ATO, ADJOA, EFUA, YAW, KWAME, AKUA, ESI, KOFI, NAA, KWESI].map((c) => [c.id, c]));

const LIGHT = {
  [PAL.red2]: PAL.red3, [PAL.red1]: PAL.red2, [PAL.char1]: PAL.char2, [PAL.char2]: PAL.grey, [PAL.skA2]: PAL.skA3, [PAL.skA1]: PAL.skA2,
  [PAL.teal1]: PAL.teal2, [PAL.teal2]: PAL.teal3, [PAL.skB2]: PAL.skB3, [PAL.skB1]: PAL.skB2, [PAL.olv1]: PAL.olv2, [PAL.olv0]: PAL.olv1,
  [PAL.yel1]: PAL.yel2, [PAL.gold1]: PAL.gold2, [PAL.bone]: PAL.white, [PAL.org1]: PAL.yel1, [PAL.teal0]: PAL.teal1,
  [PAL.nav1]: PAL.nav2, [PAL.nav0]: PAL.nav1, [PAL.hv1]: PAL.hv2, [PAL.skC2]: PAL.skC3, [PAL.skC1]: PAL.skC2,
  [PAL.pur1]: PAL.pur2, [PAL.pur2]: PAL.pur3, [PAL.pur0]: PAL.pur1, [PAL.kh1]: PAL.kh2, [PAL.kh0]: PAL.kh1, [PAL.skD2]: PAL.skD3, [PAL.skD1]: PAL.skD2,
  [PAL.sgl1]: PAL.white, [PAL.wd1]: PAL.wd2, [PAL.wd2]: PAL.wd3, [PAL.wd0]: PAL.wd1,
  [PAL.es1]: PAL.es2, [PAL.es2]: PAL.es3, [PAL.dn0]: PAL.dn1, [PAL.dn1]: PAL.dn2, [PAL.kf0]: PAL.kf1, [PAL.kf1]: PAL.kf2, [PAL.kf2]: PAL.kf3, [PAL.brs1]: PAL.brs2,
  [PAL.grn1]: PAL.grn2, [PAL.grn2]: PAL.grn3, [PAL.grn0]: PAL.grn1, [PAL.mag1]: PAL.mag2, [PAL.mag0]: PAL.mag1,
};

// Returns [key, pose]. `key` names the baked frame for caching.
export function poseFor(f, frame, ctx = {}) {
  const id = FD[f.ch].id, Q = CAST[id].poses;
  const pick = (name, list, idx) => [name + idx, list[idx % list.length]];
  if (ctx.intro && Q.intro && (f.st === S.IDLE)) return pick('intro', Q.intro, (frame >> 4) & 1);
  // cinematic Super lock: attacker flurries through its own attack poses, defender reels
  if (ctx.cineT !== undefined) {
    if (ctx.cineRole === 'a') {
      const seq = [['m' + 'su' + 'a0', Q.moves.su.a[0]], ['m5La0', Q.moves['5L'].a[0]], ['m5Ha0', Q.moves['5H'].a[0]], ['m2Ha0', Q.moves['2H'].a[0]], ['mspFa0', Q.moves.spF.a[0]]];
      return seq[(ctx.cineT >> 3) % seq.length];
    }
    return ((ctx.cineT >> 2) & 1) ? ['hit1', Q.hit1] : ['hit2', Q.hit2];
  }
  switch (f.st) {
    case S.IDLE: if (f.grd) return ['block', Q.block]; return pick('idle', Q.idle, (frame >> 3) % Q.idle.length);
    case S.WALKF: return pick('walk', Q.walk, ((f.sf / 7) | 0) & 3);
    case S.WALKB: return pick('walk', Q.walk, 3 - (((f.sf / 8) | 0) & 3));
    case S.CROUCH: return f.grd ? ['blockC', Q.blockC] : ['crouch', Q.crouch];
    case S.JSQUAT: case S.LAND: return ['squat', Q.squat];
    case S.AIR: return f.vy > 80 ? ['jumpUp', Q.jumpUp] : f.vy < -120 ? ['jumpDn', Q.jumpDn] : ['jumpUp', Q.jumpUp];
    case S.DASH: return ['dash', Q.dash];
    case S.BDASH: return ['bdash', Q.bdash];
    case S.BLOCKSTUN: case S.TECH: return f.cr ? ['blockC', Q.blockC] : ['block', Q.block];
    case S.HITSTUN: if (f.snared) return ['snared', Q.snared]; return f.cr ? ['hitC', Q.hitC] : f.sf < 8 ? ['hit1', Q.hit1] : ['hit2', Q.hit2];
    case S.AIRHIT: return ['airhit', Q.airhit];
    case S.KD: case S.KO: return ['down', Q.down];
    case S.GETUP: return f.sf < 10 ? ['getup', Q.getup] : ['squat', Q.squat];
    case S.THROWN: return ['thrown', Q.thrown];
    case S.THROW: { const g = f.grabMv ? FD[f.ch].moves[f.grabMv].grab : null, tot = g ? g.total : 42; const i = f.sf < tot * 0.3 ? 0 : f.sf < tot * 0.6 ? 1 : 2; return pick('throwSeq', Q.throwSeq, i); }
    case S.WIN: return pick('win', Q.win, (frame >> 4) & 1);
    case S.ATTACK: {
      const m = FD[f.ch].moves[f.mv], an = Q.moves[f.mv];
      if (!m || !an) return ['stance', Q.stance];
      const mf = f.mf;
      if (mf <= m.startup || !m.active) {
        if (!an.s.length) return ['m' + f.mv + 'a0', an.a[0]];
        const i = Math.max(0, Math.min(an.s.length - 1, ((mf - 1) * an.s.length / Math.max(1, m.startup)) | 0));
        return ['m' + f.mv + 's' + i, an.s[i]];
      }
      if (mf <= m.startup + m.active) {
        const i = an.spin ? ((mf - m.startup - 1) / 3 | 0) % an.a.length : 0;
        return ['m' + f.mv + 'a' + i, an.a[i]];
      }
      const rr = mf - m.startup - m.active;
      const i = Math.max(0, Math.min(an.r.length - 1, ((rr - 1) * an.r.length / Math.max(1, m.recovery)) | 0));
      return ['m' + f.mv + 'r' + i, an.r[i]];
    }
    default: return ['stance', Q.stance];
  }
}

const cache = new Map();
function bake(id, key, pose, variant) {
  const ck = id + ':' + key + ':' + variant;
  let c = cache.get(ck);
  if (c) return c;
  const b = new PixBuf(SZ, SZ, OX, OY);
  CAST[id].draw(b, pose);
  b.outline(PAL.ink);
  b.rim(LIGHT, PAL.ink);
  if (variant === 'w') c = b.toCanvas(PAL.white);
  // fighters built on another's rig carry a colour remap (CAST[id].remap)
  else if (variant === 'alt') c = b.toCanvas(null, { ...(CAST[id].remap || {}), ...(ALT[id] || {}) });
  else c = b.toCanvas(null, CAST[id].remap || null);
  cache.set(ck, c);
  return c;
}

// Draw a fighter. x,y = feet position on the 320×180 canvas.
export function drawFighter(ctx, f, x, y, frame, opts = {}) {
  const id = FD[f.ch].id;
  const [key, pose] = poseFor(f, frame, opts);
  const img = bake(id, key, pose, opts.flash ? 'w' : opts.alt ? 'alt' : '');
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (f.face < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, -OX, -OY);
  ctx.restore();
  return pose;
}

// Bake every frame for the given fighters (avoids hitches the first time a move is used).
export function prebake(ids = Object.keys(CAST)) {
  let n = 0;
  for (const id of ids) for (const { key, pose } of framesOf(id)) { bake(id, key, pose, ''); n++; }
  return n;
}
function framesOf(id) {
  const Q = CAST[id].poses, out = [];
  for (const [k, v] of Object.entries(Q)) {
    if (k === 'moves') continue;
    if (Array.isArray(v)) v.forEach((p, i) => out.push({ key: k + i, pose: p }));
    else if (v && v.t !== undefined) out.push({ key: k, pose: v });
  }
  for (const [mk, an] of Object.entries(Q.moves)) for (const ph of ['s', 'a', 'r']) an[ph].forEach((p, i) => out.push({ key: 'm' + mk + ph + i, pose: p }));
  return out;
}
// Sprite sheet of every pose (tools/sheet.html exports these as PNG).
export function sheet(id) { return framesOf(id).map(({ key, pose }) => ({ key, img: bake(id, key, pose, '') })); }
export const CAST_IDS = Object.keys(CAST);
export const SPRITE_ORIGIN = { x: OX, y: OY, size: SZ };
