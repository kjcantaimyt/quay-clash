// Shared UI widgets: menus, panels, word wrap and on-screen binding icons
// (keyboard keys, Xbox A/B/X/Y/RB/RT, PlayStation shapes, touch buttons).
import { PAL } from '../render/palette.js';
import { drawText, drawTextC, drawTextCO, textWidth } from '../render/font.js';
import { VIEW_W, VIEW_H } from '../render/stage.js';
import { sfx } from '../audio/audio.js';

export const G = { c: null, input: null, view: null, settings: null, frame: 0, go: null, toast: null, backdropStage: 0 };

export function panel(x, y, w, h, col = PAL.ui0) { const c = G.c; c.fillStyle = PAL.ink; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = col; c.fillRect(x, y, w, h); c.fillStyle = PAL.ui2; c.fillRect(x, y, w, 1); }
export function backdrop(dim = 0.55) {
  const c = G.c;
  G.view.setStage(G.backdropStage);
  G.view.stage.draw(c, 80 + Math.sin(G.frame / 400) * 70, G.frame, G.settings);
  c.globalAlpha = dim; c.fillStyle = PAL.ui0; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
}
export function title(t, y = 10) { drawTextCO(G.c, t, VIEW_W / 2, y, PAL.fxY, PAL.ink, 2); }
export function wrap(text, n) {
  const words = String(text).split(' '), lines = [];
  let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > n) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines;
}

// menu confirm/back from any device; returns { ...menu(p), keys, enter, esc }
export function menuInput(p = -1) {
  const m = G.input.menu(p), keys = G.input.consumeKeys();
  const enter = keys.some((k) => k.code === 'Enter' || k.code === 'Space' || k.code === 'NumpadEnter'), esc = keys.some((k) => k.code === 'Escape');
  return { ...m, ok: m.ok || enter, back: m.back || esc, keys, enter, esc };
}

export class Menu {
  constructor(items, opts = {}) { this.items = items; this.i = 0; this.opts = opts; }
  update(p = -1, mi = null) {
    const m = mi || menuInput(p);
    const n = this.items.length;
    if (m.up) { this.i = (this.i + n - 1) % n; sfx.menu(); }
    if (m.down) { this.i = (this.i + 1) % n; sfx.menu(); }
    const it = this.items[this.i];
    if ((m.left || m.right) && it.value) { it.act(m.left ? -1 : 1); sfx.menu(); }
    if (m.ok) { sfx.ok(); it.act(0); return 'ok'; }
    if (m.back && this.opts.back) { sfx.back(); this.opts.back(); return 'back'; }
    return null;
  }
  draw(x, y, w = 160, gap = 10) {
    const c = G.c;
    this.items.forEach((it, k) => {
      const sel = k === this.i, yy = y + k * gap;
      if (sel) { c.fillStyle = PAL.ui2; c.fillRect(x - 4, yy - 2, w + 8, 9); c.fillStyle = PAL.fxY; c.fillRect(x - 4, yy - 2, 2, 9); }
      drawText(c, it.label, x, yy, it.disabled ? PAL.dgrey : sel ? PAL.white : PAL.bone);
      if (it.value) { const v = '< ' + it.value() + ' >'; drawText(c, v, x + w - textWidth(v), yy, sel ? PAL.fxY : PAL.grey); }
    });
  }
}

// ── binding icons ───────────────────────────────────────────────────────────
const XBOX_COL = { A: '#5ad06a', B: '#ff5a48', X: '#4aa8e8', Y: '#f6d24a' };
const PS_COL = { CROSS: '#7aa8ff', CIRCLE: '#ff5a5a', SQUARE: '#ff8ad8', TRIANGLE: '#5ad0a0' };
// draws one binding glyph at (x,y) (top-left, 7px tall); returns its width
export function drawGlyph(c, lab, x, y) {
  const t = lab.text;
  if (lab.kind === 'xbox' && XBOX_COL[t]) {
    c.fillStyle = PAL.ink; c.fillRect(x, y - 1, 9, 9); c.fillStyle = XBOX_COL[t]; c.fillRect(x + 1, y, 7, 7); c.fillRect(x, y + 1, 9, 5); c.fillRect(x + 1, y - 1, 7, 9);
    drawText(c, t, x + 3, y + 1, PAL.ink); return 10;
  }
  if (lab.kind === 'ps' && PS_COL[t]) {
    c.fillStyle = PAL.ink; c.fillRect(x, y - 1, 9, 9); c.fillStyle = PS_COL[t];
    if (t === 'CROSS') for (let k = 0; k < 5; k++) { c.fillRect(x + 2 + k, y + 1 + k, 1, 1); c.fillRect(x + 6 - k, y + 1 + k, 1, 1); }
    if (t === 'CIRCLE') { c.fillRect(x + 3, y + 1, 3, 1); c.fillRect(x + 3, y + 5, 3, 1); c.fillRect(x + 2, y + 2, 1, 3); c.fillRect(x + 6, y + 2, 1, 3); }
    if (t === 'SQUARE') { c.fillRect(x + 2, y + 1, 5, 1); c.fillRect(x + 2, y + 5, 5, 1); c.fillRect(x + 2, y + 1, 1, 5); c.fillRect(x + 6, y + 1, 1, 5); }
    if (t === 'TRIANGLE') { c.fillRect(x + 4, y + 1, 1, 1); c.fillRect(x + 3, y + 3, 1, 1); c.fillRect(x + 5, y + 3, 1, 1); c.fillRect(x + 2, y + 5, 5, 1); }
    return 10;
  }
  const w = textWidth(t) + 4;
  const round = lab.kind !== 'kb';
  c.fillStyle = PAL.ink; c.fillRect(x, y - 1, w, 8);
  c.fillStyle = round ? PAL.dgrey : PAL.bone; c.fillRect(x + 1, y - 1, w - 2, 8); c.fillRect(x, y, w, 6);
  if (!round) { c.fillStyle = PAL.grey; c.fillRect(x + 1, y + 6, w - 2, 1); }
  drawText(c, t, x + 2, y, round ? PAL.white : PAL.ink);
  return w + 1;
}
export function drawBinding(c, p, action, x, y, kind) { return drawGlyph(c, G.input.label(p, action, kind), x, y); }
// "PRESS [icon] TO ..." style rich line: parts = strings or {a: action}
export function richLine(c, p, parts, x, y, col = PAL.white, center = false) {
  let w = 0;
  for (const part of parts) w += typeof part === 'string' ? textWidth(part) + 1 : (G.input.label(p, part.a).kind === 'kb' || G.input.label(p, part.a).kind === 'touch' || G.input.label(p, part.a).kind === 'pad' ? textWidth(G.input.label(p, part.a).text) + 5 : 10) + 1;
  let cx = center ? Math.round(x - w / 2) : x;
  for (const part of parts) {
    if (typeof part === 'string') { drawText(c, part, cx, y, col); cx += textWidth(part) + 1; }
    else cx += drawGlyph(c, G.input.label(p, part.a), cx, y) + 1;
  }
  return w;
}
export function toast(msg, frames = 180) { G.toast = { msg, t: frames }; }
export { drawText, drawTextC, drawTextCO, textWidth, PAL, VIEW_W, VIEW_H };
