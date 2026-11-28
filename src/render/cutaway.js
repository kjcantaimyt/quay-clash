// Super cutaways: the camera swings around from the side view to a FRONT shot
// of the attacker (strikes come at the viewer), then a REVERSE shot over the
// attacker's shoulder onto the defender taking the hits, then swings back to
// the side view for the final launch.
//
// Presentation only: everything here is a pure function of the simulation
// state (s.cine.t, or the grab frame for throw Supers) plus the already
// rendered side-view world canvas. Nothing feeds back into the sim, so it is
// rollback- and online-safe.
import { PAL } from './palette.js';
import { makeCanvas } from './pixbuf.js';
import { portraitCanvas } from './portraits.js';
import { VIEW_W, VIEW_H, GROUND_Y } from './stage.js';
import { FD, S, cineDef } from '../sim/sim.js';

const SWING = 6; // frames for a camera swing (pseudo-3D yaw rotation)
const px = (v) => v / 100;

// ── timeline ────────────────────────────────────────────────────────────────
// Returns null (plain side view) or { from, to, p, shot, t, a, d, hitAge, hitN }.
// from/to are 'side' | 'front' | 'reverse'; p is swing progress 0..1.
export function cutawayState(s) {
  let t, len, hits, a, d, ch;
  if (s.cine) {
    const cd = cineDef(s);
    t = s.cine.t; len = cd.len; hits = cd.hits; a = s.cine.a; d = s.cine.d; ch = s.cine.ch;
  } else {
    // throw Supers (a held grab with damage ticks) get the same treatment
    const i = s.p.findIndex((f) => f.st === S.THROW && f.grabMv === 'su');
    if (i < 0) return null;
    const f = s.p[i], g = FD[f.ch].moves.su.grab;
    if (!g || s.p[1 - i].st !== S.THROWN) return null;
    t = f.sf; len = g.hitFrame; hits = g.ticks || []; a = i; d = 1 - i; ch = f.ch;
  }
  const back = len - 12;                       // swing back to the side view before the launch
  const mid = Math.round(4 + (back - 4) * 0.48); // front → reverse
  if (t < 1 || t >= back + SWING) return null;
  let from = 'side', to = 'front', p = 1;
  if (t < 1 + SWING) p = (t - 1) / SWING;
  else if (t < mid) { from = to = 'front'; }
  else if (t < mid + SWING) { from = 'front'; to = 'reverse'; p = (t - mid) / SWING; }
  else if (t < back) { from = to = 'reverse'; }
  else { from = 'reverse'; to = 'side'; p = (t - back) / SWING; }
  if (from === to) p = 1;
  let last = -99, hitN = 0;
  for (const h of hits) if (h <= t) { last = h; hitN++; }
  return { from, to, p, t, a, d, ch, hitAge: t - last, hitN, len };
}

// ── strike props that fly at the camera, one per fighter ────────────────────
const propCache = new Map();
function prop(id) {
  if (propCache.has(id)) return propCache.get(id);
  const cv = makeCanvas(16, 16), c = cv.getContext('2d');
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  if (id === 'ato') {
    // boxing glove, knuckles to camera
    R(3, 3, 10, 10, PAL.red1); R(4, 2, 8, 1, PAL.red1); R(2, 4, 1, 8, PAL.red1); R(13, 4, 1, 8, PAL.red1);
    R(5, 4, 4, 3, PAL.red2); R(4, 10, 8, 1, PAL.ink); R(5, 12, 6, 2, PAL.white); R(10, 5, 2, 4, PAL.red2);
    R(1, 6, 1, 4, PAL.ink); R(14, 6, 1, 4, PAL.ink); R(4, 1, 8, 1, PAL.ink); R(4, 14, 8, 1, PAL.ink);
  } else if (id === 'adjoa') {
    // bicycle wheel, spokes spinning
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; R(Math.round(7.5 + Math.cos(a) * 7), Math.round(7.5 + Math.sin(a) * 7), 1, 1, PAL.ink); R(Math.round(7.5 + Math.cos(a) * 6), Math.round(7.5 + Math.sin(a) * 6), 1, 1, PAL.teal1); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; for (let r = -5; r <= 5; r++) R(Math.round(7.5 + Math.cos(a) * r), Math.round(7.5 + Math.sin(a) * r), 1, 1, PAL.bone); }
    R(6, 6, 3, 3, PAL.gold1);
  } else if (id === 'efua') {
    // crackling charge orb
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, y - 7.5); if (r < 5.5) R(x, y, 1, 1, r < 2.5 ? PAL.white : PAL.elec); }
    for (const [x, y] of [[1, 3], [2, 4], [13, 2], [12, 3], [14, 12], [13, 13], [2, 13], [1, 12], [7, 0], [8, 15]]) R(x, y, 1, 1, PAL.white);
  } else if (id === 'yaw') {
    // broadcast rings
    for (const [r, col] of [[7, PAL.ink], [6.4, '#c890ff'], [4, PAL.white], [2, '#c890ff']]) for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; R(Math.round(7.5 + Math.cos(a) * r), Math.round(7.5 + Math.sin(a) * r), 1, 1, col); }
    R(7, 7, 2, 2, PAL.white);
  } else if (id === 'kwame') {
    // end grain of a hardwood plank
    R(1, 4, 14, 8, PAL.ink); R(2, 5, 12, 6, '#a0602c'); R(3, 6, 10, 4, '#c88444'); R(5, 7, 6, 2, '#a0602c'); R(7, 7, 2, 2, '#e0a860'); R(2, 5, 12, 1, '#e0a860');
  } else if (id === 'naa') {
    // iron anchor
    R(7, 1, 2, 11, PAL.ink); R(7, 1, 2, 10, '#8a8090'); R(5, 0, 6, 3, PAL.ink); R(6, 1, 4, 1, '#c8bfc4'); R(4, 4, 8, 2, '#8a8090');
    R(2, 10, 3, 3, '#8a8090'); R(11, 10, 3, 3, '#8a8090'); R(4, 12, 8, 2, '#8a8090'); R(1, 9, 2, 2, PAL.white); R(13, 9, 2, 2, PAL.white);
  } else if (id === 'kwesi') {
    // orange-and-white life ring
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, y - 7.5); if (r < 7.5 && r > 3.5) R(x, y, 1, 1, ((Math.atan2(y - 7.5, x - 7.5) + 3.2) * 2 | 0) % 2 ? '#ff7a1a' : PAL.white); }
  } else if (id === 'esi') {
    // a fistful of coins and the leather purse
    R(3, 4, 10, 9, PAL.ink); R(4, 5, 8, 7, '#6e4426'); R(4, 5, 8, 2, '#9c6a3a'); R(7, 8, 2, 2, PAL.gold2);
    for (const [x, y] of [[1, 1], [12, 1], [13, 12], [1, 13], [7, 0]]) { R(x, y, 2, 2, PAL.gold2); R(x, y, 1, 1, PAL.white); }
  } else if (id === 'kofi') {
    // brass storm lantern, lit
    R(5, 0, 6, 2, '#b08a2a'); R(4, 2, 8, 2, '#6a4a12'); R(4, 4, 8, 8, PAL.ink); R(5, 5, 6, 6, '#fff0c0'); R(7, 6, 2, 4, PAL.white);
    R(3, 12, 10, 2, '#b08a2a'); R(4, 14, 8, 1, '#6a4a12');
    for (const [x, y] of [[1, 7], [14, 7], [2, 3], [13, 3]]) R(x, y, 1, 2, '#ffd27a');
  } else {
    // vine knot with leaves
    R(5, 5, 6, 6, PAL.grn2); R(6, 6, 4, 4, PAL.grn3); R(4, 7, 1, 2, PAL.ink); R(11, 7, 1, 2, PAL.ink);
    for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) { R(x, y, 3, 2, PAL.grn3); R(x + 1, y + 1, 1, 1, PAL.grn2); }
    R(7, 1, 2, 4, PAL.grn2); R(7, 11, 2, 4, PAL.grn2); R(1, 7, 4, 2, PAL.grn2); R(11, 7, 4, 2, PAL.grn2);
  }
  propCache.set(id, cv);
  return cv;
}

// dark silhouette of a portrait with a rim light (the attacker seen from behind)
const silCache = new Map();
function silhouette(id, col) {
  const k = id + col;
  if (silCache.has(k)) return silCache.get(k);
  const src = portraitCanvas(id, 'normal'), H = 22;
  const cv = makeCanvas(33, H), c = cv.getContext('2d');
  c.drawImage(src, 0, 0, 32, H, 1, 0, 32, H); // rim: a copy offset toward the defender
  c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, 33, H);
  c.globalCompositeOperation = 'source-over';
  const body = makeCanvas(32, H), b = body.getContext('2d');
  b.drawImage(src, 0, 0, 32, H, 0, 0, 32, H); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#0b0a12'; b.fillRect(0, 0, 32, H);
  c.drawImage(body, 0, 0);
  silCache.set(k, cv);
  return cv;
}

// ── scene painter ───────────────────────────────────────────────────────────
export class Cutaway {
  constructor() {
    this.cv = [makeCanvas(VIEW_W, VIEW_H), makeCanvas(VIEW_W, VIEW_H)];
    this.side = makeCanvas(VIEW_W, VIEW_H);
  }
  // world: the side-view world canvas already rendered this frame; ax: attacker screen x
  paint(cv, which, s, st, world, ax, col, settings, frame) {
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const A = s.p[st.a], D = s.p[st.d];
    const aid = FD[A.ch].id, did = FD[D.ch].id;
    const altA = st.a === 1 && A.ch === D.ch, altD = st.d === 1 && A.ch === D.ch;
    const rev = which === 'reverse';
    const hit = st.hitAge >= 0 && st.hitAge < 7, hk = hit ? st.hitAge : 99;
    // backdrop: the arena's own skyline, enlarged (mirrored for the reverse angle)
    const sx = Math.max(0, Math.min(VIEW_W - 150, Math.round(ax - 75 + (rev ? 40 : -40) * A.face)));
    c.save();
    if (rev) { c.translate(VIEW_W, 0); c.scale(-1, 1); }
    c.drawImage(world, sx, 6, 150, 84, 0, 0, VIEW_W, 180);
    c.restore();
    c.fillStyle = PAL.ink; c.globalAlpha = 0.5; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
    // perspective floor ("mode 7" lite): stretch the arena floor toward a vanishing point
    const hz = 124;
    for (let y = hz; y < VIEW_H; y++) {
      const k = (y - hz) / (VIEW_H - hz), srow = GROUND_Y + Math.min(VIEW_H - GROUND_Y - 1, Math.floor(k * (VIEW_H - GROUND_Y)));
      const w = 40 + k * 260, shift = (frame * (rev ? -1 : 1) * (1 + k * 6)) % 40;
      c.drawImage(world, Math.max(0, Math.min(VIEW_W - w, ax - w / 2 + shift)), srow, w, 1, 0, y, VIEW_W, 1);
    }
    c.fillStyle = PAL.ink; c.globalAlpha = 0.35; c.fillRect(0, hz, VIEW_W, VIEW_H - hz); c.globalAlpha = 1;
    // radial speed lines from the vanishing point in the Super's colour
    const vx = VIEW_W / 2, vy = 82;
    c.fillStyle = col;
    for (let i = 0; i < 28; i++) {
      const ang = i / 28 * Math.PI * 2 + (i % 3) * 0.05, r0 = 60 + ((i * 37 + frame * 9) % 120), len = 14 + (i % 4) * 10;
      for (let l = 0; l < len; l += 2) c.fillRect(Math.round(vx + Math.cos(ang) * (r0 + l)), Math.round(vy + Math.sin(ang) * (r0 + l) * 0.62), 1, 1);
    }
    const shake = hit && settings.shake !== false ? (hk & 1 ? 2 : -2) * Math.max(0, 3 - hk) : 0;
    if (!rev) {
      // FRONT: attacker faces the camera; each strike flies at the viewer
      const lunge = hit ? (hk < 3 ? 1 : 0) : 0;
      const sc = 4 + lunge, w = 32 * sc;
      const bx = Math.round(vx - w / 2 + shake), by = VIEW_H - 16 - w + 6 + (lunge ? 4 : Math.round(Math.sin(frame * 0.25) * 2));
      c.save();
      // face toward screen centre-ish, mirrored for whichever side they stand on
      if (A.face < 0) { c.translate(bx + w, by); c.scale(-1, 1); } else c.translate(bx, by);
      c.drawImage(portraitCanvas(aid, 'win', altA), 0, 0, 32, 32, 0, 0, w, w);
      c.restore();
      if (hit) {
        const pr = prop(aid), grow = [1.5, 3, 5, 8, 10, 11, 12][hk], ps = 16 * grow;
        const ox = (st.hitN & 1 ? -1 : 1) * (40 - hk * 6), oy = 10 - hk * 3;
        c.save(); c.translate(Math.round(vx + ox + shake), Math.round(vy + 24 + oy));
        if (aid === 'adjoa' || aid === 'yaw' || aid === 'esi') c.rotate(frame * 0.4);
        c.drawImage(pr, Math.round(-ps / 2), Math.round(-ps / 2), Math.round(ps), Math.round(ps));
        c.restore();
        if (hk >= 2 && hk <= 4) this.burst(c, vx + ox * 0.4, vy + 24, hk, settings);
      }
    } else {
      // REVERSE: over the attacker's shoulder onto the defender
      const rec = hit ? [6, 10, 8, 6, 4, 2, 1][hk] : 0;
      const dsc = 4, dw = 32 * dsc;
      const dx = Math.round(vx + 70 - dw / 2 + rec + shake), dy = VIEW_H - 16 - dw + 22 + (hit && hk < 3 ? -3 : 0);
      c.save();
      c.translate(dx + dw, dy); c.scale(-1, 1); // defender looks back toward the attacker (left)
      c.drawImage(portraitCanvas(did, 'hurt', altD), 0, 0, 32, 32, 0, 0, dw, dw);
      c.restore();
      if (hit && hk < 5) this.burst(c, dx + dw * 0.35, dy + dw * 0.45, hk, settings);
      // the attacker, close to camera, back turned: a big dark silhouette with a rim light
      const lunge = hit ? [10, 16, 12, 8, 4, 2, 0][hk] : 0;
      const sil = silhouette(aid, col), ss = 4, hx = Math.round(-6 + lunge), hy = 62;
      // shoulders (back to camera) with a rim light on the edge facing the defender, and the striking arm
      const ink = '#0b0a12';
      const arm = hit ? Math.max(0, 60 - hk * 12) : 0;
      c.fillStyle = col;
      c.beginPath(); c.moveTo(hx - 30, VIEW_H); c.lineTo(hx + 2, 140); c.lineTo(hx + 120, 136); c.lineTo(hx + 150 + arm, 150 - arm * 0.4); c.lineTo(hx + 160 + arm, VIEW_H); c.closePath(); c.fill();
      c.fillStyle = ink;
      c.beginPath(); c.moveTo(hx - 30, VIEW_H); c.lineTo(hx + 2, 142); c.lineTo(hx + 118, 139); c.lineTo(hx + 146 + arm, 152 - arm * 0.4); c.lineTo(hx + 156 + arm, VIEW_H); c.closePath(); c.fill();
      c.fillRect(hx + 44, 128, 40, 16); // neck
      c.drawImage(sil, 0, 0, 33, 22, hx, hy, 33 * ss, 22 * ss);
      if (hit && hk < 4) { const pr = prop(aid), ps = 34 - hk * 4; c.drawImage(pr, Math.round(dx + dw * 0.35 - ps / 2 - 6), Math.round(dy + dw * 0.45 - ps / 2), ps, ps); }
    }
  }
  burst(c, x, y, k, settings) {
    const r = 6 + k * 5;
    c.fillStyle = PAL.white;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, l = i & 1 ? r : r * 0.55;
      for (let j = 2; j < l; j += 1.5) c.fillRect(Math.round(x + Math.cos(a) * j), Math.round(y + Math.sin(a) * j), 2, 2);
    }
    if (k <= 2) { c.fillStyle = settings.reducedFlash ? PAL.fxY : PAL.white; c.fillRect(Math.round(x - 4), Math.round(y - 4), 8, 8); }
  }
  // Draws the frame: plain scene, or a cube-style yaw swing between two scenes.
  draw(screen, s, st, view, drawSide, col) {
    const frame = view.t, ax = Math.round(px(s.p[st.a].x) - view.camRound);
    const scene = (name, k) => {
      if (name === 'side') { const c = this.side.getContext('2d'); drawSide(c); return this.side; }
      this.paint(this.cv[k], name, s, st, view.world, ax, col, view.settings, frame);
      return this.cv[k];
    };
    if (st.p >= 1 || st.from === st.to) { screen.drawImage(scene(st.to, 0), 0, 0); return; }
    const A = scene(st.from, 0), B = scene(st.to, 1);
    // rotate around the vertical axis: the old view folds away to one side, the new one unfolds from the other
    const e = st.p * st.p * (3 - 2 * st.p), dir = s.p[st.a].face;
    const wa = Math.max(1, Math.round(VIEW_W * Math.cos(e * Math.PI / 2))), wb = VIEW_W - wa;
    screen.fillStyle = PAL.ink; screen.fillRect(0, 0, VIEW_W, VIEW_H);
    const ya = Math.round(e * 10), yb = Math.round((1 - e) * 10); // slight perspective squash on the far edge
    if (dir > 0) { screen.drawImage(A, 0, 0, VIEW_W, VIEW_H, 0, ya, wa, VIEW_H - ya * 2); if (wb > 0) screen.drawImage(B, 0, 0, VIEW_W, VIEW_H, wa, yb, wb, VIEW_H - yb * 2); }
    else { if (wb > 0) screen.drawImage(B, 0, 0, VIEW_W, VIEW_H, 0, yb, wb, VIEW_H - yb * 2); screen.drawImage(A, 0, 0, VIEW_W, VIEW_H, wb, ya, wa, VIEW_H - ya * 2); }
    // shade the panel that is turning away
    screen.fillStyle = PAL.ink; screen.globalAlpha = 0.5 * e;
    if (dir > 0) screen.fillRect(0, 0, wa, VIEW_H); else screen.fillRect(wb, 0, wa, VIEW_H);
    screen.globalAlpha = 0.5 * (1 - e);
    if (dir > 0) screen.fillRect(wa, 0, wb, VIEW_H); else screen.fillRect(0, 0, wb, VIEW_H);
    screen.globalAlpha = 1;
  }
}
