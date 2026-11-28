// Two headless game clients playing online through the REAL relay server
// (server.js) — the same OnlineRoom / RollbackSession / RelayTransport code the
// browser build uses, with bots on the controls. For each arena: create room →
// join by code → pick fighters + arena → full best-of-3 → rematch → full match.
// Usage: node tools/headless-pair.mjs [--url ws://localhost:8787/ws] [--lat 80 --jit 20 --loss 0.05] [--round 20] [--inf]
import { OnlineRoom } from '../src/net/online.js';
import { RelayTransport, impair } from '../src/net/transport.js';
import { makeBot } from '../src/input/bot.js';
import { PH, FD } from '../src/sim/sim.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('url', 'ws://localhost:8787/ws'), LAT = +arg('lat', 80), JIT = +arg('jit', 20), LOSS = +arg('loss', 0.05), ROUND = +arg('round', 20);
const INF = process.argv.includes('--inf');
const RULESET = { classic: {}, sudden: { winsNeeded: 1, hpPct: 40 }, ft3: { winsNeeded: 3 } }[arg('rules', 'classic')] || {};
const STAGES = (arg('stages', '0,1,2,3,4,5,6')).split(',').map(Number);

async function pair(stage, chars, seed) {
  const mk = () => impair(new RelayTransport(URL), { latency: LAT, jitter: JIT, loss: LOSS });
  const th = mk(); const code = await th.create();
  const host = new OnlineRoom({ transport: th, role: 'host', code, roundSec: ROUND, stage, infMeter: INF, rules: RULESET });
  const tg = mk(); await tg.join(code);
  const guest = new OnlineRoom({ transport: tg, role: 'guest', code, roundSec: ROUND, stage });
  host.stageCount = 7;
  const rooms = [host, guest], bots = [makeBot(seed), makeBot(seed + 1)];
  const res = { stage, code, chars, matches: [], desync: null, hashes: 0, maxRb: 0, rollbacks: 0, supers: 0, specials: 0 };
  return new Promise((resolve, reject) => {
    let readied = false, done = false, lastMatch = 0;
    const t0 = Date.now();
    const iv = setInterval(() => {
      for (const [k, r] of rooms.entries()) {
        if (r.status === 'closed') { clearInterval(iv); reject(new Error('closed: ' + r.error)); return; }
        if (r.status === 'lobby' && !r.me.ready) { r.setChar(chars[k]); r.setStage(stage); r.setReady(true); readied = true; }
        if (r.status === 'match') {
          r.tick(bots[k]());
          const s = r.session.state;
          if (r.matchOver() && !r.me.rematch && r.matchId < 2) r.wantRematch();
        }
      }
      const s = host.session && host.session.state;
      if (host.matchId !== lastMatch && host.matchId > 0) { lastMatch = host.matchId; }
      for (const r of rooms) if (r.session && r.session.desync) res.desync = r.session.desync;
      if (host.matchOver() && host.matchId === 2 && guest.matchOver() && guest.matchId === 2 && !done) {
        done = true; clearInterval(iv);
        for (const r of rooms) { res.hashes += r.session.stats.hashesChecked; res.maxRb = Math.max(res.maxRb, r.session.stats.maxRollback); res.rollbacks += r.session.stats.rollbacks; }
        res.matches.push({ id: host.matchId, winner: s.matchWinner, wins: s.wins, stageInState: s.stage, guestStage: guest.session.state.stage, sameFrame: s.frame === guest.session.state.frame });
        res.secs = ((Date.now() - t0) / 1000).toFixed(0);
        host.leave(); guest.leave();
        resolve(res);
      }
      if (Date.now() - t0 > 600e3) { clearInterval(iv); reject(new Error('timeout')); }
    }, 1000 / 60);
    // count supers/specials via the event hook
    for (const r of rooms) r.onEvents = (ev) => { for (const e of ev) { if (e.t === 'super') res.supers++; if (e.t === 'move' && e.sp) res.specials++; } };
  });
}

const runs = STAGES.map((st, i) => pair(st, [i % 8, (i + 3) % 8], 100 + i * 7).then((r) => { console.log(
  `${r.desync ? 'FAIL' : 'PASS'} arena ${st} room ${r.code} chars=${r.chars.map((c) => FD[c].id)} 2 matches (rematch ok) final wins=${r.matches[0].wins} ` +
  `stage agreed host=${r.matches[0].stageInState} guest=${r.matches[0].guestStage} hashes=${r.hashes} rollbacks=${r.rollbacks} maxRb=${r.maxRb} ` +
  `supers=${r.supers} specials=${r.specials} ${r.secs}s` + (r.desync ? ' DESYNC ' + JSON.stringify(r.desync) : '')); return r; }));
Promise.allSettled(runs).then((rs) => {
  const bad = rs.filter((x) => x.status === 'rejected' || x.value.desync);
  rs.filter((x) => x.status === 'rejected').forEach((x) => console.log('FAIL', x.reason.message));
  console.log(bad.length ? `${bad.length} arena run(s) failed` : `all ${rs.length} arenas: full match + rematch online, no desync`);
  process.exit(bad.length ? 1 : 0);
});
