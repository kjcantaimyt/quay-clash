// Deterministic pseudo-random "button masher with intent" used by tests and the ?bot=1 mode.
// It presses every action — Specials (all directions), Guard, Throw and Super — so
// online tests exercise every power and every object type.
import { BTN } from '../sim/sim.js';
export function makeBot(seed = 1) {
  let x = seed >>> 0 || 1;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  let hold = 0, cur = 0;
  const BUT = BTN.LA | BTN.HA | BTN.SP | BTN.TH | BTN.SU;
  const choices = [0, BTN.R, BTN.L, BTN.D, BTN.D | BTN.L, BTN.U, BTN.U | BTN.R, BTN.LA, BTN.HA, BTN.D | BTN.LA, BTN.D | BTN.HA,
    BTN.SP, BTN.D | BTN.SP, BTN.R | BTN.SP, BTN.L | BTN.SP, BTN.U | BTN.SP, BTN.SU, BTN.TH, BTN.GD, BTN.GD | BTN.D, BTN.R, BTN.L, BTN.L];
  return function next() {
    if (hold > 0) { hold--; return (cur & ~BUT) | (hold > 2 ? cur & BUT : 0); }
    cur = choices[(rnd() * choices.length) | 0];
    hold = 2 + ((rnd() * 14) | 0);
    return cur;
  };
}
