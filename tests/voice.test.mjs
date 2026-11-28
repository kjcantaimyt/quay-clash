// Critical voice lines (round calls, Super shouts, KO, victory) must play
// exactly once per occurrence even when rollback re-simulates those frames.
// Runs two clients under heavy loss/jitter with infinite meter (lots of Supers),
// feeds EVERY simulated frame's events (including re-simulated ones) through
// the same de-dup + VoiceDirector path the game uses, and compares the cue
// counts with the confirmed (replayed) timeline.
import { runNetSim } from './netsim.test.mjs';
import { VoiceDirector } from '../src/audio/voicecue.js';

let fails = 0;
for (const [i, chars] of [[0, 1], [2, 3], [4, 5]].entries()) {
  const dirs = [new VoiceDirector(() => 0), new VoiceDirector(() => 0)];
  const seen = [new Map(), new Map()];
  const cues = [[], []];
  let resimEvents = 0;
  dirs.forEach((d) => d.reset(chars));
  const r = runNetSim({ latency: 140, jitter: 60, loss: 0.15, seed: 40 + i, ticks: 9000, chars, infMeter: true, roundSeconds: 30,
    onEv: (p, ev, f, resim) => {
      if (resim) resimEvents += ev.length;
      const fresh = [];
      for (const e of ev) { const k = e.key || `${e.f}:${e.t}:${e.p ?? ''}:${e.mv ?? ''}`; if (seen[p].has(k)) continue; seen[p].set(k, 1); fresh.push(e); }
      for (const c of dirs[p].onEvents(fresh)) if (c.critical) cues[p].push(c.id);
    } });
  const rc = r.replayCounts;
  const count = (p, pred) => cues[p].filter(pred).length;
  for (const p of [0, 1]) {
    const supers = count(p, (id) => id.endsWith('.super')), kos = count(p, (id) => id === 'ann.ko' || id === 'ann.doubleko' || id === 'ann.time');
    const fights = count(p, (id) => id === 'ann.fight'), intros = count(p, (id) => id.endsWith('.intro'));
    const wantSup = rc.super || 0, wantEnd = (rc.ko || 0) + (rc.doubleko || 0) + (rc.timeout || 0), wantFight = rc.fight || 0;
    const ok = supers === wantSup && kos === wantEnd && fights === wantFight && intros === 2 && !r.desync;
    if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} chars=${chars} client${p}: super shouts ${supers}/${wantSup}, KO/time calls ${kos}/${wantEnd}, FIGHT calls ${fights}/${wantFight}, intros ${intros}/2` +
      `  (rollbacks ${r.stats[p].rollbacks}, re-simulated events ${resimEvents})`);
  }
}
if (fails) { console.log(fails + ' voice check(s) failed'); process.exit(1); } else console.log('critical voice lines played exactly once on every client');
