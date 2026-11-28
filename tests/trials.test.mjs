// Every Combo Trial must be completable: play each trial's solution script
// through the simulation and the same TrialChecker the game uses.
import { createMatch, step, BTN, SUB, FD, S, resetRound, isActionable } from '../src/sim/sim.js';
import { RULES } from '../src/data/fighters.js';
import { TRIALS, TrialChecker } from '../src/data/trials.js';

const R = BTN.R, D = BTN.D;
const MOVES = {
  '5L': [BTN.LA], '5H': [BTN.HA], '2L': [D | BTN.LA, D, D, D, D, D], '2H': [D | BTN.HA, D, D, D, D, D],
  jL: [BTN.LA], jH: [BTN.HA], sp: [BTN.SP], spF: [R | BTN.SP], spD: [D | BTN.SP], su: [BTN.SU], throw: [BTN.TH],
  upd: [BTN.SP, R, R, R, R, R], jump: [BTN.U | R], dash: [R, 0, R],
};
export function playTrial(ch, trial, dummy = 1, debug = false) {
  const s = createMatch({ chars: [ch, dummy], training: 1 });
  resetRound(s, { gap: trial.gap * SUB });
  const set = trial.setup || {};
  if (set.chg) s.p[0].chg = set.chg;
  if (set.meter) s.p[0].meter = RULES.meterMax;
  const chk = new TrialChecker(trial);
  const toks = trial.solution.slice();
  let pending = null, waitT = 0, waitFor = null, expect = '';
  const evAll = [];
  for (let t = 0; t < 900 && !chk.done; t++) {
    const A = s.p[0];
    if (expect && ((A.mv === expect && A.mf <= 3 && !A.mHit) || (expect === 'jump' && A.st === S.AIR) || (expect === 'upd' && A.st === S.AIR) || (expect === 'dash' && A.st === S.DASH))) expect = '';
    if (!pending && !waitT && !waitFor && toks.length && !expect) {
      const k = toks[0];
      const ready = k.startsWith('wait') || isActionable(A) || (A.st === S.ATTACK && A.mHit && A.cancelT > 0 && A.y <= 0) || (k.startsWith('j') && A.st === S.AIR);
      if (ready) {
        toks.shift();
        if (k === 'waitzap') waitFor = 'zap';
        else if (k === 'waitsnare') waitFor = 'snare';
        else if (k.startsWith('wait')) waitT = parseInt(k.slice(4), 10);
        else { pending = MOVES[k].slice(); expect = k; }
      }
    }
    let inA = 0;
    if (pending) { inA = pending.shift(); if (!pending.length) pending = null; }
    if (waitT) waitT--;
    const inB = set.dummyWalk ? BTN.L : 0;
    const ev = [];
    step(s, [inA, inB], ev);
    evAll.push(...ev);
    if (waitFor && ev.some((e) => e.t === waitFor)) waitFor = null;
    chk.onEvents(ev);
  }
  return { done: chk.done, progress: chk.progress, hits: evAll.filter((e) => e.t === 'hit' && e.p === 0).map((e) => e.mv) };
}

if ((process.argv[1] || '').endsWith('trials.test.mjs')) {
  let fails = 0;
  FD.forEach((f, ch) => {
    for (const tr of TRIALS[f.id]) {
      const r = playTrial(ch, tr, ch === 4 ? 0 : 4);
      if (!r.done) fails++;
      console.log(`${r.done ? 'PASS' : 'FAIL'} ${f.id} ${tr.lvl.padEnd(8)} ${tr.name.padEnd(20)} [${tr.seq.join(' > ')}]` + (r.done ? '' : ` progress=${r.progress} hits=${r.hits.join(',')}`));
    }
  });
  if (fails) { console.log(fails + ' trial(s) not completable'); process.exit(1); } else console.log('all combo trials completable');
}
