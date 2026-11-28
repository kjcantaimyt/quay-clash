// The player's profile: story progress, checkpoint, Quay Coins and owned
// exclusive fighters, plus the save status shown on screen.
//
// Signed in  → the SERVER is the source of truth; every change is a request,
//              and the reply is the new saved profile (works across devices).
// Guest      → the same rules run locally and save to this browser only
//              (used when signed out, or when no account server is reachable).
//              Real-money coin packs need an account.
import { api, ApiError } from '../net/api.js';
import { LEVELS, levelById, levelIndex, REPLAY_RATE } from '../data/campaign.js';
import { EXCLUSIVES } from '../data/economy.js';

const GUEST_KEY = 'qc.guest.v1';
const freshProgress = () => ({ cleared: {}, checkpoint: { level: LEVELS[0].id, stage: 0 }, fighter: null });
function loadGuest() {
  try { const g = JSON.parse(localStorage.getItem(GUEST_KEY)); if (g && g.progress) return g; } catch { /* private mode etc. */ }
  return { id: 'guest', name: 'GUEST', email: '', coins: 0, owned: [], progress: freshProgress(), guest: true };
}

export class Profile {
  constructor() {
    this.server = null;          // /api/status reply, or null when there is no account server
    this.p = loadGuest();        // current profile (server or guest)
    this.signedIn = false;
    this.save = { state: 'idle', message: '', at: 0 }; // idle | saving | saved | failed
    this.pending = null;         // the failed save operation, kept for "retry"
    this.listeners = new Set();
    this.ready = this.init();
  }
  async init() {
    this.server = await api.status();
    if (!this.server) return;
    try { const r = await api.me(); if (r.profile) this.setServer(r.profile); } catch { /* stay guest */ }
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }
  setServer(profile) { this.p = profile; this.signedIn = true; this.emit(); }
  get name() { return this.p.name; }
  get coins() { return this.p.coins; }
  get progress() { return this.p.progress; }
  owns(id) { return this.p.owned.includes(id); }
  cleared(levelId) { return !!this.p.progress.cleared[levelId]; }
  unlocked(levelId) { const i = levelIndex(levelId); return i === 0 || (i > 0 && this.cleared(LEVELS[i - 1].id)); }
  clearedCount() { return LEVELS.filter((l) => this.cleared(l.id)).length; }
  canBuyPacks() { return this.signedIn && this.server && this.server.payments !== 'off'; }

  // ── accounts ──
  async signup(email, name, password) { const r = await api.signup(email, name, password); this.setServer(r.profile); }
  async login(email, password) { const r = await api.login(email, password); this.setServer(r.profile); }
  async resetPassword(token, password) { const r = await api.reset(token, password); this.setServer(r.profile); }
  async logout() { try { await api.logout(); } finally { this.signedIn = false; this.p = loadGuest(); this.save = { state: 'idle', message: '', at: 0 }; this.pending = null; this.emit(); } }
  async refresh() { if (!this.signedIn) return; try { const r = await api.me(); if (r.profile) this.setServer(r.profile); else { this.signedIn = false; this.p = loadGuest(); this.emit(); } } catch { /* keep what we have */ } }

  // ── saving with visible status + retry ──
  async run(label, serverOp, guestOp) {
    this.save = { state: 'saving', message: label, at: Date.now() }; this.emit();
    try {
      let out;
      if (this.signedIn) { out = await serverOp(); if (out && out.profile) this.p = out.profile; }
      else { out = guestOp(); this.persistGuest(); }
      this.save = { state: 'saved', message: this.signedIn ? 'Saved to your account' : 'Saved on this device', at: Date.now() };
      this.pending = null; this.emit();
      return out;
    } catch (e) {
      // a refusal (locked, already owned, not enough coins) is not a failed save
      if (e instanceof ApiError && [400, 402, 403, 404, 409].includes(e.status)) { this.save = { state: 'idle', message: '', at: Date.now() }; this.emit(); throw e; }
      const msg = e instanceof ApiError ? e.message : 'Could not save on this device.';
      if (e instanceof ApiError && e.status === 401) { this.signedIn = false; }
      this.save = { state: 'failed', message: msg, at: Date.now() };
      // guests: the change is already applied in memory, so a retry only needs to write it again
      this.pending = { label, serverOp, guestOp: this.signedIn ? guestOp : () => undefined };
      this.emit();
      throw e;
    }
  }
  persistGuest() { localStorage.setItem(GUEST_KEY, JSON.stringify(this.p)); }
  retry() { if (!this.pending) return Promise.resolve(); const { label, serverOp, guestOp } = this.pending; return this.run(label, serverOp, guestOp); }

  checkpoint(level, stage, hp, fighter) {
    return this.run('Checkpoint', () => api.checkpoint(level, stage, hp, fighter), () => {
      this.p.progress.checkpoint = { level, stage, hp, fighter }; if (fighter) this.p.progress.fighter = fighter;
    });
  }
  // returns { coins, first, next }
  completeLevel(level, fighter) {
    const rid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); // same id on retry → no double reward
    return this.run('Level complete', () => api.complete(level, fighter, rid), () => {
      const lv = levelById(level); if (!lv || !this.unlocked(level)) throw new ApiError(400, 'locked', 'That level is locked.');
      const prev = this.p.progress.cleared[level], first = !prev, coins = first ? lv.reward : Math.round(lv.reward * REPLAY_RATE);
      this.p.progress.cleared[level] = { clears: (prev ? prev.clears : 0) + 1, first: prev ? prev.first : Date.now(), last: Date.now() };
      this.p.coins += coins;
      const nextOpen = LEVELS.find((l) => !this.p.progress.cleared[l.id]);
      this.p.progress.checkpoint = nextOpen ? { level: nextOpen.id, stage: 0 } : null;
      if (fighter) this.p.progress.fighter = fighter;
      const next = LEVELS[levelIndex(level) + 1];
      return { coins, first, next: next ? next.id : null };
    });
  }
  buy(item) {
    const rid = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return this.run('Purchase', () => api.buy(item, rid), () => {
      const ex = EXCLUSIVES.find((e) => e.id === item);
      if (!ex) throw new ApiError(400, 'item', 'Unknown item.');
      if (this.owns(item)) throw new ApiError(409, 'owned', 'You already own this fighter.');
      if (this.p.coins < ex.price) throw new ApiError(402, 'funds', 'Not enough Quay Coins.');
      this.p.coins -= ex.price; this.p.owned.push(item);
    });
  }
}
