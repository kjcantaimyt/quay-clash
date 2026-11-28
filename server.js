// Quay Clash server — zero dependencies (Node 18+).
//   • serves the game's static files
//   • /ws : WebSocket room relay for online matches (create / join by code)
//   • /api/* : accounts, saves, story rewards, coin shop, payments (server/api.js)
// Usage:  node server.js [port]      (default 8787, listens on all interfaces)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const api = createApi({ root: ROOT, port: PORT });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/pay/test/')) { await api.route(req, res); return; }
  // never serve the database or server code as static files
  if (/^\/(data|server)(\/|$)/.test(url.pathname)) { res.writeHead(404); res.end('not found'); return; }
  if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, rooms: rooms.size })); return; }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT) || file.includes(`${path.sep}.`)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache',
      // reset tokens travel in the URL: never leak them in Referer; don't let browsers guess file types
      'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' });
    res.end(data);
  });
});

// ── minimal RFC 6455 WebSocket ──────────────────────────────────────────────
function wsSend(sock, text) {
  if (sock.destroyed) return;
  const payload = Buffer.from(text);
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, payload.length]);
  else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2); }
  sock.write(Buffer.concat([header, payload]));
}
function wsControl(sock, op, data = Buffer.alloc(0)) { if (!sock.destroyed) sock.write(Buffer.concat([Buffer.from([0x80 | op, data.length]), data])); }

server.on('upgrade', (req, sock) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') { sock.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  if (!key) { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true);
  const client = { sock, room: null, role: null, alive: true };
  let buf = Buffer.alloc(0);
  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { sock.destroy(); return; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let data = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = buf.subarray(off, off + 4); data = Buffer.from(data.map((b, i) => b ^ m[i & 3])); }
      buf = buf.subarray(need);
      if (op === 1) onMessage(client, data.toString('utf8'));
      else if (op === 8) { wsControl(sock, 8); sock.end(); }
      else if (op === 9) wsControl(sock, 10, data);
      else if (op === 10) client.alive = true;
    }
  });
  sock.on('close', () => leave(client));
  sock.on('error', () => leave(client));
});

// ── rooms ───────────────────────────────────────────────────────────────────
const rooms = new Map(); // code → { host, guest, created }
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() {
  for (;;) { let c = ''; for (let i = 0; i < 5; i++) c += ALPHA[crypto.randomInt(ALPHA.length)]; if (!rooms.has(c)) return c; }
}
function other(client) { const r = rooms.get(client.room); if (!r) return null; return client.role === 'host' ? r.guest : r.host; }
function onMessage(client, text) {
  let msg; try { msg = JSON.parse(text); } catch { return; }
  if (!client.room) {
    if (msg.t === 'create') {
      const code = newCode();
      rooms.set(code, { host: client, guest: null, created: Date.now() });
      client.room = code; client.role = 'host';
      wsSend(client.sock, JSON.stringify({ t: 'created', code }));
    } else if (msg.t === 'join') {
      const code = String(msg.code || '').toUpperCase();
      const r = rooms.get(code);
      if (!r) return wsSend(client.sock, JSON.stringify({ t: 'error', reason: 'not_found' }));
      if (r.guest) return wsSend(client.sock, JSON.stringify({ t: 'error', reason: 'full' }));
      r.guest = client; client.room = code; client.role = 'guest';
      wsSend(client.sock, JSON.stringify({ t: 'joined', code }));
      wsSend(r.host.sock, JSON.stringify({ t: 'peer_joined' }));
    }
    return;
  }
  const o = other(client);
  if (o) wsSend(o.sock, text); // relay verbatim
}
function leave(client) {
  if (!client.room) return;
  const r = rooms.get(client.room);
  const o = other(client);
  if (o) wsSend(o.sock, JSON.stringify({ t: 'peer_left' }));
  if (r) {
    if (client.role === 'host') { rooms.delete(client.room); if (o) { o.room = null; } }
    else r.guest = null;
  }
  client.room = null;
}
setInterval(() => { // drop rooms nobody joined within an hour
  const now = Date.now();
  for (const [code, r] of rooms) if (!r.guest && now - r.created > 3600e3) { rooms.delete(code); try { r.host.sock.destroy(); } catch {} }
}, 60e3).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Quay Clash running:  http://localhost:${PORT}/`);
  console.log(`Relay endpoint:      ws://<this-host>:${PORT}/ws`);
  console.log(`Accounts & saves:    ${process.env.QC_DB || 'data/quayclash.json'} · payments: ${api.payments === 'test' ? 'TEST MODE (built-in test checkout, no real money)' : api.payments}`);
});
