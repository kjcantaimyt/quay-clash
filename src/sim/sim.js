// Deterministic fighting-game simulation.
// Rules: integer math only, no Math.random, no Date, no floats in state, no
// rendering or audio. The whole state — fighters, meter, stored powers,
// projectiles, nodes, traps and barriers — is plain JSON so it can be saved,
// restored, hashed and sent over the wire. step() appends presentation
// events to an `events` array that is NOT part of the state.

import { FIGHTERS, RULES } from '../data/fighters.js';

export const SUB = 100; // sub-pixels per pixel
// Input bits — keyboard, gamepad and touch all map to these before sending.
export const BTN = { U: 1, D: 2, L: 4, R: 8, LA: 16, HA: 32, SP: 64, GD: 128, TH: 256, SU: 512 };
export const PH = { INTRO: 0, FIGHT: 1, ROUNDEND: 2, MATCHEND: 3 };
export const S = {
  IDLE: 0, WALKF: 1, WALKB: 2, CROUCH: 3, JSQUAT: 4, AIR: 5, LAND: 6, ATTACK: 7,
  HITSTUN: 8, BLOCKSTUN: 9, AIRHIT: 10, KD: 11, GETUP: 12, THROW: 13, THROWN: 14,
  DASH: 15, BDASH: 16, KO: 17, WIN: 18, TECH: 19,
};
export const STATE_NAMES = Object.fromEntries(Object.entries(S).map(([k, v]) => [v, k]));
export const SPECIALS = ['sp', 'spF', 'spD'];

const W = RULES.stageWidth * SUB;
const ROUND_FRAMES = RULES.roundSeconds * 60;
const INTRO_FRAMES = 96, INTRO_FIRST = 200; // round 1 adds time for both fighters' intro lines
export const introLength = (s) => (s.round === 1 && !s.training ? INTRO_FIRST : INTRO_FRAMES);
const NEUTRAL = new Set([S.IDLE, S.WALKF, S.WALKB, S.CROUCH]);
const r = (v) => Math.round(v * SUB);

// ── compile fighter data into integer form ──────────────────────────────────
function cbox(b) { return b ? { x: r(b.x), y: r(b.y), w: r(b.w), h: r(b.h) } : null; }
function cpush(p) { return p ? [r(p[0]), r(p[1])] : [0, 0]; }
function compileProj(p) {
  if (!p) return null;
  return { ...p, x: r(p.x), y: r(p.y), w: r(p.w), h: r(p.h), vx: r(p.vx || 0), vy: r(p.vy || 0), g: r(p.g || 0),
    push: cpush(p.push), launch: p.launch ? r(p.launch) : 0, cine: p.cine ? { ...p.cine, launch: r(p.cine.launch || 6) } : null };
}
function compileMove(key, m) {
  const total = m.startup + (m.active || 0) + (m.recovery || 0);
  return {
    ...m, key, total,
    hb: cbox(m.hb), hx: cbox(m.hx),
    push: cpush(m.push),
    launch: m.launch ? r(m.launch) : 0,
    vel: (m.vel || []).map((v) => ({ f: v.f, vx: v.vx !== undefined ? r(v.vx) : undefined, vy: v.vy !== undefined ? r(v.vy) : undefined })),
    proj: compileProj(m.proj),
    cancel: m.cancel || [],
    impact: m.impact ? { ...m.impact, launchPerCharge: r(m.impact.launchPerCharge) } : null,
    updraft: m.updraft ? { vy: r(m.updraft.vy), vx: r(m.updraft.vx) } : null,
    burst: m.burst ? { vx: r(m.burst.vx), vy: r(m.burst.vy), up: r(m.burst.up), land: m.burst.land } : null,
    node: m.node ? { x: r(m.node.x) } : null,
    detonate: m.detonate ? { ...m.detonate, w: r(m.detonate.w), h: r(m.detonate.h), launch: r(m.detonate.launch || 0), push: [r(2), r(3)], hitstop: 14, heavy: 2, level: 'mid' } : null,
    column: m.column ? { ...m.column, w: r(m.column.w), h: r(m.column.h), push: cpush(m.column.push), launch: r(m.column.launch || 0) } : null,
    barrier: m.barrier ? { ...m.barrier, x: r(m.barrier.x), w: r(m.barrier.w), h: r(m.barrier.h) } : null,
    trap: m.trap ? { ...m.trap, x: r(m.trap.x), w: r(m.trap.w) } : null,
    grab: m.grab ? { ...m.grab, range: r(m.grab.range) } : null,
    follow: m.follow || null, rehit: m.rehit || null,
    cine: m.cine ? { ...m.cine, launch: r(m.cine.launch || 6) } : null,
  };
}
export const FD = FIGHTERS.map((f) => ({
  ...f,
  walkF: r(f.walkF), walkB: r(f.walkB), jumpV: r(f.jumpV), jumpVx: r(f.jumpVx), grav: r(f.grav),
  halfW: r(f.pushW / 2), pushH: r(f.height - 6),
  dashF: { ...f.dashF, v: f.dashF.v.map(r) }, dashB: { ...f.dashB, v: f.dashB.v.map(r) },
  throwRange: r(f.throwRange),
  hurt: { stand: f.hurt.stand.map(cbox), crouch: f.hurt.crouch.map(cbox), air: f.hurt.air.map(cbox) },
  moves: Object.fromEntries(Object.entries(f.moves).map(([k, m]) => [k, compileMove(k, m)])),
}));
const NODE = { ...RULES.node, range: r(RULES.node.range), w: r(RULES.node.w), h: r(RULES.node.h), zapW: r(RULES.node.zapW), zapH: r(RULES.node.zapH),
  zap: { ...RULES.node.zap, push: cpush(RULES.node.zap.push) } };

// ── state construction ──────────────────────────────────────────────────────
function mkFighter(ch, x, face, meter = 0, hpPct = 100) {
  const maxHp = Math.max(1, (FD[ch].hp * hpPct / 100) | 0);
  return {
    ch, x, y: 0, vx: 0, vy: 0, pv: 0, face, hp: maxHp, maxHp,
    st: S.IDLE, sf: 0, mv: '', mf: 0, mHit: 0, hitDone: 0, cancelT: 0, airUsed: 0,
    stun: 0, cr: 0, jdir: 0, juggle: 0, kdLand: 0, landLag: 0, combo: 0, comboDmg: 0,
    inv: 0, pinv: 0, tinv: 0, hist: new Array(16).fill(0), prev: 0, dir: 5, grd: 0,
    bufL: 0, bufH: 0, bufS: 0, bufT: 0, bufU: 0, tapF: 0, tapB: 0, dashReq: 0, bdir: 5, px: x, ll: 0, throwBack: 0, grabMv: '',
    ko: 0, meter, supers: 0, chg: 0, relChg: 0, wind: 0, snared: 0, specials: 0,
  };
}

export function createMatch(cfg = {}) {
  const chars = cfg.chars || [0, 1];
  const s = {
    frame: 0, phase: cfg.training ? PH.FIGHT : PH.INTRO, phaseT: 0, round: 1, stage: cfg.stage | 0,
    roundFrames: (cfg.roundSeconds || RULES.roundSeconds) * 60, timer: ROUND_FRAMES, wins: [0, 0], hitstop: 0,
    superFreeze: 0, superP: -1, roundWinner: -1, matchWinner: -1,
    training: cfg.training ? 1 : 0, infMeter: cfg.infMeter ? 1 : 0, chars: chars.slice(), p: [], proj: [], obj: [], seq: 0,
    winsNeeded: cfg.winsNeeded || RULES.winsNeeded, hpPct: cfg.hpPct || 100, cine: null,
  };
  resetRound(s);
  if (cfg.hpStart) cfg.hpStart.forEach((h, i) => { if (h) s.p[i].hp = Math.min(s.p[i].maxHp, h); });
  return s;
}

export function resetRound(s, opts = {}) {
  const cx = opts.cx !== undefined ? opts.cx : W / 2;
  const gap = opts.gap !== undefined ? opts.gap : r(120);
  const m0 = s.p[0] ? s.p[0].meter : 0, m1 = s.p[1] ? s.p[1].meter : 0; // meter carries between rounds
  s.p = [mkFighter(s.chars[0], cx - gap / 2, 1, m0, s.hpPct || 100), mkFighter(s.chars[1], cx + gap / 2, -1, m1, s.hpPct || 100)];
  s.cine = null;
  for (const f of s.p) f.x = clamp(f.x, FD[f.ch].halfW, W - FD[f.ch].halfW);
  s.proj = []; s.obj = [];
  s.timer = s.roundFrames || ROUND_FRAMES;
  s.hitstop = 0; s.superFreeze = 0; s.superP = -1;
  s.roundWinner = -1;
}

// ── helpers ─────────────────────────────────────────────────────────────────
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
export function dirOf(raw, face) {
  const x = (raw & BTN.R ? 1 : 0) - (raw & BTN.L ? 1 : 0);
  const y = (raw & BTN.U ? 1 : 0) - (raw & BTN.D ? 1 : 0);
  return 5 + x * face + y * 3;
}
const isDown = (d) => d === 1 || d === 2 || d === 3;
const isBack = (d) => d === 1 || d === 4 || d === 7;
const isUp = (d) => d === 7 || d === 8 || d === 9;
const isFwd = (d) => d === 6 || d === 9;
function grounded(f) { return f.y <= 0 && f.st !== S.AIR && f.st !== S.AIRHIT && !(f.st === S.ATTACK && f.y > 0); }
export function moveOf(f) { return f.mv ? FD[f.ch].moves[f.mv] : null; }
const isSpecial = (k) => k === 'sp' || k === 'spF' || k === 'spD';
function gainMeter(f, amt) { f.meter = Math.min(RULES.meterMax, f.meter + (amt | 0)); }

function startMove(s, f, key, ev, i) {
  const m = FD[f.ch].moves[key];
  f.st = S.ATTACK; f.mv = key; f.mf = 0; f.mHit = 0; f.hitDone = 0; f.cancelT = 0;
  f.cr = m.crouch ? 1 : 0;
  if (!m.air) f.vx = 0;
  if (m.air && !m.burst) f.airUsed = 1;
  if (key === 'throw') f.throwBack = isBack(f.dir) ? 1 : 0;
  if (m.impact) { f.relChg = f.chg; f.chg = 0; }
  if (m.burst) { f.wind = 1; f.ll = m.burst.land; }
  if (isSpecial(key) || key === 'jS') { f.specials++; gainMeter(f, RULES.meterOnSpecial); }
  if (m.super) {
    f.meter -= m.cost || RULES.meterMax;
    f.supers++;
    s.superFreeze = RULES.superFreeze; s.superP = i;
    ev.push({ t: 'super', p: i, n: f.supers, ch: f.ch, key: `super:${i}:${f.supers}:${s.round}` });
  }
  ev.push({ t: 'move', p: i, mv: key, heavy: m.heavy || 0, sp: isSpecial(key) ? 1 : 0, ch: f.ch });
}

// ── per-frame input bookkeeping ─────────────────────────────────────────────
function updateInput(f, raw, frozen) {
  f.hist.pop(); f.hist.unshift(raw);
  const pressed = raw & ~f.prev;
  if (!frozen) { if (f.bufL) f.bufL--; if (f.bufH) f.bufH--; if (f.bufS) f.bufS--; if (f.bufT) f.bufT--; if (f.bufU) f.bufU--; }
  const B = RULES.inputBuffer;
  if (pressed & BTN.LA) f.bufL = B;
  if (pressed & BTN.HA) f.bufH = B;
  if (pressed & BTN.SP) f.bufS = B;
  if (pressed & BTN.TH) f.bufT = B;
  if (pressed & BTN.SU) f.bufU = B;
  const d = dirOf(raw, f.face), pd = dirOf(f.prev, f.face);
  if (pressed & (BTN.LA | BTN.HA | BTN.SP | BTN.TH | BTN.SU)) f.bdir = d;
  if (!frozen) { if (f.tapF) f.tapF--; if (f.tapB) f.tapB--; }
  f.dashReq = 0;
  if (d === 6 && pd !== 6) { if (f.tapF) { f.dashReq = 1; f.tapF = 0; } else f.tapF = RULES.dashWindow; }
  if (d === 4 && pd !== 4) { if (f.tapB) { f.dashReq = -1; f.tapB = 0; } else f.tapB = RULES.dashWindow; }
  f.dir = d; f.prev = raw;
}

// Choose an attack from buffered buttons. Returns move key or ''.
function wantedAttack(f, air) {
  const L = f.bufL > 0, H = f.bufH > 0, SP = f.bufS > 0, T = f.bufT > 0, U = f.bufU > 0;
  const mv = FD[f.ch].moves;
  if (air) {
    if (SP && mv.jS) return 'jS';
    if (H) return 'jH'; if (L) return 'jL'; return '';
  }
  if (U && mv.su && f.meter >= (mv.su.cost || RULES.meterMax)) return 'su';
  if (T || (L && H)) return 'throw';
  if (SP) { const d = f.bdir; return isDown(d) ? 'spD' : isFwd(d) ? 'spF' : 'sp'; }
  const down = isDown(f.bdir);
  if (H) return down ? '2H' : '5H';
  if (L) return down ? '2L' : '5L';
  return '';
}
function consume(f, key) {
  if (key === 'throw') { f.bufT = 0; f.bufL = 0; f.bufH = 0; return; }
  if (key === 'su') { f.bufU = 0; return; }
  if (isSpecial(key) || key === 'jS') { f.bufS = 0; return; }
  if (key.endsWith('H')) f.bufH = 0; else f.bufL = 0;
}
function canStart(s, f, i, key) {
  const m = FD[f.ch].moves[key];
  if (!m) return false;
  if (m.proj && !m.super && s.proj.some((p) => p.owner === i && p.mv === key)) return false;
  if (m.barrier && s.obj.some((o) => o.owner === i && o.k === 'barrier')) return false;
  if (m.super && f.meter < (m.cost || RULES.meterMax)) return false;
  if (m.burst && f.wind) return false;
  return true;
}

// ── neutral (actionable) ground logic ───────────────────────────────────────
function neutral(s, f, o, i, ev) {
  const fd = FD[f.ch];
  const key = wantedAttack(f, false);
  if (key && canStart(s, f, i, key)) { consume(f, key); startMove(s, f, key, ev, i); return; }
  f.grd = (f.hist[0] & BTN.GD) ? 1 : 0;
  if (f.grd) { f.vx = 0; f.cr = isDown(f.dir) ? 1 : 0; f.st = f.cr ? S.CROUCH : S.IDLE; return; }
  if (isUp(f.dir)) {
    f.st = S.JSQUAT; f.sf = 0; f.jdir = f.dir === 9 ? 1 : f.dir === 7 ? -1 : 0; f.vx = 0; f.cr = 0; return;
  }
  if (f.dashReq) {
    f.st = f.dashReq > 0 ? S.DASH : S.BDASH; f.sf = 0; f.cr = 0;
    ev.push({ t: 'dash', p: i, back: f.dashReq < 0 ? 1 : 0 }); return;
  }
  if (isDown(f.dir)) { f.st = S.CROUCH; f.vx = 0; f.cr = 1; return; }
  f.cr = 0;
  if (f.dir === 6) { f.st = S.WALKF; f.vx = fd.walkF * f.face; return; }
  if (f.dir === 4) { f.st = S.WALKB; f.vx = -fd.walkB * f.face; return; }
  f.st = S.IDLE; f.vx = 0;
}

function faceOpponent(f, o) { const d = o.x - f.x; if (d !== 0) f.face = d > 0 ? 1 : -1; }

function stepFighter(s, i, ev) {
  const f = s.p[i], o = s.p[1 - i], fd = FD[f.ch];
  f.sf++;
  f.inv = 0; f.pinv = 0;
  if (f.tinv) f.tinv--;
  if (f.cancelT) f.cancelT--;
  let actionable = false;

  switch (f.st) {
    case S.IDLE: case S.WALKF: case S.WALKB: case S.CROUCH:
      actionable = true; break;
    case S.JSQUAT:
      if (f.sf >= fd.jumpSquat) {
        f.st = S.AIR; f.sf = 0; f.vy = fd.jumpV; f.vx = f.jdir * fd.jumpVx * f.face; f.airUsed = 0;
        ev.push({ t: 'jump', p: i });
      }
      break;
    case S.AIR: {
      const key = wantedAttack(f, true);
      if (key && (key === 'jS' ? canStart(s, f, i, key) : !f.airUsed)) { consume(f, key); startMove(s, f, key, ev, i); }
      break;
    }
    case S.LAND:
      if (f.sf >= f.landLag) { f.st = S.IDLE; actionable = true; }
      break;
    case S.DASH: case S.BDASH: {
      const d = f.st === S.DASH ? fd.dashF : fd.dashB;
      if (f.sf > d.dur) { f.st = S.IDLE; f.vx = 0; actionable = true; break; }
      f.vx = (d.v[f.sf - 1] || 0) * f.face;
      if (d.inv && f.sf >= d.inv[0] && f.sf <= d.inv[1]) f.inv = 1;
      break;
    }
    case S.HITSTUN: case S.BLOCKSTUN:
      if (--f.stun <= 0) { f.st = S.IDLE; f.tinv = 4; f.snared = 0; actionable = true; }
      break;
    case S.KD:
      f.vx = 0; f.inv = 1;
      if (f.sf >= RULES.kdFrames) { f.st = S.GETUP; f.sf = 0; }
      break;
    case S.GETUP:
      f.inv = 1;
      if (f.sf >= RULES.getupFrames) { f.st = S.IDLE; f.tinv = 6; actionable = true; }
      break;
    case S.AIRHIT:
      if (f.juggle >= RULES.juggleMax) f.inv = 1;
      break;
    case S.TECH:
      f.inv = 1;
      if (f.sf >= 16) { f.st = S.IDLE; actionable = true; }
      break;
    case S.THROW: {
      const g = f.grabMv ? fd.moves[f.grabMv].grab : null;
      const hitF = g ? g.hitFrame : 26, total = g ? g.total : 42;
      f.inv = 1;
      if (g && g.ticks && g.ticks.includes(f.sf) && o.st === S.THROWN) {
        const dealt = dealDamage(s, f, o, g.tickDmg || 20, true);
        if (o.hp <= 0) { o.hp = 1; o.ko = 0; o.combo--; }
        ev.push({ t: 'hit', p: i, x: o.x, y: o.y + r(30), str: 1, dmg: dealt, ko: 0, throw: 1, mv: f.grabMv, combo: o.combo, round: s.round, tick: f.sf });
        s.hitstop = Math.max(s.hitstop, 5);
      }
      if (f.sf === hitF && o.st === S.THROWN) {
        if (f.throwBack) o.x = clamp(f.x - f.face * r(18), FD[o.ch].halfW, W - FD[o.ch].halfW);
        const away = sign(o.x - f.x) || f.face;
        const dealt = dealDamage(s, f, o, g ? g.dmg : fd.moves.throw.dmg, true);
        gainMeter(f, g && g.superGrab ? 0 : dealt * RULES.meterOnHit); gainMeter(o, dealt * RULES.meterWhenHit);
        o.st = S.AIRHIT; o.sf = 0; o.vy = r(g ? 4.6 : 3.4); o.vx = away * r(g ? 2.8 : 2.4); o.kdLand = 1; o.juggle = RULES.juggleMax;
        s.hitstop = Math.max(s.hitstop, o.ko ? 36 : g ? 18 : 12);
        ev.push({ t: 'hit', p: i, x: o.x, y: o.y + r(30), str: o.ko ? 3 : g ? 3 : 2, dmg: dealt, ko: o.ko, throw: 1, mv: f.grabMv || 'throw', combo: o.combo, round: s.round });
      }
      if (f.sf >= total) { f.st = S.IDLE; f.grabMv = ''; actionable = true; }
      break;
    }
    case S.THROWN:
      f.inv = 1;
      if (!o.grabMv && f.sf <= RULES.throwTechWindow && (f.bufT || (f.bufL && f.bufH))) {
        f.bufL = f.bufH = f.bufT = 0;
        const away = sign(f.x - o.x) || -o.face;
        f.st = S.TECH; f.sf = 0; f.pv = away * r(3.2);
        o.st = S.TECH; o.sf = 0; o.pv = -away * r(3.2); o.grabMv = '';
        ev.push({ t: 'tech', p: i, x: (f.x + o.x) >> 1, y: r(32) });
      }
      break;
    case S.ATTACK: {
      const m = moveOf(f);
      f.mf++;
      // Light+Heavy within 2 frames still makes a throw
      const lightMv = f.mv === '5L' || f.mv === '2L', heavyMv = f.mv === '5H' || f.mv === '2H';
      if (f.mf <= 2 && grounded(f) && ((lightMv && f.bufH) || (heavyMv && f.bufL))) {
        consume(f, 'throw'); startMove(s, f, 'throw', ev, i); f.mf = 1; break;
      }
      for (const v of m.vel) if (v.f === f.mf) { if (v.vx !== undefined) f.vx = v.vx * f.face; if (v.vy !== undefined) f.vy = v.vy; }
      if (m.rehit && m.rehit.includes(f.mf)) f.hitDone = 0;
      if (m.inv && f.mf >= m.inv[0] && f.mf <= m.inv[1]) f.inv = 1;
      if (m.pinv && f.mf >= m.pinv[0] && f.mf <= m.pinv[1]) f.pinv = 1;
      const first = f.mf === m.startup + 1;
      if (first) powerFrame(s, f, o, i, m, ev);
      if (m.updraft && f.mf >= m.startup) {
        const d = f.dir;
        const hs = isBack(d) ? -1 : d === 8 ? 0 : 1;
        f.st = S.AIR; f.sf = 0; f.mv = ''; f.vy = m.updraft.vy; f.vx = hs * m.updraft.vx * f.face; f.airUsed = 0;
        ev.push({ t: 'updraft', p: i, x: f.x, y: 0 });
        break;
      }
      if ((f.mv === 'throw' || m.grab) && f.mf > m.startup && f.mf <= m.startup + m.active && !f.hitDone) tryThrow(s, f, o, i, ev);
      if (f.st !== S.ATTACK) break;
      // follow-ups: press Special again inside the window to branch into the next part
      if (m.follow) {
        const fo = m.follow.find((q) => f.mf >= q.from && f.mf <= q.to && f.bufS && (!q.onContact || f.mHit) && FD[f.ch].moves[q.key]);
        if (fo) { f.bufS = 0; startMove(s, f, fo.key, ev, i); f.mf = 1; applyMoveFrame(f); break; }
      }
      // cancels (on hit or block, inside the window)
      if (f.cancelT && f.mHit) {
        let key = wantedAttack(f, false);
        if (key === 'throw') key = isDown(f.bdir) ? '2H' : '5H';
        if (key && (m.cancel.includes(key) || (m.cancel.includes('sp') && isSpecial(key))) && canStart(s, f, i, key)) {
          consume(f, key); startMove(s, f, key, ev, i); f.mf = 1; applyMoveFrame(f); break;
        }
      }
      if (f.mf >= m.total) {
        if (f.y > 0) { f.st = S.AIR; f.ll = m.land || f.ll || 0; f.mv = ''; if (!m.burst) f.airUsed = 1; }
        else { f.st = S.IDLE; f.mv = ''; f.vx = 0; actionable = true; }
      }
      break;
    }
    case S.KO: f.vx = 0; f.inv = 1; break;
    case S.WIN: f.vx = 0; break;
  }

  if (actionable && s.phase === PH.FIGHT) {
    f.combo = 0; f.comboDmg = 0; f.juggle = 0;
    faceOpponent(f, o);
    f.dir = dirOf(f.hist[0], f.face);
    neutral(s, f, o, i, ev);
  } else if (actionable) {
    f.st = f.st === S.WIN ? S.WIN : S.IDLE; f.vx = 0;
  }
  if (f.st !== S.IDLE && f.st !== S.CROUCH) f.grd = 0;
}

function applyMoveFrame(f) {
  const m = moveOf(f);
  for (const v of m.vel) if (v.f === f.mf) { if (v.vx !== undefined) f.vx = v.vx * f.face; if (v.vy !== undefined) f.vy = v.vy; }
}

// First active frame of a move: spawn whatever the power creates.
function powerFrame(s, f, o, i, m, ev) {
  if (m.proj) spawnProjectile(s, f, i, m, ev);
  if (m.burst) {
    const d = f.dir;
    if (isUp(d) && !isFwd(d) && !isBack(d)) { f.vx = 0; f.vy = m.burst.up; }
    else { f.vx = (isBack(d) ? -1 : 1) * m.burst.vx * f.face; f.vy = m.burst.vy; }
    ev.push({ t: 'burst', p: i, x: f.x, y: f.y });
  }
  if (m.node) {
    s.obj = s.obj.filter((q) => !(q.owner === i && q.k === 'node'));
    const x = clamp(f.x + f.face * m.node.x, r(10), W - r(10));
    s.obj.push({ id: ++s.seq, k: 'node', owner: i, x, t: 0, hp: 1, hit: 0, zapped: 0, ch: f.ch, face: f.face });
    ev.push({ t: 'node', p: i, x, y: 0 });
  }
  if (m.trap) {
    s.obj = s.obj.filter((q) => !(q.owner === i && q.k === 'trap'));
    const x = clamp(f.x + f.face * m.trap.x, r(16), W - r(16));
    s.obj.push({ id: ++s.seq, k: 'trap', owner: i, x, t: 0, hp: 1, hit: 0, ch: f.ch, face: f.face });
    ev.push({ t: 'seed', p: i, x, y: 0 });
  }
  if (m.barrier) {
    const x = clamp(f.x + f.face * m.barrier.x, r(8), W - r(8));
    s.obj.push({ id: ++s.seq, k: 'barrier', owner: i, x, t: 0, hp: m.barrier.hp, hit: 0, ch: f.ch, face: f.face });
    ev.push({ t: 'barrier', p: i, x, y: 0 });
  }
  if (m.detonate) {
    const node = s.obj.find((q) => q.owner === i && q.k === 'node');
    if (node) {
      s.obj = s.obj.filter((q) => q !== node);
      const box = { l: node.x - (m.detonate.w >> 1), r: node.x + (m.detonate.w >> 1), b: 0, t: m.detonate.h };
      ev.push({ t: 'detonate', p: i, x: node.x, y: r(24) });
      if (!o.inv && hurtboxes(o).some((h) => overlap(box, h))) {
        applyHit(s, i, o, 1 - i, { ...m.detonate, mv: 'detonate' }, node.x, ev, true);
      }
    }
  }
  if (m.column) {
    s.proj.push({ id: ++s.seq, owner: i, k: 'column', x: o.x, y: 0, vx: 0, vy: 0, face: f.face, life: 0, mv: f.mv, ch: f.ch, pass: 0, dead: 0 });
    ev.push({ t: 'column', p: i, x: o.x, y: 0 });
  }
}

export function projDef(p) { const m = FD[p.ch].moves[p.mv]; return m.proj || m.column; }

function spawnProjectile(s, f, i, m, ev) {
  const p = m.proj;
  s.proj.push({ id: ++s.seq, owner: i, k: p.kind, x: f.x + f.face * p.x, y: f.y + p.y, vx: p.vx * f.face, vy: p.vy || 0,
    face: f.face, life: 0, mv: f.mv, ch: f.ch, pass: 0, dead: 0 });
  ev.push({ t: 'proj', p: i, k: p.kind, sup: p.super ? 1 : 0 });
}

function throwable(o) {
  if (o.tinv || o.inv) return false;
  if (!grounded(o)) return false;
  return !(o.st === S.HITSTUN || o.st === S.BLOCKSTUN || o.st === S.KD || o.st === S.GETUP ||
    o.st === S.THROWN || o.st === S.THROW || o.st === S.KO || o.st === S.TECH || o.st === S.AIRHIT);
}
function tryThrow(s, f, o, i, ev) {
  const fd = FD[f.ch], m = moveOf(f);
  const range = m.grab ? m.grab.range : fd.throwRange;
  if (Math.abs(o.x - f.x) > range) return;
  if (!m.grab && o.st === S.ATTACK && o.mv === 'throw' && o.mf > FD[o.ch].moves.throw.startup) {
    const away = sign(o.x - f.x) || f.face;
    f.st = S.TECH; f.sf = 0; f.pv = -away * r(3.2);
    o.st = S.TECH; o.sf = 0; o.pv = away * r(3.2);
    ev.push({ t: 'tech', p: i, x: (f.x + o.x) >> 1, y: r(32) });
    return;
  }
  if (!throwable(o)) return;
  f.hitDone = 1;
  f.grabMv = m.grab ? f.mv : '';
  f.st = S.THROW; f.sf = 0; f.vx = 0; f.mv = '';
  o.st = S.THROWN; o.sf = 0; o.vx = 0; o.vy = 0; o.pv = 0; o.face = -f.face; o.mv = '';
  o.bufL = o.bufH = o.bufT = 0;
  o.x = clamp(f.x + f.face * r(m.grab ? 24 : 20), FD[o.ch].halfW, W - FD[o.ch].halfW);
  ev.push({ t: 'grab', p: i, mv: f.grabMv || 'throw', big: m.grab ? 1 : 0 });
}

// ── boxes ───────────────────────────────────────────────────────────────────
function worldBox(f, b) {
  const cx = f.x + f.face * b.x;
  return { l: cx - (b.w >> 1), r: cx + (b.w >> 1), b: f.y + b.y, t: f.y + b.y + b.h };
}
export function overlap(a, b) { return a.l < b.r && b.l < a.r && a.b < b.t && b.b < a.t; }
export function hurtboxes(f) {
  const fd = FD[f.ch];
  if (f.st === S.KD || f.st === S.GETUP || f.st === S.KO || f.st === S.THROWN || f.st === S.TECH || f.st === S.THROW) return [];
  if (f.st === S.AIRHIT && f.juggle >= RULES.juggleMax) return [];
  const airborne = f.y > 0 || f.st === S.AIR || f.st === S.AIRHIT;
  const set = airborne ? fd.hurt.air : f.cr ? fd.hurt.crouch : fd.hurt.stand;
  let boxes = set.map((b) => worldBox(f, b));
  const m = moveOf(f);
  if (m && f.st === S.ATTACK) {
    if (m.ainv && f.mf >= m.ainv[0] && f.mf <= m.ainv[1]) boxes = boxes.map((b) => ({ ...b, t: Math.min(b.t, f.y + r(24)) }));
    if (m.hx && f.mf > m.startup) boxes.push(worldBox(f, m.hx));
  }
  return boxes;
}
export function activeHitbox(f) {
  if (f.st !== S.ATTACK || f.hitDone) return null;
  const m = moveOf(f);
  if (!m || !m.hb) return null;
  if (f.mf <= m.startup || f.mf > m.startup + m.active) return null;
  return worldBox(f, m.hb);
}
// a move with `phase: [from, to]` passes through the opponent (no push collision) on those frames
function phasing(f) { if (f.st !== S.ATTACK) return false; const m = FD[f.ch].moves[f.mv]; return !!(m && m.phase && f.mf >= m.phase[0] && f.mf <= m.phase[1]); }
export function pushbox(f) {
  const fd = FD[f.ch];
  const air = f.y > 0;
  return { l: f.x - fd.halfW, r: f.x + fd.halfW, b: f.y + (air ? r(14) : 0), t: f.y + (f.cr ? r(28) : r(38)) };
}
export function projBox(p) {
  const pd = projDef(p);
  if (p.k === 'column') return { l: p.x - (pd.w >> 1), r: p.x + (pd.w >> 1), b: 0, t: pd.h };
  return { l: p.x - (pd.w >> 1), r: p.x + (pd.w >> 1), b: p.y, t: p.y + pd.h };
}
export function projLive(p) {
  if (p.k !== 'column') return true;
  const pd = projDef(p);
  return p.life >= pd.delay && p.life < pd.delay + pd.life;
}
export function objBox(q) {
  if (q.k === 'node') return { l: q.x - (NODE.w >> 1), r: q.x + (NODE.w >> 1), b: 0, t: NODE.h };
  const m = FD[q.ch].moves.sp;
  if (q.k === 'barrier') return { l: q.x - (m.barrier.w >> 1), r: q.x + (m.barrier.w >> 1), b: 0, t: m.barrier.h };
  if (q.k === 'trap') return { l: q.x - (m.trap.w >> 1), r: q.x + (m.trap.w >> 1), b: 0, t: r(10) };
  return { l: q.x, r: q.x, b: 0, t: 0 };
}
export function nodeInfo(s, q) {
  const owner = s.p[q.owner];
  const armed = q.t >= NODE.arm;
  const powered = Math.abs(owner.x - q.x) <= NODE.range && owner.st !== S.KO;
  const ph = armed ? (q.t - NODE.arm) % NODE.period : -1;
  return { armed, powered, phase: ph, zapping: armed && powered && ph >= 0 && ph < NODE.active,
    zapBox: { l: q.x - (NODE.zapW >> 1), r: q.x + (NODE.zapW >> 1), b: 0, t: NODE.zapH } };
}
export function trapInfo(q) {
  const t = FD[q.ch].moves.sp.trap;
  return { armed: q.t >= t.arm, arm: t.arm, life: t.life, left: t.arm + t.life - q.t };
}
export const NODE_RULES = NODE;

// ── damage & hit resolution ─────────────────────────────────────────────────
function dealDamage(s, a, d, base, isThrow) {
  const scale = Math.max(40, 100 - 12 * d.combo);
  let dmg = isThrow ? base : ((base * scale / 100) | 0);
  if (dmg < 1) dmg = 1;
  d.hp -= dmg;
  if (s.training && d.hp < 1) d.hp = 1;
  if (d.hp <= 0) { d.hp = 0; d.ko = 1; }
  d.combo++; d.comboDmg += dmg;
  return dmg;
}

function blocks(d, level) {
  if (!grounded(d)) return false;
  const ok = d.st === S.IDLE || d.st === S.WALKB || d.st === S.WALKF || d.st === S.CROUCH || d.st === S.BLOCKSTUN;
  if (!ok) return false;
  const guarding = isBack(d.dir) || (d.hist[0] & BTN.GD);
  if (!guarding && d.st !== S.BLOCKSTUN) return false;
  const crouching = isDown(d.dir);
  if (level === 'low' && !crouching) return false;
  if (level === 'high' && crouching) return false;
  return true;
}
function storeImpact(d) {
  const sp = FD[d.ch].moves.sp;
  if (sp && sp.impact && d.chg < sp.impact.max) d.chg++;
}

// atk: data with dmg/hitstun/blockstun/level/push/hitstop/kd/launch (+mv for events)
function applyHit(s, ai, d, di, atk, fromX, ev, isProj) {
  const a = s.p[ai];
  const away = sign(d.x - fromX) || a.face;
  const nearWall = (d.x <= FD[d.ch].halfW + r(4) && away < 0) || (d.x >= W - FD[d.ch].halfW - r(4) && away > 0);
  const hx = (d.x + fromX) >> 1;
  const superAtk = atk.super ? 1 : 0;
  if (blocks(d, atk.level)) {
    d.st = S.BLOCKSTUN; d.sf = 0; d.stun = atk.blockstun; d.cr = isDown(d.dir) ? 1 : 0; d.vx = 0;
    d.face = -away;
    if (nearWall && !isProj) a.pv = -away * atk.push[1]; else d.pv = away * atk.push[1];
    s.hitstop = Math.max(s.hitstop, atk.hitstop - 2);
    if (!superAtk) gainMeter(a, atk.dmg * RULES.meterOnBlock);
    gainMeter(d, atk.dmg * RULES.meterWhenBlocking);
    storeImpact(d);
    ev.push({ t: 'block', p: ai, x: hx, y: d.y + r(atk.hb ? ((atk.hb.y + (atk.hb.h >> 1)) / SUB) | 0 : 30), str: atk.heavy || 0, mv: atk.mv || '' });
    return 2;
  }
  if (atk.cine && !(d.hp <= atk.cine.each)) {
    // cinematic Super: lock both fighters into a scripted hit sequence
    const dmg0 = dealDamage(s, a, d, atk.cine.each, true);
    gainMeter(d, dmg0 * RULES.meterWhenHit);
    d.st = S.HITSTUN; d.sf = 0; d.stun = 999; d.vx = 0; d.vy = 0; d.pv = 0; d.mv = ''; d.face = -away; d.cr = 0;
    if (d.y > 0) d.y = 0;
    s.cine = { a: ai, d: di, t: 0, mv: atk.mv, ch: a.ch, final: atk.dmg, n: a.supers };
    s.hitstop = 0;
    ev.push({ t: 'cine', p: ai, ch: a.ch, len: atk.cine.len, key: `cine:${ai}:${a.supers}:${s.round}` });
    ev.push({ t: 'hit', p: ai, x: hx, y: d.y + r(34), str: 2, dmg: dmg0, ko: 0, combo: d.combo, mv: atk.mv || '', sup: 1, round: s.round });
    return 1;
  }
  let dmgBase = atk.dmg, kd = atk.kd, launch = atk.launch;
  if (atk.impact) {
    const c = a.relChg;
    dmgBase += atk.impact.perCharge * c;
    if (c >= atk.impact.kdAt) { kd = 1; launch = r(3) + atk.impact.launchPerCharge * c; }
  }
  const dmg = dealDamage(s, a, d, dmgBase, false);
  if (!superAtk) gainMeter(a, dmg * RULES.meterOnHit);
  gainMeter(d, dmg * RULES.meterWhenHit);
  storeImpact(d);
  const airborne = d.y > 0 || d.st === S.AIR || d.st === S.AIRHIT || (d.st === S.ATTACK && d.y > 0);
  d.mv = ''; d.vx = 0; d.face = -away; d.snared = 0;
  if (d.ko || kd || airborne) {
    d.st = S.AIRHIT; d.sf = 0;
    d.vy = d.ko ? Math.max(launch || 0, r(4)) : (launch || r(3.0));
    d.vx = away * (d.ko ? r(2.2) : r(1.4));
    d.kdLand = d.ko || kd ? 1 : 0;
    if (airborne) d.juggle++;
    if (d.y <= 0) d.y = r(1);
  } else {
    d.st = S.HITSTUN; d.sf = 0; d.stun = atk.hitstun; d.cr = isDown(d.dir) && d.cr ? 1 : 0;
    if (nearWall && !isProj) a.pv = -away * atk.push[0]; else d.pv = away * atk.push[0];
  }
  const big = d.ko ? 24 : 0;
  s.hitstop = Math.max(s.hitstop, atk.hitstop + big);
  ev.push({ t: 'hit', p: ai, x: hx, y: d.y + r(atk.hb ? ((atk.hb.y + (atk.hb.h >> 1)) / SUB) | 0 : 34),
    str: d.ko ? 3 : (atk.heavy || (superAtk ? 3 : 0)), dmg, ko: d.ko, combo: d.combo, mv: atk.mv || '', sup: superAtk, round: s.round });
  return 1;
}

function resolveHits(s, ev) {
  // barriers soak up opposing strikes first
  for (const q of s.obj) {
    if (q.k !== 'barrier' || q.hp <= 0) continue;
    const a = s.p[1 - q.owner], hb = activeHitbox(a);
    if (hb && overlap(hb, objBox(q))) {
      const m = moveOf(a);
      a.hitDone = 1; a.mHit = 2; a.cancelT = RULES.cancelWindow;
      a.pv = -a.face * r(2.6);
      q.hp--; q.hit = 6;
      s.hitstop = Math.max(s.hitstop, m.heavy ? 10 : 7);
      ev.push({ t: q.hp <= 0 ? 'barrierbreak' : 'barrierhit', p: q.owner, x: q.x, y: hb.b + ((hb.t - hb.b) >> 1), n: q.hp });
    }
  }
  // Live Node: any opposing strike breaks it
  for (const q of s.obj) {
    if (q.k !== 'node') continue;
    const a = s.p[1 - q.owner], hb = activeHitbox(a);
    if (hb && overlap(hb, objBox(q))) { q.hp = 0; ev.push({ t: 'nodebreak', p: 1 - q.owner, x: q.x, y: r(10) }); }
  }
  const pending = [];
  for (let i = 0; i < 2; i++) {
    const a = s.p[i], d = s.p[1 - i];
    const hb = activeHitbox(a);
    if (!hb || d.inv) continue;
    if (hurtboxes(d).some((h) => overlap(hb, h))) pending.push(i);
  }
  const moves = pending.map((i) => moveOf(s.p[i]));
  for (let k = 0; k < pending.length; k++) {
    const i = pending[k], a = s.p[i], d = s.p[1 - i], m = moves[k];
    a.hitDone = 1;
    const dm = moveOf(d);
    if (d.st === S.ATTACK && dm && dm.counter && d.mf > dm.startup && d.mf <= dm.startup + dm.active && !pending.includes(1 - i)) {
      const c = FD[d.ch].moves.ctr;
      d.mv = 'ctr'; d.mf = 0; d.hitDone = 1; d.mHit = 1;
      d.face = sign(a.x - d.x) || d.face;
      const away = sign(a.x - d.x) || d.face;
      a.mv = ''; a.hitDone = 1;
      const dealt = dealDamage(s, d, a, c.dmg, false);
      gainMeter(d, dealt); storeImpact(d);
      a.st = S.AIRHIT; a.sf = 0; a.vy = c.launch; a.vx = away * r(1.8); a.kdLand = 1; a.juggle = RULES.juggleMax;
      if (a.y <= 0) a.y = r(1);
      s.hitstop = Math.max(s.hitstop, a.ko ? 40 : 18);
      ev.push({ t: 'counter', p: 1 - i, x: (a.x + d.x) >> 1, y: r(40), dmg: dealt, ko: a.ko, str: a.ko ? 3 : 2, mv: 'ctr', round: s.round });
      continue;
    }
    const res = applyHit(s, i, d, 1 - i, { ...m, mv: a.mv || m.key }, a.x, ev, false);
    a.mHit = res; a.cancelT = RULES.cancelWindow;
  }
}

function stepObjects(s, ev) {
  for (const q of s.obj) {
    q.t++;
    if (q.hit) q.hit--;
    const owner = s.p[q.owner], opp = s.p[1 - q.owner];
    if (q.k === 'node') {
      const ni = nodeInfo(s, q);
      if (ni.armed && ni.powered && ni.phase === 0) { q.hit = 0; ev.push({ t: 'zap', p: q.owner, x: q.x, y: r(20), id: q.id, n: q.t }); }
      if (ni.zapping && !q.zapped && s.phase === PH.FIGHT && !opp.inv && hurtboxes(opp).some((h) => overlap(ni.zapBox, h))) {
        q.zapped = 1;
        applyHit(s, q.owner, opp, 1 - q.owner, { ...NODE.zap, heavy: 1, mv: 'node' }, q.x, ev, true);
      }
      if (ni.phase === NODE.active) q.zapped = 0;
    } else if (q.k === 'barrier') {
      if (q.t >= FD[q.ch].moves.sp.barrier.life && q.hp > 0) { q.hp = 0; ev.push({ t: 'barrierfade', p: q.owner, x: q.x, y: r(20) }); }
    } else if (q.k === 'trap') {
      const ti = trapInfo(q);
      if (ti.left <= 0) { q.hp = 0; ev.push({ t: 'trapwilt', p: q.owner, x: q.x, y: 0 }); continue; }
      if (ti.armed && s.phase === PH.FIGHT && opp.y <= 0 && !opp.inv && opp.st !== S.KD && opp.st !== S.KO && opp.st !== S.GETUP &&
        opp.st !== S.THROWN && overlap(pushbox(opp), objBox(q))) {
        const t = FD[q.ch].moves.sp.trap;
        q.hp = 0;
        const dmg = dealDamage(s, owner, opp, t.dmg, true);
        gainMeter(owner, dmg); gainMeter(opp, dmg * RULES.meterWhenHit);
        if (opp.ko) { opp.st = S.AIRHIT; opp.sf = 0; opp.vy = r(3); opp.kdLand = 1; opp.y = r(1); }
        else { opp.st = S.HITSTUN; opp.sf = 0; opp.stun = t.snare; opp.vx = 0; opp.pv = 0; opp.mv = ''; opp.cr = 0; opp.snared = 1; }
        s.hitstop = Math.max(s.hitstop, opp.ko ? 30 : 10);
        ev.push({ t: 'snare', p: q.owner, x: q.x, y: r(10), dmg, ko: opp.ko, mv: 'trap', round: s.round, combo: opp.combo });
        ev.push({ t: 'hit', p: q.owner, x: q.x, y: r(10), str: opp.ko ? 3 : 1, dmg, ko: opp.ko, combo: opp.combo, mv: 'trap', round: s.round, quiet: 1 });
      }
    }
  }
  s.obj = s.obj.filter((q) => q.hp > 0);
}

function stepProjectiles(s, ev) {
  for (const p of s.proj) {
    const pd = projDef(p);
    p.life++;
    if (p.k === 'column') continue;
    p.x += p.vx;
    if (pd.g) { p.y += p.vy; p.vy -= pd.g; if (p.y <= 0) { p.y = 0; p.dead = 1; ev.push({ t: 'splat', p: p.owner, x: p.x, y: 0 }); } }
  }
  // clashes: a super projectile beats a normal one; equals cancel out
  for (let a = 0; a < s.proj.length; a++) for (let b = a + 1; b < s.proj.length; b++) {
    const A = s.proj[a], B = s.proj[b];
    if (A.owner === B.owner || A.dead || B.dead || !projLive(A) || !projLive(B)) continue;
    if (!overlap(projBox(A), projBox(B))) continue;
    const sa = projDef(A).super ? 1 : 0, sb = projDef(B).super ? 1 : 0;
    if (sa === sb) { A.dead = B.dead = 1; } else if (sa) B.dead = 1; else A.dead = 1;
    ev.push({ t: 'clash', p: A.owner, x: (A.x + B.x) >> 1, y: A.y + r(6) });
  }
  for (const p of s.proj) {
    if (p.dead || !projLive(p)) { if (p.k === 'column' && p.life >= projDef(p).delay + projDef(p).life) p.dead = 1; continue; }
    const pd = projDef(p), box = projBox(p);
    // barriers absorb opposing projectiles; nodes are broken by them
    let stopped = false;
    for (const q of s.obj) {
      if (q.owner === p.owner || q.hp <= 0) continue;
      if (q.k === 'barrier' && overlap(box, objBox(q))) {
        q.hp -= pd.super ? q.hp : 1; q.hit = 6; stopped = !pd.super;
        ev.push({ t: q.hp <= 0 ? 'barrierbreak' : 'barrierhit', p: q.owner, x: q.x, y: p.y + r(6), n: q.hp });
        if (stopped) { p.dead = 1; break; }
      }
      if (q.k === 'node' && overlap(box, objBox(q))) { q.hp = 0; ev.push({ t: 'nodebreak', p: p.owner, x: q.x, y: r(10) }); if (!pd.super) { p.dead = 1; stopped = true; break; } }
    }
    if (stopped) continue;
    const d = s.p[1 - p.owner];
    if (!d.inv && s.phase === PH.FIGHT && !p.pass && !(pd.groundOnly && d.y > 0)) {
      if (hurtboxes(d).some((h) => overlap(box, h))) {
        if (d.pinv) { p.pass = 1; continue; }
        applyHit(s, p.owner, d, 1 - p.owner, { ...pd, heavy: pd.super ? 3 : 1, mv: p.mv }, p.x - (p.vx || p.face * r(4)) * 4, ev, true);
        p.dead = 1; continue;
      }
    }
    if (p.x < -r(30) || p.x > W + r(30) || (pd.life && p.life > pd.life && p.k !== 'column')) p.dead = 1;
  }
  s.proj = s.proj.filter((p) => !p.dead);
}

// ── physics ─────────────────────────────────────────────────────────────────
function physics(s, ev) {
  for (let i = 0; i < 2; i++) {
    const f = s.p[i], fd = FD[f.ch];
    f.px = f.x;
    f.x += f.vx + f.pv;
    if (f.pv) { const dec = r(0.22); f.pv = Math.abs(f.pv) <= dec ? 0 : f.pv - sign(f.pv) * dec; }
    const air = f.st === S.AIR || f.st === S.AIRHIT || (f.st === S.ATTACK && (f.y > 0 || f.vy > 0));
    if (air) {
      f.y += f.vy;
      f.vy -= fd.grav;
      if (f.y <= 0) { f.y = 0; f.vy = 0; land(s, f, i, ev); }
    }
  }
  const [a, b] = s.p;
  const sep = () => {
    const pa = pushbox(a), pb = pushbox(b);
    if (overlap(pa, pb) && a.st !== S.THROWN && b.st !== S.THROWN && !phasing(a) && !phasing(b)) {
      const ov = Math.min(pa.r, pb.r) - Math.max(pa.l, pb.l);
      const dirA = sign(a.x - b.x) || (a.face === 1 ? -1 : 1);
      return { ov, dirA };
    }
    return null;
  };
  let o1 = sep();
  if (o1) { const half = (o1.ov + 1) >> 1; a.x += o1.dirA * half; b.x -= o1.dirA * half; }
  // barriers are walls for the opponent
  for (const q of s.obj) {
    if (q.k !== 'barrier' || q.hp <= 0) continue;
    const f = s.p[1 - q.owner];
    if (f.y > r(50)) continue;
    const bb = objBox(q), pb = pushbox(f);
    if (overlap(bb, pb)) {
      const side = sign(f.px - q.x) || -q.face;
      f.x = side > 0 ? bb.r + FD[f.ch].halfW : bb.l - FD[f.ch].halfW;
    }
  }
  for (const f of s.p) f.x = clamp(f.x, FD[f.ch].halfW, W - FD[f.ch].halfW);
  const o2 = sep();
  if (o2) {
    const aWall = a.x <= FD[a.ch].halfW || a.x >= W - FD[a.ch].halfW;
    if (aWall) b.x -= o2.dirA * o2.ov; else a.x += o2.dirA * o2.ov;
    for (const f of s.p) f.x = clamp(f.x, FD[f.ch].halfW, W - FD[f.ch].halfW);
  }
  const dist = Math.abs(a.x - b.x), maxSep = r(RULES.maxSeparation);
  if (dist > maxSep) {
    const ex = dist - maxSep;
    const left = a.x < b.x ? a : b, right = left === a ? b : a;
    const lAway = left.px - left.x, rAway = right.x - right.px;
    if (lAway >= rAway) left.x += ex; else right.x -= ex;
  }
}

function land(s, f, i, ev) {
  f.wind = 0;
  if (f.st === S.AIRHIT) {
    if (f.ko) { f.st = S.KO; f.sf = 0; f.vx = 0; ev.push({ t: 'thud', p: i, big: 1 }); }
    else if (f.kdLand) { f.st = S.KD; f.sf = 0; f.vx = 0; ev.push({ t: 'thud', p: i }); }
    else { f.st = S.LAND; f.sf = 0; f.landLag = 8; f.vx = 0; }
    f.juggle = f.kdLand ? f.juggle : 0; f.ll = 0;
    return;
  }
  if (f.st === S.ATTACK) {
    const m = moveOf(f);
    f.st = S.LAND; f.sf = 0; f.landLag = (m && m.land) || f.ll || 3; f.ll = 0; f.vx = 0; f.mv = '';
    ev.push({ t: 'land', p: i, heavy: f.landLag > 8 ? 1 : 0 }); return;
  }
  f.st = S.LAND; f.sf = 0; f.landLag = f.ll || 3; f.ll = 0; f.vx = 0;
  ev.push({ t: 'land', p: i, heavy: f.landLag > 8 ? 1 : 0 });
}

// ── round flow ──────────────────────────────────────────────────────────────
function checkRoundEnd(s, ev) {
  const [a, b] = s.p;
  let winner = -1, reason = '';
  if (a.hp <= 0 || b.hp <= 0) {
    reason = 'ko';
    if (a.hp <= 0 && b.hp <= 0) winner = -2; else winner = a.hp <= 0 ? 1 : 0;
  } else if (s.timer <= 0) {
    reason = 'time';
    const ra = (a.hp * 1000 / a.maxHp) | 0, rb = (b.hp * 1000 / b.maxHp) | 0;
    winner = ra === rb ? -2 : ra > rb ? 0 : 1;
  }
  if (!reason) return;
  s.phase = PH.ROUNDEND; s.phaseT = 0; s.roundWinner = winner;
  ev.push({ t: reason === 'ko' ? (winner === -2 ? 'doubleko' : 'ko') : 'timeout', winner, round: s.round, key: `end:${s.round}`, perfect: winner >= 0 && s.p[winner].hp >= s.p[winner].maxHp ? 1 : 0 });
}

function stepRoundEnd(s, ev) {
  s.phaseT++;
  if (s.phaseT === 70 && s.roundWinner >= 0) {
    const w = s.p[s.roundWinner];
    if (w.st === S.IDLE || w.st === S.WALKF || w.st === S.WALKB || w.st === S.CROUCH) { w.st = S.WIN; w.sf = 0; }
  }
  if (s.phaseT === 70) ev.push({ t: 'roundresult', winner: s.roundWinner, round: s.round, key: `result:${s.round}` });
  if (s.phaseT >= 170) {
    if (s.roundWinner >= 0) s.wins[s.roundWinner]++;
    const need = s.winsNeeded || RULES.winsNeeded;
    const w0 = s.wins[0] >= need, w1 = s.wins[1] >= need;
    if (w0 || w1 || s.round >= need * 2 + 1) {
      s.phase = PH.MATCHEND; s.phaseT = 0;
      s.matchWinner = w0 ? 0 : w1 ? 1 : s.wins[0] === s.wins[1] ? -2 : s.wins[0] > s.wins[1] ? 0 : 1;
      ev.push({ t: 'matchend', winner: s.matchWinner, key: 'matchend' });
    } else {
      s.round++;
      resetRound(s);
      s.phase = PH.INTRO; s.phaseT = 0;
    }
  }
}

export function cineDef(s) { const c = s.cine, m = FD[c.ch].moves[c.mv]; return (m.proj && m.proj.cine) || (m.column && m.column.cine) || m.cine; }
function stepCine(s, ev) {
  const c = s.cine, cd = cineDef(s), a = s.p[c.a], d = s.p[c.d];
  c.t++;
  a.sf++;
  if (cd.hits.includes(c.t) && !d.ko) {
    const dealt = dealDamage(s, a, d, cd.each, true);
    if (s.training && d.hp < 1) d.hp = 1;
    ev.push({ t: 'hit', p: c.a, x: (a.x + d.x) >> 1, y: r(30 + (c.t % 3) * 8), str: 1, dmg: dealt, ko: 0, combo: d.combo, mv: c.mv, sup: 1, cine: c.t, round: s.round });
  }
  if (c.t >= cd.len || d.hp <= 0) {
    const dealt = d.hp > 0 ? dealDamage(s, a, d, c.final, true) : 0;
    const away = sign(d.x - a.x) || a.face;
    d.st = S.AIRHIT; d.sf = 0; d.vy = cd.launch; d.vx = away * r(2.4); d.kdLand = 1; d.juggle = RULES.juggleMax; d.y = r(1); d.stun = 0;
    if (d.hp <= 0) { d.hp = 0; d.ko = 1; }
    ev.push({ t: 'hit', p: c.a, x: d.x, y: r(40), str: 3, dmg: dealt, ko: d.ko, combo: d.combo, mv: c.mv, sup: 1, finisher: 1, round: s.round });
    const m = FD[a.ch].moves[c.mv];
    if (a.st === S.ATTACK && a.mv === c.mv) a.mf = Math.max(a.mf, m.startup + m.active);
    s.hitstop = d.ko ? 30 : 14;
    s.cine = null;
  }
}

export function isFinalRound(s) { const n = s.winsNeeded || RULES.winsNeeded; return n > 1 && s.wins[0] === n - 1 && s.wins[1] === n - 1; }

// ── main step ───────────────────────────────────────────────────────────────
export function step(s, inputs, ev = []) {
  const fight = s.phase === PH.FIGHT;
  const in0 = fight ? inputs[0] | 0 : 0, in1 = fight ? inputs[1] | 0 : 0;
  const frozen = s.hitstop > 0 || s.superFreeze > 0;
  updateInput(s.p[0], in0, frozen);
  updateInput(s.p[1], in1, frozen);

  if (s.phase === PH.INTRO) {
    const L = introLength(s);
    if (L === INTRO_FIRST) { if (s.phaseT === 6) ev.push({ t: 'intro', p: 0, key: 'intro:0' }); if (s.phaseT === 56) ev.push({ t: 'intro', p: 1, key: 'intro:1' }); }
    if (s.phaseT === L - 96) ev.push({ t: 'round', n: s.round, final: isFinalRound(s) ? 1 : 0, sudden: s.winsNeeded === 1 && (s.hpPct || 100) < 100 ? 1 : 0, key: `round:${s.round}` });
    if (s.phaseT === L - 36) ev.push({ t: 'fight', key: `fight:${s.round}` });
    s.phaseT++;
    if (s.phaseT >= L) { s.phase = PH.FIGHT; s.phaseT = 0; }
  }

  if (s.superFreeze > 0) {
    s.superFreeze--;
    if (s.superFreeze === 0) s.superP = -1;
  } else if (s.hitstop > 0) {
    s.hitstop--;
  } else if (s.cine) {
    stepCine(s, ev);
    if (s.phase === PH.FIGHT && !s.training) checkRoundEnd(s, ev);
  } else {
    if (s.infMeter) for (const f of s.p) if (f.st !== S.ATTACK || !moveOf(f).super) f.meter = RULES.meterMax;
    stepFighter(s, 0, ev);
    stepFighter(s, 1, ev);
    physics(s, ev);
    if (fight) resolveHits(s, ev);
    stepObjects(s, ev);
    stepProjectiles(s, ev);
    if (s.phase === PH.FIGHT && !s.training) {
      if (s.timer > 0) s.timer--;
      checkRoundEnd(s, ev);
    }
  }
  if (s.phase === PH.ROUNDEND) stepRoundEnd(s, ev);
  else if (s.phase === PH.MATCHEND) s.phaseT++;
  for (const e of ev) if (e.f === undefined) e.f = s.frame;
  s.frame++;
  return s;
}

// ── serialization & hashing ─────────────────────────────────────────────────
export function cloneState(s) { return JSON.parse(JSON.stringify(s)); }
export function hashState(s) {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function isActionable(f) { return NEUTRAL.has(f.st); }
