// Shared helpers for headless simulation tests.
import { createMatch, step, BTN, S, SUB, FD, isActionable, resetRound, PH } from '../src/sim/sim.js';

export { createMatch, step, BTN, S, SUB, FD, isActionable, resetRound, PH };

// Inputs for a "move key", expressed for a fighter facing right (P1 side).
export function keyInputs(key, face = 1) {
  const F = face > 0 ? BTN.R : BTN.L, B = face > 0 ? BTN.L : BTN.R;
  const D = BTN.D;
  switch (key) {
    case '5L': return [[BTN.LA]];
    case '5H': return [[BTN.HA]];
    case '2L': return [[D | BTN.LA], [D], [D], [D], [D], [D]];
    case '2H': return [[D | BTN.HA], [D], [D], [D], [D], [D]];
    case 'sp': return [[BTN.SP]];
    case 'spF': return [[F | BTN.SP]];
    case 'spD': return [[D | BTN.SP]];
    case 'su': return [[BTN.SU]];
    case 'throw': return [[BTN.TH]];
    default: throw new Error('no inputs for ' + key);
  }
}

// Training-style match with fighters `gap` pixels apart in mid-stage.
export function setup(chars, gap, corner = false) {
  const s = createMatch({ chars, training: 1 });
  const g = Math.round(gap * SUB);
  resetRound(s, corner ? { gap: g, cx: 480 * SUB - FD[chars[1]].halfW - (g >> 1) } : { gap: g });
  return s;
}

// Measure frame data of `key` for attacker char a vs defender char d.
export function measure(a, d, key, { block = false, gap = 30 } = {}) {
  const s = setup([a, d], gap, block);
  const m = FD[a].moves[key];
  const seq = keyInputs(key, 1);
  const holdBlock = m.level === 'low' ? (BTN.D | BTN.L) : BTN.R; // defender faces left: back = right
  const defIn = block ? (m.level === 'low' ? (BTN.D | BTN.R) : BTN.R) : 0;
  void holdBlock;
  let contact = -1, aFree = -1, dFree = -1, result = 'whiff', firstActive = -1;
  for (let t = 0; t < 200; t++) {
    const inA = t < seq.length ? seq[t].reduce((x, y) => x | y, 0) : 0;
    const ev = [];
    const wasFrozen = s.hitstop > 0;
    step(s, [inA, defIn], ev);
    for (const e of ev) {
      if ((e.t === 'hit' || e.t === 'block') && contact < 0) { contact = t; result = e.t; }
    }
    const A = s.p[0], D = s.p[1];
    if (firstActive < 0 && A.st === S.ATTACK && A.mv === key && A.mf === m.startup + 1) firstActive = t - (seq.length - 1);
    if (contact >= 0 && !wasFrozen && s.hitstop === 0) {
      if (aFree < 0 && isActionable(A)) aFree = t;
      if (dFree < 0 && isActionable(D)) dFree = t;
    }
    if (contact >= 0 && aFree >= 0 && dFree >= 0) break;
    if (contact < 0 && t > 120) break;
  }
  let adv = null;
  if (contact >= 0 && aFree >= 0 && dFree >= 0) adv = dFree - aFree;
  if (contact >= 0 && (m.kd || key === 'throw') && result === 'hit') adv = 'KD';
  return { result, adv, firstActive };
}

// Run a combo: list of move keys. Each is input as soon as it can be
// (cancel window open after contact, or attacker actionable). Returns hit count.
export function runCombo(a, d, keys, { gap = 24, defenderIn = 0, preJump = false } = {}) {
  const s = setup([a, d], gap);
  let idx = 0, pending = null, hits = 0, waitT = 0, expect = '';
  const log = [];
  for (let t = 0; t < 600 && (idx < keys.length || pending); t++) {
    const A = s.p[0];
    let inA = 0;
    if (expect && ((A.mv === expect && A.mf <= 3 && !A.mHit) || (expect === 'jump' && A.st === S.AIR))) expect = '';
    if (!pending && idx < keys.length && !expect) {
      const k = keys[idx];
      const ready = isActionable(A) || (A.st === S.ATTACK && A.mHit && A.cancelT > 0) ||
        (k.startsWith('j') && (A.st === S.AIR)) || k === 'jump' || k.startsWith('wait');
      if (ready) {
        if (k === 'jump') pending = [[BTN.U | BTN.R]];
        else if (k.startsWith('wait')) { waitT = parseInt(k.slice(4), 10); pending = []; }
        else if (k === 'jL') pending = [[BTN.LA]];
        else if (k === 'jH') pending = [[BTN.HA]];
        else pending = keyInputs(k, 1).map((x) => x.slice());
        if (!k.startsWith('wait')) expect = k;
        idx++;
      }
    }
    if (pending) {
      if (waitT > 0) { waitT--; if (waitT === 0) pending = null; }
      else if (pending.length) inA = pending.shift().reduce((x, y) => x | y, 0);
      if (pending && pending.length === 0 && waitT === 0) pending = null;
    }
    const ev = [];
    step(s, [inA, defenderIn], ev);
    for (const e of ev) if (e.t === 'hit') { hits++; log.push(`${t}:${e.dmg}`); }
  }
  // let it settle
  for (let t = 0; t < 120; t++) { const ev = []; step(s, [0, defenderIn], ev); for (const e of ev) if (e.t === 'hit') { hits++; log.push(`late:${e.dmg}`); } }
  return { hits, damage: FD[d].hp - s.p[1].hp, log };
}
