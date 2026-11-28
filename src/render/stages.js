// The seven arenas of Port Nsuo. Every arena shares the same 480-px combat
// floor, boundaries and start positions (the simulation never reads the
// stage), but has its own palette, parallax layers, animations, ambience and
// music. Floors stay dark and low-contrast so fighters read on every stage.
import { PAL } from './palette.js';
import { makeCanvas } from './pixbuf.js';
import { drawText, textWidth } from './font.js';
import { QuayStage, VIEW_W, VIEW_H, LAYERS, rng, BAYER, px, rect, ditherBand, drawPerson } from './stage.js';

export const STAGES = [
  { id: 'quay', name: 'LANTERN QUAY', sub: 'WATERFRONT COURTYARD · DUSK', music: 'quay', amb: 'quay', home: 'ato' },
  { id: 'market', name: 'SALT LANE MARKET', sub: 'MARKET STREET · RAIN AT CLOSING TIME', music: 'market', amb: 'rain', home: null },
  { id: 'roof', name: "AUNTIE AKUA'S ROOF", sub: 'ROOFTOP GARDEN · HARBOUR VIEW', music: 'roof', amb: 'roof', home: 'akua' },
  { id: 'radio', name: 'NSUO FM COURTYARD', sub: 'COMMUNITY RADIO · NIGHT BROADCAST', music: 'radio', amb: 'radio', home: 'yaw' },
  { id: 'boat', name: 'TETTEH BOATYARD', sub: 'CANOE-BUILDING BEACH · MORNING', music: 'boat', amb: 'boat', home: 'kwame' },
  { id: 'crane', name: 'BERTH 9 CRANES', sub: 'CONTAINER TERMINAL · NIGHT SHIFT', music: 'crane', amb: 'crane', home: 'efua' },
  { id: 'station', name: 'OLD QUAY LORRY PARK', sub: 'TROTRO STATION · MIDDAY', music: 'station', amb: 'station', home: 'adjoa' },
  { id: 'lagoon', name: 'NSUO LAGOON STILTS', sub: 'STILT VILLAGE · MISTY DAWN', music: 'lagoon', amb: 'lagoon', home: 'kofi' },
  { id: 'pitch', name: 'SANDLOT PITCH', sub: 'COMMUNITY FOOTBALL PITCH · SUNSET', music: 'pitch', amb: 'pitch', home: null },
  { id: 'grill', name: 'SUYA SMOKE ROW', sub: 'NIGHT GRILL STREET · LATE', music: 'grill', amb: 'grill', home: 'esi' },
];

const W = LAYERS.map((l) => l.w); // far, mid, near, floor widths
const cv = (w, h = VIEW_H) => { const c = makeCanvas(w, h); return [c, c.getContext('2d')]; };
function gradient(c, w, stops) { // stops: [[y, col], ...] dithered between
  for (let i = 0; i < stops.length - 1; i++) {
    const [y0, a] = stops[i], [y1, b] = stops[i + 1];
    const solid = Math.max(0, y1 - y0 - 6);
    rect(c, 0, y0, w, solid, a);
    ditherBand(c, 0, y0 + solid, w, y1 - y0 - solid, a, b);
  }
}
function windows(c, x, y, w, h, lit, r, dark, warm) {
  for (let wx = x + 4; wx < x + w - 6; wx += 9) for (let wy = y + 4; wy < y + h - 6; wy += 10) {
    rect(c, wx, wy, 5, 6, r() < lit ? warm : dark);
  }
}
function crowdRow(seed, x, w, y, shirts, skins) {
  const r = rng(seed), out = [];
  for (let px2 = x; px2 < x + w - 6; px2 += 7 + ((r() * 6) | 0)) {
    if (r() < 0.22) continue;
    out.push({ x: px2, y, shirt: shirts[(r() * shirts.length) | 0], skin: skins[(r() * skins.length) | 0],
      hat: r() < 0.3 ? shirts[(r() * shirts.length) | 0] : null, ph: r() * 6.28, hype: r(), kid: r() < 0.12, prop: r() < 0.25 ? 1 : 0 });
  }
  return out;
}
const SKINS = [PAL.skA1, PAL.skB1, PAL.skA2, PAL.skB2, PAL.skC1, PAL.skD1];

class Layered {
  constructor(def) { this.def = def; this.excite = 0; }
  hype(v) { this.excite = Math.min(1, Math.max(this.excite, v)); }
  off(i, camX) { return Math.round(camX * LAYERS[i].f); }
  draw(c, camX, t, opts = {}) {
    this.excite *= 0.985;
    c.drawImage(this.sky, 0, 0);
    if (this.skyDyn) this.skyDyn(c, camX, t, opts);
    const o = [0, 1, 2, 3].map((i) => this.off(i, camX));
    c.drawImage(this.far, -o[0], 0);
    if (this.farDyn) this.farDyn(c, o[0], t, opts);
    c.drawImage(this.mid, -o[1], 0);
    if (this.midDyn) this.midDyn(c, o[1], t, opts);
    if (this.crowd) for (const p of this.crowd) drawPerson(c, p, o[2], t, this.excite, true);
    c.drawImage(this.near, -o[2], 0);
    if (this.nearDyn) this.nearDyn(c, o[2], t, opts);
    c.drawImage(this.floor, -o[3], 0);
    if (this.floorDyn) this.floorDyn(c, o[3], t, opts);
  }
  // drawn after the fighters (light weather only, never hides the floor)
  overlay(c, camX, t, opts) { if (this.over) this.over(c, camX, t, opts); }
}

// ── 2. SALT LANE MARKET — rain at closing time ────────────────────────────
class MarketStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#141a2a', s1: '#1e2840', s2: '#2c3a58', s3: '#465670', wall: '#3a3448', wallD: '#28243a', tin: '#5a6272', tinD: '#3c4250',
      tarpB: '#2a5a9a', tarpR: '#9a3030', tarpY: '#b08a20', wood: '#5a3e2c', fl0: '#1c1e2a', fl1: '#262a38', fl2: '#323848', lamp: '#ffcf70', wet: '#4a5a78' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [40, C.s1], [80, C.s2], [110, C.s3], [180, C.s3]]);
    const r = rng(41); for (let i = 0; i < 12; i++) { const y = 10 + r() * 70, x = r() * VIEW_W, w = 40 + r() * 80; rect(c, x, y, w, 3, C.s2); rect(c, x + 8, y + 3, w - 16, 2, C.s1); }
    this.sky = k;
    [k, c] = cv(W[0]);
    for (let x = 0; x < W[0]; x += 22 + ((r() * 18) | 0)) { const h = 30 + r() * 40, w = 18 + r() * 20; rect(c, x, 112 - h, w, h, C.wallD); windows(c, x, 112 - h, w, h, 0.35, r, C.s1, '#e0a050'); }
    this.far = k;
    [k, c] = cv(W[1]);
    rect(c, 0, 70, W[1], 72, C.wall); ditherBand(c, 0, 126, W[1], 16, C.wall, C.wallD);
    const shops = [['MAMA ESI PROVISIONS', '#c8a040'], ['NEW DAWN FABRICS', '#3a8a6a'], ['PHONE CREDIT HERE', '#a04040'], ['BEST TAILORING', '#4a5aa0']];
    let sx = 6;
    this.awn = []; this.lamps = [];
    for (let i = 0; i < 4; i++) {
      const w = 84;
      rect(c, sx, 78, w - 6, 12, shops[i][1]); rect(c, sx, 78, w - 6, 1, '#e8e0d0');
      drawText(c, shops[i][0], sx + ((w - 6 - textWidth(shops[i][0])) >> 1), 81, '#f4f0e8');
      // half-closed roller shutter (closing time)
      rect(c, sx + 6, 92, w - 18, 28, C.tinD); for (let y = 93; y < 120; y += 3) rect(c, sx + 6, y, w - 18, 1, C.tin);
      rect(c, sx + 6, 120, w - 18, 20, '#1a1624'); rect(c, sx + 12, 124, 10, 8, C.lamp);
      this.awn.push({ x: sx, w: w - 6, y: 90 }); this.lamps.push(sx + 40);
      sx += w;
    }
    this.mid = k;
    // near: market stalls with tarps and covered goods
    [k, c] = cv(W[2]);
    const tarps = [C.tarpB, C.tarpR, C.tarpY, C.tarpB, C.tarpR, C.tarpY];
    this.stalls = [];
    for (let i = 0, x = 8; x < W[2] - 40; i++, x += 74) {
      rect(c, x, 128, 52, 18, C.wood); rect(c, x, 128, 52, 2, '#7a5a40');
      rect(c, x + 2, 108, 2, 22, C.wood); rect(c, x + 48, 108, 2, 22, C.wood);
      // goods: tomatoes, onions, garden eggs in basins (half covered with plastic)
      for (let g = 0; g < 4; g++) { const gx = x + 6 + g * 11; rect(c, gx, 124, 9, 4, '#8a8a90'); for (let d = 0; d < 3; d++) px(c, gx + 2 + d * 2, 123, ['#c83a2a', '#d8b070', '#6a3a8a', '#c83a2a'][g]); }
      rect(c, x + 26, 120, 24, 8, 'rgba(180,200,230,0.0)'); for (let d = 0; d < 24; d += 2) px(c, x + 26 + d, 121 + (d % 4 ? 0 : 1), '#9ab0d0');
      this.stalls.push({ x, w: 52, col: tarps[i % tarps.length] });
    }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.fl1); rect(c, 0, 146, W[3], 1, C.fl2); ditherBand(c, 0, 147, W[3], 6, C.fl2, C.fl1); ditherBand(c, 0, VIEW_H - 8, W[3], 8, C.fl1, C.fl0);
    for (let x = 0; x < W[3]; x += 24) rect(c, x, 147, 1, 33, C.fl0);
    this.puddles = [];
    for (let i = 0; i < 7; i++) { const x = 20 + i * 66 + ((r() * 20) | 0), y = 156 + ((r() * 16) | 0), w = 18 + ((r() * 16) | 0); rect(c, x, y, w, 3, C.wet); rect(c, x + 2, y + 1, w - 4, 1, '#5a6c90'); this.puddles.push({ x, y, w }); }
    this.floor = k;
    this.crowd = crowdRow(7, 6, W[2] - 12, 127, ['#3a4a6a', '#5a3a4a', '#4a5a3a', '#6a6a7a', '#2a5a9a', '#9a3030'], SKINS);
    this.drops = Array.from({ length: 90 }, (_, i) => ({ x: (i * 37) % VIEW_W, y: (i * 53) % VIEW_H, s: 3 + (i % 3) }));
  }
  midDyn(c, o, t) {
    const C = this.C;
    for (const a of this.awn) {
      for (let i = 0; i < a.w; i++) {
        const x = a.x + i - o; if (x < -1 || x > VIEW_W) continue;
        const sag = Math.round(1 + Math.sin(i / a.w * Math.PI) * 2);
        rect(c, x, a.y, 1, 6 + sag, (i >> 3) & 1 ? '#7a2a3a' : '#c8b8a0'); px(c, x, a.y + 6 + sag, '#1a1624');
      }
      // water dripping off the awning edge
      for (let k = 0; k < 4; k++) {
        const dx = a.x + 8 + k * 19 - o, ph = (t * 1.6 + k * 23 + a.x) % 40;
        if (ph < 30) px(c, dx, a.y + 9 + ph, '#9ab0d0'); else px(c, dx - 1, a.y + 39, '#c8d8f0');
      }
    }
    for (const l of this.lamps) { const x = l - o; rect(c, x, 90, 1, 6, '#1a1624'); rect(c, x - 2, 96, 5, 3, Math.sin(t * 0.1 + l) > -0.9 ? C.lamp : '#a07030'); }
  }
  nearDyn(c, o, t) {
    for (const s of this.stalls) {
      const x = s.x - o; if (x < -60 || x > VIEW_W + 4) continue;
      const flap = Math.round(Math.sin(t * 0.08 + s.x) * 1.5);
      for (let i = 0; i < 56; i++) { const y = 104 + Math.round(Math.sin(i / 56 * Math.PI) * -3); rect(c, x - 2 + i, y, 1, 5 + (i % 7 === 0 ? flap + 1 : 0), s.col); }
      for (let k = 0; k < 3; k++) { const ph = (t * 1.4 + k * 17 + s.x) % 24; if (ph < 18) px(c, x + 4 + k * 22, 110 + ph, '#9ab0d0'); }
    }
  }
  floorDyn(c, o, t) {
    for (const p of this.puddles) { const x = p.x - o, ph = (t * 0.5 + p.x) % 20; if (ph < 8) { const r2 = ph | 0; px(c, x + (p.w >> 1) - r2, p.y + 1, '#8aa0c8'); px(c, x + (p.w >> 1) + r2, p.y + 1, '#8aa0c8'); } }
  }
  over(c, camX, t, opts) {
    const n = opts.reducedFlash ? 50 : 90;
    c.fillStyle = 'rgba(160,185,220,0.55)';
    for (let i = 0; i < n; i++) { const d = this.drops[i]; const x = ((d.x - t * 1.5 - camX * 0.6) % VIEW_W + VIEW_W) % VIEW_W, y = (d.y + t * d.s) % VIEW_H; c.fillRect(x | 0, y | 0, 1, 3); }
  }
}

// ── 3. AUNTIE AKUA'S ROOF — rooftop garden overlooking the harbour ──────────
class RoofStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#6aa0d0', s1: '#8ab8d8', s2: '#c8d0c0', s3: '#f0c898', sea: '#4a7aa0', seaD: '#3a6088', city: '#8a7a7a', cityD: '#6a5a62', con: '#8a8078', conD: '#6a6058', par: '#a89888', tank: '#3a5a8a' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [50, C.s1], [90, C.s2], [110, C.s3], [180, C.s3]]);
    const r = rng(77); for (let i = 0; i < 6; i++) { const x = r() * VIEW_W, y = 14 + r() * 40, w = 30 + r() * 40; rect(c, x, y, w, 4, '#e8f0f4'); rect(c, x + 6, y - 3, w - 14, 3, '#f4f8fa'); }
    this.sky = k;
    [k, c] = cv(W[0]);
    rect(c, 0, 92, W[0], 30, C.sea); ditherBand(c, 0, 92, W[0], 6, C.s2, C.sea); rect(c, 0, 108, W[0], 14, C.seaD);
    // harbour cranes and a ship on the horizon
    for (const x of [60, 96, 250]) { rect(c, x, 56, 3, 40, '#c84a3a'); rect(c, x - 10, 56, 34, 3, '#c84a3a'); rect(c, x + 18, 59, 2, 14, '#3a3a4a'); }
    rect(c, 150, 86, 60, 6, '#3a4050'); for (let i = 0; i < 6; i++) rect(c, 154 + i * 9, 80, 7, 6, ['#c84a3a', '#3a7ab0', '#d0a040'][i % 3]);
    this.far = k;
    [k, c] = cv(W[1]);
    // the roofscape below: neighbours' rooftops with tanks and dishes
    for (let x = 0; x < W[1]; x += 40 + ((r() * 30) | 0)) { const h = 26 + r() * 26; rect(c, x, 132 - h, 46, h, (x / 40 | 0) % 2 ? C.city : C.cityD); rect(c, x, 132 - h, 46, 2, '#b0a098'); windows(c, x, 132 - h + 4, 46, h - 6, 0.0, r, '#4a3a42', '#4a3a42');
      if (r() < 0.6) { rect(c, x + 10, 132 - h - 10, 12, 10, C.tank); rect(c, x + 10, 132 - h - 11, 12, 1, '#6a8ab0'); }
      if (r() < 0.5) { rect(c, x + 30, 132 - h - 8, 1, 8, '#5a5a5a'); rect(c, x + 26, 132 - h - 11, 8, 4, '#d0d0d0'); } }
    this.mid = k;
    this.lines = [{ x: 30, w: 120, y: 82 }, { x: 200, w: 140, y: 78 }];
    this.clothes = [];
    for (const l of this.lines) for (let x = l.x + 6; x < l.x + l.w - 10; x += 12 + ((r() * 6) | 0)) this.clothes.push({ x, y: l.y, w: 7 + ((r() * 4) | 0), h: 9 + ((r() * 8) | 0), col: ['#e85a8a', '#f0e0a0', '#5ab0e0', '#e8e8e0', '#e8a040', '#7ad060'][(r() * 6) | 0], ph: r() * 6, l });
    [k, c] = cv(W[2]);
    // parapet wall with potted plants: tyres, buckets, basins (peppers, okra, garden eggs)
    rect(c, 0, 128, W[2], 18, C.par); rect(c, 0, 128, W[2], 2, '#c8b8a8'); for (let x = 0; x < W[2]; x += 20) rect(c, x, 130, 1, 16, '#8a7a6a');
    for (let x = 6; x < W[2]; x += 26) {
      const kind = (x / 26 | 0) % 3;
      if (kind === 0) { rect(c, x, 120, 16, 8, '#1e1e22'); rect(c, x + 2, 121, 12, 2, '#3a3a3e'); }
      else if (kind === 1) { rect(c, x + 2, 118, 12, 10, '#d07a2a'); rect(c, x + 2, 118, 12, 1, '#e8a050'); }
      else { rect(c, x, 121, 16, 7, '#5a8ac0'); }
      for (let s = 0; s < 5; s++) { const sx = x + 2 + s * 3; rect(c, sx, 108 + (s % 2) * 3, 1, 12, '#3a8a3a'); px(c, sx - 1, 110 + (s % 2) * 3, '#5ab84a'); px(c, sx + 1, 112, '#5ab84a'); }
      px(c, x + 5, 112, ['#d82a2a', '#5a8a2a', '#6a3a8a'][kind]); px(c, x + 10, 114, ['#e84a2a', '#4a7a2a', '#7a4a9a'][kind]);
    }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.conD); rect(c, 0, 146, W[3], 1, '#9a9088'); ditherBand(c, 0, 147, W[3], 5, C.con, C.conD);
    ditherBand(c, 0, VIEW_H - 8, W[3], 8, C.conD, '#4a4440');
    for (let x = 0; x < W[3]; x += 32) rect(c, x, 147, 1, 33, '#5a5048');
    rect(c, 120, 168, 90, 1, '#2e7a34'); rect(c, 210, 166, 2, 3, '#2e7a34'); // garden hose
    this.floor = k;
    this.crowd = crowdRow(19, 10, W[2] - 20, 127, ['#e85a8a', '#5ab0e0', '#e8e8e0', '#7a5ad0', '#e8a040', '#3a7a5a'], SKINS);
    this.birds = [{ x: 40, y: 30, s: 0.4 }, { x: 140, y: 22, s: 0.3 }, { x: 260, y: 40, s: 0.5 }];
  }
  skyDyn(c, camX, t) { for (const b of this.birds) { const x = ((b.x + t * b.s) % 360) - 20, y = b.y + Math.sin(t * 0.05 + b.x) * 3, f = (t >> 3) & 1; px(c, x, y, '#3a3a4a'); px(c, x - 1, y - f, '#3a3a4a'); px(c, x + 1, y - f, '#3a3a4a'); } }
  midDyn(c, o, t) {
    for (const l of this.lines) for (let x = l.x; x < l.x + l.w; x++) { const sx = x - o; if (sx < 0 || sx > VIEW_W) continue; px(c, sx, l.y + Math.round(Math.sin((x - l.x) / l.w * Math.PI) * 5), '#4a4a4a'); }
    for (const cl of this.clothes) {
      const sway = Math.round(Math.sin(t * 0.07 + cl.ph) * 2), x = cl.x - o, y = cl.y + Math.round(Math.sin((cl.x - cl.l.x) / cl.l.w * Math.PI) * 5);
      if (x < -10 || x > VIEW_W) continue;
      for (let row = 0; row < cl.h; row++) { const off = Math.round(sway * row / cl.h); rect(c, x + off, y + row, cl.w, 1, row === 0 ? '#2a2a2a' : cl.col); }
    }
  }
}

// ── 4. NSUO FM COURTYARD — community radio, night broadcast ─────────────────
class RadioStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#0a0c1e', s1: '#141838', s2: '#1e2650', bld: '#2a2e48', bldD: '#1e2036', sand: '#3a3238', sandD: '#2a2430', red: '#ff3a3a' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [70, C.s1], [120, C.s2], [180, C.s2]]);
    const r = rng(98); for (let i = 0; i < 50; i++) px(c, r() * VIEW_W, r() * 90, r() < 0.3 ? '#f0f0ff' : '#8a8ab0');
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (x * x + y * y <= 64 && (x - 3) * (x - 3) + y * y > 40) px(c, 60 + x, 28 + y, '#f0e8c8');
    this.sky = k;
    [k, c] = cv(W[0]);
    for (let x = 0; x < W[0]; x++) { const h = 14 + Math.round(8 * Math.sin(x / 40) + 4 * Math.sin(x / 13)); rect(c, x, 112 - h, 1, h, '#141630'); }
    // transmitter mast
    const mx = 230; for (let y = 30; y < 100; y++) { const w = 1 + ((y - 30) / 14 | 0); rect(c, mx - w, y, 1, 1, '#3a3e5a'); rect(c, mx + w, y, 1, 1, '#3a3e5a'); if (y % 6 === 0) rect(c, mx - w, y, w * 2 + 1, 1, '#3a3e5a'); }
    this.mast = mx;
    for (let x = 0; x < W[0]; x += 14) if (r() < 0.6) px(c, x + r() * 10, 102 + r() * 8, '#e8c070');
    this.far = k;
    [k, c] = cv(W[1]);
    const bx = 110, bw = 180;
    rect(c, bx, 66, bw, 76, C.bld); rect(c, bx, 66, bw, 2, '#4a4e70'); ditherBand(c, bx, 126, bw, 16, C.bld, C.bldD);
    rect(c, bx + 20, 72, 140, 16, '#e8e0d0'); drawText(c, 'NSUO FM 98.3', bx + 20 + ((140 - textWidth('NSUO FM 98.3', 2)) >> 1), 75, '#5e2a8e', 2);
    rect(c, bx + 24, 96, 48, 30, '#ffd27a'); rect(c, bx + 26, 98, 44, 26, '#f0b860');
    rect(c, bx + 40, 106, 10, 18, '#2a1e30'); rect(c, bx + 42, 102, 6, 6, '#2a1e30'); rect(c, bx + 50, 112, 10, 2, '#2a1e30'); // DJ silhouette at the desk
    rect(c, bx + 100, 98, 28, 44, '#1a1424'); rect(c, bx + 104, 102, 20, 6, '#3a3048');
    drawText(c, 'COMMUNITY VOICE', bx + 134, 98, '#8a8ab0');
    this.onair = { x: bx + 136, y: 112 };
    for (const x of [20, 70, 340, 380]) { rect(c, x, 80, 30, 62, C.bldD); windows(c, x, 80, 30, 50, 0.4, r, '#2a2a40', '#d0a050'); }
    this.mid = k;
    this.speakers = [{ x: 40 }, { x: W[1] - 60 }];
    [k, c] = cv(W[2]);
    // rope barrier on posts
    for (let x = 4; x < W[2]; x += 40) { rect(c, x, 124, 2, 22, '#7a6a5a'); }
    for (let x = 0; x < W[2]; x++) px(c, x, 128 + Math.round(Math.sin((x % 40) / 40 * Math.PI) * 3), '#c8a060');
    rect(c, 140, 100, 100, 12, '#e8c040'); drawText(c, 'LIVE TONIGHT: CALL-IN', 145, 103, '#1a1424');
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.sandD); rect(c, 0, 146, W[3], 1, '#5a4e58'); ditherBand(c, 0, 147, W[3], 6, C.sand, C.sandD); ditherBand(c, 0, VIEW_H - 8, W[3], 8, C.sandD, '#1e1a24');
    for (let i = 0; i < 3; i++) for (let x = 0; x < W[3]; x++) px(c, x, 160 + i * 6 + Math.round(Math.sin(x / (30 + i * 7) + i) * 2), '#1e1a24'); // cables
    this.floor = k;
    this.crowd = crowdRow(33, 4, W[2] - 8, 127, ['#5e2a8e', '#2a5a9a', '#9a3030', '#3a7a5a', '#c8a040', '#6a6a7a'], SKINS);
  }
  farDyn(c, o, t) { const on = (t >> 5) & 1; rect(c, this.mast - o, 28, 2, 2, on ? '#ff3a3a' : '#5a1a1a'); }
  midDyn(c, o, t) {
    const on = Math.sin(t * 0.12) > -0.3;
    rect(c, this.onair.x - o, this.onair.y, 34, 9, on ? '#ff3a3a' : '#5a1a1a'); drawText(c, 'ON AIR', this.onair.x - o + 6, this.onair.y + 2, on ? '#fff0f0' : '#8a4a4a');
    for (const sp of this.speakers) {
      const x = sp.x - o; rect(c, x, 70, 2, 60, '#3a3e5a'); rect(c, x - 4, 64, 10, 7, '#5a5e7a'); rect(c, x - 6, 66, 4, 3, '#7a7e9a');
      for (let k = 0; k < 3; k++) { const rr = ((t * 0.6 + k * 10) % 30) | 0; for (let a = -3; a <= 3; a++) px(c, x - 8 - rr, 67 + Math.round(a * rr / 10), k === 0 ? '#e090ff' : '#7a5aa0'); }
    }
  }
  nearDyn(c, o, t) {
    // phone screens and torches held up in the crowd
    for (const p of this.crowd) if (p.prop && Math.sin(t * 0.05 + p.ph) > 0) px(c, p.x - o + 7, p.y - 13, '#cfe8ff');
    for (let x = 0; x < VIEW_W; x += 12) { const on = Math.sin(t * 0.06 + x) > -0.6; px(c, x, 58 + Math.round(Math.sin(x / 50) * 3), on ? '#ffd27a' : '#6a5030'); }
  }
}

// ── 5. TETTEH BOATYARD — canoe-building beach in the morning ────────────────
class BoatStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#8ab0d8', s1: '#b8c8d8', s2: '#f0d0b0', sun: '#fff0c0', sea: '#3a7aa8', seaD: '#2a5a88', foam: '#e8f4f8', sand: '#a88a6a', sandD: '#7a6248', wood: '#9c6a3a', woodD: '#6e4426', palm: '#3a6a3a', trunk: '#6a4a30' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [60, C.s1], [104, C.s2], [180, C.s2]]);
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 100) px(c, 90 + x, 96 + y, C.sun);
    this.sky = k;
    [k, c] = cv(W[0]);
    rect(c, 0, 100, W[0], 30, C.sea); ditherBand(c, 0, 100, W[0], 4, C.s2, C.sea); rect(c, 0, 116, W[0], 14, C.seaD);
    for (const [x, y] of [[40, 104], [150, 108], [230, 102]]) { rect(c, x, y, 18, 2, '#c84a3a'); rect(c, x + 2, y + 2, 14, 1, '#3a6a3a'); px(c, x + 6, y - 2, '#3a2a2a'); px(c, x + 11, y - 2, '#3a2a2a'); }
    this.far = k;
    [k, c] = cv(W[1]);
    // nets drying on poles, palms, stacked wawa logs
    for (const x of [24, 300, 360]) { rect(c, x, 70, 3, 64, C.trunk); }
    this.palms = [24, 300, 360];
    for (let x = 60; x < 180; x++) for (let y = 96; y < 132; y += 4) if ((x + y) % 6 === 0) px(c, x, y + Math.round(Math.sin(x / 9) * 2), '#3a5a6a');
    rect(c, 58, 92, 2, 42, C.trunk); rect(c, 180, 92, 2, 42, C.trunk); rect(c, 58, 92, 124, 1, '#4a4a4a');
    for (let i = 0; i < 5; i++) { rect(c, 210 + i * 3, 122 - i * 4, 60 - i * 6, 4, i % 2 ? C.wood : C.woodD); rect(c, 210 + i * 3, 122 - i * 4, 3, 4, '#c8945a'); }
    drawText(c, 'TETTEH & SONS · CANOES', 196, 80, '#5a3a24');
    this.mid = k;
    [k, c] = cv(W[2]);
    // a canoe under construction on trestles, with an original painted slogan
    const cx = 120;
    rect(c, cx + 10, 128, 4, 16, C.woodD); rect(c, cx + 150, 128, 4, 16, C.woodD);
    for (let x = 0; x < 170; x++) { const d = Math.round(Math.sin(x / 170 * Math.PI) * 9); rect(c, cx + x, 120 - (x < 8 || x > 162 ? 2 : 0), 1, 8 + d, x % 40 < 20 ? '#d0a040' : '#3a7ab0'); }
    rect(c, cx, 120, 170, 1, '#5a3a24');
    drawText(c, 'MORNING WILL COME', cx + 22, 123, '#f4f0e8');
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.sandD); rect(c, 0, 146, W[3], 1, '#b89a7a'); ditherBand(c, 0, 147, W[3], 6, C.sand, C.sandD); ditherBand(c, 0, VIEW_H - 8, W[3], 8, C.sandD, '#5e4a36');
    const r = rng(5); for (let i = 0; i < 120; i++) px(c, r() * W[3], 150 + r() * 28, r() < 0.5 ? '#c8a878' : '#6a5038');
    this.floor = k;
    this.crowd = crowdRow(52, 8, W[2] - 16, 131, ['#e8e8e0', '#3a7ab0', '#d0a040', '#c84a3a', '#5a8a5a', '#8a5a9a'], SKINS);
  }
  farDyn(c, o, t) { for (let i = 0; i < 26; i++) { const x = ((i * 47 + t * 0.4) % (W[0] + 20)) - 10 - o, y = 104 + (i * 5) % 22; rect(c, x | 0, y, 4, 1, '#8ac0e0'); } for (let x = 0; x < VIEW_W; x += 3) px(c, x, 129 + Math.round(Math.sin(x / 7 + t * 0.06) * 1.5), '#e8f4f8'); }
  midDyn(c, o, t) {
    for (const x0 of this.palms) {
      const x = x0 - o + 1, sway = Math.sin(t * 0.03 + x0) * 2;
      for (let k = -3; k <= 3; k++) { if (!k) continue; for (let s = 0; s < 14; s++) px(c, x + k * s * 0.9 + sway, 70 - Math.abs(k) * 1.5 + s * 0.45 * Math.abs(k) / 2 + (s > 8 ? (s - 8) * 0.6 : 0), s % 3 ? '#3a6a3a' : '#5a8a4a'); }
    }
  }
}

// ── 6. BERTH 9 CRANES — container terminal on the night shift ───────────────
class CraneStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#0c0a18', s1: '#1c1424', s2: '#3a2430', glow: '#6a3a30', crane: '#c8582a', craneD: '#8a3a1e', asphalt: '#1e1c22', asphaltL: '#2a2830', sodium: '#ffaa40' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [60, C.s1], [100, C.s2], [125, C.glow], [180, C.glow]]);
    this.sky = k;
    [k, c] = cv(W[0]);
    rect(c, 0, 110, W[0], 20, '#14121e'); rect(c, 20, 84, 200, 26, '#1a1a28'); rect(c, 180, 70, 30, 14, '#22223a');
    for (let x = 24; x < 220; x += 8) px(c, x, 90, '#ffd27a');
    this.far = k;
    [k, c] = cv(W[1]);
    const cols = ['#9a3030', '#2a5a9a', '#3a7a5a', '#c8a040', '#6a6a7a', '#7a3a7a'];
    const r = rng(9);
    for (let x = 0; x < W[1]; x += 34) for (let y = 0; y < 3; y++) { const h = 3 - ((r() * 2) | 0); if (y >= h) continue; const col = cols[(r() * cols.length) | 0]; rect(c, x, 126 - y * 14, 32, 13, col); for (let xx = x + 2; xx < x + 32; xx += 3) rect(c, xx, 127 - y * 14, 1, 11, 'rgba(0,0,0,0.25)'); rect(c, x, 126 - y * 14, 32, 1, '#d8d0c8'); }
    this.cranes = [{ x: 60 }, { x: 250 }];
    for (const cr of this.cranes) { rect(c, cr.x, 20, 4, 110, C.crane); rect(c, cr.x + 50, 20, 4, 110, C.crane); rect(c, cr.x - 30, 20, 130, 5, C.crane); for (let y = 30; y < 130; y += 10) rect(c, cr.x + 4, y, 46, 1, C.craneD); }
    this.mid = k;
    [k, c] = cv(W[2]);
    // chain-link fence (workers watch from behind it)
    for (let x = 0; x < W[2]; x++) for (let y = 100; y < 140; y++) if ((x + y) % 6 === 0 || (x - y + 600) % 6 === 0) px(c, x, y, '#4a4a58');
    for (let x = 0; x < W[2]; x += 48) rect(c, x, 96, 2, 48, '#6a6a7a');
    rect(c, 0, 100, W[2], 1, '#8a8a9a');
    this.poles = [40, 220, 400];
    for (const x of this.poles) { rect(c, x, 40, 3, 104, '#3a3a48'); rect(c, x - 6, 38, 15, 4, '#4a4a58'); }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.asphalt); rect(c, 0, 146, W[3], 1, '#3a3640'); ditherBand(c, 0, 147, W[3], 5, C.asphaltL, C.asphalt);
    for (let x = 0; x < W[3]; x += 40) rect(c, x, 164, 20, 2, '#a88a30');
    for (let i = 0; i < 5; i++) { const x = 30 + i * 96; rect(c, x, 170, 30, 2, '#3a3448'); }
    this.floor = k;
    this.crowd = crowdRow(61, 6, W[2] - 12, 139, ['#ff7a1a', '#e8d040', '#ff7a1a', '#3a4a6a', '#e8d040'], SKINS);
  }
  midDyn(c, o, t) {
    for (const cr of this.cranes) {
      const tx = cr.x - o - 20 + ((Math.sin(t * 0.01 + cr.x) + 1) * 45) | 0;
      rect(c, tx, 25, 10, 5, '#e8d040');
      const cable = 30 + ((Math.sin(t * 0.013 + cr.x) + 1) * 20) | 0; rect(c, tx + 4, 30, 1, cable, '#2a2a2a'); rect(c, tx, 30 + cable, 9, 4, '#5a5a6a');
      const on = (t >> 4) & 1; rect(c, cr.x - o + 1, 18, 2, 2, on ? '#ff3a3a' : '#4a1a1a'); rect(c, cr.x - o + 51, 18, 2, 2, on ? '#4a1a1a' : '#ff3a3a');
    }
  }
  nearDyn(c, o, t) {
    for (const x of this.poles) { const sx = x - o; rect(c, sx - 5, 39, 13, 2, '#ffe0a0'); for (let k = 0; k < 18; k++) if (((k + t) & 3) === 0) px(c, sx + 1 + (k * 1.4 | 0) - 12, 44 + k * 5, '#5a4030'); }
    // a welder's sparks behind the fence now and then
    if ((t % 180) < 40) for (let k = 0; k < 6; k++) px(c, 300 - o + (Math.sin(t + k) * 6 | 0), 120 + ((t * 3 + k * 7) % 20), k % 2 ? '#ffe0a0' : '#ffaa40');
  }
}

// ── 7. OLD QUAY LORRY PARK — trotro station at midday ───────────────────────
class StationStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#5aa8e8', s1: '#8ac8f0', s2: '#d0e8f0', bld: '#c8a888', bldD: '#a08868', dust: '#8a7258', dustD: '#6a5644', roof: '#7a8a9a' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [60, C.s1], [110, C.s2], [180, C.s2]]);
    this.sky = k;
    [k, c] = cv(W[0]);
    const r = rng(13);
    for (let x = 0; x < W[0]; x += 18 + ((r() * 16) | 0)) { const h = 20 + r() * 36; rect(c, x, 112 - h, 20, h, '#b0a4a0'); windows(c, x, 112 - h, 20, h, 0, r, '#8a8088', '#8a8088'); }
    rect(c, 150, 40, 14, 72, '#c8c0b8'); rect(c, 146, 40, 22, 6, '#a8a098');
    this.far = k;
    [k, c] = cv(W[1]);
    // station canopy and destination boards
    rect(c, 0, 62, W[1], 6, C.roof); for (let x = 0; x < W[1]; x += 60) rect(c, x + 4, 68, 3, 70, '#5a6a7a');
    const dests = ['OLD QUAY', 'NEW TOWN', 'HILLTOP', 'LAGOON SIDE', 'MARKET CIRCLE', 'HARBOUR GATE'];
    dests.forEach((d, i) => { const x = 10 + i * 66; rect(c, x, 72, textWidth(d) + 6, 9, '#2a5a3a'); drawText(c, d, x + 3, 74, '#f4f0e8'); });
    // parked trotros with original painted slogans
    const slogans = ['SAFE ARRIVAL', 'ONE MORE STOP', 'SMILE ANYWAY', 'STILL MOVING'];
    this.buses = [];
    slogans.forEach((sl, i) => {
      const x = 12 + i * 100, y = 106;
      rect(c, x, y, 70, 24, ['#e8e0d0', '#f0c840', '#e8e0d0', '#4a8ac0'][i]); rect(c, x, y + 16, 70, 8, ['#c84a3a', '#3a7a5a', '#2a5a9a', '#e8e0d0'][i]);
      for (let w2 = 0; w2 < 6; w2++) rect(c, x + 4 + w2 * 11, y + 4, 9, 7, '#3a5a7a');
      drawText(c, sl, x + ((70 - textWidth(sl)) >> 1), y + 18, '#1a1424');
      rect(c, x + 8, y + 24, 8, 6, '#1a1a1a'); rect(c, x + 54, y + 24, 8, 6, '#1a1a1a');
      this.buses.push({ x, y });
    });
    this.mid = k;
    [k, c] = cv(W[2]);
    // vendors' umbrellas and a low wall with benches
    rect(c, 0, 134, W[2], 12, '#b89878'); rect(c, 0, 134, W[2], 1, '#d8b898');
    this.umbrellas = [];
    for (let x = 30; x < W[2]; x += 110) { rect(c, x + 14, 104, 2, 30, '#4a4a4a'); this.umbrellas.push(x); rect(c, x + 2, 126, 26, 8, '#6a4a30'); for (let k2 = 0; k2 < 6; k2++) px(c, x + 5 + k2 * 4, 125, ['#e8d040', '#c83a2a', '#5ab84a'][k2 % 3]); }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.dustD); rect(c, 0, 146, W[3], 1, '#a88a6a'); ditherBand(c, 0, 147, W[3], 6, C.dust, C.dustD); ditherBand(c, 0, VIEW_H - 8, W[3], 8, C.dustD, '#584636');
    for (let x = 0; x < W[3]; x += 2) { px(c, x, 158 + Math.round(Math.sin(x / 40) * 1), '#5a4a38'); px(c, x, 172 + Math.round(Math.sin(x / 33) * 1), '#5a4a38'); }
    this.floor = k;
    this.crowd = crowdRow(71, 6, W[2] - 12, 133, ['#e85a8a', '#f0c840', '#4a8ac0', '#e8e0d0', '#c84a3a', '#5ab84a'], SKINS);
  }
  midDyn(c, o, t) {
    // a mate calling the destination: little arm waving from a bus door
    const b = this.buses[1]; const x = b.x - o + 60, up = (t >> 4) & 1; rect(c, x, b.y + 6, 5, 10, '#3a3a5a'); rect(c, x + 1, b.y + 2, 3, 4, PAL.skB1); rect(c, x + 5, b.y + (up ? 2 : 6), 1, 5, PAL.skB1);
    // heat shimmer above the tarmac
    for (let i = 0; i < 12; i++) { const sx = ((i * 31 + t * 0.3) % VIEW_W) | 0; px(c, sx, 140 + Math.round(Math.sin(t * 0.2 + i) * 1), 'rgba(255,255,255,0.35)'); }
  }
  nearDyn(c, o, t) { for (const u of this.umbrellas) { const x = u - o, w = Math.round(Math.sin(t * 0.05 + u)); for (let k = 0; k < 30; k++) rect(c, x + k, 100 + Math.abs(k - 15) / 5 + (k % 10 === 0 ? w : 0), 1, 4, k % 10 < 5 ? '#c83a2a' : '#f0e8d0'); } }
}

// ── 8. NSUO LAGOON STILTS — stilt village at misty dawn ────────────────────
class LagoonStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#9aa8c0', s1: '#c0bcc8', s2: '#e8c8b8', water: '#5a7890', waterD: '#45607a', wood: '#5a4232', woodD: '#3e2e24', roof: '#8a9098', deck: '#4a3a30', deckD: '#36281f' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [60, C.s1], [104, C.s2], [180, C.s2]]);
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49) px(c, 240 + x, 92 + y, '#fff0d8');
    this.sky = k;
    [k, c] = cv(W[0]);
    rect(c, 0, 100, W[0], 40, C.water); ditherBand(c, 0, 100, W[0], 5, C.s2, C.water); rect(c, 0, 124, W[0], 16, C.waterD);
    const r = rng(83);
    for (let x = 0; x < W[0]; x += 26 + ((r() * 20) | 0)) { const h = 12 + r() * 10; rect(c, x, 98 - h, 20, h, '#7a7c88'); rect(c, x - 2, 98 - h - 3, 24, 3, '#6a6c78'); for (let p = 0; p < 4; p++) rect(c, x + p * 6, 98, 1, 6, '#6a6c78'); }
    this.far = k;
    [k, c] = cv(W[1]);
    this.houses = [];
    for (let x = 6; x < W[1]; x += 92) {
      rect(c, x, 82, 62, 34, C.wood); for (let yy = 84; yy < 116; yy += 4) rect(c, x, yy, 62, 1, C.woodD);
      rect(c, x - 4, 76, 70, 6, C.roof); rect(c, x - 4, 76, 70, 1, '#b0b4bc');
      rect(c, x + 8, 92, 10, 10, '#2a2228'); rect(c, x + 40, 92, 10, 10, r() < 0.5 ? '#e8b060' : '#2a2228');
      for (let p = 0; p < 5; p++) rect(c, x + p * 15, 116, 2, 26, C.woodD);
      rect(c, x + 62, 112, 30, 3, C.deck);
      this.houses.push(x);
    }
    this.mid = k;
    [k, c] = cv(W[2]);
    for (let x = 0; x < W[2]; x += 40) rect(c, x, 128, 2, 18, C.woodD);
    rect(c, 0, 136, W[2], 3, C.deck); rect(c, 0, 136, W[2], 1, '#6a5444');
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.deckD); rect(c, 0, 146, W[3], 1, '#5a4a3e');
    for (let y = 148; y < VIEW_H; y += 5) rect(c, 0, y, W[3], 1, '#2a2018');
    this.floor = k;
    this.crowd = crowdRow(91, 10, W[2] - 20, 134, ['#3a6a9a', '#c84a3a', '#e8d040', '#e8e8e0', '#5a8a5a'], SKINS);
  }
  farDyn(c, o, t) { for (let i = 0; i < 20; i++) { const x = ((i * 53 + t * 0.25) % (W[0] + 20)) - 10 - o, y = 106 + (i * 7) % 30; rect(c, x | 0, y, 5, 1, '#7a98b0'); } }
  midDyn(c, o, t) {
    // a fisher poling a canoe across the lagoon; smoke from a cooking fire
    const cx = Math.round(((t * 0.3) % (W[1] + 80)) - 40 - o);
    rect(c, cx, 128, 26, 3, '#3a6ab0'); rect(c, cx + 2, 131, 22, 1, '#c84a3a'); rect(c, cx + 12, 118, 3, 10, '#2a2228'); rect(c, cx + 12, 115, 3, 3, PAL.skA1); rect(c, cx + 18, 110, 1, 22, '#6a5444');
    for (let i = 0; i < 5; i++) { const sx = this.houses[1] + 30 - o + Math.sin(t * 0.03 + i) * 3, sy = 70 - i * 6 - ((t * 0.2) % 6); px(c, sx, sy, '#c8c8d0'); px(c, sx + 1, sy, '#c8c8d0'); }
  }
  over(c, camX, t) {
    c.fillStyle = 'rgba(232,236,244,0.18)';
    for (let i = 0; i < 4; i++) { const y = 96 + i * 12, x = ((t * (0.2 + i * 0.07) + i * 90) % 400) - 80 - camX * 0.3; c.fillRect(x | 0, y, 140, 6); }
  }
}

// ── 9. SANDLOT PITCH — community football pitch at sunset ──────────────────
class PitchStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#3a5aa0', s1: '#a85a7a', s2: '#f08a4a', s3: '#f8c060', dirt: '#8a5a3a', dirtD: '#6a4228', grass: '#6a7a3a', wall: '#b88a6a' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [40, C.s1], [80, C.s2], [104, C.s3], [180, C.s3]]);
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y <= 144) px(c, 90 + x, 104 + y, '#fff0b0');
    this.sky = k;
    [k, c] = cv(W[0]);
    const r = rng(17);
    for (let x = 0; x < W[0]; x += 10 + ((r() * 12) | 0)) { const h = 8 + r() * 26; rect(c, x, 112 - h, 12, h, '#5a3a4a'); }
    for (const x of [60, 200, 300]) { rect(c, x, 60, 2, 52, '#3a2a3a'); for (let k2 = -3; k2 <= 3; k2++) rect(c, x + k2 * 2, 58 + Math.abs(k2), 2, 1, '#3a5a3a'); }
    this.far = k;
    [k, c] = cv(W[1]);
    rect(c, 0, 112, W[1], 28, C.wall); rect(c, 0, 112, W[1], 2, '#d8aa8a');
    drawText(c, 'SANDLOT UNITED · EST. TUESDAY', 30, 120, '#5a3a2a');
    drawText(c, 'NO GOAL WITHOUT TEAMWORK', 220, 120, '#5a3a2a');
    this.goals = [16, W[1] - 60];
    for (const g of this.goals) { rect(c, g, 92, 2, 44, '#e8e0c8'); rect(c, g + 40, 92, 2, 44, '#e8e0c8'); rect(c, g, 92, 42, 2, '#e8e0c8'); for (let x = g + 2; x < g + 40; x += 3) for (let y = 94; y < 134; y += 3) px(c, x, y, '#c8c0a8'); }
    this.mid = k;
    [k, c] = cv(W[2]);
    rect(c, 0, 138, W[2], 8, '#9a6a4a'); rect(c, 0, 138, W[2], 1, '#c89070');
    for (let x = 30; x < W[2]; x += 70) { rect(c, x, 132, 14, 6, '#1e1e22'); rect(c, x + 2, 133, 10, 2, '#3a3a3e'); }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.dirtD); rect(c, 0, 146, W[3], 1, '#a87a5a'); ditherBand(c, 0, 147, W[3], 6, C.dirt, C.dirtD);
    for (let x = 0; x < W[3]; x += 3) if (r() < 0.25) px(c, x, 148 + r() * 30, C.grass);
    rect(c, 0, 162, W[3], 1, '#b8a888'); for (let a = 0; a < 60; a++) { const t2 = a / 60 * Math.PI; px(c, W[3] / 2 + Math.cos(t2) * 40, 162 + Math.sin(t2) * 8, '#b8a888'); }
    this.floor = k;
    this.crowd = crowdRow(29, 6, W[2] - 12, 137, ['#e8d040', '#3a7ab0', '#c84a3a', '#e8e8e0', '#2a2a2a', '#5ab84a'], SKINS);
  }
  midDyn(c, o, t) {
    const bx = this.goals[1] - 30 - o + Math.round(Math.sin(t * 0.05) * 24), by = 128 - Math.abs(Math.round(Math.sin(t * 0.1) * 8));
    rect(c, bx, by, 3, 3, '#f4f0e8'); px(c, bx + 1, by + 1, '#2a2a2a');
    for (let k2 = 0; k2 < 2; k2++) { const kx = this.goals[1] - 50 + k2 * 30 - o + Math.round(Math.sin(t * 0.05 + k2 * 3) * 10); rect(c, kx, 124, 4, 7, k2 ? '#c84a3a' : '#3a7ab0'); rect(c, kx, 120, 4, 4, PAL.skB1); rect(c, kx + ((t >> 3) & 1), 131, 1, 4, PAL.skB1); }
  }
  over(c, camX, t) { c.fillStyle = 'rgba(240,180,120,0.25)'; for (let i = 0; i < 8; i++) { const x = ((i * 47 + t * 0.4) % 340) - 10, y = 120 + (i * 13) % 30 - ((t * 0.3 + i * 9) % 20); c.fillRect(x | 0, y | 0, 1, 1); } }
}

// ── 10. SUYA SMOKE ROW — night grill street ────────────────────────────────
class GrillStage extends Layered {
  constructor(def) {
    super(def);
    const C = { s0: '#0a0814', s1: '#1a1028', bld: '#241a30', bldD: '#18121e', fl: '#1e1822', flL: '#2a2230', ember: '#ff7a2a' };
    this.C = C;
    let [k, c] = cv(VIEW_W); gradient(c, VIEW_W, [[0, C.s0], [80, C.s1], [180, C.s1]]);
    const r = rng(61); for (let i = 0; i < 30; i++) px(c, r() * VIEW_W, r() * 60, '#6a6a8a');
    this.sky = k;
    [k, c] = cv(W[0]);
    for (let x = 0; x < W[0]; x += 20 + ((r() * 16) | 0)) { const h = 40 + r() * 50; rect(c, x, 120 - h, 22, h, '#120e1a'); windows(c, x, 120 - h, 22, h, 0.3, r, '#1a1424', '#c88a40'); }
    this.far = k;
    [k, c] = cv(W[1]);
    rect(c, 0, 76, W[1], 66, C.bld); ditherBand(c, 0, 126, W[1], 16, C.bld, C.bldD);
    this.signs = [];
    [['SUYA KING', '#ff5a48'], ['KELEWELE CORNER', '#f6d24a'], ['NIGHT RICE', '#36d6bc'], ['COLD DRINKS', '#4aa8e8']].forEach(([t2, col], i) => {
      const x = 12 + i * 100; rect(c, x - 1, 84, textWidth(t2) + 8, 11, '#0a0814'); this.signs.push({ x, t: t2, col });
      rect(c, x + 6, 100, 60, 26, '#1a1220'); rect(c, x + 6, 100, 60, 2, '#3a2a40');
    });
    this.mid = k;
    [k, c] = cv(W[2]);
    this.grills = [];
    for (let x = 20; x < W[2]; x += 110) {
      rect(c, x, 128, 44, 12, '#3a3a44'); rect(c, x, 128, 44, 1, '#6a6a74'); rect(c, x + 4, 140, 3, 6, '#2a2a30'); rect(c, x + 36, 140, 3, 6, '#2a2a30');
      for (let s2 = 0; s2 < 6; s2++) rect(c, x + 4 + s2 * 6, 124, 1, 5, '#c8b8a0');
      this.grills.push(x);
    }
    this.near = k;
    [k, c] = cv(W[3]);
    rect(c, 0, 146, W[3], 34, C.fl); rect(c, 0, 146, W[3], 1, '#3a3040'); ditherBand(c, 0, 147, W[3], 6, C.flL, C.fl);
    for (let x = 0; x < W[3]; x += 18) rect(c, x, 147, 1, 33, '#16121a');
    this.floor = k;
    this.crowd = crowdRow(47, 8, W[2] - 16, 127, ['#ff5a48', '#3a4a6a', '#e8e8e0', '#9a4ad0', '#36d6bc', '#e8a040'], SKINS);
  }
  midDyn(c, o, t) { for (const sg of this.signs) { const on = Math.sin(t * 0.09 + sg.x) > -0.85; drawText(c, sg.t, sg.x + 3 - o, 87, on ? sg.col : '#3a2a3a'); } }
  nearDyn(c, o, t) {
    for (const g of this.grills) {
      const x = g - o;
      for (let e = 0; e < 8; e++) px(c, x + 4 + e * 5, 127, ((t >> 2) + e) % 3 ? this.C.ember : '#ffd27a');
      c.fillStyle = 'rgba(200,190,210,0.35)';
      for (let i = 0; i < 6; i++) { const sx = x + 10 + i * 5 + Math.sin(t * 0.05 + i) * 3, sy = 122 - ((t * 0.5 + i * 11) % 50); c.fillRect(Math.round(sx), Math.round(sy), 2, 2); }
    }
  }
}

const CLASSES = { lagoon: LagoonStage, pitch: PitchStage, grill: GrillStage, quay: QuayStage, market: MarketStage, roof: RoofStage, radio: RadioStage, boat: BoatStage, crane: CraneStage, station: StationStage };
const built = new Map();
export function getStage(i) {
  const def = STAGES[((i % STAGES.length) + STAGES.length) % STAGES.length];
  if (!built.has(def.id)) {
    const st = new CLASSES[def.id](def);
    st.def = def;
    if (!st.overlay) st.overlay = () => {};
    built.set(def.id, st);
  }
  return built.get(def.id);
}
// small preview thumbnail for stage select
const previews = new Map();
export function stagePreview(i) {
  if (previews.has(i)) return previews.get(i);
  const [k, c] = cv(VIEW_W);
  const st = getStage(i); st.draw(c, 80, 60, {});
  previews.set(i, k);
  return k;
}
