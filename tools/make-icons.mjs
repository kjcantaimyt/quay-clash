// Generates the PWA icons (pixel art, nearest-neighbour upscaled) with a tiny
// zero-dependency PNG encoder.  Usage: node tools/make-icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const ART = [ // 24×24
  '........................',
  '..tttttttttttttttttttt..',
  '.t....................t.',
  't......yyyy...........t.',
  't.....yyyyyy..........t.',
  't.....y....y....rrrr..t.',
  't.....y....y...rRRRRr.t.',
  't.....y....y...rRRRRr.t.',
  't.....y..y.y...rRRRRr.t.',
  't.....yyyyyy...rRRRRr.t.',
  't......yyyyy....rwwr..t.',
  't..........y..........t.',
  't.....................t.',
  't......ccccc..........t.',
  't.....cc...c..........t.',
  't.....c...............t.',
  't.....c...............t.',
  't.....cc...c..........t.',
  't......ccccc..........t.',
  't.....................t.',
  't.ssssssssssssssssssss.t',
  '.t.sssssssssssssssss.t..',
  '..tttttttttttttttttttt..',
  '........................',
];
const COL = { '.': [18, 12, 26, 255], t: [34, 184, 164, 255], y: [255, 216, 74, 255], r: [92, 14, 28, 255], R: [216, 50, 58, 255], w: [244, 240, 232, 255],
  c: [122, 232, 255, 255], s: [52, 72, 106, 255] };
function png(size) {
  const scale = size / 24, raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const ch = ART[Math.floor(y / scale)][Math.floor(x / scale)] || '.';
      const c = COL[ch] || COL['.'];
      c.forEach((v, i) => { raw[y * (size * 4 + 1) + 1 + x * 4 + i] = v; });
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(path.join(ROOT, 'assets', 'icons'), { recursive: true });
for (const s of [192, 512, 48]) fs.writeFileSync(path.join(ROOT, 'assets', 'icons', `icon-${s}.png`), png(s));
console.log('icons written');
