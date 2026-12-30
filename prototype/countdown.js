// The red counter beside Jake: two drums in a worn metal case. It grows and shakes as time runs out, and so do the answer boxes.
const GROW = 1.6, GAP = 14;

export class Countdown {
  constructor({ calm, box }) {
    Object.assign(this, { calm, box, left: -1 });
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./countdown.css', import.meta.url);
    const el = this.el = document.createElement('div'); el.id = 'countdown'; el.hidden = true;
    const cell = '<span class="cd-cell"><s></s><b></b></span>';
    el.innerHTML = `<div class="cd-size"><div class="cd-case" aria-hidden="true"><i></i><i></i><i></i><i></i><div class="cd-drums">${cell}${cell}</div><em>SEC</em></div></div><p role="timer" aria-live="off"></p>`;
    this.size = el.firstChild; this.text = el.lastChild; this.cells = [...el.querySelectorAll('.cd-cell')];
    css.onload = () => this.place(); document.head.append(css); document.body.append(el);
    // the panel grows with the question, so follow its top edge
    new ResizeObserver(() => this.place()).observe(box); addEventListener('resize', () => this.place());
  }
  show(seconds) {
    this.hide(); this.el.hidden = false; this.p = this.k = 0; this.el.style.setProperty('--cd-p', 0);
    this.write(Math.max(0, Math.ceil(seconds)), false); this.place();
  }
  set(left, total) {
    if (this.el.hidden) return;
    const n = Math.max(0, Math.ceil(left)); if (n !== this.left) this.write(n, !this.calm);
    if (this.calm) return;
    const p = +Math.min(1, Math.max(0, 1 - left / total)).toFixed(3); if (p !== this.p) this.el.style.setProperty('--cd-p', this.p = p);
    const k = +Math.max(0, p * 2 - 1).toFixed(2); if (k === this.k) return;                    // the boxes are still for the first half
    this.k = k; this.box.classList.toggle('cd-shaking', k > 0); if (k) this.box.style.setProperty('--cd-k', k); else this.unshake();
  }
  hide() {
    this.el.hidden = true; this.left = -1; this.k = 0; this.box.classList.remove('cd-shaking'); this.unshake();
    for (const a of this.el.getAnimations?.({ subtree: true }) || []) a.cancel();
  }
  unshake() { this.box.style.removeProperty('--cd-k'); if (!this.box.getAttribute('style')) this.box.removeAttribute('style'); if (!this.box.className) this.box.removeAttribute('class'); }
  write(n, roll) {
    const digits = String(n).padStart(2, '0'); this.left = n; this.text.textContent = `${n} second${n === 1 ? '' : 's'} left`;
    this.cells.forEach((cell, i) => {
      const [old, now] = cell.children, was = now.textContent; if (was === digits[i]) return; now.textContent = digits[i];
      if (!roll) return; old.textContent = was; for (const a of cell.getAnimations({ subtree: true })) a.cancel();
      // the old number drops out, the new one drops in and lands with a bounce, and the whole window jumps
      old.animate([{ transform: 'none', visibility: 'visible' }, { transform: 'translateY(100%)', visibility: 'visible' }], { duration: 170, easing: 'ease-in' });
      now.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(9%)', offset: 0.65 }, { transform: 'translateY(-4%)', offset: 0.82 }, { transform: 'none' }], { duration: 260 });
      cell.animate([[0, 0, 1], [-3, -1, 1.2], [3, 1, 1.26], [-2, 0, 1.18], [2, 0, 1.1], [0, 0, 1]].map(([x, r, s]) => ({ transform: `translateX(${x}px) rotate(${r * 2}deg) scale(${s})`, zIndex: 1 })), { duration: 380 });
    });
  }
  // sits just above the panel, and may only grow as far as the space there allows
  place() {
    if (this.el.hidden) return;
    const phone = innerWidth <= 640, panel = this.box.getBoundingClientRect(), top = panel.height ? panel.top : innerHeight - 260;
    const w = this.size.offsetWidth, h = this.size.offsetHeight; if (!w || !h) return;
    const roof = phone ? 116 : 64;                                                              // under the lives bar, or under the nav buttons
    const max = Math.min(GROW, (top - GAP - roof) / h, (phone ? innerWidth - 24 : innerWidth * 0.33 - 24) / w);
    const s = this.el.style; s.setProperty('--cd-floor', `${innerHeight - top + GAP}px`); s.setProperty('--cd-min', Math.min(1, max)); s.setProperty('--cd-max', max);
  }
}
