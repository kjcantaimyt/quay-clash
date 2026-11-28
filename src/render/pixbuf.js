// Tiny indexed-colour raster used to author all character art in code.
// No anti-aliasing: every primitive tests pixel centres, so output is crisp.
export class PixBuf {
  constructor(w, h, ox = 0, oy = 0) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.c = new Array(w * h).fill(null); }
  // world → buffer: x right, y UP from the origin (feet)
  bx(x) { return this.ox + x; }
  by(y) { return this.oy - y; }
  put(px, py, col) { px |= 0; py |= 0; if (px >= 0 && py >= 0 && px < this.w && py < this.h) this.c[py * this.w + px] = col; }
  get(px, py) { if (px < 0 || py < 0 || px >= this.w || py >= this.h) return null; return this.c[py * this.w + px]; }
  // capsule between world points a and b
  capsule(ax, ay, bx2, by2, r, col) {
    const x0 = this.bx(ax), y0 = this.by(ay), x1 = this.bx(bx2), y1 = this.by(by2);
    const minx = Math.floor(Math.min(x0, x1) - r - 1), maxx = Math.ceil(Math.max(x0, x1) + r + 1);
    const miny = Math.floor(Math.min(y0, y1) - r - 1), maxy = Math.ceil(Math.max(y0, y1) + r + 1);
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-6, r2 = r * r;
    for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      let t = ((cx - x0) * dx + (cy - y0) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x0 + dx * t - cx, ey = y0 + dy * t - cy;
      if (ex * ex + ey * ey <= r2) this.put(px, py, col);
    }
  }
  disc(x, y, r, col) { this.capsule(x, y, x, y, r, col); }
  // polygon in world coords
  poly(pts, col) {
    const P = pts.map(([x, y]) => [this.bx(x), this.by(y)]);
    let miny = Infinity, maxy = -Infinity, minx = Infinity, maxx = -Infinity;
    for (const [x, y] of P) { miny = Math.min(miny, y); maxy = Math.max(maxy, y); minx = Math.min(minx, x); maxx = Math.max(maxx, x); }
    for (let py = Math.floor(miny); py <= Math.ceil(maxy); py++) for (let px = Math.floor(minx); px <= Math.ceil(maxx); px++) {
      const cx = px + 0.5, cy = py + 0.5;
      let inside = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if ((yi > cy) !== (yj > cy) && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) this.put(px, py, col);
    }
  }
  // rect in buffer coords
  rect(px, py, w, h, col) { for (let y = py; y < py + h; y++) for (let x = px; x < px + w; x++) this.put(x, y, col); }
  ellipse(cx, cy, rx, ry, col) { // buffer coords
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.put(x, y, col);
    }
  }
  // character map (array of strings) with a colour table, drawn centred on
  // buffer point (cx, cy), rotated by `rot` quarter turns counter-clockwise.
  map(rows, cols, cx, cy, rot = 0) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    rows = rows.map((r) => r.padEnd(w, '.'));
    rot = ((rot % 4) + 4) % 4;
    const ow = rot % 2 ? h : w, oh = rot % 2 ? w : h;
    const x0 = Math.round(cx - ow / 2), y0 = Math.round(cy - oh / 2);
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      let sx, sy;
      if (rot === 0) { sx = x; sy = y; } else if (rot === 1) { sx = w - 1 - y; sy = x; } else if (rot === 2) { sx = w - 1 - x; sy = h - 1 - y; } else { sx = y; sy = h - 1 - x; }
      const ch = rows[sy][sx];
      if (ch !== '.' && cols[ch]) this.put(x0 + x, y0 + y, cols[ch]);
    }
  }
  outline(col) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.c[y * this.w + x]) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push(y * this.w + x);
    }
    for (const i of add) this.c[i] = col;
  }
  // light from upper-left/behind: pixels whose upper neighbour is empty or ink get the lit tone
  rim(light, ink) {
    const out = this.c.slice();
    for (let y = 1; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.c[y * this.w + x];
      if (!v || v === ink || !light[v]) continue;
      const up = this.c[(y - 1) * this.w + x];
      if (!up || up === ink) out[y * this.w + x] = light[v];
    }
    this.c = out;
  }
  toCanvas(tint = null, remap = null) {
    const cv = makeCanvas(this.w, this.h), ctx = cv.getContext('2d');
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.c.length; i++) {
      const v = this.c[i];
      if (!v) continue;
      const [r, g, b] = rgb(tint || (remap && remap[v]) || v);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
const RGB = new Map();
export function rgb(hex) {
  let v = RGB.get(hex);
  if (!v) { v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; RGB.set(hex, v); }
  return v;
}
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
