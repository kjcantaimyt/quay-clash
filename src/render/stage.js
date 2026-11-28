// LANTERN QUAY — a waterfront courtyard in Old Quay, Port Nsuo, at dusk.
// Five parallax layers baked once; a few purposeful animations drawn live:
// lighthouse beam, shimmering water, fluttering awnings, harbour lights,
// string lights and a crowd that leans on the railings and reacts to big hits.
import { PAL } from './palette.js';
import { makeCanvas } from './pixbuf.js';
import { drawText, textWidth } from './font.js';

export const VIEW_W = 320, VIEW_H = 180, GROUND_Y = 160, STAGE_W = 480;
export const LAYERS = [
  { key: 'far', f: 0.2 }, { key: 'mid', f: 0.5 }, { key: 'near', f: 0.78 }, { key: 'floor', f: 1 },
];
for (const L of LAYERS) L.w = Math.ceil(VIEW_W + (STAGE_W - VIEW_W) * L.f);

export function rng(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

export function px(c, x, y, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, 1, 1); }
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); }
// vertical dithered band between two colours
export function ditherBand(c, x, y, w, h, colA, colB) {
  for (let yy = 0; yy < h; yy++) {
    const t = (yy + 0.5) / h * 16;
    for (let xx = 0; xx < w; xx++) c.fillStyle = BAYER[(y + yy) & 3][(x + xx) & 3] < t ? colB : colA, c.fillRect(x + xx, y + yy, 1, 1);
  }
}

// ── sky (static, no parallax) ───────────────────────────────────────────────
function bakeSky() {
  const cv = makeCanvas(VIEW_W, VIEW_H), c = cv.getContext('2d');
  const bands = [PAL.sky0, PAL.sky1, PAL.sky2, PAL.sky3, PAL.sky4, PAL.sky5];
  rect(c, 0, 0, VIEW_W, VIEW_H, PAL.sky0);
  const stops = [0, 18, 38, 58, 76, 92, 104];
  for (let i = 0; i < bands.length - 1; i++) {
    rect(c, 0, stops[i], VIEW_W, stops[i + 1] - stops[i] - 6, bands[i]);
    ditherBand(c, 0, stops[i + 1] - 6, VIEW_W, 6, bands[i], bands[i + 1]);
  }
  rect(c, 0, stops[5], VIEW_W, 14, PAL.sky5);
  // low sun sinking behind the sea
  const sx = 214, sy = 98;
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 132) px(c, sx + x, sy + y, y < -6 ? PAL.sun : PAL.sun);
  for (let y = -12; y <= 0; y += 3) rect(c, sx - 14, sy + y + 2, 28, 1, PAL.sky5); // banded sun (8-bit look)
  // cloud streaks
  const r = rng(7);
  for (let i = 0; i < 9; i++) {
    const y = 20 + (r() * 60) | 0, x = (r() * VIEW_W) | 0, w = 20 + (r() * 60) | 0;
    rect(c, x, y, w, 1, y > 60 ? PAL.sky5 : PAL.sky3);
    rect(c, x + 6, y + 1, w - 12, 1, y > 60 ? PAL.sky4 : PAL.sky2);
  }
  // first stars
  for (let i = 0; i < 26; i++) px(c, (r() * VIEW_W) | 0, (r() * 30) | 0, r() < 0.4 ? PAL.bone : PAL.grey);
  return cv;
}

// ── far: sea, headland, old fort, lighthouse, ships, canoes ────────────────
function bakeFar(w) {
  const cv = makeCanvas(w, VIEW_H), c = cv.getContext('2d');
  const sea = 100;
  rect(c, 0, sea, w, 60, PAL.sea1);
  ditherBand(c, 0, sea, w, 8, PAL.sea2, PAL.sea1);
  rect(c, 0, sea + 30, w, 30, PAL.sea0);
  ditherBand(c, 0, sea + 22, w, 8, PAL.sea1, PAL.sea0);
  // distant headland with the whitewashed old fort (left)
  c.fillStyle = PAL.bld0;
  for (let x = 0; x < 120; x++) { const h = 8 + Math.round(6 * Math.sin(x / 17) + 4 * Math.sin(x / 7)); rect(c, x, sea - h, 1, h, PAL.bld0); }
  rect(c, 20, sea - 22, 44, 10, PAL.bld3); rect(c, 20, sea - 24, 44, 2, PAL.bld4);
  for (let x = 20; x < 64; x += 4) rect(c, x, sea - 26, 2, 2, PAL.bld4);
  rect(c, 34, sea - 30, 12, 8, PAL.bld3); rect(c, 34, sea - 32, 12, 2, PAL.bld4);
  for (let x = 24; x < 62; x += 6) rect(c, x, sea - 18, 1, 2, PAL.bld0);
  // lighthouse on the rocky point (right): red & white bands
  const lx = w - 70, top = 44;
  for (let x = lx - 26; x < lx + 30; x++) { const h = 10 + Math.round(4 * Math.sin((x - lx) / 6)); rect(c, x, sea - h, 1, h, PAL.bld0); }
  rect(c, lx + 8, sea - 16, 14, 6, PAL.bld2); rect(c, lx + 8, sea - 17, 14, 1, PAL.bld4); // keeper's house
  for (let y = top; y < sea - 10; y++) {
    const half = 3 + ((y - top) / 14 | 0);
    const band = (((y - top) / 7) | 0) % 2 ? PAL.bone : PAL.hpR;
    rect(c, lx - half, y, half * 2, 1, band);
    px(c, lx + half - 1, y, PAL.bld1);
  }
  rect(c, lx - 4, top - 6, 8, 6, PAL.ink2); rect(c, lx - 3, top - 5, 6, 4, PAL.lamp);
  rect(c, lx - 5, top - 8, 10, 2, PAL.hpR); rect(c, lx - 1, top - 10, 2, 2, PAL.ink2);
  // container ship silhouettes on the horizon
  const ship = (x, y, len) => { rect(c, x, y, len, 3, PAL.bld0); for (let i = 3; i < len - 6; i += 4) rect(c, x + i, y - 2, 3, 2, i % 8 ? PAL.bld1 : PAL.bld2); rect(c, x + len - 6, y - 6, 4, 6, PAL.bld1); px(c, x + len - 5, y - 7, PAL.lamp); };
  ship(140, sea - 2, 40); ship(250, sea - 1, 26);
  // fishing canoes at anchor (painted hulls)
  const canoe = (x, y, a, b2) => { rect(c, x, y, 22, 2, a); rect(c, x + 2, y + 2, 18, 1, b2); px(c, x, y - 1, a); px(c, x + 21, y - 1, a); rect(c, x + 10, y - 7, 1, 7, PAL.bld0); };
  canoe(90, sea + 14, PAL.clay, PAL.limeD); canoe(170, sea + 20, PAL.bluew, PAL.clay); canoe(230, sea + 10, PAL.lime, PAL.bluewD);
  return cv;
}

// ── mid: Old Quay storefronts with balconies and hand-painted signs ────────
const SIGNS = [];
function bakeMid(w) {
  const cv = makeCanvas(w, VIEW_H), c = cv.getContext('2d');
  const base = 140;
  const r = rng(21);
  SIGNS.length = 0;
  const building = (x, bw, top, wall, wallD, trim) => {
    rect(c, x, top, bw, base - top, wall);
    ditherBand(c, x, base - 14, bw, 14, wall, wallD);
    rect(c, x, top, bw, 2, trim);
    rect(c, x + bw - 2, top, 2, base - top, wallD);
    return { x, bw, top };
  };
  const windowLit = (x, y, lit) => { rect(c, x, y, 6, 8, PAL.ink2); rect(c, x + 1, y + 1, 4, 6, lit ? PAL.win : PAL.bld0); if (lit) { rect(c, x + 1, y + 1, 4, 2, PAL.lampHi); } rect(c, x - 1, y + 8, 8, 1, PAL.bone); };
  // left block: barber + boxing club (2 storeys, balcony)
  const b1 = building(0, 74, 54, PAL.clay, PAL.clayD, PAL.bone);
  const b2 = building(74, 66, 66, PAL.lime, PAL.limeD, PAL.bone);
  // right block: chop bar + courier co-op
  const b3 = building(w - 150, 70, 60, PAL.bluew, PAL.bluewD, PAL.bone);
  const b4 = building(w - 80, 80, 48, PAL.bld3, PAL.bld1, PAL.bone);
  // middle: quay opening onto the harbour with bollards (left empty)
  for (const b of [b1, b2, b3, b4]) {
    for (let wx = b.x + 6; wx < b.x + b.bw - 8; wx += 12) windowLit(wx, b.top + 8, r() < 0.65);
    // balcony with railing at y = top + 26
    const by = b.top + 26;
    rect(c, b.x + 2, by, b.bw - 4, 2, PAL.bld0);
    for (let rx = b.x + 3; rx < b.x + b.bw - 3; rx += 3) rect(c, rx, by - 7, 1, 7, PAL.bld0);
    rect(c, b.x + 2, by - 8, b.bw - 4, 1, PAL.bone);
    // doorway at street level
    rect(c, b.x + b.bw / 2 - 6, base - 22, 12, 22, PAL.ink2);
    rect(c, b.x + b.bw / 2 - 5, base - 21, 10, 21, PAL.night);
  }
  // hand-painted signboards
  const sign = (x, y, sw, sh, bg, fg, lines, deco) => {
    rect(c, x - 1, y - 1, sw + 2, sh + 2, PAL.ink2); rect(c, x, y, sw, sh, bg);
    lines.forEach((t, i) => drawText(c, t, x + ((sw - textWidth(t)) >> 1), y + 2 + i * 7, fg));
    if (deco) deco(x, y);
    SIGNS.push({ x, y, sw, sh });
  };
  sign(b1.x + 4, b1.top + 31, 66, 16, PAL.bone, PAL.clayD, ['BLESSED HANDS', 'BARBER'], (x, y) => {
    // painted heads showing the latest cuts
    for (let i = 0; i < 2; i++) { const hx = x + 4 + i * 54, hy = y + 4; rect(c, hx, hy, 6, 7, PAL.skA2); rect(c, hx, hy, 6, 2 + i, PAL.ink); px(c, hx + 4, hy + 4, PAL.ink); }
  });
  sign(b2.x + 4, b2.top + 31, 58, 16, PAL.hpR, PAL.white, ['SEABREAK', 'BOXING CLUB'], (x, y) => { rect(c, x + 2, y + 5, 3, 4, PAL.white); rect(c, x + 53, y + 5, 3, 4, PAL.white); });
  sign(b3.x + 3, b3.top + 31, 64, 16, PAL.yel1, PAL.ink, ["AUNTIE EFUA'S", 'WAAKYE KELEWELE']);
  sign(b4.x + 4, b4.top + 31, 72, 16, PAL.teal1, PAL.white, ['NSUO EXPRESS', 'COURIER CO-OP'], (x, y) => {
    // little bicycle icon
    const bx = x + 64, by2 = y + 10; c.fillStyle = PAL.yel2; for (const o of [0, 5]) { px(c, bx + o, by2 - 1, PAL.yel2); px(c, bx + o - 1, by2, PAL.yel2); px(c, bx + o + 1, by2, PAL.yel2); px(c, bx + o, by2 + 1, PAL.yel2); }
    rect(c, bx, by2 - 2, 5, 1, PAL.yel2);
  });
  // painted proverb over the quay opening (original slogan)
  const qx = b2.x + b2.bw, qw = b3.x - qx;
  rect(c, qx, 112, qw, 3, PAL.bld1);
  const slogan = 'THE SEA NEVER SLEEPS';
  drawText(c, slogan, qx + ((qw - textWidth(slogan)) >> 1), 104, PAL.bone);
  rect(c, qx + 4, 102, 2, 11, PAL.bld1); rect(c, qx + qw - 6, 102, 2, 11, PAL.bld1);
  // rooftop water tanks and aerials
  for (const b of [b1, b3, b4]) { rect(c, b.x + 10, b.top - 8, 10, 8, PAL.bld2); rect(c, b.x + 10, b.top - 9, 10, 1, PAL.bld4); rect(c, b.x + b.bw - 14, b.top - 14, 1, 14, PAL.bld1); rect(c, b.x + b.bw - 18, b.top - 12, 9, 1, PAL.bld1); }
  // parked trotro-style minibus on the right with a painted slogan
  const tx = w - 66, ty = base - 18;
  rect(c, tx, ty, 50, 14, PAL.bone); rect(c, tx, ty + 9, 50, 5, PAL.yel0); rect(c, tx + 2, ty + 2, 40, 5, PAL.bld0);
  for (let i = 0; i < 5; i++) rect(c, tx + 3 + i * 8, ty + 3, 6, 3, PAL.sea2);
  drawText(c, 'SLOW BUT SURE', tx + 1, ty + 9, PAL.clayD);
  rect(c, tx + 6, ty + 14, 6, 4, PAL.ink); rect(c, tx + 36, ty + 14, 6, 4, PAL.ink);
  return { cv, awnings: [
    { x: b1.x + 4, y: base - 24, w: 66, pat: 0 }, { x: b2.x + 4, y: base - 24, w: 58, pat: 1 },
    { x: b3.x + 4, y: base - 24, w: 62, pat: 2 }, { x: b4.x + 6, y: base - 24, w: 50, pat: 3 },
  ], balconies: [b1, b2, b3, b4].map((b) => ({ x: b.x + 4, w: b.bw - 8, y: b.top + 26 })) };
}

// ── near: quayside railing (crowd stands behind it) + lamp posts ───────────
function bakeNear(w) {
  const cv = makeCanvas(w, VIEW_H), c = cv.getContext('2d');
  const ry = 136;
  // low sea wall
  rect(c, 0, ry + 6, w, 10, PAL.bld1); rect(c, 0, ry + 6, w, 1, PAL.bld3);
  for (let x = 0; x < w; x += 16) rect(c, x, ry + 7, 1, 9, PAL.bld0);
  // railing
  rect(c, 0, ry - 2, w, 2, PAL.bld0); rect(c, 0, ry - 2, w, 1, PAL.bld3);
  for (let x = 2; x < w; x += 10) rect(c, x, ry, 2, 6, PAL.bld0);
  // lamp posts
  const posts = [];
  for (let x = 30; x < w; x += 128) {
    rect(c, x, 82, 3, ry - 82 + 6, PAL.ink2); rect(c, x - 3, 80, 9, 3, PAL.ink2); rect(c, x - 2, 83, 7, 4, PAL.lamp); rect(c, x - 1, 84, 5, 2, PAL.lampHi);
    posts.push(x + 1);
  }
  return { cv, posts, railY: ry };
}

// ── floor: courtyard paving with lamp pools ─────────────────────────────────
function bakeFloor(w, posts, nearF) {
  const cv = makeCanvas(w, VIEW_H), c = cv.getContext('2d');
  const top = 152;
  rect(c, 0, top, w, VIEW_H - top, PAL.fl1);
  rect(c, 0, top, w, 1, PAL.fl3);
  ditherBand(c, 0, top + 1, w, 6, PAL.fl2, PAL.fl1);
  ditherBand(c, 0, VIEW_H - 8, w, 8, PAL.fl1, PAL.fl0);
  // perspective paving joints
  const cx = w / 2;
  for (let i = -18; i <= 18; i++) {
    const x0 = cx + i * 18, x1 = cx + i * 30;
    for (let y = top + 1; y < VIEW_H; y++) { const t = (y - top) / (VIEW_H - top); px(c, x0 + (x1 - x0) * t, y, PAL.fl0); }
  }
  for (const y of [top + 5, top + 11, top + 19]) rect(c, 0, y, w, 1, PAL.fl0);
  // warm lamp pools (dithered)
  for (const p of posts) {
    const x = p / nearF; // align roughly with posts as seen from centre
    for (let y = top + 1; y < VIEW_H - 4; y++) for (let xx = -40; xx <= 40; xx++) {
      const d = (xx * xx) / 1600 + ((y - top - 10) * (y - top - 10)) / 260;
      if (d < 1 && BAYER[y & 3][(x + xx) & 3] < (1 - d) * 9) px(c, x + xx, y, PAL.fl3);
    }
  }
  // drain grate and a chalk ring kids drew
  rect(c, w / 2 - 6, VIEW_H - 6, 12, 2, PAL.fl0);
  for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; px(c, 90 + Math.cos(t) * 14, 170 + Math.sin(t) * 3, PAL.fl3); }
  return cv;
}

// ── crowd ───────────────────────────────────────────────────────────────────
export const SHIRTS = [PAL.bluew, PAL.clay, PAL.lime, PAL.bld4, PAL.bone, PAL.sky3, PAL.bluewD, PAL.limeD, PAL.yel0];
export const SKINS = [PAL.skA1, PAL.skB1, PAL.skA2, PAL.skB2, PAL.skA0];
export function makeCrowd(seed, spots) {
  const r = rng(seed), out = [];
  for (const s of spots) for (let x = s.x; x < s.x + s.w - 6; x += 7 + (r() * 6) | 0) {
    if (r() < 0.25) continue;
    out.push({ x, y: s.y, shirt: SHIRTS[(r() * SHIRTS.length) | 0], skin: SKINS[(r() * SKINS.length) | 0],
      hat: r() < 0.3 ? [PAL.yel1, PAL.org1, PAL.teal1, PAL.hpR, PAL.bone][(r() * 5) | 0] : null, ph: r() * 6.28, hype: r(), kid: r() < 0.12 });
  }
  return out;
}
export function drawPerson(c, p, ox, t, excite, lean) {
  const x = Math.round(p.x - ox), y = p.y;
  const cheering = excite > p.hype * 0.8 + 0.15;
  const bob = cheering ? (Math.sin(t * 0.35 + p.ph) > 0 ? -1 : 0) : (Math.sin(t * 0.05 + p.ph) > 0.6 ? -1 : 0);
  const h = p.kid ? 7 : 10;
  const top = y - h + bob;
  rect(c, x, top + 4, 6, h - 4, p.shirt);             // torso
  rect(c, x + 1, top, 4, 4, p.skin);                  // head
  if (p.hat) rect(c, x + 1, top - 1, 4, 2, p.hat);    // headwrap / cap
  else rect(c, x + 1, top, 4, 1, PAL.ink2);
  if (cheering) { rect(c, x - 1, top - 2, 1, 5, p.skin); rect(c, x + 6, top - 2, 1, 5, p.skin); }
  else if (lean) { rect(c, x - 1, y - 1, 8, 1, p.skin); }    // forearms resting on the rail
  rect(c, x, top + 4, 6, 1, PAL.ink2);
}

export class QuayStage {
  constructor() {
    this.sky = bakeSky();
    this.far = bakeFar(LAYERS[0].w);
    const mid = bakeMid(LAYERS[1].w);
    this.mid = mid.cv; this.awnings = mid.awnings;
    const near = bakeNear(LAYERS[2].w);
    this.near = near.cv; this.posts = near.posts; this.railY = near.railY;
    this.floor = bakeFloor(LAYERS[3].w, near.posts, 1);
    this.balconyCrowd = makeCrowd(3, mid.balconies.map((b) => ({ x: b.x, w: b.w, y: b.y - 8 })));
    this.railCrowd = makeCrowd(9, [{ x: 4, w: LAYERS[2].w - 8, y: this.railY - 1 }]);
    this.excite = 0;
    const r = rng(5);
    this.harbourLights = Array.from({ length: 14 }, () => ({ x: (r() * LAYERS[0].w) | 0, y: 99 + ((r() * 3) | 0), ph: r() * 100 }));
  }
  hype(v) { this.excite = Math.min(1, Math.max(this.excite, v)); }

  // camX = world x at the left edge of the view (0..160)
  draw(c, camX, t, opts = {}) {
    this.excite *= 0.985;
    c.drawImage(this.sky, 0, 0);
    const ox = (L) => Math.round(camX * L.f);
    // lighthouse beam sweeping across the sky (dithered, not alpha)
    const fo = ox(LAYERS[0]);
    const lx = LAYERS[0].w - 70 - fo, ly = 41;
    const ang = (t * 0.02) % (Math.PI * 2);
    const sweep = Math.cos(ang);
    if (!opts.reducedFlash || true) {
      const len = 150, spread = 0.06;
      for (let k = 0; k < len; k += 1) {
        const a = Math.PI + sweep * 1.1;
        const bx = lx + Math.cos(a) * k * (sweep > 0 ? 1 : -1) * -1, by = ly + Math.sin(a) * k * 0.25 - k * 0.04;
        const wdt = Math.max(1, k * spread);
        for (let j = -wdt; j <= wdt; j++) {
          const X = Math.round(bx), Y = Math.round(by + j);
          if (((X + Y) & 1) === 0 && Y < 96 && Y > 0) { c.fillStyle = PAL.sky5; c.fillRect(X, Y, 1, 1); }
        }
      }
    }
    c.drawImage(this.far, -fo, 0);
    // lighthouse lamp pulses
    const lit = Math.abs(sweep) > 0.85;
    c.fillStyle = lit ? PAL.lampHi : PAL.lamp; c.fillRect(lx - 3, ly - 2, 6, 4);
    // water shimmer & sun glitter
    for (let i = 0; i < 40; i++) {
      const y = 104 + ((i * 7) % 34), x = ((i * 53 + t * (0.2 + (i % 3) * 0.1)) % (LAYERS[0].w + 20)) - 10 - fo;
      c.fillStyle = i % 4 ? PAL.sea2 : PAL.sea3; c.fillRect(Math.round(x), y, 3 + (i % 3), 1);
    }
    for (let y = 104; y < 136; y += 2) { const w2 = 8 - ((y - 104) / 5 | 0); const jx = Math.sin(t * 0.08 + y) > 0 ? 1 : 0; c.fillStyle = (y & 2) ? PAL.sun : PAL.sky5; c.fillRect(214 - (w2 >> 1) + jx, y, Math.max(1, w2), 1); }
    for (const h of this.harbourLights) if (Math.sin(t * 0.05 + h.ph) > -0.6) { c.fillStyle = PAL.lamp; c.fillRect(h.x - fo, h.y, 1, 1); }
    // mid layer + live awnings + balcony crowd
    const mo = ox(LAYERS[1]);
    c.drawImage(this.mid, -mo, 0);
    this.drawAwnings(c, mo, t);
    for (const p of this.balconyCrowd) drawPerson(c, p, mo, t, this.excite, true);
    // near layer + rail crowd + string lights
    const no = ox(LAYERS[2]);
    for (const p of this.railCrowd) drawPerson(c, p, no, t, this.excite, true);
    c.drawImage(this.near, -no, 0);
    this.drawStringLights(c, no, t);
    // floor
    c.drawImage(this.floor, -ox(LAYERS[3]), 0);
  }

  drawAwnings(c, mo, t) {
    const pats = [[PAL.org0, PAL.yel0, PAL.teal0], [PAL.hpR, PAL.bone, PAL.red0], [PAL.limeD, PAL.yel0, PAL.org0], [PAL.bluewD, PAL.bone, PAL.teal0]];
    for (const a of this.awnings) {
      const P = pats[a.pat];
      for (let i = 0; i < a.w; i++) {
        const x = Math.round(a.x + i - mo);
        if (x < -1 || x > VIEW_W) continue;
        // breeze: a travelling wave lifts the free edge
        const flap = Math.round(1.5 + 1.5 * Math.sin(t * 0.09 - i * 0.35 + a.pat));
        const len = 8 + flap;
        for (let y = 0; y < len; y++) {
          // wax-print-inspired motif: bands with dots and concentric rings
          let col = ((i >> 2) & 1) ? P[0] : P[1];
          if (((i + 2) % 8 === 0 || (i + 3) % 8 === 0) && (y === 3 || y === 4)) col = P[2];
          if (y === 0) col = PAL.ink2;
          c.fillStyle = col; c.fillRect(x, a.y + y, 1, 1);
        }
        c.fillStyle = PAL.ink2; c.fillRect(x, a.y + len, 1, 1);
        if (i % 6 === 0) { c.fillStyle = P[2]; c.fillRect(x, a.y + len - 1, 1, 1); }
      }
    }
  }

  drawStringLights(c, no, t) {
    const posts = this.posts;
    for (let k = 0; k < posts.length - 1; k++) {
      const x0 = posts[k] - no, x1 = posts[k + 1] - no;
      if (x1 < 0 || x0 > VIEW_W) continue;
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), y = 82 + Math.round(14 * 4 * u * (1 - u));
        c.fillStyle = PAL.ink2; c.fillRect(Math.round(x), y, 1, 1);
        if ((x - x0) % 9 === 4) {
          const on = Math.sin(t * 0.07 + x * 1.7) > -0.8;
          c.fillStyle = on ? ((x / 9 | 0) % 3 === 0 ? PAL.lampLo : PAL.lamp) : PAL.lampLo;
          c.fillRect(Math.round(x), y + 1, 1, 2);
          if (on) { c.fillStyle = PAL.lampHi; c.fillRect(Math.round(x), y + 1, 1, 1); }
        }
      }
    }
  }
}

export { QuayStage as Stage };
