// Original 3×5 pixel font (4 px advance). Drawn with fillRect so it stays
// crisp at any integer scale. Supports A–Z, 0–9 and common punctuation.
const G = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110',
  E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101',
  I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100',
  Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111',
  0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '110 001 010 100 111', 3: '110 001 010 001 110',
  4: '101 101 111 001 001', 5: '111 100 110 001 110', 6: '011 100 111 101 111', 7: '111 001 010 010 010',
  8: '111 101 111 101 111', 9: '111 101 111 001 110',
  ' ': '000 000 000 000 000', '.': '000 000 000 000 010', ',': '000 000 000 010 100', ':': '000 010 000 010 000',
  '!': '010 010 010 000 010', '?': '110 001 010 000 010', '-': '000 000 111 000 000', '+': '000 010 111 010 000',
  '/': '001 001 010 100 100', '(': '010 100 100 100 010', ')': '010 001 001 001 010', "'": '010 010 000 000 000',
  '"': '101 101 000 000 000', '%': '101 001 010 100 101', '$': '011 110 010 011 110', '#': '101 111 101 111 101', '<': '001 010 100 010 001',
  '>': '100 010 001 010 100', '=': '000 111 000 111 000', '_': '000 000 000 000 111', '*': '000 101 010 101 000',
  '[': '110 100 100 100 110', ']': '011 001 001 001 011', '&': '010 101 010 101 011', '@': '010 101 111 100 011',
  '^': '010 101 000 000 000', '~': '000 011 110 000 000', '|': '010 010 010 010 010', '·': '000 000 010 000 000',
  // arrows (used by the input display):  ↑ ↓ ← → ↖ ↗ ↙ ↘ and a dot
  '↑': '010 111 010 010 010', '↓': '010 010 010 111 010', '←': '000 010 111 010 000', '→': '000 010 111 010 000',
  '↗': '011 001 010 100 000', '↖': '110 100 010 001 000', '↘': '000 100 010 001 011', '↙': '000 001 010 100 110',
  '•': '000 010 111 010 000',
};
G['←'] = '000 100 111 100 000';
G['→'] = '000 001 111 001 000';

const BITS = {};
for (const [k, v] of Object.entries(G)) BITS[k] = v.split(' ').map((row) => [...row].map((c) => c === '1'));

export function textWidth(str, scale = 1) { return Math.max(0, str.length * 4 - 1) * scale; }

export function drawText(ctx, str, x, y, color, scale = 1, shadow = null) {
  str = String(str).toUpperCase();
  if (shadow) drawText(ctx, str, x + scale, y + scale, shadow, scale, null);
  ctx.fillStyle = color;
  let cx = Math.round(x);
  const cy = Math.round(y);
  for (const ch of str) {
    const g = BITS[ch] || BITS['?'];
    for (let ry = 0; ry < 5; ry++) for (let rx = 0; rx < 3; rx++) if (g[ry][rx]) ctx.fillRect(cx + rx * scale, cy + ry * scale, scale, scale);
    cx += 4 * scale;
  }
}

// Text with a 1px outline all round — used for big announcements.
export function drawTextOutlined(ctx, str, x, y, color, outline, scale = 1) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) drawText(ctx, str, x + dx, y + dy, outline, scale);
  drawText(ctx, str, x, y, color, scale);
}
export function drawTextC(ctx, str, cx, y, color, scale = 1, shadow = null) {
  drawText(ctx, str, Math.round(cx - textWidth(String(str), scale) / 2), y, color, scale, shadow);
}
export function drawTextCO(ctx, str, cx, y, color, outline, scale = 1) {
  drawTextOutlined(ctx, str, Math.round(cx - textWidth(String(str), scale) / 2), y, color, outline, scale);
}
