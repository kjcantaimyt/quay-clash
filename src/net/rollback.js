// Rollback session (GGPO-style) around the deterministic simulation.
//
//  • Local input for frame F is captured at frame F-delay and sent immediately,
//    redundantly, until the peer acknowledges it (survives packet loss).
//  • Missing remote input is predicted (repeat the last confirmed input).
//  • When a confirmed remote input differs from the prediction used, the
//    state saved before that frame is restored and all frames re-simulated.
//  • The session never runs more than `maxPrediction` frames past the last
//    confirmed remote input; beyond that it stalls (freezes) and waits.
//  • State hashes of confirmed frames are exchanged to detect desyncs.
//  • Presentation events are reported per simulated frame with a `resim` flag;
//    the FX layer de-duplicates by (frame, type, player) so replays never
//    double-play sounds or sparks.

import { step, cloneState, hashState } from '../sim/sim.js';

export class RollbackSession {
  constructor({ state, local, delay = 2, maxPrediction = 8, send, onEvents = () => {}, hashInterval = 30, onLocal = null, onHash = null }) {
    this.onLocal = onLocal;
    this.onHash = onHash;
    this.state = state;
    this.local = local;
    this.delay = delay;
    this.maxPrediction = maxPrediction;
    this.send = send;
    this.onEvents = onEvents;
    this.hashInterval = hashInterval;
    this.start = state.frame;
    this.frame = state.frame;            // next frame to simulate
    this.localIn = new Map();
    this.remoteIn = new Map();
    this.used = new Map();
    this.saved = new Map();
    this.lastRemote = this.start - 1;    // highest contiguous confirmed remote frame
    this.remoteAck = this.start - 1;     // highest local frame the peer has confirmed
    this.remoteFrame = this.start;
    this.remoteAdv = 0;
    this.rttMs = 0;
    this.rollbackTo = Infinity;
    this.waitFrames = 0;
    this.stalledTicks = 0;
    this.localHashes = new Map();
    this.remoteHashes = new Map();
    this.nextHash = Math.ceil(this.start / hashInterval) * hashInterval;
    this.desync = null;                  // { frame, local, remote }
    this.lastRecvAt = 0;
    this.stats = { rollbacks: 0, rolledFrames: 0, maxRollback: 0, lastRollback: 0, stallTicks: 0, syncWaits: 0,
      predicted: 0, hashesChecked: 0 };
    for (let f = this.start; f < this.start + delay; f++) this.localIn.set(f, 0);
  }

  predict() { return this.remoteIn.has(this.lastRemote) ? this.remoteIn.get(this.lastRemote) : 0; }

  // ── incoming ─────────────────────────────────────────────────────────────
  onPacket(msg, nowMs = 0) {
    this.lastRecvAt = nowMs;
    if (msg.t === 'in') {
      if (msg.a > this.remoteAck) this.remoteAck = msg.a;
      if (msg.f > this.remoteFrame) this.remoteFrame = msg.f;
      this.remoteAdv = msg.adv || 0;
      for (let k = 0; k < msg.i.length; k++) {
        const f = msg.s + k;
        if (f <= this.lastRemote || this.remoteIn.has(f)) continue;
        const bits = msg.i[k];
        this.remoteIn.set(f, bits);
        if (this.used.has(f) && this.used.get(f) !== bits && f < this.rollbackTo) this.rollbackTo = f;
      }
      while (this.remoteIn.has(this.lastRemote + 1)) this.lastRemote++;
      // a frame we predicted before a gap filled in may also need a check
    } else if (msg.t === 'hash') {
      this.remoteHashes.set(msg.f, msg.h);
      this.compareHash(msg.f);
    }
  }

  compareHash(f) {
    if (!this.localHashes.has(f) || !this.remoteHashes.has(f)) return;
    this.stats.hashesChecked++;
    if (this.localHashes.get(f) !== this.remoteHashes.get(f) && !this.desync) {
      this.desync = { frame: f, local: this.localHashes.get(f), remote: this.remoteHashes.get(f) };
    }
  }

  // ── simulation ───────────────────────────────────────────────────────────
  simulate(f, resim) {
    this.saved.set(f, cloneState(this.state));
    const r = this.remoteIn.has(f) ? this.remoteIn.get(f) : this.predict();
    if (!this.remoteIn.has(f)) this.stats.predicted++;
    this.used.set(f, r);
    const l = this.localIn.get(f) | 0;
    const inputs = this.local === 0 ? [l, r] : [r, l];
    const ev = [];
    step(this.state, inputs, ev);
    this.onEvents(ev, f, resim);
  }

  rollback() {
    const from = this.rollbackTo;
    this.rollbackTo = Infinity;
    if (from >= this.frame) return;
    const snap = this.saved.get(from);
    if (!snap) throw new Error(`rollback target ${from} not saved`);
    this.state = cloneState(snap);
    const n = this.frame - from;
    for (let f = from; f < this.frame; f++) this.simulate(f, true);
    this.stats.rollbacks++;
    this.stats.rolledFrames += n;
    this.stats.lastRollback = n;
    if (n > this.stats.maxRollback) this.stats.maxRollback = n;
  }

  localAdvantage() {
    const rttFrames = Math.round(this.rttMs / 1000 * 60);
    return this.frame - (this.remoteFrame + (rttFrames >> 1));
  }

  // Called once per 60 Hz tick with the local controller bits.
  // Returns 'ok' | 'stall' | 'sync'.
  tick(localBits) {
    if (this.rollbackTo !== Infinity) this.rollback();
    this.hashConfirmed();

    let result = 'ok';
    const predicted = this.frame - (this.lastRemote + 1);
    if (predicted >= this.maxPrediction) {
      result = 'stall';
    } else if (this.waitFrames > 0) {
      this.waitFrames--; this.stats.syncWaits++; result = 'sync';
    }
    if (result === 'ok') {
      this.stalledTicks = 0;
      const lf = this.frame + this.delay;
      if (!this.localIn.has(lf)) { this.localIn.set(lf, localBits | 0); if (this.onLocal) this.onLocal(lf, localBits | 0); }
      this.simulate(this.frame, false);
      this.frame++;
      // time sync: if we're consistently ahead of the peer, idle a frame now and then
      if (this.frame % 40 === 0) {
        const diff = Math.round((this.localAdvantage() - this.remoteAdv) / 2);
        if (diff >= 1) this.waitFrames = Math.min(diff, 3);
      }
    } else if (result === 'stall') {
      this.stalledTicks++; this.stats.stallTicks++;
    }
    this.sendInputs();
    this.prune();
    return result;
  }

  sendInputs() {
    const from = Math.max(this.remoteAck + 1, this.start);
    let to = from;
    while (this.localIn.has(to)) to++;
    const first = Math.max(from, to - 64);
    const arr = [];
    for (let f = first; f < to; f++) arr.push(this.localIn.get(f));
    this.send({ t: 'in', s: first, i: arr, a: this.lastRemote, f: this.frame, adv: this.localAdvantage() }, false);
  }

  hashConfirmed() {
    const confirmedNext = Math.min(this.frame, this.lastRemote + 1); // states at frames ≤ this are final
    while (this.nextHash <= confirmedNext) {
      const F = this.nextHash;
      const st = F === this.frame ? this.state : this.saved.get(F);
      if (st) {
        const h = hashState(st);
        this.localHashes.set(F, h);
        if (this.onHash) this.onHash(F, h);
        this.send({ t: 'hash', f: F, h }, false);
        this.compareHash(F);
      }
      this.nextHash += this.hashInterval;
    }
  }

  prune() {
    const keep = Math.min(this.lastRemote, this.frame) - 2;
    const oldest = keep - 4;
    for (const m of [this.saved, this.used]) for (const k of m.keys()) { if (k < oldest) m.delete(k); else break; }
    const oldIn = Math.min(this.remoteAck, this.lastRemote) - 120;
    for (const m of [this.localIn, this.remoteIn]) for (const k of m.keys()) { if (k < oldIn) m.delete(k); else break; }
    for (const m of [this.localHashes, this.remoteHashes]) if (m.size > 64) { const k = m.keys().next().value; m.delete(k); }
  }

  // Confirmed input pairs (for logs / replays) — only valid while not pruned.
  confirmedInputs(fromF, toF) {
    const out = [];
    for (let f = fromF; f <= toF; f++) {
      const l = this.localIn.get(f), r = this.remoteIn.get(f);
      if (l === undefined || r === undefined) break;
      out.push(this.local === 0 ? [l, r] : [r, l]);
    }
    return out;
  }
}
