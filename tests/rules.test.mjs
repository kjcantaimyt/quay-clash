// Match-rule and determinism tests.
import { createMatch, step, hashState, cloneState, PH, S, BTN, SUB, FD, resetRound } from '../src/sim/sim.js';
import { makeBot } from '../src/input/bot.js';
let fails = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!cond) fails++; };
const run = (s, n, inputs = () => [0, 0], evs = []) => { for (let i = 0; i < n; i++) { const ev = []; step(s, inputs(i, s), ev); evs.push(...ev); } return evs; };
const toFight = (s) => run(s, 210);

// 1. timeout: higher health percentage wins
{
  const s = createMatch({ chars: [0, 1] }); toFight(s);
  s.p[0].hp = 600; s.p[1].hp = 900; s.timer = 2;
  const ev = run(s, 3);
  check('timeout → higher % health wins (Adjoa 900/950 vs Ato 600/1100)', s.phase === PH.ROUNDEND && s.roundWinner === 1, `winner=${s.roundWinner}`);
  check('timeout emits timeout event', ev.some((e) => e.t === 'timeout'));
}
// 2. timeout with equal % → draw round, nobody scores
{
  const s = createMatch({ chars: [0, 0] }); toFight(s);
  s.p[0].hp = 500; s.p[1].hp = 500; s.timer = 1;
  run(s, 300);
  check('equal-health timeout is a draw round', s.wins[0] === 0 && s.wins[1] === 0 && s.round === 2, `wins=${s.wins} round=${s.round}`);
}
// 3. simultaneous KO (mirror jab trade)
{
  const s = createMatch({ chars: [0, 0] }); toFight(s);
  resetRound(s, { gap: 30 * SUB }); s.phase = PH.FIGHT;
  s.p[0].hp = 10; s.p[1].hp = 10;
  const ev = run(s, 20, (i) => (i === 0 ? [BTN.LA, BTN.LA] : [0, 0]));
  check('simultaneous KO detected as double KO', s.phase === PH.ROUNDEND && s.roundWinner === -2 && ev.some((e) => e.t === 'doubleko'), `winner=${s.roundWinner}`);
  run(s, 300);
  check('double KO awards no round', s.wins[0] === 0 && s.wins[1] === 0 && s.round === 2);
}
// 4. best of three: p0 wins two rounds → match end
{
  const s = createMatch({ chars: [0, 1] });
  for (let r = 0; r < 2; r++) {
    toFight(s); resetRound(s, { gap: 30 * SUB }); s.phase = PH.FIGHT; s.p[1].hp = 5;
    run(s, 10, (i) => (i === 0 ? [BTN.LA, 0] : [0, 0]));
    run(s, 300);
  }
  check('2 round wins ends match', s.phase === PH.MATCHEND && s.matchWinner === 0 && s.wins[0] === 2, `phase=${s.phase} wins=${s.wins}`);
}
// 5. 1-1 then decider
{
  const s = createMatch({ chars: [1, 0] });
  for (const winner of [0, 1, 1]) {
    toFight(s); resetRound(s, { gap: 30 * SUB }); s.phase = PH.FIGHT; s.p[1 - winner].hp = 5;
    run(s, 12, (i) => (i === 0 ? (winner === 0 ? [BTN.LA, 0] : [0, BTN.LA]) : [0, 0]));
    run(s, 300);
  }
  check('round 3 decides a 1-1 match', s.phase === PH.MATCHEND && s.matchWinner === 1 && s.round === 3, `wins=${s.wins} round=${s.round}`);
}
// 6. five draw rounds → draw game
{
  const s = createMatch({ chars: [0, 1] });
  for (let r = 0; r < 5; r++) { toFight(s); s.timer = 1; s.p[0].hp = FD[0].hp; s.p[1].hp = FD[1].hp; run(s, 300); }
  check('five draw rounds → DRAW GAME', s.phase === PH.MATCHEND && s.matchWinner === -2, `winner=${s.matchWinner} round=${s.round}`);
}
// 7. throw tech
{
  const s = createMatch({ chars: [0, 1], training: 1 }); resetRound(s, { gap: 26 * SUB });
  const ev = run(s, 60, (i) => [i === 0 ? BTN.LA | BTN.HA : 0, i === 8 ? BTN.LA | BTN.HA : 0]);
  check('throw can be teched inside the window', ev.some((e) => e.t === 'tech') && s.p[1].hp === FD[1].hp);
  const s2 = createMatch({ chars: [0, 1], training: 1 }); resetRound(s2, { gap: 26 * SUB });
  run(s2, 80, (i) => [i === 0 ? BTN.LA | BTN.HA : 0, 0]);
  check('untech\'d throw deals damage', s2.p[1].hp === FD[1].hp - FD[0].moves.throw.dmg, `hp=${s2.p[1].hp}`);
}
// 8. low must be crouch-blocked, overhead must be stand-blocked
{
  const s = createMatch({ chars: [1, 0], training: 1 }); resetRound(s, { gap: 26 * SUB, cx: 480 * SUB - 14 * SUB - 13 * SUB });
  let ev = run(s, 30, (i) => [i === 0 ? BTN.D | BTN.LA : 0, BTN.R]);
  check('standing block loses to Toe Poke (low)', ev.some((e) => e.t === 'hit'));
  const s2 = createMatch({ chars: [1, 0], training: 1 }); resetRound(s2, { gap: 26 * SUB, cx: 480 * SUB - 14 * SUB - 13 * SUB });
  ev = run(s2, 30, (i) => [i === 0 ? BTN.D | BTN.LA : 0, BTN.R | BTN.D]);
  check('crouch block stops Toe Poke', ev.some((e) => e.t === 'block') && !ev.some((e) => e.t === 'hit'));
}
// 9. Tidal Hook passes through the parcel
{
  const s = createMatch({ chars: [0, 1], training: 1 }); resetRound(s, { gap: 90 * SUB });
  const ev = run(s, 80, (i) => [i === 4 ? BTN.R | BTN.SP : 0, i === 0 ? BTN.L | BTN.SP : 0]);
  const atoHit = ev.filter((e) => e.t === 'hit' && e.p === 1).length, adjHit = ev.filter((e) => e.t === 'hit' && e.p === 0).length;
  check('Tidal Hook is projectile-invulnerable and punishes Express Parcel', atoHit === 0 && adjHit === 1, `parcelHits=${atoHit} hookHits=${adjHit}`);
}
// 10. Corner Counter catches a strike
{
  const s = createMatch({ chars: [0, 1], training: 1 }); resetRound(s, { gap: 40 * SUB });
  const ev = run(s, 60, (i) => [i === 0 ? BTN.D | BTN.SP : 0, i === 2 ? BTN.HA : 0]);
  check('Corner Counter beats Courier Roundhouse', ev.some((e) => e.t === 'counter'));
}
// 11. replay determinism: same input log → identical hash at every frame
{
  const bots = [makeBot(11), makeBot(12)], log = [];
  const a = createMatch({ chars: [0, 1] }); const ha = [];
  for (let f = 0; f < 20000 && a.phase !== PH.MATCHEND; f++) { const inp = [bots[0](), bots[1]()]; log.push(inp); step(a, inp, []); ha.push(hashState(a)); }
  const b = createMatch({ chars: [0, 1] }); let same = true;
  for (let f = 0; f < log.length; f++) { step(b, log[f], []); if (hashState(b) !== ha[f]) { same = false; break; } }
  // save/restore mid-match then continue
  const c = createMatch({ chars: [0, 1] }); let snap = null; const mid = log.length >> 1;
  for (let f = 0; f < log.length; f++) { if (f === mid) { snap = cloneState(c); } step(c, log[f], []); }
  const d = cloneState(snap); for (let f = mid; f < log.length; f++) step(d, log[f], []);
  check(`replaying ${log.length}-frame input log reproduces every state hash`, same);
  check('restore mid-match snapshot and re-simulate → same final hash', hashState(d) === hashState(c), `final=${hashState(c).toString(16)}`);
  check('bot match reached a result', a.phase === PH.MATCHEND, `winner=${a.matchWinner} wins=${a.wins} rounds=${a.round}`);
}
if (fails) { console.log(`${fails} rule test(s) failed`); process.exit(1); } else console.log('all rule tests passed');
