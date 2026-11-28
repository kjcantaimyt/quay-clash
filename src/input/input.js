// Input: keyboard, gamepads (Xbox / PlayStation / generic via the standard
// Gamepad API mapping) and touch, all mapped to the SAME action bits the
// simulation consumes. Two player slots; each slot can use a keyboard layout,
// one claimed controller and/or the touch overlay at the same time.
//
// • Press A (Cross) on an unclaimed controller to claim the first free slot.
// • Claimed controllers are remembered by id; if one disconnects its slot is
//   kept and it reclaims the same slot when it reconnects.
// • Every action is remappable per player; bindings, dead zone and presets
//   are saved in localStorage. Rebinding a key that is already used swaps it.
import { BTN } from '../sim/sim.js';

export const ACTIONS = ['up', 'down', 'left', 'right', 'light', 'heavy', 'special', 'guard', 'throw', 'super', 'pause'];
export const COMBAT_ACTIONS = ['light', 'heavy', 'special', 'guard', 'throw', 'super'];
export const ACTION_LABEL = { up: 'UP / JUMP', down: 'DOWN / CROUCH', left: 'LEFT', right: 'RIGHT', light: 'LIGHT', heavy: 'HEAVY', special: 'SPECIAL', guard: 'GUARD', throw: 'THROW', super: 'SUPER', pause: 'PAUSE' };
const BIT = { up: BTN.U, down: BTN.D, left: BTN.L, right: BTN.R, light: BTN.LA, heavy: BTN.HA, special: BTN.SP, guard: BTN.GD, throw: BTN.TH, super: BTN.SU };

export const KEY_PRESETS = {
  p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], light: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'], guard: ['KeyR'], throw: ['KeyT'], super: ['KeyY'], pause: ['Escape'] },
  p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], light: ['Numpad1'], heavy: ['Numpad2'], special: ['Numpad3'], guard: ['Numpad4'], throw: ['Numpad5'], super: ['Numpad6'], pause: ['NumpadEnter'] },
  // laptops without a numpad
  p2compact: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], light: ['KeyK'], heavy: ['KeyL'], special: ['Semicolon'], guard: ['KeyI'], throw: ['KeyO'], super: ['KeyP'], pause: ['Backspace'] },
};
// Standard-mapping button indices: 0 A/Cross 1 B/Circle 2 X/Square 3 Y/Triangle 4 LB 5 RB 6 LT 7 RT 8 View 9 Menu 12-15 D-pad
export const PAD_DEFAULT = { up: [12], down: [13], left: [14], right: [15], light: [2], heavy: [3], special: [0], guard: [1], throw: [5], super: [7], pause: [9] };
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'XBOX'];
const PS = ['CROSS', 'CIRCLE', 'SQUARE', 'TRIANGLE', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'PS'];
export function padKind(id = '') {
  if (/xbox|xinput|045e|microsoft/i.test(id)) return 'xbox';
  if (/054c|playstation|dualsense|dualshock|wireless controller/i.test(id)) return 'ps';
  return 'pad';
}
export function buttonName(kind, i) { return kind === 'ps' ? (PS[i] || 'B' + i) : (kind === 'xbox' || kind === 'pad') ? (XBOX[i] || 'B' + i) : 'B' + i; }

function defaults() {
  return {
    v: 2,
    slots: [
      { preset: 'p1', keys: clone(KEY_PRESETS.p1), pad: clone(PAD_DEFAULT), padId: null, padIndex: -1, deadzone: 0.35, touch: false },
      { preset: 'p2', keys: clone(KEY_PRESETS.p2), pad: clone(PAD_DEFAULT), padId: null, padIndex: -1, deadzone: 0.35, touch: false },
    ],
  };
}
const clone = (o) => JSON.parse(JSON.stringify(o));
function load() {
  try { const v = JSON.parse(localStorage.getItem('qc.input.v2') || 'null'); if (v && v.v === 2 && v.slots && v.slots.length === 2) return v; } catch {}
  return defaults();
}

export class Input {
  constructor() {
    this.cfg = load();
    this.down = new Set();
    this.fresh = new Set(); this.releaseLater = new Set(); this.releaseNow = new Set(); // keys pressed since the last poll; taps shorter than a frame still count once
    this.pressedQueue = [];
    this.prevMenu = [0, 0, 0];
    this.menuEdges = [0, 0, 0];   // [P1, P2, unclaimed pads]
    this.repeat = [{}, {}, {}];
    this.capture = null;
    this.padLive = [null, null];  // live Gamepad per slot this frame
    this.padWasConnected = [false, false];
    this.lastDevice = ['kb', 'kb'];
    this.touchBits = 0;
    this.prevButtons = new Map();
    this.listeners = { claim: [], disconnect: [], reconnect: [] };
    addEventListener('keydown', (e) => {
      if (this.suspended) return; // an HTML form (sign-in etc.) has the keyboard
      if (this.capture && (this.capture.kind === 'key' || this.capture.kind === 'any')) { e.preventDefault(); const cb = this.capture.cb; this.capture = null; cb(e.code === 'Escape' ? { type: 'cancel' } : { type: 'key', code: e.code }); return; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Backspace', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedQueue.push(e);
      this.down.add(e.code); this.fresh.add(e.code); this.releaseLater.delete(e.code); this.releaseNow.delete(e.code);
      for (let p = 0; p < 2; p++) if (this.cfg.slots[p].preset !== 'none' && Object.values(this.cfg.slots[p].keys).some((ks) => ks.includes(e.code))) this.lastDevice[p] = 'kb';
    });
    addEventListener('keyup', (e) => { if (this.fresh.has(e.code)) this.releaseLater.add(e.code); else this.down.delete(e.code); });
    addEventListener('blur', () => { this.down.clear(); this.fresh.clear(); this.releaseLater.clear(); this.releaseNow.clear(); });
  }
  on(evt, fn) { this.listeners[evt].push(fn); }
  emit(evt, a) { for (const f of this.listeners[evt]) f(a); }
  save() { try { localStorage.setItem('qc.input.v2', JSON.stringify(this.cfg)); } catch {} }
  resetSlot(p) { const d = defaults().slots[p]; const keep = { padId: this.cfg.slots[p].padId, padIndex: this.cfg.slots[p].padIndex }; this.cfg.slots[p] = { ...d, ...keep }; this.save(); }
  setPreset(p, name) { const s = this.cfg.slots[p]; s.preset = name; if (name !== 'none') s.keys = clone(KEY_PRESETS[name]); this.save(); }

  allPads() { return (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean); }
  slotPad(p) { return this.padLive[p]; }
  kind(p) {
    if (this.lastDevice[p] === 'touch') return 'touch';
    if (this.lastDevice[p] === 'pad' && this.cfg.slots[p].padId) return padKind(this.cfg.slots[p].padId);
    return 'kb';
  }
  // Resolve which physical pad each slot uses this frame (by id, then index).
  resolvePads() {
    const pads = this.allPads(), used = new Set();
    for (let p = 0; p < 2; p++) {
      const s = this.cfg.slots[p];
      let gp = null;
      if (s.padId) {
        gp = pads.find((g) => g.id === s.padId && g.index === s.padIndex && !used.has(g.index)) || pads.find((g) => g.id === s.padId && !used.has(g.index)) || null;
        if (gp) { used.add(gp.index); if (s.padIndex !== gp.index) { s.padIndex = gp.index; } }
      }
      if (this.padWasConnected[p] && !gp) this.emit('disconnect', p);
      if (!this.padWasConnected[p] && gp && s.padId && this._seenOnce?.[p]) this.emit('reconnect', p);
      if (gp) (this._seenOnce ||= [false, false])[p] = true;
      this.padWasConnected[p] = !!gp;
      this.padLive[p] = gp;
    }
    return { pads, used };
  }
  claim(p, gp) {
    const s = this.cfg.slots[p];
    s.padId = gp.id; s.padIndex = gp.index; this.save();
    this.lastDevice[p] = 'pad';
    this.emit('claim', { p, kind: padKind(gp.id), id: gp.id });
  }
  release(p) { const s = this.cfg.slots[p]; s.padId = null; s.padIndex = -1; this.padWasConnected[p] = false; this.save(); }

  stickDir(gp, dz) {
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0, mag = Math.hypot(x, y);
    if (mag < dz) return 0;
    let v = 0;
    if (x < -0.38 * mag) v |= BTN.L; if (x > 0.38 * mag) v |= BTN.R;
    if (y < -0.38 * mag) v |= BTN.U; if (y > 0.38 * mag) v |= BTN.D;
    return v;
  }
  padHeld(gp, buttons) { for (const b of buttons || []) { const bt = gp.buttons[b]; if (bt && (bt.pressed || bt.value > 0.5)) return true; } return false; }

  held(p, action) {
    const s = this.cfg.slots[p];
    if (s.preset !== 'none') for (const k of s.keys[action] || []) if (this.down.has(k)) return true;
    const gp = this.padLive[p];
    if (gp) {
      if (this.padHeld(gp, s.pad[action])) return true;
      const st = this.stickDir(gp, s.deadzone);
      if (['up', 'down', 'left', 'right'].includes(action) && (st & BIT[action])) return true;
    }
    if ((s.touch || this.lastDevice[p] === 'touch') && BIT[action] && (this.touchBits & BIT[action])) return true;
    if (action === 'pause' && (s.touch || this.lastDevice[p] === 'touch') && (this.touchBits & 1024)) return true;
    return false;
  }
  // Simulation input bits for a slot (absolute directions; the sim makes them relative).
  bits(p) {
    let v = 0;
    for (const a of Object.keys(BIT)) if (this.held(p, a)) v |= BIT[a];
    if ((v & BTN.L) && (v & BTN.R)) v &= ~(BTN.L | BTN.R); // SOCD: left+right = neutral
    if ((v & BTN.U) && (v & BTN.D)) v &= ~BTN.D;          // up wins over down
    return v;
  }

  // Once per frame: controllers, claims, menu edges (with key repeat).
  poll() {
    for (const k of this.releaseNow) this.down.delete(k);
    this.releaseNow.clear();
    const { pads, used } = this.resolvePads();
    // capture for remapping (pad)
    if (this.capture && (this.capture.kind === 'pad' || this.capture.kind === 'any')) {
      const gp = this.padLive[this.capture.p];
      if (gp) gp.buttons.forEach((b, i) => { const prev = this.prevButtons.get(gp.index + ':' + i); if ((b.pressed || b.value > 0.5) && !prev && this.capture) { const cb = this.capture.cb; this.capture = null; cb({ type: 'pad', button: i }); } });
    }
    let unclaimedEdges = 0;
    for (const gp of pads) {
      const fresh = (i) => (gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5)) && !this.prevButtons.get(gp.index + ':' + i);
      const slot = [0, 1].find((p) => this.padLive[p] === gp);
      if (slot !== undefined && gp.buttons.some((b) => b.pressed)) this.lastDevice[slot] = 'pad';
      if (slot === undefined && !used.has(gp.index)) {
        // unclaimed: A claims the first free slot; it can also navigate menus meanwhile
        if (fresh(0) && !this.capture) {
          const free = [0, 1].find((p) => !this.cfg.slots[p].padId || !this.padLive[p] && !pads.some((g) => g.id === this.cfg.slots[p].padId));
          if (free !== undefined) { this.claim(free, gp); this.padLive[free] = gp; this.padWasConnected[free] = true; (this._seenOnce ||= [false, false])[free] = true; }
        }
        let m = 0;
        const st = this.stickDir(gp, 0.4);
        if (this.padHeld(gp, [12]) || (st & BTN.U)) m |= 1; if (this.padHeld(gp, [13]) || (st & BTN.D)) m |= 2;
        if (this.padHeld(gp, [14]) || (st & BTN.L)) m |= 4; if (this.padHeld(gp, [15]) || (st & BTN.R)) m |= 8;
        if (this.padHeld(gp, [1])) m |= 32; if (this.padHeld(gp, [9])) m |= 128;
        unclaimedEdges |= m;
      }
      gp.buttons.forEach((b, i) => this.prevButtons.set(gp.index + ':' + i, b.pressed || b.value > 0.5));
    }
    for (let p = 0; p < 3; p++) {
      let cur = 0;
      if (p < 2) {
        const s = this.cfg.slots[p], gp = this.padLive[p];
        if (this.held(p, 'up')) cur |= 1; if (this.held(p, 'down')) cur |= 2; if (this.held(p, 'left')) cur |= 4; if (this.held(p, 'right')) cur |= 8;
        // menu confirm/back are fixed by position on pads (A / B), Light / Guard on keyboard & touch
        if ((s.preset !== 'none' && (s.keys.light || []).some((k) => this.down.has(k))) || (gp && this.padHeld(gp, [0]))) cur |= 16;
        if ((s.preset !== 'none' && (s.keys.guard || []).some((k) => this.down.has(k))) || (gp && this.padHeld(gp, [1]))) cur |= 32;
        if (this.held(p, 'special') && !gp) cur |= 64;
        if (this.held(p, 'pause')) cur |= 128;
        if ((s.touch || this.lastDevice[p] === 'touch') && (this.touchBits & BTN.LA)) cur |= 16;
        if ((s.touch || this.lastDevice[p] === 'touch') && (this.touchBits & BTN.GD)) cur |= 32;
      } else cur = unclaimedEdges;
      let edge = cur & ~this.prevMenu[p];
      for (const [a, m] of [['up', 1], ['down', 2], ['left', 4], ['right', 8]]) {
        if (cur & m) { this.repeat[p][a] = (this.repeat[p][a] || 0) + 1; if (this.repeat[p][a] > 22 && this.repeat[p][a] % 5 === 0) edge |= m; }
        else this.repeat[p][a] = 0;
      }
      this.menuEdges[p] = edge; this.prevMenu[p] = cur;
    }
    // a tap released before this poll stays down for this frame (menus and gameplay see it once), then releases next poll
    this.releaseNow = new Set(this.releaseLater); this.releaseLater.clear(); this.fresh.clear();
  }
  // Menu helpers: p = 0/1 for a player, -1 for anyone (includes unclaimed pads)
  menu(p = -1) {
    const e = p < 0 ? (this.menuEdges[0] | this.menuEdges[1] | this.menuEdges[2]) : this.menuEdges[p];
    return { up: !!(e & 1), down: !!(e & 2), left: !!(e & 4), right: !!(e & 8), ok: !!(e & 16), back: !!(e & 32), alt: !!(e & 64), start: !!(e & 128) };
  }
  consumeKeys() { const q = this.pressedQueue; this.pressedQueue = []; return q; }

  // ── labels for UI (shows the player's ACTUAL bindings on their current device) ──
  label(p, action, kind = this.kind(p)) {
    const s = this.cfg.slots[p];
    if (kind === 'touch') return { text: { light: 'L', heavy: 'H', special: 'S', guard: 'G', throw: 'T', super: 'SU', pause: 'II' }[action] || action.toUpperCase(), kind };
    if (kind === 'xbox' || kind === 'ps' || kind === 'pad') { const b = (s.pad[action] || [])[0]; return { text: b === undefined ? '-' : buttonName(kind, b), kind, button: b }; }
    return { text: prettyKey((s.keys[action] || [])[0] || '-'), kind: 'kb' };
  }
  // Every duplicate binding across both players: [{p, action, other: {p, action}, code}]
  conflicts() {
    const out = [], seen = new Map();
    for (let p = 0; p < 2; p++) {
      const s = this.cfg.slots[p];
      if (s.preset === 'none') continue;
      for (const a of ACTIONS) for (const k of s.keys[a] || []) {
        const prev = seen.get(k);
        if (prev && !(prev.p === p && prev.action === a)) out.push({ p, action: a, other: prev, code: k });
        else seen.set(k, { p, action: a });
      }
    }
    for (let p = 0; p < 2; p++) {
      const pm = new Map();
      for (const a of ACTIONS) for (const b of this.cfg.slots[p].pad[a] || []) { if (pm.has(b)) out.push({ p, action: a, other: { p, action: pm.get(b) }, pad: b }); else pm.set(b, a); }
    }
    return out;
  }
  // Rebind with automatic swap if the input is already used elsewhere.
  rebind(p, action, r) {
    const s = this.cfg.slots[p];
    let swapped = null;
    if (r.type === 'key') {
      for (let q = 0; q < 2; q++) for (const a of ACTIONS) {
        const ks = this.cfg.slots[q].keys[a] || [];
        if (ks.includes(r.code) && !(q === p && a === action)) { this.cfg.slots[q].keys[a] = (s.keys[action] || []).slice(0, 1); swapped = { p: q, action: a }; }
      }
      s.keys[action] = [r.code];
    } else {
      for (const a of ACTIONS) if ((s.pad[a] || []).includes(r.button) && a !== action) { s.pad[a] = (s.pad[action] || []).slice(0, 1); swapped = { p, action: a }; }
      s.pad[action] = [r.button];
    }
    this.save();
    return swapped;
  }
}

export function prettyKey(code) {
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '').replace('NumpadEnter', 'NUM ENT').replace('Numpad', 'NUM').replace('Comma', ',').replace('Period', '.')
    .replace('Slash', '/').replace('Escape', 'ESC').replace('Backspace', 'BKSP').replace('Semicolon', ';').replace('Space', 'SPACE').replace('Enter', 'ENTER').toUpperCase();
}
