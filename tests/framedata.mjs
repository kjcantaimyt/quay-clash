// Prints a frame-data table measured by actually running the simulation.
import { measure, runCombo, FD } from './harness.mjs';
export function frameTable() {
  const rows = [];
  for (let a = 0; a < 2; a++) {
    for (const key of ['5L', '5H', '2L', '2H', 'spF', 'spD', 'throw']) {
      const m = FD[a].moves[key];
      const gap = key === '5H' || key === 'spF' ? 34 : 26;
      const hit = measure(a, 1 - a, key, { gap });
      const blk = m.counter || key === 'throw' ? { adv: null, result: '-' } : measure(a, 1 - a, key, { block: true, gap });
      rows.push({ fighter: FD[a].id, key, name: m.name, startup: m.startup + 1, active: m.active || 0, recovery: m.recovery || 0,
        dmg: m.dmg || (m.proj && m.proj.dmg) || 0, level: m.level || '-', onHit: hit.result === 'hit' ? hit.adv : hit.result,
        onBlock: blk.result === 'block' ? blk.adv : blk.result });
    }
  }
  return rows;
}
if (process.argv[1].endsWith('framedata.mjs')) {
  console.table(frameTable());
  const combos = [
    [0, ['2L', '5L', '5H', 'spF']], [0, ['5L', '5H', 'spF']], 
    [1, ['2L', '2L', '5H', 'spF']], [1, ['2L', '5H', 'spD']], [1, ['2L', 'spD']], [1, ['5L', '5H', 'spF']], [0, ['jump','wait27','jH','2L','5L','5H','spF'], 70], [1, ['jump','wait30','jH','2L','5H','spF'], 90],
  ];
  let bad = 0;
  for (const [a, keys, gap] of combos) {
    const r = runCombo(a, 1 - a, keys, gap ? { gap } : {});
    const want = keys.filter((k) => !k.startsWith('wait') && k !== 'jump').length;
    const ok = r.hits >= want; if (!ok) bad++;
    console.log(ok ? 'PASS' : 'FAIL', FD[a].id, keys.filter((k) => !k.startsWith('wait')).join(' > '), `hits=${r.hits}/${want} dmg=${r.damage}`);
  }
  if (bad) { console.log(bad + ' combo(s) dropped'); process.exit(1); }
}
