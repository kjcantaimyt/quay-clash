// Online room: handshake, version check, character select + ready,
// match start, rematch, return to lobby, ping, disconnect/timeout handling.
import { GAME_VERSION, PROTOCOL } from '../version.js';
import { createMatch, PH } from '../sim/sim.js';
import { RollbackSession } from './rollback.js';

export class OnlineRoom {
  constructor({ transport, role, code, delay = 2, roundSec = 99, onEvents = () => {}, stage = -1, infMeter = false, rules = {} }) {
    this.rules = rules; // host's versus rules: winsNeeded / hpPct / infMeter
    this.infMeter = infMeter; // test option: both sides always have a full Super meter
    this.roundSec = roundSec;
    this.t = transport; this.role = role; this.code = code; this.delay = delay; this.onEvents = onEvents;
    this.local = role === 'host' ? 0 : 1;
    this.status = role === 'host' ? 'waiting' : 'handshake';
    this.error = null;
    this.me = { ch: this.local, ready: false, rematch: false, stage };
    this.them = { ch: 1 - this.local, ready: false, rematch: false, ver: null, connected: role !== 'host', stage: -1 };
    this.notice = '';
    this.session = null; this.matchId = 0;
    this.rtt = 0; this.lastHeard = performance.now();
    this.log = [];
    this.t.onMessage = (m) => this.recv(m);
    this.t.onPeerJoined = () => { this.them.connected = true; this.status = 'handshake'; this.hello(); };
    this.t.onClose = (reason) => this.fail(reason === 'peer_left' ? 'opponent_left' : reason);
    // host keeps the room open: the guest can rejoin with the same code
    this.t.onPeerLeft = () => { this.note('guest left; room kept open'); this.session = null; this.status = 'waiting'; this.them = { ch: 1, ready: false, rematch: false, ver: null, connected: false, stage: -1 }; this.me.ready = false; this.notice = 'OPPONENT DISCONNECTED - ROOM ' + this.code + ' IS STILL OPEN FOR THEM TO REJOIN'; };
    if (role === 'guest') this.hello();
    this.pinger = setInterval(() => this.ping(), 500);
  }
  note(s) { this.log.push(`${new Date().toISOString().slice(11, 19)} ${s}`); if (this.log.length > 40) this.log.shift(); }
  send(m, reliable = true) { if (!this.t.closed) this.t.send(m, reliable); }
  hello() { this.send({ t: 'hello', proto: PROTOCOL, ver: GAME_VERSION }); this.note('hello sent'); }
  ping() {
    if (this.status === 'closed') return;
    if (this.them.connected) this.send({ t: 'ping', ts: performance.now() });
    const silent = performance.now() - this.lastHeard;
    if (this.them.connected && silent > 6000 && this.status !== 'waiting') {
      if (this.role === 'host' && this.t.onPeerLeft) this.t.onPeerLeft(); else this.fail('timeout');
    }
  }
  fail(reason) {
    if (this.status === 'closed') return;
    this.error = reason; this.status = 'closed'; this.note('closed: ' + reason);
    clearInterval(this.pinger);
    try { this.send({ t: 'bye', reason }); } catch {}
    this.t.close();
  }
  leave() { this.fail('left'); }

  recv(m) {
    this.lastHeard = performance.now();
    switch (m.t) {
      case 'hello':
        this.them.ver = m.ver;
        if (m.proto !== PROTOCOL) {
          this.send({ t: 'bye', reason: 'version', ver: GAME_VERSION, proto: PROTOCOL });
          this.error = `version_mismatch:${GAME_VERSION} P${PROTOCOL}/${m.ver} P${m.proto}`; this.fail(this.error); return;
        }
        if (this.status === 'handshake' || this.status === 'waiting') {
          if (this.role === 'host') this.send({ t: 'hello', proto: PROTOCOL, ver: GAME_VERSION });
          this.them.connected = true;
          this.status = 'lobby'; this.note('lobby');
          this.sendSel();
        }
        break;
      case 'bye':
        if (m.reason === 'version') this.fail(`version_mismatch:${GAME_VERSION} P${PROTOCOL}/${m.ver} P${m.proto}`);
        else this.fail('opponent_left');
        break;
      case 'ping': this.send({ t: 'pong', ts: m.ts }); break;
      case 'pong': { const r = performance.now() - m.ts; this.rtt = this.rtt ? this.rtt * 0.8 + r * 0.2 : r; if (this.session) this.session.rttMs = this.rtt; break; }
      case 'sel': this.them.ch = m.ch; this.them.ready = m.ready; this.them.stage = m.stage ?? -1; this.maybeStart(); break;
      case 'start': if (this.role === 'guest') this.startMatch(m); break;
      case 'rematch': this.them.rematch = true; this.maybeRematch(); break;
      case 'lobby': this.backToLobby(false); break;
      case 'in': case 'hash':
        if (this.session && m.m === this.matchId) this.session.onPacket(m, performance.now());
        break;
    }
  }

  sendSel() { this.send({ t: 'sel', ch: this.me.ch, ready: this.me.ready, stage: this.me.stage }); }
  setStage(st) { if (this.me.ready) return; this.me.stage = st; this.sendSel(); }
  // Both players propose an arena (-1 = random). Host decides: agreement wins, otherwise a coin flip between the proposals.
  pickStage(n) {
    const a = this.me.stage, b = this.them.stage;
    const pool = [a, b].filter((x) => x >= 0);
    if (!pool.length) return (Math.random() * n) | 0;
    if (pool.length === 2 && a === b) return a;
    return pool[(Math.random() * pool.length) | 0];
  }
  setChar(ch) { if (this.me.ready) return; this.me.ch = ch; this.sendSel(); }
  setReady(r) { this.me.ready = r; this.sendSel(); this.maybeStart(); }
  maybeStart() {
    if (this.role !== 'host' || this.status !== 'lobby' || !this.me.ready || !this.them.ready) return;
    const chars = [this.me.ch, this.them.ch];
    const msg = { t: 'start', chars, delay: this.delay, roundSec: this.roundSec, stage: this.pickStage(this.stageCount || 7), infMeter: this.infMeter || this.rules.infMeter ? 1 : 0, winsNeeded: this.rules.winsNeeded || 0, hpPct: this.rules.hpPct || 0, id: this.matchId + 1 };
    this.send(msg);
    this.startMatch(msg);
  }
  startMatch(m) {
    this.matchId = m.id; this.delay = m.delay;
    this.chars = m.chars;
    this.roundSec = m.roundSec || 99;
    this.stage = m.stage | 0;
    this.notice = '';
    this.infMeter = !!m.infMeter;
    if (this.role === 'guest') this.rules = { winsNeeded: m.winsNeeded || 0, hpPct: m.hpPct || 0, infMeter: m.infMeter || 0 };
    const state = createMatch({ chars: m.chars, roundSeconds: this.roundSec, stage: this.stage, infMeter: this.infMeter, winsNeeded: m.winsNeeded || undefined, hpPct: m.hpPct || undefined });
    this.session = new RollbackSession({ state, local: this.local, delay: m.delay,
      send: (pkt) => { pkt.m = this.matchId; this.send(pkt, false); },
      onEvents: this.onEvents });
    this.session.rttMs = this.rtt;
    this.me.rematch = false; this.them.rematch = false;
    this.status = 'match'; this.note(`match ${m.id} start chars=${m.chars} delay=${m.delay}`);
  }
  matchOver() { return this.session && this.session.state.phase === PH.MATCHEND && this.session.state.phaseT > 60; }
  wantRematch() { this.me.rematch = true; this.send({ t: 'rematch' }); this.maybeRematch(); }
  maybeRematch() {
    if (this.role !== 'host' || !this.me.rematch || !this.them.rematch) return;
    const msg = { t: 'start', chars: this.chars, delay: this.delay, roundSec: this.roundSec, stage: this.stage, infMeter: this.infMeter || this.rules.infMeter ? 1 : 0, winsNeeded: this.rules.winsNeeded || 0, hpPct: this.rules.hpPct || 0, id: this.matchId + 1 };
    this.send(msg); this.startMatch(msg);
  }
  backToLobby(tell = true) {
    if (tell) this.send({ t: 'lobby' });
    this.session = null; this.me.ready = false; this.them.ready = false; this.me.rematch = false; this.them.rematch = false;
    if (this.status !== 'closed') { this.status = 'lobby'; this.sendSel(); }
  }
  tick(localBits) {
    if (this.status !== 'match' || !this.session) return 'idle';
    const r = this.session.tick(localBits);
    if (this.session.stalledTicks > 300) { if (this.role === 'host' && this.t.onPeerLeft) this.t.onPeerLeft(); else this.fail('timeout'); }
    if (this.session.desync && !this.desyncNoted) { this.desyncNoted = true; this.note('DESYNC at frame ' + this.session.desync.frame); }
    return r;
  }
}
