// Voice director: turns simulation events into voice cues.
//  • Critical lines (round calls, KO, Super shouts, victory) are keyed by
//    MEANING — e.g. "super:<player>:<nth super>:<round>" or "end:<round>" —
//    not by frame. A rollback that re-simulates (or even shifts) the frame
//    of a Super or KO produces the same key, so the line can never play twice.
//  • Frequent lines (exertion, taking a hit) pick a random variant and obey
//    per-fighter cooldowns and a probability, so they never machine-gun.
// Pure logic (no audio APIs) so tests can run it headless.
import { FD } from '../sim/sim.js';

export class VoiceDirector {
  constructor(now = () => Date.now() / 1000) {
    this.now = now;
    this.chars = [0, 1];
    this.played = new Set();
    this.cool = [{ exert: 0, hurt: 0 }, { exert: 0, hurt: 0 }];
    this.rand = Math.random;
  }
  reset(chars) { this.chars = chars.slice(); this.played.clear(); this.cool = [{ exert: 0, hurt: 0 }, { exert: 0, hurt: 0 }]; }
  id(p) { return FD[this.chars[p]].id; }
  once(key) { if (this.played.has(key)) return false; this.played.add(key); return true; }
  // returns [{ id, critical, duck, delay }]
  onEvents(evs) {
    const out = [], t = this.now();
    for (const e of evs) {
      switch (e.t) {
        case 'intro': if (this.once(`intro:${e.p}`)) out.push({ id: `${this.id(e.p)}.intro`, critical: true }); break;
        case 'round': if (this.once(e.key)) out.push(e.sudden ? { id: 'ann.sudden', alt: 'ann.round1', critical: true, duck: true } : { id: e.final ? 'ann.final' : `ann.round${Math.min(5, e.n)}`, critical: true, duck: true }); break;
        case 'fight': if (this.once(e.key)) out.push({ id: 'ann.fight', critical: true, duck: true }); break;
        case 'super': if (this.once(e.key)) out.push({ id: `${this.id(e.p)}.super`, critical: true, duck: true }); break;
        case 'ko': if (this.once(e.key)) { out.push({ id: 'ann.ko', critical: true, duck: true }); if (e.perfect) out.push({ id: 'ann.perfect', critical: true, duck: true, delay: 1.1 }); } break;
        case 'doubleko': if (this.once(e.key)) out.push({ id: 'ann.doubleko', critical: true, duck: true }); break;
        case 'timeout': if (this.once(e.key)) out.push({ id: 'ann.time', critical: true, duck: true }); break;
        case 'matchend':
          if (this.once('matchend')) {
            if (e.winner >= 0) { out.push({ id: `ann.win.${this.id(e.winner)}`, critical: true, duck: true }); out.push({ id: `${this.id(e.winner)}.win`, critical: true, delay: 1.6 }); }
            else out.push({ id: 'ann.draw', critical: true, duck: true });
          }
          break;
        case 'move': {
          if (!e.heavy && !e.sp) break;
          const c = this.cool[e.p];
          if (t < c.exert) break;
          if (!e.sp && this.rand() > 0.45) break;
          c.exert = t + 0.9;
          out.push({ id: `${this.id(e.p)}.exert` });
          break;
        }
        case 'hit': {
          if (e.ko || e.quiet) break;
          const d = 1 - e.p, c = this.cool[d];
          if (t < c.hurt || (!(e.str >= 2) && this.rand() > 0.35)) break;
          c.hurt = t + 1.4;
          out.push({ id: `${this.id(d)}.hurt` });
          break;
        }
      }
    }
    return out;
  }
}
