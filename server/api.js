// Accounts, saves, story rewards, the coin shop and payments for Quay Clash.
// Zero dependencies (Node 18+). Mounted by server.js on /api/* and /pay/test/*.
//
// Security model
//   • Passwords: scrypt (N=16384) with a per-user salt; compared in constant time.
//   • Sessions: random 32-byte token in an HttpOnly, SameSite=Lax cookie; only
//     its SHA-256 is stored. Expire after 30 days. A password reset ends them all.
//   • CSRF: every state-changing /api call must send the `X-QC: 1` header (which a
//     cross-site form cannot), and a present Origin header must match the host.
//   • Coins are never written by the client: the server awards story rewards,
//     charges shop purchases and credits coin packs, and logs each change.
//   • Coin packs are credited only from a VERIFIED payment notification (Stripe
//     signature, or the signed test-mode equivalent), once per order.
//
// Environment
//   STRIPE_SECRET_KEY      sk_test_… enables Stripe Checkout (test mode). Live keys are
//                          refused unless STRIPE_ALLOW_LIVE=1.
//   STRIPE_WEBHOOK_SECRET  whsec_… used to verify Stripe webhooks.
//   PAYMENTS=off           disables coin packs. Without a Stripe key the built-in
//                          TEST CHECKOUT is used (no real money, clearly labelled).
//   NODE_ENV=production    hides the dev mail outbox and dev-only helpers, requires
//                          PUBLIC_URL, and turns the built-in test checkout OFF unless
//                          ALLOW_TEST_CHECKOUT=1 (otherwise anyone could mint free coins).
//   PUBLIC_URL             base URL for links in emails and checkout redirects (e.g.
//                          https://quay-clash.onrender.com). Never taken from the request
//                          in production, so reset links can't be pointed at another site.
//   RESEND_API_KEY, MAIL_FROM  send password-reset emails through Resend (resend.com).
//   TRUST_PROXY=1          trust X-Forwarded-For / -Proto from the host's proxy (Render etc.).
//   QC_DB                  database file (default data/quayclash.json).
import crypto from 'node:crypto';
import path from 'node:path';
import { Db } from './db.js';
import { LEVELS, levelById, levelIndex, REPLAY_RATE } from '../src/data/campaign.js';
import { EXCLUSIVES, COIN_PACKS, packById, formatPrice, COIN_NAME } from '../src/data/economy.js';

const DEV = process.env.NODE_ENV !== 'production';
const DAY = 86400e3;

export function createApi({ root, port }) {
  const db = new Db(process.env.QC_DB || path.join(root, 'data', 'quayclash.json'));
  const stripeKey = process.env.STRIPE_SECRET_KEY || '';
  if (stripeKey && !stripeKey.startsWith('sk_test_') && process.env.STRIPE_ALLOW_LIVE !== '1') throw new Error('Refusing a live Stripe key. Use an sk_test_ key, or set STRIPE_ALLOW_LIVE=1 when you are ready.');
  const PAY = process.env.PAYMENTS === 'off' ? 'off' : stripeKey ? 'stripe' : (DEV || process.env.ALLOW_TEST_CHECKOUT === '1') ? 'test' : 'off';
  if (!DEV && !process.env.PUBLIC_URL) throw new Error('Set PUBLIC_URL (e.g. https://your-app.onrender.com) before running with NODE_ENV=production.');
  if (stripeKey && !process.env.STRIPE_WEBHOOK_SECRET) console.warn('[payments] STRIPE_WEBHOOK_SECRET is not set: coin packs will never be credited until it is.');
  if (!DEV && !process.env.RESEND_API_KEY) console.warn('[mail] RESEND_API_KEY is not set: password-reset emails cannot be sent.');
  const TRUST_PROXY = process.env.TRUST_PROXY === '1';
  const TEST_SECRET = process.env.TEST_WEBHOOK_SECRET || 'whsec_local_' + crypto.randomBytes(16).toString('hex');

  // ── helpers ──
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const rid = (n = 16) => crypto.randomBytes(n).toString('hex');
  const now = () => Date.now();
  const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
  const checkPw = (pw, rec) => { const h = Buffer.from(hashPw(pw, rec.salt), 'hex'); return crypto.timingSafeEqual(h, Buffer.from(rec.hash, 'hex')); };
  const normEmail = (e) => String(e || '').trim().toLowerCase();
  const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
  const err = (status, code, message) => Object.assign(new Error(message), { status, code });
  const baseUrl = (req) => (process.env.PUBLIC_URL || `${(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${req.headers.host}`).replace(/\/$/, '');

  const limits = new Map();
  function rate(key, max, windowMs) {
    const t = now(), e = limits.get(key);
    if (!e || e.reset < t) { limits.set(key, { n: 1, reset: t + windowMs }); return; }
    if (++e.n > max) throw err(429, 'rate_limited', 'Too many attempts. Wait a few minutes and try again.');
  }
  setInterval(() => { const t = now(); for (const [k, e] of limits) if (e.reset < t) limits.delete(k); }, 60e3).unref();

  function cookieFor(req, token, maxAge) {
    const secure = process.env.COOKIE_SECURE === '1' || (TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').startsWith('https')) || String(process.env.PUBLIC_URL || '').startsWith('https');
    return `qc_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  }
  function sessionUser(req) {
    const m = /(?:^|;\s*)qc_session=([a-f0-9]{64})/.exec(req.headers.cookie || '');
    if (!m) return null;
    const s = db.data.sessions[sha(m[1])];
    if (!s || s.exp < now()) return null;
    return db.data.users[s.uid] || null;
  }
  function newSession(d, uid) { const token = rid(32); d.sessions[sha(token)] = { uid, exp: now() + 30 * DAY }; return token; }
  function ledger(d, uid, delta, reason, ref) { d.ledger.push({ uid, delta, reason, ref, ts: now() }); if (d.ledger.length > 20000) d.ledger.splice(0, d.ledger.length - 20000); }
  const freshProgress = () => ({ cleared: {}, checkpoint: { level: LEVELS[0].id, stage: 0 }, fighter: null });
  function profile(u) {
    return { id: u.id, email: u.email, name: u.name, coins: u.coins, owned: u.owned.slice(), progress: u.progress, rev: u.rev, savedAt: u.savedAt };
  }
  function touch(u) { u.rev = (u.rev || 0) + 1; u.savedAt = now(); }
  // a retried request with the same `rid` gets the original answer instead of being applied twice
  const replayed = (u, rid) => (rid && u.recent && u.recent[rid]) || null;
  function remember(x, rid, result) { if (!rid) return; x.recent = x.recent || {}; x.recent[rid] = result; const k = Object.keys(x.recent); if (k.length > 30) delete x.recent[k[0]]; }
  function unlocked(u, levelId) { const i = levelIndex(levelId); return i === 0 || (i > 0 && !!u.progress.cleared[LEVELS[i - 1].id]); }

  // ── mail (password resets) ──
  async function sendMail(to, subject, text) {
    const key = process.env.RESEND_API_KEY;
    if (!key) return false;
    try {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.MAIL_FROM || 'Quay Clash <onboarding@resend.dev>', to: [to], subject, text }) });
      if (!r.ok) { console.error('[mail] send failed:', r.status, (await r.text()).slice(0, 200)); return false; }
      return true;
    } catch (e) { console.error('[mail] send failed:', e.message); return false; }
  }

  // ── payments: credit exactly once ──
  function creditOrder(d, orderId, { amount, currency, via }) {
    const o = d.orders[orderId];
    if (!o) return 'unknown_order';
    if (o.credited) return 'already_credited';
    if (amount !== undefined && (amount !== o.amount || String(currency).toLowerCase() !== o.currency)) { o.status = 'failed'; o.note = 'amount mismatch'; return 'amount_mismatch'; }
    const u = d.users[o.uid]; if (!u) return 'unknown_user';
    o.credited = now(); o.status = 'paid'; o.via = via;
    u.coins += o.coins; touch(u);
    ledger(d, u.id, o.coins, 'coin_pack', o.id);
    return 'credited';
  }
  // Stripe-compatible signature: header "t=<unix>,v1=<hex hmac of `${t}.${body}`>"
  function verifySig(raw, header, secret) {
    const parts = Object.fromEntries(String(header || '').split(',').map((kv) => kv.split('=').map((s) => s.trim())).filter((p) => p.length === 2));
    const t = Number(parts.t), sigs = String(header || '').split(',').filter((p) => p.trim().startsWith('v1=')).map((p) => p.trim().slice(3));
    if (!t || !sigs.length) return false;
    if (Math.abs(now() / 1000 - t) > 300) return false;
    const expect = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
    return sigs.some((s) => s.length === expect.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expect)));
  }
  const sign = (raw, secret) => { const t = Math.floor(now() / 1000); return `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`; };
  function handlePaymentEvent(evt, via) {
    return db.tx((d) => {
      if (d.events[evt.id]) return { duplicate: true };
      d.events[evt.id] = now();
      const obj = (evt.data && evt.data.object) || {};
      const orderId = (obj.metadata && obj.metadata.order_id) || obj.client_reference_id;
      const o = d.orders[orderId];
      if (!o || o.session !== obj.id) return { ignored: 'no matching order' };
      switch (evt.type) {
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded':
          if (obj.payment_status !== 'paid') { o.status = 'processing'; return { processing: true }; }
          return { result: creditOrder(d, orderId, { amount: obj.amount_total, currency: obj.currency, via }) };
        case 'checkout.session.async_payment_failed':
          if (!o.credited) o.status = 'failed';
          return { result: 'failed' };
        case 'checkout.session.expired':
          if (!o.credited && o.status === 'pending') o.status = 'canceled';
          return { result: 'expired' };
        default: return { ignored: evt.type };
      }
    });
  }
  async function stripeCreateSession(o, pack, base) {
    const body = new URLSearchParams({
      mode: 'payment', client_reference_id: o.id, 'metadata[order_id]': o.id,
      success_url: `${base}/?checkout=success&order=${o.id}`, cancel_url: `${base}/?checkout=cancel&order=${o.id}`,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': pack.currency, 'line_items[0][price_data][unit_amount]': String(pack.amount),
      'line_items[0][price_data][product_data][name]': `${pack.coins} ${COIN_NAME} (${pack.name})`,
    });
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': o.id }, body });
    const j = await r.json();
    if (!r.ok) throw err(502, 'checkout_failed', (j.error && j.error.message) || 'Could not start checkout.');
    return { session: j.id, url: j.url };
  }

  // ── request plumbing ──
  const readBody = (req) => new Promise((res, rej) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > 64 * 1024) { rej(err(413, 'too_large', 'Request too large.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => res(Buffer.concat(chunks).toString('utf8')));
    req.on('error', rej);
  });
  const json = (res, status, obj, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }); res.end(JSON.stringify(obj)); };
  const html = (res, status, body) => { res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' }); res.end(body); };
  const redirect = (res, to) => { res.writeHead(303, { location: to, 'cache-control': 'no-store' }); res.end(); };
  const ip = (req) => String((TRUST_PROXY && req.headers['x-forwarded-for']) || req.socket.remoteAddress || '').split(',')[0].trim();

  // ── routes ──
  async function handle(req, res, url) {
    const p = url.pathname, method = req.method;
    // webhooks: raw body + signature, no cookies or CSRF header
    if (method === 'POST' && (p === '/api/webhooks/stripe' || p === '/api/webhooks/test')) {
      const raw = await readBody(req);
      const isStripe = p.endsWith('/stripe');
      const secret = isStripe ? process.env.STRIPE_WEBHOOK_SECRET : TEST_SECRET;
      if (!secret || (!isStripe && PAY !== 'test')) return json(res, 404, { error: 'not_enabled' });
      if (!verifySig(raw, req.headers[isStripe ? 'stripe-signature' : 'qc-signature'], secret)) return json(res, 400, { error: 'bad_signature' });
      let evt; try { evt = JSON.parse(raw); } catch { return json(res, 400, { error: 'bad_json' }); }
      return json(res, 200, { received: true, ...handlePaymentEvent(evt, isStripe ? 'stripe' : 'test') });
    }
    // hosted TEST checkout (only when no real provider is configured)
    if (p.startsWith('/pay/test/')) return testCheckout(req, res, url);
    if (!p.startsWith('/api/')) return false;

    if (method !== 'GET') {
      if (req.headers['x-qc'] !== '1') return json(res, 403, { error: 'csrf', message: 'Missing X-QC header.' });
      const origin = req.headers.origin;
      if (origin && new URL(origin).host !== req.headers.host) return json(res, 403, { error: 'origin' });
    }
    const body = method === 'GET' ? {} : await readBody(req).then((t) => (t ? JSON.parse(t) : {})).catch(() => { throw err(400, 'bad_json', 'Malformed request.'); });
    const me = sessionUser(req);
    const need = () => { if (!me) throw err(401, 'signed_out', 'Please sign in.'); return me; };

    if (p === '/api/status' && method === 'GET') return json(res, 200, { ok: true, accounts: true, payments: PAY, dev: DEV, signedIn: !!me });
    if (p === '/api/signup' && method === 'POST') {
      rate('signup:' + ip(req), 20, 3600e3);
      const email = normEmail(body.email), name = String(body.name || '').trim().slice(0, 16), pw = String(body.password || '');
      if (!validEmail(email)) throw err(400, 'email', 'Enter a valid email address.');
      if (pw.length < 8 || pw.length > 200) throw err(400, 'password', 'Use a password of at least 8 characters.');
      if (!/^[\w .'-]{2,16}$/.test(name)) throw err(400, 'name', 'Pick a player name of 2–16 letters or numbers.');
      const salt = rid(16), hash = hashPw(pw, salt);
      const out = db.tx((d) => {
        if (d.emails[email]) throw err(409, 'exists', 'An account with that email already exists. Try signing in.');
        const id = 'u_' + rid(8);
        d.users[id] = { id, email, name, pw: { salt, hash }, created: now(), coins: 0, owned: [], progress: freshProgress(), rev: 1, savedAt: now() };
        d.emails[email] = id;
        return { token: newSession(d, id), user: d.users[id] };
      });
      return json(res, 201, { profile: profile(out.user) }, { 'set-cookie': cookieFor(req, out.token, 30 * 86400) });
    }
    if (p === '/api/login' && method === 'POST') {
      const email = normEmail(body.email);
      rate('login:' + ip(req) + ':' + email, 10, 15 * 60e3);
      const u = db.data.users[db.data.emails[email]];
      // same work whether or not the account exists, so timing does not reveal accounts
      const ok = u ? checkPw(String(body.password || ''), u.pw) : (hashPw('x', 'decoy'), false);
      if (!ok) throw err(401, 'bad_login', 'Email or password is incorrect.');
      const token = db.tx((d) => newSession(d, u.id));
      return json(res, 200, { profile: profile(u) }, { 'set-cookie': cookieFor(req, token, 30 * 86400) });
    }
    if (p === '/api/logout' && method === 'POST') {
      const m = /(?:^|;\s*)qc_session=([a-f0-9]{64})/.exec(req.headers.cookie || '');
      if (m) db.tx((d) => { delete d.sessions[sha(m[1])]; });
      return json(res, 200, { ok: true }, { 'set-cookie': cookieFor(req, '', 0) });
    }
    if (p === '/api/me' && method === 'GET') { if (!me) return json(res, 200, { profile: null }); return json(res, 200, { profile: profile(me) }); }
    if (p === '/api/password/forgot' && method === 'POST') {
      rate('forgot:' + ip(req), 5, 3600e3);
      const email = normEmail(body.email), uid = db.data.emails[email];
      if (uid) {
        const token = rid(24), link = `${baseUrl(req)}/?reset=${token}`;
        const subject = 'Reset your Quay Clash password';
        const text = `Someone (hopefully you) asked to reset the password for your Quay Clash account.\n\nUse this link within 30 minutes to choose a new password:\n${link}\n\nIf you didn't ask for this, you can ignore this email.`;
        db.tx((d) => {
          d.resets[sha(token)] = { uid, exp: now() + 30 * 60e3 };
          // the dev outbox keeps the link for local testing; production keeps only a delivery record
          d.outbox.push(DEV ? { to: email, subject, body: text, link, ts: now() } : { to: email, subject, ts: now() });
          if (d.outbox.length > 50) d.outbox.shift();
        });
        if (DEV) console.log(`[mail → ${email}] password reset: ${link}`);
        sendMail(email, subject, text); // fire and forget; the reply must not reveal whether the account exists
      }
      // same reply either way, so this can't be used to discover accounts
      return json(res, 200, { ok: true, message: 'If that email has an account, a reset link is on its way.' });
    }
    if (p === '/api/password/reset' && method === 'POST') {
      const pw = String(body.password || '');
      if (pw.length < 8 || pw.length > 200) throw err(400, 'password', 'Use a password of at least 8 characters.');
      const key = sha(String(body.token || ''));
      const salt = rid(16), hash = hashPw(pw, salt);
      const out = db.tx((d) => {
        const r = d.resets[key];
        if (!r || r.exp < now()) throw err(400, 'reset_expired', 'That reset link is invalid or has expired. Ask for a new one.');
        delete d.resets[key];
        const u = d.users[r.uid];
        u.pw = { salt, hash };
        for (const [k, s] of Object.entries(d.sessions)) if (s.uid === u.id) delete d.sessions[k]; // sign out everywhere
        return { token: newSession(d, u.id), user: u };
      });
      return json(res, 200, { profile: profile(out.user) }, { 'set-cookie': cookieFor(req, out.token, 30 * 86400) });
    }
    if (p === '/api/dev/outbox' && method === 'GET') {
      if (!DEV) return json(res, 404, { error: 'not_found' });
      return json(res, 200, { mail: db.data.outbox.slice(-10).reverse() });
    }

    // ── story ──
    if (p === '/api/story/checkpoint' && method === 'POST') {
      const u = need(), lv = levelById(body.level);
      if (!lv || !unlocked(u, lv.id)) throw err(400, 'locked', 'That level is not unlocked yet.');
      const stage = Math.max(0, Math.min(lv.fights.length - 1, body.stage | 0));
      const hp = body.hp === null || body.hp === undefined ? null : Math.max(0.05, Math.min(1, Number(body.hp) || 1));
      db.tx((d) => { const x = d.users[u.id]; x.progress.checkpoint = { level: lv.id, stage, hp, fighter: String(body.fighter || '') || null }; if (body.fighter) x.progress.fighter = String(body.fighter); touch(x); });
      return json(res, 200, { profile: profile(db.data.users[u.id]) });
    }
    if (p === '/api/story/complete' && method === 'POST') {
      const u = need(), lv = levelById(body.level), rid = typeof body.rid === 'string' ? body.rid.slice(0, 40) : '';
      const again = replayed(u, rid); if (again) return json(res, 200, { ...again, profile: profile(u), replayed: true });
      if (!lv || !unlocked(u, lv.id)) throw err(400, 'locked', 'That level is not unlocked yet.');
      const out = db.tx((d) => {
        const x = d.users[u.id], prev = x.progress.cleared[lv.id];
        const first = !prev, coins = first ? lv.reward : Math.round(lv.reward * REPLAY_RATE);
        x.progress.cleared[lv.id] = { clears: (prev ? prev.clears : 0) + 1, first: prev ? prev.first : now(), last: now() };
        x.coins += coins;
        ledger(d, x.id, coins, first ? 'story_first_clear' : 'story_replay', lv.id);
        const i = levelIndex(lv.id), next = LEVELS[i + 1];
        // checkpoint moves to the next uncleared level (or stays at the last)
        const nextOpen = LEVELS.find((l) => !x.progress.cleared[l.id]);
        x.progress.checkpoint = nextOpen ? { level: nextOpen.id, stage: 0 } : null;
        if (body.fighter) x.progress.fighter = String(body.fighter);
        touch(x);
        const result = { coins, first, next: next ? next.id : null };
        remember(x, rid, result);
        return result;
      });
      return json(res, 200, { ...out, profile: profile(db.data.users[u.id]) });
    }

    // ── shop ──
    if (p === '/api/shop' && method === 'GET') {
      return json(res, 200, { exclusives: EXCLUSIVES.map((e) => ({ ...e, owned: !!(me && me.owned.includes(e.id)) })),
        packs: COIN_PACKS.map((pk) => ({ ...pk, label: formatPrice(pk.amount, pk.currency) })), payments: PAY, balance: me ? me.coins : null });
    }
    if (p === '/api/shop/buy' && method === 'POST') {
      const u = need(), item = EXCLUSIVES.find((e) => e.id === body.item), rid = typeof body.rid === 'string' ? body.rid.slice(0, 40) : '';
      if (replayed(u, rid)) return json(res, 200, { profile: profile(u), replayed: true });
      if (!item) throw err(400, 'item', 'Unknown item.');
      const out = db.tx((d) => {
        const x = d.users[u.id];
        if (x.owned.includes(item.id)) throw err(409, 'owned', 'You already own this fighter.');
        if (x.coins < item.price) throw err(402, 'funds', `Not enough ${COIN_NAME}.`);
        x.coins -= item.price; x.owned.push(item.id); touch(x); remember(x, rid, { item: item.id });
        ledger(d, x.id, -item.price, 'buy_fighter', item.id);
        return profile(x);
      });
      return json(res, 200, { profile: out });
    }
    if (p === '/api/checkout' && method === 'POST') {
      const u = need(), pack = packById(body.pack);
      if (PAY === 'off') throw err(503, 'payments_off', 'Coin packs are not available right now.');
      if (!pack) throw err(400, 'pack', 'Unknown coin pack.');
      rate('checkout:' + u.id, 20, 3600e3);
      const o = { id: 'ord_' + rid(12), uid: u.id, pack: pack.id, coins: pack.coins, amount: pack.amount, currency: pack.currency, provider: PAY, status: 'pending', created: now(), credited: 0, session: null };
      const base = baseUrl(req);
      if (PAY === 'stripe') { const s = await stripeCreateSession(o, pack, base); o.session = s.session; o.url = s.url; }
      else { o.session = 'cs_test_local_' + rid(10); o.url = `${base}/pay/test/${o.id}`; }
      db.tx((d) => { d.orders[o.id] = o; });
      return json(res, 200, { order: o.id, url: o.url, mode: PAY, price: formatPrice(pack.amount, pack.currency), coins: pack.coins });
    }
    let m;
    if ((m = /^\/api\/orders\/(ord_[a-f0-9]{24})$/.exec(p)) && method === 'GET') {
      const u = need(), o = db.data.orders[m[1]];
      if (!o || o.uid !== u.id) throw err(404, 'order', 'Order not found.');
      return json(res, 200, { order: { id: o.id, status: o.status, coins: o.coins, price: formatPrice(o.amount, o.currency), credited: !!o.credited }, balance: db.data.users[u.id].coins });
    }
    if ((m = /^\/api\/orders\/(ord_[a-f0-9]{24})\/cancel$/.exec(p)) && method === 'POST') {
      const u = need();
      const st = db.tx((d) => { const o = d.orders[m[1]]; if (!o || o.uid !== u.id) throw err(404, 'order', 'Order not found.'); if (o.status === 'pending') o.status = 'canceled'; return o.status; });
      return json(res, 200, { status: st, balance: db.data.users[u.id].coins });
    }
    if ((m = /^\/api\/dev\/replay\/(ord_[a-f0-9]{24})$/.exec(p)) && method === 'POST') {
      // dev only: re-deliver the last signed payment notification (tests duplicate handling)
      if (!DEV || PAY !== 'test') return json(res, 404, { error: 'not_found' });
      const o = db.data.orders[m[1]];
      if (!o || !o.lastEvent) throw err(404, 'order', 'No notification to replay.');
      const r = await deliverTest(o.lastEvent);
      return json(res, 200, r);
    }
    return json(res, 404, { error: 'not_found' });
  }

  // ── built-in TEST checkout: a stand-in for a hosted payment page ──
  async function deliverTest(raw) {
    const r = await fetch(`http://127.0.0.1:${port}/api/webhooks/test`, { method: 'POST', headers: { 'content-type': 'application/json', 'qc-signature': sign(raw, TEST_SECRET) }, body: raw });
    return r.json();
  }
  async function testCheckout(req, res, url) {
    if (PAY !== 'test') return html(res, 404, 'Test checkout is disabled.');
    const m = /^\/pay\/test\/(ord_[a-f0-9]{24})(?:\/(pay|decline|cancel))?$/.exec(url.pathname);
    const o = m && db.data.orders[m[1]];
    if (!o) return html(res, 404, 'Unknown order.');
    const base = baseUrl(req), pack = packById(o.pack);
    if (req.method === 'GET' && !m[2]) {
      const done = o.status !== 'pending';
      return html(res, 200, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test checkout</title>
<style>body{font:16px system-ui,sans-serif;background:#f4f1ea;color:#1c1a24;margin:0;padding:24px}main{max-width:420px;margin:auto;background:#fff;border-radius:12px;padding:24px;box-shadow:0 2px 12px #0002}
.badge{display:inline-block;background:#ffcc4d;color:#3a2a00;font-weight:700;padding:4px 10px;border-radius:6px;font-size:13px}h1{font-size:20px}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px}dt{color:#666}
button{display:block;width:100%;padding:12px;margin-top:10px;border-radius:8px;border:0;font-size:16px;cursor:pointer}.pay{background:#1a7f4b;color:#fff}.dec{background:#b3261e;color:#fff}.can{background:#ddd}</style>
<main><span class="badge">TEST MODE · NO REAL MONEY</span><h1>Quay Clash checkout</h1>
<dl><dt>Item</dt><dd>${pack.name}</dd><dt>You get</dt><dd>${o.coins} ${COIN_NAME}</dd><dt>Price</dt><dd><b>${formatPrice(o.amount, o.currency)}</b> (test)</dd><dt>Order</dt><dd><code>${o.id.slice(0, 14)}…</code></dd></dl>
${done ? `<p>This order is already <b>${o.status}</b>.</p><a href="${base}/">Back to the game</a>` : `<form method="post" action="/pay/test/${o.id}/pay"><button class="pay">Pay ${formatPrice(o.amount, o.currency)} (simulated)</button></form>
<form method="post" action="/pay/test/${o.id}/decline"><button class="dec">Simulate a declined card</button></form>
<form method="post" action="/pay/test/${o.id}/cancel"><button class="can">Cancel and go back</button></form>`}
<p style="font-size:13px;color:#666">This page stands in for a hosted payment page (such as Stripe Checkout) while the game runs in test mode. Coins are credited only after the server receives and verifies a signed payment notification.</p></main>`);
    }
    if (req.method !== 'POST') return html(res, 405, 'Method not allowed');
    const action = m[2];
    if (o.status !== 'pending') return redirect(res, `${base}/?checkout=${o.status === 'paid' ? 'success' : o.status === 'failed' ? 'failed' : 'cancel'}&order=${o.id}`);
    if (action === 'cancel') { db.tx((d) => { if (d.orders[o.id].status === 'pending') d.orders[o.id].status = 'canceled'; }); return redirect(res, `${base}/?checkout=cancel&order=${o.id}`); }
    const evt = { id: 'evt_local_' + rid(10), type: action === 'pay' ? 'checkout.session.completed' : 'checkout.session.async_payment_failed', created: Math.floor(now() / 1000),
      data: { object: { id: o.session, object: 'checkout.session', client_reference_id: o.id, metadata: { order_id: o.id }, payment_status: action === 'pay' ? 'paid' : 'unpaid', amount_total: o.amount, currency: o.currency } } };
    const raw = JSON.stringify(evt);
    db.tx((d) => { d.orders[o.id].lastEvent = raw; });
    await deliverTest(raw); // the server verifies its own signed notification exactly as it would a real one
    return redirect(res, `${base}/?checkout=${action === 'pay' ? 'success' : 'failed'}&order=${o.id}`);
  }

  return {
    payments: PAY,
    async route(req, res) {
      const url = new URL(req.url, 'http://x');
      try { return await handle(req, res, url); }
      catch (e) {
        if (!e.status) console.error(e);
        json(res, e.status || 500, { error: e.code || 'server', message: e.status ? e.message : 'Something went wrong on the server.' });
        return true;
      }
    },
  };
}
