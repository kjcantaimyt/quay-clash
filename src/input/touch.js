// Touch controls for phones/tablets (landscape). A virtual stick on the
// left and six action buttons on the right map to the same action bits as
// keyboard and gamepad. Multi-touch via Pointer Events. Shown automatically
// on coarse-pointer devices (or with ?touch=1), toggleable in Settings.
import { BTN } from '../sim/sim.js';

const BUTTONS = [
  { id: 'light', label: 'L', bit: BTN.LA, col: '#4aa8e8' }, { id: 'heavy', label: 'H', bit: BTN.HA, col: '#f6d24a' }, { id: 'special', label: 'S', bit: BTN.SP, col: '#5ad06a' },
  { id: 'guard', label: 'G', bit: BTN.GD, col: '#ff5a48' }, { id: 'throw', label: 'T', bit: BTN.TH, col: '#c8bfc4' }, { id: 'super', label: 'SU', bit: BTN.SU, col: '#bff0ff' },
];
export function wantsTouch() {
  const q = new URLSearchParams(location.search);
  if (q.has('touch')) return q.get('touch') !== '0';
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}

export class TouchControls {
  constructor(input) {
    this.input = input;
    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.innerHTML = `
      <div class="stick"><div class="knob"></div></div>
      <div class="btns">${BUTTONS.map((b) => `<div class="tb" data-id="${b.id}" style="--c:${b.col}">${b.label}</div>`).join('')}</div>
      <div class="tpause" data-id="pause">II</div>
      <div class="rotate">ROTATE YOUR DEVICE<br><small>QUAY CLASH PLAYS IN LANDSCAPE</small></div>`;
    document.body.appendChild(this.root);
    this.stick = this.root.querySelector('.stick'); this.knob = this.root.querySelector('.knob');
    this.ptrs = new Map(); // pointerId → { kind: 'stick'|'btn', id, ox, oy }
    this.dirBits = 0; this.btnBits = 0;
    const down = (e) => {
      const t = e.target.closest('[data-id]');
      if (this.stick.contains(e.target) || e.target === this.stick) {
        const r = this.stick.getBoundingClientRect();
        this.ptrs.set(e.pointerId, { kind: 'stick', cx: r.left + r.width / 2, cy: r.top + r.height / 2, rad: r.width / 2 });
        this.moveStick(e);
      } else if (t) { this.ptrs.set(e.pointerId, { kind: 'btn', id: t.dataset.id }); t.classList.add('on'); }
      else return;
      e.preventDefault();
      try { e.target.setPointerCapture(e.pointerId); } catch {}
      this.input.lastDevice[0] = 'touch';
      this.update();
    };
    const move = (e) => { const p = this.ptrs.get(e.pointerId); if (!p) return; if (p.kind === 'stick') this.moveStick(e); else { const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest('.tb'); if (t && t.dataset.id !== p.id) { this.release(p); p.id = t.dataset.id; t.classList.add('on'); } } this.update(); e.preventDefault(); };
    const up = (e) => { const p = this.ptrs.get(e.pointerId); if (!p) return; this.release(p); this.ptrs.delete(e.pointerId); this.update(); };
    this.root.addEventListener('pointerdown', down, { passive: false });
    this.root.addEventListener('pointermove', move, { passive: false });
    this.root.addEventListener('pointerup', up); this.root.addEventListener('pointercancel', up);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.setVisible(true);
  }
  release(p) {
    if (p.kind === 'stick') { this.dirBits = 0; this.knob.style.transform = 'translate(-50%,-50%)'; }
    else { const el = this.root.querySelector(`[data-id="${p.id}"]`); if (el) el.classList.remove('on'); }
  }
  moveStick(e) {
    const p = this.ptrs.get(e.pointerId) || {};
    let dx = e.clientX - p.cx, dy = e.clientY - p.cy;
    const d = Math.hypot(dx, dy), max = p.rad || 50;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    let v = 0;
    if (d > max * 0.3) {
      if (dx < -0.38 * d) v |= BTN.L; if (dx > 0.38 * d) v |= BTN.R;
      if (dy < -0.38 * d) v |= BTN.U; if (dy > 0.38 * d) v |= BTN.D;
    }
    this.dirBits = v;
  }
  update() {
    let b = 0;
    for (const p of this.ptrs.values()) if (p.kind === 'btn') { const def = BUTTONS.find((x) => x.id === p.id); if (def) b |= def.bit; else if (p.id === 'pause') b |= 1024; }
    this.btnBits = b;
    this.input.touchBits = this.dirBits | b;
  }
  setVisible(v) { this.root.style.display = v ? '' : 'none'; if (!v) { this.input.touchBits = 0; this.ptrs.clear(); } }
}
