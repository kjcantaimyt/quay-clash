// ─────────────────────────────────────────────────────────────────────────────
// FIGHTER DATA — edit freely. Distances in game pixels, velocities in pixels
// per frame, times in frames (60/s). The simulation converts everything to
// integer sub-pixels at load time, so edits stay deterministic online.
//
// Boxes { x, y, w, h }: x = horizontal CENTRE offset in front of the fighter,
// y = BOTTOM edge above the floor. `hb` hitbox, `hx` extra whiffable hurtbox.
//
// Move keys:  5L 5H 2L 2H jL jH  throw (Throw button)
//   sp   Special button          — each fighter's SIGNATURE POWER
//   spF  Forward + Special        spD  Down + Special
//   jS   Special in the air (only where defined)      su  Super button (needs meter)
//
// Move fields:
//   startup active recovery   frames (first active frame = startup + 1)
//   dmg hitstun blockstun level('mid'|'low'|'high') push[hit,block] hitstop
//   kd launch   knockdown & launch speed      cancel  moves it can cancel into
//   inv pinv ainv [from,to]  strike / projectile / anti-air invulnerability
//   vel [{f,vx,vy}]   velocity changes on move frame f     land  landing recovery
//   cost  meter spent (Supers)    super 1 = triggers the Super freeze & cue
//   proj  projectile spawned on the first active frame (see PROJECTILE FIELDS)
//   grab  command throw { range, dmg, hitFrame, total }  (unblockable)
//   follow [{key, from, to, onContact}]  press Special again in that window → follow-up move
//   rehit [f...]  hitbox re-arms on these move frames (multi-hit)
//   cine {len, hits:[t...], each, launch}  cinematic Super: locks both fighters, scripted hits
//   power-specific blocks: impact, updraft, burst, node, detonate, column,
//   barrier, trap — documented next to each fighter.
// PROJECTILE FIELDS: kind x y w h vx vy g life dmg hitstun blockstun level
//   push hitstop kd launch ground(1 = hugs the floor, jump over it)
//   groundOnly(1 = cannot hit airborne fighters) super(1)
// ─────────────────────────────────────────────────────────────────────────────

const AIR = { jL: 1, jH: 1 };
void AIR;

export const FIGHTERS = [
  // ── 0 ── ATO "ANCHOR" QUAYE — dockside boxing coach ────────────────────────
  {
    id: 'ato', name: 'ATO QUAYE', nick: 'ANCHOR', role: 'Dockside boxing coach',
    hp: 1100, walkF: 1.5, walkB: 1.15, jumpV: 5.5, jumpVx: 1.9, grav: 0.30, jumpSquat: 4,
    pushW: 26, height: 54, color: '#ff5a48', home: 0,
    dashF: { dur: 15, v: [4.4, 4.4, 4.2, 4.0, 3.6, 3.2, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-4.2, -4.2, -4.0, -3.6, -3.2, -2.6, -2.0, -1.4, -0.8, -0.4, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 40, throwDmg: 130,
    hurt: { stand: [{ x: 0, y: 0, w: 24, h: 30 }, { x: 2, y: 30, w: 26, h: 24 }], crouch: [{ x: 1, y: 0, w: 28, h: 34 }], air: [{ x: 0, y: 6, w: 24, h: 40 }] },
    power: 'IMPACT STORE: blocking or taking a hit stores impact (max 3). SPECIAL releases it as a short shockwave — stronger per stored hit, knocks down at 2+. Whiffing it leaves him open.',
    moves: {
      '5L': { name: 'Harbour Jab', startup: 3, active: 2, recovery: 7, dmg: 30, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.6], hitstop: 7,
        hb: { x: 24, y: 38, w: 16, h: 9 }, hx: { x: 18, y: 37, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', '2H', 'sp', 'su'] },
      '5H': { name: 'Bukom Cross', startup: 8, active: 3, recovery: 15, dmg: 85, hitstun: 21, blockstun: 16, level: 'mid', push: [2.8, 3.4], hitstop: 11, heavy: 1,
        hb: { x: 30, y: 37, w: 20, h: 10 }, hx: { x: 22, y: 35, w: 18, h: 12 }, vel: [{ f: 1, vx: 1.6 }, { f: 9, vx: 0 }], cancel: ['sp', 'su'] },
      '2L': { name: 'Body Jab', crouch: 1, startup: 4, active: 2, recovery: 8, dmg: 25, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 24, y: 19, w: 16, h: 10 }, hx: { x: 18, y: 19, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', '2H', 'sp', 'su'] },
      '2H': { name: 'Dock Uppercut', crouch: 1, startup: 6, active: 4, recovery: 19, dmg: 80, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 1, kd: 1, launch: 5.0,
        hb: { x: 10, y: 40, w: 22, h: 32 }, hx: { x: 12, y: 40, w: 14, h: 26 }, ainv: [1, 10], cancel: ['sp', 'su'] },
      jL: { name: 'Elbow Drop', air: 1, startup: 4, active: 6, recovery: 6, dmg: 35, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 14, y: 16, w: 18, h: 16 } },
      jH: { name: 'Hammer Fist', air: 1, startup: 7, active: 5, recovery: 10, dmg: 70, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 16, y: 8, w: 24, h: 20 } },
      throw: { name: 'Dock Toss', startup: 4, active: 2, recovery: 20, dmg: 130 },
      // SIGNATURE POWER. impact: dmg added per stored charge, kd from N charges
      sp: { name: 'Impact Release', startup: 9, active: 4, recovery: 24, dmg: 50, hitstun: 18, blockstun: 12, level: 'mid', push: [3.6, 4.0], hitstop: 12, heavy: 2,
        hb: { x: 20, y: 2, w: 44, h: 52 }, hx: { x: 14, y: 10, w: 22, h: 30 }, impact: { perCharge: 40, kdAt: 2, launchPerCharge: 1.4, max: 3 } },
      spF: { name: 'Tidal Hook', startup: 11, active: 4, recovery: 21, dmg: 110, hitstun: 0, blockstun: 15, level: 'mid', push: [3.0, 4.2], hitstop: 14, heavy: 2, kd: 1, launch: 3.4,
        hb: { x: 28, y: 34, w: 26, h: 18 }, hx: { x: 22, y: 32, w: 18, h: 16 }, pinv: [3, 15], vel: [{ f: 4, vx: 4.6 }, { f: 13, vx: 1.6 }, { f: 17, vx: 0 }],
        follow: [{ key: 'spF2', from: 13, to: 26, onContact: 1 }] },
      // FOLLOW-UP: Special again after Tidal Hook connects
      spF2: { name: 'Undertow', startup: 5, active: 4, recovery: 22, dmg: 70, hitstun: 0, blockstun: 12, level: 'mid', push: [1.0, 3.0], hitstop: 14, heavy: 2, kd: 1, launch: 5.6,
        hb: { x: 18, y: 24, w: 26, h: 40 }, vel: [{ f: 1, vx: 2.2 }, { f: 7, vx: 0 }] },
      spD: { name: 'Corner Counter', startup: 3, active: 20, recovery: 18, counter: 1 },
      ctr: { name: 'Counter Upper', startup: 0, active: 1, recovery: 24, inv: [0, 24], dmg: 90, launch: 6.0 },
      su: { name: 'Seabreak Rush', super: 1, cost: 1000, startup: 8, active: 10, recovery: 30, inv: [1, 14], dmg: 120, cine: { len: 64, hits: [10, 20, 30, 40, 50], each: 26, launch: 6.5 }, hitstun: 0, blockstun: 20, level: 'mid',
        push: [2, 5], hitstop: 26, heavy: 3, kd: 1, launch: 5.4, hb: { x: 22, y: 26, w: 30, h: 26 }, vel: [{ f: 8, vx: 6.6 }, { f: 18, vx: 0 }] },
    },
  },
  // ── 1 ── ADJOA "SPOKES" MENSAH — bicycle courier ───────────────────────────
  {
    id: 'adjoa', name: 'ADJOA MENSAH', nick: 'SPOKES', role: 'Bicycle courier',
    hp: 950, walkF: 2.1, walkB: 1.75, jumpV: 6.0, jumpVx: 2.3, grav: 0.30, jumpSquat: 4,
    pushW: 22, height: 60, color: '#36d6bc', home: 6,
    dashF: { dur: 17, v: [5.2, 5.2, 5.0, 4.8, 4.4, 4.0, 3.4, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0] },
    dashB: { dur: 19, inv: [1, 7], v: [-4.8, -4.8, -4.6, -4.2, -3.6, -3.0, -2.4, -1.6, -1.0, -0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 34, throwDmg: 100,
    hurt: { stand: [{ x: 0, y: 0, w: 20, h: 32 }, { x: 1, y: 32, w: 20, h: 28 }], crouch: [{ x: 1, y: 0, w: 24, h: 36 }], air: [{ x: 0, y: 8, w: 20, h: 44 }] },
    power: 'TAILWIND: SPECIAL on the ground is a wind-assisted leap. SPECIAL in the air spends her one wind burst per jump to dash in the held direction (or up). After a burst she lands with 14 frames of recovery.',
    moves: {
      '5L': { name: 'Snap Kick', startup: 5, active: 3, recovery: 9, dmg: 28, hitstun: 14, blockstun: 11, level: 'mid', push: [2.2, 2.8], hitstop: 7,
        hb: { x: 29, y: 28, w: 20, h: 9 }, hx: { x: 22, y: 27, w: 18, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Courier Roundhouse', startup: 10, active: 3, recovery: 19, dmg: 80, hitstun: 21, blockstun: 13, level: 'mid', push: [2.8, 3.2], hitstop: 11, heavy: 1,
        hb: { x: 38, y: 36, w: 20, h: 12 }, hx: { x: 30, y: 35, w: 24, h: 12 }, cancel: ['spF', 'spD', 'su'] },
      '2L': { name: 'Toe Poke', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 22, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 28, y: 2, w: 16, h: 8 }, hx: { x: 22, y: 2, w: 16, h: 9 }, cancel: ['2L', '5L', '5H', 'spF', 'spD', 'su'] },
      '2H': { name: 'Slide Sweep', crouch: 1, startup: 9, active: 5, recovery: 20, dmg: 70, hitstun: 0, blockstun: 12, level: 'low', push: [1.6, 3.0], hitstop: 10, heavy: 1, kd: 1, launch: 1.8,
        hb: { x: 30, y: 2, w: 30, h: 10 }, hx: { x: 24, y: 2, w: 24, h: 10 }, vel: [{ f: 4, vx: 3.0 }, { f: 14, vx: 0 }], cancel: ['spF', 'su'] },
      jL: { name: 'Flying Knee', air: 1, startup: 4, active: 6, recovery: 6, dmg: 32, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 12, y: 20, w: 16, h: 16 } },
      jH: { name: 'Dispatch Kick', air: 1, startup: 7, active: 7, recovery: 8, dmg: 65, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 23, y: 10, w: 28, h: 13 } },
      throw: { name: 'Handlebar Swing', startup: 4, active: 2, recovery: 20, dmg: 100 },
      // SIGNATURE POWER (ground): wind leap. updraft: launch velocities
      sp: { name: 'Updraft', startup: 5, active: 0, recovery: 0, updraft: { vy: 7.0, vx: 2.8 } },
      // SIGNATURE POWER (air): one burst per jump. burst: dash speeds, landing recovery
      jS: { name: 'Wind Burst', air: 1, startup: 2, active: 12, recovery: 4, burst: { vx: 4.6, vy: 1.4, up: 5.6, land: 14 } },
      spF: { name: 'Express Parcel', startup: 13, active: 1, recovery: 22,
        proj: { kind: 'parcel', x: 22, y: 30, w: 14, h: 12, vx: 3.4, life: 240, dmg: 70, hitstun: 19, blockstun: 15, level: 'mid', push: [2.4, 2.8], hitstop: 9 } },
      spD: { name: 'Spoke Wheel', startup: 5, active: 10, recovery: 4, dmg: 75, hitstun: 0, blockstun: 18, level: 'mid', push: [1.0, 3.0], hitstop: 14, heavy: 2, kd: 1, launch: 5.6,
        hb: { x: 14, y: 26, w: 28, h: 34 }, inv: [1, 7], land: 20, vel: [{ f: 3, vx: 1.5, vy: 6.6 }], rehit: [11],
        follow: [{ key: 'spD2', from: 10, to: 19 }] },
      // FOLLOW-UP (air): Special again at the top of Spoke Wheel → dive kick
      spD2: { name: 'Kickstand Drop', air: 1, startup: 3, active: 16, recovery: 4, dmg: 60, hitstun: 18, blockstun: 14, level: 'high', push: [2.0, 2.6], hitstop: 10, heavy: 1,
        hb: { x: 14, y: -4, w: 26, h: 22 }, land: 12, vel: [{ f: 1, vx: 3.6, vy: -4.5 }] },
      su: { name: 'Rush Hour', super: 1, cost: 1000, startup: 6, active: 16, recovery: 26, inv: [1, 12], dmg: 110, cine: { len: 60, hits: [8, 16, 24, 32, 40, 48], each: 22, launch: 6 }, hitstun: 0, blockstun: 18, level: 'mid',
        push: [2, 5], hitstop: 24, heavy: 3, kd: 1, launch: 5.6, hb: { x: 24, y: 18, w: 30, h: 30 }, vel: [{ f: 6, vx: 7.2 }, { f: 22, vx: 0 }] },
    },
  },
  // ── 2 ── EFUA "LIVE WIRE" OWUSU — harbour electrician ──────────────────────
  {
    id: 'efua', name: 'EFUA OWUSU', nick: 'LIVE WIRE', role: 'Harbour electrician',
    hp: 1000, walkF: 1.7, walkB: 1.4, jumpV: 5.7, jumpVx: 2.0, grav: 0.30, jumpSquat: 4,
    pushW: 24, height: 58, color: '#ffa03a', home: 5,
    dashF: { dur: 16, v: [4.6, 4.6, 4.4, 4.0, 3.6, 3.0, 2.4, 1.8, 1.2, 0.6, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-4.4, -4.4, -4.0, -3.6, -3.0, -2.4, -1.8, -1.2, -0.6, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 36, throwDmg: 110,
    hurt: { stand: [{ x: 0, y: 0, w: 22, h: 30 }, { x: 1, y: 30, w: 22, h: 28 }], crouch: [{ x: 1, y: 0, w: 26, h: 35 }], air: [{ x: 0, y: 7, w: 22, h: 42 }] },
    power: 'LIVE NODE: SPECIAL plants one node ahead (replanting moves it). It arms after a moment, then zaps its lane on a steady rhythm. Any hit or projectile destroys it, and it goes dark while Efua is pushed far away from it.',
    moves: {
      '5L': { name: 'Wrench Tap', startup: 4, active: 2, recovery: 8, dmg: 28, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.6], hitstop: 7,
        hb: { x: 26, y: 34, w: 18, h: 10 }, hx: { x: 20, y: 33, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Cable Whip', startup: 11, active: 3, recovery: 18, dmg: 75, hitstun: 20, blockstun: 13, level: 'mid', push: [2.6, 3.0], hitstop: 11, heavy: 1,
        hb: { x: 40, y: 30, w: 26, h: 10 }, hx: { x: 30, y: 30, w: 22, h: 10 }, cancel: ['sp', 'spF', 'su'] },
      '2L': { name: 'Toolbelt Jab', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 24, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 24, y: 4, w: 16, h: 10 }, hx: { x: 18, y: 4, w: 14, h: 10 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'su'] },
      '2H': { name: 'Floor Spark', crouch: 1, startup: 9, active: 4, recovery: 20, dmg: 68, hitstun: 0, blockstun: 12, level: 'low', push: [1.6, 3.0], hitstop: 10, heavy: 1, kd: 1, launch: 2.0,
        hb: { x: 34, y: 0, w: 32, h: 9 }, hx: { x: 22, y: 2, w: 18, h: 10 }, cancel: ['spF', 'su'] },
      jL: { name: 'Hard-Hat Butt', air: 1, startup: 5, active: 5, recovery: 6, dmg: 32, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 12, y: 26, w: 18, h: 16 } },
      jH: { name: 'Insulated Drop', air: 1, startup: 8, active: 5, recovery: 9, dmg: 66, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 16, y: 6, w: 24, h: 18 } },
      throw: { name: 'Ground Fault', startup: 4, active: 2, recovery: 20, dmg: 110 },
      // SIGNATURE POWER. node: plant distance; RULES.node holds rhythm & boxes
      sp: { name: 'Live Node', startup: 12, active: 1, recovery: 16, node: { x: 70 } },
      spF: { name: 'Arc Lash', startup: 12, active: 4, recovery: 20, dmg: 80, hitstun: 20, blockstun: 13, level: 'mid', push: [2.6, 3.0], hitstop: 12, heavy: 2,
        hb: { x: 52, y: 26, w: 36, h: 14 }, hx: { x: 30, y: 26, w: 26, h: 12 }, follow: [{ key: 'spF2', from: 13, to: 28, onContact: 1 }] },
      // FOLLOW-UP: Special again after Arc Lash connects → two-hit lash that reels them in
      spF2: { name: 'Circuit Close', startup: 6, active: 8, recovery: 18, dmg: 40, hitstun: 18, blockstun: 12, level: 'mid', push: [-1.4, 1.0], hitstop: 9, heavy: 2,
        hb: { x: 58, y: 22, w: 52, h: 18 }, rehit: [11] },
      // detonate: if a node is out, it explodes too (consumes it)
      spD: { name: 'Surge', startup: 7, active: 5, recovery: 22, dmg: 70, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 2, kd: 1, launch: 4.6,
        hb: { x: 10, y: 40, w: 26, h: 30 }, ainv: [1, 9], detonate: { dmg: 110, w: 46, h: 60, hitstun: 0, blockstun: 16, kd: 1, launch: 4.0 } },
      su: { name: 'Blackout Grid', super: 1, cost: 1000, startup: 16, active: 1, recovery: 34, inv: [1, 20],
        column: { w: 34, h: 190, life: 14, delay: 6, dmg: 130, cine: { len: 60, hits: [8, 16, 24, 32, 40], each: 24, launch: 7 }, hitstun: 0, blockstun: 22, level: 'mid', push: [1.5, 3], hitstop: 26, kd: 1, launch: 6.0 } },
    },
  },
  // ── 3 ── NANA YAW "BIG SIGNAL" DARKO — community radio host ────────────────
  {
    id: 'yaw', name: 'NANA YAW DARKO', nick: 'BIG SIGNAL', role: 'Community radio host',
    hp: 1050, walkF: 1.55, walkB: 1.25, jumpV: 5.4, jumpVx: 1.8, grav: 0.30, jumpSquat: 4,
    pushW: 26, height: 56, color: '#c890ff', home: 3,
    dashF: { dur: 15, v: [4.2, 4.2, 4.0, 3.6, 3.2, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-4.0, -4.0, -3.8, -3.4, -2.8, -2.2, -1.6, -1.0, -0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 38, throwDmg: 120,
    hurt: { stand: [{ x: 0, y: 0, w: 24, h: 30 }, { x: 2, y: 30, w: 26, h: 26 }], crouch: [{ x: 1, y: 0, w: 28, h: 34 }], air: [{ x: 0, y: 6, w: 24, h: 40 }] },
    power: 'SOUND PULSE: SPECIAL sends a pulse rolling along the floor that controls midrange and fades out at about half a screen. It hugs the ground — jump over it.',
    moves: {
      '5L': { name: 'Mic Tap', startup: 4, active: 2, recovery: 8, dmg: 28, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.6], hitstop: 7,
        hb: { x: 24, y: 36, w: 16, h: 10 }, hx: { x: 18, y: 35, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'su'] },
      '5H': { name: 'Big Voice Palm', startup: 9, active: 3, recovery: 17, dmg: 82, hitstun: 21, blockstun: 15, level: 'mid', push: [3.0, 3.4], hitstop: 11, heavy: 1,
        hb: { x: 30, y: 30, w: 22, h: 16 }, hx: { x: 22, y: 30, w: 18, h: 14 }, cancel: ['sp', 'spF', 'su'] },
      '2L': { name: 'Shin Kick', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 22, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 26, y: 2, w: 16, h: 9 }, hx: { x: 20, y: 2, w: 14, h: 9 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'su'] },
      '2H': { name: 'Headphone Swing', crouch: 1, startup: 7, active: 4, recovery: 19, dmg: 78, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 1, kd: 1, launch: 4.8,
        hb: { x: 14, y: 38, w: 24, h: 30 }, ainv: [1, 9], cancel: ['sp', 'su'] },
      jL: { name: 'Shoulder Check', air: 1, startup: 5, active: 5, recovery: 6, dmg: 34, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 14, y: 20, w: 18, h: 18 } },
      jH: { name: 'Studio Splash', air: 1, startup: 8, active: 5, recovery: 9, dmg: 68, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 14, y: 4, w: 28, h: 20 } },
      throw: { name: 'Dead Air', startup: 4, active: 2, recovery: 20, dmg: 120 },
      // SIGNATURE POWER: ground pulse (ground: 1 = low height, jump it)
      sp: { name: 'Sound Pulse', startup: 12, active: 1, recovery: 22,
        proj: { kind: 'pulse', ground: 1, x: 20, y: 0, w: 20, h: 12, vx: 3.0, life: 54, dmg: 60, hitstun: 18, blockstun: 13, level: 'mid', push: [2.4, 2.8], hitstop: 9 } },
      spF: { name: 'Feedback', follow: [{ key: 'spF2', from: 10, to: 24 }], startup: 8, active: 4, recovery: 18, dmg: 55, hitstun: 22, blockstun: 16, level: 'mid', push: [4.6, 5.4], hitstop: 10, heavy: 1,
        hb: { x: 30, y: 14, w: 32, h: 40 }, hx: { x: 20, y: 20, w: 18, h: 20 } },
      // FOLLOW-UP: Special again during Feedback → three-hit encore blast
      spF2: { name: 'Encore', startup: 10, active: 12, recovery: 20, dmg: 30, hitstun: 16, blockstun: 10, level: 'mid', push: [1.6, 2.0], hitstop: 8, heavy: 2,
        hb: { x: 46, y: 8, w: 56, h: 52 }, rehit: [15, 19] },
      spD: { name: 'Mic Drop', startup: 16, active: 5, recovery: 14, dmg: 85, hitstun: 20, blockstun: 14, level: 'high', push: [2.4, 2.8], hitstop: 12, heavy: 2,
        hb: { x: 18, y: 0, w: 26, h: 20 }, land: 8, vel: [{ f: 1, vx: 1.9, vy: 3.4 }] },
      su: { name: 'On Air', super: 1, cost: 1000, startup: 14, active: 1, recovery: 40, inv: [1, 18],
        proj: { kind: 'wave', super: 1, x: 24, y: 0, w: 30, h: 76, vx: 4.2, life: 140, dmg: 130, cine: { len: 56, hits: [8, 16, 24, 32, 40], each: 22, launch: 5.5 }, hitstun: 0, blockstun: 22, level: 'mid', push: [2, 3], hitstop: 24, kd: 1, launch: 5.0 } },
    },
  },
  // ── 4 ── KWAME "KEEL" TETTEH — boatbuilder ─────────────────────────────────
  {
    id: 'kwame', name: 'KWAME TETTEH', nick: 'KEEL', role: 'Boatbuilder',
    hp: 1250, walkF: 1.25, walkB: 1.0, jumpV: 5.0, jumpVx: 1.6, grav: 0.30, jumpSquat: 5,
    pushW: 30, height: 62, color: '#d8a060', home: 4,
    dashF: { dur: 16, v: [3.8, 3.8, 3.6, 3.4, 3.0, 2.6, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 5], v: [-3.6, -3.6, -3.4, -3.0, -2.6, -2.0, -1.4, -0.8, -0.4, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 44, throwDmg: 140,
    hurt: { stand: [{ x: 0, y: 0, w: 28, h: 32 }, { x: 2, y: 32, w: 30, h: 30 }], crouch: [{ x: 1, y: 0, w: 32, h: 38 }], air: [{ x: 0, y: 6, w: 28, h: 46 }] },
    power: 'PLANK BARRIER: SPECIAL raises a timber wall in front of him. It stops three strikes or projectiles, then breaks, and it rots away after about two seconds either way. FORWARD+SPECIAL is the slow, huge Keel Haul throw.',
    moves: {
      '5L': { name: 'Chisel Jab', startup: 5, active: 2, recovery: 9, dmg: 32, hitstun: 14, blockstun: 11, level: 'mid', push: [2.2, 2.8], hitstop: 8,
        hb: { x: 26, y: 38, w: 18, h: 10 }, hx: { x: 20, y: 37, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spD', 'su'] },
      '5H': { name: 'Mallet Swing', startup: 12, active: 4, recovery: 20, dmg: 100, hitstun: 22, blockstun: 16, level: 'mid', push: [3.2, 3.8], hitstop: 13, heavy: 2,
        hb: { x: 34, y: 26, w: 28, h: 24 }, hx: { x: 26, y: 26, w: 22, h: 20 }, cancel: ['sp', 'spD', 'su'] },
      '2L': { name: 'Shin Prod', crouch: 1, startup: 6, active: 2, recovery: 10, dmg: 26, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 26, y: 2, w: 18, h: 9 }, hx: { x: 20, y: 2, w: 14, h: 9 }, cancel: ['2L', '5L', '5H', 'sp', 'su'] },
      '2H': { name: 'Low Mallet', crouch: 1, startup: 11, active: 5, recovery: 22, dmg: 88, hitstun: 0, blockstun: 13, level: 'low', push: [1.6, 3.2], hitstop: 12, heavy: 2, kd: 1, launch: 2.2,
        hb: { x: 32, y: 0, w: 30, h: 12 }, hx: { x: 24, y: 2, w: 20, h: 12 }, cancel: ['sp', 'su'] },
      jL: { name: 'Knee Brace', air: 1, startup: 5, active: 5, recovery: 7, dmg: 36, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 8, hb: { x: 14, y: 18, w: 18, h: 18 } },
      jH: { name: 'Hull Drop', air: 1, startup: 9, active: 6, recovery: 10, dmg: 90, hitstun: 20, blockstun: 16, level: 'high', push: [2.4, 2.8], hitstop: 12, heavy: 2, hb: { x: 16, y: 4, w: 28, h: 22 } },
      throw: { name: 'Shipwright Lift', startup: 5, active: 2, recovery: 22, dmg: 140 },
      // SIGNATURE POWER. barrier: distance, size, hits it can take, lifetime
      sp: { name: 'Plank Barrier', startup: 10, active: 1, recovery: 14, barrier: { x: 28, w: 12, h: 60, hp: 3, life: 130 } },
      // slow, powerful command throw (part of the same power kit)
      spF: { name: 'Keel Haul', startup: 14, active: 3, recovery: 30, grab: { range: 50, dmg: 190, hitFrame: 30, total: 50 } },
      spD: { name: 'Mallet Slam', startup: 18, active: 5, recovery: 22, dmg: 115, hitstun: 0, blockstun: 16, level: 'high', push: [1.4, 3.4], hitstop: 16, heavy: 2, kd: 1, launch: 3.0,
        hb: { x: 32, y: 0, w: 32, h: 26 }, hx: { x: 24, y: 10, w: 20, h: 24 }, vel: [{ f: 2, vx: 1.4 }, { f: 17, vx: 0 }],
        follow: [{ key: 'spD2', from: 24, to: 40, onContact: 1 }] },
      // FOLLOW-UP: Special again after Mallet Slam connects → second, sweeping swing
      spD2: { name: 'Second Swing', startup: 9, active: 4, recovery: 24, dmg: 90, hitstun: 0, blockstun: 14, level: 'mid', push: [1.4, 3.6], hitstop: 14, heavy: 2, kd: 1, launch: 4.2,
        hb: { x: 38, y: 14, w: 40, h: 40 }, vel: [{ f: 1, vx: 2.6 }, { f: 10, vx: 0 }] },
      su: { name: 'Launch Day', super: 1, cost: 1000, startup: 4, active: 4, recovery: 44, inv: [1, 8], grab: { range: 66, dmg: 210, hitFrame: 50, total: 76, superGrab: 1, ticks: [18, 26, 34, 42], tickDmg: 30 } },
    },
  },
  // ── 5 ── AKUA "GREEN THUMB" SARPONG — rooftop gardener ─────────────────────
  {
    id: 'akua', name: 'AKUA SARPONG', nick: 'GREEN THUMB', role: 'Rooftop gardener',
    hp: 950, walkF: 1.6, walkB: 1.4, jumpV: 5.6, jumpVx: 2.0, grav: 0.30, jumpSquat: 4,
    pushW: 22, height: 52, color: '#7ae060', home: 2,
    dashF: { dur: 16, v: [4.4, 4.4, 4.2, 3.8, 3.4, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-4.2, -4.2, -4.0, -3.6, -3.0, -2.4, -1.8, -1.2, -0.6, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 34, throwDmg: 100,
    hurt: { stand: [{ x: 0, y: 0, w: 20, h: 28 }, { x: 1, y: 28, w: 20, h: 24 }], crouch: [{ x: 1, y: 0, w: 24, h: 32 }], air: [{ x: 0, y: 6, w: 20, h: 40 }] },
    power: 'VINE TRAP: SPECIAL plants a seed ahead. A sprout is visible for 45 frames before it arms; then anyone who steps on it is snared. One trap at a time — planting again moves it.',
    moves: {
      '5L': { name: 'Seed Flick', startup: 4, active: 2, recovery: 8, dmg: 24, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.6], hitstop: 7,
        hb: { x: 24, y: 30, w: 16, h: 10 }, hx: { x: 18, y: 30, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Hoe Hook', startup: 12, active: 3, recovery: 19, dmg: 78, hitstun: 21, blockstun: 13, level: 'mid', push: [2.6, 3.0], hitstop: 11, heavy: 1,
        hb: { x: 40, y: 22, w: 26, h: 16 }, hx: { x: 30, y: 24, w: 22, h: 14 }, cancel: ['sp', 'spF', 'su'] },
      '2L': { name: 'Trowel Poke', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 22, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 24, y: 2, w: 16, h: 8 }, hx: { x: 18, y: 2, w: 14, h: 8 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'su'] },
      '2H': { name: 'Root Sweep', crouch: 1, startup: 10, active: 5, recovery: 21, dmg: 70, hitstun: 0, blockstun: 12, level: 'low', push: [1.6, 3.0], hitstop: 10, heavy: 1, kd: 1, launch: 1.8,
        hb: { x: 34, y: 0, w: 32, h: 10 }, hx: { x: 24, y: 2, w: 22, h: 10 }, cancel: ['sp', 'su'] },
      jL: { name: 'Basket Bump', air: 1, startup: 4, active: 6, recovery: 6, dmg: 30, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 12, y: 18, w: 16, h: 16 } },
      jH: { name: 'Watering Can', air: 1, startup: 8, active: 6, recovery: 8, dmg: 64, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 18, y: 4, w: 26, h: 18 } },
      throw: { name: 'Repotting', startup: 4, active: 2, recovery: 20, dmg: 100 },
      // SIGNATURE POWER. trap: plant distance, size, arming delay, lifetime, snare
      sp: { name: 'Vine Trap', startup: 12, active: 1, recovery: 16, trap: { x: 90, w: 30, arm: 45, life: 240, dmg: 40, snare: 56 } },
      spF: { name: 'Pepper Pod', startup: 12, active: 1, recovery: 20,
        proj: { kind: 'pepper', x: 14, y: 40, w: 10, h: 10, vx: 2.6, vy: 3.8, g: 0.24, life: 120, dmg: 60, hitstun: 18, blockstun: 13, level: 'mid', push: [2.2, 2.6], hitstop: 9 } },
      spD: { name: 'Thorn Hedge', startup: 8, active: 6, recovery: 20, dmg: 75, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 2, kd: 1, launch: 4.6,
        hb: { x: 22, y: 20, w: 24, h: 46 }, ainv: [1, 10], follow: [{ key: 'spD2', from: 9, to: 26 }] },
      // FOLLOW-UP: Special again during Thorn Hedge → vines burst along the floor
      spD2: { name: 'Bramble Burst', startup: 8, active: 6, recovery: 20, dmg: 55, hitstun: 0, blockstun: 12, level: 'low', push: [1.2, 2.8], hitstop: 10, heavy: 2, kd: 1, launch: 1.8,
        hb: { x: 46, y: 0, w: 44, h: 10 } },
      su: { name: 'Harvest Season', super: 1, cost: 1000, startup: 12, active: 1, recovery: 36, inv: [1, 16],
        proj: { kind: 'vinewave', super: 1, ground: 1, groundOnly: 1, x: 20, y: 0, w: 26, h: 42, vx: 4.8, life: 100, dmg: 120, cine: { len: 60, hits: [10, 20, 30, 40], each: 26, launch: 6 }, hitstun: 0, blockstun: 22, level: 'mid', push: [2, 3], hitstop: 24, kd: 1, launch: 5.0 } },
    },
  },
  // ── 6 ── ESI "FARE" BOATENG — trotro mate (minibus conductor) ──────────────
  {
    id: 'esi', name: 'ESI BOATENG', nick: 'FARE', role: 'Trotro mate',
    hp: 980, walkF: 1.9, walkB: 1.45, jumpV: 5.7, jumpVx: 2.1, grav: 0.31, jumpSquat: 3,
    pushW: 22, height: 54, color: '#4a9ae8', home: 9,
    dashF: { dur: 15, v: [5.4, 5.4, 5.2, 4.8, 4.2, 3.6, 2.8, 2.0, 1.2, 0.6, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 7], v: [-4.6, -4.6, -4.4, -4.0, -3.4, -2.8, -2.0, -1.4, -0.8, -0.4, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 36, throwDmg: 115,
    hurt: { stand: [{ x: 0, y: 0, w: 20, h: 30 }, { x: 1, y: 30, w: 20, h: 24 }], crouch: [{ x: 1, y: 0, w: 24, h: 33 }], air: [{ x: 0, y: 8, w: 20, h: 40 }] },
    power: 'NEXT STOP: SPECIAL is a sprint that runs straight THROUGH the opponent and ends in a backward elbow, so it hits them from behind. Press Special again as it connects for Door Slam. It slips through projectiles early on, but a whiffed run leaves her open.',
    moves: {
      '5L': { name: 'Fare Tap', startup: 3, active: 2, recovery: 7, dmg: 26, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 22, y: 36, w: 16, h: 9 }, hx: { x: 16, y: 35, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', '2H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Stop Sign', startup: 7, active: 3, recovery: 15, dmg: 76, hitstun: 21, blockstun: 15, level: 'mid', push: [2.6, 3.2], hitstop: 10, heavy: 1,
        hb: { x: 28, y: 30, w: 22, h: 14 }, hx: { x: 20, y: 30, w: 18, h: 12 }, vel: [{ f: 1, vx: 1.2 }, { f: 8, vx: 0 }], cancel: ['sp', 'spF', 'spD', 'su'] },
      '2L': { name: 'Kerb Kick', crouch: 1, startup: 4, active: 2, recovery: 8, dmg: 22, hitstun: 13, blockstun: 10, level: 'low', push: [1.8, 2.2], hitstop: 7,
        hb: { x: 26, y: 2, w: 18, h: 9 }, hx: { x: 20, y: 2, w: 14, h: 9 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '2H': { name: 'Gutter Sweep', crouch: 1, startup: 8, active: 4, recovery: 20, dmg: 68, hitstun: 0, blockstun: 12, level: 'low', push: [1.6, 3.0], hitstop: 10, heavy: 1, kd: 1, launch: 1.8,
        hb: { x: 30, y: 0, w: 30, h: 10 }, hx: { x: 22, y: 2, w: 20, h: 10 }, cancel: ['sp', 'su'] },
      jL: { name: 'Hop On', air: 1, startup: 4, active: 6, recovery: 6, dmg: 32, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 12, y: 14, w: 18, h: 16 } },
      jH: { name: 'Roof Drop', air: 1, startup: 7, active: 5, recovery: 9, dmg: 64, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 14, y: 2, w: 24, h: 20 } },
      throw: { name: 'All Aboard', startup: 4, active: 2, recovery: 20, dmg: 115 },
      // SIGNATURE POWER. phase: [from, to] = runs through the opponent (no push collision);
      // the hitbox sits BEHIND her (negative x) so it lands after she has crossed over.
      sp: { name: 'Next Stop', startup: 15, active: 4, recovery: 16, dmg: 62, hitstun: 22, blockstun: 14, level: 'mid', push: [2.4, 3.0], hitstop: 11, heavy: 2,
        hb: { x: -20, y: 18, w: 30, h: 32 }, hx: { x: 0, y: 10, w: 20, h: 30 }, phase: [1, 15], pinv: [3, 11],
        vel: [{ f: 1, vx: 5.2 }, { f: 13, vx: 0 }], follow: [{ key: 'sp2', from: 16, to: 30, onContact: 1 }] },
      // FOLLOW-UP: Special again as Next Stop connects → two backhand door slams
      sp2: { name: 'Door Slam', startup: 6, active: 8, recovery: 20, dmg: 34, hitstun: 0, blockstun: 12, level: 'mid', push: [1.2, 2.8], hitstop: 10, heavy: 2, kd: 1, launch: 4.2,
        hb: { x: -18, y: 14, w: 30, h: 36 }, rehit: [10] },
      spF: { name: 'Change Purse', startup: 13, active: 1, recovery: 19,
        proj: { kind: 'purse', x: 12, y: 44, w: 10, h: 10, vx: 2.3, vy: 4.0, g: 0.25, life: 110, dmg: 55, hitstun: 18, blockstun: 12, level: 'high', push: [2.0, 2.4], hitstop: 9 } },
      spD: { name: 'Roof Rack', startup: 5, active: 7, recovery: 18, dmg: 78, hitstun: 0, blockstun: 14, level: 'mid', push: [1.0, 3.0], hitstop: 13, heavy: 2, kd: 1, launch: 5.2,
        hb: { x: 14, y: 30, w: 22, h: 34 }, ainv: [1, 9], land: 8, vel: [{ f: 3, vx: 1.2, vy: 4.8 }] },
      su: { name: 'Full Load', super: 1, cost: 1000, startup: 6, active: 14, recovery: 26, inv: [1, 12], dmg: 115, cine: { len: 60, hits: [8, 16, 24, 32, 40, 48], each: 22, launch: 6 }, hitstun: 0, blockstun: 18, level: 'mid',
        push: [2, 5], hitstop: 24, heavy: 3, kd: 1, launch: 5.6, hb: { x: 22, y: 18, w: 30, h: 30 }, vel: [{ f: 6, vx: 7.0 }, { f: 20, vx: 0 }] },
    },
  },
  // ── 7 ── KOFI "BEACON" ANSAH — lighthouse keeper ───────────────────────────
  {
    id: 'kofi', name: 'KOFI ANSAH', nick: 'BEACON', role: 'Lighthouse keeper',
    hp: 1080, walkF: 1.35, walkB: 1.1, jumpV: 5.2, jumpVx: 1.7, grav: 0.30, jumpSquat: 5,
    pushW: 26, height: 58, color: '#e8786a', home: 7,
    dashF: { dur: 16, v: [4.0, 4.0, 3.8, 3.6, 3.2, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-3.8, -3.8, -3.6, -3.2, -2.8, -2.2, -1.6, -1.0, -0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 40, throwDmg: 125,
    hurt: { stand: [{ x: 0, y: 0, w: 24, h: 30 }, { x: 2, y: 30, w: 26, h: 28 }], crouch: [{ x: 1, y: 0, w: 28, h: 35 }], air: [{ x: 0, y: 6, w: 24, h: 42 }] },
    power: 'LAMP SWEEP: SPECIAL sends a slow beam of lamplight across the screen at head height. Standing or jumping opponents get hit; crouching ducks right under it. FORWARD+SPECIAL fires a flare up at jumpers, and DOWN+SPECIAL is a slow overhead lantern swing.',
    moves: {
      '5L': { name: 'Lamp Poke', startup: 5, active: 2, recovery: 9, dmg: 28, hitstun: 14, blockstun: 11, level: 'mid', push: [2.2, 2.6], hitstop: 7,
        hb: { x: 30, y: 36, w: 24, h: 8 }, hx: { x: 22, y: 35, w: 18, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Telescope Swing', startup: 10, active: 4, recovery: 18, dmg: 84, hitstun: 22, blockstun: 16, level: 'mid', push: [3.0, 3.6], hitstop: 11, heavy: 1,
        hb: { x: 36, y: 26, w: 32, h: 18 }, hx: { x: 26, y: 26, w: 24, h: 16 }, cancel: ['sp', 'spF', 'spD', 'su'] },
      '2L': { name: 'Boot Tap', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 24, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 26, y: 2, w: 16, h: 9 }, hx: { x: 20, y: 2, w: 14, h: 9 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '2H': { name: 'Wick Riser', crouch: 1, startup: 7, active: 5, recovery: 20, dmg: 78, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 1, kd: 1, launch: 5.0,
        hb: { x: 14, y: 40, w: 24, h: 34 }, hx: { x: 12, y: 40, w: 16, h: 28 }, ainv: [1, 10], cancel: ['sp', 'spF', 'su'] },
      jL: { name: 'Gull Kick', air: 1, startup: 5, active: 5, recovery: 6, dmg: 32, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 14, y: 16, w: 18, h: 16 } },
      jH: { name: 'Storm Drop', air: 1, startup: 8, active: 5, recovery: 10, dmg: 70, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 16, y: 4, w: 28, h: 20 } },
      throw: { name: "Keeper's Lock", startup: 4, active: 2, recovery: 20, dmg: 125 },
      // SIGNATURE POWER: a head-height beam. y 40 puts it above every crouching hurtbox.
      sp: { name: 'Lamp Sweep', startup: 14, active: 1, recovery: 22,
        proj: { kind: 'beam', x: 26, y: 40, w: 36, h: 12, vx: 2.2, life: 110, dmg: 58, hitstun: 19, blockstun: 14, level: 'mid', push: [2.4, 2.8], hitstop: 9 } },
      spF: { name: 'Distress Flare', startup: 10, active: 1, recovery: 22,
        proj: { kind: 'flare', x: 16, y: 46, w: 12, h: 12, vx: 2.6, vy: 3.6, life: 44, dmg: 62, hitstun: 0, blockstun: 12, level: 'mid', push: [1.6, 2.4], hitstop: 10, kd: 1, launch: 4.4 } },
      spD: { name: "Keeper's Lantern", startup: 19, active: 4, recovery: 16, dmg: 82, hitstun: 20, blockstun: 14, level: 'high', push: [2.4, 2.8], hitstop: 12, heavy: 2,
        hb: { x: 28, y: 0, w: 28, h: 42 }, hx: { x: 20, y: 10, w: 20, h: 30 }, follow: [{ key: 'spD2', from: 20, to: 34, onContact: 1 }] },
      // FOLLOW-UP: Special again as the lantern lands → the wick flares twice
      spD2: { name: 'Wick Burst', startup: 6, active: 8, recovery: 22, dmg: 34, hitstun: 0, blockstun: 12, level: 'mid', push: [1.2, 2.8], hitstop: 10, heavy: 2, kd: 1, launch: 4.8,
        hb: { x: 30, y: 8, w: 40, h: 42 }, rehit: [10] },
      su: { name: 'Lighthouse', super: 1, cost: 1000, startup: 14, active: 1, recovery: 38, inv: [1, 18],
        proj: { kind: 'lighthouse', super: 1, x: 30, y: 12, w: 40, h: 52, vx: 5.0, life: 100, dmg: 130, cine: { len: 60, hits: [8, 16, 24, 32, 40], each: 24, launch: 6 }, hitstun: 0, blockstun: 22, level: 'mid', push: [2, 3], hitstop: 24, kd: 1, launch: 5.0 } },
    },
  },
  // ── 8 ── CAPTAIN NAA ADJELEY — Salt Wind fleet (SHOP EXCLUSIVE) ────────────
  {
    id: 'naa', name: 'NAA ADJELEY', nick: 'CAPTAIN', role: 'Salt Wind captain', exclusive: 1,
    hp: 1020, walkF: 1.75, walkB: 1.4, jumpV: 5.7, jumpVx: 2.0, grav: 0.30, jumpSquat: 4,
    pushW: 24, height: 58, color: '#4ad0d8', home: 1,
    dashF: { dur: 16, v: [4.8, 4.8, 4.6, 4.2, 3.8, 3.2, 2.6, 2.0, 1.2, 0.6, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 6], v: [-4.4, -4.4, -4.0, -3.6, -3.0, -2.4, -1.8, -1.2, -0.6, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 38, throwDmg: 115,
    hurt: { stand: [{ x: 0, y: 0, w: 22, h: 30 }, { x: 1, y: 30, w: 22, h: 28 }], crouch: [{ x: 1, y: 0, w: 26, h: 35 }], air: [{ x: 0, y: 7, w: 22, h: 42 }] },
    power: 'ANCHOR CHAIN: SPECIAL lashes an anchor chain almost half a screen out and REELS the opponent in on hit or block. Press Special again as it connects for Haul Aboard, a launching uppercut. Long reach, but a whiffed chain is slow to recover.',
    moves: {
      '5L': { name: 'Marlinspike Jab', startup: 4, active: 2, recovery: 8, dmg: 28, hitstun: 14, blockstun: 11, level: 'mid', push: [2.0, 2.6], hitstop: 7,
        hb: { x: 26, y: 34, w: 18, h: 10 }, hx: { x: 20, y: 33, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spF', 'spD', 'su'] },
      '5H': { name: 'Chain Swing', startup: 10, active: 3, recovery: 18, dmg: 78, hitstun: 21, blockstun: 14, level: 'mid', push: [2.6, 3.0], hitstop: 11, heavy: 1,
        hb: { x: 40, y: 30, w: 28, h: 12 }, hx: { x: 30, y: 30, w: 22, h: 10 }, cancel: ['sp', 'spF', 'spD', 'su'] },
      '2L': { name: 'Deck Kick', crouch: 1, startup: 5, active: 2, recovery: 9, dmg: 24, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 24, y: 4, w: 16, h: 10 }, hx: { x: 18, y: 4, w: 14, h: 10 }, cancel: ['2L', '5L', '5H', 'sp', 'spF', 'su'] },
      '2H': { name: 'Keel Sweep', crouch: 1, startup: 9, active: 4, recovery: 20, dmg: 70, hitstun: 0, blockstun: 12, level: 'low', push: [1.6, 3.0], hitstop: 10, heavy: 1, kd: 1, launch: 2.0,
        hb: { x: 34, y: 0, w: 32, h: 9 }, hx: { x: 22, y: 2, w: 18, h: 10 }, cancel: ['sp', 'su'] },
      jL: { name: 'Rigging Drop', air: 1, startup: 5, active: 5, recovery: 6, dmg: 32, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 7, hb: { x: 12, y: 22, w: 18, h: 16 } },
      jH: { name: 'Mast Hammer', air: 1, startup: 8, active: 5, recovery: 9, dmg: 68, hitstun: 19, blockstun: 15, level: 'high', push: [2.2, 2.6], hitstop: 10, heavy: 1, hb: { x: 16, y: 6, w: 24, h: 18 } },
      throw: { name: 'Overboard', startup: 4, active: 2, recovery: 20, dmg: 115 },
      // SIGNATURE POWER: long chain lash; negative push reels them in
      sp: { name: 'Anchor Chain', startup: 13, active: 4, recovery: 22, dmg: 72, hitstun: 22, blockstun: 14, level: 'mid', push: [-2.2, -1.2], hitstop: 12, heavy: 2,
        hb: { x: 62, y: 24, w: 58, h: 16 }, hx: { x: 34, y: 24, w: 30, h: 12 }, follow: [{ key: 'sp2', from: 14, to: 30, onContact: 1 }] },
      // FOLLOW-UP: Special again as the chain connects → launching uppercut
      sp2: { name: 'Haul Aboard', startup: 6, active: 5, recovery: 22, dmg: 70, hitstun: 0, blockstun: 12, level: 'mid', push: [1.0, 3.0], hitstop: 13, heavy: 2, kd: 1, launch: 5.6,
        hb: { x: 18, y: 30, w: 30, h: 40 }, vel: [{ f: 1, vx: 2.4 }, { f: 6, vx: 0 }] },
      spF: { name: 'Boarding Rush', startup: 11, active: 4, recovery: 21, dmg: 96, hitstun: 0, blockstun: 15, level: 'mid', push: [3.0, 4.0], hitstop: 13, heavy: 2, kd: 1, launch: 3.2,
        hb: { x: 26, y: 30, w: 26, h: 20 }, hx: { x: 20, y: 30, w: 18, h: 16 }, pinv: [3, 14], vel: [{ f: 4, vx: 4.4 }, { f: 13, vx: 1.4 }, { f: 17, vx: 0 }] },
      spD: { name: "Crow's Nest", startup: 6, active: 6, recovery: 20, dmg: 76, hitstun: 0, blockstun: 13, level: 'mid', push: [1.0, 3.0], hitstop: 12, heavy: 2, kd: 1, launch: 4.8,
        hb: { x: 12, y: 38, w: 26, h: 32 }, ainv: [1, 9] },
      su: { name: 'Full Sail', super: 1, cost: 1000, startup: 7, active: 14, recovery: 28, inv: [1, 12], dmg: 120, cine: { len: 62, hits: [8, 16, 24, 32, 40, 48], each: 24, launch: 6.4 }, hitstun: 0, blockstun: 18, level: 'mid',
        push: [2, 5], hitstop: 24, heavy: 3, kd: 1, launch: 5.6, hb: { x: 24, y: 18, w: 32, h: 32 }, vel: [{ f: 7, vx: 7.0 }, { f: 21, vx: 0 }] },
    },
  },
  // ── 9 ── KWESI "TUGBOAT" ASANTE — Iron Tug company (SHOP EXCLUSIVE) ────────
  {
    id: 'kwesi', name: 'KWESI ASANTE', nick: 'TUGBOAT', role: 'Iron Tug skipper', exclusive: 1,
    hp: 1200, walkF: 1.3, walkB: 1.05, jumpV: 5.0, jumpVx: 1.6, grav: 0.30, jumpSquat: 5,
    pushW: 30, height: 62, color: '#ff8a3a', home: 8,
    dashF: { dur: 16, v: [4.0, 4.0, 3.8, 3.6, 3.2, 2.8, 2.2, 1.6, 1.0, 0.5, 0, 0, 0, 0, 0, 0] },
    dashB: { dur: 18, inv: [1, 5], v: [-3.6, -3.6, -3.4, -3.0, -2.6, -2.0, -1.4, -0.8, -0.4, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    throwRange: 44, throwDmg: 135,
    hurt: { stand: [{ x: 0, y: 0, w: 28, h: 32 }, { x: 2, y: 32, w: 30, h: 30 }], crouch: [{ x: 1, y: 0, w: 32, h: 38 }], air: [{ x: 0, y: 6, w: 28, h: 46 }] },
    power: 'FULL STEAM: SPECIAL is a charging shoulder ram that shrugs off strikes while it builds up (invincible to hits for its first frames) and knocks down. FORWARD+SPECIAL is Tow Line, a long-range command grab.',
    moves: {
      '5L': { name: 'Rope Jab', startup: 5, active: 2, recovery: 9, dmg: 32, hitstun: 14, blockstun: 11, level: 'mid', push: [2.2, 2.8], hitstop: 8,
        hb: { x: 26, y: 38, w: 18, h: 10 }, hx: { x: 20, y: 37, w: 14, h: 10 }, cancel: ['5L', '2L', '5H', 'sp', 'spD', 'su'] },
      '5H': { name: 'Hook Swing', startup: 12, active: 4, recovery: 20, dmg: 98, hitstun: 22, blockstun: 16, level: 'mid', push: [3.2, 3.8], hitstop: 13, heavy: 2,
        hb: { x: 34, y: 26, w: 28, h: 24 }, hx: { x: 26, y: 26, w: 22, h: 20 }, cancel: ['sp', 'spD', 'su'] },
      '2L': { name: 'Deck Stomp', crouch: 1, startup: 6, active: 2, recovery: 10, dmg: 26, hitstun: 13, blockstun: 10, level: 'low', push: [2.0, 2.4], hitstop: 7,
        hb: { x: 26, y: 2, w: 18, h: 9 }, hx: { x: 20, y: 2, w: 14, h: 9 }, cancel: ['2L', '5L', '5H', 'sp', 'su'] },
      '2H': { name: 'Bilge Sweep', crouch: 1, startup: 11, active: 5, recovery: 22, dmg: 86, hitstun: 0, blockstun: 13, level: 'low', push: [1.6, 3.2], hitstop: 12, heavy: 2, kd: 1, launch: 2.2,
        hb: { x: 32, y: 0, w: 30, h: 12 }, hx: { x: 24, y: 2, w: 20, h: 12 }, cancel: ['sp', 'su'] },
      jL: { name: 'Bollard Knee', air: 1, startup: 5, active: 5, recovery: 7, dmg: 36, hitstun: 15, blockstun: 11, level: 'high', push: [1.6, 2.0], hitstop: 8, hb: { x: 14, y: 18, w: 18, h: 18 } },
      jH: { name: 'Anchor Drop', air: 1, startup: 9, active: 6, recovery: 10, dmg: 88, hitstun: 20, blockstun: 16, level: 'high', push: [2.4, 2.8], hitstop: 12, heavy: 2, hb: { x: 16, y: 4, w: 28, h: 22 } },
      throw: { name: 'Heave Ho', startup: 5, active: 2, recovery: 22, dmg: 135 },
      // SIGNATURE POWER: armoured charge (strike-invincible start), knocks down
      sp: { name: 'Full Steam', startup: 14, active: 5, recovery: 24, dmg: 105, hitstun: 0, blockstun: 16, level: 'mid', push: [2.6, 4.2], hitstop: 14, heavy: 2, kd: 1, launch: 3.6,
        hb: { x: 22, y: 20, w: 26, h: 34 }, hx: { x: 16, y: 20, w: 20, h: 30 }, inv: [1, 12], vel: [{ f: 6, vx: 4.2 }, { f: 18, vx: 1.0 }, { f: 21, vx: 0 }] },
      spF: { name: 'Tow Line', startup: 16, active: 3, recovery: 30, grab: { range: 64, dmg: 170, hitFrame: 30, total: 50 } },
      spD: { name: 'Bollard Drop', startup: 18, active: 5, recovery: 22, dmg: 110, hitstun: 0, blockstun: 16, level: 'high', push: [1.4, 3.4], hitstop: 16, heavy: 2, kd: 1, launch: 3.0,
        hb: { x: 32, y: 0, w: 32, h: 26 }, hx: { x: 24, y: 10, w: 20, h: 24 }, vel: [{ f: 2, vx: 1.4 }, { f: 17, vx: 0 }] },
      su: { name: 'Bow Wave', super: 1, cost: 1000, startup: 8, active: 12, recovery: 30, inv: [1, 14], dmg: 125, cine: { len: 60, hits: [10, 20, 30, 40, 50], each: 28, launch: 6.4 }, hitstun: 0, blockstun: 20, level: 'mid',
        push: [2, 5], hitstop: 26, heavy: 3, kd: 1, launch: 5.4, hb: { x: 24, y: 24, w: 32, h: 30 }, vel: [{ f: 8, vx: 6.2 }, { f: 20, vx: 0 }] },
    },
  },
];

// Shared tuning
export const RULES = {
  roundSeconds: 99,
  winsNeeded: 2,
  maxRounds: 5,          // draw rounds award nobody; after round 5 the leader wins or it's a draw game
  inputBuffer: 5,        // frames a button press stays queued
  dashWindow: 12,        // frames between taps for a dash
  cancelWindow: 10,      // frames after contact a cancel is allowed
  juggleMax: 3,
  kdFrames: 30, getupFrames: 18, throwTechWindow: 8,
  maxSeparation: 280, stageWidth: 480,
  // Super meter
  meterMax: 1000, meterOnHit: 1.0, meterOnBlock: 0.5, meterWhenHit: 0.6, meterWhenBlocking: 0.3, meterOnSpecial: 15,
  superFreeze: 45,
  // Efua's node
  node: { arm: 30, period: 72, active: 6, range: 170, w: 14, h: 40, zapW: 30, zapH: 56,
    zap: { dmg: 45, hitstun: 20, blockstun: 14, level: 'mid', push: [2.0, 2.4], hitstop: 9 } },
};
