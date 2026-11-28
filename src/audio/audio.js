// All music and effects are synthesised at runtime with Web Audio (chip-style
// pulse, triangle and noise voices). Voice clips are pre-rendered WAVs in
// assets/voice. Nothing here runs inside the simulation: the FX layer
// triggers sounds from de-duplicated events, so rollback cannot replay them.
import { TRACKS, CHORDS } from './tracks.js';

let ctx = null, master, musicBus, duckBus, sfxBus, voiceBus, ambBus, noiseBuf, pulse12, pulse25, pulse50;
const settings = { music: 0.6, musicMute: false, sfx: 0.8, voice: 0.9 };
const D = { duck: 0 };

export function audioReady() { return !!ctx; }
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  duckBus = ctx.createGain(); duckBus.connect(master);
  musicBus = ctx.createGain(); musicBus.connect(duckBus);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  ambBus = ctx.createGain(); ambBus.connect(sfxBus);
  voiceBus = ctx.createGain(); voiceBus.connect(master);
  applyVolumes();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); let x = 1;
  for (let i = 0; i < d.length; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; d[i] = ((x >>> 0) / 4294967296) * 2 - 1; }
  pulse12 = pulseWave(0.125); pulse25 = pulseWave(0.25); pulse50 = pulseWave(0.5);
  loadSamples();
  if (pending.track) playTrack(pending.track);
  if (pending.amb !== null) startAmbience(pending.amb);
}
export function setVolumes(v) { Object.assign(settings, v); applyVolumes(); }
function applyVolumes() {
  if (!ctx) return;
  musicBus.gain.value = settings.musicMute ? 0 : settings.music * 0.5;
  sfxBus.gain.value = settings.sfx * 0.9;
  voiceBus.gain.value = settings.voice * 1.1;
  ambBus.gain.value = 0.55;
}
function pulseWave(duty) {
  const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ctx.createPeriodicWave(re, im);
}
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function tone({ type = 'square', wave = null, f0, f1 = f0, t = 0, dur = 0.1, vol = 0.3, bus = sfxBus, attack = 0.002, at = null, lp = 0, detune = 0 }) {
  if (!ctx) return;
  const now = at !== null ? at : ctx.currentTime + t;
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (wave) o.setPeriodicWave(wave); else o.type = type;
  if (detune) o.detune.value = detune;
  o.frequency.setValueAtTime(f0, now);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; fl.Q.value = 0.7; o.connect(fl); fl.connect(g); } else o.connect(g);
  g.connect(bus); o.start(now); o.stop(now + dur + 0.02);
}
function noise({ t = 0, dur = 0.1, vol = 0.3, hp = 0, lp = 20000, bus = sfxBus, sweep = 0, at = null, bp = 0, q = 1 }) {
  if (!ctx) return;
  const now = at !== null ? at : ctx.currentTime + t;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f1 = ctx.createBiquadFilter(); f1.type = bp ? 'bandpass' : 'highpass'; f1.frequency.value = bp || hp; f1.Q.value = q;
  const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(lp, now);
  if (sweep) f2.frequency.exponentialRampToValueAtTime(Math.max(60, lp * sweep), now + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  s.connect(f1); f1.connect(f2); f2.connect(g); g.connect(bus);
  s.start(now, Math.random()); s.stop(now + dur + 0.02);
}

// ── ducking (music dips under announcer calls and Super shouts) ─────────────
export function duck(seconds = 1.2, depth = 0.3) {
  if (!ctx) return;
  const g = duckBus.gain, now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(depth, now + 0.06);
  g.setValueAtTime(depth, now + seconds);
  g.linearRampToValueAtTime(1, now + seconds + 0.35);
  D.duck = now + seconds;
}

// ── recorded samples (optional CC0 packs imported with tools/import-audio.mjs) ──
const samples = {}; // slot → [AudioBuffer]
let sampleManifest = null;
export async function loadSamples() {
  if (sampleManifest) return;
  try { const r = await fetch('assets/sfx/manifest.json'); sampleManifest = r.ok ? await r.json() : { slots: {} }; } catch { sampleManifest = { slots: {} }; }
  for (const [slot, list] of Object.entries(sampleManifest.slots || {})) {
    samples[slot] = [];
    for (const file of list) fetch('assets/sfx/' + file).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).then((b) => samples[slot].push(b)).catch(() => {});
  }
}
export function hasSample(slot) { return !!(samples[slot] && samples[slot].length); }
// plays a random variant of a recorded slot; returns false if none is loaded
function sample(slot, vol = 1, bus = sfxBus, rate = 1) {
  const list = samples[slot];
  if (!ctx || !list || !list.length) return false;
  const s = ctx.createBufferSource(); s.buffer = list[(Math.random() * list.length) | 0];
  s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(bus); s.start();
  return s.buffer.duration;
}

// ── effects ─────────────────────────────────────────────────────────────────
export const sfx = {
  whoosh(heavy) { if (sample('whoosh', heavy ? 0.8 : 0.5, sfxBus, heavy ? 0.85 : 1.1)) return; noise({ dur: heavy ? 0.16 : 0.09, vol: heavy ? 0.18 : 0.1, hp: 800, lp: heavy ? 3000 : 5000, sweep: 0.4 }); },
  hit(str) {
    const big = str >= 2;
    if (sample(big ? 'hitHeavy' : 'hitLight', big ? 1 : 0.8)) { if (str >= 3) tone({ type: 'triangle', f0: 90, f1: 30, dur: 0.6, vol: 0.5 }); return; }
    tone({ type: 'square', f0: big ? 180 : 260, f1: 50, dur: big ? 0.22 : 0.12, vol: big ? 0.5 : 0.35 });
    noise({ dur: big ? 0.2 : 0.09, vol: big ? 0.45 : 0.3, hp: 300, lp: 6000, sweep: 0.2 });
    if (str >= 3) { tone({ type: 'triangle', f0: 90, f1: 30, dur: 0.6, vol: 0.6 }); noise({ t: 0.03, dur: 0.5, vol: 0.3, lp: 1200, sweep: 0.3 }); }
  },
  block(str) { if (sample('block', str ? 0.9 : 0.6)) return; tone({ wave: pulse25, f0: str ? 900 : 1300, f1: 600, dur: 0.06, vol: 0.18 }); noise({ dur: 0.05, vol: 0.18, hp: 2500 }); },
  jump() { tone({ wave: pulse25, f0: 300, f1: 600, dur: 0.08, vol: 0.08 }); },
  land(h) { if (sample('land', h ? 0.7 : 0.4)) return; noise({ dur: h ? 0.12 : 0.05, vol: h ? 0.2 : 0.12, lp: 900 }); },
  dash() { noise({ dur: 0.12, vol: 0.12, hp: 400, lp: 2500, sweep: 0.5 }); },
  grab(big) { tone({ wave: pulse25, f0: big ? 160 : 220, f1: big ? 90 : 160, dur: big ? 0.18 : 0.08, vol: 0.22 }); },
  tech() { tone({ wave: pulse12, f0: 1400, dur: 0.05, vol: 0.18 }); tone({ wave: pulse12, f0: 1800, t: 0.05, dur: 0.08, vol: 0.18 }); },
  proj(k) {
    if (k === 'pulse') { tone({ type: 'sine', f0: 140, f1: 80, dur: 0.3, vol: 0.4 }); tone({ wave: pulse50, f0: 280, f1: 160, dur: 0.2, vol: 0.08 }); }
    else if (k === 'beam' || k === 'lighthouse') { tone({ type: 'triangle', f0: 880, f1: 1320, dur: 0.25, vol: 0.12 }); tone({ wave: pulse12, f0: 1760, dur: 0.08, vol: 0.05 }); }
    else if (k === 'flare') { noise({ dur: 0.25, vol: 0.18, hp: 2500, sweep: 0.5 }); tone({ wave: pulse25, f0: 400, f1: 1400, dur: 0.2, vol: 0.08 }); }
    else if (k === 'purse') { for (let i = 0; i < 3; i++) tone({ wave: pulse12, f0: 2200 + i * 300, t: i * 0.04, dur: 0.03, vol: 0.08 }); }
    else if (k === 'pepper') { tone({ wave: pulse25, f0: 700, f1: 1200, dur: 0.12, vol: 0.12 }); }
    else { tone({ wave: pulse12, f0: 500, f1: 900, dur: 0.1, vol: 0.12 }); noise({ dur: 0.08, vol: 0.08, hp: 1500 }); }
  },
  counter() { tone({ wave: pulse25, f0: 1200, dur: 0.05, vol: 0.2 }); tone({ wave: pulse25, f0: 1600, t: 0.05, dur: 0.05, vol: 0.2 }); this.hit(2); },
  thud(big) { if (sample('thud', big ? 1 : 0.7)) return; tone({ type: 'triangle', f0: 120, f1: 40, dur: big ? 0.4 : 0.2, vol: 0.4 }); noise({ dur: 0.15, vol: 0.2, lp: 600 }); },
  clash() { tone({ wave: pulse12, f0: 2000, f1: 800, dur: 0.12, vol: 0.2 }); },
  // power cues — each power has its own timbre so it reads by ear
  impact() { tone({ type: 'triangle', f0: 70, f1: 40, dur: 0.35, vol: 0.6 }); noise({ dur: 0.3, vol: 0.35, lp: 1600, sweep: 0.2 }); },
  wind() { noise({ dur: 0.35, vol: 0.22, bp: 900, q: 0.7, lp: 6000, sweep: 2 }); },
  node() { tone({ wave: pulse12, f0: 1800, dur: 0.04, vol: 0.12 }); tone({ wave: pulse12, f0: 2400, t: 0.05, dur: 0.04, vol: 0.12 }); },
  zap() { if (sample('zap', 0.45, sfxBus, 1.3)) return; noise({ dur: 0.14, vol: 0.2, hp: 3000 }); tone({ type: 'sawtooth', f0: 110, dur: 0.14, vol: 0.12 }); },
  detonate() { noise({ dur: 0.4, vol: 0.4, hp: 1500 }); tone({ type: 'sawtooth', f0: 80, f1: 40, dur: 0.4, vol: 0.25 }); },
  barrier() { tone({ type: 'triangle', f0: 160, dur: 0.12, vol: 0.35 }); noise({ dur: 0.08, vol: 0.2, lp: 1200 }); },
  plank(brk) { if (sample(brk ? 'woodBreak' : 'wood', 0.9)) return; tone({ type: 'square', f0: brk ? 200 : 320, f1: 120, dur: brk ? 0.25 : 0.08, vol: 0.2 }); noise({ dur: brk ? 0.3 : 0.06, vol: 0.25, bp: 900, q: 2 }); },
  seed() { tone({ wave: pulse25, f0: 900, f1: 1300, dur: 0.06, vol: 0.1 }); },
  sprout() { tone({ wave: pulse25, f0: 500, f1: 1000, dur: 0.18, vol: 0.12 }); },
  snare() { noise({ dur: 0.25, vol: 0.3, bp: 600, q: 1.5 }); tone({ wave: pulse25, f0: 300, f1: 200, dur: 0.2, vol: 0.15 }); },
  // Super startup cue: rising sweep + chord stab (same shape for everyone, timbre per fighter)
  superCue(ch = 0) {
    const roots = [55, 59, 62, 57, 50, 64][ch] || 55;
    noise({ dur: 0.6, vol: 0.25, hp: 400, lp: 2000, sweep: 4 });
    [0, 4, 7, 12].forEach((iv, i) => tone({ wave: i % 2 ? pulse25 : pulse12, f0: mtof(roots + 12 + iv), t: 0.05 + i * 0.05, dur: 0.5, vol: 0.13 }));
    tone({ type: 'triangle', f0: mtof(roots - 12), t: 0.05, dur: 0.6, vol: 0.4 });
  },
  menu() { if (sample('menuMove', 0.5)) return; tone({ wave: pulse25, f0: 880, dur: 0.04, vol: 0.1 }); },
  ok() { if (sample('menuOk', 0.6)) return; tone({ wave: pulse25, f0: 660, dur: 0.05, vol: 0.12 }); tone({ wave: pulse25, f0: 990, t: 0.05, dur: 0.07, vol: 0.12 }); },
  back() { if (sample('menuBack', 0.6)) return; tone({ wave: pulse25, f0: 440, f1: 330, dur: 0.08, vol: 0.1 }); },
  bell(n = 0) { tone({ type: 'triangle', f0: mtof(84 + n), dur: 0.25, vol: 0.2 }); tone({ type: 'triangle', f0: mtof(91 + n), t: 0.12, dur: 0.35, vol: 0.18 }); },
  round() { [72, 76, 79].forEach((m, i) => tone({ wave: pulse25, f0: mtof(m), t: i * 0.08, dur: 0.12, vol: 0.15 })); },
  fight() { [79, 84].forEach((m, i) => tone({ wave: pulse25, f0: mtof(m), t: i * 0.06, dur: 0.25, vol: 0.2 })); noise({ dur: 0.4, vol: 0.12, hp: 1000, lp: 6000, sweep: 0.3 }); },
  // stingers (play over ducked music)
  koSting() { duck(1.6, 0.15); [84, 79, 76, 72, 67, 60].forEach((m, i) => tone({ wave: pulse25, f0: mtof(m), t: i * 0.09, dur: 0.2, vol: 0.18, bus: sfxBus })); tone({ type: 'triangle', f0: mtof(36), t: 0.5, dur: 0.8, vol: 0.4 }); },
  victorySting() { duck(2.4, 0.1); [67, 71, 74, 79, 74, 79, 83].forEach((m, i) => tone({ wave: pulse25, f0: mtof(m), t: i * 0.12, dur: i === 6 ? 0.7 : 0.18, vol: 0.16 })); [55, 59, 62].forEach((m) => tone({ type: 'triangle', f0: mtof(m), t: 0.72, dur: 0.9, vol: 0.18 })); },
  crowd(v) { noise({ dur: 0.9, vol: 0.06 + v * 0.12, hp: 500, lp: 2200, sweep: 0.6 }); },
  horn() { tone({ wave: pulse50, f0: 330, dur: 0.25, vol: 0.06, bus: ambBus }); tone({ wave: pulse50, f0: 392, dur: 0.25, vol: 0.05, bus: ambBus }); },
};

// ── music sequencer ─────────────────────────────────────────────────────────
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const parseNote = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); return m ? NOTE[m[1]] + (Number(m[2]) + 1) * 12 : null; };
function compile(tr) {
  const steps = tr.steps || 16;
  const mel = (tr.melody || []).map((bar) => {
    const toks = bar.trim().split(/\s+/), out = [];
    toks.forEach((tk, i) => { const n = parseNote(tk); if (n !== null) { let len = 1; while (toks[i + len] === '-') len++; out.push([i, n, len]); } });
    return out;
  });
  const blank = '.'.repeat(steps);
  const pat = (s) => (s || blank).split('').map((c) => (c === 'x' ? 2 : c === 'o' ? 1 : 0));
  const raw = (s) => (s || blank).split('');
  return { ...tr, steps, mel, kick: pat(tr.kick), snare: pat(tr.snare), hat: pat(tr.hat), bell: pat(tr.bell), conga: pat(tr.conga), arpP: pat(tr.arp), stab: pat(tr.stab),
    gong: raw(tr.gong), shaker: pat(tr.shaker), drum: raw(tr.drum), talk: raw(tr.talk), guitar: raw(tr.guitar), horn: pat(tr.horn),
    clap: pat(tr.clap), rim: pat(tr.rim), keys: pat(tr.keys), log: tr.log || null };
}
const COMPILED = Object.fromEntries(Object.entries(TRACKS).map(([k, v]) => [k, compile(v)]));
let seq = null; // { id, tr, gain, step, next }
let layers = { final: false };
let schedTimer = null;
const pending = { track: null, amb: null };
export function currentTrack() { return seq ? seq.id : null; }
export function trackInfo(id) { const t = TRACKS[id || (seq && seq.id)]; return t ? { title: t.title, style: t.style || '' } : null; }
export function setLayer(name, on) { layers[name] = on; }
// ── recorded music (optional): real tracks listed in assets/music/manifest.json ──
// { "tracks": { "quay": { "file": "lantern.mp3", "vol": 0.8, "title": "...", "credit": "...", "license": "..." } } }
// A recorded track replaces the synthesised one for that screen/arena; anything
// not listed keeps the built-in afrobeats sequencer.
let musicManifest = null;
const recorded = {}; // id → Promise<AudioBuffer|null>
async function loadMusicManifest() {
  if (musicManifest) return musicManifest;
  try { const r = await fetch('assets/music/manifest.json'); musicManifest = r.ok ? await r.json() : { tracks: {} }; } catch { musicManifest = { tracks: {} }; }
  return musicManifest;
}
function recordedBuffer(id) {
  if (!recorded[id]) recorded[id] = loadMusicManifest().then((m) => {
    const e = m.tracks && m.tracks[id];
    if (!e || !e.file) return null;
    return fetch('assets/music/' + e.file).then((r) => (r.ok ? r.arrayBuffer() : null)).then((ab) => (ab ? ctx.decodeAudioData(ab) : null)).catch(() => null);
  });
  return recorded[id];
}
export function recordedInfo(id) { const e = musicManifest && musicManifest.tracks && musicManifest.tracks[id]; return e || null; }
function fadeOut(g, now) { g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0.0001, now + 0.6); setTimeout(() => g.disconnect(), 900); }
export function playTrack(id) {
  pending.track = id;
  if (!ctx) return;
  if (seq && seq.id === id) return;
  const tr = COMPILED[id];
  if (!tr) return;
  const now = ctx.currentTime;
  if (seq) { fadeOut(seq.gain, now); if (seq.src) try { seq.src.stop(now + 0.7); } catch {} }
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(1, now + 0.25); g.connect(musicBus);
  const mine = seq = { id, tr, gain: g, step: 0, next: now + 0.08, src: null };
  if (!schedTimer) schedTimer = setInterval(schedule, 30);
  // swap to the real recording once it has loaded, if this track is still playing
  recordedBuffer(id).then((buf) => {
    if (!buf || seq !== mine) return;
    const t = ctx.currentTime, e = recordedInfo(id) || {};
    fadeOut(mine.gain, t);
    const rg = ctx.createGain(); rg.gain.setValueAtTime(0.0001, t); rg.gain.linearRampToValueAtTime(e.vol ?? 0.8, t + 0.8); rg.connect(musicBus);
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    if (e.loopStart) src.loopStart = e.loopStart; if (e.loopEnd) src.loopEnd = e.loopEnd;
    src.connect(rg); src.start(t);
    mine.gain = rg; mine.src = src; mine.tr = null; // the sequencer stops for this track
  });
}
export function stopMusic() { if (seq && ctx) { const g = seq.gain; g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.3); setTimeout(() => g.disconnect(), 500); if (seq.src) try { seq.src.stop(ctx.currentTime + 0.4); } catch {} } seq = null; pending.track = null; }

// ── West African percussion & guitar voices (all synthesised) ──────────────
// gankogui-style double bell: 'x' high bell, 'o' low bell (metallic: square + inharmonic partial)
function gongHit(at, hi, bus) {
  const f = hi ? 1040 : 760;
  tone({ type: 'square', f0: f, at, dur: 0.11, vol: 0.022, bus });
  tone({ type: 'sine', f0: f * 2.76, at, dur: 0.07, vol: 0.02, bus });
  tone({ type: 'sine', f0: f * 0.5, at, dur: 0.14, vol: 0.02, bus });
}
// shekere / axatse: beaded gourd shaker
function shake(at, acc, bus) { noise({ at, dur: acc ? 0.07 : 0.04, vol: acc ? 0.05 : 0.025, bp: 5600, q: 0.9, bus }); }
// djembe / kpanlogo drum: b = bass, t = open tone, s = slap
function drumHit(at, k, bus) {
  if (k === 'b') { tone({ type: 'sine', f0: 105, f1: 62, at, dur: 0.2, vol: 0.32, bus }); noise({ at, dur: 0.03, vol: 0.04, lp: 900, bus }); }
  else if (k === 't') { tone({ type: 'sine', f0: 300, f1: 235, at, dur: 0.11, vol: 0.15, bus }); noise({ at, dur: 0.025, vol: 0.04, bp: 1400, q: 1, bus }); }
  else if (k === 's') { noise({ at, dur: 0.06, vol: 0.12, bp: 2600, q: 1.4, bus }); tone({ type: 'triangle', f0: 520, f1: 380, at, dur: 0.05, vol: 0.06, bus }); }
}
// talking drum (dondo / dundun): pitch glides — u rise, d fall, U big rise, x flat
function talkHit(at, k, spb, bus) {
  const g = { u: [150, 240], d: [240, 140], U: [120, 300], x: [180, 180] }[k];
  if (!g) return;
  tone({ type: 'triangle', f0: g[0], f1: g[1], at, dur: Math.max(0.12, spb * 1.6), vol: 0.2, bus, attack: 0.004 });
  tone({ type: 'sine', f0: g[0] * 2, f1: g[1] * 2, at, dur: 0.06, vol: 0.04, bus });
}
// palm-wine / highlife guitar pluck: bright attack, quick decay
function pluck(at, midi, dur, vol, bus) {
  tone({ type: 'triangle', f0: mtof(midi), at, dur, vol, bus, attack: 0.002 });
  tone({ wave: pulse12, f0: mtof(midi), at, dur: Math.min(dur, 0.09), vol: vol * 0.45, bus, attack: 0.002 });
}
// balafon / gyil: wooden bar with a buzz
function gyil(at, midi, bus) {
  tone({ type: 'triangle', f0: mtof(midi), at, dur: 0.2, vol: 0.085, bus, attack: 0.002 });
  tone({ type: 'sine', f0: mtof(midi + 12), at, dur: 0.08, vol: 0.03, bus });
  noise({ at, dur: 0.03, vol: 0.015, bp: mtof(midi) * 3, q: 4, bus });
}
// ── afrobeats voices ──
// clap: layered noise bursts; rim: woody click; log drum: pitched, punchy, decaying (amapiano style)
function clapHit(at, acc, bus) { for (let i = 0; i < 3; i++) noise({ at: at + i * 0.011, dur: i === 2 ? 0.12 : 0.02, vol: (acc ? 0.13 : 0.07) * (i === 2 ? 1 : 0.7), bp: 1500, q: 0.9, bus }); }
function rimHit(at, acc, bus) { tone({ type: 'triangle', f0: 1650, f1: 1200, at, dur: 0.035, vol: acc ? 0.07 : 0.04, bus }); noise({ at, dur: 0.015, vol: 0.03, bp: 3200, q: 3, bus }); }
function logDrum(at, midi, bus) {
  const f = mtof(midi);
  tone({ type: 'sine', f0: f * 1.9, f1: f, at, dur: 0.45, vol: 0.34, bus, attack: 0.003 });
  tone({ type: 'triangle', f0: f * 2, f1: f * 1.02, at, dur: 0.12, vol: 0.06, bus });
}
// warm keys: soft detuned chord, low-passed (the "pads/keys" of afrobeats)
function keysChord(at, ch, oct, dur, acc, bus) {
  ch.forEach((n, i) => {
    const m = n + 12 + oct;
    tone({ type: 'sawtooth', f0: mtof(m), at, dur, vol: (acc ? 0.02 : 0.013) - i * 0.002, bus, attack: 0.01, lp: 1600, detune: -6 });
    tone({ type: 'triangle', f0: mtof(m), at, dur, vol: (acc ? 0.03 : 0.02), bus, attack: 0.01, detune: 6 });
  });
}
// marimba / kalimba lead
function marimba(at, midi, dur, vol, bus) {
  tone({ type: 'sine', f0: mtof(midi), at, dur: Math.min(dur, 0.5), vol, bus, attack: 0.002 });
  tone({ type: 'sine', f0: mtof(midi) * 4, at, dur: 0.05, vol: vol * 0.35, bus, attack: 0.001 });
  tone({ type: 'triangle', f0: mtof(midi), at, dur: Math.min(dur, 0.25), vol: vol * 0.4, bus, attack: 0.002 });
}
// highlife harmony: the closest chord tone at least a minor third below the melody note
function harmonyBelow(n, ch) {
  let best = null;
  for (let o = -24; o <= 24; o += 12) for (const c of ch) { const m = c + o; if (m <= n - 3 && m >= n - 9 && (best === null || m > best)) best = m; }
  return best;
}
const GUITAR_DEG = { 1: 0, 3: 1, 5: 2 };

function schedule() {
  if (!ctx || !seq) return;
  const { tr, gain: bus } = seq;
  if (!tr) return; // a real recording is playing
  const N = tr.steps;
  const spb = 60 / tr.bpm / (N / 4); // 16 steps = 16th notes; 12 steps = 12/8 eighths (bpm counts dotted quarters)
  while (seq.next < ctx.currentTime + 0.2) {
    const step = seq.step, barN = Math.floor(step / N), st = step % N;
    // optional swing on off-steps (16-step tracks only)
    const at = seq.next + (tr.swing && N === 16 && st % 2 ? spb * tr.swing : 0);
    const bar = barN % tr.prog.length;
    const ch = CHORDS[tr.prog[bar]] || CHORDS.C;
    const root = ch[0] + (tr.oct || 0);
    // bass
    const bn = tr.bass[st];
    if (bn !== null && bn !== undefined) {
      if (tr.bassWave === 'log') logDrum(at, root - 12 + bn, bus);
      else if (tr.bassWave === 'sub') { tone({ type: 'sine', f0: mtof(root - 12 + bn), at, dur: spb * (tr.bassLen || 2.2), vol: 0.42, bus, attack: 0.006 }); tone({ type: 'triangle', f0: mtof(root + bn), at, dur: 0.05, vol: 0.05, bus }); }
      else tone({ type: 'triangle', f0: mtof(root - 12 + bn), at, dur: spb * (tr.bassLen || 1.8), vol: 0.32, bus });
    }
    if (tr.log) { const ln = tr.log[st]; if (ln !== null && ln !== undefined) logDrum(at, root - 12 + ln, bus); }
    if (tr.keys[st]) keysChord(at, ch, tr.oct || 0, spb * (tr.keysLen || 1.6), tr.keys[st] === 2, bus);
    if (tr.clap[st]) clapHit(at, tr.clap[st] === 2, bus);
    if (tr.rim[st]) rimHit(at, tr.rim[st] === 2, bus);
    // arpeggio voice: pulse, or a balafon/gyil when arpWave is 'gyil'
    if (tr.arpP[st]) {
      const n = ch[(st + barN) % 3] + 12 + (tr.oct || 0);
      if (tr.arpWave === 'gyil') gyil(at, n + 12, bus);
      else tone({ wave: tr.arpWave === 'p25' ? pulse25 : pulse12, f0: mtof(n), at, dur: spb * 1.4, vol: 0.075, bus });
    }
    // highlife second guitar: digits pick chord tones (1, 3, 5, 8 = octave)
    const gd = tr.guitar[st];
    if (gd && gd !== '.') { const n = gd === '8' ? ch[0] + 12 : ch[GUITAR_DEG[gd] ?? 0]; pluck(at, n + 24 + (tr.oct || 0), spb * 1.3, 0.05, bus); }
    if (tr.stab[st]) ch.forEach((n) => tone({ wave: pulse25, f0: mtof(n + 12 + (tr.oct || 0)), at, dur: spb * 0.9, vol: 0.035, bus }));
    // afrobeat horn section: short brassy chord stabs
    if (tr.horn[st]) ch.forEach((n, i) => tone({ type: 'sawtooth', f0: mtof(n + 12 + (tr.oct || 0)), at, dur: spb * (tr.horn[st] === 2 ? 1.8 : 1.0), vol: 0.022 - i * 0.003, bus, attack: 0.018 }));
    if (tr.kick[st]) { tone({ type: 'sine', f0: 150, f1: 45, at, dur: 0.12, vol: tr.kick[st] === 2 ? 0.55 : 0.35, bus }); }
    if (tr.snare[st]) noise({ at, dur: 0.09, vol: tr.snare[st] === 2 ? 0.16 : 0.08, hp: 900, lp: 7000, bus });
    if (tr.hat[st]) noise({ at, dur: 0.025, vol: tr.hat[st] === 2 ? 0.06 : 0.03, hp: 7000, bus });
    if (tr.bell[st]) tone({ type: 'triangle', f0: mtof(st % 4 === 0 ? 91 : 88), at, dur: 0.05, vol: 0.05, bus });
    if (tr.conga[st]) tone({ type: 'sine', f0: tr.conga[st] === 2 ? 220 : 330, f1: 160, at, dur: 0.08, vol: 0.16, bus });
    const gg = tr.gong[st]; if (gg === 'x' || gg === 'o') gongHit(at, gg === 'x', bus);
    if (tr.shaker[st]) shake(at, tr.shaker[st] === 2, bus);
    const dk = tr.drum[st]; if (dk && dk !== '.') drumHit(at, dk, bus);
    // talking drum phrases can be limited to every Nth bar (talkEvery) so they answer the melody
    const tk = tr.talk[st]; if (tk && tk !== '.' && (!tr.talkEvery || barN % tr.talkEvery === tr.talkEvery - 1)) talkHit(at, tk, spb, bus);
    // final-round layer: extra djembe slaps, a low tom and fast shaker
    if (layers.final) {
      const slaps = N === 12 ? [0, 3, 5, 7, 9, 11] : [0, 3, 6, 10, 12, 14], toms = N === 12 ? [5, 11] : [7, 15];
      if (slaps.includes(st)) noise({ at, dur: 0.05, vol: 0.08, bp: 1800, q: 1.2, bus });
      if (toms.includes(st)) tone({ type: 'sine', f0: 110, f1: 70, at, dur: 0.14, vol: 0.3, bus });
      if (st % 2 === 1) noise({ at, dur: 0.02, vol: 0.035, hp: 8000, bus });
    }
    const mbars = tr.mel.length;
    if (mbars) {
      const mb = barN % mbars;
      for (const [s, n, len] of tr.mel[mb]) if (s === st) {
        if (tr.leadWave === 'pluck') pluck(at, n, spb * len * 0.95, 0.085, bus);
        else if (tr.leadWave === 'marimba') marimba(at, n, spb * len, 0.11, bus);
        else if (tr.leadWave === 'synth') { tone({ type: 'sawtooth', f0: mtof(n), at, dur: spb * len * 0.92, vol: 0.035, bus, attack: 0.01, lp: 2400 }); tone({ type: 'square', f0: mtof(n), at, dur: spb * len * 0.92, vol: 0.02, bus, attack: 0.01, lp: 1800, detune: 8 }); }
        else tone({ wave: tr.leadWave === 'p12' ? pulse12 : pulse25, f0: mtof(n), at, dur: spb * len * 0.92, vol: 0.075, bus, attack: 0.008 });
        if (tr.harm) { const h = harmonyBelow(n, ch); if (h !== null) pluck(at, h, spb * len * 0.9, 0.045, bus); }
      }
    }
    seq.next += spb; seq.step++;
  }
}

// ── ambience per arena ──────────────────────────────────────────────────────
let amb = null;
export function startAmbience(kind) {
  pending.amb = kind;
  if (!ctx) return;
  stopAmbience();
  if (kind === null || kind === undefined) return;
  const nodes = [];
  const loop = (filterType, freq, q, vol, lfoRate = 0, lfoDepth = 0) => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(ambBus); s.start();
    if (lfoRate) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = lfoRate; lg.gain.value = lfoDepth; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l); }
    nodes.push(s);
  };
  const events = [];
  const every = (ms, fn) => events.push(setInterval(() => { if (Math.random() < 0.6) fn(); }, ms));
  switch (kind) {
    case 'quay': loop('lowpass', 500, 0.5, 0.09, 0.12, 0.05); loop('bandpass', 1400, 0.8, 0.02, 0.3, 0.015);
      every(5200, () => { tone({ type: 'sine', f0: 1800, f1: 1300, dur: 0.25, vol: 0.02, bus: ambBus }); tone({ type: 'sine', f0: 1900, f1: 1400, t: 0.3, dur: 0.2, vol: 0.015, bus: ambBus }); }); break; // waves + gulls
    case 'rain': loop('highpass', 2500, 0.3, 0.12); loop('bandpass', 700, 0.6, 0.05, 0.2, 0.02);
      every(700, () => tone({ type: 'sine', f0: 1200 + Math.random() * 900, f1: 600, dur: 0.05, vol: 0.03, bus: ambBus })); break;   // rain + drips
    case 'roof': loop('lowpass', 350, 0.4, 0.07, 0.08, 0.05);
      every(3500, () => [0, 0.12, 0.24].forEach((t) => tone({ type: 'sine', f0: 2600 + Math.random() * 400, t, dur: 0.07, vol: 0.02, bus: ambBus }))); break; // wind + birds
    case 'radio': loop('bandpass', 900, 0.7, 0.06, 0.15, 0.03); loop('highpass', 5000, 0.5, 0.015);
      every(6000, () => [0, 0.1].forEach((t, i) => tone({ wave: pulse25, f0: mtof(76 + i * 4), t, dur: 0.08, vol: 0.03, bus: ambBus }))); break; // crowd murmur + static
    case 'boat': loop('lowpass', 420, 0.5, 0.1, 0.1, 0.06);
      every(1600, () => { tone({ type: 'square', f0: 240, f1: 180, dur: 0.05, vol: 0.03, bus: ambBus }); noise({ dur: 0.04, vol: 0.03, bp: 1500, bus: ambBus }); }); break; // surf + adze taps
    case 'crane': loop('lowpass', 200, 0.5, 0.05); { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; g.gain.value = 0.012; o.connect(g); g.connect(ambBus); o.start(); nodes.push(o); }
      every(4500, () => [0, 0.5].forEach((t) => tone({ wave: pulse50, f0: 1000, t, dur: 0.2, vol: 0.02, bus: ambBus }))); break; // hum + reversing beeps
    case 'lagoon': loop('lowpass', 380, 0.5, 0.07, 0.07, 0.04);
      every(4200, () => [0, 0.15, 0.3].forEach((t) => tone({ type: 'sine', f0: 1500 + Math.random() * 300, f1: 1100, t, dur: 0.12, vol: 0.018, bus: ambBus }))); break; // still water + waterbirds
    case 'pitch': loop('bandpass', 800, 0.7, 0.05, 0.25, 0.03);
      every(7000, () => { tone({ type: 'sine', f0: 2900, dur: 0.15, vol: 0.03, bus: ambBus }); tone({ type: 'sine', f0: 2900, t: 0.2, dur: 0.4, vol: 0.03, bus: ambBus }); }); break; // crowd + whistle
    case 'grill': loop('highpass', 3500, 0.4, 0.05, 0.6, 0.02); loop('bandpass', 700, 0.7, 0.04, 0.2, 0.02);
      every(900, () => noise({ dur: 0.06, vol: 0.03, hp: 4000, bus: ambBus })); break; // sizzle, chatter, crackles
    case 'station': loop('lowpass', 300, 0.5, 0.06); loop('bandpass', 1000, 0.8, 0.035, 0.2, 0.02);
      every(3800, () => sfx.horn()); break; // engines, chatter, horns
  }
  amb = { nodes, events };
}
export function stopAmbience() {
  if (!amb) return;
  for (const n of amb.nodes) try { n.stop(); } catch {}
  for (const e of amb.events) clearInterval(e);
  amb = null;
}

// ── voice clips ─────────────────────────────────────────────────────────────
const voiceCache = new Map();
let manifest = null;
export async function loadVoiceManifest() {
  if (manifest) return manifest;
  try { manifest = await (await fetch('assets/voice/manifest.json')).json(); } catch { manifest = { clips: {} }; }
  return manifest;
}
export function voiceManifest() { return manifest; }
async function getClip(file) {
  if (voiceCache.has(file)) return voiceCache.get(file);
  const p = fetch('assets/voice/' + file).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).catch(() => null);
  voiceCache.set(file, p);
  return p;
}
export async function preloadVoices(ids) {
  if (!ctx) return;
  const m = await loadVoiceManifest();
  for (const id of ids) for (const c of (m.clips[id] || [])) getClip(c.file);
}
// Plays one clip; returns {text, dur} immediately (subtitle) if it exists.
// announcer lines that exist only as recordings (no TTS fallback); subtitle text
const RECORDED_ONLY = { 'ann.perfect': 'Flawless victory!', 'ann.sudden': 'Sudden death!', 'ann.gameover': 'Game over', 'ann.select': 'Choose your character', 'ann.arcade': 'Arcade mode', 'ann.survival': 'Survival mode', 'ann.versus': 'Battle mode', 'ann.youwin': 'You win!', 'ann.youlose': 'You lose', 'ann.ready': 'Prepare yourself' };
// plays a recorded-only announcer line; returns {text, speaker, dur} or null when that clip isn't imported
export function announce(id, { duckMusic = true } = {}) {
  if (!hasSample(id)) return null;
  const d = sample(id, 1.2, voiceBus, 1) || 1;
  if (duckMusic) duck(d + 0.1, 0.3);
  return { text: RECORDED_ONLY[id] || '', speaker: 'ANNOUNCER', dur: d };
}
export function playVoice(id, variant = -1, { duckMusic = false } = {}) {
  if (RECORDED_ONLY[id]) return announce(id, { duckMusic });
  if (!manifest) return null;
  const list = manifest.clips[id];
  if (!list || !list.length) return null;
  const c = list[variant >= 0 ? variant % list.length : (Math.random() * list.length) | 0];
  const rec = id.startsWith('ann.') ? (hasSample(id) ? id : id.startsWith('ann.win.') && hasSample('ann.win') ? 'ann.win' : null) : null;
  if (rec) { const d = sample(rec, 1.2, voiceBus, 1); if (duckMusic) duck((d || c.dur) + 0.1, 0.3); const text = rec === 'ann.win' && id !== 'ann.win' ? 'Winner! ' + c.text.replace(/ wins!?$/i, '') : c.text; return { text, speaker: c.speaker, dur: d || c.dur }; }
  if (ctx) getClip(c.file).then((buf) => {
    if (!buf) return;
    const s = ctx.createBufferSource(); s.buffer = buf;
    s.connect(voiceBus); s.start();
  });
  if (duckMusic) duck(c.dur + 0.1, 0.3);
  return { text: c.text, speaker: c.speaker, dur: c.dur };
}
