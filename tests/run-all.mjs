// Runs every headless test suite.
import { spawnSync } from 'node:child_process';
const suites = ['tests/rules.test.mjs', 'tests/powers.test.mjs', 'tests/matchup.test.mjs', 'tests/trials.test.mjs', 'tests/framedata.mjs', 'tests/netsim.test.mjs', 'tests/voice.test.mjs', 'tests/accounts.test.mjs', 'tests/production.test.mjs'];
let failed = 0;
for (const s of suites) {
  console.log(`\n=== ${s} ===`);
  const r = spawnSync(process.execPath, [s], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
console.log(failed ? `\n${failed} suite(s) FAILED` : '\nALL SUITES PASSED');
process.exit(failed ? 1 : 0);
