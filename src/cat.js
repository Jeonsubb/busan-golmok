// 골목 고양이. 골목마다 세 마리가 산다. 걸어서 다가가면 쓰다듬을 수 있고, 뛰면 달아난다
import * as THREE from 'three';
import { Geo, matV, lerp, angd, clamp, rng } from './util.js';
import { walls } from './props.js';
const C = {
  치즈: ['#e39745', '#fdf0dc', '#c47427'],
  고등어: ['#8b9094', '#ece9e2', '#5a6065'],
  턱시도: ['#2a2c30', '#f6f3ec'],
  삼색: ['#f5f0e6', '#ffffff', 0, '#d88a3c', '#3a3532'],
  흰둥이: ['#f7f4ec', '#ffffff'],
  까망: ['#2d2e34', '#2d2e34'],
};
export const CATS = {
  ibagu: [
    ['이바구', '삼색'],
    ['고구마', '치즈'],
    ['찐빵', '흰둥이'],
  ],
  sasipgyedan: [
    ['주먹밥', '턱시도'],
    ['땅콩', '치즈'],
    ['보리', '고등어'],
  ],
  bupyeong: [
    ['어묵이', '치즈'],
    ['유부', '삼색'],
    ['호떡이', '고등어'],
  ],
  gamcheon: [
    ['물감이', '삼색'],
    ['지붕이', '까망'],
    ['사탕이', '흰둥이'],
  ],
  huinnyeoul: [
    ['파도', '고등어'],
    ['미역이', '까망'],
    ['소라', '흰둥이'],
  ],
  jeonpo: [
    ['라떼', '치즈'],
    ['모카', '까망'],
    ['크림이', '흰둥이'],
  ],
  mangmi: [
    ['연필이', '고등어'],
    ['책갈피', '삼색'],
    ['지우개', '흰둥이'],
  ],
  haeridan: [
    ['모래', '치즈'],
    ['튜브', '턱시도'],
    ['빙수', '흰둥이'],
  ],
  dongnae: [
    ['파전이', '삼색'],
    ['동동이', '턱시도'],
    ['두루미', '흰둥이'],
  ],
  gijang: [
    ['멸치', '고등어'],
    ['다시마', '까망'],
    ['꽃게', '치즈'],
  ],
  gupo: [
    ['국시', '흰둥이'],
    ['대파', '턱시도'],
    ['뻥튀기', '치즈'],
  ],
  pnu: [
    ['학점이', '턱시도'],
    ['토스트', '치즈'],
    ['만두', '흰둥이'],
  ],
};
const PO = {
  walk: [0, 0, 0.46, 0.27, 1, 0.17, 1],
  sit: [-0.8, -0.02, 0.62, 0.11, 1.22, 0.13, 0.5],
  loaf: [0, -0.155, 0.33, 0.25, 0.25, 0.15, 0.22],
};
class Cat {
  constructor(k) {
    const [a, b, s, p1, p2] = C[k],
      g = (this.g = new THREE.Group()),
      m = (G, p, x = 0, y = 0, z = 0) => {
        const o = G.mesh(matV);
        o.position.set(x, y, z);
        p.add(o);
        return o;
      };
    this.bd = new THREE.Group();
    this.bd.position.y = 0.3;
    g.add(this.bd);
    const B = new Geo()
      .ball(0.165, 0, 0, 0, a, 0.86, 0.84, 1.55, 14)
      .ball(0.13, 0, -0.045, 0.03, b, 0.8, 0.85, 1.5, 12);
    if (s) for (const z of [-0.15, -0.05, 0.05, 0.15]) B.ball(0.142, 0, 0.022, z, s, 0.92, 0.98, 0.13, 12);
    if (p1) B.ball(0.1, 0.05, 0.07, -0.08, p1, 0.75, 0.85, 1.1, 10).ball(0.08, -0.07, 0.06, 0.1, p2, 0.75, 0.8, 1, 10);
    m(B, this.bd);
    this.tl = new THREE.Group();
    this.tl.position.set(0, 0.05, -0.23);
    this.bd.add(this.tl);
    m(new Geo().cyl(0.03, 0.2, 0, 0, 0, a, 8, 0.027), this.tl);
    this.t2 = new THREE.Group();
    this.t2.position.y = 0.19;
    this.tl.add(this.t2);
    m(new Geo().cyl(0.027, 0.17, 0, 0, 0, a, 8, 0.022).ball(0.024, 0, 0.17, 0, s || p2 || a), this.t2);
    this.hd = new THREE.Group();
    g.add(this.hd);
    const H = new Geo()
      .ball(0.145, 0, 0, 0, a, 0.9, 1.08, 0.9, 14)
      .ball(0.062, 0, -0.045, 0.112, b, 0.72, 1.2, 0.7, 10)
      .ball(0.016, 0, -0.022, 0.152, '#d98a86', 0.8, 1.2, 0.6, 8);
    for (const q of [-1, 1])
      H.cone(0.056, 0.1, q * 0.088, 0.085, -0.005, a, 5, 0, 0, -q * 0.24).cone(
        0.032,
        0.066,
        q * 0.086,
        0.09,
        0.018,
        '#e7b3a4',
        4,
        0,
        0,
        -q * 0.24,
      );
    if (s) for (const x of [-0.045, 0, 0.045]) H.ball(0.03, x, 0.108, 0.055, s, 0.35, 0.4, 1.3, 6);
    if (p1) H.ball(0.075, 0.075, 0.07, 0.03, p1, 0.7, 0.8, 0.9, 8).ball(0.07, -0.08, 0.06, 0, p2, 0.7, 0.8, 0.9, 8);
    m(H, this.hd);
    const E = new Geo();
    for (const q of [-1, 1])
      E.ball(0.024, q * 0.062, 0, 0.122, k == '까망' || k == '턱시도' ? '#e8c34a' : '#2c2a26', 1.2, 1, 0.5, 8).ball(
        k == '까망' || k == '턱시도' ? 0.011 : 0.007,
        q * 0.062 + 0.004,
        0.006,
        0.134,
        k == '까망' || k == '턱시도' ? '#17181a' : '#fff',
        1.4,
        0.7,
        0.5,
        6,
      );
    this.ey = E.mesh(matV, false);
    this.hd.add(this.ey);
    this.lg = [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].map(([x, z]) => {
      const o = new THREE.Group();
      o.position.set(x * 0.078, 0.2, z * 0.17);
      g.add(o);
      m(
        new Geo()
          .cyl(0.036, 0.2, 0, -0.2, 0, z > 0 && b != a ? b : a, 8, 0.04)
          .ball(0.042, 0, -0.18, 0.014, b, 0.6, 1, 1.25, 8),
        o,
      );
      return { o, x, z };
    });
    g.scale.setScalar(1.18);
    this.p = [...PO.sit];
    this.t = Math.random() * 9;
    this.bl = 2;
  }
  anim(dt, st, v = 0, look = null) {
    this.t += dt;
    const t = this.t,
      k = Math.min(1, dt * 7),
      T = PO[st == 'pet' ? 'sit' : st == 'run' ? 'walk' : st],
      p = this.p;
    for (let i = 0; i < 7; i++) p[i] = lerp(p[i], T[i], k);
    const mv = st == 'walk' || st == 'run',
      w = t * (st == 'run' ? 17 : 8.5);
    this.bd.rotation.x = p[0] + (mv ? Math.sin(w * 2) * 0.05 * (st == 'run' ? 2.2 : 1) : 0);
    this.bd.position.y = 0.3 + p[1] + (mv ? Math.abs(Math.sin(w)) * 0.02 : Math.sin(t * 2) * 0.004);
    this.hd.position.set(0, p[2] + (mv ? Math.sin(w * 2) * 0.012 : 0), p[3]);
    for (const { o, x, z } of this.lg) {
      const f = z > 0;
      o.scale.y = f ? p[4] : p[6];
      o.position.y = 0.2 * o.scale.y;
      o.position.z = f ? p[5] : -0.17 + (1 - p[6]) * 0.1;
      o.rotation.x = mv
        ? Math.sin(w + (x * z > 0 ? 0 : Math.PI)) * (st == 'run' ? 0.95 : 0.5)
        : lerp(o.rotation.x, 0, k);
    }
    const pet = st == 'pet',
      s = Math.sin(t * (pet ? 3.4 : 1.3));
    this.tl.rotation.x = lerp(this.tl.rotation.x, mv ? -0.55 : st == 'sit' || pet ? -0.15 : -1.5, k);
    this.tl.rotation.z = s * (pet ? 0.5 : 0.25);
    this.t2.rotation.z = Math.sin(t * (pet ? 3.4 : 1.3) - 0.9) * (pet ? 0.7 : 0.4);
    this.hd.rotation.y = lerp(this.hd.rotation.y, look == null ? 0 : clamp(look, -1.1, 1.1), k);
    this.hd.rotation.z = lerp(this.hd.rotation.z, pet ? Math.sin(t * 4.4) * 0.26 : 0, k);
    this.hd.rotation.x = lerp(this.hd.rotation.x, pet ? -0.22 : 0, k);
    this.bl -= dt;
    if (this.bl < 0) this.bl = 2 + Math.random() * 4;
    this.ey.scale.y = pet || this.bl < 0.13 ? 0.14 : 1;
  }
}
export class Cats {
  constructor(A, met) {
    const D = A.D,
      r = rng(D.s.length * 91 + D.id.length * 17),
      N = A.folk.nav,
      F = N.field(N.near(...D.spawn)).D,
      W = (this.W = walls(A, 5, r)
        .map(q => ({ x: q.x + q.nx * 0.62, z: q.z + q.nz * 0.62, a: q.a }))
        .filter(q => !A.hit(q.x, q.z) && !A.props.some(p => Math.hypot(p.x - q.x, p.z - q.z) < p.w + 0.5)));
    for (const q of W) {
      q.n = N.near(q.x, q.z);
      q.d = q.n < 0 ? 1e9 : F[q.n];
    }
    this.A = A;
    this.L = [];
    this.say = null;
    const ok = W.filter(q => q.d < 1e8).sort((a, b) => a.d - b.d),
      far = Math.min(ok[ok.length - 1]?.d || 0, 150);
    CATS[D.id].forEach(([n, k], i) => {
      const lo = [13, 0.3 * far, 0.55 * far][i],
        hi = [34, 0.6 * far, far][i],
        M = ok.filter(q => q.d >= lo && q.d <= hi && !this.L.some(c => Math.hypot(c.x - q.x, c.z - q.z) < 16)),
        q = (M.length ? M : ok)[(r() * (M.length || ok.length)) | 0];
      if (!q) return;
      const c = new Cat(k);
      c.g.position.set(q.x, A.ground(q.x, q.z), q.z);
      c.g.rotation.y = q.a + (r() - 0.5);
      A.scene.add(c.g);
      this.L.push({
        c,
        n,
        i,
        x: q.x,
        z: q.z,
        met: met.includes(i),
        st: r() < 0.5 ? 'sit' : 'loaf',
        t: 9 + r() * 14,
        m: 3 + r() * 3,
      });
    });
  }
  go(c, lo, hi, st) {
    const N = this.A.folk.nav,
      o = c.c.g.position,
      F = N.field(N.near(o.x, o.z)).D,
      M = this.W.filter(q => q.n >= 0 && F[q.n] > lo && F[q.n] < hi),
      q = M[(Math.random() * M.length) | 0];
    if (!q) return false;
    const p = N.path(o.x, o.z, q.x, q.z);
    if (!p) return false;
    p.push([q.x, q.z, 0]);
    c.path = p;
    c.k = 0;
    c.a = q.a;
    c.st = st;
    return true;
  }
  pet(c) {
    c.st = 'pet';
    c.t = 2.6;
    c.path = null;
    this.say = { c, t: '가르릉', d: 2.2 };
  }
  update(dt, P, snd) {
    const p = P.p,
      v = Math.hypot(P.v.x, P.v.z);
    let best = null,
      bd = 17;
    if (this.say && (this.say.d -= dt) < 0) this.say = null;
    for (const c of this.L) {
      const g = c.c.g,
        o = g.position,
        dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz);
      c.x = o.x;
      c.z = o.z;
      g.visible = d < 80;
      if (!g.visible) continue;
      c.t -= dt;
      if (!c.met && d < bd) {
        bd = d;
        best = c;
      }
      if (c.st != 'run' && c.st != 'pet' && d < 4.4 && v > 5.6) {
        if (this.go(c, 9, 24, 'run')) {
          c.fl = (c.fl || 0) + 1;
          snd.meow(0.9, 1);
        }
      }
      if (c.st == 'walk' || c.st == 'run') {
        const q = c.path[c.k],
          ax = q[0] - o.x,
          az = q[1] - o.z,
          l = Math.hypot(ax, az),
          s = c.st == 'run' ? 6.6 : 1.15;
        if (l < (c.k < c.path.length - 1 ? 0.8 : 0.12)) {
          if (++c.k >= c.path.length) {
            c.st = Math.random() < 0.6 ? 'sit' : 'loaf';
            c.t = 9 + Math.random() * 14;
            c.face = c.a;
          }
          continue;
        }
        const m = Math.min(s * dt, l);
        o.x += (ax / l) * m;
        o.z += (az / l) * m;
        if (c.k < c.path.length - 1) this.A.collide(o, 0.2);
        o.y = this.A.ground(o.x, o.z);
        g.rotation.y += angd(g.rotation.y, Math.atan2(ax, az)) * Math.min(1, dt * 9);
        c.c.anim(dt, c.st);
        continue;
      }
      if (c.st == 'pet') {
        g.rotation.y += angd(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
        if (c.t < 0) {
          c.st = 'sit';
          c.t = 12 + Math.random() * 10;
        }
        c.c.anim(dt, 'pet');
        continue;
      }
      if (c.face != null) {
        g.rotation.y += angd(g.rotation.y, c.face) * Math.min(1, dt * 4);
      }
      if (c.t < 0) {
        if (d < 9 || !this.go(c, 5, 16, 'walk')) {
          c.t = 6;
          c.st = c.st == 'sit' ? 'loaf' : 'sit';
        }
      }
      c.c.anim(dt, c.st == 'walk' ? 'sit' : c.st, 0, d < 7 ? angd(g.rotation.y, Math.atan2(dx, dz)) : null);
    }
    if (best && !this.say && (best.m -= dt) < 0) {
      best.m = 5 + Math.random() * 4;
      snd.meow(clamp(1.15 - bd / 17, 0.12, 1));
      if (bd < 13) this.say = { c: best, t: '야옹', d: 1.5 };
    }
  }
}
