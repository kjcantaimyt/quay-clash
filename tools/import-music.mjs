// Adds real music recordings to the game, replacing the built-in afrobeats
// tracks for the screens/arenas you name.
//   node tools/import-music.mjs quay="C:\Downloads\song.mp3" menu="C:\Downloads\other.mp3" --credit="Artist - Title (Pixabay)" --license="Pixabay Content License"
// Track ids: menu, select (menus) and quay, market, roof, radio, boat, crane,
// station, lagoon, pitch, grill (arenas). `name=none` removes a recording.
// Files are copied into assets/music/ and listed in assets/music/manifest.json.
// Only use music you have the right to ship in a game (CC0, or a licence such
// as Pixabay's that allows use in apps/games), and keep the credit line.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'assets', 'music');
const IDS = ['menu', 'select', 'quay', 'market', 'roof', 'radio', 'boat', 'crane', 'station', 'lagoon', 'pitch', 'grill'];
const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=')]; }));
const pairs = args.filter((a) => !a.startsWith('--') && a.includes('='));
if (!pairs.length) { console.log('usage: node tools/import-music.mjs <track>=<file.mp3|ogg|wav> [...] [--credit="..."] [--license="..."] [--vol=0.8]\ntracks: ' + IDS.join(', ')); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const mf = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : { tracks: {} };
manifest.tracks = manifest.tracks || {};
for (const p of pairs) {
  const i = p.indexOf('='), id = p.slice(0, i), src = p.slice(i + 1).replace(/^"|"$/g, '');
  if (!IDS.includes(id)) { console.log(`skip ${id}: not a track id`); continue; }
  if (src === 'none') { delete manifest.tracks[id]; console.log(`${id}: back to the built-in track`); continue; }
  if (!fs.existsSync(src) || !/\.(mp3|ogg|wav|m4a)$/i.test(src)) { console.log(`skip ${id}: ${src} is not an audio file`); continue; }
  const name = `${id}${path.extname(src).toLowerCase()}`;
  fs.copyFileSync(src, path.join(OUT, name));
  manifest.tracks[id] = { file: name, vol: Number(opt.vol || 0.8), title: path.basename(src).replace(/\.[^.]+$/, ''), credit: opt.credit || '', license: opt.license || '' };
  console.log(`${id}: ${path.basename(src)} → assets/music/${name} (${(fs.statSync(src).size / 1048576).toFixed(1)} MB)`);
}
fs.writeFileSync(mf, JSON.stringify(manifest, null, 1));
console.log('updated assets/music/manifest.json. Remember to credit the artists in README.md.');
