// End-to-end API test: starts the real server on a spare port with a throwaway
// database, then walks the account → story → shop → payment flow over HTTP.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../src/data/campaign.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 18000 + Math.floor(Math.random() * 2000);
const DB = path.join(os.tmpdir(), `qc-test-${process.pid}-${Date.now()}.json`);
const BASE = `http://127.0.0.1:${PORT}`;
let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? '  ' + info : ''}`); if (!ok) failed++; };

const srv = spawn(process.execPath, ['server.js', String(PORT)], { cwd: ROOT, env: { ...process.env, QC_DB: DB, NODE_ENV: 'development', STRIPE_SECRET_KEY: '', PAYMENTS: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((res, rej) => { srv.stdout.on('data', (d) => { if (String(d).includes('running')) res(); }); srv.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('timeout')), 8000); });

// a tiny client with its own cookie jar
function client() {
  let cookie = '';
  const call = async (method, p, body, extra = {}) => {
    const r = await fetch(BASE + p, { method, redirect: 'manual', headers: { 'content-type': 'application/json', 'x-qc': '1', ...(cookie ? { cookie } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const m = /qc_session=([^;]*)/.exec(sc); cookie = m && m[1] ? `qc_session=${m[1]}` : ''; }
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text(), location: r.headers.get('location') };
  };
  return { get: (p) => call('GET', p), post: (p, b, h) => call('POST', p, b, h), form: (p) => call('POST', p, null, { 'content-type': 'application/x-www-form-urlencoded' }) };
}
const A = client(), B = client();
try {
  // ── accounts ──
  let r = await A.post('/api/signup', { email: 'ama@example.test', name: 'Ama', password: 'harbour-123' });
  check('sign up creates an account and signs in', r.status === 201 && r.body.profile.coins === 0 && r.body.profile.progress.checkpoint.level === 'l1');
  r = await B.post('/api/signup', { email: 'yaw@example.test', name: 'Kojo', password: 'pier-4567' });
  check('a second account can sign up', r.status === 201);
  r = await A.post('/api/signup', { email: 'AMA@example.test', name: 'Copy', password: 'harbour-123' });
  check('duplicate email is refused (case-insensitive)', r.status === 409);
  r = await A.post('/api/signup', { email: 'x@example.test', name: 'X', password: 'short' });
  check('weak password is refused', r.status === 400);
  r = await A.post('/api/story/checkpoint', { level: 'l1', stage: 0, fighter: 'ato' }, { 'x-qc': '' });
  check('state change without the X-QC header is refused (CSRF)', r.status === 403);

  // ── story progress ──
  r = await A.post('/api/story/complete', { level: 'l2', fighter: 'ato' });
  check('a locked level cannot be completed', r.status === 400);
  r = await A.post('/api/story/complete', { level: 'l1', fighter: 'ato' });
  check('completing level 1 awards its coins and unlocks level 2', r.status === 200 && r.body.coins === LEVELS[0].reward && r.body.profile.coins === 100 && r.body.next === 'l2' && r.body.profile.progress.checkpoint.level === 'l2', JSON.stringify({ coins: r.body.coins, bal: r.body.profile && r.body.profile.coins }));
  r = await A.post('/api/story/complete', { level: 'l1', fighter: 'ato' });
  check('replaying a cleared level pays the smaller replay reward', r.body.coins === 20 && r.body.profile.coins === 120);
  r = await A.post('/api/story/complete', { level: 'l2', fighter: 'ato', rid: 'retry-test-1' });
  const once = r.body.profile.coins;
  r = await A.post('/api/story/complete', { level: 'l2', fighter: 'ato', rid: 'retry-test-1' });
  check('a retried save (same request id) is not applied twice', r.status === 200 && r.body.replayed === true && r.body.profile.coins === once, `balance ${r.body.profile.coins}`);
  r = await A.post('/api/story/checkpoint', { level: 'l3', stage: 0, fighter: 'esi' });
  check('checkpoint saves the current level and fighter', r.status === 200 && r.body.profile.progress.checkpoint.level === 'l3' && r.body.profile.progress.fighter === 'esi');
  r = await A.post('/api/story/checkpoint', { level: 'l5', stage: 1, hp: 0.5, fighter: 'esi' });
  check('checkpoint in a locked level is refused', r.status === 400);

  // ── sign out, sign back in, resume ──
  await A.post('/api/logout');
  r = await A.get('/api/me');
  check('signing out ends the session', r.body.profile === null);
  r = await A.post('/api/login', { email: 'ama@example.test', password: 'wrong-pass' });
  check('wrong password is refused', r.status === 401);
  r = await A.post('/api/login', { email: 'ama@example.test', password: 'harbour-123' });
  check('signing back in resumes coins and checkpoint', r.status === 200 && r.body.profile.coins === 120 + 120 && r.body.profile.progress.checkpoint.level === 'l3');

  // ── separate saves ──
  r = await B.get('/api/me');
  check('the second account has its own, untouched save', r.body.profile.coins === 0 && Object.keys(r.body.profile.progress.cleared).length === 0 && r.body.profile.progress.checkpoint.level === 'l1');

  // ── password reset ──
  r = await B.post('/api/password/forgot', { email: 'yaw@example.test' });
  const mail = (await B.get('/api/dev/outbox')).body.mail.find((m) => m.to === 'yaw@example.test');
  const token = mail && new URL(mail.link).searchParams.get('reset');
  check('forgot-password sends a reset link (dev outbox)', r.status === 200 && !!token);
  r = await B.post('/api/password/forgot', { email: 'nobody@example.test' });
  check('forgot-password gives the same reply for unknown emails', r.status === 200);
  r = await B.post('/api/password/reset', { token, password: 'new-pier-890' });
  check('reset sets a new password', r.status === 200);
  r = await B.post('/api/password/reset', { token, password: 'again-again-1' });
  check('a reset link works only once', r.status === 400);
  r = await B.post('/api/login', { email: 'yaw@example.test', password: 'new-pier-890' });
  check('sign in with the new password', r.status === 200);

  // ── shop ──
  r = await A.post('/api/shop/buy', { item: 'naa' });
  check('cannot buy without enough coins', r.status === 402);
  for (const lv of LEVELS.slice(1)) await A.post('/api/story/complete', { level: lv.id, fighter: 'ato' });
  r = await A.get('/api/me');
  const afterStory = r.body.profile.coins;
  check('clearing the campaign earns enough for an exclusive', afterStory >= 1500, `balance ${afterStory}`);
  r = await A.post('/api/shop/buy', { item: 'naa' });
  check('buying Captain Naa spends 1500 and adds her', r.status === 200 && r.body.profile.coins === afterStory - 1500 && r.body.profile.owned.includes('naa'));
  r = await A.post('/api/shop/buy', { item: 'naa' });
  check('buying the same fighter twice is refused', r.status === 409 && (await A.get('/api/me')).body.profile.coins === afterStory - 1500);
  r = await B.get('/api/me');
  check('the purchase does not appear on the other account', !r.body.profile.owned.includes('naa'));

  // ── coin pack: test checkout, success ──
  let bal = (await A.get('/api/me')).body.profile.coins;
  r = await A.post('/api/checkout', { pack: 'pack_m' });
  check('checkout shows the price and coins before paying', r.status === 200 && r.body.price === '$1.99' && r.body.coins === 1200 && r.body.mode === 'test');
  const order1 = r.body.order, pay1 = new URL(r.body.url).pathname;
  r = await A.get(`/api/orders/${order1}`);
  check('nothing is credited before payment', r.body.order.status === 'pending' && r.body.balance === bal);
  r = await A.form(`${pay1}/pay`);
  check('test checkout redirects back with success', r.status === 303 && r.location.includes('checkout=success'));
  r = await A.get(`/api/orders/${order1}`);
  check('coins credited after the verified notification', r.body.order.status === 'paid' && r.body.balance === bal + 1200, `balance ${r.body.balance}`);
  r = await A.post(`/api/dev/replay/${order1}`);
  const after = (await A.get('/api/me')).body.profile.coins;
  check('a repeated payment notification does not credit twice', r.body.duplicate === true && after === bal + 1200);
  r = await A.form(`${pay1}/pay`);
  check('paying the same order again does not credit twice', (await A.get('/api/me')).body.profile.coins === bal + 1200);
  // forged notification
  const forged = await fetch(`${BASE}/api/webhooks/test`, { method: 'POST', headers: { 'content-type': 'application/json', 'qc-signature': 't=1,v1=deadbeef' }, body: '{}' });
  check('a notification with a bad signature is rejected', forged.status === 400);

  // ── coin pack: cancel ──
  bal = (await A.get('/api/me')).body.profile.coins;
  r = await A.post('/api/checkout', { pack: 'pack_l' });
  const order2 = r.body.order, pay2 = new URL(r.body.url).pathname;
  r = await A.form(`${pay2}/cancel`);
  check('cancel redirects back with canceled', r.status === 303 && r.location.includes('checkout=cancel'));
  r = await A.get(`/api/orders/${order2}`);
  check('a canceled payment leaves the balance unchanged', r.body.order.status === 'canceled' && r.body.balance === bal);
  r = await A.form(`${pay2}/pay`);
  check('a canceled order cannot be paid afterwards', (await A.get('/api/me')).body.profile.coins === bal);

  // ── coin pack: declined card ──
  r = await A.post('/api/checkout', { pack: 'pack_s' });
  const order3 = r.body.order, pay3 = new URL(r.body.url).pathname;
  r = await A.form(`${pay3}/decline`);
  check('a declined payment redirects back with failed', r.status === 303 && r.location.includes('checkout=failed'));
  r = await A.get(`/api/orders/${order3}`);
  check('a failed payment leaves the balance unchanged', r.body.order.status === 'failed' && r.body.balance === bal);
  r = await B.get(`/api/orders/${order1}`);
  check('one account cannot read another account\'s order', r.status === 404);

  // ── static safety ──
  r = await fetch(`${BASE}/data/quayclash.json`);
  check('the database is never served as a static file', r.status === 404);
} catch (e) { console.error(e); failed++; }
finally { srv.kill(); try { fs.unlinkSync(DB); } catch {} }
console.log(failed ? `${failed} account/payment test(s) failed` : 'all account, story, shop and payment tests passed');
process.exitCode = failed ? 1 : 0;
