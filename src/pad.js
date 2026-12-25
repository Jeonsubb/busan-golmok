// 게임패드. 왼쪽 스틱으로 걷고 오른쪽 스틱으로 둘러본다. 카드가 떠 있으면 스틱과 십자 단추로 단추를 옮겨 다닌다
import { clamp } from './util.js';
const Z = 0.22,
  st = v => (Math.abs(v) < Z ? 0 : (v - Math.sign(v) * Z) / (1 - Z)),
  shown = e => {
    if (e.disabled || e.closest('[inert]')) return 0;
    const r = e.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility != 'hidden';
  };
export class Pad {
  constructor(G, o) {
    this.G = G;
    this.o = o;
    this.p = [];
    this.on = 0;
    this.rt = 0;
    this.mv = 0;
  }
  // 지금 단추를 고를 수 있는 곳. 없으면 걷는 중이다
  root() {
    const G = this.G,
      q = s => document.querySelector(s),
      i = q('#idle');
    if (i) return i;
    const u = G.ui.open;
    if (u && u != 'talk' && u != 'photo') return q('#pan');
    if (G.mode == 'edit') return q('#edit');
    if (G.mode == 'title') return q('#ui');
    return null;
  }
  list(r) {
    const L = [...r.querySelectorAll('button,a[href],input')].filter(shown);
    if (this.G.ui.open == 'map')
      for (const e of r.querySelectorAll('#mg [data-t]')) {
        const q = e.getBoundingClientRect(),
          x = q.left + q.width / 2,
          y = q.top + q.height / 2;
        if (q.width && x > 0 && y > 0 && x < innerWidth && y < innerHeight) L.push(e);
      }
    return L;
  }
  // 맨 먼저 고를 단추
  top(L) {
    return L.find(e => e.matches('.pri')) || L.find(e => e.matches('.pt button')) || L[0];
  }
  mark(e) {
    return e.dataset?.t && e.closest('#mg');
  }
  focus(e) {
    if (this.mark(e)) {
      e.setAttribute('tabindex', '-1');
      this.G.ui.mapTo(+e.dataset.x, +e.dataset.z);
      e.focus({ preventScroll: true });
    } else {
      e.focus();
      e.scrollIntoView({ block: 'nearest' });
    }
  }
  press(e) {
    if (!e) return;
    if (this.mark(e)) {
      e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const b = document.querySelector('#mi .pri') || document.querySelector('#mi button');
      b?.focus();
    } else e.click();
  }
  move(r, x, y) {
    const L = this.list(r);
    if (!L.length) return;
    const a = document.activeElement;
    if (!L.includes(a)) {
      const m =
        this.G.ui.open == 'map' &&
        L.filter(e => this.mark(e))
          .map(e => {
            const q = e.getBoundingClientRect();
            return [Math.hypot(q.left + q.width / 2 - innerWidth / 2, q.top + q.height / 2 - innerHeight / 2), e];
          })
          .sort((a, b) => a[0] - b[0])[0]?.[1];
      this.focus(m || this.top(L));
      return;
    }
    const c = a.getBoundingClientRect(),
      cx = c.left + c.width / 2,
      cy = c.top + c.height / 2;
    let b = null,
      bd = 1e9;
    for (const e of L) {
      if (e == a) continue;
      const q = e.getBoundingClientRect(),
        dx = q.left + q.width / 2 - cx,
        dy = q.top + q.height / 2 - cy,
        f = dx * x + dy * y,
        s = Math.abs(dx * y) + Math.abs(dy * x),
        lap = y ? q.left < c.right && q.right > c.left : q.top < c.bottom && q.bottom > c.top;
      if (f < 4) continue;
      const d = f + s * (lap ? 0.4 : 2.6);
      if (d < bd) {
        bd = d;
        b = e;
      }
    }
    if (b) {
      this.focus(b);
      this.o.tick?.();
    }
  }
  step(dt) {
    const g = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.buttons.length > 9);
    if (!g) {
      if (this.on) {
        this.on = 0;
        document.body.classList.remove('pad');
        this.free();
      }
      return;
    }
    const G = this.G,
      ui = G.ui,
      B = g.buttons.map(b => b.pressed || b.value > 0.5),
      hit = i => B[i] && !this.p[i],
      up = i => !B[i] && this.p[i],
      lx = st(g.axes[0] || 0),
      ly = st(g.axes[1] || 0),
      rx = st(g.axes[2] || 0),
      ry = st(g.axes[3] || 0);
    if (!this.on) {
      if (!lx && !ly && !rx && !ry && !B.some(Boolean)) {
        this.p = B;
        return;
      }
      this.on = 1;
      document.body.classList.add('pad');
      this.o.first?.();
    }
    if (lx || ly || rx || ry || B.some(Boolean)) this.o.wake?.();
    const r = this.root(),
      dx = (B[15] ? 1 : 0) - (B[14] ? 1 : 0) || (Math.abs(lx) > 0.5 ? Math.sign(lx) : 0),
      dy = (B[13] ? 1 : 0) - (B[12] ? 1 : 0) || (Math.abs(ly) > 0.5 ? Math.sign(ly) : 0);
    if (r) {
      this.free();
      if (dx || dy) {
        if ((this.rt -= dt) <= 0) {
          this.rt = this.mv ? 0.13 : 0.34;
          this.mv = 1;
          Math.abs(ly) > Math.abs(lx) || (dy && !dx) ? this.move(r, 0, dy) : this.move(r, dx, 0);
        }
      } else this.rt = this.mv = 0;
      if (ui.open == 'map') {
        if (rx || ry) ui.mapBy(rx * dt * 0.7, ry * dt * 0.7);
        if (B[4] || B[5]) ui.mapBy(0, 0, B[5] ? 1 - dt * 1.4 : 1 + dt * 1.4);
      } else if (ry) {
        const s = r.querySelector('.pg') || r.querySelector('.cd') || r;
        s.scrollTop += ry * dt * 900;
      }
      if (hit(0)) {
        const L = this.list(r),
          a = document.activeElement;
        this.press(L.includes(a) ? a : this.top(L));
      }
      if (hit(1) && ui.open) ui.close();
    } else if (ui.tk || ui.open == 'talk') {
      this.free();
      if (hit(0)) ui.tk?.();
      if (hit(1)) ui.tkEnd?.();
    } else if (G.job?.me) {
      this.free();
      const J = G.job,
        m = J.K.ks.length > 1 ? { a: B[0], l: B[2] || dx < 0, r: B[1] || dx > 0 } : { a: B[0] || B[1] || B[2] || B[7] };
      for (const k in m) if (!!m[k] != !!this.jk?.[k]) m[k] ? J.down(k) : J.free(k);
      this.jk = m;
    } else {
      const jy = G.joy;
      if (lx || ly) {
        jy.x = lx;
        jy.y = -ly;
        jy.on = true;
        this.wk = 1;
      } else this.free();
      const V = G.V;
      if (rx || ry) {
        V.yaw -= rx * dt * 2.6;
        V.pitch = clamp(V.pitch + ry * dt * 1.5, -0.45, 1.35);
        V.free = 1.2;
      }
      if (ui.open == 'photo') {
        if (hit(0) || hit(7)) ui.snap();
        if (hit(1)) ui.photoOff();
        if (hit(3) || hit(2)) ui.nextPose();
      } else {
        if (hit(0)) {
          this.o.skip?.();
          G.doAct();
        }
        if (hit(1)) {
          this.o.skip?.();
          G.jump();
          G.up = true;
        }
        if (hit(3)) this.o.photo();
        if (hit(9)) ui.map();
        if (hit(8)) ui.book();
      }
      if (up(1)) G.up = false;
    }
    this.p = B;
  }
  free() {
    if (this.wk) {
      this.wk = 0;
      const j = this.G.joy;
      j.x = j.y = 0;
      j.on = false;
    }
  }
}
