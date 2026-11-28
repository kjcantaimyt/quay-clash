// Production-mode safety checks: starts the real server the way a host would
// (NODE_ENV=production) and checks the safe defaults.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? '  ' + info : ''}`); if (!ok) failed++; };
const clean = { ...process.env, STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '', RESEND_API_KEY: '', PAYMENTS: '', ALLOW_TEST_CHECKOUT: '', PUBLIC_URL: '' };

function start(env, port) {
  const srv = spawn(process.execPath, ['server.js', String(port)], { cwd: ROOT, env: { ...clean, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  const ready = new Promise((res) => {
    srv.stdout.on('data', (d) => { out += d; if (String(d).includes('running')) res('running'); });
    srv.stderr.on('data', (d) => { out += d; });
    srv.on('exit', (code) => res('exit:' + code));
    setTimeout(() => res('timeout'), 8000);
  });
  return { srv, ready, log: () => out };
}

const DB = path.join(os.tmpdir(), `qc-prod-${process.pid}.json`);
try {
  // refuses to start without PUBLIC_URL
  let s = start({ NODE_ENV: 'production', QC_DB: DB }, 19500 + (process.pid % 300));
  let r = await s.ready;
  check('production refuses to start without PUBLIC_URL', r.startsWith('exit') && /PUBLIC_URL/.test(s.log()));
  // refuses a live Stripe key
  s = start({ NODE_ENV: 'production', QC_DB: DB, PUBLIC_URL: 'https://quay.example.test', STRIPE_SECRET_KEY: 'sk_live_notreal' }, 19800 + (process.pid % 100));
  r = await s.ready;
  check('a live Stripe key is refused unless explicitly allowed', r.startsWith('exit') && /live Stripe key/.test(s.log()));

  // normal production start
  const PORT = 20000 + (process.pid % 1000), BASE = `http://127.0.0.1:${PORT}`;
  s = start({ NODE_ENV: 'production', QC_DB: DB, PUBLIC_URL: 'https://quay.example.test', TRUST_PROXY: '1' }, PORT);
  r = await s.ready;
  check('production starts with PUBLIC_URL set', r === 'running', r);
  const H = { 'content-type': 'application/json', 'x-qc': '1' };
  let res = await fetch(`${BASE}/api/status`); let j = await res.json();
  check('coin packs are OFF by default in production (no free test checkout)', j.payments === 'off' && j.dev === false, JSON.stringify(j));
  res = await fetch(`${BASE}/pay/test/ord_${'0'.repeat(24)}`);
  check('the built-in test checkout is disabled', res.status === 404);
  res = await fetch(`${BASE}/api/signup`, { method: 'POST', headers: H, body: JSON.stringify({ email: 'prod@example.test', name: 'Prod', password: 'prod-pass-123' }) });
  const cookie = res.headers.get('set-cookie') || '';
  check('session cookie is Secure, HttpOnly, SameSite=Lax', res.status === 201 && /Secure/.test(cookie) && /HttpOnly/.test(cookie) && /SameSite=Lax/.test(cookie));
  res = await fetch(`${BASE}/api/checkout`, { method: 'POST', headers: { ...H, cookie: cookie.split(';')[0] }, body: JSON.stringify({ pack: 'pack_s' }) });
  check('starting a checkout is refused while payments are off', res.status === 503);
  res = await fetch(`${BASE}/api/password/forgot`, { method: 'POST', headers: { ...H, host: 'evil.example' }, body: JSON.stringify({ email: 'prod@example.test' }) });
  check('forgot-password still answers generically', res.status === 200);
  res = await fetch(`${BASE}/api/dev/outbox`);
  check('the dev mail outbox is hidden', res.status === 404);
  const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
  const mail = db.outbox[db.outbox.length - 1] || {};
  check('reset links are not stored in the database in production', !mail.link && !mail.body && Object.keys(db.resets).length === 1);
  res = await fetch(`${BASE}/`);
  check('static pages send no-referrer and nosniff headers', res.headers.get('referrer-policy') === 'no-referrer' && res.headers.get('x-content-type-options') === 'nosniff');
  res = await fetch(`${BASE}/api/webhooks/stripe`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=00' }, body: '{}' });
  check('Stripe webhooks are rejected when no webhook secret is configured', res.status === 404);
  s.srv.kill();
} catch (e) { console.error(e); failed++; }
finally { try { fs.unlinkSync(DB); } catch {} }
console.log(failed ? `${failed} production check(s) failed` : 'all production-mode checks passed');
process.exitCode = failed ? 1 : 0;
