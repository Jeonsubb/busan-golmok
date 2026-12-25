// 골목 사람들: 지나가는 사람, 가게 주인, 불빛을 보고 찾아온 손님
import { clamp, lerp, angd } from './util.js';
import { Chara, randLook } from './chara.js';
import { Nav } from './nav.js';
const R = Math.random,
  pick = a => a[(R() * a.length) | 0];
export class Folk {
  constructor(A, opt) {
    this.A = A;
    this.opt = opt;
    this.nav = new Nav(A.D, A);
    this.P = [];
    this.K = new Map();
    this.trail = [];
    this.say = null;
    this.sayT = 5;
    this.cam = A.cam || { x: 1e4, y: 0, z: 1e4 };
    this.ok = [...this.nav.main].filter(
      i => this.nav.n[i].w <= 8 && Math.hypot(this.nav.n[i].x, this.nav.n[i].z) < A.D.R - 14,
    );
    const n = opt.hi ? 18 : 9;
    for (let i = 0; i < n; i++) this.add({ st: 'walk', idx: i, on: false });
  }
  add(o) {
    const p = {
      c: new Chara(o.look || randLook(), 1.45 + R() * 0.3),
      v: 1 + R() * 0.6,
      o: (R() - 0.5) * 1.6,
      k: 0,
      path: null,
      t: 0,
      ...o,
    };
    this.A.scene.add(p.c.g);
    this.P.push(p);
    if (p.x != null) this.put(p, p.x, p.z);
    return p;
  }
  put(p, x, z) {
    p.c.g.position.set(x, this.A.ground(x, z), z);
  }
  drop(p) {
    this.A.scene.remove(p.c.g);
    p.c.dispose();
    const i = this.P.indexOf(p);
    if (i >= 0) this.P.splice(i, 1);
  }
  at(s, a, d) {
    const nx = Math.sin(s.a),
      nz = Math.cos(s.a);
    return [s.x + nz * a + nx * d, s.z - nx * a + nz * d];
  }
  // 몸이 벽, 기둥, 전봇대, 매대에 겹치지 않는 자리인지
  free(x, z, r = 0.34) {
    const A = this.A,
      q = r * 0.7;
    if (A.hit(x, z) || A.hit(x + q, z) || A.hit(x - q, z) || A.hit(x, z + q) || A.hit(x, z - q)) return false;
    for (const L of [A.cols, A.poles, A.cir])
      for (const c of L) if (Math.hypot(x - c[0], z - c[1]) < r + (c[2] ?? 0.1)) return false;
    return true;
  }
  // 가게 앞을 지키는 주인. 자리가 막혔으면 옆으로 비켜 선다
  keeper(s) {
    let k = this.K.get(s);
    if (k) return k;
    const c = new Chara({ ...randLook(), item: 0, top: [0, 4, 1][(R() * 3) | 0], apron: 1 + ((R() * 4) | 0) }, 1.62),
      [x, z] =
        [
          [0.45, 0.85],
          [-0.45, 0.85],
          [0.95, 0.85],
          [-0.95, 0.85],
          [0.45, 1.3],
          [-0.45, 1.3],
          [0, 1.6],
          [1.4, 1],
          [-1.4, 1],
        ]
          .map(q => this.at(s, ...q))
          .find(q => this.free(...q)) || this.at(s, 0.45, 0.85);
    c.g.position.set(x, this.A.ground(x, z), z);
    c.g.rotation.y = s.a;
    this.A.scene.add(c.g);
    k = { c, s, x, z, emo: '' };
    this.K.set(s, k);
    return k;
  }
  // 둘레에 있는 사람 수. 웅성거리는 소리 크기에 쓴다
  crowd(f) {
    let n = 0;
    for (const p of this.P) if (p.c.g.visible && Math.hypot(p.c.g.position.x - f.x, p.c.g.position.z - f.z) < 16) n++;
    return n;
  }
  unkeep(L) {
    for (const [s, k] of this.K)
      if (!L.includes(s) && !s.on) {
        this.A.scene.remove(k.c.g);
        k.c.dispose();
        this.K.delete(s);
      }
  }
  // 손님이 걸어와 가게 앞에 선다. from이 있으면 그 자리에서 출발
  guests(s, n, from) {
    const A = this.A,
      N = this.nav.n,
      f = this.nav.field(s.nd < 0 ? this.nav.near(s.fx, s.fz) : s.nd),
      far = this.ok.filter(i => f.D[i] > 16 && f.D[i] < 34);
    s.g = s.g || 0;
    for (let i = 0; i < n; i++) {
      const w = clamp(s.w * 0.36, 1, 2.2),
        k = s.g++,
        a = [-w, w, 0, -w * 0.5, w * 0.5, -w * 1.3][k % 6],
        d = 2 + (k % 2) * 0.35 + (k > 2 ? 1 : 0);
      const [x, z] =
        [
          [a, d],
          [a * 0.5, 1.7],
          [a + 0.6, d],
          [a - 0.6, d],
          [a, d + 0.6],
          [0, d],
        ]
          .map(q => this.at(s, ...q))
          .find(q => this.free(...q)) || this.at(s, a * 0.5, 1.7);
      const b = from ? null : far.length ? N[pick(far)] : { x: s.fx, z: s.fz },
        x0 = from ? from.x + (R() - 0.5) * 2.4 : b.x,
        z0 = from ? from.z + (R() - 0.5) * 2.4 : b.z,
        p = this.add({
          st: 'go',
          on: true,
          x: x0,
          z: z0,
          v: 1.9 + R() * 0.8,
          o: (R() - 0.5) * 1.2,
          s,
          wait: from ? i * 0.35 : i * 0.7,
        });
      p.path = (this.nav.path(x0, z0, s.fx, s.fz) || []).concat([[x, z, 0]]);
      p.then = () => {
        p.st = 'stay';
        p.face = s.a + Math.PI;
        p.t = 1e9;
      };
    }
  }
  // 일하는 동안 카메라와 주인공 사이에 들어온 사람인지
  mid(o, f) {
    const c = this.cam,
      ux = f.x - c.x,
      uz = f.z - c.z,
      ul = Math.hypot(ux, uz) || 1,
      x = o.x - c.x,
      z = o.z - c.z,
      al = (x * ux + z * uz) / ul;
    return (
      (Math.hypot(x, z) < this.far && al > -0.4) || (al > 0 && al < ul + 0.4 && Math.abs(x * uz - z * ux) / ul < 0.95)
    );
  }
  walkTo(p, x, z, then) {
    p.path = (this.nav.path(p.c.g.position.x, p.c.g.position.z, x, z) || []).concat([[x, z, 0]]);
    p.k = 0;
    p.st = 'go';
    p.then = then;
  }
  // 다음 갈 곳. 불 켜진 집이 가까우면 들러 본다
  next(p, o) {
    const N = this.nav.n,
      f = this.nav.field(this.nav.near(o.x, o.z)),
      L = this.ok.filter(i => f.D[i] > 24 && f.D[i] < 95);
    if (!L.length) {
      p.t = 3;
      return;
    }
    let i = pick(L);
    const T = [];
    for (; i >= 0; i = f.P[i]) T.push([N[i].x, N[i].z, N[i].w, i]);
    p.path = T.reverse();
    p.k = 0;
  }
  update(dt, f, lit) {
    const A = this.A,
      on = 0.4 + 0.6 * lit;
    let bs = null,
      bd = 3.4;
    for (const p of this.P) {
      const g = p.c.g,
        o = g.position;
      if (p.st == 'walk' && p.idx != null) {
        const w = p.idx < 18 * on * (this.opt.hi ? 1 : 0.5);
        if (w && !p.on) {
          p.on = true;
          const L = this.ok.filter(i => {
              const d = Math.hypot(this.nav.n[i].x - f.x, this.nav.n[i].z - f.z);
              return d > (p.nw ? 26 : 9) && d < 80;
            }),
            q = this.nav.n[pick(L.length ? L : this.ok)];
          if (q) this.put(p, q.x, q.z);
          p.nw = 1;
        }
        g.visible = p.on;
        if (!p.on) continue;
      }
      const pd = Math.hypot(f.x - o.x, f.z - o.z);
      if (!g.visible) g.visible = true;
      const ux = f.x - this.cam.x,
        uz = f.z - this.cam.z,
        ul = Math.hypot(ux, uz) || 1,
        cx = o.x - this.cam.x,
        cz = o.z - this.cam.z,
        cd = Math.hypot(cx, cz),
        al = (cx * ux + cz * uz) / ul,
        sd = Math.abs(cx * uz - cz * ux) / ul;
      if (
        pd > 95 ||
        ((cd < 1.7 || (cd < 2.9 && al > 0 && al < ul - 0.5 && sd < 0.75)) && this.cam.y < o.y + 3) ||
        (this.far && (cd < this.far || this.mid(o, f) || Math.hypot(o.x - this.sg[0], o.z - this.sg[1]) < this.sr))
      )
        g.visible = false;
      if (pd < bd && !p.mute && (p.st == 'walk' || p.st == 'stay')) {
        bd = pd;
        bs = p;
      }
      if (p.wait > 0) {
        p.wait -= dt;
        p.c.anim(dt, 'idle');
        continue;
      }
      if (p.st == 'follow') {
        this.follow(p, dt, f);
        continue;
      }
      if (p.st == 'stay' || p.t > 0) {
        p.t -= dt;
        if (p.face != null) g.rotation.y += angd(g.rotation.y, p.face) * Math.min(1, dt * 7);
        p.c.anim(
          dt,
          A.tk == o
            ? A.tkw
              ? 'talk'
              : 'idle'
            : p.emo ||
                (p.st == 'stay' && (p.em = (p.em || R() * 6) - dt) < 1.4
                  ? (p.em < 0 && (p.em = 5 + R() * 9), 'wave')
                  : 'idle'),
        );
        if (p.st != 'stay' && p.t <= 0) p.face = null;
        continue;
      }
      if (!p.path || p.k >= p.path.length) {
        if (p.then) {
          const t = p.then;
          p.then = null;
          t(p);
          continue;
        }
        if (p.st == 'roam') this.roam(p);
        else this.next(p, o);
        if (!p.path || p.k >= p.path.length) {
          p.c.anim(dt, 'idle');
          continue;
        }
      }
      const q = p.path[p.k],
        a = p.path[p.k - 1] || [o.x, o.z],
        lx = q[0] - a[0],
        lz = q[1] - a[1],
        ll = Math.hypot(lx, lz) || 1,
        of = p.o * clamp((q[2] || 0) / 4, 0, 1),
        tx = q[0] - (lz / ll) * of,
        tz = q[1] + (lx / ll) * of,
        dx = tx - o.x,
        dz = tz - o.z,
        l = Math.hypot(dx, dz);
      if (l < (q[2] ? 0.7 : 0.18)) {
        p.k++;
        if (p.st == 'walk' && q[3] != null) {
          const S = this.nav.n[q[3]].s;
          for (const s of S)
            if ((s.on || s.shown) && R() < 0.16) {
              p.path = [[...this.at(s, (R() - 0.5) * s.w * 0.6, 1.6 + R() * 0.5), 0]];
              p.k = 0;
              p.then = () => {
                p.t = 4 + R() * 6;
                p.face = s.a + Math.PI;
                p.path = null;
              };
              break;
            }
        }
        continue;
      }
      if (p.st == 'walk' && pd < 1.7) {
        p.c.anim(dt, 'wave');
        g.rotation.y += angd(g.rotation.y, Math.atan2(f.x - o.x, f.z - o.z)) * Math.min(1, dt * 8);
        continue;
      }
      const v = Math.min(p.v, l / dt);
      o.x += (dx / l) * v * dt;
      o.z += (dz / l) * v * dt;
      if (q[2]) A.collide(o, 0.35);
      o.y = A.ground(o.x, o.z);
      p.sk = l >= (p.pl ?? 1e9) - 0.001 ? (p.sk || 0) + dt : 0;
      p.pl = l;
      if (p.sk > 1.2) {
        p.sk = 0;
        p.k++;
      }
      g.rotation.y += angd(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
      p.c.anim(dt, 'move', clamp(p.v / 7, 0.12, 0.5));
    }
    for (const k of this.K.values()) {
      const d = Math.hypot(k.x - f.x, k.z - f.z);
      k.c.g.visible = d < 95 && Math.hypot(this.cam.x - k.x, this.cam.z - k.z) > 1.3 && !(this.far && this.mid(k, f));
      if (d > 95) continue;
      const y = d < 6 ? Math.atan2(f.x - k.x, f.z - k.z) : k.s.a;
      k.c.g.rotation.y += angd(k.c.g.rotation.y, y) * Math.min(1, dt * 5);
      k.c.anim(dt, k.emo || (A.tk == k.c.g.position ? (A.tkw ? 'talk' : 'idle') : d < 9 ? 'wave' : 'idle'));
    }
    // 혼잣말
    this.sayT -= dt;
    if (this.say && this.sayT < 0) {
      this.say = null;
      this.sayT = 4 + R() * 5;
    } else if (!this.say && this.sayT < 0 && bs && this.words) {
      this.say = { p: bs, t: this.words(bs) };
      this.sayT = 2.8;
      if (!this.say.t) this.say = null;
    }
  }
  roam(p) {
    const N = this.nav.n,
      f = this.nav.field(this.nav.near(p.hx, p.hz)),
      L = this.ok.filter(i => f.D[i] < 13);
    const i = pick(L.length ? L : [this.nav.near(p.hx, p.hz)]),
      o = p.c.g.position;
    p.path = this.nav.path(o.x, o.z, N[i].x, N[i].z);
    p.k = 0;
    p.t = R() * 2.4;
  }
  // 앞사람 발자취를 따라 걷는다
  follow(p, dt, f) {
    const T = this.trail,
      g = p.c.g,
      o = g.position,
      L = T[T.length - 1];
    if (!L || Math.hypot(L[2] - f.x, L[3] - f.z) > 0.6) {
      const dx = L ? f.x - L[2] : 0,
        dz = L ? f.z - L[3] : 1,
        l = Math.hypot(dx, dz) || 1,
        x = f.x - (dz / l) * 1.15,
        z = f.z + (dx / l) * 1.15,
        h = this.A.hit(x, z);
      T.push([h ? f.x : x, h ? f.z : z, f.x, f.z]);
    }
    const d = Math.hypot(f.x - o.x, f.z - o.z);
    if (d > 26 && T.length > 8) {
      const q = T[T.length - 7];
      this.put(p, q[0], q[1]);
      T.splice(0, T.length - 7);
    }
    while (T.length > 2 && Math.hypot(T[0][0] - o.x, T[0][1] - o.z) < 0.8) T.shift();
    if (d < 2 || !T.length) {
      p.c.anim(dt, 'idle');
      g.rotation.y += angd(g.rotation.y, Math.atan2(f.x - o.x, f.z - o.z)) * Math.min(1, dt * 6);
      return;
    }
    const q = T[0],
      dx = q[0] - o.x,
      dz = q[1] - o.z,
      l = Math.hypot(dx, dz) || 1,
      v = Math.min(l / dt, clamp((d - 1.4) * 2.6, 1.5, 9));
    o.x += (dx / l) * v * dt;
    o.z += (dz / l) * v * dt;
    o.y = this.A.ground(o.x, o.z);
    g.rotation.y += angd(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
    p.c.anim(dt, 'move', clamp(v / 8, 0.15, 1));
  }
}
