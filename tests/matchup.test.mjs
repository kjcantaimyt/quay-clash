// Matchup "playtests": can each fighter contest space and punish predictable
// play? Each check sweeps reaction timings and reports how many frames work.
import { createMatch, step, BTN, SUB, FD, S, resetRound } from '../src/sim/sim.js';
let fails = 0;
const F = BTN.R, B = BTN.L; // P1 faces right, P2 faces left
const seqs = {
  '5L': [BTN.LA], '5H': [BTN.HA], '2L': [BTN.D | BTN.LA], '2H': [BTN.D | BTN.HA],
  sp1p1: [F | BTN.SP], sp1p2: [B | BTN.SP], sp2p1: [BTN.D | BTN.SP], sp2p2: [BTN.D | BTN.SP],
};
// p1Script/p2Script: (t, s) => bits
function sim(chars, gap, p1, p2, frames = 160, corner = false) {
  const s = createMatch({ chars, training: 1 });
  resetRound(s, corner ? { gap: gap * SUB, cx: 480 * SUB - 14 * SUB - (gap * SUB >> 1) } : { gap: gap * SUB });
  const hits = [0, 0];
  for (let t = 0; t < frames; t++) { const ev = []; step(s, [p1(t, s), p2(t, s)], ev); for (const e of ev) if (e.t === 'hit' || e.t === 'counter') hits[e.p]++; }
  return hits;
}
const at = (start, seq, hold = 0) => (t) => (t >= start && t < start + seq.length ? seq[t - start] : hold);
function window(name, tries, okFn) {
  const good = tries.filter(okFn);
  const ok = good.length > 0; if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: works on ${good.length}/${tries.length} reaction timings` + (good.length ? ` (frames ${good[0]}-${good[good.length - 1]})` : ''));
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// 1. Adjoa (P2) blocks Tidal Hook, then punishes with Snap Kick / Toe Poke
window('Adjoa punishes blocked Tidal Hook (-9) with Snap Kick', range(20, 60), (r) => {
  const h = sim([0, 1], 70, at(0, seqs.sp1p1), (t) => (t < r ? F : t === r ? BTN.LA : 0), 160, true);
  return h[1] >= 1;
});
// 2. Ato (P1) blocks Spoke Wheel, then punishes with his full combo
window('Ato punishes blocked Spoke Wheel (-43) with 2L>5L>5H>Tidal Hook', range(10, 70), (r) => {
  const combo = [BTN.D | BTN.LA, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, BTN.D, 0, BTN.LA, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, BTN.HA, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, BTN.D, BTN.D | F, F | BTN.LA];
  const h = sim([0, 1], 26, (t) => (t < r ? B : combo[t - r] || 0), at(0, seqs.sp2p2));
  return h[0] >= 3;
});
// 3. Adjoa whiff-punishes Ato's Bukom Cross from outside his range
window("Adjoa whiff-punishes Ato's Bukom Cross with Courier Roundhouse", range(0, 30), (r) => {
  const h = sim([0, 1], 64, at(0, seqs['5H']), at(r, seqs['5H']));
  return h[1] >= 1 && h[0] === 0;
});
// 4. Ato's Corner Counter beats a predictable Roundhouse
window('Ato Corner Counter catches a predictable Roundhouse', range(0, 20), (r) => {
  const h = sim([0, 1], 46, at(0, seqs.sp2p1), at(r, seqs['5H']));
  return h[0] >= 1 && h[1] === 0;
});
// 5. Ato anti-airs a jump-in with Dock Uppercut
window('Ato anti-airs Adjoa\'s jump-in with Dock Uppercut', range(10, 40), (r) => {
  const h = sim([0, 1], 90, at(r, seqs['2H']), (t) => (t === 0 ? BTN.U | B : t === 24 ? BTN.HA : 0));
  return h[0] >= 1 && h[1] === 0;
});
// 6. Adjoa's invincible Spoke Wheel beats Ato's jab pressure
window('Adjoa Spoke Wheel reversal beats a jab', range(-3, 4), (r) => {
  const h = sim([0, 1], 24, at(Math.max(0, r), seqs['5L']), at(Math.max(0, -r), seqs.sp2p2));
  return h[1] >= 1 && h[0] === 0;
});
// 7. Adjoa's Roundhouse out-ranges Ato's walk-in jab
window("Adjoa Roundhouse stuffs Ato's walk-in jab at range", range(0, 40), (r) => {
  const h = sim([0, 1], 80, (t) => (t < 14 ? F : t === 14 ? BTN.LA : 0), at(r, seqs['5H']));
  return h[1] >= 1 && h[0] === 0;
});
// 8. Ato's Tidal Hook goes through a predictable parcel and hits
window('Ato Tidal Hook punishes a predictable Express Parcel', range(0, 30), (r) => {
  const h = sim([0, 1], 90, at(r, seqs.sp1p1), at(0, [B | BTN.SP]));
  return h[0] >= 1 && h[1] === 0;
});
if (fails) { console.log(fails + ' matchup check(s) failed'); process.exit(1); } else console.log('all matchup checks passed');
