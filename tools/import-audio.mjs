// Imports recorded CC0 sound packs into the game.
//   node tools/import-audio.mjs <folder> [<folder> ...]
// Point it at the EXTRACTED Kenney packs (Voiceover Pack: Fighter, Impact
// Sounds, Interface Sounds — all CC0, https://kenney.nl). It scans for .ogg/.wav
// files, matches them to game slots by file name, copies only the files used
// into assets/sfx/, and writes assets/sfx/manifest.json. The game plays these
// recordings and falls back to its synthesised sounds for any empty slot.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'assets', 'sfx');
const dirs = process.argv.slice(2);
if (!dirs.length) { console.log('usage: node tools/import-audio.mjs <extracted-pack-folder> [...]'); process.exit(1); }

const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(ogg|wav|mp3)$/i.test(e.name)) files.push(p); } };
dirs.forEach(walk);
const norm = (p) => path.basename(p).toLowerCase().replace(/\.(ogg|wav|mp3)$/, '').replace(/[\s-]+/g, '_');

// slot → regex on normalised file name (first matches win, up to `max` variants)
const SLOTS = {
  // fights (Impact Sounds)
  hitLight: [/^impactpunch_medium/], hitHeavy: [/^impactpunch_heavy/], block: [/^impactplate_light/, /^impactplate_medium/],
  whoosh: [/swoosh|whoosh|swing/], thud: [/^impactsoft_heavy/, /^impactgeneric_light/],
  wood: [/^impactwood_medium/, /^impactplank_medium/], woodBreak: [/^impactwood_heavy/], land: [/^footstep_concrete/], zap: [/^impactmetal_light/],
  // menus (Interface Sounds)
  menuMove: [/^select_/, /^switch_/], menuOk: [/^confirmation_/], menuBack: [/^back_/], menuError: [/^error_/],
  // announcer (Voiceover Pack: Fighter)
  'ann.round1': [/^round_1$/], 'ann.round2': [/^round_2$/], 'ann.round3': [/^round_3$/], 'ann.round4': [/^round_4$/], 'ann.round5': [/^round_5$/],
  'ann.final': [/^final_round$/], 'ann.fight': [/^fight$/], 'ann.ko': [/knock_?out|^k_?o$/], 'ann.time': [/^time$/],
  'ann.draw': [/^it'?s_a_tie$/, /^tie$/], 'ann.win': [/^winner$/], 'ann.perfect': [/^flawless_victory$/], 'ann.gameover': [/^game_over$/],
  'ann.select': [/^choose_your_character$/], 'ann.arcade': [/^arcade_mode$/], 'ann.survival': [/^survival_mode$/], 'ann.versus': [/^battle_mode$/],
  'ann.sudden': [/^sudden_death$/], 'ann.combo': [/^combo$/], 'ann.ready': [/^prepare_yourself$/], 'ann.youwin': [/^you_win$/], 'ann.youlose': [/^you_lose$/],
};
const MAX = 4;
const manifest = { source: 'Kenney.nl CC0 packs (Voiceover Pack: Fighter, Impact Sounds, Interface Sounds)', license: 'CC0 1.0', slots: {} };
fs.mkdirSync(OUT, { recursive: true });
const used = new Set();
for (const [slot, pats] of Object.entries(SLOTS)) {
  const picks = [];
  for (const re of pats) for (const f of files.sort()) if (picks.length < MAX && re.test(norm(f)) && !picks.includes(f)) picks.push(f);
  if (!picks.length) continue;
  manifest.slots[slot] = picks.map((f) => { const name = norm(f) + path.extname(f).toLowerCase(); if (!used.has(name)) { fs.copyFileSync(f, path.join(OUT, name)); used.add(name); } return name; });
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
const missing = Object.keys(SLOTS).filter((k) => !manifest.slots[k]);
console.log(`scanned ${files.length} files; filled ${Object.keys(manifest.slots).length}/${Object.keys(SLOTS).length} slots with ${used.size} files → assets/sfx`);
if (missing.length) console.log('no match (synth fallback stays): ' + missing.join(', '));
