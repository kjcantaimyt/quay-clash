// Quay Clash — app shell: render scaling, fixed 60 Hz loop, every screen.
import { GAME_VERSION, PROTOCOL } from './version.js';
import { createMatch, step, PH, S, FD, BTN, SUB, resetRound, isActionable, moveOf, dirOf } from './sim/sim.js';
import { RULES } from './data/fighters.js';
import { BIOS, quotesFor, ENDINGS, SPECIAL_NOTES } from './data/story.js';
import { TRIALS, TrialChecker } from './data/trials.js';
import { Input, ACTIONS, COMBAT_ACTIONS, ACTION_LABEL, prettyKey, padKind, KEY_PRESETS } from './input/input.js';
import { TouchControls, wantsTouch } from './input/touch.js';
import { makeBot } from './input/bot.js';
import { makeCpu } from './input/cpu.js';
import { View } from './render/view.js';
import { VIEW_W, VIEW_H } from './render/stage.js';
import { STAGES, stagePreview } from './render/stages.js';
import { drawPortrait } from './render/portraits.js';
import { prebake } from './render/sprites.js';
import { initAudio, sfx, setVolumes, playTrack, startAmbience, stopAmbience, loadVoiceManifest, preloadVoices, setLayer, announce } from './audio/audio.js';
import { RelayTransport, PeerTransport, impair, cleanCode } from './net/transport.js';
import { OnlineRoom } from './net/online.js';
import { G, Menu, panel, backdrop, title, wrap, menuInput, drawGlyph, drawBinding, richLine, toast, drawText, drawTextC, drawTextCO, textWidth, PAL } from './ui/widgets.js';
import { Profile } from './game/profile.js';
import { api } from './net/api.js';
import { openAccountForm } from './ui/accountForm.js';
import { LEVELS, CHAPTERS, EPILOGUE, REPLAY_RATE, levelById, levelIndex } from './data/campaign.js';
import { EXCLUSIVES, COIN_PACKS, formatPrice } from './data/economy.js';

// ── settings ────────────────────────────────────────────────────────────────
const SETTINGS_KEY = 'qc.settings.v2';
const profile = new Profile(); // story progress, Quay Coins, owned fighters (account or guest)
const settings = Object.assign({ difficulty: 'normal', rules: 'classic', camera: 'full', reducedFlash: false, shake: true, music: 0.6, musicMute: false, sfx: 0.8, voice: 0.9, subtitles: true, delay: 2, debug: false,
  transport: 'auto', roundSec: 99, touch: 'auto', simLat: 0, simJit: 0, simLoss: 0, lastRoom: '' },
(() => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { return {}; } })());
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} setVolumes({ music: settings.music, musicMute: settings.musicMute, sfx: settings.sfx, voice: settings.voice }); };
const params = new URLSearchParams(location.search);
const BOT = params.has('bot');
for (const k of ['lat', 'jit', 'loss']) if (params.has(k)) settings['sim' + k[0].toUpperCase() + k.slice(1)] = Number(params.get(k));
if (params.has('debug')) settings.debug = true;
if (params.has('roundsec')) settings.roundSec = Number(params.get('roundsec'));

// ── canvas & scaling ────────────────────────────────────────────────────────
const canvas = document.getElementById('game');
const out = canvas.getContext('2d');
const buf = document.createElement('canvas'); buf.width = VIEW_W; buf.height = VIEW_H;
const c = buf.getContext('2d');
let scale = 1;
function resize() {
  scale = Math.max(1, Math.floor(Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H)));
  canvas.width = VIEW_W * scale; canvas.height = VIEW_H * scale;
  canvas.style.width = canvas.width + 'px'; canvas.style.height = canvas.height + 'px';
  out.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();

const input = new Input();
const view = new View(settings);
let touch = null;
const touchOn = () => settings.touch === 'on' || (settings.touch === 'auto' && wantsTouch());
if (touchOn()) touch = new TouchControls(input);
Object.assign(G, { c, input, view, settings });
let screen = null;
const go = (s) => { screen = s; if (s.enter) s.enter(); };
G.go = go;
loadVoiceManifest();
const NAMES = FD.map((f) => f.name);
// Versus rule sets (also sent by the online host so both sides simulate the same match)
const RULESETS = {
  classic: { label: 'CLASSIC', cfg: {} },
  superrush: { label: 'SUPER RUSH', cfg: { infMeter: 1 } },
  sudden: { label: 'SUDDEN DEATH', cfg: { winsNeeded: 1, hpPct: 40 } },
  ft3: { label: 'FIRST TO 3', cfg: { winsNeeded: 3 } },
};
const rulesCfg = () => (RULESETS[settings.rules] || RULESETS.classic).cfg;
const N = FD.length;
const GRID_COLS = Math.ceil(N / 2); // two rows on the select screen
const BASE_N = FD.filter((f) => !f.exclusive).length; // the free roster (shop exclusives come after)

input.on('claim', ({ p, kind }) => toast(`${kind === 'xbox' ? 'XBOX CONTROLLER' : kind === 'ps' ? 'PLAYSTATION CONTROLLER' : 'CONTROLLER'} ASSIGNED TO P${p + 1}`));
input.on('disconnect', (p) => { toast(`P${p + 1} CONTROLLER DISCONNECTED`, 240); if (screen && screen.onPadLost) screen.onPadLost(p); });
input.on('reconnect', (p) => { toast(`P${p + 1} CONTROLLER RECONNECTED`); if (screen && screen.onPadBack) screen.onPadBack(p); });

function music(id) { playTrack(id); }

// ── title & main menu ───────────────────────────────────────────────────────
const TitleScreen = {
  enter() { this.t = 0; music('menu'); stopAmbience(); G.backdropStage = 0; },
  update() {
    this.t++;
    const m = menuInput();
    if (m.ok || m.start || m.keys.length) { initAudio(); saveSettings(); music('menu'); sfx.ok(); go(MainMenu); }
  },
  draw() {
    backdrop(0.25);
    drawTextCO(c, 'QUAY CLASH', VIEW_W / 2, 30, PAL.fxY, PAL.ink, 4);
    drawTextCO(c, 'PORT NSUO · EIGHT FIGHTERS · TEN ARENAS', VIEW_W / 2, 56, PAL.white, PAL.ink, 1);
    for (let i = 0; i < BASE_N; i++) {
      const x = 14 + i * 37;
      panel(x, 74, 34, 34, PAL.ui1);
      drawPortrait(c, FD[i].id, x + 1, 75, 'normal', i >= BASE_N / 2, 32);
      drawTextC(c, FD[i].nick, x + 17, 111 + (i % 2) * 7, FD[i].color); // staggered so long names don't collide
    }
    if ((this.t >> 5) & 1) drawTextCO(c, touch ? 'TAP TO START' : 'PRESS ENTER · OR A ON A CONTROLLER', VIEW_W / 2, 134, PAL.white, PAL.ink, 1);
    drawText(c, 'V' + GAME_VERSION, 4, VIEW_H - 8, PAL.grey);
    const cr = 'ORIGINAL GAME · SOME SFX & ANNOUNCER: KENNEY.NL (CC0)';
    drawText(c, cr, VIEW_W - textWidth(cr) - 4, VIEW_H - 8, PAL.grey);
  },
};

const MainMenu = {
  enter() {
    music('menu'); stopAmbience(); G.backdropStage = (G.backdropStage + 1) % STAGES.length;
    this.menu = this.menu || new Menu([
      { label: 'STORY MODE', act: () => go(StoryMenu) },
      { label: 'ARCADE', act: () => go(new SelectScreen('arcade')) },
      { label: 'SURVIVAL', act: () => go(new SelectScreen('survival')) },
      { label: 'VERSUS (LOCAL)', act: () => go(new SelectScreen('local')) },
      { label: 'VERSUS CPU', act: () => go(new SelectScreen('cpu')) },
      { label: 'ONLINE VERSUS', act: () => go(OnlineMenu) },
      { label: 'PRACTICE', act: () => go(PracticeMenu) },
      { label: 'SHOP', act: () => go(ShopScreen) },
      { label: 'ACCOUNT', act: () => go(AccountScreen) },
      { label: 'CONTROLS', act: () => go(ControlsScreen) },
      { label: 'SETTINGS', act: () => go(SettingsScreen) },
      { label: 'ABOUT PORT NSUO', act: () => go(AboutScreen) },
    ], { back: () => go(TitleScreen) });
  },
  update() { this.menu.update(); },
  draw() {
    backdrop();
    title('QUAY CLASH', 8);
    panel(92, 24, 136, 124);
    this.menu.draw(100, 28, 120, 10);
    drawText(c, (profile.signedIn ? profile.name.toUpperCase() : 'GUEST') + ' · ' + profile.coins + ' QC', 4, 4, PAL.meterHi, 1, PAL.ink);
    richLine(c, 0, ['P1: WASD + ', { a: 'light' }, { a: 'heavy' }, { a: 'special' }, { a: 'guard' }, { a: 'throw' }, { a: 'super' }], VIEW_W / 2, VIEW_H - 25, PAL.bone, true);
    richLine(c, 0, ['CONFIRM ', { a: 'light' }, ' / ENTER / A    BACK ', { a: 'guard' }, ' / ESC / B'], VIEW_W / 2, VIEW_H - 13, PAL.grey, true);
  },
};

// ── character select (8 fighters, 4×2 grid) ─────────────────────────────────
// ── CPU difficulty (Arcade, Survival, Versus CPU) ──────────────────────────
// progress = how far into a run you are (Arcade fight index, Survival wins / 2);
// Versus CPU uses progress 1. Levels map to src/input/cpu.js (0..5).
const DIFFICULTY = {
  easy: { label: 'EASY', col: '#7ae060', base: 0, step: 0.25, cap: 1 },
  normal: { label: 'NORMAL', col: '#ffffff', base: 0, step: 1, cap: 4 },
  hard: { label: 'HARD', col: '#ffa03a', base: 2, step: 1, cap: 5 },
  master: { label: 'MASTER', col: '#ff5a48', base: 5, step: 0, cap: 5 },
};
const DIFF_KEYS = Object.keys(DIFFICULTY);
const diff = () => DIFFICULTY[settings.difficulty] || DIFFICULTY.normal;
function cpuLevel(progress) { const d = diff(); return Math.min(d.cap, Math.floor(d.base + d.step * progress)); }
function cycleDifficulty(dir) { settings.difficulty = DIFF_KEYS[(DIFF_KEYS.indexOf(settings.difficulty) + dir + DIFF_KEYS.length) % DIFF_KEYS.length]; saveSettings(); sfx.menu(); }
// draws "◄ DIFFICULTY: HARD ►" centred at y
function drawDifficulty(y, hint = true) {
  const d = diff(), t = 'DIFFICULTY: ' + d.label;
  drawTextC(c, t, VIEW_W / 2, y, d.col, 1, PAL.ink);
  if (hint) { const w = textWidth(t) / 2 + 8; drawText(c, '<', VIEW_W / 2 - w - 4, y, PAL.grey); drawText(c, '>', VIEW_W / 2 + w, y, PAL.grey); }
}

class SelectScreen {
  constructor(mode, after) { this.mode = mode; this.after = after; }
  enter() {
    music('select'); stopAmbience(); announce('ann.select');
    this.cur = [0, 1]; this.done = [false, false];
    this.solo = this.mode !== 'local';
    this.pickBoth = this.mode === 'cpu' || this.mode === 'training';
  }
  slot() { return this.solo ? (this.done[0] ? 1 : 0) : -1; }
  update() {
    const keys = input.consumeKeys();
    const esc = keys.some((k) => k.code === 'Escape'), ent = keys.some((k) => k.code === 'Enter');
    const move = (sl, m) => {
      let cpos = this.cur[sl];
      if (m.left) cpos = (cpos + N - 1) % N; if (m.right) cpos = (cpos + 1) % N;
      if (m.up || m.down) cpos = (cpos + GRID_COLS) % N;
      if (cpos !== this.cur[sl]) { this.cur[sl] = cpos; sfx.menu(); }
    };
    if (this.solo) {
      const sl = this.slot(), m = input.menu(-1);
      if (!this.done[sl]) {
        move(sl, m);
        if ((m.ok || ent) && sl === 0 && !canUse(this.cur[0])) { sfx.back(); toast(FD[this.cur[0]].name + ': UNLOCK IN THE SHOP', 150); }
        else if (m.ok || ent) { this.done[sl] = true; sfx.ok(); if (!this.pickBoth) this.done[1] = true; }
        else if (m.back || esc) { sfx.back(); if (sl === 1) this.done[0] = false; else go(MainMenu); return; }
      }
    } else {
      for (let p = 0; p < 2; p++) {
        const m = input.menu(p);
        if (this.done[p]) { if (m.back) { this.done[p] = false; sfx.back(); } continue; }
        move(p, m);
        if ((m.ok || (ent && p === 0)) && !canUse(this.cur[p])) { sfx.back(); toast(FD[this.cur[p]].name + ': UNLOCK IN THE SHOP', 150); }
        else if (m.ok || (ent && p === 0)) { this.done[p] = true; sfx.ok(); }
        else if (m.back && !this.done[0] && !this.done[1]) { sfx.back(); go(MainMenu); return; }
      }
      // unclaimed pads / touch can drive P1 too
      const m2 = input.menu(-1);
      if (!this.done[0] && !input.menu(0).ok) { if (m2.ok && !input.menu(1).ok && canUse(this.cur[0])) { this.done[0] = true; sfx.ok(); } }
      if (esc) { go(MainMenu); return; }
    }
    if (this.done[0] && this.done[1]) {
      const chars = this.pickBoth || !this.solo ? this.cur.slice() : [this.cur[0], 4];
      if (this.mode === 'arcade') go(new ArcadeRun(this.cur[0]));
      else if (this.mode === 'survival') go(new SurvivalRun(this.cur[0]));
      else if (this.mode === 'trials') go(new TrialMenu(this.cur[0]));
      else if (this.mode === 'tutorial') go(new MatchScreen('tutorial', [this.cur[0], this.cur[0] === 4 ? 0 : 4], 0));
      else go(new StageSelect(this.mode, chars));
    }
  }
  draw() {
    backdrop(0.55);
    const labels = { survival: 'SURVIVAL', local: 'VERSUS · ' + RULESETS[settings.rules].label, cpu: 'VERSUS CPU · ' + RULESETS[settings.rules].label, training: 'TRAINING', arcade: 'ARCADE', trials: 'COMBO TRIALS', tutorial: 'TUTORIAL' };
    title(labels[this.mode], 4);
    drawFighterGrid(this.cur, this.done, this.mode === 'local' ? ['P1', 'P2'] : this.pickBoth ? ['YOU', this.mode === 'cpu' ? 'CPU' : 'DUMMY'] : ['YOU', null], this.solo ? this.slot() : -1);
    drawInfo(this.cur[0], 6, 96, PAL.p1);
    if (this.mode === 'local' || this.pickBoth) drawInfo(this.cur[1], 164, 96, PAL.p2);
    else drawControlsCard(0, 164, 96);
    const who = this.solo ? (this.pickBoth && this.done[0] ? (this.mode === 'cpu' ? 'PICK THE CPU FIGHTER' : 'PICK THE DUMMY') : 'PICK YOUR FIGHTER') : 'BOTH PLAYERS PICK · CONFIRM TO LOCK IN';
    drawTextC(c, who, VIEW_W / 2, VIEW_H - 9, PAL.white, 1, PAL.ink);
  }
}
function drawFighterGrid(cur, done, tags, active = -1) {
  const cw = 46, ch = 34, x0 = VIEW_W / 2 - (GRID_COLS * cw + (GRID_COLS - 1) * 4) / 2, y0 = 18;
  for (let i = 0; i < N; i++) {
    const x = x0 + (i % GRID_COLS) * (cw + 4), y = y0 + ((i / GRID_COLS) | 0) * (ch + 4);
    panel(x, y, cw, ch, PAL.ui1);
    drawPortrait(c, FD[i].id, x + 7, y + 1, 'normal', false, 32);
    c.fillStyle = PAL.ink; c.fillRect(x, y + ch - 8, cw, 8); drawTextC(c, FD[i].nick, x + cw / 2, y + ch - 7, FD[i].color);
    if (FD[i].exclusive && !canUse(i)) { c.fillStyle = PAL.ink; c.globalAlpha = 0.55; c.fillRect(x + 1, y + 1, cw - 2, ch - 10); c.globalAlpha = 1; drawTextCO(c, 'SHOP', x + cw / 2, y + 8, PAL.fxY, PAL.ink, 1); drawTextC(c, (EXCLUSIVES.find((e) => e.id === FD[i].id) || {}).price + ' QC', x + cw / 2, y + 17, PAL.meterHi); }
    [0, 1].forEach((p) => {
      if (!tags[p] || cur[p] !== i) return;
      if (active >= 0 && p !== active && !done[p]) return;
      const col = p === 0 ? PAL.p1 : PAL.p2, blink = done[p] || (G.frame & 8);
      if (blink) { c.fillStyle = col; c.fillRect(x - 2, y - 2, cw + 4, 1); c.fillRect(x - 2, y + ch + 1, cw + 4, 1); c.fillRect(x - 2, y - 2, 1, ch + 4); c.fillRect(x + cw + 1, y - 2, 1, ch + 4); }
      drawText(c, tags[p] + (done[p] ? ' OK' : ''), p === 0 ? x : x + cw - textWidth(tags[p] + (done[p] ? ' OK' : '')), p === 0 ? y - 8 : y + ch + 3, col, 1, PAL.ink);
    });
  }
}
function drawInfo(i, x, y, col) {
  const b = BIOS[i], f = FD[i];
  panel(x, y, 150, 68);
  drawText(c, b.name, x + 3, y + 3, col);
  drawText(c, b.job + ' · ' + b.age, x + 3, y + 11, PAL.bone);
  drawText(c, 'STYLE: ' + b.style, x + 3, y + 20, PAL.fxY);
  let yy = y + 28;
  for (const l of wrap('POWER: ' + f.moves.sp.name.toUpperCase() + ' - ' + b.plan, 36).slice(0, 2)) { drawText(c, l, x + 3, yy, PAL.hpG); yy += 7; }
  for (const l of wrap('WEAK: ' + b.weak, 36).slice(0, 2)) { drawText(c, l, x + 3, yy, PAL.fxO); yy += 7; }
  drawText(c, 'SUPER: ' + f.moves.su.name.toUpperCase() + '   HP ' + f.hp, x + 3, y + 59, PAL.meterHi);
}
function drawControlsCard(p, x, y) {
  panel(x, y, 150, 68);
  drawText(c, 'YOUR CONTROLS (' + (input.kind(p) === 'kb' ? 'KEYBOARD' : input.kind(p).toUpperCase()) + ')', x + 3, y + 3, PAL.fxY);
  COMBAT_ACTIONS.forEach((a, k) => { const yy = y + 13 + k * 9; drawBinding(c, p, a, x + 4, yy); drawText(c, ACTION_LABEL[a], x + 34, yy, PAL.white); });
}

// ── stage select ────────────────────────────────────────────────────────────
class StageSelect {
  constructor(mode, chars) { this.mode = mode; this.chars = chars; }
  enter() { this.i = 0; }
  update() {
    const m = menuInput(), n = STAGES.length + 1;
    if (m.left) { this.i = (this.i + n - 1) % n; sfx.menu(); } if (m.right) { this.i = (this.i + 1) % n; sfx.menu(); }
    if (m.up) { this.i = (this.i + n - 5) % n; sfx.menu(); } if (m.down) { this.i = (this.i + 5) % n; sfx.menu(); }
    if (m.back) { sfx.back(); go(new SelectScreen(this.mode)); return; }
    if (m.ok) {
      sfx.ok();
      const st = this.i === STAGES.length ? (Math.random() * STAGES.length) | 0 : this.i;
      if (this.mode === 'training') go(new MatchScreen('training', this.chars, st));
      else go(new VersusScreen(this.mode, this.chars, st));
    }
  }
  draw() {
    backdrop(0.7);
    title('CHOOSE ARENA', 4);
    for (let i = 0; i <= STAGES.length; i++) {
      const x = 7 + (i % 5) * 62, y = 20 + ((i / 5) | 0) * 46, sel = i === this.i;
      panel(x, y, 58, 33, sel ? PAL.fxY : PAL.ui1);
      if (i < STAGES.length) c.drawImage(stagePreview(i), 0, 0, VIEW_W, VIEW_H, x + 1, y + 1, 56, 31);
      else { c.fillStyle = PAL.ui0; c.fillRect(x + 1, y + 1, 56, 31); drawTextCO(c, '?', x + 29, y + 6, PAL.fxY, PAL.ink, 3); }
      drawTextC(c, i < STAGES.length ? STAGES[i].name.split(' ').slice(0, 2).join(' ') : 'RANDOM', x + 29, y + 36, sel ? PAL.fxY : PAL.bone);
    }
    const s = STAGES[this.i];
    drawTextCO(c, s ? s.name : 'RANDOM ARENA', VIEW_W / 2, VIEW_H - 24, PAL.white, PAL.ink, 1);
    drawTextC(c, s ? s.sub : 'LET THE CITY DECIDE', VIEW_W / 2, VIEW_H - 14, PAL.bone);
  }
}

class VersusScreen {
  constructor(mode, chars, stage, after) { this.mode = mode; this.chars = chars; this.stage = stage; this.after = after; }
  enter() { this.t = 0; sfx.bell(); prebake([FD[this.chars[0]].id, FD[this.chars[1]].id]); preloadVoices([FD[this.chars[0]].id, FD[this.chars[1]].id].flatMap((id) => ['intro', 'exert', 'hurt', 'super', 'win'].map((k) => `${id}.${k}`))); }
  update() {
    this.t++;
    const m = menuInput();
    if (this.t > 170 || (this.t > 30 && m.ok)) { if (this.after) this.after(); else go(new MatchScreen(this.mode, this.chars, this.stage)); }
  }
  draw() {
    backdrop(0.65);
    const [a, b] = this.chars, slide = Math.max(0, 40 - this.t * 3);
    c.fillStyle = PAL.ui1; c.fillRect(0 - slide, 40, VIEW_W / 2, 70);
    c.fillStyle = PAL.ui2; c.fillRect(VIEW_W / 2 + slide, 40, VIEW_W / 2, 70);
    drawPortrait(c, FD[a].id, 24 - slide, 46, 'normal', false, 32);
    drawPortrait(c, FD[b].id, VIEW_W - 56 + slide, 46, 'normal', true, 32, a === b);
    drawText(c, FD[a].name, 24, 84, FD[a].color, 1, PAL.ink); drawText(c, FD[b].name, VIEW_W - 24 - textWidth(FD[b].name), 84, FD[b].color, 1, PAL.ink);
    drawTextCO(c, 'VS', VIEW_W / 2, 60, PAL.fxY, PAL.ink, 3);
    const q = quotesFor(a, b);
    if (this.t > 20) { panel(10, 116, 300, 22); drawTextC(c, q[0].toUpperCase(), VIEW_W / 2, 120, PAL.white); if (this.t > 70) drawTextC(c, q[1].toUpperCase(), VIEW_W / 2, 128, PAL.fxY); }
    drawTextC(c, STAGES[this.stage].name + ' · ' + STAGES[this.stage].sub, VIEW_W / 2, 150, PAL.bone);
    if (['cpu', 'arcade', 'survival'].includes(this.mode)) drawDifficulty(160, false);
  }
}

// ── matches: local / cpu / training / arcade / trials / tutorial ────────────
const DUMMY = { block: ['NONE', 'ALL', 'AFTER HIT', 'RANDOM'], stance: ['STAND', 'CROUCH', 'JUMP'], act: ['NONE', 'JAB', 'WALK IN'] };
const KEY_TEXT = { '5L': [{ a: 'light' }], '5H': [{ a: 'heavy' }], '2L': ['↓+', { a: 'light' }], '2H': ['↓+', { a: 'heavy' }], jL: ['AIR ', { a: 'light' }], jH: ['AIR ', { a: 'heavy' }],
  throw: [{ a: 'throw' }], sp: [{ a: 'special' }], spF: ['→+', { a: 'special' }], spD: ['↓+', { a: 'special' }], jS: ['AIR ', { a: 'special' }], su: [{ a: 'super' }],
  node: ['NODE ZAP'], trap: ['VINE SNARE'], detonate: ['↓+', { a: 'special' }, ' (DETONATE)'] };

class MatchScreen {
  constructor(mode, chars, stage = 0, extra = {}) { this.mode = mode; this.chars = chars; this.stage = stage; this.extra = extra; }
  enter() {
    const training = ['training', 'trial', 'tutorial'].includes(this.mode);
    const rc = ['local', 'cpu'].includes(this.mode) ? rulesCfg() : {};
    this.state = createMatch({ chars: this.chars, training, roundSeconds: settings.roundSec, stage: this.stage, ...rc, ...(this.extra.cfg || {}) });
    if (training) resetRound(this.state, { gap: (this.extra.gap || 90) * SUB });
    if (this.extra.setup) this.extra.setup(this.state);
    this.superKO = false;
    prebake([FD[this.chars[0]].id, FD[this.chars[1]].id]);
    view.fx.reset(this.chars); view.resetCamera(this.state);
    music(STAGES[this.stage].music); startAmbience(STAGES[this.stage].amb); setLayer('final', false);
    this.paused = false; this.pauseMenu = null; this.post = null; this.padLost = -1;
    this.cpu = ['cpu', 'arcade', 'survival', 'story'].includes(this.mode) ? makeCpu(1, this.extra.level ?? cpuLevel(1)) : null;
    this.bot = BOT ? [makeBot(1), makeBot(2)] : null;
    this.tr = { block: 1, stance: 0, act: 0, meter: 0, hitboxes: this.mode === 'training', frames: this.mode === 'training', inputs: this.mode !== 'local', blockTimer: 0, randomOn: false, refill: 0, last: null, measuring: null, hist: [] };
    if (this.mode === 'trial') { this.trial = this.extra.trial; this.chk = new TrialChecker(this.trial); this.applyTrialSetup(); this.tr.block = 0; this.tr.hitboxes = false; this.tr.frames = false; this.doneT = 0; }
    if (this.mode === 'tutorial') { this.tut = { step: 0, x0: this.state.p[0].x, blocks: 0, t: 0, used: new Set() }; this.tr.block = 0; this.tr.hitboxes = false; this.tr.frames = false; this.tr.inputs = false; }
  }
  applyTrialSetup() {
    const s = this.state, set = this.trial.setup || {};
    resetRound(s, { gap: (this.trial.gap || 60) * SUB });
    if (set.chg) s.p[0].chg = set.chg;
    if (set.meter) s.p[0].meter = RULES.meterMax;
    view.fx.reset(this.chars); view.resetCamera(s); this.chk.reset();
  }
  onPadLost(p) { if (!['online'].includes(this.mode) && !this.paused) { this.padLost = p; this.paused = true; this.buildPause(); } }
  onPadBack(p) { if (this.padLost === p) { this.padLost = -1; this.paused = false; } }
  dummyInput() {
    const s = this.state, d = s.p[1], a = s.p[0], tr = this.tr;
    const back = d.face > 0 ? BTN.L : BTN.R, fwd = d.face > 0 ? BTN.R : BTN.L;
    let v = tr.stance === 1 ? BTN.D : tr.stance === 2 ? BTN.U : 0;
    if (this.mode === 'trial' && (this.trial.setup || {}).dummyWalk) v |= fwd;
    if (this.mode === 'tutorial' && this.tut.step === 3) { if (Math.abs(a.x - d.x) > 44 * SUB) v |= fwd; else if ((G.frame % 40) === 0) v |= BTN.LA; }
    if (tr.act === 1 && (G.frame % 60) === 0) v |= BTN.LA;
    if (tr.act === 2) v |= fwd;
    const am = moveOf(a);
    const threat = a.st === S.ATTACK || s.proj.some((p) => p.owner === 0) || s.obj.some((q) => q.owner === 0 && q.k === 'node');
    if (tr.block === 3 && a.st === S.ATTACK && a.mf === 1) tr.randomOn = (G.frame * 7919 % 100) < 50;
    const block = tr.block === 1 || (tr.block === 2 && tr.blockTimer > 0) || (tr.block === 3 && tr.randomOn);
    if (block && threat && tr.stance !== 2) { v = BTN.GD; if ((am && am.level === 'low') || (tr.stance === 1 && !(am && am.level === 'high'))) v |= BTN.D; }
    if (tr.blockTimer > 0) tr.blockTimer--;
    return v;
  }
  trainingTick(evs) {
    const s = this.state, tr = this.tr;
    for (const e of evs) {
      if (e.t === 'hit' && e.p === 0) tr.blockTimer = 90;
      if ((e.t === 'hit' || e.t === 'block' || e.t === 'counter') && e.p === 0) {
        const m = moveOf(s.p[0]) || (e.mv && FD[s.p[0].ch].moves[e.mv]) || null;
        tr.measuring = { name: m ? m.name : (e.mv || '-').toUpperCase(), result: e.t, a: -1, d: -1, t: 0, m };
      }
    }
    const ms = tr.measuring;
    if (ms && s.hitstop === 0 && s.superFreeze === 0) {
      ms.t++;
      if (ms.a < 0 && isActionable(s.p[0])) ms.a = ms.t;
      if (ms.d < 0 && isActionable(s.p[1])) ms.d = ms.t;
      if ((ms.a >= 0 && ms.d >= 0) || ms.t > 120) {
        const m = ms.m;
        tr.last = { name: ms.name, startup: m ? m.startup + 1 : '-', active: m ? m.active : '-', recovery: m ? m.recovery : '-', result: ms.result,
          adv: ms.a >= 0 && ms.d >= 0 ? ms.d - ms.a : (s.p[1].st === S.KD || s.p[1].st === S.GETUP ? 'KD' : '?') };
        tr.measuring = null;
      }
    }
    if (isActionable(s.p[0]) && isActionable(s.p[1])) { if (++tr.refill > 50) { s.p[0].hp = s.p[0].maxHp; s.p[1].hp = s.p[1].maxHp; if (this.chk && !this.chk.done) this.chk.comboEnded(); } }
    else tr.refill = 0;
    if (tr.meter === 1) s.p[0].meter = s.p[0].st === S.ATTACK && moveOf(s.p[0]).super ? s.p[0].meter : RULES.meterMax;
    const raw = s.p[0].hist[0], h = tr.hist;
    if (!h.length || h[0].v !== raw) h.unshift({ v: raw, n: 1 }); else h[0].n++;
    if (h.length > 16) h.pop();
  }
  tutorialTick(evs) {
    const T = this.tut, s = this.state, f = s.p[0];
    T.t++;
    const next = () => { T.step++; T.t = 0; sfx.ok(); };
    for (const e of evs) {
      if (e.p === 0 && e.t === 'move') T.used.add(e.mv);
      if (e.t === 'block' && e.p === 1) T.blocks++;
      if (e.t === 'super' && e.p === 0) T.used.add('super');
    }
    switch (T.step) {
      case 0: if (Math.abs(f.x - T.x0) > 50 * SUB) next(); break;
      case 1: if (f.st === S.AIR) next(); break;
      case 2: if (f.st === S.CROUCH && T.t > 20) next(); break;
      case 3: if (T.blocks >= 3) next(); break;
      case 4: if (T.used.has('sp') || T.used.has('jS')) next(); break;
      case 5: if (T.used.has('spF') && T.used.has('spD')) next(); else if (T.t === 1) T.used.clear(); break;
      case 6: if (T.t === 1) f.meter = RULES.meterMax; if (T.used.has('super')) next(); break;
      case 7: if (T.t > 240) go(MainMenu); break;
    }
  }
  resetPositions(side = 0) {
    const s = this.state;
    if (this.trial) { this.applyTrialSetup(); return; }
    resetRound(s, { gap: 90 * SUB, cx: side === 0 ? 240 * SUB : side < 0 ? 60 * SUB : 420 * SUB });
    view.fx.reset(this.chars); view.resetCamera(s);
  }
  update() {
    const mi = menuInput(0);
    const s = this.state;
    if (this.post) { this.post.update(-1, menuInput()); return; }
    const pauseReq = input.menu(0).start || input.menu(1).start || mi.esc || (touch && input.touchBits & 1024 && !this._tp);
    this._tp = touch && (input.touchBits & 1024);
    if (this.paused) {
      if (pauseReq && this.padLost < 0) { this.paused = false; return; }
      this.pauseMenu.update(-1, mi.ok || mi.back || mi.up || mi.down || mi.left || mi.right ? mi : menuInput());
      return;
    }
    if (pauseReq) { this.paused = true; this.buildPause(); return; }
    if (['training', 'trial'].includes(this.mode) && (mi.keys.some((k) => k.code === 'KeyR' && !input.cfg.slots[0].keys.guard.includes('KeyR')) || mi.keys.some((k) => k.code === 'Backquote'))) this.resetPositions();
    if (['training', 'trial'].includes(this.mode)) { const gp = input.slotPad(0); const sel = gp && gp.buttons[8] && gp.buttons[8].pressed; if (sel && !this._sel) this.resetPositions(); this._sel = sel; }
    const i0 = this.bot ? this.bot[0]() : input.bits(0);
    const i1 = this.mode === 'local' ? (this.bot ? this.bot[1]() : input.bits(1)) : this.cpu ? this.cpu(s) : this.dummyInput();
    const ev = [];
    step(s, [i0, i1], ev);
    view.fx.onEvents(ev, s.frame);
    // story objectives: remember whether the deciding KO came from a Super
    for (const e of ev) if (e.t === 'hit' && e.p === 0 && e.ko) this.superKO = !!(e.sup || e.mv === 'su');
    if (['training', 'trial', 'tutorial'].includes(this.mode)) this.trainingTick(ev);
    if (this.mode === 'trial') { this.chk.onEvents(ev); if (this.chk.done) { if (!this.doneT) sfx.victorySting(); this.doneT++; if (this.doneT > 120) { this.extra.onDone && this.extra.onDone(); } } }
    if (this.mode === 'tutorial') this.tutorialTick(ev);
    if (s.phase === PH.MATCHEND && s.phaseT > 120 && !this.post) this.openPost();
  }
  buildPause() {
    const items = [{ label: 'RESUME', act: () => { this.paused = false; this.padLost = -1; } }];
    const tr = this.tr;
    if (this.mode === 'training') {
      items.push(
        { label: 'DUMMY GUARD', value: () => DUMMY.block[tr.block], act: (d) => { tr.block = (tr.block + (d || 1) + 4) % 4; } },
        { label: 'DUMMY STANCE', value: () => DUMMY.stance[tr.stance], act: (d) => { tr.stance = (tr.stance + (d || 1) + 3) % 3; } },
        { label: 'DUMMY ACTION', value: () => DUMMY.act[tr.act], act: (d) => { tr.act = (tr.act + (d || 1) + 3) % 3; } },
        { label: 'METER', value: () => (tr.meter ? 'INFINITE' : 'NORMAL'), act: () => { tr.meter = 1 - tr.meter; } },
        { label: 'HITBOXES', value: () => (tr.hitboxes ? 'ON' : 'OFF'), act: () => { tr.hitboxes = !tr.hitboxes; } },
        { label: 'FRAME DATA', value: () => (tr.frames ? 'ON' : 'OFF'), act: () => { tr.frames = !tr.frames; } },
        { label: 'INPUT DISPLAY', value: () => (tr.inputs ? 'ON' : 'OFF'), act: () => { tr.inputs = !tr.inputs; } },
        { label: 'RESET: CENTRE / L / R', value: () => '', act: (d) => { this.resetPositions(d || 0); this.paused = false; } },
      );
    } else if (this.mode !== 'trial' && this.mode !== 'tutorial') items.push({ label: 'HITBOXES', value: () => (tr.hitboxes ? 'ON' : 'OFF'), act: () => { tr.hitboxes = !tr.hitboxes; } });
    if (this.mode === 'trial') items.push({ label: 'RESTART TRIAL', act: () => { this.applyTrialSetup(); this.paused = false; } }, { label: 'TRIAL LIST', act: () => go(new TrialMenu(this.chars[0])) });
    items.push({ label: 'MOVE LIST', act: () => { MoveListScreen.ret = this; MoveListScreen.ch = this.chars[0]; go(MoveListScreen); } });
    if (['local', 'cpu', 'training'].includes(this.mode)) items.push({ label: 'CHARACTER SELECT', act: () => go(new SelectScreen(this.mode)) });
    if (this.mode === 'arcade') items.push({ label: 'QUIT ARCADE', act: () => go(MainMenu) });
    if (this.mode === 'survival') items.push({ label: 'END RUN', act: () => go(MainMenu) });
    if (this.mode === 'story') items.push({ label: 'QUIT TO STORY', act: () => go(StoryMenu) });
    items.push({ label: 'MAIN MENU', act: () => go(MainMenu) });
    this.pauseMenu = new Menu(items, { back: () => { if (this.padLost < 0) this.paused = false; } });
  }
  openPost() {
    if (this.mode === 'arcade' || this.mode === 'survival' || this.mode === 'story') { this.post = { update: () => {}, draw: () => {} }; this.extra.onEnd(this.state.matchWinner, this.state, { superKO: this.superKO }); return; }
    this.post = new Menu([
      { label: 'REMATCH', act: () => this.enter() },
      { label: 'CHARACTER SELECT', act: () => go(new SelectScreen(this.mode)) },
      { label: 'CHANGE ARENA', act: () => go(new StageSelect(this.mode, this.chars)) },
      { label: 'MAIN MENU', act: () => go(MainMenu) },
    ]);
    if (BOT) setTimeout(() => this.post && this.enter(), 1500);
  }
  draw() {
    view.draw(c, this.state, { hitboxes: this.tr.hitboxes });
    if (['training', 'trial'].includes(this.mode)) drawTrainingOverlay(this.state, this.tr);
    if (this.mode === 'trial') this.drawTrial();
    if (this.mode === 'tutorial') this.drawTutorial();
    if (this.paused) {
      const h = this.pauseMenu.items.length * 10 + 16;
      panel(16, 26, 150, h); drawTextC(c, this.padLost >= 0 ? `P${this.padLost + 1} CONTROLLER LOST` : 'PAUSED', 91, 30, this.padLost >= 0 ? PAL.hpR : PAL.fxY);
      this.pauseMenu.draw(22, 42, 136, 10);
      if (this.padLost >= 0) drawTextC(c, 'RECONNECT IT TO RESUME (SAME SLOT)', 91, 26 + h + 4, PAL.white, 1, PAL.ink);
      drawPauseControls(170, 26);
    }
    if (this.post && this.post.draw && this.post.items) { panel(100, 112, 120, 50); this.post.draw(108, 118, 104, 10); }
  }
  drawTrial() {
    const tr = this.trial, p = this.chk.progress;
    panel(60, 26, 200, 30 + tr.seq.length * 0);
    drawTextC(c, tr.lvl + ': ' + tr.name.toUpperCase(), VIEW_W / 2, 29, PAL.fxY);
    let x = 66;
    tr.seq.forEach((k, i) => {
      const parts = KEY_TEXT[k] || [k];
      const w = richLine(c, 0, parts, x, 39, i < p || this.chk.done ? PAL.hpG : i === p ? PAL.white : PAL.grey);
      x += w + 2;
      if (i < tr.seq.length - 1) { drawText(c, '>', x, 39, PAL.grey); x += 6; }
    });
    wrap(tr.tip, 48).slice(0, 1).forEach((l) => drawTextC(c, l, VIEW_W / 2, 48, PAL.bone));
    if (this.chk.done) drawTextCO(c, 'TRIAL COMPLETE!', VIEW_W / 2, 70, PAL.hpG, PAL.ink, 2);
  }
  drawTutorial() {
    const T = this.tut, f = FD[this.chars[0]];
    const steps = [
      ['MOVE: WALK RIGHT WITH ', { a: 'right' }],
      ['JUMP: PRESS ', { a: 'up' }],
      ['CROUCH: HOLD ', { a: 'down' }],
      ['GUARD: HOLD ', { a: 'guard' }, ' AS THE DUMMY JABS (' + Math.min(3, T.blocks) + '/3)'],
      ['SIGNATURE POWER: PRESS ', { a: 'special' }, ' - ' + f.moves.sp.name.toUpperCase()],
      ['DIRECTIONAL SPECIALS: →+', { a: 'special' }, ' AND ↓+', { a: 'special' }],
      ['YOUR METER IS FULL. SUPER: PRESS ', { a: 'super' }],
      ['DONE! TRY ARCADE OR COMBO TRIALS NEXT.'],
    ];
    panel(20, 26, 280, 24);
    drawTextC(c, `TUTORIAL ${Math.min(T.step + 1, 7)}/7`, VIEW_W / 2, 29, PAL.fxY);
    richLine(c, 0, steps[T.step], VIEW_W / 2, 39, PAL.white, true);
    if (T.step === 4) drawTextC(c, (SPECIAL_NOTES[f.id].sp || '').toUpperCase(), VIEW_W / 2, 54, PAL.bone, 1, PAL.ink);
  }
}

function dirArrow(raw, face) {
  const d = dirOf(raw, face);
  return { 1: '↙', 2: '↓', 3: '↘', 4: '←', 5: '•', 6: '→', 7: '↖', 8: '↑', 9: '↗' }[d];
}
function drawTrainingOverlay(s, tr) {
  if (tr.inputs) {
    panel(3, 58, 46, 100, PAL.ui0);
    tr.hist.slice(0, 12).forEach((h, k) => {
      const y = 61 + k * 8;
      drawText(c, String(Math.min(h.n, 99)).padStart(2, ' '), 5, y, PAL.grey);
      drawText(c, dirArrow(h.v, 1), 15, y, PAL.white);
      let bx = 21;
      for (const [bit, lab, col] of [[BTN.LA, 'L', PAL.fxB], [BTN.HA, 'H', PAL.p1], [BTN.SP, 'S', PAL.hpG], [BTN.GD, 'G', PAL.fxO], [BTN.TH, 'T', PAL.bone], [BTN.SU, 'U', PAL.meterHi]])
        if (h.v & bit) { drawText(c, lab, bx, y, col); bx += 4; }
    });
  }
  if (tr.frames) {
    panel(VIEW_W - 104, 58, 101, 50, PAL.ui0);
    const L = tr.last;
    drawText(c, 'FRAME DATA', VIEW_W - 100, 61, PAL.fxY);
    if (L) {
      drawText(c, L.name.toUpperCase().slice(0, 24), VIEW_W - 100, 69, PAL.white);
      drawText(c, `STARTUP ${L.startup}  ACTIVE ${L.active}`, VIEW_W - 100, 77, PAL.bone);
      drawText(c, `RECOVERY ${L.recovery}`, VIEW_W - 100, 85, PAL.bone);
      const adv = typeof L.adv === 'number' ? (L.adv > 0 ? '+' : '') + L.adv : L.adv;
      drawText(c, `ON ${L.result.toUpperCase()}: ${adv}`, VIEW_W - 100, 95, typeof L.adv === 'number' ? (L.adv >= 0 ? PAL.hpG : PAL.hpR) : PAL.fxY);
    } else drawText(c, 'HIT THE DUMMY', VIEW_W - 100, 73, PAL.grey);
  }
}
function drawPauseControls(x, y) {
  const p = 0, kind = input.kind(p);
  panel(x, y, 138, 96);
  drawText(c, 'P1 CONTROLS · ' + (kind === 'kb' ? 'KEYBOARD' : kind.toUpperCase()), x + 3, y + 3, PAL.fxY);
  const rows = [['MOVE', ['up', 'left', 'down', 'right']], ...COMBAT_ACTIONS.map((a) => [ACTION_LABEL[a], [a]]), ['PAUSE', ['pause']]];
  rows.forEach(([lab, acts], k) => {
    const yy = y + 13 + k * 10;
    let xx = x + 4;
    for (const a of acts) xx += drawBinding(c, p, a, xx, yy);
    drawText(c, lab, x + 70, yy, PAL.white);
  });
}

// ── combo trials ────────────────────────────────────────────────────────────
class TrialMenu {
  constructor(ch) { this.ch = ch; }
  enter() {
    music('select');
    const list = TRIALS[FD[this.ch].id];
    this.done = this.done || new Set(JSON.parse(localStorage.getItem('qc.trials') || '[]'));
    this.menu = new Menu([...list.map((t, i) => ({ label: `${t.lvl} ${i % 2 + 1}: ${t.name.toUpperCase()}`, act: () => this.start(i) })),
      { label: 'BACK', act: () => go(new SelectScreen('trials')) }], { back: () => go(new SelectScreen('trials')) });
  }
  start(i) {
    const list = TRIALS[FD[this.ch].id], t = list[i];
    go(new MatchScreen('trial', [this.ch, this.ch === 4 ? 0 : 4], 2 + (i % 2), { trial: t, gap: t.gap, onDone: () => {
      this.done.add(FD[this.ch].id + i); try { localStorage.setItem('qc.trials', JSON.stringify([...this.done])); } catch {}
      if (i + 1 < list.length) this.start(i + 1); else go(this);
    } }));
  }
  update() { this.menu.update(); }
  draw() {
    backdrop(0.6); title('COMBO TRIALS · ' + FD[this.ch].nick, 6);
    panel(40, 30, 240, 60); this.menu.draw(48, 36, 224, 10);
    TRIALS[FD[this.ch].id].forEach((t, i) => { if (this.done.has(FD[this.ch].id + i)) drawText(c, 'DONE', 250, 36 + i * 10, PAL.hpG); });
    const t = TRIALS[FD[this.ch].id][Math.min(this.menu.i, 3)];
    if (t) { panel(20, 100, 280, 54); wrap(t.tip, 66).forEach((l, k) => drawText(c, l, 26, 106 + k * 8, PAL.white)); richLine(c, 0, ['SEQUENCE: ', ...t.seq.flatMap((k, i) => [...(KEY_TEXT[k] || [k]), i < t.seq.length - 1 ? ' > ' : ''])], 26, 140, PAL.fxY); }
  }
}

// ── arcade: five CPU opponents in their home arenas, then an ending ─────────
class ArcadeRun {
  constructor(ch) {
    this.ch = ch;
    // five different opponents, spread across the roster (stride 3 visits everyone when N = 8)
    this.ladder = [...new Set(Array.from({ length: N }, (_, k) => (ch + (k + 1) * 3) % N))].filter((k) => k !== ch).slice(0, 5);
    this.idx = 0;
  }
  enter() { music('select'); stopAmbience(); this.lost = false; this.menu = null; if (!this.greeted) { this.greeted = true; announce('ann.arcade'); } }
  stageFor(op) { const id = FD[op].id; const i = STAGES.findIndex((s) => s.home === id); return i >= 0 ? i : (this.idx + 1) % STAGES.length; }
  fight() {
    const op = this.ladder[this.idx], stage = this.stageFor(op);
    go(new VersusScreen('arcade', [this.ch, op], stage, () => go(new MatchScreen('arcade', [this.ch, op], stage, { level: cpuLevel(this.idx), onEnd: (w) => {
      if (w === 0) { this.idx++; if (this.idx >= this.ladder.length) go(new EndingScreen(this.ch)); else go(this); }
      else { this.lost = true; go(this); announce('ann.gameover'); this.menu = new Menu([{ label: 'CONTINUE', act: () => this.fight() }, { label: 'QUIT', act: () => go(MainMenu) }]); }
    } }))));
  }
  update() {
    if (this.menu) { this.menu.update(); return; }
    const m = menuInput();
    if (this.idx === 0 && (m.left || m.right)) cycleDifficulty(m.left ? -1 : 1);
    if (m.ok) { sfx.ok(); this.fight(); } else if (m.back) go(MainMenu);
  }
  draw() {
    backdrop(0.6); title('ARCADE · ' + FD[this.ch].nick, 6);
    if (!this.menu) drawDifficulty(108, this.idx === 0);
    this.ladder.forEach((op, k) => {
      const x = 20 + k * 58, y = 40, cur = k === this.idx;
      panel(x, y, 46, 46, cur ? PAL.fxY : PAL.ui1);
      drawPortrait(c, FD[op].id, x + 7, y + 2, k < this.idx ? 'hurt' : 'normal', true, 32);
      drawTextC(c, k < this.idx ? 'BEATEN' : FD[op].nick, x + 23, y + 38, k < this.idx ? PAL.grey : FD[op].color);
      drawTextC(c, STAGES[this.stageFor(op)].name.split(' ')[0], x + 23, y + 50, PAL.bone);
    });
    if (this.menu) { panel(110, 110, 100, 28); drawTextC(c, 'DEFEATED', VIEW_W / 2, 100, PAL.hpR, 1, PAL.ink); this.menu.draw(118, 116, 84, 10); }
    else drawTextC(c, `FIGHT ${this.idx + 1}/5: CONFIRM TO START`, VIEW_W / 2, 120, PAL.white, 1, PAL.ink);
  }
}
// ── survival: endless one-round fights; health carries over ───────────────
class SurvivalRun {
  constructor(ch) { this.ch = ch; this.wins = 0; this.hp = null; this.seed = 7 + ch * 31; this.loadBest(); }
  bestKey() { return 'qc.survival.' + FD[this.ch].id + (settings.difficulty === 'normal' ? '' : '.' + settings.difficulty); }
  loadBest() { try { this.best = Number(localStorage.getItem(this.bestKey()) || 0); } catch { this.best = 0; } }
  rnd() { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  enter() { music('select'); stopAmbience(); if (!this.next) { this.pick(); announce('ann.survival'); } if (this.over && !this.saidOver) { this.saidOver = true; announce('ann.gameover'); } }
  pick() { let op; do { op = (this.rnd() * N) | 0; } while (op === this.ch); this.next = { op, stage: (this.wins + ((this.rnd() * 3) | 0)) % STAGES.length }; }
  fight() {
    const { op, stage } = this.next, level = cpuLevel((this.wins / 2) | 0);
    go(new MatchScreen('survival', [this.ch, op], stage, { level, cfg: { winsNeeded: 1, hpStart: [this.hp, null] }, onEnd: (w, st) => {
      if (w === 0) {
        this.wins++;
        const max = st.p[0].maxHp; this.hp = Math.min(max, st.p[0].hp + ((max * 0.2) | 0));
        if (this.wins > this.best) { this.best = this.wins; try { localStorage.setItem(this.bestKey(), String(this.best)); } catch {} }
        this.pick(); go(this);
      } else { this.over = true; go(this); }
    } }));
  }
  update() {
    const m = menuInput();
    if (this.over) { if (m.ok || m.back) go(MainMenu); return; }
    if (this.wins === 0 && !this.hp && (m.left || m.right)) { cycleDifficulty(m.left ? -1 : 1); this.loadBest(); }
    if (m.ok) { sfx.ok(); this.fight(); } else if (m.back) go(MainMenu);
  }
  draw() {
    backdrop(0.6); title('SURVIVAL · ' + FD[this.ch].nick, 6);
    drawPortrait(c, FD[this.ch].id, 40, 40, this.over ? 'hurt' : 'normal', false, 32);
    drawTextCO(c, String(this.wins), 56, 80, PAL.fxY, PAL.ink, 3); drawTextC(c, 'WINS', 56, 102, PAL.bone);
    drawTextC(c, 'BEST: ' + this.best, 56, 112, PAL.grey);
    if (this.over) { drawTextCO(c, 'RUN OVER', VIEW_W / 2 + 40, 60, PAL.hpR, PAL.ink, 2); drawTextC(c, 'CONFIRM TO RETURN', VIEW_W / 2 + 40, 84, PAL.white); return; }
    const op = FD[this.next.op], hp = this.hp ?? FD[this.ch].hp;
    panel(110, 40, 190, 70);
    drawText(c, 'NEXT: ' + op.name, 116, 46, op.color);
    drawText(c, 'ARENA: ' + STAGES[this.next.stage].name, 116, 56, PAL.bone);
    drawText(c, 'YOUR HEALTH: ' + hp + ' / ' + FD[this.ch].hp, 116, 66, PAL.hpY);
    drawText(c, 'ONE ROUND · +20% HEALTH AFTER EACH WIN', 116, 78, PAL.grey);
    drawText(c, diff().step ? 'CPU GETS TOUGHER EVERY 2 WINS' : 'CPU STAYS AT ' + diff().label + ' LEVEL', 116, 86, PAL.grey);
    drawDifficulty(124, this.wins === 0 && !this.hp);
    drawTextC(c, 'CONFIRM TO FIGHT', VIEW_W / 2 + 40, 98, PAL.white);
  }
}
class EndingScreen {
  constructor(ch) { this.ch = ch; }
  enter() { this.t = 0; music('menu'); stopAmbience(); announce('ann.youwin'); }
  update() { this.t++; const m = menuInput(); if (this.t > 120 && (m.ok || m.back)) go(MainMenu); }
  draw() {
    backdrop(0.75);
    title(FD[this.ch].nick + ' · ENDING', 8);
    drawPortrait(c, FD[this.ch].id, 20, 34, 'win', false, 32);
    const lines = ENDINGS[FD[this.ch].id].flatMap((l) => wrap(l.toUpperCase(), 56));
    let shown = Math.floor(this.t / 2);
    lines.forEach((l, k) => { const s = l.slice(0, Math.max(0, shown)); shown -= l.length + 10; drawText(c, s, 62, 36 + k * 9, PAL.white); });
    if (this.t > 200) drawTextC(c, 'THE END · THANKS FOR PLAYING', VIEW_W / 2, VIEW_H - 14, PAL.fxY, 1, PAL.ink);
  }
}

// ── online ──────────────────────────────────────────────────────────────────
let relayAvailable = null;
fetch('/health').then((r) => (r.ok ? r.json() : null)).then((j) => { relayAvailable = !!(j && j.ok); }).catch(() => { relayAvailable = false; });
const relayUrl = () => params.get('relay') || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
const transportKind = () => settings.transport === 'auto' ? (relayAvailable ? 'relay' : 'webrtc') : settings.transport;
function makeTransport() {
  const t = transportKind() === 'relay' ? new RelayTransport(relayUrl()) : new PeerTransport();
  return impair(t, { latency: settings.simLat, jitter: settings.simJit, loss: settings.simLoss });
}
const ERRORS = {
  opponent_left: 'YOUR OPPONENT DISCONNECTED.', timeout: 'CONNECTION LOST (NO INPUT FOR 5 SECONDS).', server_closed: 'LOST CONNECTION TO THE RELAY SERVER.',
  server_unreachable: 'COULD NOT REACH THE RELAY SERVER.', broker_unreachable: 'COULD NOT REACH THE PEERJS BROKER.', room_not_found: 'NO ROOM WITH THAT CODE.',
  room_full: 'THAT ROOM ALREADY HAS TWO PLAYERS.', connect_timeout: 'PEER CONNECTION TIMED OUT (TRY THE RELAY SERVER).', ice_failed: 'DIRECT CONNECTION FAILED (NAT). TRY THE RELAY.',
  peerjs_load_failed: 'COULD NOT LOAD PEERJS FROM THE CDN.', left: 'YOU LEFT THE ROOM.',
};
function errText(e) {
  if (e && e.startsWith('version_mismatch')) { const [, v] = e.split(':'); const [mine, theirs] = (v || '').split('/'); return `INCOMPATIBLE VERSIONS: YOU ${mine}, OPPONENT ${theirs || '?'}`; }
  return ERRORS[e] || String(e || 'UNKNOWN ERROR').toUpperCase();
}
const OnlineMenu = {
  enter() {
    music('select'); stopAmbience();
    this.menu = new Menu([
      { label: 'CREATE ROOM', act: () => go(new ConnectScreen('host')) },
      { label: 'JOIN ROOM', act: () => { JoinScreen.prefill = ''; go(JoinScreen); } },
      { label: 'REJOIN LAST ROOM', disabled: !settings.lastRoom, act: () => settings.lastRoom && go(new ConnectScreen('guest', settings.lastRoom)) },
      { label: 'CONNECTION', value: () => ({ auto: 'AUTO', relay: 'RELAY', webrtc: 'WEBRTC' }[settings.transport]), act: (d) => { const o = ['auto', 'relay', 'webrtc']; settings.transport = o[(o.indexOf(settings.transport) + (d || 1) + 3) % 3]; saveSettings(); } },
      { label: 'INPUT DELAY', value: () => settings.delay + 'F', act: (d) => { settings.delay = Math.max(0, Math.min(6, settings.delay + (d || 1))); saveSettings(); } },
      { label: 'TEST: ADD LATENCY', value: () => settings.simLat + 'MS', act: (d) => { settings.simLat = Math.max(0, Math.min(300, settings.simLat + (d || 1) * 20)); saveSettings(); } },
      { label: 'TEST: JITTER', value: () => settings.simJit + 'MS', act: (d) => { settings.simJit = Math.max(0, Math.min(100, settings.simJit + (d || 1) * 10)); saveSettings(); } },
      { label: 'TEST: PACKET LOSS', value: () => Math.round(settings.simLoss * 100) + '%', act: (d) => { settings.simLoss = Math.max(0, Math.min(0.3, Math.round((settings.simLoss + (d || 1) * 0.05) * 100) / 100)); saveSettings(); } },
      { label: 'BACK', act: () => go(MainMenu) },
    ], { back: () => go(MainMenu) });
  },
  update() { this.menu.update(); },
  draw() {
    backdrop(); title('ONLINE VERSUS');
    panel(56, 30, 208, 98); this.menu.draw(64, 36, 192, 10);
    const k = transportKind();
    drawTextC(c, k === 'relay' ? 'RELAY: ' + relayUrl() : 'WEBRTC P2P VIA THE PUBLIC PEERJS BROKER', VIEW_W / 2, 136, PAL.bone);
    if (settings.lastRoom) drawTextC(c, 'LAST ROOM: ' + settings.lastRoom, VIEW_W / 2, 146, PAL.grey);
    drawTextC(c, 'PROTOCOL ' + PROTOCOL + ' · VERSION ' + GAME_VERSION + ' · PHONES AND DESKTOPS CAN PLAY TOGETHER', VIEW_W / 2, 166, PAL.grey);
  },
};
const JoinScreen = {
  enter() { const pre = cleanCode(params.get('join') || this.prefill || ''); this.slots = (pre || 'AAAAA').padEnd(5, 'A').split(''); this.cur = 0; },
  update() {
    const keys = input.consumeKeys(), AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    for (const k of keys) {
      if (k.code === 'Escape') { go(OnlineMenu); return; }
      if (k.code === 'Enter' || k.code === 'NumpadEnter') { this.join(); return; }
      if (k.code === 'Backspace') { this.cur = Math.max(0, this.cur - 1); continue; }
      const ch = (k.key || '').toUpperCase();
      if (ch.length === 1 && /[A-Z0-9]/.test(ch)) { this.slots[this.cur] = ch; this.cur = Math.min(4, this.cur + 1); }
      if ((k.ctrlKey || k.metaKey) && k.code === 'KeyV') navigator.clipboard?.readText().then((t) => { const cc = cleanCode(t); if (cc.length === 5) this.slots = cc.split(''); }).catch(() => {});
    }
    const m = input.menu(-1);
    if (m.left) this.cur = Math.max(0, this.cur - 1);
    if (m.right) this.cur = Math.min(4, this.cur + 1);
    if (m.up || m.down) { const i = AL.indexOf(this.slots[this.cur]); this.slots[this.cur] = AL[(Math.max(0, i) + (m.up ? 1 : -1) + AL.length) % AL.length]; }
    if (m.ok && !keys.length) this.join();
    if (m.back && !keys.length) go(OnlineMenu);
  },
  join() { sfx.ok(); go(new ConnectScreen('guest', this.slots.join(''))); },
  draw() {
    backdrop(); title('JOIN ROOM');
    drawTextC(c, 'TYPE THE 5-CHARACTER ROOM CODE', VIEW_W / 2, 44, PAL.bone);
    for (let i = 0; i < 5; i++) { const x = VIEW_W / 2 - 50 + i * 20; panel(x, 60, 16, 22, i === this.cur ? PAL.ui2 : PAL.ui0); drawText(c, this.slots[i], x + 2, 64, PAL.white, 3); }
    richLine(c, 0, ['PAD: UP/DOWN CHANGES · LEFT/RIGHT MOVES · ', { a: 'special', kind: 'xbox' }, ' JOINS'], VIEW_W / 2, 96, PAL.grey, true);
    drawTextC(c, 'KEYBOARD: TYPE, ENTER JOINS · CTRL+V PASTES', VIEW_W / 2, 106, PAL.grey);
  },
};
let activeRoom = null;
class ConnectScreen {
  constructor(role, code = '') { this.role = role; this.code = code; }
  enter() {
    this.err = null; this.msg = this.role === 'host' ? 'CREATING ROOM...' : 'JOINING ' + this.code + '...';
    if (activeRoom) { activeRoom.leave(); activeRoom = null; }
    const t = makeTransport();
    this.t = t;
    const p = this.role === 'host' ? t.create() : t.join(this.code).then(() => this.code);
    p.then((code) => {
      if (this.cancelled) { t.close(); return; }
      settings.lastRoom = code; saveSettings();
      activeRoom = new OnlineRoom({ transport: t, role: this.role, code, delay: settings.delay, roundSec: settings.roundSec, infMeter: params.has('infmeter'), rules: rulesCfg(), onEvents: (ev, f) => view.fx.onEvents(ev, f) });
      activeRoom.stageCount = STAGES.length;
      if (this.role === 'host') {
        try { navigator.clipboard && navigator.clipboard.writeText(code).catch(() => {}); } catch {}
        try { window.parent !== window && window.parent.postMessage({ qc: 'code', code }, '*'); } catch {}
      }
      go(new RoomScreen(activeRoom));
    }).catch((e) => { this.err = e.message; });
  }
  update() { const m = menuInput(); if (m.back || (m.ok && this.err)) { this.cancelled = true; try { this.t.close(); } catch {} go(OnlineMenu); } }
  draw() {
    backdrop(); title('ONLINE');
    panel(30, 60, 260, 40);
    drawTextC(c, this.err ? errText(this.err) : this.msg + ' (' + transportKind().toUpperCase() + ')', VIEW_W / 2, 70, this.err ? PAL.hpR : PAL.white);
    drawTextC(c, this.err ? 'CONFIRM OR BACK TO RETURN' : 'BACK TO CANCEL', VIEW_W / 2, 84, PAL.grey);
  }
}
class RoomScreen {
  constructor(room) { this.room = room; }
  enter() { music('select'); stopAmbience(); this.phase = 'fighter'; this.stageCur = STAGES.length; if (this.room.session) this.room.backToLobby(false); }
  update() {
    const r = this.room, m = menuInput(0), any = input.menu(-1);
    const ok = m.ok || any.ok, back = m.back || any.back;
    if (r.status === 'closed') { go(new MessageScreen('ONLINE', errText(r.error), () => go(OnlineMenu))); activeRoom = null; return; }
    if (r.status === 'match') { go(new OnlineMatchScreen(r)); return; }
    if (r.status !== 'lobby') { if (m.esc || back) { r.leave(); activeRoom = null; go(OnlineMenu); } return; }
    if (this.phase === 'fighter') {
      if (m.left || any.left) { r.setChar((r.me.ch + N - 1) % N); sfx.menu(); }
      if (m.right || any.right) { r.setChar((r.me.ch + 1) % N); sfx.menu(); }
      if (m.up || m.down || any.up || any.down) { r.setChar((r.me.ch + GRID_COLS) % N); sfx.menu(); }
      if (ok && !canUse(r.me.ch)) { sfx.back(); toast(FD[r.me.ch].name + ': UNLOCK IN THE SHOP', 150); }
      else if (ok) { this.phase = 'stage'; sfx.ok(); }
      else if (back) { r.leave(); activeRoom = null; go(OnlineMenu); return; }
    } else if (this.phase === 'stage') {
      const n = STAGES.length + 1;
      if (m.left || any.left) { this.stageCur = (this.stageCur + n - 1) % n; sfx.menu(); }
      if (m.right || any.right) { this.stageCur = (this.stageCur + 1) % n; sfx.menu(); }
      r.setStage(this.stageCur === STAGES.length ? -1 : this.stageCur);
      if (ok) { this.phase = 'ready'; r.setReady(true); sfx.ok(); }
      else if (back) { this.phase = 'fighter'; sfx.back(); }
    } else if (back) { r.setReady(false); this.phase = 'stage'; sfx.back(); }
    if (BOT && this.phase !== 'ready' && G.frame % 40 === 0) { if (this.phase === 'fighter') { if (params.get('ch')) r.setChar(Number(params.get('ch'))); this.phase = 'stage'; } else { if (params.has('stage')) this.stageCur = Number(params.get('stage')); r.setStage(this.stageCur === STAGES.length ? -1 : this.stageCur); this.phase = 'ready'; r.setReady(true); } }
  }
  draw() {
    const r = this.room;
    backdrop(0.5);
    title('ROOM ' + r.code, 4);
    if (r.status === 'waiting') {
      panel(30, 46, 260, 70);
      drawTextC(c, r.notice || 'SHARE THIS CODE WITH YOUR OPPONENT:', VIEW_W / 2, 54, r.notice ? PAL.fxO : PAL.bone);
      drawTextCO(c, r.code, VIEW_W / 2, 68, PAL.fxY, PAL.ink, 3);
      drawTextC(c, 'WAITING FOR PLAYER 2 · COPIED TO CLIPBOARD IF ALLOWED', VIEW_W / 2, 92, PAL.grey);
      drawTextC(c, 'VIA ' + r.t.name + ' · BACK TO CLOSE THE ROOM', VIEW_W / 2, 102, PAL.grey);
      return;
    }
    if (r.status === 'handshake') { panel(60, 70, 200, 20); drawTextC(c, 'CONNECTED - CHECKING VERSIONS...', VIEW_W / 2, 77, PAL.white); return; }
    const cur = r.local === 0 ? [r.me.ch, r.them.ch] : [r.them.ch, r.me.ch];
    const done = r.local === 0 ? [this.phase !== 'fighter', r.them.ready] : [r.them.ready, this.phase !== 'fighter'];
    drawFighterGrid(cur, done, r.local === 0 ? ['YOU', 'THEM'] : ['THEM', 'YOU']);
    drawInfo(r.me.ch, 6, 96, r.local === 0 ? PAL.p1 : PAL.p2);
    panel(164, 92, 150, 68);
    drawText(c, 'ARENA PROPOSALS', 168, 95, PAL.fxY);
    const nm = (st) => (st < 0 ? 'RANDOM' : STAGES[st].name);
    drawText(c, 'YOU:  ' + (this.phase === 'fighter' ? '...' : nm(this.stageCur === STAGES.length ? -1 : this.stageCur)), 168, 106, PAL.white);
    drawText(c, 'THEM: ' + (r.them.ready ? nm(r.them.stage) : '...'), 168, 115, PAL.bone);
    drawText(c, 'SAME PICK = THAT ARENA;', 168, 127, PAL.grey); drawText(c, 'OTHERWISE THE HOST FLIPS', 168, 134, PAL.grey); drawText(c, 'A COIN BETWEEN THEM.', 168, 141, PAL.grey);
    if (this.phase === 'stage') drawTextC(c, '< ' + nm(this.stageCur === STAGES.length ? -1 : this.stageCur) + ' >  CONFIRM TO READY', VIEW_W / 2, 84, PAL.fxY, 1, PAL.ink);
    drawTextC(c, this.phase === 'ready' ? 'READY - WAITING FOR OPPONENT (BACK TO CHANGE)' : this.phase === 'fighter' ? 'PICK A FIGHTER · CONFIRM' : 'PICK AN ARENA (OR RANDOM) · CONFIRM', VIEW_W / 2, VIEW_H - 9, PAL.white, 1, PAL.ink);
    drawText(c, `${r.t.name} · PING ${Math.round(r.rtt)}MS · ${r.role.toUpperCase()}`, 4, 3, PAL.grey);
  }
}
class OnlineMatchScreen {
  constructor(room) { this.room = room; }
  enter() {
    const s = this.room.session.state;
    prebake([FD[s.chars[0]].id, FD[s.chars[1]].id]);
    view.fx.reset(s.chars); view.resetCamera(s);
    music(STAGES[s.stage].music); startAmbience(STAGES[s.stage].amb);
    preloadVoices(s.chars.map((ch) => FD[ch].id).flatMap((id) => ['intro', 'exert', 'hurt', 'super', 'win'].map((k) => `${id}.${k}`)));
    this.post = null; this.bot = BOT ? makeBot(this.room.local + 5) : null; this.stall = 0; this.matchId = this.room.matchId; this.menuOpen = false;
    this.dbg = settings.debug;
  }
  update() {
    const r = this.room, keys = input.consumeKeys();
    if (keys.some((k) => k.code === 'F3' || k.code === 'Backquote')) this.dbg = !this.dbg;
    if (r.status === 'closed') { activeRoom = null; go(new MessageScreen('MATCH ENDED', errText(r.error), () => go(OnlineMenu))); return; }
    if (r.status === 'waiting') { go(new RoomScreen(r)); return; }
    if (r.status === 'lobby') { go(new RoomScreen(r)); return; }
    if (r.matchId !== this.matchId) { this.enter(); return; }
    // controller / keyboard / touch all become the same action bits
    const bits = this.post || this.menuOpen ? 0 : (this.bot ? this.bot() : input.bits(0) | (input.cfg.slots[1].padId ? input.bits(1) : 0));
    const res = r.tick(bits);
    this.stall = res === 'stall' ? this.stall + 1 : 0;
    if (r.matchOver() && !this.post) {
      this.post = new Menu([
        { label: 'REMATCH', act: () => r.wantRematch() },
        { label: 'BACK TO ROOM', act: () => { r.backToLobby(true); } },
        { label: 'LEAVE ROOM', act: () => { r.leave(); activeRoom = null; go(OnlineMenu); } },
      ]);
      if (BOT) setTimeout(() => r.status === 'match' && r.wantRematch(), 1200);
    }
    if (this.post) this.post.update(-1);
    else if (this.menuOpen) this.menuOpen.update(-1);
    else if (input.menu(0).start || keys.some((k) => k.code === 'Escape')) this.menuOpen = new Menu([
      { label: 'CONTINUE (MATCH KEEPS RUNNING)', act: () => { this.menuOpen = false; } },
      { label: 'LEAVE MATCH', act: () => { r.leave(); activeRoom = null; go(OnlineMenu); } },
    ], { back: () => { this.menuOpen = false; } });
  }
  draw() {
    const r = this.room, s = r.session.state, st = r.session.stats;
    const waiting = this.stall > 10;
    view.draw(c, s, { netInfo: waiting ? `WAITING FOR OPPONENT... ${(this.stall / 60).toFixed(1)}S` : `PING ${Math.round(r.rtt)}MS` });
    if (this.dbg) {
      const ses = r.session;
      const lines = [
        `${r.t.name} ${r.role} delay ${ses.delay}f rtt ${Math.round(r.rtt)}ms`,
        `frame ${ses.frame} confirmed ${ses.lastRemote} remote ${ses.remoteFrame}`,
        `rollback last ${st.lastRollback} max ${st.maxRollback} count ${st.rollbacks}`,
        `resimulated ${st.rolledFrames} predicted ${st.predicted}`,
        `stall ${st.stallTicks} sync waits ${st.syncWaits} adv ${ses.localAdvantage()}/${ses.remoteAdv}`,
        `hash checks ${st.hashesChecked} ${ses.desync ? 'DESYNC @' + ses.desync.frame : 'in sync'}`,
        r.t.impairment ? `sim +${r.t.impairment.latency}ms ±${r.t.impairment.jitter} loss ${Math.round(r.t.impairment.loss * 100)}%` : 'no simulated impairment',
      ];
      panel(4, 32, 200, lines.length * 7 + 4, PAL.ui0);
      lines.forEach((l, k) => drawText(c, l, 6, 34 + k * 7, l.includes('DESYNC') ? PAL.hpR : PAL.hpG));
      this.hist = this.hist || []; this.hist.push(st.lastRollback); if (this.hist.length > 60) this.hist.shift(); st.lastRollback = 0;
      this.hist.forEach((v, k) => { c.fillStyle = v > 4 ? PAL.hpR : PAL.fxY; c.fillRect(210 + k, 40 - Math.min(8, v), 1, Math.min(8, v)); });
    }
    if (this.menuOpen) { panel(70, 70, 180, 30); this.menuOpen.draw(78, 76, 164, 10); }
    if (this.post) {
      panel(96, 112, 128, 46); this.post.draw(104, 118, 112, 10);
      const w = r.them.rematch ? 'OPPONENT WANTS A REMATCH' : r.me.rematch ? 'WAITING FOR OPPONENT...' : '';
      if (w) drawTextC(c, w, VIEW_W / 2, 150, PAL.fxY, 1, PAL.ink);
    }
  }
}
class MessageScreen {
  constructor(head, text, after) { this.head = head; this.text = text; this.after = after; }
  enter() { this.t = 0; sfx.back(); stopAmbience(); (window.__qcMessages = window.__qcMessages || []).push(this.head + ': ' + this.text); }
  update() { this.t++; const m = menuInput(); if (this.t > 20 && (m.ok || m.back || m.keys.length)) this.after(); if (BOT && this.t > 300) this.after(); }
  draw() { backdrop(); title(this.head); panel(10, 66, 300, 34); drawTextC(c, this.text, VIEW_W / 2, 74, PAL.white); drawTextC(c, 'PRESS CONFIRM', VIEW_W / 2, 88, PAL.grey); }
}

// ── controls (per player: device, every action, conflicts, live test) ───────
const ControlsScreen = {
  enter() { this.p = 0; this.i = 0; this.waiting = null; this.note = ''; music('menu'); },
  rows() {
    return [{ k: 'player' }, { k: 'preset' }, { k: 'pad' }, { k: 'touch' }, { k: 'dz' }, ...ACTIONS.map((a) => ({ k: 'act', a })), { k: 'reset' }, { k: 'back' }];
  },
  update() {
    if (this.waiting) { input.consumeKeys(); return; }
    const m = menuInput(-1), rows = this.rows(), row = rows[this.i], s = input.cfg.slots[this.p];
    if (m.up) { this.i = (this.i + rows.length - 1) % rows.length; sfx.menu(); }
    if (m.down) { this.i = (this.i + 1) % rows.length; sfx.menu(); }
    const lr = m.left ? -1 : m.right ? 1 : 0;
    if (lr) {
      if (row.k === 'player' || row.k === 'act') { this.p = 1 - this.p; sfx.menu(); }
      if (row.k === 'preset') { const o = this.p === 0 ? ['p1', 'none'] : ['p2', 'p2compact', 'none']; input.setPreset(this.p, o[(o.indexOf(s.preset) + lr + o.length) % o.length]); sfx.menu(); }
      if (row.k === 'touch') { s.touch = !s.touch; input.save(); }
      if (row.k === 'dz') { s.deadzone = Math.max(0.1, Math.min(0.7, Math.round((s.deadzone + lr * 0.05) * 100) / 100)); input.save(); sfx.menu(); }
    }
    if (m.ok) {
      if (row.k === 'back') { input.save(); go(MainMenu); return; }
      if (row.k === 'reset') { input.resetSlot(this.p); this.note = `P${this.p + 1} RESET TO DEFAULTS`; sfx.ok(); return; }
      if (row.k === 'pad') { if (s.padId) { input.release(this.p); this.note = `P${this.p + 1} CONTROLLER UNASSIGNED - PRESS A ON ANY CONTROLLER TO CLAIM`; } else this.note = 'PRESS A ON A CONTROLLER TO CLAIM THE FIRST FREE SLOT'; sfx.ok(); return; }
      if (row.k === 'act') {
        this.waiting = row.a; sfx.ok();
        setTimeout(() => {
          input.capture = { kind: 'any', p: this.p, cb: (r) => {
            this.waiting = null; input.prevMenu = [255, 255, 255];
            if (r.type === 'cancel') { this.note = 'CANCELLED'; return; }
            const sw = input.rebind(this.p, row.a, r);
            this.note = sw ? `${ACTION_LABEL[row.a]} SET · SWAPPED WITH P${sw.p + 1} ${ACTION_LABEL[sw.action]}` : `${ACTION_LABEL[row.a]} SET`;
            sfx.ok();
          } };
        }, 180);
      }
    }
    if (m.back) { input.save(); go(MainMenu); }
  },
  draw() {
    backdrop(0.7); title('CONTROLS', 3);
    const rows = this.rows(), s = input.cfg.slots[this.p], gp = input.slotPad(this.p);
    const kind = gp ? padKind(gp.id) : s.padId ? padKind(s.padId) : 'pad';
    const conflicts = input.conflicts();
    panel(4, 20, 196, rows.length * 8 + 6);
    drawText(c, 'KEY', 118, 21, PAL.grey); drawText(c, 'PAD', 162, 21, PAL.grey);
    rows.forEach((r, k) => {
      const y = 27 + k * 8, sel = k === this.i;
      if (sel) { c.fillStyle = PAL.ui2; c.fillRect(6, y - 1, 192, 8); }
      const col = sel ? PAL.white : PAL.bone;
      if (r.k === 'player') drawText(c, `< PLAYER ${this.p + 1} >`, 10, y, this.p ? PAL.p2 : PAL.p1);
      if (r.k === 'preset') { drawText(c, 'KEYBOARD', 10, y, col); drawText(c, '< ' + { p1: 'STANDARD', p2: 'STANDARD (NUMPAD)', p2compact: 'COMPACT (NO NUMPAD)', none: 'NONE' }[s.preset] + ' >', 70, y, PAL.fxY); }
      if (r.k === 'pad') { drawText(c, 'CONTROLLER', 10, y, col); drawText(c, s.padId ? (gp ? kind.toUpperCase() + ' · CONNECTED' : kind.toUpperCase() + ' · WAITING TO RECONNECT') : 'NONE (PRESS A TO CLAIM)', 70, y, s.padId ? (gp ? PAL.hpG : PAL.fxO) : PAL.grey); }
      if (r.k === 'touch') { drawText(c, 'TOUCH BUTTONS', 10, y, col); drawText(c, s.touch ? '< ON >' : '< OFF >', 70, y, PAL.fxY); }
      if (r.k === 'dz') { drawText(c, 'STICK DEAD ZONE', 10, y, col); drawText(c, `< ${Math.round(s.deadzone * 100)}% >`, 70, y, PAL.fxY); c.fillStyle = PAL.ui1; c.fillRect(110, y + 1, 40, 3); c.fillStyle = PAL.fxY; c.fillRect(110, y + 1, Math.round(40 * s.deadzone / 0.7), 3); }
      if (r.k === 'act') {
        const bad = conflicts.some((q) => (q.p === this.p && q.action === r.a) || (q.other.p === this.p && q.other.action === r.a));
        drawText(c, ACTION_LABEL[r.a], 10, y, bad ? PAL.hpR : col);
        if (this.waiting === r.a && sel) drawText(c, 'PRESS A KEY OR BUTTON (ESC CANCELS)', 70, y, PAL.fxY);
        else {
          if (s.preset !== 'none') drawGlyph(c, { text: prettyKey((s.keys[r.a] || ['-'])[0]), kind: 'kb' }, 116, y);
          drawGlyph(c, { text: (s.pad[r.a] || []).length ? input.label(this.p, r.a, kind).text : '-', kind }, 160, y);
          const live = input.held(this.p, r.a);
          c.fillStyle = live ? PAL.hpG : PAL.ui1; c.fillRect(190, y, 5, 5);
        }
      }
      if (r.k === 'reset') drawText(c, 'RESET THIS PLAYER TO DEFAULTS', 10, y, col);
      if (r.k === 'back') drawText(c, 'BACK (SAVED AUTOMATICALLY)', 10, y, col);
    });
    // live input test
    panel(206, 20, 110, 76);
    drawText(c, 'LIVE INPUT TEST', 210, 23, PAL.fxY);
    for (let p = 0; p < 2; p++) {
      const b = input.bits(p), y = 34 + p * 30;
      drawText(c, `P${p + 1}`, 210, y, p ? PAL.p2 : PAL.p1);
      drawText(c, dirArrow(b, 1), 224, y, PAL.white);
      [['L', BTN.LA], ['H', BTN.HA], ['S', BTN.SP], ['G', BTN.GD], ['T', BTN.TH], ['U', BTN.SU]].forEach(([l, bit], k) => { c.fillStyle = b & bit ? PAL.hpG : PAL.ui1; c.fillRect(234 + k * 12, y - 1, 10, 8); drawText(c, l, 237 + k * 12, y, b & bit ? PAL.ink : PAL.grey); });
      const g = input.slotPad(p);
      drawText(c, g ? padKind(g.id).toUpperCase() + ' #' + (g.index + 1) : input.cfg.slots[p].padId ? 'PAD LOST' : 'NO PAD', 210, y + 10, PAL.grey);
    }
    panel(206, 100, 110, 52);
    drawText(c, conflicts.length ? 'CONFLICTS:' : 'NO CONFLICTS', 210, 103, conflicts.length ? PAL.hpR : PAL.hpG);
    conflicts.slice(0, 4).forEach((q, k) => drawText(c, `P${q.p + 1} ${q.action.slice(0, 5)}=P${q.other.p + 1} ${q.other.action.slice(0, 5)}`.toUpperCase(), 210, 112 + k * 8, PAL.fxO));
    if (this.note) drawTextC(c, this.note, VIEW_W / 2, VIEW_H - 18, PAL.fxY, 1, PAL.ink);
    const pads = input.allPads().map((p) => `${padKind(p.id).toUpperCase()} #${p.index + 1}`).join('  ');
    drawTextC(c, pads ? 'DETECTED: ' + pads : 'NO CONTROLLERS DETECTED - PRESS A BUTTON ON ONE', VIEW_W / 2, VIEW_H - 8, PAL.grey);
  },
};

const SettingsScreen = {
  enter() {
    const pct = (v) => Math.round(v * 100) + '%';
    const vol = (k) => ({ label: k.toUpperCase() === 'SFX' ? 'EFFECTS VOLUME' : k.toUpperCase() + ' VOLUME', value: () => pct(settings[k]), act: (d) => { settings[k] = Math.max(0, Math.min(1, Math.round((settings[k] + (d || 1) * 0.1) * 10) / 10)); saveSettings(); if (k === 'voice') import('./audio/audio.js').then((a) => a.playVoice('ann.fight')); } });
    const tog = (label, k, after) => ({ label, value: () => (settings[k] ? 'ON' : 'OFF'), act: () => { settings[k] = !settings[k]; saveSettings(); after && after(); } });
    this.menu = new Menu([
      vol('music'), tog('MUSIC MUTE', 'musicMute'), vol('sfx'), vol('voice'), tog('SUBTITLES', 'subtitles'),
      { label: 'CPU DIFFICULTY', value: () => diff().label, act: (d) => cycleDifficulty(d || 1) },
      { label: 'VERSUS RULES', value: () => RULESETS[settings.rules].label, act: (d) => { const o = Object.keys(RULESETS); settings.rules = o[(o.indexOf(settings.rules) + (d || 1) + o.length) % o.length]; saveSettings(); } },
      { label: 'CINEMATIC CAMERA', value: () => ({ full: 'FULL', supers: 'SUPERS ONLY', off: 'OFF' }[settings.camera]), act: (d) => { const o = ['full', 'supers', 'off']; settings.camera = o[(o.indexOf(settings.camera) + (d || 1) + 3) % 3]; saveSettings(); } },
      tog('REDUCED FLASHING', 'reducedFlash'), tog('SCREEN SHAKE', 'shake'),
      { label: 'ROUND TIME', value: () => settings.roundSec + 'S', act: (d) => { const o = [30, 60, 99]; settings.roundSec = o[(o.indexOf(settings.roundSec) + (d || 1) + 3) % 3] || 99; saveSettings(); } },
      { label: 'TOUCH CONTROLS', value: () => settings.touch.toUpperCase(), act: (d) => { const o = ['auto', 'on', 'off']; settings.touch = o[(o.indexOf(settings.touch) + (d || 1) + 3) % 3]; saveSettings(); if (touchOn() && !touch) touch = new TouchControls(input); if (touch) touch.setVisible(touchOn()); } },
      tog('NETWORK DEBUG OVERLAY', 'debug'),
      { label: 'FULLSCREEN', act: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } },
      { label: installPrompt ? 'INSTALL AS APP' : 'INSTALL AS APP (USE BROWSER MENU)', act: () => { if (installPrompt) { installPrompt.prompt(); installPrompt = null; } else toast('USE YOUR BROWSER MENU: INSTALL APP / ADD TO HOME SCREEN', 240); } },
      { label: 'BACK', act: () => go(MainMenu) },
    ], { back: () => go(MainMenu) });
  },
  update() { this.menu.update(); },
  draw() { backdrop(); title('SETTINGS', 3); panel(56, 18, 208, 158); this.menu.draw(64, 21, 192, 10); },
};
let installPrompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

const MoveListScreen = {
  ch: 0, ret: null,
  enter() {},
  update() {
    const m = menuInput();
    if (m.left) this.ch = (this.ch + N - 1) % N; if (m.right) this.ch = (this.ch + 1) % N;
    if (m.back || m.ok) { const r = this.ret; this.ret = null; if (r) screen = r; else go(MainMenu); }
  },
  draw() {
    if (this.ret) this.ret.draw(); else backdrop();
    c.globalAlpha = 0.88; c.fillStyle = PAL.ui0; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
    const f = FD[this.ch], notes = SPECIAL_NOTES[f.id];
    title('< ' + f.name + ' >', 3);
    const rows = [['5L', '5H', '2L', '2H', 'jL', 'jH', 'throw'], ['sp', ...(f.moves.jS ? ['jS'] : []), 'spF', 'spD', 'su']];
    rows[0].forEach((k, i) => { const y = 22 + i * 10; richLine(c, 0, KEY_TEXT[k], 8, y, PAL.white); drawText(c, f.moves[k].name.toUpperCase(), 52, y, PAL.bone); });
    rows[1].forEach((k, i) => { const y = 22 + i * 18; richLine(c, 0, KEY_TEXT[k], 150, y, PAL.white); drawText(c, f.moves[k].name.toUpperCase(), 196, y, k === 'su' ? PAL.meterHi : k === 'sp' || k === 'jS' ? PAL.hpG : PAL.fxY); wrap((notes[k] || '').toUpperCase(), 40).slice(0, 1).forEach((l) => drawText(c, l, 150, y + 8, PAL.grey)); });
    const pw = wrap(f.power, 76);
    pw.slice(0, 3).forEach((l, k) => drawText(c, l.toUpperCase(), 8, 118 + k * 8, PAL.hpG));
    richLine(c, 0, ['GUARD: HOLD ', { a: 'guard' }, ' OR BACK · LOWS: CROUCH-GUARD · DASH: TAP →→ · TECH A THROW: ', { a: 'throw' }], 8, 146, PAL.bone);
    richLine(c, 0, ['SUPER NEEDS A FULL METER · CANCELS: NORMALS INTO SPECIALS/SUPER ON CONTACT'], 8, 156, PAL.bone);
    drawText(c, 'BUTTONS SHOWN FOR YOUR CURRENT DEVICE · LEFT/RIGHT: FIGHTER', 8, 168, PAL.grey);
  },
};

const AboutScreen = {
  update() { const m = menuInput(); if (m.back || m.ok || m.keys.length) go(MainMenu); },
  draw() {
    backdrop(0.75); title('PORT NSUO');
    const L = [
      'PORT NSUO IS A FICTIONAL ATLANTIC PORT CITY IN PRESENT-DAY',
      'WEST AFRICA. TEN ARENAS, FROM LANTERN QUAY AND SALT LANE',
      "MARKET TO NSUO LAGOON STILTS, SANDLOT PITCH AND SUYA ROW.",
      '',
      'REFERENCES (DOCS/CULTURE_SOURCES.MD): ACCRA BOXING GYMS,',
      'HAND-PAINTED SIGNS, SLOGAN-PAINTED CANOES AND TROTROS,',
      'WAX PRINT, HIGHLIFE, BAMBOO BIKES, COMMUNITY RADIO,',
      'DUGOUT CANOE CARVING, URBAN CONTAINER GARDENS.',
      'ALL CHARACTERS, PLACES, SLOGANS, ART AND MUSIC ARE ORIGINAL.',
      'RECORDED IMPACTS, MENU SOUNDS & ANNOUNCER: KENNEY.NL (CC0).',
      'FIGHTER VOICES ARE PLACEHOLDER SPEECH SYNTHESIS (SEE DOCS).',
    ];
    L.forEach((l, k) => drawTextC(c, l, VIEW_W / 2, 32 + k * 10, k >= 4 ? PAL.bone : PAL.white));
  },
};


// ════════════════════════════════════════════════════════════════════════════
// ACCOUNTS · STORY MODE · SHOP (see src/game/profile.js, server/api.js)
// ════════════════════════════════════════════════════════════════════════════
const fighterIdx = (id) => FD.findIndex((f) => f.id === id);
const canUse = (ch) => !FD[ch].exclusive || profile.owns(FD[ch].id);
const resume = (s) => { screen = s; };
// yellow selection frame that keeps the panel's text readable
function selFrame(x, y, w, h) { c.fillStyle = PAL.fxY; c.fillRect(x - 2, y - 2, w + 4, 2); c.fillRect(x - 2, y + h, w + 4, 2); c.fillRect(x - 2, y, 2, h); c.fillRect(x + w, y, 2, h); } // return to a screen without re-entering it
// save status: shown on story, shop and account screens
function drawSaveStatus(x, y) {
  const sv = profile.save;
  const who = profile.signedIn ? profile.name.toUpperCase() : 'GUEST';
  drawText(c, who + ' · ' + profile.coins + ' QC', x, y, PAL.meterHi, 1, PAL.ink);
  let t = '', col = PAL.grey;
  if (sv.state === 'saving') { t = 'SAVING...'; col = PAL.hpY; }
  else if (sv.state === 'saved') { t = profile.signedIn ? 'SAVED TO ACCOUNT' : 'SAVED ON THIS DEVICE'; col = PAL.hpG; }
  else if (sv.state === 'failed') { t = 'SAVE FAILED - PICK RETRY SAVE'; col = PAL.hpR; }
  else if (!profile.signedIn) { t = 'GUEST: SAVES ON THIS DEVICE'; }
  if (t) drawText(c, t, x, y + 8, col, 1, PAL.ink);
}
const retryItem = () => ({ label: 'RETRY SAVE', hidden: () => profile.save.state !== 'failed', act: () => profile.retry().then(() => toast('SAVED'), () => toast('STILL COULD NOT SAVE: ' + profile.save.message.toUpperCase(), 200)) });
function visible(items) { return items.filter((it) => !it.hidden || !it.hidden()); }

// a yes/no dialog drawn over the screen that opened it
class Confirm {
  constructor(prev, lines, onYes, { yes = 'YES', no = 'NO' } = {}) { this.prev = prev; this.lines = lines; this.menu = new Menu([{ label: yes, act: () => { resume(this.prev); onYes(); } }, { label: no, act: () => { sfx.back(); resume(this.prev); } }], { back: () => resume(this.prev) }); }
  update() { this.menu.update(); }
  draw() {
    this.prev.draw();
    const w = 250, h = this.lines.length * 9 + 40, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
    c.fillStyle = PAL.ink; c.globalAlpha = 0.6; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
    panel(x, y, w, h); this.lines.forEach((l, k) => drawTextC(c, l, VIEW_W / 2, y + 6 + k * 9, k === 0 ? PAL.fxY : PAL.white));
    this.menu.draw(x + 70, y + h - 26, 110, 10);
  }
}
// a message box with OK
class Notice {
  constructor(prev, lines, after) { this.prev = prev; this.lines = lines; this.after = after; }
  update() { const m = menuInput(); if (m.ok || m.back) { sfx.ok(); resume(this.prev); if (this.after) this.after(); } }
  draw() {
    this.prev.draw();
    const w = 260, h = this.lines.length * 9 + 24, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
    c.fillStyle = PAL.ink; c.globalAlpha = 0.6; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1;
    panel(x, y, w, h); this.lines.forEach((l, k) => drawTextC(c, l, VIEW_W / 2, y + 6 + k * 9, k === 0 ? PAL.fxY : PAL.white));
    drawTextC(c, 'CONFIRM: OK', VIEW_W / 2, y + h - 10, PAL.grey);
  }
}

// ── account ──
const AccountScreen = {
  enter() { music('menu'); this.build(); this.unsub = this.unsub || profile.on(() => this.build()); },
  build() {
    const form = (mode) => () => openAccountForm(mode, { profile, input, done: (r) => { if (r) toast(r === 'signup' ? 'ACCOUNT CREATED. WELCOME TO OLD QUAY!' : 'SIGNED IN', 180); } });
    const items = [];
    if (!profile.server) items.push({ label: 'BACK', act: () => go(MainMenu) });
    else if (profile.signedIn) items.push({ label: 'SIGN OUT', act: () => profile.logout().then(() => toast('SIGNED OUT')) }, retryItem(), { label: 'BACK', act: () => go(MainMenu) });
    else items.push({ label: 'SIGN IN', act: form('signin') }, { label: 'CREATE ACCOUNT', act: form('signup') }, { label: 'FORGOT PASSWORD', act: form('forgot') }, { label: 'BACK', act: () => go(MainMenu) });
    this.menu = new Menu(visible(items), { back: () => go(MainMenu) });
  },
  update() { this.menu.update(); },
  draw() {
    backdrop(0.65); title('ACCOUNT', 6);
    panel(20, 26, 180, 120);
    const L = (t, y, col = PAL.white) => drawText(c, t, 26, y, col);
    if (!profile.server) {
      ['NO ACCOUNT SERVER HERE.', 'ACCOUNTS, CLOUD SAVES AND COIN PACKS', 'NEED THE GAME SERVER (node server.js).', '', 'YOU ARE PLAYING AS A GUEST:', 'STORY PROGRESS, COINS AND FIGHTERS', 'SAVE IN THIS BROWSER ONLY.'].forEach((t, k) => L(t, 32 + k * 9, k < 3 ? PAL.fxO : PAL.bone));
    } else if (profile.signedIn) {
      L('SIGNED IN AS', 32, PAL.grey); L(profile.name.toUpperCase(), 41, PAL.fxY); L(profile.p.email.toUpperCase().slice(0, 30), 50, PAL.bone);
      L('QUAY COINS: ' + profile.coins, 64, PAL.meterHi);
      L('STORY: ' + profile.clearedCount() + ' / ' + LEVELS.length + ' LEVELS CLEARED', 73);
      L('FIGHTERS OWNED: ' + (profile.p.owned.length ? profile.p.owned.map((id) => FD[fighterIdx(id)].nick).join(', ') : 'NONE YET'), 82);
      L('PROGRESS FOLLOWS YOU TO ANY DEVICE', 100, PAL.hpG); L('YOU SIGN IN ON.', 109, PAL.hpG);
    } else {
      ['SIGN IN TO KEEP YOUR STORY PROGRESS,', 'QUAY COINS AND FIGHTERS ON YOUR', 'ACCOUNT, AND CONTINUE ON ANY DEVICE.', '', 'SIGNED OUT, YOU PLAY AS A GUEST.', 'GUEST PROGRESS STAYS IN THIS', 'BROWSER AND IS NOT MOVED TO', 'AN ACCOUNT.'].forEach((t, k) => L(t, 32 + k * 9, k < 3 ? PAL.white : PAL.bone));
    }
    panel(208, 26, 100, this.menu.items.length * 10 + 10);
    this.menu.draw(214, 31, 88, 10);
    drawSaveStatus(20, VIEW_H - 22);
  },
};

// ── story menu ──
const StoryMenu = {
  enter() {
    music('select'); stopAmbience();
    const ownedOrBase = () => FD.map((f, i) => i).filter(canUse);
    if (this.fighter === undefined || !canUse(this.fighter)) { const saved = profile.progress.fighter; const i = saved ? fighterIdx(saved) : -1; this.fighter = i >= 0 && canUse(i) ? i : 0; }
    this.menu = new Menu(visible([
      { label: profile.progress.checkpoint ? 'CONTINUE STORY' : 'CAMPAIGN COMPLETE: REPLAY', act: () => this.continue() },
      { label: 'LEVEL SELECT', act: () => go(LevelSelect) },
      { label: 'FIGHTER', value: () => FD[this.fighter].nick, act: (d) => { const list = ownedOrBase(); this.fighter = list[(list.indexOf(this.fighter) + (d || 1) + list.length) % list.length]; } },
      retryItem(),
      { label: profile.signedIn ? 'ACCOUNT' : 'SIGN IN / ACCOUNT', act: () => go(AccountScreen) },
      { label: 'BACK', act: () => go(MainMenu) },
    ]), { back: () => go(MainMenu) });
  },
  continue() {
    const cp = profile.progress.checkpoint;
    if (!cp) { go(LevelSelect); return; }
    const ch = cp.fighter && fighterIdx(cp.fighter) >= 0 && canUse(fighterIdx(cp.fighter)) ? fighterIdx(cp.fighter) : this.fighter;
    go(new StoryRun(cp.level, ch, cp.stage || 0, cp.hp || null));
  },
  update() { this.menu.update(); },
  draw() {
    backdrop(0.6); title('STORY: TIDES OF OLD QUAY', 6);
    panel(16, 26, 150, 92); this.menu.draw(22, 31, 138, 10);
    const cp = profile.progress.checkpoint, lv = cp && levelById(cp.level);
    panel(172, 26, 132, 92);
    drawText(c, 'CHECKPOINT', 178, 31, PAL.grey);
    if (lv) {
      for (const l of wrap(lv.title.toUpperCase(), 24)) drawText(c, l, 178, 40, PAL.fxY);
      drawText(c, 'CHAPTER ' + (lv.chapter + 1) + ': ' + CHAPTERS[lv.chapter], 178, 50, PAL.bone);
      if (lv.fights.length > 1) drawText(c, 'FIGHT ' + ((cp.stage || 0) + 1) + ' OF ' + lv.fights.length, 178, 59, PAL.white);
      if (cp.hp) drawText(c, 'HEALTH ' + Math.round(cp.hp * 100) + '%', 178, 68, PAL.hpG);
    } else drawText(c, 'ALL LEVELS CLEARED!', 178, 40, PAL.hpG);
    drawText(c, 'CLEARED ' + profile.clearedCount() + ' / ' + LEVELS.length, 178, 84, PAL.white);
    drawPortrait(c, FD[this.fighter].id, 268, 80, 'normal', false, 32);
    drawSaveStatus(16, VIEW_H - 40);
    drawTextC(c, 'EVERY LEVEL IS FREE TO PLAY. COINS COME FROM WINNING.', VIEW_W / 2, VIEW_H - 14, PAL.grey);
  },
};

// ── level select ──
const LevelSelect = {
  enter() { music('select'); this.i = this.i ?? Math.max(0, LEVELS.findIndex((l) => !profile.cleared(l.id))); if (this.i < 0) this.i = 0; },
  update() {
    const m = menuInput();
    if (m.up) { this.i = (this.i + LEVELS.length - 1) % LEVELS.length; sfx.menu(); }
    if (m.down) { this.i = (this.i + 1) % LEVELS.length; sfx.menu(); }
    if (m.back) { sfx.back(); go(StoryMenu); return; }
    if (m.ok) {
      const lv = LEVELS[this.i];
      if (!profile.unlocked(lv.id)) { sfx.back(); toast('LOCKED: CLEAR THE LEVEL BEFORE IT FIRST'); return; }
      sfx.ok(); go(new StoryRun(lv.id, StoryMenu.fighter ?? 0, 0, null));
    }
  },
  draw() {
    backdrop(0.65); title('LEVEL SELECT', 4);
    panel(8, 20, 150, LEVELS.length * 11 + 8);
    LEVELS.forEach((lv, k) => {
      const y = 25 + k * 11, sel = k === this.i, open = profile.unlocked(lv.id), done = profile.cleared(lv.id);
      if (sel) { c.fillStyle = PAL.ui2; c.fillRect(10, y - 2, 146, 10); }
      drawText(c, (k + 1 + '.').padEnd(4) + lv.title.toUpperCase().slice(0, 20), 13, y, !open ? PAL.dgrey : sel ? PAL.fxY : PAL.white);
      drawText(c, done ? 'OK' : open ? '' : 'LOCK', 154 - textWidth(done ? 'OK' : 'LOCK'), y, done ? PAL.hpG : PAL.dgrey);
    });
    const lv = LEVELS[this.i], open = profile.unlocked(lv.id), done = profile.progress.cleared[lv.id];
    panel(164, 20, 148, 136);
    drawText(c, 'CHAPTER ' + (lv.chapter + 1) + ': ' + CHAPTERS[lv.chapter], 170, 25, PAL.grey);
    drawText(c, lv.title.toUpperCase(), 170, 34, PAL.fxY);
    drawText(c, STAGES[lv.stage].name, 170, 43, PAL.bone);
    let y = 54; for (const l of wrap('GOAL: ' + lv.objective.toUpperCase(), 33)) { drawText(c, l, 170, y, PAL.white); y += 8; }
    lv.fights.forEach((f, k) => { const i = fighterIdx(f.op); drawPortrait(c, f.op, 170 + k * 36, y + 2, 'normal', true, 32); drawTextC(c, FD[i].nick, 186 + k * 36, y + 36, FD[i].color); });
    y += 48;
    drawText(c, 'DIFFICULTY: ' + ['VERY EASY', 'EASY', 'NORMAL', 'HARD', 'VERY HARD', 'MASTER'][lv.cpu], 170, y, PAL.fxO); y += 9;
    drawText(c, done ? `REPLAY REWARD: ${Math.round(lv.reward * REPLAY_RATE)} QC` : `FIRST CLEAR: ${lv.reward} QC`, 170, y, PAL.meterHi); y += 9;
    drawText(c, !open ? 'LOCKED' : done ? `CLEARED ${done.clears}x · CONFIRM: REPLAY` : 'CONFIRM: PLAY', 170, y, !open ? PAL.dgrey : PAL.hpG);
    drawSaveStatus(8, VIEW_H - 18);
  },
};

// ── story flow: beat → fight(s) with checkpoints → result ──
class StoryRun {
  constructor(levelId, ch, stage = 0, hp = null) { this.lv = levelById(levelId); this.ch = ch; this.stage = stage; this.hp = hp; this.t = 0; this.line = 0; }
  enter() {
    music('select'); stopAmbience(); this.t = 0;
    // record where we are, so Continue Story resumes here (fire and forget; status shows on screen)
    profile.checkpoint(this.lv.id, this.stage, this.hp, FD[this.ch].id).catch(() => {});
    this.showBeat = this.stage === 0;
  }
  update() {
    this.t++;
    const m = menuInput();
    if (m.back) { sfx.back(); go(StoryMenu); return; }
    if (!(m.ok && this.t > 10)) return;
    sfx.ok();
    if (this.showBeat && this.line < this.lv.beat.length - 1) { this.line++; this.t = 0; return; }
    this.fight();
  }
  fight() {
    const lv = this.lv, f = lv.fights[this.stage], op = fighterIdx(f.op), R = lv.rules || {};
    const cfg = { winsNeeded: R.winsNeeded || 2, hpPct: R.hpPct || 100, roundSeconds: R.roundSec || settings.roundSec };
    const maxHp = Math.round(FD[this.ch].hp * (cfg.hpPct / 100));
    const startFrac = this.hp !== null && this.hp !== undefined ? this.hp : R.playerHp || null;
    if (startFrac) cfg.hpStart = [Math.max(1, Math.round(maxHp * startFrac)), null];
    const setup = (s) => { if (R.opMeter) s.p[1].meter = RULES.meterMax; };
    go(new VersusScreen('story', [this.ch, op], lv.stage, () => go(new MatchScreen('story', [this.ch, op], lv.stage, {
      level: lv.cpu, cfg, setup, onEnd: (w, st, meta) => this.ended(w, st, meta),
    }))));
  }
  ended(w, st, meta) {
    const lv = this.lv;
    if (w !== 0) { go(new StoryResult(this, 'lost')); return; }
    if (this.stage < lv.fights.length - 1) {
      // gauntlet: checkpoint before the next fight (health carries if the level says so)
      const hp = lv.rules.carryHp ? Math.max(0.05, st.p[0].hp / st.p[0].maxHp) : null;
      go(new StoryResult(this, 'checkpoint', { hp }));
      return;
    }
    const goal = lv.goal === 'flawless' ? st.wins[1] === 0 : lv.goal === 'superFinish' ? !!meta.superKO : true;
    if (!goal) { go(new StoryResult(this, 'objective')); return; }
    go(new StoryResult(this, 'won'));
  }
  draw() {
    backdrop(0.7);
    const lv = this.lv;
    title('CHAPTER ' + (lv.chapter + 1) + ' · ' + lv.title.toUpperCase(), 6);
    if (this.showBeat) {
      const [who, text] = lv.beat[this.line], i = fighterIdx(who);
      panel(14, 30, 292, 70);
      drawPortrait(c, who, 22, 38, 'normal', false, 32);
      drawText(c, FD[i].name, 60, 36, FD[i].color);
      const shown = Math.floor(this.t * 1.5);
      let k = 0; for (const l of wrap(text.toUpperCase(), 40)) { drawText(c, l.slice(0, Math.max(0, shown - k * 40)), 60, 47 + k * 9, PAL.white); k++; }
      drawText(c, `${this.line + 1}/${lv.beat.length}`, 290 - textWidth(`${this.line + 1}/${lv.beat.length}`), 90, PAL.grey);
    } else {
      panel(14, 30, 292, 70);
      drawTextC(c, 'RESUMING FROM CHECKPOINT', VIEW_W / 2, 40, PAL.hpG);
      drawTextC(c, 'FIGHT ' + (this.stage + 1) + ' OF ' + lv.fights.length + ': ' + FD[fighterIdx(lv.fights[this.stage].op)].name, VIEW_W / 2, 54, PAL.white);
      if (this.hp) drawTextC(c, 'YOUR HEALTH: ' + Math.round(this.hp * 100) + '%', VIEW_W / 2, 66, PAL.hpY);
    }
    panel(14, 106, 292, 34);
    drawText(c, 'OBJECTIVE', 20, 111, PAL.grey);
    let y = 120; for (const l of wrap(lv.objective.toUpperCase(), 46)) { drawText(c, l, 20, y, PAL.fxY); y += 8; }
    drawTextC(c, this.showBeat && this.line < lv.beat.length - 1 ? 'CONFIRM: NEXT LINE · BACK: STORY MENU' : 'CONFIRM: FIGHT · BACK: STORY MENU', VIEW_W / 2, VIEW_H - 12, PAL.white, 1, PAL.ink);
    drawSaveStatus(14, VIEW_H - 32);
  }
}
class StoryResult {
  constructor(run, kind, extra = {}) { this.run = run; this.kind = kind; this.extra = extra; this.reward = null; this.err = ''; }
  enter() {
    music('select'); stopAmbience(); this.t = 0;
    const r = this.run, lv = r.lv;
    if (this.kind === 'checkpoint') {
      this.busy = true;
      profile.checkpoint(lv.id, r.stage + 1, this.extra.hp, FD[r.ch].id).then(() => { this.busy = false; }, (e) => { this.busy = false; this.err = e.message; });
    }
    if (this.kind === 'won') {
      this.busy = true; sfx.victorySting();
      profile.completeLevel(lv.id, FD[r.ch].id).then((res) => { this.reward = res; this.busy = false; }, (e) => { this.busy = false; this.err = e.message; });
    }
    this.build();
    this.unsub = profile.on(() => this.build());
  }
  build() {
    const r = this.run, lv = r.lv, i = levelIndex(lv.id), next = LEVELS[i + 1];
    const items = [];
    const leave = (s) => { if (this.unsub) this.unsub(); go(s); };
    if (this.kind === 'checkpoint') items.push({ label: 'NEXT FIGHT', act: () => leave(new StoryRun(lv.id, r.ch, r.stage + 1, this.extra.hp)) });
    // the next level opens only once the clear is saved (the server unlocks it)
    if (this.kind === 'won' && next && this.reward) items.push({ label: 'NEXT LEVEL', act: () => leave(new StoryRun(next.id, r.ch, 0, null)) });
    if (this.kind === 'won' && !next && this.reward) items.push({ label: 'EPILOGUE', act: () => leave(EpilogueScreen) });
    if (this.kind === 'lost') items.push({ label: r.stage > 0 ? 'RETRY FROM CHECKPOINT' : 'RETRY', act: () => leave(new StoryRun(lv.id, r.ch, r.stage, r.hp)) });
    if (this.kind === 'objective') items.push({ label: 'RETRY LEVEL', act: () => leave(new StoryRun(lv.id, r.ch, 0, null)) });
    if (this.kind === 'won') items.push({ label: 'REPLAY LEVEL', act: () => leave(new StoryRun(lv.id, r.ch, 0, null)) });
    items.push({ label: 'RETRY SAVE', hidden: () => profile.save.state !== 'failed', act: () => { this.busy = true; profile.retry().then((res) => { this.busy = false; this.err = ''; if (this.kind === 'won' && res) this.reward = res; this.build(); toast('SAVED'); }, (e) => { this.busy = false; this.err = e.message; this.build(); }); } },
      { label: 'LEVEL SELECT', act: () => leave(LevelSelect) }, { label: 'STORY MENU', act: () => leave(StoryMenu) });
    const keep = this.menu ? this.menu.i : 0;
    this.menu = new Menu(visible(items)); this.menu.i = Math.min(keep, this.menu.items.length - 1);
  }
  update() { this.t++; if (this.busy) return; this.menu.update(); }
  draw() {
    backdrop(0.7);
    const lv = this.run.lv, k = this.kind;
    const head = { won: 'LEVEL CLEARED!', lost: 'DEFEATED', objective: 'OBJECTIVE NOT MET', checkpoint: 'CHECKPOINT REACHED' }[k];
    drawTextCO(c, head, VIEW_W / 2, 18, k === 'won' || k === 'checkpoint' ? PAL.fxY : PAL.hpR, PAL.ink, 2);
    drawTextC(c, lv.title.toUpperCase(), VIEW_W / 2, 40, PAL.white);
    panel(60, 52, 200, 50);
    if (k === 'won') {
      if (this.busy) drawTextC(c, 'SAVING YOUR PROGRESS...', VIEW_W / 2, 60, PAL.hpY);
      else if (this.reward) {
        drawTextCO(c, '+' + this.reward.coins + ' QUAY COINS', VIEW_W / 2, 58, PAL.meterHi, PAL.ink, 1);
        drawTextC(c, this.reward.first ? 'FIRST CLEAR REWARD' : 'REPLAY REWARD', VIEW_W / 2, 70, PAL.bone);
        drawTextC(c, this.reward.next ? 'NEXT LEVEL UNLOCKED' : 'CAMPAIGN COMPLETE!', VIEW_W / 2, 80, PAL.hpG);
        drawTextC(c, 'BALANCE: ' + profile.coins + ' QC', VIEW_W / 2, 90, PAL.white);
      } else { drawTextC(c, 'NOT SAVED YET', VIEW_W / 2, 58, PAL.hpR); let y = 68; for (const l of wrap((this.err || '').toUpperCase(), 38).slice(0, 2)) { drawTextC(c, l, VIEW_W / 2, y, PAL.bone); y += 9; } drawTextC(c, 'PICK RETRY SAVE WHEN YOU ARE ONLINE', VIEW_W / 2, 88, PAL.fxY); }
    }
    if (k === 'checkpoint') { drawTextC(c, this.busy ? 'SAVING CHECKPOINT...' : profile.save.state === 'failed' ? 'CHECKPOINT NOT SAVED: PICK RETRY SAVE' : 'CHECKPOINT SAVED', VIEW_W / 2, 62, this.err ? PAL.hpR : PAL.hpG); if (this.extra.hp) drawTextC(c, 'HEALTH CARRIED: ' + Math.round(this.extra.hp * 100) + '%', VIEW_W / 2, 74, PAL.hpY); drawTextC(c, 'CONTINUE STORY RESUMES FROM HERE', VIEW_W / 2, 86, PAL.bone); }
    if (k === 'lost') { drawTextC(c, 'NO COINS LOST. TRY AGAIN!', VIEW_W / 2, 64, PAL.white); if (this.run.stage > 0) drawTextC(c, 'YOU KEEP YOUR CHECKPOINT', VIEW_W / 2, 76, PAL.hpG); }
    if (k === 'objective') { drawTextC(c, 'YOU WON, BUT THE GOAL WAS:', VIEW_W / 2, 60, PAL.white); let y = 70; for (const l of wrap(lv.objective.toUpperCase(), 34)) { drawTextC(c, l, VIEW_W / 2, y, PAL.fxY); y += 9; } }
    panel(100, 108, 120, this.menu.items.length * 10 + 8);
    if (!this.busy) this.menu.draw(106, 112, 108, 10);
    drawSaveStatus(8, VIEW_H - 18);
  }
}
const EpilogueScreen = {
  enter() { this.t = 0; music('menu'); },
  update() { this.t++; const m = menuInput(); if (this.t > 60 && (m.ok || m.back)) go(StoryMenu); },
  draw() {
    backdrop(0.75); title('EPILOGUE: THE HARBOUR IS OURS', 6);
    EPILOGUE.forEach(([who, line], k) => {
      if (this.t < k * 60) return;
      const y = 28 + k * 40;
      drawPortrait(c, who, 16, y, 'win', false, 32);
      let j = 0; for (const l of wrap(line.toUpperCase(), 42)) { drawText(c, l, 54, y + 6 + j * 9, PAL.white); j++; }
    });
    if (this.t > 200) drawTextC(c, 'THANKS FOR PLAYING THE STORY · CONFIRM', VIEW_W / 2, VIEW_H - 12, PAL.fxY, 1, PAL.ink);
  },
};

// ── shop: exclusive fighters + coin packs ──
const ShopScreen = {
  enter() { music('select'); stopAmbience(); this.tab = this.tab || 0; this.i = 0; profile.refresh(); },
  items() { return this.tab === 0 ? EXCLUSIVES : COIN_PACKS; },
  update() {
    const m = menuInput();
    if (m.left || m.right) { this.tab = 1 - this.tab; this.i = 0; sfx.menu(); }
    const n = this.items().length;
    if (m.up) { this.i = (this.i + n - 1) % n; sfx.menu(); }
    if (m.down) { this.i = (this.i + 1) % n; sfx.menu(); }
    if (m.back) { sfx.back(); go(MainMenu); return; }
    if (m.ok) { sfx.ok(); this.tab === 0 ? this.buyFighter(EXCLUSIVES[this.i]) : this.buyPack(COIN_PACKS[this.i]); }
  },
  buyFighter(ex) {
    const f = FD[fighterIdx(ex.id)];
    if (profile.owns(ex.id)) { screen = new Notice(this, [f.name + ' IS ALREADY YOURS', 'PICK THEM ON ANY CHARACTER SELECT SCREEN.']); return; }
    if (profile.coins < ex.price) { screen = new Notice(this, ['NOT ENOUGH QUAY COINS', `${f.name} COSTS ${ex.price} QC. YOU HAVE ${profile.coins}.`, 'EARN COINS IN STORY MODE, OR GET A PACK.']); return; }
    screen = new Confirm(this, [`UNLOCK ${f.name}?`, `SPEND ${ex.price} QUAY COINS`, `BALANCE AFTER: ${profile.coins - ex.price} QC`], () => {
      profile.buy(ex.id).then(() => { screen = new Notice(this, [`${f.name} UNLOCKED!`, 'FIND THEM ON THE CHARACTER SELECT SCREEN.']); sfx.victorySting(); },
        (e) => { screen = new Notice(this, ['PURCHASE NOT COMPLETED', e.message.toUpperCase().slice(0, 44), 'NO COINS WERE SPENT.']); });
    }, { yes: 'BUY', no: 'CANCEL' });
  },
  buyPack(pk) {
    if (!profile.server) { screen = new Notice(this, ['COIN PACKS NEED THE GAME SERVER', 'RUN node server.js (SEE README).', 'STORY COINS STILL WORK AS A GUEST.']); return; }
    if (!profile.signedIn) { screen = new Confirm(this, ['SIGN IN TO BUY COIN PACKS', 'COINS ARE ADDED TO YOUR ACCOUNT.'], () => openAccountForm('signin', { profile, input }), { yes: 'SIGN IN', no: 'BACK' }); return; }
    if (profile.server.payments === 'off') { screen = new Notice(this, ['COIN PACKS ARE UNAVAILABLE RIGHT NOW']); return; }
    const test = profile.server.payments === 'test';
    screen = new Confirm(this, [`${pk.name.toUpperCase()}: ${pk.coins} QUAY COINS`, `PRICE: ${formatPrice(pk.amount, pk.currency)}${test ? ' (TEST MODE, NO REAL MONEY)' : ''}`, 'YOU WILL GO TO A SECURE CHECKOUT PAGE.', 'COINS ARE ADDED AFTER PAYMENT IS CONFIRMED.'], () => {
      screen = new Notice(this, ['OPENING CHECKOUT...']);
      api.checkout(pk.id).then((r) => { location.href = r.url; }, (e) => { screen = new Notice(this, ['COULD NOT START CHECKOUT', e.message.toUpperCase().slice(0, 44), 'YOU WERE NOT CHARGED.']); });
    }, { yes: 'CHECKOUT', no: 'CANCEL' });
  },
  draw() {
    backdrop(0.7); title('QUAY COIN SHOP', 4);
    ['EXCLUSIVE FIGHTERS', 'COIN PACKS'].forEach((t, k) => { const x = k === 0 ? 70 : 200; drawTextC(c, (this.tab === k ? '> ' : '') + t, x, 18, this.tab === k ? PAL.fxY : PAL.grey); });
    drawText(c, 'BALANCE: ' + profile.coins + ' QC', 8, 28, PAL.meterHi);
    if (this.tab === 0) {
      EXCLUSIVES.forEach((ex, k) => {
        const i = fighterIdx(ex.id), f = FD[i], b = BIOS[i], x = 8 + k * 156, y = 38, sel = k === this.i, own = profile.owns(ex.id);
        panel(x, y, 150, 118, sel ? PAL.ui2 : PAL.ui1); if (sel) selFrame(x, y, 150, 118);
        drawPortrait(c, f.id, x + 4, y + 4, own ? 'win' : 'normal', false, 32);
        drawText(c, f.name, x + 40, y + 6, f.color); drawText(c, b.job, x + 40, y + 15, PAL.bone); drawText(c, 'HP ' + f.hp + ' · ' + b.style.slice(0, 18), x + 40, y + 24, PAL.grey);
        let yy = y + 40;
        for (const l of wrap('POWER: ' + f.moves.sp.name.toUpperCase() + ' - ' + b.plan.toUpperCase(), 34).slice(0, 3)) { drawText(c, l, x + 4, yy, PAL.hpG); yy += 8; }
        drawText(c, 'ALSO: ' + f.moves.spF.name.toUpperCase() + ', ' + f.moves.spD.name.toUpperCase(), x + 4, yy + 1, PAL.white); yy += 9;
        drawText(c, 'SUPER: ' + f.moves.su.name.toUpperCase(), x + 4, yy + 1, PAL.meterHi);
        drawTextCO(c, own ? 'OWNED' : ex.price + ' QC', x + 75, y + 104, own ? PAL.hpG : PAL.fxY, PAL.ink, 1);
      });
    } else {
      const test = profile.server && profile.server.payments === 'test';
      COIN_PACKS.forEach((pk, k) => {
        const y = 40 + k * 34, sel = k === this.i;
        panel(40, y, 240, 30, sel ? PAL.ui2 : PAL.ui1); if (sel) selFrame(40, y, 240, 30);
        drawText(c, pk.name.toUpperCase(), 48, y + 5, PAL.white);
        drawText(c, pk.coins + ' QUAY COINS', 48, y + 16, PAL.meterHi);
        drawTextCO(c, formatPrice(pk.amount, pk.currency), 248, y + 9, PAL.fxY, PAL.ink, 1);
      });
      drawTextC(c, !profile.server ? 'COIN PACKS NEED THE GAME SERVER' : !profile.signedIn ? 'SIGN IN TO BUY COIN PACKS' : test ? 'TEST MODE: NO REAL MONEY IS CHARGED' : 'PAYMENTS ARE SECURE HOSTED CHECKOUT', VIEW_W / 2, 146, test ? PAL.fxO : PAL.bone);
      drawTextC(c, 'PACKS ARE OPTIONAL. EVERY STORY LEVEL IS FREE.', VIEW_W / 2, 155, PAL.grey);
    }
    drawSaveStatus(8, VIEW_H - 18);
    drawTextC(c, 'LEFT/RIGHT: TAB · CONFIRM: BUY · BACK: MENU', 220, VIEW_H - 18, PAL.grey);
  },
};
// returning from the hosted checkout (?checkout=success|cancel|failed&order=...)
class CheckoutResult {
  constructor(kind, order) { this.kind = kind; this.order = order; this.state = 'checking'; this.info = null; this.msg = ''; }
  enter() { music('menu'); this.t = 0; this.run(); }
  async run() {
    await profile.ready;
    if (!profile.signedIn) { this.state = 'signed_out'; return; }
    try {
      if (this.kind === 'cancel') { const r = await api.cancelOrder(this.order); this.info = { status: r.status, balance: r.balance }; }
      else {
        // the server credits coins only after it verifies the payment notification; poll for it
        for (let k = 0; k < 20; k++) { const r = await api.order(this.order); this.info = { ...r.order, balance: r.balance }; if (r.order.status !== 'pending' && r.order.status !== 'processing') break; await new Promise((res) => setTimeout(res, 1000)); }
      }
      await profile.refresh();
      this.state = 'done';
    } catch (e) { this.state = 'error'; this.msg = e.message; }
  }
  update() { this.t++; const m = menuInput(); if (this.state !== 'checking' && (m.ok || m.back)) { sfx.ok(); go(ShopScreen); } }
  draw() {
    backdrop(0.75); title('CHECKOUT', 6);
    panel(30, 40, 260, 90);
    const L = (t, y, col) => drawTextC(c, t, VIEW_W / 2, y, col);
    const i = this.info;
    if (this.state === 'checking') L(this.kind === 'cancel' ? 'CANCELLING...' : 'CONFIRMING YOUR PAYMENT...', 70, PAL.hpY);
    else if (this.state === 'signed_out') { L('SIGN IN TO SEE THIS ORDER', 62, PAL.fxO); L('YOUR COINS ARE SAFE ON YOUR ACCOUNT', 76, PAL.bone); }
    else if (this.state === 'error') { L('COULD NOT CHECK THE ORDER', 62, PAL.hpR); L(this.msg.toUpperCase().slice(0, 40), 76, PAL.bone); }
    else if (i && i.status === 'paid') { drawTextCO(c, 'PAYMENT SUCCESSFUL', VIEW_W / 2, 52, PAL.hpG, PAL.ink, 1); L('+' + i.coins + ' QUAY COINS ADDED', 70, PAL.meterHi); L('NEW BALANCE: ' + i.balance + ' QC', 82, PAL.white); L('PAID ' + i.price + ' (TEST MODE)', 96, PAL.grey); }
    else if (i && i.status === 'canceled') { drawTextCO(c, 'PAYMENT CANCELED', VIEW_W / 2, 52, PAL.fxO, PAL.ink, 1); L('NO MONEY WAS TAKEN.', 70, PAL.white); L('BALANCE UNCHANGED: ' + i.balance + ' QC', 82, PAL.white); }
    else if (i && i.status === 'failed') { drawTextCO(c, 'PAYMENT FAILED', VIEW_W / 2, 52, PAL.hpR, PAL.ink, 1); L('YOUR PAYMENT DID NOT GO THROUGH.', 70, PAL.white); L('YOU WERE NOT CHARGED. BALANCE: ' + i.balance + ' QC', 82, PAL.white); }
    else if (i) { drawTextCO(c, 'PAYMENT PENDING', VIEW_W / 2, 52, PAL.hpY, PAL.ink, 1); L('WE HAVE NOT HEARD BACK FROM THE PAYMENT', 70, PAL.white); L('PROVIDER YET. COINS ARRIVE WHEN IT CONFIRMS.', 80, PAL.white); }
    if (this.state !== 'checking') L('CONFIRM: BACK TO THE SHOP', 120, PAL.grey);
  }
}

// ── practice submenu (keeps the main menu short) ──
const PracticeMenu = {
  enter() { music('menu'); this.menu = this.menu || new Menu([
    { label: 'TRAINING', act: () => go(new SelectScreen('training')) },
    { label: 'COMBO TRIALS', act: () => go(new SelectScreen('trials')) },
    { label: 'TUTORIAL', act: () => go(new SelectScreen('tutorial')) },
    { label: 'MOVE LIST', act: () => { MoveListScreen.ret = null; go(MoveListScreen); } },
    { label: 'BACK', act: () => go(MainMenu) },
  ], { back: () => go(MainMenu) }); },
  update() { this.menu.update(); },
  draw() { backdrop(); title('PRACTICE', 8); panel(100, 40, 120, 60); this.menu.draw(108, 46, 104, 10); },
};

// ── main loop ───────────────────────────────────────────────────────────────
// The fixed 60 Hz simulation is driven by a timer, independent of rendering:
// browsers throttle requestAnimationFrame for occluded windows, and a stalled
// sim would also stall an online opponent. Rendering stays on rAF.
let last = performance.now(), acc = 0;
const STEP = 1000 / 60;
function tick() {
  const now = performance.now();
  acc += Math.min(250, now - last); last = now;
  let steps = 0;
  while (acc >= STEP && steps < 8) {
    input.poll();
    if (!G.modal) screen.update(); // HTML overlays (account forms) pause the game screen underneath
    G.frame++;
    acc -= STEP; steps++;
    if (G.toast && --G.toast.t <= 0) G.toast = null;
  }
}
setInterval(tick, 4);
function loop() {
  tick();
  if (window.__qcHold) { requestAnimationFrame(loop); return; }
  screen.draw();
  if (G.toast) { const w = textWidth(G.toast.msg) + 10; panel(VIEW_W / 2 - w / 2, 4, w, 11); drawTextC(c, G.toast.msg, VIEW_W / 2, 7, PAL.white); }
  out.fillStyle = '#000'; out.fillRect(0, 0, canvas.width, canvas.height);
  out.drawImage(buf, 0, 0, VIEW_W * scale, VIEW_H * scale);
  requestAnimationFrame(loop);
}
const unlock = () => { initAudio(); saveSettings(); if (screen === TitleScreen) music('menu'); };
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock, { once: true });
addEventListener('gamepadconnected', () => initAudio());
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !params.has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});

// test hooks (tools/dual.html and automated checks)
window.__qc = { get screen() { return screen; }, get room() { return activeRoom; }, settings, go, input, view, screens: { MainMenu, OnlineMenu, ControlsScreen },
  render() { screen.draw(); out.drawImage(buf, 0, 0, VIEW_W * scale, VIEW_H * scale); } };

if (params.has('autohost')) { go(MainMenu); go(new ConnectScreen('host')); }
else if (params.has('join')) { go(MainMenu); go(new ConnectScreen('guest', cleanCode(params.get('join')))); }
else if (['local', 'training', 'cpu'].includes(params.get('mode'))) {
  const ch = (params.get('chars') || '0,1').split(',').map((v) => Math.max(0, Math.min(N - 1, Number(v) || 0)));
  go(new MatchScreen(params.get('mode'), ch, Number(params.get('stage') || 0)));
} else if (params.has('reset')) {
  const token = params.get('reset'); history.replaceState(null, '', location.pathname);
  go(MainMenu); go(AccountScreen);
  profile.ready.then(() => openAccountForm('reset', { profile, input, token, done: (r) => { if (r) toast('PASSWORD CHANGED. YOU ARE SIGNED IN.', 200); } }));
} else if (params.has('checkout') && params.has('order')) {
  const kind = params.get('checkout'), order = params.get('order'); history.replaceState(null, '', location.pathname);
  go(MainMenu); go(new CheckoutResult(['success', 'cancel', 'failed'].includes(kind) ? kind : 'failed', order));
} else go(TitleScreen);
requestAnimationFrame(loop);
