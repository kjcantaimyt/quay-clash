// CPU opponent for Versus CPU and Arcade. It reads the (local) match state
// like a player watching the screen, with a reaction delay that shrinks as
// `level` rises (0..5; 5 is MASTER difficulty), and plays each fighter's real kit: signature power,
// directional specials, throws, guard and the Super when the meter is full.
import { BTN, S, FD, SUB } from '../sim/sim.js';
import { RULES } from '../data/fighters.js';

const PLANS = {
  ato: { range: 36, far: (d) => d > 70 && d < 110 ? 'spF' : null, close: ['2L', '5L', '5H', 'spF'], power: (f) => f.chg >= 2 ? 'sp' : null, anti: '2H' },
  adjoa: { range: 56, far: (d, f) => d > 110 ? 'spF' : null, close: ['2L', '5H', 'spD'], poke: '5H', power: (f, d) => d > 150 ? 'updraft' : null, anti: 'spD' },
  efua: { range: 50, far: (d) => d > 60 && d < 100 ? 'spF' : null, close: ['5L', '5H', 'spF'], poke: '5H', power: (f, d, s, me) => !s.obj.some((q) => q.owner === me && q.k === 'node') && d > 50 ? 'sp' : null, anti: 'spD' },
  yaw: { range: 40, far: (d) => d > 70 && d < 170 ? 'sp' : null, close: ['2L', '5L', '5H', 'sp'], anti: '2H' },
  kwame: { range: 40, far: () => null, close: ['5L', '5H', 'spD'], power: (f, d, s, me) => d > 80 && !s.obj.some((q) => q.owner === me && q.k === 'barrier') ? 'sp' : null, grab: 'spF', anti: '2H' },
  esi: { range: 44, far: (d) => d > 40 && d < 70 ? 'sp' : d > 110 && d < 190 ? 'spF' : null, close: ['2L', '5L', '5H', 'sp'], poke: '5H', anti: 'spD' },
  kofi: { range: 52, far: (d) => d > 80 ? 'sp' : null, close: ['5L', '5H', 'sp'], poke: '5L', power: (f, d) => d > 30 && d < 60 ? 'spD' : null, anti: 'spF' },
  naa: { range: 46, far: (d) => d > 50 && d < 95 ? 'sp' : d > 100 && d < 140 ? 'spF' : null, close: ['5L', '5H', 'sp'], poke: '5H', anti: 'spD' },
  kwesi: { range: 42, far: (d) => d > 50 && d < 90 ? 'sp' : null, close: ['5L', '5H', 'sp'], grab: 'spF', anti: '2H' },
  akua: { range: 52, far: (d) => d > 70 && d < 110 ? 'spF' : null, close: ['2L', '5L', '5H', 'spD'], poke: '5H', power: (f, d, s, me) => d > 70 && !s.obj.some((q) => q.owner === me && q.k === 'trap') ? 'sp' : null, anti: 'spD' },
};

export function makeCpu(me, level = 1) {
  let plan = [], wait = 0, seed = 1234 + me * 77 + level * 13;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const seen = [];
  level = Math.max(0, Math.min(5, level));
  const delay = [18, 14, 11, 8, 6, 4][level];
  const blockP = [0.3, 0.45, 0.6, 0.72, 0.82, 0.9][level];
  return function next(s) {
    seen.push(JSON.parse(JSON.stringify({ o: s.p[1 - me], f: s.p[me] })));
    if (seen.length > delay) seen.shift();
    const view = seen[0];
    const f = s.p[me], o = view.o, id = FD[f.ch].id, P = PLANS[id];
    const fwd = f.face > 0 ? BTN.R : BTN.L, back = f.face > 0 ? BTN.L : BTN.R, D = BTN.D;
    const key = (k) => ({ '5L': [BTN.LA], '5H': [BTN.HA], '2L': [D | BTN.LA, D, D, D, D, D], '2H': [D | BTN.HA, D, D, D], sp: [BTN.SP], spF: [fwd | BTN.SP],
      spD: [D | BTN.SP], su: [BTN.SU], throw: [BTN.TH], updraft: [BTN.SP, fwd, fwd, fwd, fwd, fwd, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, BTN.HA] }[k] || [0]);
    const chain = (keys) => { const out = []; keys.forEach((k, i) => { out.push(...key(k)); if (i < keys.length - 1) out.push(...Array(k.startsWith('2') ? 6 : 8).fill(k.startsWith('2') ? D : 0)); }); return out; };
    if (plan.length) return plan.shift();
    if (wait > 0) { wait--; return 0; }
    const dist = Math.abs(o.x - f.x) / SUB;
    // defence: guard what we saw coming (low → crouch guard)
    if ((o.st === S.ATTACK || s.proj.some((p) => p.owner !== me)) && dist < 120 && rnd() < blockP) {
      const m = o.mv ? FD[o.ch].moves[o.mv] : null;
      plan = Array(12).fill(BTN.GD | (m && m.level === 'low' ? D : 0)); return plan.shift();
    }
    if (o.st === S.AIR && dist < 70 && rnd() < 0.25 + level * 0.1) { plan = key(P.anti); return plan.shift(); }
    // Super when it will connect
    if (f.meter >= RULES.meterMax && rnd() < 0.08 + level * 0.03 && (dist < 60 || ['efua', 'yaw', 'akua', 'kofi'].includes(id))) { plan = key('su'); return plan.shift(); }
    const r = rnd();
    const pw = P.power ? P.power(f, dist, s, me) : null;
    if (pw && r < 0.05 + level * 0.01) { plan = key(pw); return plan.shift(); }
    const fr = P.far(dist, f);
    if (fr && r < 0.06 + level * 0.01) { plan = key(fr); return plan.shift(); }
    if (P.poke && dist > P.range - 6 && dist < P.range + 22 && r < 0.1) { plan = key(P.poke); return plan.shift(); }
    if (dist < P.range) {
      if (P.grab && r < 0.08) { plan = key(P.grab); return plan.shift(); }
      if (r < 0.06) { plan = key('throw'); return plan.shift(); }
      if (r < 0.16 + level * 0.03) { plan = chain(P.close); return plan.shift(); }
      if (r < 0.24) { plan = Array(10).fill(back); return plan.shift(); }
    }
    if (r > 0.985) { plan = [BTN.U | fwd, ...Array(20).fill(0), BTN.HA]; return plan.shift(); }
    if (dist > P.range) { plan = Array(6 + ((rnd() * 10) | 0)).fill(fwd); return plan.shift(); }
    wait = (rnd() * (14 - level * 2)) | 0;
    return rnd() < 0.3 ? back : 0;
  };
}
