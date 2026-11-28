// 32×32 character portraits, built from primitives in buffer coordinates.
// Expressions: 'normal' | 'hurt' | 'win'. Facing right (flip for P2).
import { PixBuf } from './pixbuf.js';
import { PAL, ALT } from './palette.js';

const cache = new Map();

function ato(b, ex) {
  // jacket & shoulders
  b.poly([[2, 32], [30, 32], [27, 24], [5, 24]].map(([x, y]) => [x, -y]), PAL.red1);
  b.poly([[13, 32], [19, 32], [17, 25], [15, 25]].map(([x, y]) => [x, -y]), PAL.white);
  b.rect(12, 26, 1, 6, PAL.gold1); b.rect(19, 26, 1, 6, PAL.gold1);
  // towel with woven stripes
  b.rect(5, 23, 22, 3, PAL.white);
  for (let x = 6; x < 26; x += 4) { b.put(x, 24, PAL.gold1); b.put(x + 1, 24, PAL.teal1); b.put(x + 2, 24, PAL.red2); }
  b.rect(23, 26, 3, 6, PAL.white); b.rect(24, 28, 1, 1, PAL.gold1);
  // neck
  b.rect(13, 19, 7, 5, PAL.skA1);
  // head
  b.ellipse(16.5, 13, 8, 9, PAL.skA2);
  b.ellipse(13, 11, 3, 4, PAL.skA3);
  b.rect(8, 12, 2, 4, PAL.skA1); b.put(8, 13, PAL.skA0); // ear
  // flat-top grey hair
  b.rect(9, 3, 15, 4, PAL.bone); b.rect(10, 2, 13, 1, PAL.grey); b.rect(9, 6, 2, 4, PAL.grey); b.rect(11, 6, 12, 1, PAL.grey);
  // beard
  b.ellipse(17.5, 19, 6.5, 3.6, PAL.bone); b.rect(12, 16, 2, 3, PAL.bone); b.rect(22, 16, 2, 3, PAL.bone);
  b.rect(15, 21, 5, 1, PAL.grey);
  // eyes & brows
  const ey = ex === 'hurt' ? 12 : 11;
  if (ex === 'hurt') { b.rect(14, ey, 3, 1, PAL.ink); b.rect(20, ey, 3, 1, PAL.ink); }
  else { b.rect(14, ey, 3, 2, PAL.white); b.rect(20, ey, 3, 2, PAL.white); b.put(16, ey, PAL.ink); b.put(16, ey + 1, PAL.ink); b.put(22, ey, PAL.ink); b.put(22, ey + 1, PAL.ink); }
  // stern brows angled toward the nose
  b.rect(13, 9, 4, 1, PAL.ink); b.put(16, 10, PAL.ink); b.rect(20, 9, 4, 1, PAL.ink); b.put(20, 10, PAL.ink);
  if (ex === 'win') { b.rect(13, 8, 4, 1, PAL.ink); b.rect(20, 8, 4, 1, PAL.ink); }
  // nose
  b.rect(23, 13, 2, 3, PAL.skA1); b.put(24, 15, PAL.skA0);
  // mouth
  if (ex === 'win') { b.rect(16, 18, 6, 2, PAL.ink); b.rect(17, 18, 4, 1, PAL.white); }
  else if (ex === 'hurt') { b.rect(17, 18, 4, 2, PAL.ink); }
  else { b.rect(16, 18, 6, 1, PAL.skA0); }
  // forehead creases & a scar over the brow (years in the ring)
  b.rect(13, 7, 6, 1, PAL.skA1); b.put(21, 8, PAL.skA3); b.put(22, 9, PAL.skA3);
}

function adjoa(b, ex) {
  // jersey with wax-print collar panel
  b.poly([[3, 32], [29, 32], [26, 25], [7, 25]].map(([x, y]) => [x, -y]), PAL.teal1);
  for (let x = 8; x < 26; x += 3) { b.put(x, 26, PAL.yel1); b.put(x + 1, 27, PAL.org1); b.put(x, 28, PAL.yel1); }
  // bag strap
  for (let i = 0; i < 9; i++) { b.put(9 + i * 2, 31 - i, PAL.org1); b.put(10 + i * 2, 31 - i, PAL.org1); }
  // neck
  b.rect(14, 20, 6, 6, PAL.skB1);
  // braids trailing back with gold beads
  b.rect(5, 10, 5, 3, PAL.ink2); b.rect(3, 12, 4, 10, PAL.ink2); b.rect(6, 13, 3, 9, PAL.ink2);
  b.put(4, 22, PAL.gold2); b.put(7, 22, PAL.gold2); b.put(4, 16, PAL.ink); b.put(7, 17, PAL.ink);
  // face
  b.ellipse(17, 14, 7, 8.5, PAL.skB2);
  b.ellipse(14, 13, 2.5, 4, PAL.skB3);
  b.rect(9, 13, 2, 3, PAL.skB1); b.put(10, 16, PAL.gold2); // ear + earring
  // helmet with white stripe and visor
  b.ellipse(16.5, 8, 9.5, 6, PAL.teal2);
  b.rect(7, 8, 19, 3, PAL.teal2);
  b.rect(12, 2, 6, 2, PAL.white); b.rect(10, 4, 3, 1, PAL.teal3);
  b.rect(19, 10, 9, 2, PAL.ink2); b.rect(20, 10, 6, 1, PAL.teal0);
  b.rect(8, 11, 4, 1, PAL.teal0);
  // eyes
  if (ex === 'hurt') { b.rect(15, 15, 3, 1, PAL.ink); b.rect(21, 15, 2, 1, PAL.ink); }
  else { b.rect(15, 14, 3, 2, PAL.white); b.rect(21, 14, 2, 2, PAL.white); b.put(17, 14, PAL.ink); b.put(17, 15, PAL.ink); b.put(22, 14, PAL.ink); b.put(22, 15, PAL.ink); }
  // brows: one raised (confident)
  b.rect(15, 12, 3, 1, PAL.ink); b.rect(21, 13, 2, 1, PAL.ink); b.put(20, 12, PAL.ink);
  // nose
  b.rect(23, 16, 1, 2, PAL.skB1);
  // mouth: smirk / grin / grimace
  if (ex === 'win') { b.rect(17, 19, 5, 2, PAL.ink); b.rect(18, 19, 3, 1, PAL.white); }
  else if (ex === 'hurt') { b.rect(18, 19, 3, 2, PAL.ink); }
  else { b.rect(17, 20, 4, 1, PAL.skB0); b.put(21, 19, PAL.skB0); }
}


function eyes(b, ex, x1, x2, y, small = false) {
  if (ex === 'hurt') { b.rect(x1, y + 1, 3, 1, PAL.ink); b.rect(x2, y + 1, small ? 2 : 3, 1, PAL.ink); return; }
  b.rect(x1, y, 3, 2, PAL.white); b.rect(x2, y, small ? 2 : 3, 2, PAL.white);
  b.put(x1 + 2, y, PAL.ink); b.put(x1 + 2, y + 1, PAL.ink); b.put(x2 + (small ? 1 : 2), y, PAL.ink); b.put(x2 + (small ? 1 : 2), y + 1, PAL.ink);
}
function mouth(b, ex, x, y, w, lip) {
  if (ex === 'win') { b.rect(x, y, w, 2, PAL.ink); b.rect(x + 1, y, w - 2, 1, PAL.white); }
  else if (ex === 'hurt') b.rect(x + 1, y, w - 2, 2, PAL.ink);
  else b.rect(x, y + 1, w, 1, lip);
}
function efua(b, ex) {
  b.poly([[3, 32], [29, 32], [26, 24], [6, 24]].map(([x, y]) => [x, -y]), PAL.nav1);
  b.poly([[8, 32], [24, 32], [22, 25], [10, 25]].map(([x, y]) => [x, -y]), PAL.hv1);
  b.rect(9, 28, 15, 1, PAL.hvs);
  b.rect(14, 19, 6, 6, PAL.skC1);
  b.ellipse(16.5, 14, 7, 8.5, PAL.skC2); b.ellipse(14, 13, 2.5, 4, PAL.skC3);
  b.rect(9, 13, 2, 4, PAL.skC1); b.put(9, 17, PAL.elec);
  b.ellipse(16.5, 8, 9.5, 5.5, PAL.yel1); b.rect(5, 9, 24, 2, PAL.yel0); b.rect(12, 3, 7, 1, PAL.yel2);
  b.rect(22, 6, 4, 3, PAL.lampHi); b.rect(26, 7, 1, 1, PAL.white);
  eyes(b, ex, 14, 20, 14);
  b.rect(14, 12, 4, 1, PAL.ink); b.rect(20, 12, 3, 1, PAL.ink);
  if (ex !== 'hurt') b.put(23, 11, PAL.ink);
  b.rect(23, 16, 1, 2, PAL.skC1);
  mouth(b, ex, 17, 19, 5, PAL.skC0);
  if (ex === 'win') for (const [x, y] of [[4, 20], [28, 18], [6, 26]]) { b.put(x, y, PAL.elec); b.put(x + 1, y - 1, PAL.white); }
}
function yaw(b, ex) {
  b.poly([[1, 32], [31, 32], [28, 23], [4, 23]].map(([x, y]) => [x, -y]), PAL.pur1);
  for (let x = 5; x < 28; x += 4) { b.put(x, 26, PAL.lim1); b.put(x + 2, 29, PAL.lim2); }
  b.rect(12, 18, 8, 6, PAL.skD1);
  b.rect(8, 21, 16, 2, PAL.ink); b.rect(6, 20, 4, 4, PAL.red2); b.rect(22, 20, 4, 4, PAL.red1);
  b.ellipse(16.5, 12, 8.5, 9, PAL.skD2); b.ellipse(13, 11, 3, 4, PAL.skD3);
  b.rect(8, 3, 17, 4, PAL.ink2); b.rect(8, 7, 2, 4, PAL.ink2);
  b.rect(12, 10, 14, 3, PAL.ink); b.rect(14, 11, 3, 1, PAL.dgrey); b.rect(21, 11, 3, 1, PAL.dgrey);
  if (ex === 'hurt') b.rect(13, 9, 12, 1, PAL.ink);
  b.ellipse(18, 18, 6.5, 3.5, PAL.ink2);
  b.rect(24, 13, 2, 3, PAL.skD1);
  mouth(b, ex, 15, 17, 7, PAL.skD3);
  if (ex === 'win') { b.rect(14, 16, 9, 4, PAL.ink); b.rect(15, 16, 7, 1, PAL.white); }
  b.rect(26, 22, 3, 7, PAL.ink); b.rect(25, 19, 5, 4, PAL.grey);
}
function kwame(b, ex) {
  b.poly([[0, 32], [32, 32], [29, 22], [3, 22]].map(([x, y]) => [x, -y]), PAL.sgl1);
  for (let y = 24; y < 32; y += 3) b.rect(1, y, 30, 1, PAL.strp);
  b.rect(11, 17, 10, 6, PAL.skA1);
  b.ellipse(16.5, 12, 9, 9.5, PAL.skA2); b.ellipse(12, 7, 3, 3, PAL.skA3);
  b.rect(7, 12, 2, 4, PAL.skA1);
  b.ellipse(17, 19, 8, 5, PAL.white); b.rect(10, 15, 3, 3, PAL.white); b.rect(22, 15, 3, 3, PAL.white);
  eyes(b, ex, 13, 20, 12);
  b.rect(12, 10, 5, 1, PAL.white); b.rect(20, 10, 4, 1, PAL.white);
  b.rect(24, 13, 2, 3, PAL.skA1);
  if (ex === 'win') { b.rect(15, 18, 7, 2, PAL.ink); b.rect(16, 18, 5, 1, PAL.white); }
  else if (ex === 'hurt') b.rect(16, 18, 5, 2, PAL.ink);
  else b.rect(15, 18, 7, 1, PAL.grey);
  b.rect(27, 4, 3, 16, PAL.wd1); b.rect(25, 2, 7, 5, PAL.wd2);
}
function akua(b, ex) {
  b.poly([[3, 32], [29, 32], [26, 24], [6, 24]].map(([x, y]) => [x, -y]), PAL.mag1);
  b.rect(12, 26, 9, 6, PAL.bone);
  b.rect(14, 19, 6, 6, PAL.skB1);
  b.ellipse(17, 15, 7, 8, PAL.skB2); b.ellipse(14, 14, 2.5, 3.5, PAL.skB3);
  b.ellipse(16.5, 7, 10, 6, PAL.grn1);
  for (let x = 8; x < 26; x += 3) { b.put(x, 5, PAL.grn2); b.put(x + 1, 8, PAL.grn3); }
  b.rect(4, 4, 5, 4, PAL.grn2); b.rect(3, 2, 3, 3, PAL.grn1);
  b.rect(13, 14, 4, 3, PAL.gold1); b.rect(19, 14, 4, 3, PAL.gold1);
  b.rect(14, 15, 2, 1, ex === 'hurt' ? PAL.ink : PAL.white); b.rect(20, 15, 2, 1, ex === 'hurt' ? PAL.ink : PAL.white);
  if (ex !== 'hurt') { b.put(15, 15, PAL.ink); b.put(21, 15, PAL.ink); }
  b.rect(17, 15, 2, 1, PAL.gold1);
  b.rect(12, 18, 2, 1, PAL.skB1); b.rect(21, 19, 2, 1, PAL.skB1);
  b.rect(23, 17, 1, 2, PAL.skB1);
  mouth(b, ex, 16, 20, 5, PAL.skB0);
  b.put(9, 26, PAL.grn2); b.put(10, 25, PAL.grn3); b.put(10, 27, PAL.mag2);
}
function esi(b, ex) {
  // sky-blue jersey with a white band, strap of the money pouch
  b.poly([[3, 32], [29, 32], [26, 24], [6, 24]].map(([x, y]) => [x, -y]), PAL.es2);
  b.rect(5, 27, 22, 2, PAL.white); b.rect(8, 24, 2, 8, PAL.ink2);
  b.rect(14, 19, 6, 6, PAL.skC1);
  b.ellipse(16.5, 14, 7, 8, PAL.skC2); b.ellipse(14, 13, 2.5, 3.5, PAL.skC3);
  b.rect(8, 9, 3, 8, PAL.ink2); b.rect(7, 15, 2, 5, PAL.ink2); // hair under the cap, short braid
  // red cap, brim to the right
  b.ellipse(16, 7, 9, 4.5, PAL.red2); b.rect(8, 7, 17, 3, PAL.red2); b.rect(21, 8, 8, 2, PAL.red1); b.rect(15, 3, 2, 2, PAL.red1);
  eyes(b, ex, 14, 20, 12);
  b.rect(23, 14, 2, 3, PAL.skC1);
  mouth(b, ex, 16, 19, 5, PAL.skC0);
  if (ex === 'win') for (const [x, y] of [[4, 21], [27, 20], [5, 17]]) { b.put(x, y, PAL.gold2); b.put(x + 1, y, PAL.sgl1); }
}
function kofi(b, ex) {
  // maroon cable-knit jumper
  b.poly([[1, 32], [31, 32], [28, 23], [4, 23]].map(([x, y]) => [x, -y]), PAL.kf1);
  for (let x = 6; x < 28; x += 4) b.rect(x, 25, 1, 7, PAL.kf2);
  b.rect(10, 23, 13, 2, PAL.kf2);
  b.rect(13, 19, 7, 5, PAL.skD1);
  b.ellipse(16.5, 13, 7.5, 8, PAL.skD2); b.ellipse(13.5, 12, 2.5, 3.5, PAL.skD3);
  b.rect(8, 10, 2, 6, PAL.grey); // grey sideburn
  // navy watch cap with a folded band
  b.ellipse(16.5, 5, 9, 4.5, PAL.nav1); b.rect(8, 6, 18, 3, PAL.nav0); b.rect(9, 7, 16, 1, PAL.nav2);
  // white beard
  b.ellipse(17.5, 19, 6.5, 3.8, PAL.bone); b.rect(11, 15, 2, 4, PAL.bone); b.rect(23, 15, 2, 4, PAL.bone);
  eyes(b, ex, 14, 20, 11);
  b.rect(13, 10, 4, 1, PAL.grey); b.rect(20, 10, 4, 1, PAL.grey); // brows
  b.rect(23, 13, 2, 3, PAL.skD1);
  if (ex === 'win') { b.rect(16, 18, 6, 2, PAL.ink); b.rect(17, 18, 4, 1, PAL.white); }
  else if (ex === 'hurt') b.rect(17, 18, 4, 2, PAL.ink);
  else b.rect(16, 18, 6, 1, PAL.skD0);
  if (ex === 'win') { b.rect(2, 14, 4, 6, PAL.brs1); b.rect(3, 15, 2, 4, PAL.lampHi); b.rect(3, 12, 2, 2, PAL.brs0); }
}
function naa(b, ex) {
  // teal captain's coat with gold buttons and a red sash
  b.poly([[2, 32], [30, 32], [27, 23], [5, 23]].map(([x, y]) => [x, -y]), PAL.teal1);
  b.rect(12, 24, 9, 8, PAL.white); b.rect(15, 24, 3, 8, PAL.red2); b.put(9, 27, PAL.gold2); b.put(9, 30, PAL.gold2); b.put(23, 27, PAL.gold2); b.put(23, 30, PAL.gold2);
  b.rect(3, 23, 6, 2, PAL.gold2); b.rect(24, 23, 6, 2, PAL.gold2); // epaulettes
  b.rect(14, 19, 6, 5, PAL.skB1);
  b.ellipse(16.5, 14, 7, 8, PAL.skB2); b.ellipse(14, 13, 2.5, 3.5, PAL.skB3);
  b.rect(8, 10, 2, 8, PAL.ink2);
  // captain's cap: white crown, black brim, gold badge
  b.ellipse(16, 6, 10, 4.5, PAL.white); b.rect(7, 7, 19, 2, PAL.ink); b.rect(20, 8, 9, 2, PAL.ink); b.rect(15, 4, 3, 2, PAL.gold2);
  eyes(b, ex, 14, 20, 12);
  b.rect(23, 14, 2, 3, PAL.skB1);
  mouth(b, ex, 16, 19, 5, PAL.skB0);
  b.put(9, 17, PAL.gold2); // earring
}
function kwesi(b, ex) {
  // hi-vis orange vest over navy, broad shoulders
  b.poly([[0, 32], [32, 32], [29, 22], [3, 22]].map(([x, y]) => [x, -y]), PAL.nav1);
  b.rect(4, 23, 8, 9, PAL.hv1); b.rect(21, 23, 8, 9, PAL.hv1); b.rect(4, 27, 8, 1, PAL.hvs); b.rect(21, 27, 8, 1, PAL.hvs);
  b.rect(13, 18, 8, 5, PAL.skD1);
  b.ellipse(16.5, 12, 8, 8.5, PAL.skD2); b.ellipse(13, 9, 3, 3.5, PAL.skD3); // bald, shiny
  b.ellipse(17, 18, 6.5, 3.5, PAL.ink2); b.rect(10, 13, 2, 5, PAL.ink2); b.rect(23, 13, 2, 5, PAL.ink2); // beard
  // sunglasses (eyes show through only when hurt)
  if (ex === 'hurt') { b.rect(12, 11, 4, 1, PAL.ink); b.rect(19, 11, 4, 1, PAL.ink); }
  else { b.rect(11, 10, 13, 3, PAL.ink); b.put(13, 10, PAL.grey); b.put(20, 10, PAL.grey); }
  b.rect(24, 12, 2, 3, PAL.skD1);
  if (ex === 'win') { b.rect(15, 17, 6, 2, PAL.ink); b.rect(16, 17, 4, 1, PAL.white); }
  else if (ex === 'hurt') b.rect(16, 17, 4, 2, PAL.ink);
  else b.rect(15, 17, 6, 1, PAL.skD0);
}
const DRAWERS = { ato, adjoa, efua, yaw, kwame, akua, esi, kofi, naa, kwesi };

export function portraitCanvas(id, ex = 'normal', alt = false) {
  const k = id + ex + (alt ? 'alt' : '');
  if (cache.has(k)) return cache.get(k);
  const b = new PixBuf(32, 32, 0, 0);
  DRAWERS[id](b, ex);
  b.outline(PAL.ink);
  const c = b.toCanvas(null, alt ? ALT[id] : null);
  cache.set(k, c);
  return c;
}

export function drawPortrait(ctx, id, x, y, ex = 'normal', flip = false, size = 32, alt = false) {
  const c = portraitCanvas(id, ex, alt);
  ctx.save();
  ctx.translate(Math.round(x) + (flip ? size : 0), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(c, 0, 0, 32, 32, 0, 0, size, size);
  ctx.restore();
}
