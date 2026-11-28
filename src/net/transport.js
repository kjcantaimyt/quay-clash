// Network transports. Both expose the same interface:
//   create() → Promise<code>      join(code) → Promise<void>
//   send(msg, reliable)           close()
//   onMessage(msg)  onPeerJoined()  onClose(reason)    (assignable callbacks)
//
// RelayTransport  — WebSocket to the bundled Node server (server.js /ws).
//                   Works across networks when the server is reachable.
// PeerTransport   — WebRTC DataChannels (unordered/unreliable for inputs,
//                   reliable for control) with signalling through the public
//                   PeerJS broker (0.peerjs.com). No server to host.

const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function randomCode() { let c = ''; for (let i = 0; i < 5; i++) c += CODE_ALPHA[(Math.random() * CODE_ALPHA.length) | 0]; return c; }
export function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }

class Base {
  constructor() { this.onMessage = () => {}; this.onPeerJoined = () => {}; this.onPeerLeft = null; this.onClose = () => {}; this.closed = false; this.sent = 0; this.recv = 0; this.isHost = false; }
  _close(reason) { if (this.closed) return; this.closed = true; this.onClose(reason); }
}

export class RelayTransport extends Base {
  constructor(url) { super(); this.url = url; this.name = 'RELAY'; this.ws = null; }
  _open() {
    return new Promise((res, rej) => {
      let ws;
      try { ws = new WebSocket(this.url); } catch (e) { rej(new Error('bad_url')); return; }
      this.ws = ws;
      const to = setTimeout(() => { rej(new Error('server_unreachable')); try { ws.close(); } catch {} }, 8000);
      ws.onopen = () => { clearTimeout(to); res(); };
      ws.onerror = () => { clearTimeout(to); rej(new Error('server_unreachable')); };
      ws.onclose = () => this._close('server_closed');
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        this.recv++;
        if (m.t === 'peer_left') { if (this.isHost && this.onPeerLeft) this.onPeerLeft(); else this._close('peer_left'); return; }
        if (m.t === 'peer_joined') { this.onPeerJoined(); return; }
        if (this._pending && (m.t === 'created' || m.t === 'joined' || m.t === 'error')) { const p = this._pending; this._pending = null; p(m); return; }
        this.onMessage(m);
      };
    });
  }
  async create() {
    this.isHost = true;
    await this._open();
    const m = await new Promise((res) => { this._pending = res; this.ws.send(JSON.stringify({ t: 'create' })); });
    return m.code;
  }
  async join(code) {
    await this._open();
    const m = await new Promise((res) => { this._pending = res; this.ws.send(JSON.stringify({ t: 'join', code })); });
    if (m.t === 'error') { this.closed = true; try { this.ws.close(); } catch {} throw new Error(m.reason === 'full' ? 'room_full' : 'room_not_found'); }
  }
  send(msg) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(msg)); this.sent++; } }
  close() { this.closed = true; try { this.ws && this.ws.close(); } catch {} }
}

const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const ID_PREFIX = 'quayclash-v3-';
let peerjsLoading = null;
function loadPeerJS() {
  if (window.Peer) return Promise.resolve();
  if (!peerjsLoading) peerjsLoading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PEERJS_URL; s.onload = res; s.onerror = () => { peerjsLoading = null; rej(new Error('peerjs_load_failed')); };
    document.head.appendChild(s);
  });
  return peerjsLoading;
}

export class PeerTransport extends Base {
  constructor() { super(); this.name = 'WEBRTC'; this.peer = null; this.ctl = null; this.inp = null; }
  _wire(conn) {
    conn.on('data', (m) => { this.recv++; this.onMessage(m); });
    const gone = () => { if (this.isHost && this.onPeerLeft) { if (conn === this.ctl || conn === this.inp) { this.ctl = this.inp = null; this.onPeerLeft(); } } else this._close('peer_left'); };
    conn.on('close', gone);
    conn.on('error', gone);
    const pc = conn.peerConnection;
    if (pc) pc.addEventListener('iceconnectionstatechange', () => { if (pc.iceConnectionState === 'failed') this._close('ice_failed'); });
  }
  async create() {
    this.isHost = true;
    await loadPeerJS();
    for (let attempt = 0; attempt < 4; attempt++) {
      const code = randomCode();
      try {
        await new Promise((res, rej) => {
          const peer = new window.Peer(ID_PREFIX + code, { debug: 0 });
          this.peer = peer;
          const to = setTimeout(() => rej(new Error('broker_unreachable')), 10000);
          peer.on('open', () => { clearTimeout(to); res(); });
          peer.on('error', (e) => { clearTimeout(to); if (!this.ctl) rej(new Error(e.type === 'unavailable-id' ? 'id_taken' : 'broker_unreachable')); else this._close('peer_error'); });
          peer.on('connection', (conn) => {
            if (conn.label === 'ctl') this.ctl = conn; else this.inp = conn;
            conn.on('open', () => { if (this.ctl && this.inp && this.ctl.open && this.inp.open) this.onPeerJoined(); });
            this._wire(conn);
          });
          peer.on('disconnected', () => { /* broker gone; peers may still be connected */ });
        });
        return code;
      } catch (e) {
        if (this.peer) try { this.peer.destroy(); } catch {}
        if (e.message !== 'id_taken') throw e;
      }
    }
    throw new Error('broker_unreachable');
  }
  async join(code) {
    await loadPeerJS();
    await new Promise((res, rej) => {
      const peer = new window.Peer({ debug: 0 });
      this.peer = peer;
      const to = setTimeout(() => rej(new Error('connect_timeout')), 15000);
      peer.on('error', (e) => { clearTimeout(to); rej(new Error(e.type === 'peer-unavailable' ? 'room_not_found' : 'broker_unreachable')); });
      peer.on('open', () => {
        const id = ID_PREFIX + code;
        this.ctl = peer.connect(id, { label: 'ctl', reliable: true, serialization: 'json' });
        this.inp = peer.connect(id, { label: 'in', reliable: false, serialization: 'json' });
        let n = 0;
        for (const c of [this.ctl, this.inp]) { c.on('open', () => { if (++n === 2) { clearTimeout(to); res(); } }); this._wire(c); }
      });
    });
  }
  send(msg, reliable = true) {
    const c = reliable ? this.ctl : this.inp;
    if (c && c.open) { c.send(msg); this.sent++; }
  }
  close() { this.closed = true; try { this.peer && this.peer.destroy(); } catch {} }
}

// Wrap a transport to simulate latency (one-way = latency/2), jitter and loss.
// Unreliable messages may be dropped; reliable ones are delayed in order.
export function impair(t, { latency = 0, jitter = 0, loss = 0 }) {
  if (!latency && !jitter && !loss) return t;
  const send = t.send.bind(t);
  let lastReliable = 0;
  t.impairment = { latency, jitter, loss };
  t.send = (msg, reliable = true) => {
    if (!reliable && Math.random() < loss) return;
    let d = latency / 2 + (Math.random() * 2 - 1) * jitter;
    if (reliable) { const at = Math.max(performance.now() + d, lastReliable + 1); lastReliable = at; d = at - performance.now(); }
    const copy = JSON.parse(JSON.stringify(msg));
    setTimeout(() => { if (!t.closed) send(copy, reliable); }, Math.max(0, d));
  };
  return t;
}
