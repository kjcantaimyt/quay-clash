// Signature powers, Supers and meter — each checked by running the simulation.
import { createMatch, step, BTN, SUB, FD, S, resetRound, nodeInfo, trapInfo, hashState, cloneState } from '../src/sim/sim.js';
import { RULES } from '../src/data/fighters.js';
let fails = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!cond) fails++; };
const F = BTN.R;
const ID = Object.fromEntries(FD.map((f, i) => [f.id, i]));
function mk(a, d, gap) {
  const s = createMatch({ chars: [ID[a], ID[d]], training: 1 });
  resetRound(s, { gap: gap * SUB });
  return s;
}
function run(s, n, fn) { const evs = []; for (let t = 0; t < n; t++) { const ev = []; step(s, fn(t, s), ev); evs.push(...ev); } return evs; }

// ── Ato: Impact Store ──
{
  const s = mk('ato', 'adjoa', 26);
  run(s, 60, (t) => [BTN.GD, t === 0 || t === 24 ? BTN.LA : 0]);
  check('Ato stores impact when guarding hits', s.p[0].chg === 2, `chg=${s.p[0].chg}`);
  s.p[1].x = s.p[0].x + 32 * SUB;
  const ev = run(s, 120, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const hit = ev.find((e) => e.t === 'hit' && e.p === 0);
  check('Impact Release with 2 charges hits for 130 and knocks down', !!hit && hit.dmg === 130 && ev.some((e) => e.t === 'thud'), `dmg=${hit && hit.dmg}`);
  check('Release spends the charges', s.p[0].chg === 0);
  const s2 = mk('ato', 'adjoa', 70);
  const ev2 = run(s2, 80, (t) => [t === 0 ? BTN.SP : 0, t === 16 ? BTN.HA : 0]);
  check('A whiffed Impact Release is punished by Courier Roundhouse', ev2.some((e) => e.t === 'hit' && e.p === 1) && !ev2.some((e) => e.t === 'hit' && e.p === 0));
}
// ── Adjoa: Tailwind ──
{
  const s1 = mk('adjoa', 'ato', 120); let topJ = 0;
  run(s1, 80, (t, s) => { topJ = Math.max(topJ, s.p[0].y); return [t === 0 ? BTN.U : 0, 0]; });
  const s2 = mk('adjoa', 'ato', 120); let topU = 0;
  run(s2, 90, (t, s) => { topU = Math.max(topU, s.p[0].y); return [t === 0 ? BTN.SP | BTN.U : 0, 0]; });
  check('Updraft leaps higher than a normal jump', topU > topJ + 20 * SUB, `jump ${(topJ / SUB) | 0}px, updraft ${(topU / SUB) | 0}px`);
  const s3 = mk('adjoa', 'ato', 200);
  const x0 = s3.p[0].x; let lagSeen = 0;
  const ev3 = run(s3, 120, (t, s) => {
    if (s.p[0].st === S.LAND) lagSeen = Math.max(lagSeen, s.p[0].landLag);
    return [t === 0 ? BTN.U : t === 12 ? BTN.SP | F : t === 20 ? BTN.SP | F : 0, 0];
  });
  const bursts = ev3.filter((e) => e.t === 'burst').length;
  check('Wind Burst dashes forward in the air', s3.p[0].x - x0 > 60 * SUB, `travel ${((s3.p[0].x - x0) / SUB) | 0}px`);
  check('Only one burst per jump', bursts === 1, `bursts=${bursts}`);
  check('Landing after a burst has 14f of recovery', lagSeen === 14, `landLag=${lagSeen}`);
}
// ── Efua: Live Node ──
{
  const s = mk('efua', 'kwame', 60);
  let ev = run(s, 20, (t) => [t === 0 ? BTN.SP : 0, 0]);
  check('Efua plants one node', s.obj.filter((q) => q.k === 'node').length === 1 && ev.some((e) => e.t === 'node'));
  ev = run(s, 140, () => [0, 0]);
  check('Armed node zaps an opponent standing in its lane', ev.some((e) => e.t === 'hit' && e.mv === 'node'));
  const s2 = mk('efua', 'ato', 100);
  run(s2, 20, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const ev2 = run(s2, 30, (t) => [0, t === 0 ? BTN.HA : 0]);
  check('Opponent strike destroys the node', !s2.obj.some((q) => q.k === 'node') && ev2.some((e) => e.t === 'nodebreak'));
  const s3 = mk('efua', 'adjoa', 60);
  run(s3, 20, (t) => [t === 0 ? BTN.SP : 0, 0]);
  s3.p[0].x = 20 * SUB;
  s3.p[1].x = s3.obj[0].x;
  const ev3 = run(s3, 150, () => [0, 0]);
  check('Node is dark while Efua is pushed far from it', !ev3.some((e) => e.t === 'zap') && !nodeInfo(s3, s3.obj[0]).powered);
  const s4 = mk('efua', 'kwame', 60);
  run(s4, 40, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const ev4 = run(s4, 40, (t) => [t === 0 ? BTN.D | BTN.SP : 0, 0]);
  check('Surge detonates the node under the opponent', ev4.some((e) => e.t === 'detonate') && ev4.some((e) => e.t === 'hit' && e.mv === 'detonate'));
}
// ── Yaw: Sound Pulse ──
{
  const s = mk('yaw', 'ato', 110);
  const ev = run(s, 90, (t) => [t === 0 ? BTN.SP : 0, 0]);
  check('Sound Pulse hits a grounded opponent at midrange', ev.some((e) => e.t === 'hit' && e.mv === 'sp'));
  let ok = false;
  for (let j = 10; j <= 34 && !ok; j += 2) {
    const s2 = mk('yaw', 'ato', 110);
    const ev2 = run(s2, 90, (t) => [t === 0 ? BTN.SP : 0, t === j ? BTN.U : 0]);
    if (!ev2.some((e) => e.t === 'hit')) ok = true;
  }
  check('Jumping over the pulse avoids it', ok);
  const s3 = mk('yaw', 'ato', 230);
  const ev3 = run(s3, 120, (t) => [t === 0 ? BTN.SP : 0, 0]);
  check('Pulse fades before full screen (230px)', !ev3.some((e) => e.t === 'hit') && s3.proj.length === 0);
}
// ── Kwame: Plank Barrier & Keel Haul ──
{
  const s = mk('kwame', 'ato', 80);
  run(s, 20, (t) => [t === 0 ? BTN.SP : 0, 0]);
  check('Kwame raises a barrier', s.obj.some((q) => q.k === 'barrier'));
  s.p[1].x = s.obj[0].x + 22 * SUB;
  const evb = run(s, 110, (t) => [0, t % 14 === 0 ? BTN.L | BTN.LA : BTN.L]);
  const absorbed = evb.filter((e) => e.t === 'barrierhit' || e.t === 'barrierbreak').length;
  check('Barrier absorbs strikes and breaks after 3', absorbed === 3 && !s.obj.some((q) => q.k === 'barrier'), `absorbed=${absorbed}`);
  const s2 = mk('kwame', 'ato', 200);
  run(s2, 20, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const ev2 = run(s2, 140, () => [0, 0]);
  check('Barrier expires on its own after ~2s', !s2.obj.some((q) => q.k === 'barrier') && ev2.some((e) => e.t === 'barrierfade'));
  const s3 = mk('kwame', 'ato', 40);
  const ev3 = run(s3, 90, (t) => [t === 0 ? BTN.R | BTN.SP : 0, BTN.GD]);
  const h = ev3.find((e) => e.t === 'hit' && e.mv === 'spF');
  check('Keel Haul grabs a guarding opponent for 190', !!h && h.dmg === 190, `dmg=${h && h.dmg}`);
  const s4 = mk('kwame', 'ato', 120);
  const ev4 = run(s4, 60, (t) => [t === 0 ? BTN.R | BTN.SP : 0, 0]);
  check('Keel Haul whiffs out of range (slow, committal)', !ev4.some((e) => e.t === 'hit') && s4.p[0].st === S.IDLE);
}
// ── Akua: Vine Trap ──
{
  const s = mk('akua', 'ato', 90);
  run(s, 14, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const q = s.obj.find((o) => o.k === 'trap');
  check('Seed is planted with a visible sprout (not armed yet)', !!q && !trapInfo(q).armed);
  const t0 = s.frame;
  const evt = run(s, 80, () => [0, 0]);
  const sn = evt.find((e) => e.t === 'snare');
  const snareAt = sn ? sn.f - t0 : -1;
  check('Trap arms after 45 frames, then snares', snareAt >= 30 && snareAt <= 46, `snared ${snareAt}f later`);
  check('Snared opponent is held in hitstun', s.p[1].snared === 1 && s.p[1].st === S.HITSTUN);
  const s2 = mk('akua', 'ato', 150);
  run(s2, 14, (t) => [t === 0 ? BTN.SP : 0, 0]);
  const ev2 = run(s2, 300, () => [0, 0]);
  check('Untouched trap wilts away', ev2.some((e) => e.t === 'trapwilt') && !s2.obj.length);
}
// ── Supers & meter ──
{
  const ranges = { ato: 40, adjoa: 50, efua: 120, yaw: 120, kwame: 40, akua: 120, esi: 50, kofi: 120, naa: 50, kwesi: 50 };
  for (const id of Object.keys(ID)) {
    const s = mk(id, 'kwame', ranges[id]);
    let ev = run(s, 10, (t) => [t === 0 ? BTN.SU : 0, 0]);
    check(`${id}: Super needs a full meter`, !ev.some((e) => e.t === 'super'));
    s.p[0].meter = RULES.meterMax;
    ev = run(s, 200, (t) => [t === 0 ? BTN.SU : 0, 0]);
    const sup = ev.find((e) => e.t === 'super'), hits = ev.filter((e) => e.t === 'hit' && e.p === 0), total = hits.reduce((a, e) => a + e.dmg, 0);
    const cine = ev.some((e) => e.t === 'cine') || hits.some((e) => e.tick);
    check(`${id}: ${FD[ID[id]].moves.su.name} freezes, spends meter, plays a ${hits.length}-hit cinematic`, !!sup && s.p[0].meter < 300 && cine && hits.length >= 4 && total >= 240, `hits=${hits.length} total=${total}`);
  }
  const s = mk('ato', 'adjoa', 30);
  run(s, 40, (t) => [t === 0 ? BTN.HA : 0, 0]);
  check('Hitting builds meter for both fighters', s.p[0].meter > 0 && s.p[1].meter > 0, `attacker ${s.p[0].meter}, defender ${s.p[1].meter}`);
}
// ── follow-up specials: press Special again mid-move ──
{
  const F2 = { ato: ['spF', 'spF2', 40], adjoa: ['spD', 'spD2', 30], efua: ['spF', 'spF2', 70], yaw: ['spF', 'spF2', 30], kwame: ['spD', 'spD2', 46], akua: ['spD', 'spD2', 40], esi: ['sp', 'sp2', 30], kofi: ['spD', 'spD2', 30], naa: ['sp', 'sp2', 60] };
  for (const [id, [base, fol, gap]] of Object.entries(F2)) {
    const dirBit = base === 'spF' ? F : base === 'spD' ? BTN.D : 0;
    let ok = null;
    for (const g of [gap, 30, 50]) for (let w = 4; w <= 40 && !ok; w++) {
      const s = mk(id, 'kwame', g);
      const ev = run(s, 150, (t) => [t === 0 ? dirBit | BTN.SP : t === w ? BTN.SP : 0, 0]);
      if (ev.some((e) => e.t === 'hit' && e.p === 0 && e.mv === fol)) ok = { w, hits: ev.filter((e) => e.t === 'hit' && e.p === 0).map((e) => e.mv).join('>') };
    }
    check(`${id}: ${FD[ID[id]].moves[base].name} > ${FD[ID[id]].moves[fol].name} follow-up connects`, !!ok, ok ? `press 2nd Special at frame ${ok.w}: ${ok.hits}` : '');
  }
}
// ── determinism of all object types through save/restore ──
{
  const s = mk('efua', 'akua', 100);
  const inputs = (t) => [t === 0 ? BTN.SP : t === 40 ? BTN.R | BTN.SP : 0, t === 2 ? BTN.SP : t === 30 ? BTN.L | BTN.SP : 0];
  for (let t = 0; t < 30; t++) step(s, inputs(t), []);
  const snap = cloneState(s);
  for (let t = 30; t < 160; t++) step(s, inputs(t), []);
  const s2 = cloneState(snap);
  for (let t = 30; t < 160; t++) step(s2, inputs(t), []);
  check('Nodes, traps and projectiles survive snapshot/restore identically', hashState(s) === hashState(s2));
}
if (fails) { console.log(`${fails} power test(s) failed`); process.exit(1); } else console.log('all power tests passed');
