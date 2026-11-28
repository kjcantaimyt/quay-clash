// Two rollback clients in one process, connected through a simulated network
// with latency, jitter and packet loss. Verifies:
//   1. exchanged confirmed-state hashes never differ (no desync)
//   2. replaying the merged input log from scratch reproduces every hash
//   3. behaviour when a connection outage exceeds the prediction window
import { createMatch, step, hashState, PH } from '../src/sim/sim.js';
import { RollbackSession } from '../src/net/rollback.js';
import { makeBot } from '../src/input/bot.js';

function makeRng(seed) { let x = seed >>> 0 || 7; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

export function runNetSim({ latency = 40, jitter = 10, loss = 0.05, ticks = 6000, seed = 1, delay = 2, outage = null, chars = [0, 1], infMeter = false, onEv = null, roundSeconds = 99 } = {}) {
  const rng = makeRng(seed * 7919);
  const queue = []; // { at, to, msg }
  let now = 0;
  const net = (to) => (msg) => {
    if (outage && now >= outage[0] && now < outage[1]) return;
    if (rng() < loss) return;
    const j = (rng() * 2 - 1) * jitter;
    queue.push({ at: now + Math.max(1, latency / 2 + j), to, msg: JSON.parse(JSON.stringify(msg)) });
  };
  const log = [[], []];          // local inputs by player
  const counts = [{}, {}];
  const hashes = [new Map(), new Map()];
  const sess = [0, 1].map((p) => new RollbackSession({
    state: createMatch({ chars, infMeter, roundSeconds }), local: p, delay, send: net(1 - p),
    onEvents: (ev, f, resim) => { for (const e of ev) { counts[p][e.t] = (counts[p][e.t] || 0) + 1; } if (onEv) onEv(p, ev, f, resim); },
    onLocal: (f, b) => { log[p][f] = b; }, onHash: (f, h) => hashes[p].set(f, h),
  }));
  const bots = [makeBot(seed * 2 + 1), makeBot(seed * 2 + 2)];
  const results = [0, 0];
  let maxStall = [0, 0], curStall = [0, 0], timedOut = [false, false];
  for (let t = 0; t < ticks; t++) {
    now = t * (1000 / 60);
    // deliver
    for (let k = queue.length - 1; k >= 0; k--) if (queue[k].at <= now) { const q = queue.splice(k, 1)[0]; sess[q.to].onPacket(q.msg, now); }
    for (let p = 0; p < 2; p++) {
      const ses = sess[p];
      ses.rttMs = latency;
      // a client that just timed out stops ticking (as the game would)
      if (timedOut[p]) continue;
      const r = ses.tick(bots[p]());
      if (r === 'stall') { curStall[p]++; if (curStall[p] > maxStall[p]) maxStall[p] = curStall[p]; if (curStall[p] > 300) timedOut[p] = true; }
      else curStall[p] = 0;
      results[p] = ses.frame;
    }
    if (timedOut[0] && timedOut[1]) break;
  }
  // replay merged log
  const confirmed = Math.min(sess[0].lastRemote, sess[1].lastRemote, sess[0].frame - 1, sess[1].frame - 1);
  const s = createMatch({ chars, infMeter, roundSeconds });
  const replayCounts = {};
  let replayMismatch = null, compared = 0;
  for (let f = 0; f <= confirmed + 1; f++) {
    for (const p of [0, 1]) {
      const h = hashes[p].get(f);
      if (h !== undefined) { compared++; if (h !== hashState(s) && !replayMismatch) replayMismatch = { f, p }; }
    }
    if (f <= confirmed) { const ev = []; step(s, [log[0][f] | 0, log[1][f] | 0], ev); for (const e of ev) replayCounts[e.t] = (replayCounts[e.t] || 0) + 1; }
  }
  return {
    frames: results, confirmed, desync: sess[0].desync || sess[1].desync, replayMismatch, hashesCompared: compared,
    stats: sess.map((x) => x.stats), maxStall, timedOut, matchPhase: s.phase, rounds: s.round, wins: s.wins, replayCounts, counts,
  };
}

const scenarios = [
  { name: 'LAN (5ms, no loss)', latency: 5, jitter: 1, loss: 0 },
  { name: 'Regional (40ms ±10, 2% loss)', latency: 40, jitter: 10, loss: 0.02 },
  { name: 'Cross-country (90ms ±25, 5% loss)', latency: 90, jitter: 25, loss: 0.05 },
  { name: 'Bad wifi (120ms ±60, 15% loss)', latency: 120, jitter: 60, loss: 0.15 },
  { name: 'Transatlantic (160ms ±20, 3% loss, delay 3)', latency: 160, jitter: 20, loss: 0.03, delay: 3 },
  { name: '1.5 s outage mid-match (recovers)', latency: 40, jitter: 10, loss: 0.02, outage: [30000, 31500] },
  { name: '8 s outage (exceeds timeout)', latency: 40, jitter: 10, loss: 0.02, outage: [30000, 38000] },
];

if (process.argv[1].endsWith('netsim.test.mjs')) {
  let fail = 0;
  for (const sc of scenarios) {
    for (const seed of [1, 2, 3]) {
      const r = runNetSim({ ...sc, seed, ticks: 7200 });
      const ok = !r.desync && !r.replayMismatch && r.hashesCompared > 10;
      if (!ok) fail++;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${sc.name} seed=${seed} frames=${r.frames} confirmed=${r.confirmed} hashes=${r.hashesCompared}` +
        ` rollbacks=${r.stats[0].rollbacks}/${r.stats[1].rollbacks} maxRb=${r.stats[0].maxRollback}/${r.stats[1].maxRollback}` +
        ` avgRb=${(r.stats[0].rolledFrames / Math.max(1, r.stats[0].rollbacks)).toFixed(1)} stallTicks=${r.stats[0].stallTicks}/${r.stats[1].stallTicks}` +
        ` maxStall=${r.maxStall} timedOut=${r.timedOut} round=${r.rounds} wins=${r.wins}` +
        (r.desync ? ` DESYNC@${JSON.stringify(r.desync)}` : '') + (r.replayMismatch ? ` REPLAY-MISMATCH@${JSON.stringify(r.replayMismatch)}` : ''));
    }
  }
  // every fighter, every Special and Super, infinite meter, under 120ms ±40 / 8% loss
  const KEYS = ['sp', 'spF', 'spD', 'su'];
  const NF = 10; // roster size
  for (let a = 0; a < NF; a++) {
    const b = (a + 1 + (a % 2)) % NF;
    const r = runNetSim({ latency: 120, jitter: 40, loss: 0.08, seed: 10 + a, ticks: 5400, chars: [a, b], infMeter: true });
    const used = r.replayCounts;
    const ok = !r.desync && !r.replayMismatch && r.hashesCompared > 10 && (used.super || 0) > 0 && (used.move || 0) > 0;
    if (!ok) fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'} powers online chars=${a},${b} hashes=${r.hashesCompared} supers=${used.super || 0} specials+moves=${used.move || 0}` +
      ` objects(node/seed/barrier)=${(used.node || 0)}/${(used.seed || 0)}/${(used.barrier || 0)} proj=${used.proj || 0} rollbacks=${r.stats[0].rollbacks} maxRb=${r.stats[0].maxRollback}` +
      (r.desync ? ' DESYNC' : '') + (r.replayMismatch ? ' REPLAY-MISMATCH' : ''));
  }
  if (fail) { console.log(fail + ' scenario(s) failed'); process.exit(1); }
  console.log('all network scenarios passed');
}
