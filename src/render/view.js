// Match presentation: camera, arena, fighters, projectiles, power objects,
// hit sparks, Super startup, HUD (health, meter, power status), announcements,
// subtitles and debug overlays. Reads simulation state; never writes it.
import { PAL } from './palette.js';
import { drawText, drawTextC, drawTextCO, textWidth } from './font.js';
import { drawFighter } from './sprites.js';
import { drawPortrait } from './portraits.js';
import { VIEW_W, VIEW_H, GROUND_Y } from './stage.js';
import { makeCanvas } from './pixbuf.js';
import { getStage } from './stages.js';
import { S, PH, SUB, FD, hurtboxes, activeHitbox, pushbox, projBox, projLive, projDef, objBox, nodeInfo, trapInfo, moveOf, introLength, isFinalRound } from '../sim/sim.js';
import { RULES } from '../data/fighters.js';
import { sfx, setLayer, playVoice } from '../audio/audio.js';
import { VoiceDirector } from '../audio/voicecue.js';
import { Cutaway, cutawayState } from './cutaway.js';

const px = (v) => v / SUB;
const SUPER_COL = ['#ff6a52', '#7aeed0', '#7ae8ff', '#e090ff', '#e8b060', '#8af060', '#7ac8ff', '#ffd27a', '#7af0f0', '#ffb060'];

export class FX {
  constructor(settings) {
    this.settings = settings;
    this.seen = new Map();     // event key → frame (dedupe across rollbacks)
    this.sparks = [];
    this.shake = 0; this.flash = 0; this.flashCol = PAL.white;
    this.hitFlash = [0, 0];
    this.combo = [{ n: 0, dmg: 0, t: 0 }, { n: 0, dmg: 0, t: 0 }];
    this.stage = null;
    this.voice = new VoiceDirector(() => performance.now() / 1000);
    this.subs = [];
    this.voiceLog = [];
  }
  reset(chars) { this.seen.clear(); this.sparks = []; this.shake = 0; this.flash = 0; this.combo.forEach((c) => { c.n = 0; c.t = 0; }); this.subs = []; if (chars) this.voice.reset(chars); }
  key(e) { return e.key || `${e.f}:${e.t}:${e.p ?? ''}:${e.mv ?? ''}`; }
  onEvents(evs, frame) {
    const fresh = [];
    for (const e of evs) {
      const k = this.key(e);
      if (this.seen.has(k)) continue;
      this.seen.set(k, e.f);
      fresh.push(e);
      this.play(e);
    }
    if (fresh.length) for (const cue of this.voice.onEvents(fresh)) this.say(cue);
    if (this.seen.size > 800) { const cut = frame - 180; for (const [k, f] of this.seen) if (f < cut && /^[0-9]/.test(k)) this.seen.delete(k); }
  }
  say(cue) {
    const go = () => {
      const r = playVoice(cue.id, -1, { duckMusic: !!cue.duck }) || (cue.alt ? playVoice(cue.alt, -1, { duckMusic: !!cue.duck }) : null);
      this.voiceLog.push({ id: cue.id, at: performance.now() });
      if (this.voiceLog.length > 200) this.voiceLog.shift();
      if (r && this.settings.subtitles !== false && !/.(exert|hurt)$/.test(cue.id)) { this.subs.push({ text: r.text, who: r.speaker, t: Math.max(70, Math.round(r.dur * 60) + 30) }); if (this.subs.length > 2) this.subs.shift(); }
    };
    if (cue.delay) setTimeout(go, cue.delay * 1000); else go();
  }
  spark(x, y, kind, dir = 1, col = null) {
    const big = kind === 'big' || kind === 'ko';
    const n = this.settings.reducedFlash ? 4 : big ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
      const sp = (big ? 2.2 : 1.4) * (0.6 + (i % 3) * 0.3);
      this.sparks.push({ x, y, vx: Math.cos(a) * sp + dir * 0.4, vy: Math.sin(a) * sp * 0.8, life: big ? 12 : 8, max: big ? 12 : 8,
        col: col || (kind === 'block' ? (i % 2 ? PAL.fxB : PAL.fxB2) : (i % 3 === 0 ? PAL.fxO : i % 3 === 1 ? PAL.fxY : PAL.fxW)) });
    }
    this.sparks.push({ x, y, life: big ? 7 : 4, max: big ? 7 : 4, ring: big ? 14 : 8, col: col || (kind === 'block' ? PAL.fxB : PAL.fxW) });
  }
  burstShape(x, y, shape, col, life = 14) { this.sparks.push({ x, y, life, max: life, shape, col }); }
  play(e) {
    const st = this.settings, X = px(e.x || 0), Y = px(e.y || 0);
    switch (e.t) {
      case 'move': if (e.mv !== 'throw') sfx.whoosh(e.heavy); break;
      case 'hit': {
        const big = e.str >= 2 || e.ko;
        this.spark(X, Y, e.ko ? 'ko' : big ? 'big' : 'hit');
        sfx.hit(e.ko ? 3 : e.str || 0);
        if (st.shake) this.shake = Math.max(this.shake, e.ko ? 10 : big ? 5 : e.str ? 3 : 1);
        this.hitFlash[1 - e.p] = st.reducedFlash ? 0 : (big ? 3 : 2);
        if (e.ko && !st.reducedFlash) { this.flash = 6; this.flashCol = PAL.fxW; }
        const c = this.combo[e.p]; c.n = e.combo || 1; c.dmg = (c.t > 0 ? c.dmg : 0) + (e.dmg || 0); c.t = 70;
        if (this.stage) this.stage.hype(e.ko ? 1 : big ? 0.6 : 0.25);
        if (big) sfx.crowd(e.ko ? 1 : 0.4);
        break;
      }
      case 'counter':
        this.spark(X, Y, 'big'); sfx.counter();
        if (st.shake) this.shake = Math.max(this.shake, 6);
        if (!st.reducedFlash) { this.flash = 3; this.flashCol = PAL.fxY; }
        if (this.stage) this.stage.hype(0.8);
        break;
      case 'block': this.spark(X, Y, 'block'); sfx.block(e.str); if (st.shake && e.str) this.shake = Math.max(this.shake, 1); break;
      case 'jump': sfx.jump(); break;
      case 'land': sfx.land(e.heavy); break;
      case 'dash': sfx.dash(); break;
      case 'grab': sfx.grab(e.big); break;
      case 'tech': this.spark(X, Y, 'block'); sfx.tech(); break;
      case 'proj': sfx.proj(e.k); break;
      case 'clash': this.spark(X, Y, 'block'); sfx.clash(); break;
      case 'thud': sfx.thud(e.big); if (st.shake) this.shake = Math.max(this.shake, e.big ? 4 : 2); break;
      // powers — each with its own shape so they read without flashes
      case 'burst': case 'updraft': sfx.wind(); this.burstShape(X, Y + 10, 'swirl', PAL.white, 16); break;
      case 'node': sfx.node(); break;
      case 'zap': sfx.zap(); break;
      case 'nodebreak': sfx.clash(); this.spark(X, Y, 'block', 1, PAL.elec); break;
      case 'detonate': sfx.detonate(); this.burstShape(X, 30, 'bolt', PAL.elec, 16); if (st.shake) this.shake = Math.max(this.shake, 4); break;
      case 'column': this.burstShape(X, 0, 'target', PAL.elec, 22); break;
      case 'barrier': sfx.barrier(); break;
      case 'barrierhit': sfx.plank(false); this.spark(X, Y, 'block', 1, PAL.wd3); break;
      case 'barrierbreak': case 'barrierfade': sfx.plank(true); this.burstShape(X, 30, 'planks', PAL.wd2, 18); break;
      case 'seed': sfx.seed(); break;
      case 'snare': sfx.snare(); this.burstShape(X, 8, 'vines', PAL.grn2, 20); break;
      case 'trapwilt': break;
      case 'splat': this.spark(X, 2, 'hit', 1, PAL.fxR); break;
      case 'super': {
        sfx.superCue(e.ch);
        if (!st.reducedFlash) { this.flash = 2; this.flashCol = SUPER_COL[e.ch] || PAL.fxY; }
        if (this.stage) this.stage.hype(0.7);
        break;
      }
      case 'intro': break;
      case 'round': sfx.round(); setLayer('final', !!e.final); break;
      case 'fight': sfx.fight(); if (this.stage) this.stage.hype(0.5); break;
      case 'ko': case 'doubleko': sfx.koSting(); break;
      case 'timeout': sfx.bell(-5); break;
      case 'matchend': setLayer('final', false); if (e.winner !== -2) sfx.victorySting(); if (this.stage) this.stage.hype(1); break;
    }
  }
  update() {
    for (const s of this.sparks) { s.life--; if (s.vx !== undefined) { s.x += s.vx; s.y += s.vy; s.vx *= 0.85; s.vy *= 0.85; } }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.6);
    if (this.flash > 0) this.flash--;
    this.hitFlash = this.hitFlash.map((v) => Math.max(0, v - 1));
    for (const c of this.combo) if (c.t > 0) c.t--;
    for (const s of this.subs) s.t--;
    this.subs = this.subs.filter((s) => s.t > 0);
  }
}

export class View {
  constructor(settings) {
    this.settings = settings;
    this.stageIdx = 0;
    this.stage = getStage(0);
    this.fx = new FX(settings);
    this.fx.stage = this.stage;
    this.camX = 80;
    this.t = 0;
    this.redHp = [null, null];
    this.world = makeCanvas(VIEW_W, VIEW_H); this.wctx = this.world.getContext('2d');
    this.cam = { z: 1, fx: VIEW_W / 2, fy: VIEW_H / 2, rot: 0, lb: 0, shot: '' };
    this.cut = new Cutaway(); this.cutKey = '';
  }
  setStage(i) { this.stageIdx = i; this.stage = getStage(i); this.fx.stage = this.stage; }
  resetCamera(s) { this.camX = this.targetCam(s); this.redHp = [s.p[0].hp, s.p[1].hp]; if (s.stage !== undefined) this.setStage(s.stage); }
  targetCam(s) {
    const mid = (px(s.p[0].x) + px(s.p[1].x)) / 2;
    return Math.max(0, Math.min(RULES.stageWidth - VIEW_W, mid - VIEW_W / 2));
  }

  draw(c, s, opts = {}) {
    this.t++;
    this.fx.update();
    if (s.stage !== this.stageIdx) this.setStage(s.stage);
    const tc = this.targetCam(s);
    this.camX += (tc - this.camX) * 0.18;
    if (Math.abs(tc - this.camX) < 0.3) this.camX = tc;
    let sx = 0, sy = 0;
    if (this.fx.shake > 0 && this.settings.shake) { sx = Math.round((Math.random() * 2 - 1) * this.fx.shake * 0.5); sy = Math.round((Math.random() * 2 - 1) * this.fx.shake * 0.4); }
    const cam = Math.round(this.camX);
    this.camRound = cam;
    const screenCtx = c;
    c = this.wctx; c.imageSmoothingEnabled = false;
    c.save();
    c.translate(sx, sy);
    this.stage.draw(c, cam - sx, this.t, this.settings);
    // Super startup: dim everything except a clear floor line, then speed lines
    if (s.superFreeze > 0 && s.superP >= 0) this.drawSuperBackdrop(c, s, cam);
    this.drawObjects(c, s, cam, false);
    for (const f of s.p) {
      const x = Math.round(px(f.x) - cam), w = f.st === S.KD || f.st === S.KO ? 26 : 18 - Math.min(10, px(f.y) / 6);
      c.fillStyle = PAL.ink; c.globalAlpha = 0.45; c.fillRect(x - (w >> 1), GROUND_Y - 1, w, 2); c.fillRect(x - (w >> 1) + 2, GROUND_Y - 2, w - 4, 4); c.globalAlpha = 1;
    }
    const order = s.p[0].st === S.ATTACK || s.p[0].st === S.THROW || s.superP === 0 ? [1, 0] : [0, 1];
    const intro = s.phase === PH.INTRO && s.round === 1 && s.phaseT < introLength(s) - 96;
    for (const i of order) {
      const f = s.p[i];
      let x = px(f.x) - cam, y = GROUND_Y - px(f.y);
      if (s.hitstop > 0 && (f.st === S.HITSTUN || f.st === S.BLOCKSTUN || f.st === S.AIRHIT) && f.sf <= 1) x += (this.t & 2) ? 1 : -1;
      const cineO = s.cine ? { cineT: s.cine.t, cineRole: s.cine.a === i ? 'a' : 'd' } : {};
      const pose = drawFighter(c, f, x, y, this.t, { flash: this.fx.hitFlash[i] > 0, alt: i === 1 && s.p[0].ch === s.p[1].ch, intro, ...cineO });
      if (pose && pose.glint && (this.t & 4)) { c.fillStyle = PAL.fxY; c.fillRect(Math.round(x + f.face * 8), Math.round(y - 44), 1, 3); c.fillRect(Math.round(x + f.face * 8) - 1, Math.round(y - 43), 3, 1); }
      // power auras that show stored state
      if (FD[f.ch].id === 'ato' && f.chg > 0) this.drawCharge(c, x, y, f.chg);
      if (FD[f.ch].id === 'adjoa' && f.wind && f.y > 0) { c.fillStyle = PAL.white; for (let k = 0; k < 3; k++) c.fillRect(Math.round(x - f.face * (10 + k * 4)), Math.round(y - 20 - k * 6), 3, 1); }
    }
    this.drawProjectiles(c, s, cam);
    this.drawObjects(c, s, cam, true);
    this.drawSparks(c, cam);
    if (opts.hitboxes) this.drawBoxes(c, s, cam);
    this.stage.overlay(c, cam, this.t, this.settings);
    c.restore();
    c = screenCtx;
    this.composite(c, s, cam);
    if (this.fx.flash > 0 && !this.settings.reducedFlash) { c.globalAlpha = 0.45; c.fillStyle = this.fx.flashCol; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; }
    if (!this.cutShot) this.drawHud(c, s, opts); // cutaways are full-screen cinematics: HUD hidden, hit counter stays
    this.drawAnnouncements(c, s, opts);
    this.drawSubtitles(c);
  }

  // ── cinematic camera (presentation only; never touches the simulation) ──
  direct(s, cam) {
    const mode = this.settings.camera || 'full';
    const P = (f) => ({ x: px(f.x) - cam, y: GROUND_Y - px(f.y) });
    let T = { z: 1, fx: VIEW_W / 2, fy: VIEW_H / 2, rot: 0, lb: 0, shot: 'wide', cut: false };
    if (mode === 'off') return T;
    if (s.superFreeze > 0 && s.superP >= 0) {
      const f = s.p[s.superP], a = P(f), k = 1 - s.superFreeze / RULES.superFreeze;
      if (k < 0.38) T = { z: 2.4, fx: a.x + f.face * 4, fy: a.y - 42, rot: 0, lb: 1, shot: 'close', cut: true };
      else if (k < 0.74) T = { z: 1.7, fx: a.x + f.face * 24, fy: GROUND_Y - 34, rot: -0.06 * f.face, lb: 1, shot: 'low', cut: true };
      else T = { z: 1.25, fx: a.x + f.face * 40, fy: GROUND_Y - 50, rot: 0, lb: 1, shot: 'pull' };
    } else if (s.cine) {
      const A = P(s.p[s.cine.a]), D = P(s.p[s.cine.d]), fa = s.p[s.cine.a].face, t = s.cine.t;
      const shot = (t / 12 | 0) % 4;
      if (shot === 0) T = { z: 2.1, fx: D.x, fy: D.y - 36, rot: 0, lb: 1, shot: 'c0', cut: true };
      if (shot === 1) T = { z: 1.3, fx: (A.x + D.x) / 2, fy: GROUND_Y - 44, rot: 0.045, lb: 1, shot: 'c1', cut: true };
      if (shot === 2) T = { z: 1.8, fx: A.x - fa * 6, fy: A.y - 38, rot: 0, lb: 1, shot: 'c2', cut: true };
      if (shot === 3) T = { z: 1.6, fx: (A.x + D.x) / 2, fy: GROUND_Y - 26, rot: -0.05 * fa, lb: 1, shot: 'c3', cut: true };
    } else if (s.phase === PH.ROUNDEND && s.phaseT < 56 && (s.p[0].hp <= 0 || s.p[1].hp <= 0)) {
      const kf = s.p[0].hp <= 0 ? s.p[0] : s.p[1], K = P(kf);
      T = { z: 1.55, fx: K.x, fy: K.y - 24, rot: 0.03 * kf.face, lb: 1, shot: 'ko' };
    } else if (mode === 'full') {
      for (const f of s.p) {
        const m = moveOf(f);
        if (f.st === S.ATTACK && m && /^sp/.test(f.mv) && f.mf <= m.startup + m.active + 6) {
          const a = P(f), z = f.mv.endsWith('2') ? 1.28 : 1.14;
          T = { z, fx: a.x + f.face * 30, fy: GROUND_Y - 50, rot: 0, lb: 0, shot: 'sp' };
        }
      }
    }
    return T;
  }
  composite(c, s, cam) {
    const T = this.direct(s, cam), C = this.cam;
    const snap = T.cut && T.shot !== C.shot;
    const k = snap ? 1 : T.shot === 'wide' ? 0.16 : 0.24;
    C.z += (T.z - C.z) * k; C.fx += (T.fx - C.fx) * k; C.fy += (T.fy - C.fy) * k; C.rot += (T.rot - C.rot) * k; C.lb += (T.lb - C.lb) * 0.2; C.shot = T.shot;
    // keep the view inside the world
    const hw = VIEW_W / 2 / C.z, hh = VIEW_H / 2 / C.z;
    C.fx = Math.max(hw, Math.min(VIEW_W - hw, C.fx)); C.fy = Math.max(hh, Math.min(VIEW_H - hh, C.fy));
    const side = (c) => {
      c.fillStyle = PAL.ink; c.fillRect(0, 0, VIEW_W, VIEW_H);
      c.save(); c.imageSmoothingEnabled = false;
      if (Math.abs(C.z - 1) < 0.004 && Math.abs(C.rot) < 0.002) c.drawImage(this.world, 0, 0);
      else { c.translate(VIEW_W / 2, VIEW_H / 2); c.rotate(C.rot); c.scale(C.z, C.z); c.translate(-Math.round(C.fx * C.z) / C.z, -Math.round(C.fy * C.z) / C.z); c.drawImage(this.world, 0, 0); }
      c.restore();
    };
    // Super cutaways: front / reverse camera angles with a swing between them
    const st = (this.settings.camera || 'full') !== 'off' ? cutawayState(s) : null;
    if (st) {
      const key = st.from + '>' + st.to;
      if (key !== this.cutKey && st.from !== st.to) sfx.whoosh(true);
      this.cutKey = key; this.cutShot = st.p >= 1 ? st.to : st.from + '>' + st.to;
      c.save(); c.imageSmoothingEnabled = false; this.cut.draw(c, s, st, this, side, SUPER_COL[s.p[st.a].ch]); c.restore();
      C.lb = 1;
    } else { this.cutKey = ''; this.cutShot = ''; side(c); }
    const bar = Math.round(C.lb * 16);
    if (bar > 0) { c.fillStyle = PAL.ink; c.fillRect(0, 0, VIEW_W, bar); c.fillRect(0, VIEW_H - bar, VIEW_W, bar); }
    // Super name banner stays on screen (not zoomed)
    if (s.superFreeze > 0 && s.superP >= 0) {
      const f = s.p[s.superP], col = SUPER_COL[f.ch], name = FD[f.ch].moves.su.name.toUpperCase(), kk = 1 - s.superFreeze / RULES.superFreeze;
      const bx = Math.round(-140 + Math.min(1, kk * 3) * 150), w = textWidth(name, 2) + 10, x = f.face > 0 ? bx : VIEW_W - bx - w;
      c.fillStyle = PAL.ink; c.fillRect(x, VIEW_H - 36, w, 16); drawTextCO(c, name, x + w / 2, VIEW_H - 33, col, PAL.ink, 2);
      drawPortrait(c, FD[f.ch].id, f.face > 0 ? VIEW_W - 44 : 12, 22, 'win', f.face < 0, 32, s.superP === 1 && s.p[0].ch === s.p[1].ch);
    }
    if (s.cine) { const t = s.cine.t; drawTextCO(c, (s.p[s.cine.d].combo) + ' HITS', VIEW_W / 2, 22 + (t & 1 ? 0 : 0), PAL.meterHi, PAL.ink, 2); }
  }
  drawSuperBackdrop(c, s, cam) {
    const f = s.p[s.superP], x = Math.round(px(f.x) - cam), y = GROUND_Y - Math.round(px(f.y)) - 30;
    const k = 1 - s.superFreeze / RULES.superFreeze;
    c.globalAlpha = 0.62; c.fillStyle = PAL.ui0; c.fillRect(0, 0, VIEW_W, GROUND_Y - 6); c.globalAlpha = 1;
    c.fillStyle = PAL.fl3; c.fillRect(0, GROUND_Y, VIEW_W, 1); // the floor stays readable
    const col = SUPER_COL[f.ch];
    c.fillStyle = col;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2 + this.t * 0.02, r0 = 20 + ((i * 13 + this.t * 3) % 40), len = 10 + (i % 3) * 8;
      for (let l = 0; l < len; l += 2) { const xx = x + Math.cos(a) * (r0 + l), yy = y + Math.sin(a) * (r0 + l) * 0.7; if (yy < GROUND_Y - 2) c.fillRect(Math.round(xx), Math.round(yy), 1, 1); }
    }
    void k;
  }
  drawCharge(c, x, y, n) {
    const t = this.t;
    for (let k = 0; k < n; k++) { const a = t * 0.12 + k * 2.1; c.fillStyle = k === n - 1 && (t & 4) ? PAL.white : PAL.gold2; c.fillRect(Math.round(x + Math.cos(a) * 12), Math.round(y - 30 + Math.sin(a) * 8), 2, 2); }
  }
  drawObjects(c, s, cam, front) {
    for (const q of s.obj) {
      const x = Math.round(px(q.x) - cam), g = GROUND_Y;
      if (q.k === 'node' && !front) {
        const ni = nodeInfo(s, q);
        c.fillStyle = PAL.ink; c.fillRect(x - 3, g - 40, 7, 40);
        c.fillStyle = PAL.dgrey; c.fillRect(x - 2, g - 39, 5, 38);
        c.fillStyle = PAL.hv1; for (let yy = g - 36; yy < g - 2; yy += 8) c.fillRect(x - 2, yy, 5, 2);
        c.fillStyle = ni.armed ? (ni.powered ? PAL.elec : PAL.grey) : (this.t & 4 ? PAL.fxY : PAL.dgrey);
        c.fillRect(x - 3, g - 44, 7, 4);
        if (ni.zapping) { this.zigzag(c, x, g - 44, x, g, PAL.elec); this.zigzag(c, x - 12, g - 50, x + 12, g - 2, PAL.elec2); this.zigzag(c, x + 12, g - 50, x - 12, g - 2, PAL.elec2); }
        else if (ni.armed && ni.powered && ni.phase > 50) { c.fillStyle = (this.t & 2) ? PAL.elec : PAL.elec2; c.fillRect(x - 4, g - 46, 9, 1); } // tell: about to zap
      }
      if (q.k === 'trap' && !front) {
        const ti = trapInfo(q);
        if (!ti.armed) {
          const grow = Math.min(1, q.t / ti.arm), h = Math.round(2 + grow * 8);
          c.fillStyle = PAL.soil; c.fillRect(x - 6, g - 1, 13, 2);
          c.fillStyle = PAL.grn2; c.fillRect(x, g - h, 1, h); c.fillRect(x - 2, g - h, 2, 1); c.fillRect(x + 1, g - h + 1, 2, 1);
          c.fillStyle = (this.t & 8) ? PAL.fxY : PAL.grn3; c.fillRect(x - 1, g - h - 2, 3, 2); // blinking bud = not armed yet
        } else {
          c.fillStyle = PAL.grn0; c.fillRect(x - 15, g - 3, 31, 3);
          c.fillStyle = PAL.grn2; for (let k = -14; k <= 14; k += 4) { const hh = 4 + ((k * 7 + 50) % 5); c.fillRect(x + k, g - hh, 1, hh); c.fillRect(x + k + 1, g - hh, 1, 1); }
          c.fillStyle = PAL.mag2; c.fillRect(x - 6, g - 6, 2, 2); c.fillRect(x + 7, g - 5, 2, 2);
          if (ti.left < 40 && (this.t & 4)) { c.fillStyle = PAL.grey; c.fillRect(x - 15, g - 1, 31, 1); }
        }
      }
      if (q.k === 'barrier' && front) {
        const m = FD[q.ch].moves.sp.barrier, left = m.life - q.t;
        const shake = q.hit ? ((this.t & 2) ? 1 : -1) : 0;
        c.fillStyle = PAL.ink; c.fillRect(x - 7 + shake, g - 61, 14, 61);
        for (let k = 0; k < 3; k++) { c.fillStyle = k < q.hp ? (k % 2 ? PAL.wd2 : PAL.wd3) : PAL.wd0; c.fillRect(x - 6 + shake, g - 60 + k * 20, 12, 19); c.fillStyle = PAL.wd0; c.fillRect(x - 6 + shake, g - 60 + k * 20 + 18, 12, 1); }
        c.fillStyle = PAL.grey; c.fillRect(x - 1 + shake, g - 56, 2, 2); c.fillRect(x - 1 + shake, g - 36, 2, 2); c.fillRect(x - 1 + shake, g - 16, 2, 2);
        if (left < 30 && (this.t & 4)) { c.globalAlpha = 0.5; c.fillStyle = PAL.ink; c.fillRect(x - 6, g - 60, 12, 60); c.globalAlpha = 1; } // about to rot away
      }
    }
  }
  zigzag(c, x0, y0, x1, y1, col) {
    c.fillStyle = col;
    const n = 7;
    let px0 = x0, py0 = y0;
    for (let k = 1; k <= n; k++) {
      const t = k / n, xx = x0 + (x1 - x0) * t + (k < n ? ((k + (this.t >> 1)) % 2 ? 3 : -3) : 0), yy = y0 + (y1 - y0) * t;
      const steps = Math.max(Math.abs(xx - px0), Math.abs(yy - py0)) | 0;
      for (let i = 0; i <= steps; i++) c.fillRect(Math.round(px0 + (xx - px0) * i / (steps || 1)), Math.round(py0 + (yy - py0) * i / (steps || 1)), 1, 1);
      px0 = xx; py0 = yy;
    }
  }
  drawProjectiles(c, s, cam) {
    for (const p of s.proj) {
      const x = Math.round(px(p.x) - cam), y = Math.round(GROUND_Y - px(p.y));
      const t = this.t, face = p.face;
      switch (p.k) {
        case 'parcel': {
          const yy = y - 6, spin = (t >> 2) & 1;
          c.fillStyle = PAL.ink; c.fillRect(x - 7, yy - 6, 14, 12);
          c.fillStyle = spin ? PAL.clay : PAL.org0; c.fillRect(x - 6, yy - 5, 12, 10);
          c.fillStyle = PAL.yel1; c.fillRect(x - 6, yy - 1, 12, 2); c.fillRect(x - 1, yy - 5, 2, 10);
          c.fillStyle = PAL.hpR; c.fillRect(x - 5, yy - 4, 3, 2);
          c.fillStyle = PAL.bone; for (let k = 1; k < 4; k++) c.fillRect(x - face * (8 + k * 4), yy - 3 + k * 2, 3, 1);
          break;
        }
        case 'pulse': { // concentric arcs rolling along the floor
          for (let k = 0; k < 3; k++) { const r = 4 + k * 3 + ((t >> 1) % 3); c.fillStyle = k === 0 ? PAL.pur3 : k === 1 ? PAL.fxP : PAL.pur2;
            for (let a = -6; a <= 6; a++) { const yy = y - Math.round(Math.sqrt(Math.max(0, r * r - a * a))); c.fillRect(x + face * (a > 0 ? 0 : 0) + Math.round(face * (r - Math.abs(a)) * 0.6) - k * face * 2, yy, 1, 1); } }
          c.fillStyle = PAL.pur3; c.fillRect(x - 9, y - 1, 18, 1);
          break;
        }
        case 'wave': { // On Air: tall broadcast wave
          for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? PAL.pur2 : PAL.fxP; const xx = x - face * k * 4; for (let yy = y - 74; yy < y; yy++) if (((yy + t + k * 3) & 7) < 5) c.fillRect(xx + Math.round(Math.sin((yy + t) * 0.2) * 2), yy, 2, 1); }
          drawTextC(c, '98.3', x, y - 84, PAL.white);
          break;
        }
        case 'pepper': { c.fillStyle = PAL.ink; c.fillRect(x - 4, y - 9, 8, 8); c.fillStyle = PAL.fxR; c.fillRect(x - 3, y - 8, 6, 6); c.fillStyle = PAL.grn2; c.fillRect(x - 1, y - 10, 2, 2); break; }
        case 'vinewave': {
          for (let k = 0; k < 6; k++) { const xx = x - face * k * 5, h = 40 - k * 5 + ((t + k) % 3); c.fillStyle = PAL.ink; c.fillRect(xx - 2, y - h, 5, h); c.fillStyle = k % 2 ? PAL.grn2 : PAL.grn1; c.fillRect(xx - 1, y - h, 3, h); c.fillStyle = PAL.mag2; c.fillRect(xx, y - h, 2, 2); }
          break;
        }
        case 'purse': { // Esi's coin purse, tumbling, with a coin trail
          const spin = (t >> 2) & 1;
          c.fillStyle = PAL.ink; c.fillRect(x - 5, y - 10, 10, 10);
          c.fillStyle = PAL.wd1; c.fillRect(x - 4, y - 9, 8, 8); c.fillStyle = PAL.wd2; c.fillRect(x - 4, y - 9, 8, 2);
          c.fillStyle = PAL.gold2; c.fillRect(spin ? x - 1 : x, y - 6, 2, 2);
          for (let k = 1; k < 4; k++) { c.fillStyle = k % 2 ? PAL.gold2 : PAL.sgl1; c.fillRect(x - face * k * 5, y - 5 + ((t + k * 3) % 5) - 2, 2, 2); }
          break;
        }
        case 'beam': { // Kofi's Lamp Sweep: a band of lamplight at head height, fading behind
          const w = px(projDef(p).w);
          for (let k = 0; k < 4; k++) {
            c.globalAlpha = 1 - k * 0.22; c.fillStyle = k === 0 ? PAL.lampHi : k === 1 ? PAL.lamp : PAL.lampLo;
            c.fillRect(Math.round(x - face * (k * w / 4) - w / 8), y - 10 + k, Math.round(w / 4), 10 - k * 2);
          }
          c.globalAlpha = 1; c.fillStyle = PAL.white; c.fillRect(x + face * (w / 8) - 1, y - 7, 2, 4);
          if (t & 2) { c.fillStyle = PAL.lampHi; c.fillRect(x + face * (w / 8 + 2), y - 6, 2, 2); }
          break;
        }
        case 'flare': { // Distress Flare: red star with a smoke trail
          c.fillStyle = PAL.dgrey; for (let k = 1; k < 5; k++) c.fillRect(x - face * k * 3, y + k * 3 - 4, 2, 2);
          c.fillStyle = PAL.ink; c.fillRect(x - 4, y - 10, 8, 8);
          c.fillStyle = (t & 2) ? PAL.fxR : PAL.fxO; c.fillRect(x - 3, y - 9, 6, 6); c.fillStyle = PAL.white; c.fillRect(x - 1, y - 7, 2, 2);
          break;
        }
        case 'lighthouse': { // Super: the whole lighthouse beam sweeps across
          const pd = projDef(p), w = px(pd.w), h = px(pd.h);
          for (let k = 0; k < 6; k++) {
            c.globalAlpha = 0.85 - k * 0.12; c.fillStyle = k < 2 ? PAL.lampHi : k < 4 ? PAL.lamp : PAL.lampLo;
            const xx = x - face * k * 8, hh = h - k * 4;
            c.fillRect(Math.round(xx - w / 4), Math.round(y - hh - (h - hh) / 2), Math.round(w / 2), hh);
          }
          c.globalAlpha = 1; c.fillStyle = PAL.white; c.fillRect(x - 1, y - h + 4, 3, h - 8);
          break;
        }
        case 'column': {
          const pd = projDef(p), live = projLive(p), w = px(pd.w);
          if (!live) { // targeting reticle during the delay: shows where it will land
            c.fillStyle = (t & 2) ? PAL.elec : PAL.elec2; c.fillRect(x - w / 2, GROUND_Y - 1, w, 1); c.fillRect(x, GROUND_Y - 10, 1, 8);
          } else {
            for (let k = 0; k < 3; k++) this.zigzag(c, x - 6 + k * 6, 0, x - 4 + k * 4, GROUND_Y, k === 1 ? PAL.white : PAL.elec);
            c.fillStyle = PAL.elec2; c.fillRect(x - w / 2, GROUND_Y - 2, w, 2);
          }
          break;
        }
      }
    }
  }
  drawSparks(c, cam) {
    for (const sp of this.fx.sparks) {
      const x = Math.round(sp.x - cam), y = Math.round(GROUND_Y - sp.y);
      c.fillStyle = sp.col;
      if (sp.shape) {
        const k = 1 - sp.life / sp.max;
        if (sp.shape === 'swirl') for (let a = 0; a < 10; a++) { const r = 4 + k * 14; c.fillRect(Math.round(x + Math.cos(a * 0.6 + k * 4) * r), Math.round(y + Math.sin(a * 0.6 + k * 4) * r * 0.5), 2, 1); }
        if (sp.shape === 'bolt') this.zigzag(c, x, y - 40, x, GROUND_Y, sp.col);
        if (sp.shape === 'target') { c.fillRect(x - 12, GROUND_Y - 1, 24, 1); c.fillRect(x - 1, GROUND_Y - 14, 2, 10); }
        if (sp.shape === 'planks') for (let a = 0; a < 5; a++) c.fillRect(Math.round(x + (a - 2) * 5 * (1 + k * 2)), Math.round(y - 10 + k * 30 - a * 3), 4, 2);
        if (sp.shape === 'vines') for (let a = -3; a <= 3; a++) { const h = 6 + Math.round((1 - k) * 18); c.fillRect(x + a * 4, GROUND_Y - h, 1, h); }
        continue;
      }
      if (sp.ring) {
        const r = Math.round(sp.ring * (1 - sp.life / sp.max)) + 2;
        for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * 0.8), 1, 1); }
        if (sp.life > sp.max - 2 && !this.settings.reducedFlash) c.fillRect(x - 2, y - 2, 5, 5);
      } else {
        c.fillRect(x, y, 2, 1);
        if (sp.life > sp.max / 2) c.fillRect(Math.round(x - sp.vx), Math.round(y + sp.vy), 1, 1);
      }
    }
  }

  drawBoxes(c, s, cam) {
    const box = (b, col, fill) => {
      const x = Math.round(px(b.l) - cam), y = Math.round(GROUND_Y - px(b.t)), w = Math.round(px(b.r - b.l)), h = Math.round(px(b.t - b.b));
      c.fillStyle = col; c.globalAlpha = fill; c.fillRect(x, y, w, h); c.globalAlpha = 1;
      c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1); c.fillRect(x, y, 1, h); c.fillRect(x + w - 1, y, 1, h);
    };
    for (const f of s.p) {
      box(pushbox(f), PAL.bone, 0.0);
      for (const h of hurtboxes(f)) box(h, f.inv ? PAL.grey : f.pinv ? PAL.fxB2 : PAL.hpG, 0.18);
      const hb = activeHitbox(f); if (hb) box(hb, PAL.fxR, 0.35);
      const m = moveOf(f);
      if (m && (f.mv === 'throw' || m.grab) && f.mf > m.startup && f.mf <= m.startup + m.active) {
        const r = m.grab ? m.grab.range : FD[f.ch].throwRange; box({ l: f.x - (f.face < 0 ? r : 0), r: f.x + (f.face > 0 ? r : 0), b: 0, t: 6 * SUB }, PAL.fxY, 0.3);
      }
      const ox = Math.round(px(f.x) - cam), oy = Math.round(GROUND_Y - px(f.y));
      c.fillStyle = PAL.white; c.fillRect(ox - 2, oy, 5, 1); c.fillRect(ox, oy - 2, 1, 5);
    }
    for (const p of s.proj) if (projLive(p)) box(projBox(p), p.pass ? PAL.grey : PAL.fxR, 0.35);
    for (const q of s.obj) { box(objBox(q), q.k === 'barrier' ? PAL.wd3 : q.k === 'node' ? PAL.elec : PAL.grn2, 0.15); if (q.k === 'node') { const ni = nodeInfo(s, q); if (ni.zapping) box(ni.zapBox, PAL.fxR, 0.3); } }
  }

  drawHud(c, s, opts) {
    const W = VIEW_W;
    c.fillStyle = PAL.ui0; c.fillRect(W / 2 - 13, 4, 26, 17); c.fillStyle = PAL.ui2; c.fillRect(W / 2 - 12, 5, 24, 15);
    c.fillStyle = PAL.ui0; c.fillRect(W / 2 - 11, 6, 22, 13);
    if (s.training) drawTextC(c, 'TR', W / 2, 9, PAL.bone, 1);
    else drawTextC(c, String(Math.ceil(s.timer / 60)).padStart(2, '0'), W / 2 + 1, 8, s.timer < 600 && (this.t & 16) ? PAL.hpR : PAL.white, 2);
    for (let i = 0; i < 2; i++) {
      const f = s.p[i], fd = FD[f.ch], left = i === 0, mirror = s.p[0].ch === s.p[1].ch && i === 1;
      const bx = left ? 26 : W - 26 - 120, by = 6, bw = 120, bh = 7;
      c.fillStyle = PAL.ui0; c.fillRect(left ? 3 : W - 23, 3, 20, 20);
      c.fillStyle = left ? PAL.p1 : PAL.p2; c.fillRect(left ? 4 : W - 22, 4, 18, 18);
      const ex = s.phase >= PH.ROUNDEND && s.roundWinner === i ? 'win' : f.st === S.HITSTUN || f.st === S.AIRHIT || f.st === S.KD || f.st === S.KO ? 'hurt' : 'normal';
      c.save(); c.beginPath(); c.rect(left ? 5 : W - 21, 5, 16, 16); c.clip();
      drawPortrait(c, fd.id, left ? 5 : W - 21, 5, ex, !left, 16, mirror);
      c.restore();
      c.fillStyle = PAL.ui0; c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = PAL.ui1; c.fillRect(bx, by, bw, bh);
      const frac = Math.max(0, f.hp) / f.maxHp;
      if (this.redHp[i] === null || this.redHp[i] < f.hp) this.redHp[i] = f.hp;
      const isHurt = f.st === S.HITSTUN || f.st === S.AIRHIT || f.st === S.BLOCKSTUN;
      if (!isHurt && this.redHp[i] > f.hp) this.redHp[i] = Math.max(f.hp, this.redHp[i] - f.maxHp * 0.006);
      const fill = (fr) => { const w = Math.round(bw * fr); if (left) c.fillRect(bx + bw - w, by, w, bh); else c.fillRect(bx, by, w, bh); };
      c.fillStyle = PAL.hpR; fill(Math.max(0, this.redHp[i]) / f.maxHp);
      c.fillStyle = frac < 0.25 ? PAL.fxO : PAL.hpY; fill(frac);
      c.fillStyle = frac < 0.25 ? PAL.fxY : PAL.lampHi; const w2 = Math.round(bw * frac); if (left) c.fillRect(bx + bw - w2, by, w2, 1); else c.fillRect(bx, by, w2, 1);
      drawText(c, fd.name, left ? bx : bx + bw - textWidth(fd.name), by + bh + 3, PAL.white, 1, PAL.ink);
      for (let k = 0; k < (s.winsNeeded || RULES.winsNeeded); k++) {
        const pxx = left ? W / 2 - 22 - k * 7 : W / 2 + 17 + k * 7;
        c.fillStyle = PAL.ui0; c.fillRect(pxx, by + bh + 3, 5, 5);
        c.fillStyle = s.wins[i] > k ? (left ? PAL.p1 : PAL.p2) : PAL.ui1; c.fillRect(pxx + 1, by + bh + 4, 3, 3);
      }
      // Super meter (bottom corners)
      const mw = 72, mx = left ? 6 : W - 6 - mw, my = VIEW_H - 12;
      const mfrac = f.meter / RULES.meterMax, full = f.meter >= RULES.meterMax;
      c.fillStyle = PAL.ui0; c.fillRect(mx - 1, my - 1, mw + 2, 6);
      c.fillStyle = PAL.ui1; c.fillRect(mx, my, mw, 4);
      c.fillStyle = full ? ((this.t & 8) ? PAL.meterHi : PAL.meter) : PAL.meter;
      const mwf = Math.round(mw * mfrac); if (left) c.fillRect(mx, my, mwf, 4); else c.fillRect(mx + mw - mwf, my, mwf, 4);
      if (full) drawText(c, 'SUPER READY', left ? mx : mx + mw - textWidth('SUPER READY'), my - 7, (this.t & 8) ? PAL.white : PAL.meterHi, 1, PAL.ink);
      else drawText(c, 'SUPER', left ? mx : mx + mw - textWidth('SUPER'), my - 7, PAL.grey, 1, PAL.ink);
      this.drawPowerStatus(c, s, i, left ? mx + mw + 4 : mx - 4, my - 2, left);
      const cb = this.fx.combo[i];
      if (cb.t > 0 && cb.n >= 2) {
        const x = left ? 8 : W - 8 - 44, y = 46;
        drawTextCO(c, cb.n + ' HITS', x + 22, y, left ? PAL.p1 : PAL.p2, PAL.ink, 1);
        drawTextCO(c, String(cb.dmg), x + 22, y + 8, PAL.white, PAL.ink, 1);
      }
    }
    if (opts.netInfo) drawText(c, opts.netInfo, VIEW_W / 2 - textWidth(opts.netInfo) / 2, VIEW_H - 22, opts.netInfo.includes('WAIT') ? PAL.fxY : PAL.bone, 1, PAL.ink);
  }
  // small status icon per signature power, anchored at (x, y)
  drawPowerStatus(c, s, i, x, y, left) {
    const f = s.p[i], id = FD[f.ch].id, dirx = left ? 1 : -1;
    const at = (k) => x + dirx * k * 5 - (left ? 0 : 3);
    c.fillStyle = PAL.ui0;
    if (id === 'ato') for (let k = 0; k < 3; k++) { c.fillStyle = PAL.ui0; c.fillRect(at(k), y - 1, 4, 4); c.fillStyle = k < f.chg ? PAL.gold2 : PAL.ui1; c.fillRect(at(k) + 1, y, 2, 2); }
    if (id === 'adjoa') { c.fillStyle = f.wind ? PAL.ui1 : PAL.white; for (let k = 0; k < 3; k++) c.fillRect(at(0) + k, y + (k % 2), 3, 1); }
    const q = (k) => s.obj.find((o) => o.owner === i && o.k === k);
    if (id === 'efua') { const n = q('node'); c.fillStyle = n ? (nodeInfo(s, n).powered ? PAL.elec : PAL.grey) : PAL.ui1; c.fillRect(at(0), y - 1, 3, 5); }
    if (id === 'kwame') { const b = q('barrier'); for (let k = 0; k < 3; k++) { c.fillStyle = b && k < b.hp ? PAL.wd3 : PAL.ui1; c.fillRect(at(k), y - 1, 4, 4); } }
    if (id === 'akua') { const tr = q('trap'); c.fillStyle = tr ? (trapInfo(tr).armed ? PAL.grn2 : PAL.fxY) : PAL.ui1; c.fillRect(at(0), y, 3, 3); c.fillRect(at(0) + 1, y - 2, 1, 2); }
    if (id === 'yaw') { const p = s.proj.find((o) => o.owner === i && o.mv === 'sp'); c.fillStyle = p ? PAL.ui1 : PAL.fxP; c.fillRect(at(0), y + 1, 4, 1); c.fillRect(at(0) + 1, y, 2, 1); }
  }

  drawAnnouncements(c, s) {
    const cx = VIEW_W / 2, cy = 66;
    const big = (t, col) => drawTextCO(c, t, cx, cy, col, PAL.ink, 3);
    if (s.phase === PH.INTRO) {
      const L = introLength(s), t = s.phaseT - (L - 96);
      if (t < 0) {
        const who = s.phaseT < 56 ? 0 : 1, f = s.p[who];
        drawTextCO(c, FD[f.ch].name, cx, 132, who === 0 ? PAL.p1 : PAL.p2, PAL.ink, 2);
        drawTextCO(c, '"' + FD[f.ch].nick + '"  ' + FD[f.ch].role.toUpperCase(), cx, 148, PAL.white, PAL.ink, 1);
      } else if (t < 60) {
        big(isFinalRound(s) ? 'FINAL ROUND' : 'ROUND ' + s.round, PAL.white);
        if (t < 30) drawTextCO(c, this.stage.def.name + '  ·  PORT NSUO', cx, cy + 22, PAL.bone, PAL.ink, 1);
      } else big('FIGHT!', PAL.fxY);
    } else if (s.phase === PH.ROUNDEND) {
      const w = s.roundWinner;
      if (s.phaseT < 70) {
        const ko = s.p[0].hp <= 0 || s.p[1].hp <= 0;
        big(ko ? (w === -2 ? 'DOUBLE K.O.' : 'K.O.') : 'TIME', ko ? PAL.hpR : PAL.fxY);
      } else {
        big(w === -2 ? 'DRAW' : FD[s.p[w].ch].nick + ' WINS', w === 0 ? PAL.p1 : w === 1 ? PAL.p2 : PAL.white);
        if (w === -2) drawTextCO(c, 'NO POINT AWARDED', cx, cy + 22, PAL.bone, PAL.ink, 1);
      }
    } else if (s.phase === PH.MATCHEND) {
      const w = s.matchWinner;
      c.fillStyle = PAL.ui0; c.globalAlpha = 0.6; c.fillRect(0, 40, VIEW_W, 64); c.globalAlpha = 1;
      if (w === -2) big('DRAW GAME', PAL.white);
      else {
        big(FD[s.p[w].ch].name, w === 0 ? PAL.p1 : PAL.p2);
        drawTextCO(c, 'WINS THE MATCH', cx, cy + 22, PAL.white, PAL.ink, 1);
        drawPortrait(c, FD[s.p[w].ch].id, w === 0 ? 20 : VIEW_W - 52, 52, 'win', w === 1, 32, w === 1 && s.p[0].ch === s.p[1].ch);
      }
    }
  }
  drawSubtitles(c) {
    if (this.settings.subtitles === false) return;
    this.fx.subs.forEach((sb, k) => {
      const t = `${sb.who}: ${sb.text}`, w = textWidth(t) + 8, y = VIEW_H - 32 - k * 10;
      c.globalAlpha = 0.8; c.fillStyle = PAL.ui0; c.fillRect(VIEW_W / 2 - w / 2, y - 2, w, 9); c.globalAlpha = 1;
      drawTextC(c, t, VIEW_W / 2, y, sb.who === 'ANNOUNCER' ? PAL.fxY : PAL.white);
    });
  }
}
