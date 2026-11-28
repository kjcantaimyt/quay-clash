// Combo Trials: beginner and advanced challenges for every fighter, several
// built around WHEN to use the signature power. `seq` lists the hits that must
// land in one combo (move keys as reported by hit events: '5L', 'spF', 'node',
// 'trap', 'detonate'...). `needs` lists power events that must happen first.
// `setup` prepares the training state. `solution` is a verified input script
// (tests/trials.test.mjs plays every one through the same checker).
export const TRIALS = {
  ato: [
    { lvl: 'BEGINNER', name: 'Jab, cross, hook', tip: 'Light, Heavy, then Forward+Special as the cross hits.', seq: ['5L', '5H', 'spF'], gap: 26, solution: ['5L', '5H', 'spF'] },
    { lvl: 'BEGINNER', name: 'Store, then release', tip: 'You start with 2 stored impacts. Body jab into Special: the release knocks down.', seq: ['2L', 'sp'], gap: 24, setup: { chg: 2 }, solution: ['2L', 'sp'] },
    { lvl: 'ADVANCED', name: 'Bread and butter', tip: 'Crouch light, light, heavy, Forward+Special.', seq: ['2L', '5L', '5H', 'spF'], gap: 24, solution: ['2L', '5L', '5H', 'spF'] },
    { lvl: 'ADVANCED', name: 'Seabreak finish', tip: 'Full meter: jab chain into the Super button.', seq: ['2L', '5L', 'su'], gap: 24, setup: { meter: 1 }, solution: ['2L', '5L', 'su'] },
  ],
  adjoa: [
    { lvl: 'BEGINNER', name: 'Deliver the parcel', tip: 'Snap kick, roundhouse, Forward+Special.', seq: ['5L', '5H', 'spF'], gap: 30, solution: ['5L', '5H', 'spF'] },
    { lvl: 'BEGINNER', name: 'Tailwind entry', tip: 'From far away: Special + Forward to Updraft in, then Heavy in the air.', seq: ['jH'], needs: ['updraft'], gap: 140, solution: ['upd', 'wait24', 'jH'] },
    { lvl: 'ADVANCED', name: 'Spoke finisher', tip: 'Toe poke, roundhouse, Down+Special.', seq: ['2L', '5H', 'spD'], gap: 24, solution: ['2L', '5H', 'spD'] },
    { lvl: 'ADVANCED', name: 'Rush hour', tip: 'Full meter: 2L, 5L, 5H, then Super.', seq: ['2L', '5L', '5H', 'su'], gap: 24, setup: { meter: 1 }, solution: ['2L', '5L', '5H', 'su'] },
  ],
  efua: [
    { lvl: 'BEGINNER', name: 'Arc lash', tip: 'Wrench tap, cable whip, Forward+Special.', seq: ['5L', '5H', 'spF'], gap: 28, solution: ['5L', '5H', 'spF'] },
    { lvl: 'BEGINNER', name: 'Live node', tip: 'Special plants a node about 70px ahead. Let its zap hit the dummy.', seq: ['node'], gap: 70, solution: ['sp', 'wait120'] },
    { lvl: 'ADVANCED', name: 'Surge', tip: 'Plant a node under them, let it zap, then Down+Special to detonate it.', seq: ['node', 'detonate'], gap: 70, solution: ['sp', 'waitzap', 'spD'] },
    { lvl: 'ADVANCED', name: 'Jump-in current', tip: 'Jumping Heavy, 5L, 5H, Forward+Special.', seq: ['jH', '5L', '5H', 'spF'], gap: 70, solution: ['jump', 'wait20', 'jH', '5L', '5H', 'spF'] },
  ],
  yaw: [
    { lvl: 'BEGINNER', name: 'Feedback', tip: 'Mic tap, palm, Forward+Special.', seq: ['5L', '5H', 'spF'], gap: 26, solution: ['5L', '5H', 'spF'] },
    { lvl: 'BEGINNER', name: 'On the pulse', tip: 'Special at midrange: the pulse rolls along the floor.', seq: ['sp'], gap: 110, solution: ['sp', 'wait60'] },
    { lvl: 'ADVANCED', name: 'Pulse cancel', tip: '2L, 5L, 5H, then Special from point blank.', seq: ['2L', '5L', '5H', 'sp'], gap: 24, solution: ['2L', '5L', '5H', 'sp'] },
    { lvl: 'ADVANCED', name: 'On air', tip: 'Full meter: 2L, 5H, Super.', seq: ['2L', '5H', 'su'], gap: 24, setup: { meter: 1 }, solution: ['2L', '5H', 'su'] },
  ],
  kwame: [
    { lvl: 'BEGINNER', name: 'Mallet slam', tip: 'Chisel jab, mallet swing, Down+Special.', seq: ['5L', '5H', 'spD'], gap: 26, solution: ['5L', '5H', 'spD'] },
    { lvl: 'BEGINNER', name: 'Barrier, then haul', tip: 'Special raises a barrier. Then walk up and Forward+Special: Keel Haul.', seq: ['spF'], needs: ['barrier'], gap: 46, solution: ['sp', 'wait20', 'spF'] },
    { lvl: 'ADVANCED', name: 'Hull breaker', tip: '2L, 5L, 5H, Down+Special.', seq: ['2L', '5L', '5H', 'spD'], gap: 26, solution: ['2L', '5L', '5H', 'spD'] },
    { lvl: 'ADVANCED', name: 'Launch day', tip: 'Full meter: Super grabs from up close. It cannot be blocked.', seq: ['su'], gap: 40, setup: { meter: 1 }, solution: ['su'] },
  ],
  akua: [
    { lvl: 'BEGINNER', name: 'Thorn hedge', tip: 'Trowel poke, then Down+Special while they reel.', seq: ['2L', 'spD'], gap: 24, solution: ['2L', 'spD'] },
    { lvl: 'BEGINNER', name: 'Vine trap', tip: 'Special seeds a trap 90px ahead. The dummy walks onto it after it sprouts.', seq: ['trap'], gap: 150, setup: { dummyWalk: 1 }, solution: ['sp', 'wait150'] },
    { lvl: 'ADVANCED', name: 'Harvest the snare', tip: 'Snare them at range, then Forward+Special: the pepper pod arcs down onto them while they are stuck.', seq: ['trap', 'spF'], gap: 90, solution: ['sp', 'waitsnare', 'spF'] },
    { lvl: 'ADVANCED', name: 'Harvest season', tip: 'Full meter: 2L, 5L, 5H, Super.', seq: ['2L', '5L', '5H', 'su'], gap: 24, setup: { meter: 1 }, solution: ['2L', '5L', '5H', 'su'] },
  ],
  esi: [
    { lvl: 'BEGINNER', name: 'Next stop', tip: 'Light, Heavy, then Special: she runs through and elbows them from behind.', seq: ['5L', '5H', 'sp'], gap: 24, solution: ['5L', '5H', 'sp'] },
    { lvl: 'BEGINNER', name: 'Exact change', tip: 'From mid range, Forward+Special lobs the coin purse onto them.', seq: ['spF'], gap: 100, solution: ['spF', 'wait60'] },
    { lvl: 'ADVANCED', name: 'Kerb to roof', tip: 'Crouch light, light, then Down+Special for the rising knee.', seq: ['2L', '5L', 'spD'], gap: 22, solution: ['2L', '5L', 'spD'] },
    { lvl: 'ADVANCED', name: 'Full load', tip: 'Full meter: 2L, 5L, then Super.', seq: ['2L', '5L', 'su'], gap: 22, setup: { meter: 1 }, solution: ['2L', '5L', 'su'] },
  ],
  kofi: [
    { lvl: 'BEGINNER', name: 'Lamp sweep', tip: 'Special sends the beam at head height. They are standing, so it hits.', seq: ['sp'], gap: 90, solution: ['sp', 'wait80'] },
    { lvl: 'BEGINNER', name: 'Long arm of the light', tip: 'Lamp poke, telescope swing, then Special.', seq: ['5L', '5H', 'sp'], gap: 28, solution: ['5L', '5H', 'sp'] },
    { lvl: 'ADVANCED', name: 'Bread and butter', tip: 'Crouch light, light, heavy, Special.', seq: ['2L', '5L', '5H', 'sp'], gap: 24, solution: ['2L', '5L', '5H', 'sp'] },
    { lvl: 'ADVANCED', name: 'Lighthouse', tip: 'Full meter: 2L, 5H, then Super as the swing hits.', seq: ['2L', '5H', 'su'], gap: 24, setup: { meter: 1 }, solution: ['2L', '5H', 'su'] },
  ],
  naa: [
    { lvl: 'BEGINNER', name: 'Drop anchor', tip: 'From mid range, Special lashes the chain and reels them in.', seq: ['sp'], gap: 70, solution: ['sp', 'wait40'] },
    { lvl: 'ADVANCED', name: 'All hands', tip: 'Jab, chain swing, then Special.', seq: ['5L', '5H', 'sp'], gap: 26, solution: ['5L', '5H', 'sp'] },
  ],
  kwesi: [
    { lvl: 'BEGINNER', name: 'Full steam', tip: 'Special charges in and knocks them down.', seq: ['sp'], gap: 50, solution: ['sp', 'wait40'] },
    { lvl: 'ADVANCED', name: 'Hook and ram', tip: 'Rope jab, hook swing, then Special.', seq: ['5L', '5H', 'sp'], gap: 26, solution: ['5L', '5H', 'sp'] },
  ],
};

// Checks hit events against a trial. Feed every frame's events (player 0 = you).
export class TrialChecker {
  constructor(trial) { this.trial = trial; this.reset(); }
  reset() { this.progress = 0; this.done = false; this.seen = new Set(); this.lastCombo = 0; }
  onEvents(evs) {
    if (this.done) return;
    for (const e of evs) {
      if (e.p === 0 && ['updraft', 'barrier', 'node', 'seed', 'burst'].includes(e.t)) this.seen.add(e.t);
      if (e.t !== 'hit' || e.p !== 0) continue;
      if ((e.combo || 1) <= 1) { this.progress = 0; }
      const want = this.trial.seq[this.progress];
      if (e.mv === want && (this.progress > 0 || (this.trial.needs || []).every((n) => this.seen.has(n)))) {
        this.progress++;
        if (this.progress >= this.trial.seq.length) { this.done = true; return; }
      } else if (this.progress > 0) {
        this.progress = e.mv === this.trial.seq[0] ? 1 : 0;
      }
    }
  }
  // the dummy recovered: combo over
  comboEnded() { if (!this.done) this.progress = 0; }
}
