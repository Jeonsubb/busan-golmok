// 동네 일. 골목마다 그 동네에서 실제로 하던 일을 하나씩 거든다. 잘할수록 손님이 많이 온다(1~3명)
import * as THREE from 'three';
import { Geo, matV, clamp, lerp, sstep, angd } from './util.js';
import { Stage, VEND, FOOD, bow, into } from './night.js';
import { randLook } from './chara.js';
import { JSnd } from './jsnd.js';
import { hz as hzv } from './music.js';
import { _ } from './i18n.js';
const PI = Math.PI,
  S2 = [-1, 1],
  V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  R = Math.random,
  sin = Math.sin,
  cos = Math.cos,
  avg = L => L.reduce((a, b) => a + b, 0) / (L.length || 1);
const UP = new THREE.Vector3(0, 1, 0),
  BL = new THREE.Color('#c89a6a');
const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o }),
  cyl = (r, h, m, k = 24, r2 = r) => {
    const g = new THREE.CylinderGeometry(r2, r, h, k);
    g.translate(0, h / 2, 0);
    return new THREE.Mesh(g, m);
  };
export class Job extends Stage {
  constructor(Q, q) {
    super(Q.A, Q.G.opt, 7 + Q.A.D.id.length * 31);
    this.Q = Q;
    this.G = Q.G;
    this.q = q;
    this.sl = q.s;
    const K = (this.K = JOBS[Q.A.D.id]),
      s = q.s;
    this.k = {};
    this.hit = {};
    this.sc = [];
    this.tags = [];
    this.dirty = 1;
    this.au = new JSnd();
    this.pp = [];
    this.hint = K.h;
    this.c = { ...K.c };
    const v = K.v ?? 2,
      u = this.seat(s, v);
    this.at(...this.A.folk.at(s, -u, v), s.a);
    this.who(0, 0, 0);
    this.pose([-0.1, 0.1], [-0.1, -0.1]);
    K.b(this);
    this.bake();
    this.c0 = null;
    const f = this.A.folk;
    f.far = K.far ?? 3;
    f.sg = [this.o0[0] + sin(s.a) * 1.6, this.o0[1] + cos(s.a) * 1.6];
    f.sr = K.sr ?? 4.6;
    const k = Q.boss(s),
      [kx, kz] = this.p(...(K.kp || [1.75, -0.35])),
      [tx, tz] = this.p(0, 0.6);
    k.c.g.visible = !K.solo;
    k.c.g.position.set(kx, this.A.ground(kx, kz), kz);
    k.c.g.rotation.y = Math.atan2(tx - kx, tz - kz);
    this.it = K.run(this);
    this.it.next();
  }
  // 무대를 놓을 자리. 기둥이나 벽이 앞을 가리지 않게 좌우로 조금씩 옮겨 보고, 카메라도 양쪽에서 재 본다
  seat(s, v) {
    const c = this.c,
      A = this.A,
      cm = this.G.cam,
      t = Math.tan(((cm.aspect < 0.8 ? 70 : 58) * PI) / 360),
      d = Math.max(c.h / 2 / t, ((cm.aspect < 1 && c.wm) || c.w) / 2 / t / cm.aspect);
    let b = null;
    for (const u of this.K.len
      ? [0, 1, -1, 2, -2, 3.2, -3.2, 4.6, -4.6, 6, -6]
      : [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.8, -2.8])
      for (const f of this.K.fix ? [1] : [1, -1]) {
        const y = c.y * f,
          [x0, z0] = A.folk.at(s, -u, v),
          sa = sin(s.a),
          ca = cos(s.a),
          P = (p, q) => [x0 + p * ca + q * sa, z0 - p * sa + q * ca],
          [lx, lz] = P(c.l[0] * f, c.l[2]),
          sy = sin(s.a + y),
          cy = cos(s.a + y),
          y0 = A.ground(x0, z0);
        let k = Math.abs(u) * 0.24 + (f < 0 ? 0.1 : 0);
        for (const [x, z, r = 0.17] of [...A.cir, ...A.poles, ...A.cols]) {
          const dx = x - lx,
            dz = z - lz,
            q = dx * sy + dz * cy,
            p = Math.abs(dx * cy - dz * sy),
            g = (p - r) / (Math.max(0.15, d - q) * t * cm.aspect);
          if (q > -0.8 && q < d - 0.15 && g < 1.1) k += 3.2 * Math.pow(1.1 - Math.max(0, g), 1.5) * (q < 0.2 ? 0.6 : 1);
          const a = (x - x0) * ca - (z - z0) * sa,
            e = (x - x0) * sa + (z - z0) * ca;
          if (Math.abs(a) < (this.K.len || c.w / 2) + r && e > -0.9 && e < (this.K.len ? 2.2 : 1.5)) k += 2;
        }
        if (this.K.len)
          for (let q = -this.K.len - 0.6; q <= this.K.len + 0.6; q += 0.6)
            for (const w of [0.4, 1.2, 2]) {
              const [px, pz] = P(q, w);
              if (A.hit(px, pz)) k += 1;
              k += Math.abs(A.T(px, pz) - y0) > 0.3 ? 0.5 : 0;
            }
        for (const o of [-0.5, 0, 0.5]) {
          const [px, pz] = P(o * c.w, 0.8);
          if (A.hit(px, pz)) k += 3;
          k += (1 - A.clear(V3(px, y0 + 1.1, pz), V3(lx + sy * d, y0 + 1.4, lz + cy * d))) * 4;
          k += Math.abs(A.T(px, pz) - A.T(x0, z0)) * 2;
        }
        if (!b || k < b.k - 0.01) b = { k, u, f };
      }
    if (b.f < 0) {
      c.y = -c.y;
      c.l = [-c.l[0], ...c.l.slice(1)];
    }
    this.fp = b.f;
    this.sk = b;
    return b.u;
  }
  // 내 자리와 몸짓. 팔은 [앞으로 드는 각, 옆으로 벌리는 각]
  who(u, v, r, dy = 0) {
    const [x, z] = this.p(u, v);
    this.me = { x, z, y: this.A.ground(x, z) + dy, a: this.o[2] + r };
  }
  pose(l, r, h = [0, 0, 0], y = 0, k = 0, st = 'job') {
    this.J = { l, r, h, y, k };
    this.st = st;
  }
  // 무대에 물건을 하나 세운다. 바닥 높이는 무대 가운데에 맞춘다
  obj(o, u, h, v, par = this.g) {
    const [x, z] = this.p(u, v);
    o.position.set(x, this.y(this.o[0], this.o[1]) + h, z);
    o.rotation.y = this.o[2];
    par.add(o);
    return o;
  }
  mk(f, u = 0, h = 0, v = 0, par) {
    return this.obj(this.part(f, new THREE.Group()), u, h, v, par);
  }
  // 화면에 띄우는 것
  say(t, q = 1) {
    this.pop = { t: _(t), q, i: (this.pop?.i || 0) + 1 };
  }
  tip(t, v) {
    this.hint = v ? _(t, v) : t;
    this.dirty = 1;
  }
  mark(q, t) {
    this.sc.push(q);
    this.au.good(q);
    if (t) this.say(t, q);
    const i = this.pp.findIndex(p => p == null);
    if (i >= 0) this.pp[i] = q;
    this.dirty = 1;
    const k = this.Q.boss(this.sl);
    k.emo = q > 0.8 ? 'clap' : q < 0.4 ? '' : 'idle';
    clearTimeout(this.kt);
    this.kt = setTimeout(() => (k.emo = ''), 1500);
  }
  bar(o) {
    this.gz = o;
  }
  // 누르고 떼기. a 가운데, l 왼쪽, r 오른쪽
  down(k) {
    if (!this.k[k]) {
      this.k[k] = 1;
      this.hit[k] = 1;
    }
  }
  free(k) {
    this.k[k] = 0;
  }
  *wait(t, f) {
    let c = 0;
    while (c < t) {
      const dt = yield;
      c += dt;
      f?.(Math.min(1, c / t), dt);
    }
  }
  // 누를 때까지
  *press(k = 'a', f) {
    while (!this.hit[k]) {
      const dt = yield;
      f?.(dt);
    }
    this.hit[k] = 0;
  }
  // 카메라. 꼭 담아야 할 너비 w와 높이 h를 화면 비율에 맞춰 거리로 바꾼다
  cam(dt, asp, fov) {
    if (this.eye) {
      const [P, l] = this.eye(dt, asp, fov),
        sh = (this.sh = (this.sh || 0) * Math.exp(-dt * 7));
      if (sh > 0.002) P.y += sin(this.t * 61) * sh;
      return [P, l];
    }
    const c = this.c,
      t = Math.tan((fov * PI) / 360),
      d = this.lim(Math.max(c.h / 2 / t, ((asp < 1 && c.wm) || c.w) / 2 / t / asp), asp),
      n = [...c.l, c.y, c.p, d],
      q = this.c0 || (this.c0 = [...n]),
      k = 1 - Math.exp(-dt * (c.k || 3));
    for (let i = 0; i < 6; i++) q[i] = lerp(q[i], n[i], k);
    const [u, h, v, y, p, D] = q,
      [x, z] = this.p(u, v),
      a = this.o[2] + y,
      b = this.y(this.o[0], this.o[1]),
      /* 세로 화면에서 옆으로 넓은 무대는 위아래가 남으니 가운데로 내려 준다 */ d0 = this.done
        ? asp < 1
          ? 0.24 + (this.tw || 0) * 0.3
          : 0.15 + (this.tw || 0)
        : asp < 1
          ? 0.07 + 0.07 * sstep(0.25, 0.5, c.h / 2 / t / d)
          : 0.09,
      dq = (this.dq = lerp(this.dq ?? d0, d0, k)),
      dn = dq * 2 * t * D,
      l = V3(x, b + h, z),
      P = V3(x + sin(a) * cos(p) * D, b + h + sin(p) * D - (asp < 1 ? 0 : dn * 0.6), z + cos(a) * cos(p) * D);
    P.lerpVectors(l, P, Math.max(0.3, this.A.clear(l, P)));
    l.y -= dn;
    const sh = (this.sh = (this.sh || 0) * Math.exp(-dt * 7));
    if (sh > 0.002) {
      P.y += sin(this.t * 61) * sh;
      P.x += sin(this.t * 47) * sh;
    }
    return [P, l];
  }
  // 좁은 길에서는 앞 건물이 양옆을 가리므로 무대 양끝이 다 보이는 데까지만 물러난다
  lim(d, asp) {
    const c = this.c,
      k = asp.toFixed(1);
    if (this.la != k) {
      this.la = k;
      const w = ((asp < 1 && c.wm) || c.w) * 0.4,
        a = this.o[2] + c.y,
        y = this.y(this.o[0], this.o[1]) + 1.2,
        E = [-1, -0.5, 0, 0.5, 1].map(q => {
          const [x, z] = this.p(c.l[0] + q * w, c.l[2] * 0.5);
          return V3(x, y, z);
        }),
        [x, z] = this.p(c.l[0], c.l[2]);
      let D = d;
      for (; D > 2.8; D -= 0.25) {
        const P = V3(x + sin(a) * D, y + D * sin(c.p), z + cos(a) * D);
        if (E.every(e => this.A.clear(e, P) > 0.97) && !this.post(x, z, P, asp)) break;
      }
      this.ld = D;
    }
    return Math.min(d, Math.max(2.8, this.ld));
  }
  // 전봇대나 유리 지붕 기둥이 화면 가운데를 막는지 본다. 막으면 기둥 앞까지 다가간다
  post(x, z, P, asp) {
    const D = Math.hypot(P.x - x, P.z - z),
      fx = (x - P.x) / D,
      fz = (z - P.z) / D,
      t = Math.tan(((this.G.cam.fov || 50) * PI) / 360) * asp;
    return [...(this.A.poles || []), ...(this.A.cols || [])].some(p => {
      const a = (p.x ?? p[0]) - P.x,
        b = (p.z ?? p[1]) - P.z,
        s = a * fx + b * fz;
      return s > -0.1 && s < D - 0.4 && Math.abs(a * fz - b * fx) < 0.2 + 0.62 * t * Math.max(0, s);
    });
  }
  // 일을 마치고 점수표를 보는 동안 무대에 남아 있는다
  rest(n) {
    this.done = n;
    this.want = this.gz = this.lane = null;
    this.tel = 0;
    this.fov = 0;
    this.cap = '';
    this.tags = [];
    if (this.st != 'sitjob') this.st = this.K.rest || (n > 2 ? 'dance' : n > 1 ? 'wave' : 'idle');
    for (const m of this.C) if (!m.keep) m.st = n > 1 ? 'clap' : '';
    const k = this.Q.boss(this.sl);
    clearTimeout(this.kt);
    k.emo = n > 1 ? 'clap' : 'idle';
    // 돌아다니는 일은 멈춘 자리에서 지나는 사람을 비킨다
    const f = this.A.folk,
      m = this.me || this.G.me.g?.position;
    if (!f.sr && m) {
      f.sg = [m.x, m.z];
      f.sr = 2.8;
    }
    // 점수표가 화면 아래를 가리니까 조금 물러나 위쪽에 담는다
    if (this.K.fin) this.K.fin(this);
    else if (!this.eye) {
      this.c = { ...this.c, h: this.c.h * 1.16, w: this.c.w * 1.06, ...(this.K.r || {}) };
      if (this.fp < 0 && this.K.r?.l) this.c.l = [-this.K.r.l[0], ...this.K.r.l.slice(1)];
      this.la = 0;
      if (this.K.r?.a) this.me = { ...this.me, a: this.o[2] + this.K.r.a };
    }
  }
  update(dt) {
    if (this.over) {
      if (this.done) {
        this.t += dt;
        for (const m of this.C) m.c.anim(dt, m.st, 0);
      }
      return;
    }
    this.t += dt;
    for (const m of this.C) m.c.anim(dt, m.st, m.v || 0);
    for (const f of this.T) f(dt, this.t);
    const r = this.it.next(dt);
    this.hit = {};
    if (r.done) {
      this.over = 1;
      const a = avg(this.sc);
      this.au.stop();
      this.Q.jobEnd(a > 0.78 ? 3 : a > 0.45 ? 2 : 1, a);
    }
  }
  // 정리
  quit() {
    this.over = 1;
    this.gone?.();
    clearTimeout(this.kt);
    this.au.stop();
    const f = this.A.folk;
    f.far = 0;
    f.sr = 0;
    const k = this.Q.boss(this.sl);
    k.c.g.visible = true;
    k.emo = '';
    k.c.g.position.set(k.x, this.A.ground(k.x, k.z), k.z);
    k.c.g.rotation.y = this.sl.a;
    this.A.scene.remove(this.g);
    this.g.traverse(o => {
      o.geometry?.dispose();
    });
    this.G.me.J = null;
  }
}
// 흩뿌리는 알갱이. go(자리, 개수, 빠르기)로 터뜨린다
class Burst {
  constructor(J, g, m, n) {
    this.J = J;
    this.n = n;
    this.i = 0;
    this.P = [];
    this.M = new THREE.InstancedMesh(g, m, n);
    this.M.frustumCulled = false;
    this.M.castShadow = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      this.M.setMatrixAt(i, z);
      this.P.push({ t: 0 });
    }
    J.g.add(this.M);
    J.T.push(dt => this.step(dt));
  }
  go(x, y, z, k, f) {
    for (let i = 0; i < k; i++) {
      const p = this.P[this.i++ % this.n];
      Object.assign(
        p,
        { x, y, z, vx: 0, vy: 0, vz: 0, t: 2.4, s: 1, g: 9, rx: R() * 6, rz: R() * 6, sp: (R() - 0.5) * 14 },
        f(i),
      );
    }
  }
  step(dt) {
    const m = Burst.m || (Burst.m = new THREE.Matrix4()),
      q = Burst.q || (Burst.q = new THREE.Quaternion()),
      e = Burst.e || (Burst.e = new THREE.Euler());
    let on = 0;
    this.P.forEach((p, i) => {
      if (p.t <= 0) return;
      on = 1;
      p.t -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fl = p.fl ?? -99;
      if (p.y < fl) {
        p.y = fl;
        p.vy *= -0.28;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.sp *= 0.4;
      }
      p.rx += p.sp * dt;
      const s = p.s * Math.min(1, p.t * 4);
      m.compose(V3(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx, p.ry || 0, p.rz)), V3(s, s, s));
      this.M.setMatrixAt(i, m);
    });
    if (on || this.on) this.M.instanceMatrix.needsUpdate = true;
    this.on = on;
  }
}
// 작업대
const table = (J, w, d, h, v, c = '#8a5f3c', u = 0) =>
  J.put(
    s => {
      s.rb(w, 0.07, d, 0.02, 0, h - 0.035, 0, c).box(w - 0.16, 0.12, d - 0.12, 0, h - 0.19, 0, '#5d4029');
      for (const a of S2)
        for (const b of S2) s.box(0.07, h - 0.07, 0.07, a * (w / 2 - 0.1), 0, b * (d / 2 - 0.09), '#4a3524');
    },
    u,
    v,
  );
const bulbs = (J, w, v, h) => {
  J.str([-w, v, h], [w, v, h], 8, 0.22);
  for (const q of S2)
    J.put(s => s.cyl(0.035, h + 0.05, 0, 0, 0, '#4a4d50', 7).cyl(0.16, 0.06, 0, 0, 0, '#2f3336', 10), q * w, v);
};
export const JOBS = {
  // 전포: 저울을 보며 세 번 나눠 붓는 손흘림 커피
  jeonpo: {
    n: '커피 내리기',
    c: { l: [0.05, 1.16, 0.45], y: 0.24, p: 0.19, w: 1.5, h: 1.72 },
    shop: ['에프엠커피하우스', '커널커피&디자인'],
    re: /카페/,
    h: '누르고 있으면 물이 나와요',
    ks: [['a', '물 붓기']],
    ask: [
      '커피 손님이 밀렸는데 손이 모자라예. 물 붓는 것만 좀 도와주실랍니까?',
      '저울 보고 30, 150, 250그램에 딱딱 멈추면 됩니더. 천천히 하이소.',
    ],
    yes: '내려 볼게요',
    end: [
      ,
      '쪼매 진하네예. 물 좀 타서 내면 됩니더. 고맙심더.',
      '향 좋네예! 손님들이 좋아하겠심더.',
      '저울을 딱딱 맞췄네! 우리 가게서 일하실랍니까?',
    ],
    b(J) {
      const H = 0.72;
      table(J, 1.9, 0.66, H, 0.74);
      J.put(
        (s, l, b) => {
          s.rb(0.36, 0.035, 0.34, 0.01, 0.04, H + 0.017, -0.16, '#1d2023');
          b.box(0.11, 0.004, 0.05, 0.04, H + 0.036, -0.02, '#9fe3c0');
          s.rb(0.62, 0.03, 0.3, 0.01, 0.62, H + 0.015, 0.02, '#a87b4c');
          for (let i = 0; i < 3; i++) s.cyl(0.05, 0.09, 0.44 + i * 0.18, H + 0.03, 0.02, '#f7f4ec', 18, 0.062);
          s.cyl(0.09, 0.2, -0.66, H, 0.05, '#3a2a20', 16)
            .cyl(0.093, 0.03, -0.66, H + 0.2, 0.05, '#c9a06a', 16)
            .rb(0.2, 0.26, 0.13, 0.02, -0.44, H + 0.13, 0.14, '#c79a62')
            .box(0.12, 0.09, 0.004, -0.44, H + 0.1, 0.208, '#f3ead6');
        },
        0,
        0.74,
      );
      // 서버와 드리퍼
      const gl = lam('#cfe3ea', { transparent: true, opacity: 0.3, depthWrite: false }),
        o = J.obj(new THREE.Group(), 0.04, H + 0.035, 0.58);
      o.add(cyl(0.085, 0.17, gl, 28, 0.105));
      J.cf = cyl(0.08, 0.16, lam('#3a1d0e'), 28, 0.1);
      J.cf.scale.y = 0.001;
      o.add(J.cf);
      J.part(s => {
        s.cyl(0.112, 0.014, 0, 0.17, 0, '#23272a', 28)
          .tor(0.05, 0.012, 0.135, 0.09, 0, '#23272a')
          .cyl(0.14, 0.012, 0, 0.184, 0, '#f6f3ea', 28)
          .cyl(0.055, 0.13, 0, 0.196, 0, '#f6f3ea', 28, 0.15)
          .tor(0.15, 0.008, 0, 0.326, 0, '#fffdf6', 0, PI / 2)
          .tor(0.045, 0.012, -0.15, 0.26, 0, '#f6f3ea');
      }, o);
      const pf = cyl(0.13, 0.004, lam('#efe3c8'), 28);
      pf.position.y = 0.312;
      J.wt = cyl(0.122, 0.006, lam('#5a3520'), 28);
      J.wt.position.y = 0.27;
      J.bl = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 10), lam('#6e452b'));
      J.bl.position.y = 0.262;
      J.bl.scale.y = 0.12;
      o.add(J.wt, J.bl);
      J.o3 = o;
      // 주전자: 손잡이를 잡는 자리가 가운데
      J.kt0 = J.mk(
        s =>
          s
            .cyl(0.125, 0.17, 0.22, -0.13, 0, '#24282b', 24, 0.105)
            .cyl(0.106, 0.018, 0.22, 0.04, 0, '#30363a', 24)
            .ball(0.018, 0.22, 0.075, 0, '#b98a55')
            .rb(0.03, 0.2, 0.035, 0.012, 0.01, -0.05, 0, '#b98a55')
            .box(0.12, 0.022, 0.028, 0.06, 0.035, 0, '#30363a')
            .box(0.1, 0.022, 0.028, 0.06, -0.115, 0, '#30363a')
            .bar(V3(0.33, -0.09, 0), V3(0.41, 0, 0), 0.026, '#24282b')
            .bar(V3(0.41, 0, 0), V3(0.42, 0.09, 0), 0.022, '#24282b')
            .bar(V3(0.42, 0.09, 0), V3(0.5, 0.12, 0), 0.019, '#24282b'),
        -0.45,
        1.27,
        0.6,
      );
      J.jet = J.obj(
        cyl(0.0085, 1, new THREE.MeshLambertMaterial({ color: '#dff0f5', transparent: true, opacity: 0.85 }), 8),
        0.05,
        1.02,
        0.58,
      );
      J.jet.visible = false;
      J.up('steam', 0.04, 0.58, H + 0.36, 5, [0.5, 0.08, 0.2, 0.5], 0.05);
      bulbs(J, 1.75, -0.1, 2.45);
      J.lamp(0.7, 1.7, 2, 9);
      J.lamp(-1.1, 0.9, 2.2, 5);
      J.who(0, 0, 0);
    },
    *run(J) {
      J.pp = [null, null, null];
      let w = 0,
        fl = 0,
        lv = 0,
        sv = 0;
      const U = 270,
        au = J.au,
        go = (dt, on) => {
          fl = lerp(fl, on ? 1 : 0, 1 - Math.exp(-dt * (on ? 7 : 11)));
          if (fl < 0.02 && !on) fl = 0;
          w += fl * dt * 42;
          lv += fl * dt * 42;
          const dr = Math.min(lv, dt * (6 + lv * 0.55));
          lv -= dr;
          sv += dr;
          const T = 0.34 * fl;
          J.kt0.rotation.z = lerp(J.kt0.rotation.z, -T - 0.02, 0.3);
          J.jet.visible = fl > 0.06;
          J.jet.scale.set(0.5 + fl * 0.7, 0.2, 0.5 + fl * 0.7);
          J.jet.position.y = J.o3.position.y + 0.27;
          J.wt.position.y = 0.262 + Math.min(0.045, lv * 0.0013);
          J.cf.scale.y = Math.max(0.001, Math.min(1, sv / 300));
          J.wt.material.color.set('#4a2a18').lerp(BL, clamp(lv / 50, 0, 0.55));
          au.lv('pour', fl * 0.05, 1300 + lv * 8);
          au.lv('drip', dr > 0.05 ? 0.012 : 0);
          J.pose([-0.95, -0.3], [-1.86 - 0.05 * fl, 0.02], [0.22, 0.12, 0], 0, 0.03);
        };
      for (const [to, tip] of [
        [30, '누르고 있으면 물이 나와요. 먼저 30그램까지 부어요'],
        [150, '가운데부터 천천히, 150그램까지'],
        [250, '마지막이에요. 250그램까지'],
      ]) {
        J.tip(tip);
        J.want = () => ({ a: w + fl * 4 < to - 1 });
        let q = 0;
        for (;;) {
          const dt = yield;
          go(dt, J.k.a);
          J.bar({ f: w / U, z: [(to - 6) / U, (to + 6) / U], t: `${Math.round(w)} g`, s: `/ ${to} g` });
          if (J.k.a || w < to - 14) q = 0;
          else if ((q += dt) > 0.55) break;
        }
        const e = Math.abs(w - to);
        J.mark(
          e <= 2 ? 1 : e <= 6 ? 1 - (e - 2) * 0.035 : e <= 14 ? 0.86 - (e - 6) * 0.045 : 0.3,
          e <= 6 ? '딱 맞아요' : w > to ? '조금 넘었어요' : '조금 모자라요',
        );
        J.want = null;
        if (to == 30) J.tip('원두가 부풀어 오르게 잠깐 기다려요');
        if (to < 250)
          yield* J.wait(to == 30 ? 1.9 : 1.1, (k, dt) => {
            go(dt, 0);
            if (to == 30) J.bl.scale.y = 0.12 + 0.5 * sin((Math.min(1, k * 1.3) * PI) / 2);
            J.bar({ f: w / U, t: `${Math.round(w)} g` });
          });
        else J.bl.scale.y = 0.2;
      }
      J.gz = null;
      J.tip('다 됐어요');
      yield* J.wait(1.5, (k, dt) => {
        go(dt, 0);
        J.pose([-0.95, -0.3], [-0.95, 0.3], [0.1, 0, 0]);
      });
    },
  },
  // 동래: 큰 번철에 쪽파를 깔고 부치는 파전
  dongnae: {
    n: '파전 뒤집기',
    r: { l: [0.1, 1.05, 0.35], p: 0.24, w: 2.6, h: 2.5 },
    c: { l: [0.08, 0.96, 0.55], y: 0.16, p: 0.38, w: 2.1, h: 2.15 },
    shop: ['동래할매파전', '진이네밥집'],
    re: /백반|전\/|부침/,
    h: '가장자리가 노릇해지면 뒤집어요',
    ks: [['a', '뒤집기']],
    v: 2.1,
    ask: [
      '동래 하면 파전 아입니까. 장날에는 파전 묵는 재미로 동래장에 온다 했어예.',
      '내가 부칠 테니까 뒤집는 것만 좀 해 주이소. 가장자리가 노릇할 때 한 번에 딱!',
    ],
    yes: '뒤집어 볼게요',
    end: [
      ,
      '모양은 좀 그래도 맛은 똑같심더. 고맙심더.',
      '노릇노릇하이 잘 됐네예! 막걸리 생각나는데예.',
      '한 번에 싹 뒤집었네! 우리 집 비법을 우째 알았습니까?',
    ],
    b(J) {
      const H = 0.7;
      J.put(
        (s, l, b) => {
          for (let i = 0; i < 4; i++) {
            const a = (i * PI) / 2 + PI / 4;
            s.box(0.06, H - 0.08, 0.06, cos(a) * 0.5, 0, sin(a) * 0.5, '#3d4246');
          }
          s.tor(0.52, 0.03, 0, H - 0.14, 0, '#3d4246', 0, PI / 2).cyl(0.17, 0.05, 0, H - 0.3, 0, '#2a2d30', 18);
          for (let i = 0; i < 14; i++)
            b.cone(
              0.035,
              0.11,
              cos(i * 0.449) * 0.15,
              H - 0.25,
              sin(i * 0.449) * 0.15,
              i % 2 ? '#3f7fe0' : '#5fa0f0',
              5,
            );
          s.cyl(0.66, 0.05, 0, H - 0.05, 0, '#1f2224', 44, 0.69).tor(0.68, 0.022, 0, H, 0, '#33383b', 0, PI / 2);
          for (const q of S2) s.tor(0.09, 0.018, q * 0.76, H - 0.02, 0, '#33383b', 0, PI / 2);
        },
        0,
        0.82,
      );
      table(J, 0.86, 0.66, 0.66, 0.8, '#9a6b42', 1.28);
      table(J, 0.72, 0.62, 0.66, 0.78, '#9a6b42', -1.2);
      J.put(
        (s, l, b) => {
          s.cyl(0.3, 0.02, 0, 0.66, 0, '#e9e2d2', 30, 0.33).tor(0.32, 0.012, 0, 0.685, 0, '#c9b98f', 0, PI / 2);
        },
        1.28,
        0.8,
      );
      J.put(
        s => {
          s.cyl(0.15, 0.17, -0.08, 0.66, 0.04, '#c8ced0', 24, 0.2)
            .cyl(0.185, 0.01, -0.08, 0.8, 0.04, '#f1e7c6', 24)
            .cyl(0.012, 0.34, 0.02, 0.8, 0.02, '#8b6a43', 6, 0.012, 0, 0, -0.6);
          for (let i = 0; i < 16; i++)
            s.cyl(
              0.011,
              0.4,
              0.17 + (i % 5) * 0.022,
              0.68 + ((i / 5) | 0) * 0.02,
              -0.02,
              '#5d9b45',
              5,
              0.009,
              0,
              PI / 2,
            ).cyl(
              0.012,
              0.12,
              0.17 + (i % 5) * 0.022,
              0.68 + ((i / 5) | 0) * 0.02,
              0.22,
              '#f2f4e6',
              5,
              0.011,
              0,
              PI / 2,
            );
        },
        -1.2,
        0.78,
      );
      const face = (c, onion, sp) => g => {
        g.cyl(0.4, 0.012, 0, 0, 0, c, 26, 0.4);
        for (let i = 0; i < 9; i++) {
          const x = (i - 4) * 0.082,
            l = Math.sqrt(0.15 - x * x) * 1.8;
          g.rb(
            0.03,
            0.012,
            l,
            0.005,
            x + (((i * 7) % 3) - 1) * 0.008,
            0.014,
            (((i * 5) % 3) - 1) * 0.012,
            onion[i % 2],
            (((i * 3) % 5) - 2) * 0.05,
          );
        }
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4,
            r = 0.09 + ((i * 0.137) % 1) * 0.26;
          g.rb(0.05, 0.016, 0.022, 0.007, cos(a) * r, 0.018, sin(a) * r, sp[i % sp.length], a);
        }
      };
      // 앞면은 반죽, 뒷면은 익은 색. 뒷면 색은 뒤집은 때에 따라 달라진다
      J.jon = () => {
        const o = new THREE.Group(),
          a = new Geo(),
          b = new Geo();
        face('#f3e8c2', ['#6fae4e', '#8fbf63'], ['#f0b7a0', '#fbf6ea', '#e2896a'])(a);
        face('#ffffff', ['#7f9a4a', '#93a95a'], ['#e39a74', '#fff', '#c8643f'])(b);
        const A = a.mesh(matV),
          B = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
        B.rotation.x = PI;
        const E = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 8, 40), lam('#f0e2b4'));
        E.rotation.x = PI / 2;
        o.add(A, B, E);
        J.obj(o, 0, H + 0.015, 0.82);
        return { o, B: B.material, E: E.material };
      };
      J.oil = new Burst(
        J,
        new THREE.SphereGeometry(0.011, 6, 4),
        new THREE.MeshBasicMaterial({ color: '#ffe9b0' }),
        60,
      );
      J.up('steam', 0, 0.82, H + 0.05, 10, [0.9, 0.3, 0.45, 0.4], 0.3);
      J.sp = S2.map(q =>
        J.mk(
          s =>
            s
              .rb(0.13, 0.012, 0.16, 0.004, 0, 0, 0.12, '#b9c1c4')
              .box(0.022, 0.022, 0.34, 0, 0.02, -0.12, '#6b4a30', 0, 0.18),
          q * 0.45,
          H + 0.06,
          0.42,
        ),
      );
      bulbs(J, 2, -0.1, 2.45);
      J.lamp(-0.5, 1.9, 2.1, 9);
      J.lamp(1, 1, 2.2, 5);
      J.who(0, 0.02, 0);
    },
    *run(J) {
      J.pp = [null, null, null];
      const au = J.au,
        G0 = new THREE.Color('#f3e8c2'),
        G1 = new THREE.Color('#dba63c'),
        G2 = new THREE.Color('#3b2212'),
        col = (m, p, a, b) =>
          p < a
            ? m.copy(G0).lerp(G1, sstep(0.15, 1, p / a))
            : p < b
              ? m.copy(G1)
              : m.copy(G1).lerp(G2, Math.min(1, (p - b) * 4.5)),
        y0 = J.y(J.o[0], J.o[1]) + 0.715,
        idle = (t, k = 0) => {
          J.pose(
            [-1.05 - 0.06 * sin(t * 3) - k * 1.3, -0.12],
            [-1.05 - 0.06 * sin(t * 3 + 1) - k * 1.3, 0.12],
            [0.3 - k * 0.5, 0, 0],
            0,
            0.08 - k * 0.08,
          );
          J.sp.forEach((o, i) => {
            o.position.y = y0 + 0.06 + k * 0.55;
            o.rotation.x = -k * 0.8;
          });
        };
      for (let n = 0; n < 3; n++) {
        const T = [4.4, 3.7, 3.1][n],
          zw = [0.2, 0.17, 0.14][n],
          za = 0.52 + R() * 0.18,
          zb = za + zw,
          q = J.jon();
        J.tip(
          n
            ? ['', '한 장 더! 이번에는 불이 세요', '마지막 장이에요. 더 빨리 익어요'][n]
            : '가장자리가 노릇해지면 뒤집어요',
        );
        let p = 0;
        q.o.scale.setScalar(0.01);
        yield* J.wait(0.55, k => {
          q.o.scale.set(sstep(0, 1, k), 1, sstep(0, 1, k));
          au.lv('oil', 0.06 * k);
          idle(J.t);
        });
        J.want = () => ({ a: p > za + zw * 0.45 });
        J.hit.a = 0;
        while (p < 1.02 && !J.hit.a) {
          const dt = yield;
          p += dt / T;
          col(q.E.color, p, za, zb);
          au.lv('oil', 0.05 + 0.07 * p);
          au.lv('sizzle', 0.015 + 0.05 * sstep(za - 0.15, za + 0.05, p));
          if (R() < dt * (4 + p * 14)) {
            const a = R() * 6.28;
            J.oil.go(q.o.position.x + cos(a) * 0.41, y0 + 0.03, q.o.position.z + sin(a) * 0.41, 1, () => ({
              vx: (R() - 0.5) * 0.5,
              vz: (R() - 0.5) * 0.5,
              vy: 0.6 + R() * 0.7,
              t: 0.35,
              fl: y0,
            }));
          }
          idle(J.t);
          J.bar({ p, z: [za, zb], k: 'jeon' });
        }
        J.want = null;
        const m = (za + zb) / 2,
          d = Math.abs(p - m) / (zw / 2),
          g =
            p > 1 ? 0.1 : d < 0.55 ? 1 : d < 1 ? 0.85 : Math.min(Math.abs(p - za), Math.abs(p - zb)) < 0.08 ? 0.5 : 0.2;
        col(q.B.color, p, za, zb);
        if (p < za) q.B.color.lerp(G0, 0.35);
        J.gz = null;
        J.mark(
          g,
          g > 0.95 ? '노릇노릇, 딱 좋아요' : g > 0.8 ? '잘 뒤집었어요' : p < m ? '조금 일렀어요' : '조금 탔어요',
        );
        const spin = g > 0.95 ? 3 : 1;
        au.h(900, 0.3, 0.2, 0.7, 'bandpass', 0, 0.05);
        au.lv('sizzle', 0.01);
        au.lv('oil', 0.02);
        yield* J.wait(0.78, k => {
          q.o.position.y = y0 + sin(k * PI) * (g > 0.95 ? 1.05 : 0.75);
          q.o.rotation.x = -k * PI * spin;
          idle(J.t, sin(Math.min(1, k * 2.2) * PI));
        });
        q.o.rotation.x = PI;
        q.o.position.y = y0 + 0.02;
        J.sh = 0.03;
        au.h(3200, 0.6, 0.3, 0.5, 'highpass');
        au.n(80, 0.18, 0.2, 'sine', 50);
        J.oil.go(q.o.position.x, y0 + 0.05, q.o.position.z, 22, () => {
          const a = R() * 6.28;
          return {
            x: q.o.position.x + cos(a) * 0.4,
            z: q.o.position.z + sin(a) * 0.4,
            vx: cos(a) * 0.7,
            vz: sin(a) * 0.7,
            vy: 0.9 + R() * 0.8,
            t: 0.5,
            fl: y0,
          };
        });
        yield* J.wait(0.95, (k, dt) => {
          au.lv('oil', 0.07);
          idle(J.t);
        });
        const [x, z] = J.p(1.28, 0.8),
          a = q.o.position.clone(),
          b = V3(x, J.y(x, z) + 0.69 + n * 0.035, z);
        yield* J.wait(0.42, k => {
          q.o.position.lerpVectors(a, b, sstep(0, 1, k));
          q.o.position.y += sin(k * PI) * 0.3;
          idle(J.t, sin(k * PI) * 0.5);
        });
      }
      J.tip('파전 세 장이 나왔어요');
      au.lv('oil', 0.02);
      yield* J.wait(1.1, () => idle(J.t));
    },
  },
  // 구포: 장날마다 앉던 뻥튀기 기계
  gupo: {
    n: '뻥튀기 튀기기',
    r: { l: [-0.4, 1.5, 0.5], w: 3.7, wm: 2.9, h: 2.6, a: 0.25 },
    c: { l: [-0.16, 1.1, 0.6], y: -0.12, p: 0.2, w: 3, wm: 2.75, h: 2.1 },
    fix: 1,
    shop: ['미소떡방앗간', '만수무강야채'],
    re: /떡|채소|분식/,
    h: '누르고 있으면 압력이 올라가요',
    ks: [['a', '돌리기']],
    v: 2.2,
    ask: [
      '장날이라 뻥튀기 손님이 줄을 섰는데, 통 돌릴 사람이 없어예.',
      '바늘이 초록 칸에 있게 살살 돌리이소. 다 되면 뻥 터뜨리면 됩니더!',
    ],
    yes: '돌려 볼게요',
    end: [
      ,
      '쪼매 덜 터진 것도 있는데, 구수하이 괜찮네예.',
      '잘 튀겨졌네예! 한 봉지 갖고 가이소.',
      '시원하게 다 터졌네! 옆집까지 소리 들렸겠다!',
    ],
    b(J) {
      J.put(
        (s, l, b) => {
          s.rb(1.15, 0.06, 0.62, 0.02, 0, 0.12, 0, '#3a3d40');
          for (const q of S2)
            s.box(0.06, 0.78, 0.06, q * 0.52, 0.1, 0.16, '#6b4e33', 0, -0.2).box(
              0.06,
              0.78,
              0.06,
              q * 0.52,
              0.1,
              -0.16,
              '#6b4e33',
              0,
              0.2,
            );
          for (let i = 0; i < 9; i++)
            b.cone(
              0.06,
              0.2 + (i % 3) * 0.07,
              -0.32 + i * 0.08,
              0.17,
              ((i % 2) - 0.5) * 0.12,
              ['#e2701c', '#f0a83a', '#ffd070'][i % 3],
              6,
            );
        },
        0,
        0.7,
      );
      // 돌아가는 통
      J.dr = J.mk(
        s => {
          s.cyl(0.27, 0.62, 0, -0.31, 0, '#2c2f32', 26, 0.27, 0, 0, -PI / 2);
          for (const x of [-0.24, 0, 0.24]) s.tor(0.275, 0.018, x, 0, 0, '#55595c', PI / 2);
          s.cyl(0.19, 0.12, 0.37, -0.06, 0, '#6b7175', 20, 0.13, 0, 0, -PI / 2)
            .cyl(0.05, 0.2, -0.41, -0.1, 0, '#7d8589', 10, 0.05, 0, 0, -PI / 2)
            .box(0.05, 0.26, 0.05, -0.5, -0.24, 0, '#7d8589')
            .cyl(0.028, 0.18, -0.6, -0.31, 0, '#a5794a', 8, 0.028, 0, 0, -PI / 2);
          for (let i = 0; i < 5; i++)
            s.box(0.5, 0.012, 0.02, 0, 0.27 * cos(i * 1.257) - 0.006, 0.27 * sin(i * 1.257), '#4a4e51', 0, i * 1.257);
        },
        0,
        0.78,
        0.7,
      );
      const f = J.dr;
      f.position.y += 0;
      // 압력계
      const dl = document.createElement('canvas');
      dl.width = dl.height = 160;
      const x = dl.getContext('2d');
      x.fillStyle = '#f8f6ee';
      x.beginPath();
      x.arc(80, 80, 78, 0, 7);
      x.fill();
      const arc = (a, b, c) => {
        x.strokeStyle = c;
        x.lineWidth = 20;
        x.beginPath();
        x.arc(80, 80, 58, PI * (0.75 + a * 1.5), PI * (0.75 + b * 1.5));
        x.stroke();
      };
      arc(0, 0.46, '#d8d3c4');
      arc(0.46, 0.76, '#3f9a63');
      arc(0.76, 1, '#d2432e');
      const T = new THREE.CanvasTexture(dl);
      T.colorSpace = THREE.SRGBColorSpace;
      const G = J.obj(new THREE.Group(), 0.32, 1.2, 0.78),
        d = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), new THREE.MeshBasicMaterial({ map: T }));
      d.position.z = 0.031;
      J.part(
        s =>
          s
            .cyl(0.165, 0.06, 0, -0.03, 0, '#2b2e31', 28, 0.165, 0, PI / 2)
            .cyl(0.02, 0.3, 0, -0.36, -0.01, '#7d8589', 8),
        G,
      );
      J.nd = new THREE.Group();
      J.nd.add(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.13, 0.008).translate(0, 0.045, 0),
          new THREE.MeshBasicMaterial({ color: '#1d2226' }),
        ),
      );
      J.nd.position.z = 0.038;
      G.add(d, J.nd);
      // 철망 바구니와 자루
      J.put(
        s => {
          for (let i = 0; i < 14; i++) {
            const a = i * 0.4488;
            s.cyl(0.008, 0.66, cos(a) * 0.36, 0.05, sin(a) * 0.36, '#9aa3a7', 4, 0.008);
          }
          for (const h of [0.06, 0.27, 0.48, 0.7]) s.tor(0.36, 0.01, 0, h, 0, '#9aa3a7', 0, PI / 2);
          s.rb(0.36, 0.42, 0.26, 0.08, 0.72, 0.21, 0.25, '#d8cba8').rb(
            0.32,
            0.12,
            0.22,
            0.05,
            0.72,
            0.42,
            0.25,
            '#f6efdc',
          );
        },
        1.02,
        0.72,
      );
      J.hp = J.mk(
        s => {
          for (let i = 0; i < 90; i++) {
            const a = i * 2.4,
              r = Math.sqrt(i / 90) * 0.31;
            s.ico(
              0.045 + (i % 3) * 0.008,
              cos(a) * r,
              (0.31 - r) * 0.45,
              sin(a) * r,
              i % 4 ? '#fbf5e2' : '#f3dfae',
              0.9,
            );
          }
        },
        1.02,
        0.07,
        0.72,
      );
      J.hp.scale.y = 0.02;
      J.hp.visible = false;
      J.pc = new Burst(
        J,
        new THREE.IcosahedronGeometry(0.036, 0),
        new THREE.MeshLambertMaterial({ color: '#fdf6e0', emissive: '#4a4230' }),
        J.opt.hi ? 260 : 140,
      );
      for (let i = 0; i < 26; i++)
        (J.F.pop || (J.F.pop = [])).push([0, 0, 0, 1.3 + J.r() * 1.1, 1.3 + J.r(), 0.13 + J.r() * 0.12, 0.42]);
      J.up('smoke', -0.05, 0.7, 1.1, 4, [1.1, 0.25, 0.4, 0.3], 0.12);
      bulbs(J, 2.1, -0.35, 2.6);
      J.lamp(0.1, 1.5, 0.9, 5, '#ff9a4a');
      J.lamp(-0.9, 2, 2.2, 8);
      J.who(-1.12, 0.66, PI / 2);
    },
    *run(J) {
      J.pp = [null, null];
      const au = J.au,
        [px, pz] = J.p(0.4, 0.7),
        py = J.y(px, pz) + 0.8,
        sm = J.fx.pop;
      sm.visible = false;
      sm.position.set(px, py, pz);
      let ph = 0,
        sp = 0,
        pr = 0.18,
        st = 9;
      const turn = (dt, on) => {
        sp = lerp(sp, on ? 1 : 0, 1 - Math.exp(-dt * 6));
        ph += dt * (1 + sp * 7.5) * (sp > 0.03 ? 1 : 0);
        J.dr.rotation.x = ph;
        const a = sin(ph) * 0.32,
          b = cos(ph) * 0.22;
        J.pose([-1.05 + a, -0.1 + b * 0.5], [-1.05 + a * 0.9, 0.16 + b * 0.5], [0.12, 0, 0], 0, 0.1 + b * 0.16);
        au.lv('gear', 0.05 * sp, 620 + 90 * sin(ph * 2));
        au.lv('fire', 0.07);
        st += dt;
        sm.visible = st < 2.2;
        sm.material.uniforms.uO.value = 0.95 * Math.max(0, 1 - st / 2.2);
        J.nd.rotation.z = PI * (0.75 - pr * 1.5) + (R() - 0.5) * 0.03;
      };
      for (let n = 0; n < 2; n++) {
        J.pc.M.material.color.set(n ? '#ffe08a' : '#fdf6e0');
        let ok = 0,
          bad = 0,
          ov = 0,
          in0 = 0;
        const need = n ? 4.2 : 3.8;
        J.tip(n ? '이번에는 옥수수예요. 초록 칸이 움직여요' : '누르면 압력이 올라요. 바늘을 초록 칸에 붙잡아 두세요');
        pr = 0.18;
        J.want = () => ({ a: pr < zc - 0.01 + (J.k.a ? 0.02 : -0.02) });
        let zc = 0.61;
        while (ok < need) {
          const dt = yield,
            zw = n ? 0.095 : 0.125;
          zc = 0.61 + (n ? 0.1 * sin(J.t * 1.15) : 0.03 * sin(J.t * 0.8));
          pr = clamp(pr + dt * (J.k.a ? 0.36 + 0.12 * sin(J.t * 2.3) : -0.27 - 0.05 * sin(J.t * 1.7)), 0, 1);
          turn(dt, J.k.a);
          const i = Math.abs(pr - zc) < zw;
          if (i) {
            in0 = 1;
            ok += dt;
          } else if (in0) bad += dt;
          if (pr > 0.97 && !(ov % 1)) {
            ov += 1;
            pr = 0.78;
            J.say('압력이 너무 높아요', 0.2);
            au.n(2700, 0.5, 0.09, 'triangle', 2900);
            au.h(4200, 0.6, 0.2, 0.6, 'highpass');
          }
          au.lv('hiss', pr > 0.8 ? (pr - 0.8) * 0.35 : 0);
          J.bar({ p: pr, z: [zc - zw, zc + zw], f2: ok / need, k: 'pr' });
        }
        J.want = () => ({ a: !J.k.a });
        J.gz = null;
        J.tip('다 됐어요. 뻥 터뜨려요!');
        J.btn = ['a', '뻥!'];
        J.dirty = 1;
        J.k.a = 0;
        yield* J.press('a', dt => turn(dt, 0));
        J.want = null;
        J.btn = null;
        J.k.a = 0;
        for (let i = 0; i < 14; i++) au.n(2650 + (i % 2) * 190, 0.05, 0.05, 'triangle', 0, i * 0.03);
        J.say('뻥이요!');
        yield* J.wait(0.5, (k, dt) => turn(dt, 0));
        st = 0;
        J.sh = 0.16;
        au.h(520, 0.8, 1, 0.5, 'lowpass');
        au.n(96, 0.55, 0.6, 'sine', 34);
        au.h(1900, 0.18, 0.4, 0.6);
        for (let i = 0; i < 20; i++)
          au.h(2600 + R() * 2400, 0.02, 0.05 + 0.09 * R(), 3, 'bandpass', 0.12 + R() * R() * 1.4);
        J.pc.go(px, py, pz, J.opt.hi ? 120 : 66, () => {
          const a = (R() - 0.5) * 1.9,
            v = 1.6 + R() * 2.9;
          return {
            x: px,
            y: py + R() * 0.1,
            z: pz,
            vx: (cos(J.o[2]) * cos(a) + sin(J.o[2]) * sin(a)) * v,
            vz: (-sin(J.o[2]) * cos(a) + cos(J.o[2]) * sin(a)) * v,
            vy: 1.6 + R() * 3.2,
            t: 1.5 + R() * 1.6,
            s: 0.7 + R() * 0.8,
            fl: py - 0.78,
            g: 8,
          };
        });
        for (const m of J.C) m.st = 'up';
        const g = clamp(1 - bad * 0.13 - ov * 0.2, 0.15, 1);
        J.mark(g, g > 0.85 ? '다 터졌어요' : g > 0.5 ? '잘 터졌어요' : '조금 덜 터졌어요');
        J.hp.visible = true;
        yield* J.wait(1.6, (k, dt) => {
          turn(dt, 0);
          J.hp.scale.y = Math.max(J.hp.scale.y, (n + sstep(0.1, 0.6, k)) * 0.62);
          J.hp.position.y = py - 0.8 + 0.05 + J.hp.scale.y * 0.02;
        });
        for (const m of J.C) m.st = 'idle';
      }
      J.tip('쌀 한 되, 옥수수 한 되가 다 튀겨졌어요');
      au.lv('gear', 0);
      yield* J.wait(0.7, dt => turn(0.016, 0));
    },
  },
  // 부평: 야시장 매대에서 주문대로 내주기
  bupyeong: {
    n: '매대 보기',
    c: { l: [-1.02, 1.14, 0.7], y: 0.3, p: 0.17, w: 5.5, wm: 4.7, h: 2.45 },
    fix: 1,
    shop: ['깡통골목원조비빔당면', '깡통사거리분식'],
    re: /분식|백반/,
    h: '손님이 말한 음식을 건네요',
    ks: [
      ['l', '비빔당면', '#d8502a'],
      ['a', '유부주머니', '#e0a13c'],
      ['r', '어묵', '#8a6a3f'],
    ],
    v: 2.2,
    solo: 1,
    sr: 6,
    ask: [
      '손님이 한꺼번에 몰려가 정신이 없어예. 음식 좀 내주실랍니까?',
      '비빔당면은 피란 시절부터 시장 사람들이 허기 달래던 음식이라 캅니더. 손님이 부르는 대로 주면 됩니더.',
    ],
    yes: '도와드릴게요',
    end: [
      ,
      '바쁜데 도와줘서 고맙심더. 처음엔 다 그렇지예.',
      '손이 빠르네예! 덕분에 줄이 다 빠졌심더.',
      '주문을 척척 맞추네! 장사 해 본 사람이지예?',
    ],
    b(J) {
      const H = 0.74;
      J.put(
        (s, l, b) => {
          const w = 3.1;
          s.rb(w, 0.62, 0.84, 0.04, 0, 0.36, 0, '#efebe1')
            .box(w + 0.02, 0.08, 0.86, 0, 0.6, 0, '#b5382c')
            .box(w + 0.12, 0.05, 0.98, 0, H - 0.05, 0, '#c9cfce');
          for (let i = 0; i < 5; i++) s.box(0.56, 0.32, 0.014, -1.24 + i * 0.62, 0.17, 0.425, '#e0dbcd');
          for (const q of S2) for (const d of S2) s.box(0.05, 1.5, 0.05, q * (w / 2 - 0.03), H, d * 0.42, '#e4e7e4');
          for (let i = 0; i < 10; i++)
            l.box(
              w / 10 + 0.004,
              0.05,
              1.24,
              -w / 2 + ((i + 0.5) * w) / 10,
              2.3,
              0.06,
              i % 2 ? '#f6eeda' : '#c8352b',
              0,
              0.16,
            );
          for (let i = 0; i < 10; i++)
            l.box(w / 10 + 0.004, 0.17, 0.02, -w / 2 + ((i + 0.5) * w) / 10, 2.05, 0.67, i % 2 ? '#f6eeda' : '#c8352b');
          b.box(w - 0.3, 0.03, 0.1, 0, 2.18, 0.3, '#ffe6b4').box(w - 0.3, 0.03, 0.1, 0, 2.18, -0.2, '#ffe6b4');
          // 비빔당면: 말아 둔 당면과 고명
          s.box(0.92, 0.06, 0.6, -1, H, 0, '#8d9698');
          for (let i = 0; i < 8; i++) {
            const x = -1.33 + (i % 4) * 0.22,
              z = -0.14 + ((i / 4) | 0) * 0.28;
            for (let k = 0; k < 4; k++)
              s.tor(0.075 - k * 0.012, 0.02, x, H + 0.07 + k * 0.022, z, k % 2 ? '#cdb48a' : '#bfa273', 0, PI / 2);
            s.ball(0.026, x, H + 0.16, z, '#c5331f', 0.7, 1.2, 1, 8)
              .box(0.05, 0.012, 0.02, x + 0.05, H + 0.15, z + 0.02, '#4f8f43', 0.6)
              .box(0.05, 0.012, 0.016, x - 0.045, H + 0.15, z - 0.02, '#f0c63c', -0.5)
              .box(0.05, 0.012, 0.02, x, H + 0.15, z - 0.05, '#c98f45', 1.2);
          }
          // 유부주머니: 미나리로 묶은 주머니가 국물에 담겼다
          s.cyl(0.36, 0.13, 0, H, 0, '#b9c1c3', 30, 0.4).cyl(0.36, 0.01, 0, H + 0.1, 0, '#d6b06a', 30);
          for (let i = 0; i < 9; i++) {
            const a = i * 0.76,
              r = i > 6 ? 0.1 : 0.25,
              x = cos(a) * r,
              z = sin(a) * r;
            s.ball(0.082, x, H + 0.13, z, i % 2 ? '#d9983d' : '#cf8b30', 0.85, 1, 1, 10)
              .cone(0.05, 0.06, x, H + 0.18, z, '#e3aa55', 7)
              .tor(0.03, 0.009, x, H + 0.19, z, '#4f8f43', 0, PI / 2);
          }
        },
        0,
        0.95,
      );
      J.put((s, l, b) => FOOD.어묵(s, l, b), 1, 0.95, 0, H - 0.95 + 0.02, 0.64);
      J.word('시장 매대', 0, 1.64, 2.42, 0, 1.6, 0.34, '#b5382c', '#fff6dd');
      J.up('steam', 0, 0.95, H + 0.2, 7, [1, 0.35, 0.5, 0.36], 0.2);
      J.up('steam', 1, 0.95, H + 0.3, 5, [1, 0.3, 0.45, 0.36], 0.2);
      J.lamp(-0.7, 2.2, 2, 6);
      J.lamp(1, 2.3, 2, 6);
      J.lamp(0, 0.9, 1.9, 4);
      // 건네는 음식
      J.fd = [
        g =>
          g
            .cyl(0.07, 0.06, 0, 0, 0, '#f4f0e4', 18, 0.11)
            .tor(0.05, 0.022, 0, 0.075, 0, '#c9ad7e', 0, PI / 2)
            .ball(0.03, 0, 0.1, 0, '#c5331f', 0.6, 1, 1, 8)
            .box(0.05, 0.012, 0.02, 0.045, 0.09, 0.02, '#4f8f43', 0.6)
            .box(0.05, 0.012, 0.016, -0.04, 0.09, -0.02, '#f0c63c'),
        g =>
          g
            .cyl(0.07, 0.06, 0, 0, 0, '#f4f0e4', 18, 0.11)
            .ball(0.065, 0, 0.08, 0, '#d9983d', 0.85, 1, 1, 10)
            .tor(0.026, 0.008, 0, 0.13, 0, '#4f8f43', 0, PI / 2),
        g => {
          g.cyl(0.008, 0.36, 0, -0.05, 0, '#dcbb87', 5);
          for (let i = 0; i < 4; i++)
            g.rb(
              0.1,
              0.028,
              0.05,
              0.01,
              ((i % 2) - 0.5) * 0.01,
              0.05 + i * 0.062,
              0,
              i % 2 ? '#e8b96c' : '#f0c985',
              0,
              0.4,
            );
        },
      ].map(f => {
        const o = J.mk(f, 0, H + 0.2, 0.95);
        o.visible = false;
        return o;
      });
      J.who(0, 0.16, 0);
    },
    *run(J) {
      const N = 8,
        F = ['비빔당면', '유부주머니', '어묵'],
        au = J.au,
        Q = [],
        W = J.K.ks.map(k => k[2]);
      J.pp = Array(N).fill(null);
      let fly = null,
        ar = 0,
        ak = 1;
      const spot = i => J.p(-2.12 - i * 0.78, 1.02 + (i % 2) * 0.16),
        add = (o, i) => {
          const [x, z] = spot(i + 2);
          const m = J.man(0, 0, 0, 'move', { ...randLook(), apron: 0 });
          m.c.g.position.set(x, J.A.ground(x, z), z);
          m.o = o;
          m.v = 0.3;
          Q.push(m);
        };
      const L = [];
      for (let i = 0, p = -1; i < N; i++) {
        let a;
        do a = (R() * 3) | 0;
        while (a == p && R() < 0.7);
        p = a;
        L.push(i < 5 ? [a] : [a, (a + 1 + ((R() * 2) | 0)) % 3]);
      }
      for (let i = 0; i < 4; i++) add(L[i], i);
      // 줄 서기와 팔 움직임
      const live = dt => {
        Q.forEach((m, i) => {
          const [x, z] = m.go || spot(i),
            o = m.c.g.position,
            dx = x - o.x,
            dz = z - o.z,
            d = Math.hypot(dx, dz),
            v = Math.min(d, dt * 2.6);
          if (d > 0.03) {
            o.x += (dx / d) * v;
            o.z += (dz / d) * v;
            o.y = J.A.ground(o.x, o.z);
            m.st = 'move';
            m.c.g.rotation.y += angd(m.c.g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
          } else {
            m.st = m.em || 'idle';
            m.c.g.rotation.y += angd(m.c.g.rotation.y, J.o[2] + PI / 2 + 0.35 + (i ? 0.12 : 0.1)) * Math.min(1, dt * 9);
          }
        });
        for (let i = Q.length - 1; i >= 0; i--)
          if (Q[i].go && Math.hypot(Q[i].go[0] - Q[i].c.g.position.x, Q[i].go[1] - Q[i].c.g.position.z) < 0.1) {
            J.g.remove(Q[i].c.g);
            J.C.splice(J.C.indexOf(Q[i]), 1);
            Q.splice(i, 1);
          }
        ar = Math.max(0, ar - dt * 3);
        const s = ak - 1;
        J.pose(
          [-0.95 - 0.5 * ar * (s >= 0 ? 1 : 0.3), 0.35 * s * ar - 0.1],
          [-0.95 - 0.5 * ar * (s <= 0 ? 1 : 0.3), 0.35 * s * ar + 0.1],
          [0.18, -s * 0.3 * ar, 0],
          0,
          0.05 + 0.08 * ar,
        );
        if (fly) {
          fly.t += dt * 3.2;
          const k = Math.min(1, fly.t);
          fly.o.position.lerpVectors(fly.a, fly.b, k);
          fly.o.position.y += sin(k * PI) * 0.55;
          fly.o.rotation.y = k * 5;
          if (k >= 1) {
            fly.o.visible = false;
            fly = null;
          }
        }
      };
      const line = [];
      yield* J.wait(0.5, (k, dt) => live(dt));
      for (let n = 0; n < N; n++) {
        let i = Q.findIndex(m => !m.go);
        while (i < 0 || Math.hypot(Q[i].c.g.position.x - spot(0)[0], Q[i].c.g.position.z - spot(0)[1]) > 0.5) {
          live(yield);
          i = Q.findIndex(m => !m.go);
          if (i > 0) (Q.unshift(...Q.splice(i, 1)), (i = 0));
        }
        const m = Q[i],
          T = n < 3 ? 6.5 : n < 5 ? 5.2 : 6.6;
        let t = T,
          k = 0,
          bad = 0;
        J.tip(n == 5 ? '이제 두 가지씩 시켜요. 차례대로 건네요' : n ? J.hint : '손님이 말한 음식을 건네요');
        J.want = () => {
          const w = {};
          if (t < T - 0.45 && !fly && !J.k.l && !J.k.a && !J.k.r) w['lar'[m.o[k]]] = 1;
          return w;
        };
        const o = m.c.g.position;
        m.em = 'wave';
        au.n(620, 0.09, 0.05, 'triangle', 760);
        while (k < m.o.length && t > 0) {
          const dt = yield;
          t -= dt;
          live(dt);
          J.tags = [
            {
              x: o.x,
              y: o.y + 2.02,
              z: o.z,
              h: m.o
                .map((f, j) => `<span class="${j < k ? 'ok' : ''}"><i style="background:${W[f]}"></i>${_(F[f])}</span>`)
                .join(''),
              p: t / T,
            },
          ];
          for (const [j, c] of ['l', 'a', 'r'].entries())
            if (J.hit[c] && !fly) {
              ar = 1;
              ak = 2 - j;
              if (j == m.o[k]) {
                const O = J.fd[j];
                O.visible = true;
                const [x, z] = J.p([-0.95, 0, 1][j], 0.95);
                fly = { o: O, t: 0, a: V3(x, J.y(x, z) + 1, z), b: V3(o.x, o.y + 1.15, o.z) };
                k++;
                au.n([523, 587, 659][j], 0.16, 0.08, 'triangle');
                au.h(2400, 0.05, 0.12, 2);
              } else {
                bad++;
                t -= 0.7;
                J.say('그거 말고예', 0.2);
                au.n(196, 0.16, 0.08, 'triangle', 165);
                m.em = '';
              }
              break;
            }
        }
        J.want = null;
        J.tags = [];
        const g =
          k < m.o.length
            ? 0.05
            : clamp(1 - Math.max(0, T - t - (m.o.length > 1 ? 2 : 1.05)) * 0.15 - bad * 0.35, 0.15, 1);
        J.mark(g, k < m.o.length ? '손님이 그냥 갔어요' : g > 0.95 ? '빨라요' : g > 0.7 ? '좋아요' : '');
        m.em = g > 0.5 ? 'eat' : 'no';
        yield* J.wait(0.42, (q, dt) => live(dt));
        const [gx, gz] = J.p(-4.6 - R(), 2.6 + R());
        m.go = [gx, gz];
        Q.push(...Q.splice(Q.indexOf(m), 1));
        if (n + 4 < N) add(L[n + 4], 3);
        J.dirty = 1;
      }
      J.tip('줄이 다 빠졌어요');
      yield* J.wait(0.9, (k, dt) => live(dt));
    },
  },
  // 기장: 대변항 멸치털이. 한 줄로 서서 소리에 맞춰 그물을 턴다
  gijang: {
    n: '멸치 털기',
    c: { l: [0, 0.98, 0.95], y: 0.16, p: 0.24, w: 5.6, wm: 4.7, h: 2.5 },
    v: 2.3,
    sr: 6,
    kp: [3.3, -0.6],
    shop: ['기장건어물', '고래건어물', '청해건어물'],
    re: /건어물|수산|횟집/,
    h: '"어야" 다음에 "디야!" 하고 털어요',
    ks: [['a', '디야!']],
    ask: [
      '봄이면 대변항에서 멸치를 텁니더. 뱃사람들이 한 줄로 서가 그물을 터는데, 한 사람이 모자라예.',
      '"어야" 하면 "디야!" 하고 같이 털면 됩니더. 박자가 맞아야 멸치가 떨어집니더.',
    ],
    yes: '같이 털게요',
    end: [
      ,
      '박자는 쪼매 놓쳤어도 멸치는 많이 털었네예. 고생했심더.',
      '이야, 손발이 맞네예! 오늘 멸치 좋심더.',
      '뱃사람 다 됐네! 봄에 대변항 오면 꼭 부를게예.',
    ],
    b(J) {
      const hi = J.opt.hi;
      J.put((s, l) => {
        l.box(5.9, 0.014, 1.75, 0, 0.03, 1.55, '#2f6fb0');
        for (const q of S2) s.box(5.9, 0.05, 0.05, 0, 0.03, 1.55 + q * 0.87, '#9fb4c4');
        for (const [u, v, c] of [
          [-3.15, 1.1, '#e6b32e'],
          [-3.2, 1.75, '#3f8f6a'],
          [3.25, 1.6, '#e6b32e'],
        ]) {
          s.box(0.62, 0.3, 0.44, u, 0, v, c).box(0.54, 0.02, 0.36, u, 0.24, v, '#c7d2d9');
          for (let i = 0; i < 9; i++)
            s.ball(
              0.03,
              u - 0.2 + (i % 5) * 0.1,
              0.275,
              v - 0.1 + ((i / 5) | 0) * 0.18,
              i % 2 ? '#8fa6b5' : '#d5dfe4',
              0.6,
              0.5,
              2.2,
              6,
              i * 0.7,
            );
        }
        for (const q of S2) s.cyl(0.05, 1.15, q * 2.72, 0, 0.36, '#6b5a45', 8);
        s.tor(0.26, 0.05, 2.9, 0.06, -0.1, '#d3a35a', 0, PI / 2).tor(0.2, 0.045, 2.9, 0.14, -0.1, '#c89650', 0, PI / 2);
      });
      // 그물
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const x = cv.getContext('2d');
      x.strokeStyle = '#fff';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(64, 64);
      x.moveTo(64, 0);
      x.lineTo(0, 64);
      x.stroke();
      const T = new THREE.CanvasTexture(cv);
      T.wrapS = T.wrapT = THREE.RepeatWrapping;
      T.repeat.set(46, 11);
      T.anisotropy = 8;
      const nx = 40,
        ny = 10,
        G = new THREE.PlaneGeometry(1, 1, nx, ny),
        P = G.attributes.position,
        M = new THREE.Mesh(
          G,
          new THREE.MeshLambertMaterial({
            map: T,
            color: '#7fc0b4',
            alphaTest: 0.3,
            transparent: true,
            side: THREE.DoubleSide,
          }),
        );
      M.frustumCulled = false;
      J.g.add(M);
      const rope = [];
      for (let i = 0; i < nx; i++) {
        const o = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), lam('#e0b04a'));
        J.g.add(o);
        rope.push(o);
      }
      const y0 = J.y(J.o[0], J.o[1]),
        hv = a => [1.06 - cos(a) * 0.54, sin(-a) * 0.54];
      J.H = u => 0;
      const pt = (u, b, t) => {
        const l = J.H(u),
          [h, v] = hv(-0.95 - 1.2 * l),
          w = sin(b * 6.5 - t * 11) * 0.13 * J.amp * (1 - b * 0.7) * sin(b * PI),
          e = b * b * (3 - 2 * b);
        return [u, lerp(h, 0.05, e) + w + sin(b * PI) * 0.1 + l * 0.18 * sin(b * PI), v + b * 1.35 + 0.05];
      };
      J.amp = 0;
      J.pt = pt;
      const N = hi ? 90 : 46,
        fg = new Geo();
      fg.ball(0.05, 0, 0, 0, '#cfdae1', 0.42, 0.36, 1.5, 8)
        .ball(0.047, 0, 0.012, 0, '#5f7f97', 0.3, 0.3, 1.45, 8)
        .cone(0.03, 0.05, 0, -0.025, -0.09, '#8fa6b5', 4, 0, -PI / 2)
        .ball(0.008, 0.016, 0.006, 0.05, '#1d2226', 1, 1, 1, 5);
      J.fm = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#39444c' });
      const F = (J.F2 = new THREE.InstancedMesh(fg.geo(), J.fm, N));
      F.frustumCulled = false;
      J.g.add(F);
      const S = [...Array(N)].map(() => [-2.5 + J.r() * 5, 0.12 + J.r() * 0.75, J.r() * 6.3]),
        m = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        e = new THREE.Euler();
      J.fn = N;
      J.net = t => {
        let k = 0;
        for (let j = 0; j <= ny; j++)
          for (let i = 0; i <= nx; i++) {
            const [u, h, v] = pt(-2.72 + (5.44 * i) / nx, j / ny, t),
              [X, Z] = J.p(u, v);
            P.setXYZ(k++, X, y0 + h, Z);
          }
        P.needsUpdate = true;
        G.computeVertexNormals();
        rope.forEach((o, i) => {
          const a = V3().fromBufferAttribute(P, i),
            b = V3().fromBufferAttribute(P, i + 1);
          o.position.copy(a).add(b).multiplyScalar(0.5);
          o.scale.y = a.distanceTo(b) * 1.1;
          o.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
        });
        S.forEach(([u, b, r], i) => {
          const [a, h, v] = pt(u, b, t),
            [X, Z] = J.p(a, v);
          m.compose(
            V3(X, y0 + h + 0.01, Z),
            q.setFromEuler(e.set(0.7, r, 0)),
            V3(1, 1, 1).multiplyScalar(i < J.fn ? 1 : 0),
          );
          F.setMatrixAt(i, m);
        });
        F.instanceMatrix.needsUpdate = true;
      };
      // 떨어진 멸치가 쌓인다
      const Hn = hi ? 260 : 130,
        HP = (J.HP = new THREE.InstancedMesh(fg.geo(), J.fm, Hn));
      HP.frustumCulled = false;
      for (let i = 0; i < Hn; i++) {
        const u = (J.r() + J.r() + J.r() - 1.5) * 3.1,
          v = 1.6 + (J.r() + J.r() - 1) * 0.72,
          [X, Z] = J.p(u, v);
        m.compose(
          V3(X, y0 + 0.05 + J.r() * 0.09, Z),
          q.setFromEuler(e.set((J.r() - 0.5) * 0.5, J.r() * 6.3, (J.r() - 0.5) * 2.4)),
          V3(1, 1, 1),
        );
        HP.setMatrixAt(i, m);
      }
      HP.count = 0;
      J.g.add(HP);
      J.fl = new Burst(J, fg.geo(), J.fm, hi ? 200 : 110);
      J.y0 = y0;
      J.M4 = [-1.98, 0.66, 1.98].map((u, i) => {
        const m = J.man(u, 0, 0, 'job', {
          item: [1, 0, 2][i],
          hair: [0, 6, 0][i],
          hairC: [4, 0, 0][i],
          top: 4,
          topC: [2, 5, 3][i],
          apron: [3, 4, 1][i],
          bot: 0,
          botC: 1,
        });
        m.u = u;
        return m;
      });
      bulbs(J, 3.4, -0.35, 2.7);
      J.lamp(-1.4, 2.1, 2.4, 9, '#ffdcae');
      J.lamp(1.5, 2.1, 2.4, 9, '#ffdcae');
      J.who(-0.66, 0, 0);
    },
    *run(J) {
      const U = 0.6,
        au = J.au,
        B = [];
      let b = 3;
      for (const p of ['cpcp', 'cpcp', 'cppr', 'cppr', 'cppp']) for (const c of p) B.push({ t: b++ * U, c });
      const P = B.filter(q => q.c == 'p'),
        E = b * U + 0.4;
      let t = 0,
        la = -9,
        mi = -9,
        big = 0,
        n = 0,
        i0 = 0,
        sh = 0;
      J.sc = [];
      const lift = q => (q < 0 || q > 0.42 ? 0 : sin((q / 0.42) * PI));
      const amp = q => Math.exp(-Math.max(0, q) * 2.6);
      J.lane = [];
      J.want = () => ({ a: !J.k.a && P.some(q => !q.s && Math.abs(q.t - t) < 0.03) });
      while (t < E) {
        const dt = yield;
        t += dt;
        while (i0 < B.length && B[i0].t < t + 0.1) {
          const q = B[i0++],
            w = Math.max(0, q.t - t);
          if (q.c == 'r') continue;
          au.n(q.c == 'c' ? 112 : 86, 0.22, 0.34, 'sine', 52, w);
          au.h(300, 0.08, 0.2, 0.8, 'lowpass', w);
          for (const [f, v] of q.c == 'c'
            ? [
                ['D3', 0.05],
                ['A3', 0.03],
              ]
            : [
                ['A3', 0.06],
                ['D3', 0.05],
              ])
            for (const d of [-3, 4])
              au.n(hzv(f) + d * 0.4, 0.34, v, 'sawtooth', hzv(f) * (q.c == 'c' ? 1.12 : 0.89), w, 0.05);
        }
        for (const q of B)
          if (!q.d && t >= q.t) {
            q.d = 1;
            if (q.c == 'c') {
              la = q.t;
              big = 0.5;
              sh = 0.7;
            } else if (q.c == 'p') {
              la = q.t;
              big = 1;
              if (!q.s) mi = q.t;
            }
          }
        if (J.hit.a) {
          const q = P.filter(q => !q.s).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0],
            d = q ? Math.abs(q.t - t) : 9;
          if (d < 0.2) {
            const g = d < 0.09 ? 1 : 0.7;
            q.s = g;
            J.sc.push(g);
            J.say(g == 1 ? '딱 맞아요' : '좋아요', g);
            mi = -9;
            n++;
            const [c, y] = [J.y0, 0.8];
            au.h(1300, 0.2, 0.3, 0.6, 'bandpass', 0, 0.03);
            for (let i = 0; i < 14; i++) au.h(3000 + R() * 2600, 0.014, 0.05, 3, 'bandpass', 0.18 + R() * 0.5);
            J.fl.go(0, 0, 0, J.opt.hi ? 26 : 14, () => {
              const u = -2.4 + R() * 4.8,
                [, h, v] = J.pt(u, 0.3 + R() * 0.4, t),
                [X, Z] = J.p(u, v),
                s = 1 + R() * 1.1;
              return {
                x: X,
                y: c + h,
                z: Z,
                vx: (R() - 0.5) * 1.4 + sin(J.o[2]) * s,
                vz: (R() - 0.5) * 1.4 + cos(J.o[2]) * s,
                vy: 2.2 + R() * 2.2,
                t: 1.7,
                fl: c + 0.07,
                g: 9.5,
              };
            });
            J.fn = Math.round((J.opt.hi ? 90 : 46) * (1 - (n / P.length) * 0.92));
            J.HP.count = Math.round((J.HP.instanceMatrix.count * n) / P.length);
            J.sh = 0.02;
            if (q.t > t) {
              la = t;
              big = 1;
              q.d = 1;
            }
          } else J.say('조금 일러요', 0.2);
        }
        for (const q of P)
          if (!q.s && t > q.t + 0.2) {
            q.s = 0.12;
            J.sc.push(0.12);
            J.say('놓쳤어요', 0.2);
          }
        const q = t - la,
          L = lift(q) * big,
          ms = t - mi < 0.5 ? 1 : 0;
        J.amp = amp(q) * (big || 0);
        J.H = u => L * (1 - ms * Math.exp(-(((u + 0.66) / 0.6) ** 2)));
        const arm = u => -0.95 - 1.2 * J.H(u);
        for (const m of J.M4) {
          const a = arm(m.u);
          m.c.J = { l: [a, -0.05], r: [a, 0.05], h: [-0.1 * L, 0, 0], y: L * 0.05, k: 0.06 - 0.1 * L };
        }
        const a = arm(-0.66);
        J.pose([a, -0.05], [a, 0.05], [-0.1 * L, 0, 0], L * 0.05 * (1 - ms), 0.06 - 0.1 * L);
        J.net(t);
        J.lane = B.filter(q => q.c != 'r' && q.t - t < 3.2 && q.t - t > -0.35 && !(q.s >= 0.7)).map(q => ({
          d: q.t - t,
          l: q.c == 'c' ? '어야' : '디야',
          c: q.c == 'c' ? 'c' : q.s ? 'x' : '',
        }));
        const c = B.find(q => q.c == 'c' && t > q.t && t < q.t + 0.45);
        J.tags = c
          ? J.M4.map(m => {
              const [x, z] = J.p(m.u, 0);
              return { x, y: J.y0 + 1.98, z, h: _('어야') };
            })
          : [];
      }
      J.lane = null;
      J.tags = [];
      J.tip('멸치가 상자 가득 모였어요');
      J.want = null;
      for (const m of J.C) m.st = 'up';
      J.st = 'up';
      yield* J.wait(1.2, (k, dt) => {
        J.H = () => 0;
        J.amp = 0;
        J.net(9);
      });
    },
  },
  // 40계단: 거리의 악사와 아코디언 주고받기
  sasipgyedan: {
    n: '아코디언 주고받기',
    c: { l: [0.02, 1.17, 0.2], y: -0.2, p: 0.15, w: 4, wm: 3, h: 2.3 },
    v: 2.2,
    kp: [-1.5, -0.7],
    shop: ['전주식당', '부광식당'],
    re: /백반|카페/,
    h: '어르신이 켜는 소리를 잘 들어요',
    ks: [
      ['l', '도', '#d8502a'],
      ['a', '미', '#e0a13c'],
      ['r', '솔', '#3c7fb5'],
    ],
    ask: [
      '40계단에 아코디언 켜는 사람 동상 봤지예? 오늘은 진짜 악사 어르신이 오셨는데 짝이 없어예.',
      '어르신이 한 마디 켜면 고대로 따라 켜 주이소. 음은 도, 미, 솔 셋뿐입니더.',
    ],
    yes: '따라 켜 볼게요',
    end: [
      ,
      '틀려도 괜찮심더. 어르신이 간만에 웃으셨네예.',
      '둘이 켜니까 거리가 다 살아나네예! 고맙심더.',
      '귀가 억수로 밝네! 어르신이 제자 삼고 싶다 카십니더.',
    ],
    b(J) {
      const seat = (s, u) => {
        for (let i = 0; i < 4; i++) {
          const a = (i * PI) / 2 + PI / 4;
          s.bar(
            V3(u + cos(a) * 0.19, 0, -0.12 + sin(a) * 0.17),
            V3(u + cos(a) * 0.13, 0.41, -0.12 + sin(a) * 0.12),
            0.022,
            '#6b4a2a',
          );
        }
        s.cyl(0.22, 0.05, u, 0.4, -0.12, '#a87b4c', 18).tor(0.17, 0.012, u, 0.16, -0.12, '#6b4a2a', 0, PI / 2);
      };
      J.put((s, l, b) => {
        seat(s, -0.68);
        seat(s, 0.72);
        s.rb(0.62, 0.07, 0.36, 0.03, 1.62, 0.035, 0.62, '#5a2f2a', -0.3)
          .box(0.54, 0.015, 0.28, 1.62, 0.07, 0.62, '#b5382c', -0.3)
          .rb(0.6, 0.3, 0.05, 0.02, 1.56, 0.19, 0.44, '#5a2f2a', -0.3, -0.35);
        for (let i = 0; i < 9; i++)
          s.cyl(
            0.026,
            0.01,
            1.44 + ((i * 0.37) % 1) * 0.34,
            0.085,
            0.57 + ((i * 0.53) % 1) * 0.12,
            i % 2 ? '#d9b45a' : '#c5ccce',
            8,
          );
        // 옛 거리 등
        s.cyl(0.05, 2.5, -2.15, 0, -0.45, '#2f3437', 8).cyl(0.13, 0.1, -2.15, 0, -0.45, '#2f3437', 12);
        l.cyl(0.12, 0.24, -2.15, 2.5, -0.45, '#ffe0a6', 10, 0.16);
        s.cone(0.2, 0.14, -2.15, 2.74, -0.45, '#2f3437', 10);
      });
      const mk = c => {
        const o = new THREE.Group(),
          h = f => {
            const g = new Geo();
            f(g);
            const m = g.mesh(matV);
            o.add(m);
            return m;
          },
          L = h(g => {
            g.rb(0.075, 0.3, 0.17, 0.02, 0, 0, 0, c).rb(0.079, 0.03, 0.174, 0.01, 0, 0, 0, '#e8c15a');
            for (let i = 0; i < 6; i++)
              g.ball(0.011, 0.041, -0.09 + (i % 3) * 0.07, -0.035 + ((i / 3) | 0) * 0.07, '#f7f4ea', 1, 1, 1, 6);
          }),
          r = h(g => {
            g.rb(0.075, 0.3, 0.17, 0.02, 0, 0, 0, c)
              .rb(0.079, 0.03, 0.174, 0.01, 0, 0, 0, '#e8c15a')
              .box(0.022, 0.27, 0.06, -0.048, -0.135, 0.055, '#f7f4ea');
            for (let i = 0; i < 7; i++) g.box(0.024, 0.014, 0.035, -0.05, -0.115 + i * 0.036, 0.067, '#26221f');
          }),
          b = h(g => {
            for (let i = 0; i < 9; i++)
              g.box(
                0.026,
                i % 2 ? 0.22 : 0.27,
                i % 2 ? 0.12 : 0.15,
                -0.104 + i * 0.026,
                i % 2 ? -0.11 : -0.135,
                0,
                i % 2 ? '#2b2622' : '#f1e8d4',
              );
          });
        o.set = k => {
          b.scale.x = k;
          L.position.x = 0.104 * k + 0.05;
          r.position.x = -0.104 * k - 0.05;
        };
        o.set(1);
        return o;
      };
      J.a1 = mk('#2c5d8a');
      J.a2 = mk('#b3261e');
      const old = (J.old = J.man(
        -0.68,
        0,
        0.2,
        'sitjob',
        { item: 1, hair: 0, hairC: 4, top: 4, topC: 1, bot: 0, botC: 3, apron: 0, skin: 1 },
        0,
      ));
      old.c.body.add(J.a1);
      J.a1.position.set(0, 0.5, 0.2);
      J.a2.position.set(0, 0.5, 0.2);
      J.G.me.body.add(J.a2);
      J.gone = () => J.a2.removeFromParent();
      J.up('note', 0, 0.2, 1.7, 8, [1.9, 1.1, 0.26, 0.2], 0.8);
      J.lamp(-1.6, 0.7, 2.3, 8);
      J.lamp(0.8, 1.8, 2.1, 7);
      bulbs(J, 2.5, -0.5, 2.75);
      J.who(0.72, 0, -0.16, 0);
      J.st = 'sitjob';
      J.lst = [J.man(0.03, -0.85, 0, 'idle', { apron: 0, item: 0 }), J.man(1.62, -0.7, -0.2, 'idle', { apron: 0 })];
    },
    *run(J) {
      J.st = 'sitjob';
      J.pp = [null, null, null];
      const au = J.au,
        K = ['l', 'a', 'r'],
        N = ['C4', 'E4', 'G4'],
        nm = ['도', '미', '솔'],
        nt = J.fx.note;
      let s1 = 0,
        s2 = 0,
        sq1 = 0,
        sq2 = 0;
      au.duck(0.25);
      nt.material.uniforms.uO.value = 0;
      const live = dt => {
          s1 = Math.max(0, s1 - dt * 2.4);
          s2 = Math.max(0, s2 - dt * 2.4);
          sq1 += dt * (0.6 + s1 * 5);
          sq2 += dt * (0.6 + s2 * 5);
          const p = (a, q, s) => {
            const k = 1 + 0.5 * sin(q) * (0.35 + 0.65 * s);
            a.set(k);
            const w = (k - 1) * 0.34;
            return {
              l: [-1.02, -0.2 + w],
              r: [-1.02, 0.2 - w],
              h: [0.1, 0.05 * sin(q), 0.07 * sin(q * 0.7)],
              y: 0,
              k: 0.02,
              leg: [-0.42, 0.09],
            };
          };
          J.old.c.J = p(J.a1, sq1, s1);
          Object.assign(J.J, p(J.a2, sq2, s2));
        },
        play = (i, l, me) => {
          au.reed(N[i], l, 0.13);
          me ? (s2 = 1) : (s1 = 1);
        };
      const ox = () => {
        const [x, z] = J.p(-0.68, 0);
        return { x, y: J.y(x, z) + 2.2, z };
      };
      for (let n = 0; n < 3; n++) {
        const U = [0.6, 0.52, 0.44][n],
          len = 3 + n,
          Q = [];
        for (let i = 0; i < len; i++) {
          let a;
          do a = (R() * 3) | 0;
          while (i > 1 && a == Q[i - 1] && a == Q[i - 2]);
          Q.push(a);
        }
        let tr = 0,
          ok = 0;
        while (tr < 3 && !ok) {
          J.tip(tr ? '한 번 더 들려줘요' : n ? '이번에는 더 길어요. 잘 들어요' : '어르신이 켜는 소리를 잘 들어요');
          J.mute = 1;
          yield* J.wait(0.7, (k, dt) => live(dt));
          for (const i of Q) {
            play(i, U * 0.86);
            J.lit = K[i];
            J.tags = [{ ...ox(), h: `<span><i style="background:${J.K.ks[i][2]}"></i>${_(nm[i])}</span>` }];
            yield* J.wait(U, (k, dt) => {
              live(dt);
              if (k > 0.72) J.lit = null;
            });
          }
          J.lit = null;
          J.tags = [];
          J.mute = 0;
          J.tip('들은 대로 따라 켜 보세요');
          J.hit = {};
          let k = 0,
            bad = 0,
            idle = 0;
          let cd = 0;
          J.want = () => {
            const w = {};
            if (cd <= 0) w[K[Q[k]]] = !K.some(c => J.k[c]);
            return w;
          };
          while (k < len && !bad) {
            const dt = yield;
            live(dt);
            cd -= dt;
            idle += dt;
            if (idle > 7) {
              bad = 1;
              break;
            }
            for (const [i, c] of K.entries())
              if (J.hit[c]) {
                idle = 0;
                cd = 0.24;
                play(i, 0.42, 1);
                if (i == Q[k]) k++;
                else bad = 1;
                break;
              }
          }
          J.want = null;
          if (bad) {
            tr++;
            au.n(180, 0.3, 0.08, 'triangle', 140, 0.1);
            J.say(tr < 3 ? '다시 들어 볼까요?' : '괜찮아요, 다음으로', 0.3);
            yield* J.wait(0.7, (k, dt) => live(dt));
          } else ok = 1;
        }
        J.mark(ok ? [1, 0.6, 0.4][tr] : 0.15, ok ? ['똑같아요!', '맞았어요', '맞았어요'][tr] : '');
        for (const m of J.lst) m.st = 'clap';
        yield* J.wait(0.8, (k, dt) => live(dt));
      }
      // 끝나면 둘이 같이 한 소절
      J.tip('둘이 같이 한 소절');
      nt.material.uniforms.uO.value = 0.95;
      const M = [
        ['C4', 0],
        ['E4', 1],
        ['G4', 2],
        ['C5', 3],
        ['B4', 4],
        ['G4', 5],
        ['A4', 6],
        ['G4', 7],
        ['E4', 8],
        ['C4', 9],
      ];
      for (const [s, i] of M) {
        au.reed(s, i == 9 ? 0.9 : 0.3, 0.1, i * 0.26);
        if (i % 3 == 0) {
          au.reed(i > 5 ? 'F3' : 'C3', 0.24, 0.07, i * 0.26);
          au.n(i > 5 ? 87 : 65, 0.4, 0.12, 'triangle', 0, i * 0.26);
        }
      }
      yield* J.wait(3.1, (k, dt) => {
        s1 = s2 = 1;
        live(dt);
      });
    },
  },
  // 부산대 앞: 거리 공연에서 카혼 치기
  pnu: {
    n: '거리 공연',
    c: { l: [0, 1, 0.6], y: 0.1, p: 0.17, w: 4.6, wm: 4.1, h: 2.4 },
    v: 2.5,
    solo: 1,
    sr: 7,
    shop: ['바우버터아틀리에', '정다운김밥&떡볶이'],
    re: /카페|분식|백반/,
    h: '동그라미에 닿을 때 쳐요',
    ks: [['a', '치기']],
    ask: [
      '요새 새 가게가 하나둘 들어오는 길이라예. 앞에서 학생들이 공연을 하는데, 북 치는 친구가 버스를 놓쳤다 안 합니까.',
      '앉아서 박자만 맞춰 주면 됩니더. 잘하면 지나가던 사람들도 다 모일 깁니더.',
    ],
    yes: '쳐 볼게요',
    end: [
      ,
      '처음치고는 잘했심더. 학생들이 좋아하네예.',
      '사람들이 꽤 모였네예! 덕분에 가게도 북적입니더.',
      '박자가 딱딱 맞네! 다음 주에도 와 주이소.',
    ],
    b(J) {
      J.put((s, l, b) => {
        s.box(4.4, 0.02, 2, 0, 0.02, 0.1, '#8c2f2a').box(4.1, 0.022, 1.7, 0, 0.022, 0.1, '#a9433a');
        for (const q of S2) {
          s.rb(0.62, 0.86, 0.44, 0.03, q * 2.15, 0.47, -0.62, '#1d2023')
            .cyl(0.2, 0.03, q * 2.15, 0.5, -0.4, '#34393d', 18, 0.2, 0, PI / 2)
            .cyl(0.11, 0.03, q * 2.15, 0.86, -0.4, '#34393d', 14, 0.11, 0, PI / 2);
          b.ball(0.025, q * 2.15 - 0.2, 0.88, -0.39, '#ff4a2a', 1, 1, 0.5, 6);
        }
        s.cyl(0.018, 1.42, -0.42, 0.02, 0.5, '#8b9397', 6)
          .ball(0.05, -0.42, 1.47, 0.48, '#23272a', 1.3, 1, 1, 9)
          .cyl(0.15, 0.03, -0.42, 0.02, 0.5, '#23272a', 12);
        s.rb(0.44, 0.42, 0.38, 0.025, 0.9, 0.25, -0.02, '#b9793f')
          .cyl(0.1, 0.02, 0.9, 0.26, 0.16, '#23272a', 16, 0.1, 0, PI / 2)
          .box(0.45, 0.012, 0.39, 0.9, 0.455, -0.02, '#8a5426');
        s.rb(1.05, 0.08, 0.3, 0.02, -1.62, 0.8, 0.42, '#1d2023').box(0.96, 0.012, 0.16, -1.62, 0.845, 0.47, '#f7f4ea');
        for (let i = 0; i < 9; i++) s.box(0.018, 0.02, 0.09, -2.02 + i * 0.1, 0.853, 0.44, '#1d2023');
        for (const q of S2) s.box(0.035, 0.8, 0.035, -1.62 + q * 0.4, 0, 0.42, '#3a3f43', 0, 0, q * 0.12);
        s.rb(0.86, 0.08, 0.32, 0.03, 0.1, 0.06, 1.45, '#5a2f2a', 0.12).box(
          0.76,
          0.02,
          0.24,
          0.1,
          0.095,
          1.45,
          '#b5382c',
          0.12,
        );
        for (let i = 0; i < 9; i++)
          s.cyl(
            0.028,
            0.01,
            -0.16 + ((i * 0.37) % 1) * 0.5,
            0.115,
            1.39 + ((i * 0.53) % 1) * 0.12,
            i % 2 ? '#d9b45a' : '#c5ccce',
            8,
          );
      });
      const g = (J.gt = J.man(
          -0.42,
          0.05,
          0.1,
          'guitar',
          { hair: 2, item: 0, top: 1, topC: 3, bot: 0, apron: 0 },
          0.02,
        )),
        G = new Geo();
      G.ball(0.13, 0, 0, 0, '#c98a3f', 1.1, 1, 0.34, 14)
        .ball(0.1, 0.17, 0.02, 0, '#c98a3f', 1.1, 1, 0.34, 14)
        .cyl(0.04, 0.012, 0.06, 0, 0.04, '#3a2412', 12, 0.04, 0, PI / 2)
        .box(0.4, 0.035, 0.03, 0.42, 0, 0, '#5a3b20')
        .box(0.09, 0.055, 0.03, 0.66, -0.01, 0, '#3a2412');
      const m = G.mesh(matV);
      m.position.set(-0.04, 0.47, 0.16);
      m.rotation.z = 0.24;
      g.c.body.add(m);
      J.ky = J.man(-1.62, 0, 0.15, 'keys', { hair: 1, item: 0, top: 4, topC: 1, apron: 0 }, 0.02);
      J.who(0.9, -0.04, -0.1, 0);
      J.up('note', -0.3, 0.2, 2, 8, [2, 1.3, 0.28, 0.2], 0.8);
      bulbs(J, 2.7, -0.8, 2.9);
      J.lamp(-1.3, 1.6, 2.4, 8, '#ffd9a0');
      J.lamp(1.4, 1.6, 2.4, 8, '#ffb0c4');
      J.au2 = [];
    },
    *run(J) {
      J.st = 'sitjob';
      const U = 0.2679,
        au = J.au,
        X = [],
        nt = J.fx.note,
        CH = [
          ['G2', 'D3', 'G3', 'B3', 'D4'],
          ['D3', 'A3', 'D4', 'Gb4'],
          ['E2', 'B2', 'E3', 'G3', 'B3'],
          ['C3', 'G3', 'C4', 'E4'],
        ],
        ML = [
          [0, 2, 'D5'],
          [2, 1, 'B4'],
          [3, 3, 'D5'],
          [6, 2, 'E5'],
          [8, 3, 'Gb5'],
          [11, 1, 'E5'],
          [12, 4, 'D5'],
          [16, 2, 'B4'],
          [18, 1, 'D5'],
          [19, 3, 'E5'],
          [22, 2, 'G5'],
          [24, 3, 'E5'],
          [27, 1, 'D5'],
          [28, 4, 'C5'],
        ],
        T0 = 8;
      au.duck(0);
      // 여덟 마디. 뒤로 갈수록 촘촘하다
      [
        [0, 4],
        [0, 4],
        [0, 4, 6],
        [0, 4, 6],
        [0, 3, 4],
        [0, 3, 4, 6],
        [0, 2, 3, 6],
        [0, 3, 4, 6],
      ].forEach((a, i) => a.forEach(k => X.push({ t: (T0 + i * 8 + k) * U, big: k == 0 || k == 3 })));
      let t = 0,
        st = 0,
        cb = 0,
        ar = 0,
        sd = 0,
        k = 0;
      const E = (T0 + 66) * U,
        sp = [
          [-2.55, 0.15],
          [2.5, 0.1],
          [-0.95, -1.05],
          [2.05, -0.85],
          [0.25, -1.1],
          [-2.3, -0.95],
          [-3.05, 0.75],
          [3, 0.7],
          [1.2, -1.15],
          [-1.65, -1.2],
        ],
        face = (u, v) => Math.atan2(-u * 0.8, 1.5 - v);
      const join = () => {
        if (k >= sp.length || (!J.opt.hi && k > 5)) return;
        const [u, v] = sp[k++],
          s = u < 0 ? -1 : 1,
          m = J.man(u + s * 3.6, v + 0.5, 0, 'move', { apron: 0, item: [0, 1, 3, 4, 5][(R() * 5) | 0] });
        m.v = 0.4;
        m.go = [u, v];
        J.au2.push(m);
      };
      join();
      join();
      const drum = (b, v = 1, w = 0) =>
        b
          ? (au.n(92, 0.2, 0.62 * v, 'sine', 52, w), au.h(400, 0.05, 0.26 * v, 0.7, 'lowpass', w))
          : (au.h(1700, 0.1, 0.4 * v, 0.7, 'bandpass', w), au.n(210, 0.07, 0.16 * v, 'triangle', 170, w));
      J.want = () => ({ a: !J.k.a && X.some(q => !q.s && Math.abs(q.t - t) < 0.03) });
      while (t < E) {
        const dt = yield;
        t += dt;
        const o0 = t + 0.12;
        while (st * U < o0 && st < T0 + 66) {
          const i = st++,
            w = Math.max(0, i * U - t);
          if (i < T0) {
            if (i % 2 == 0) {
              au.h(2600, 0.03, 0.2, 2, 'bandpass', w);
              au.n(i < 4 ? 0 : 880, 0.05, i < 4 ? 0.0001 : 0.05, 'triangle', 0, w);
            }
            continue;
          }
          const p = i - T0,
            b = p >> 3,
            q = p % 8,
            c = CH[(p >= 64 ? 0 : b) % 4];
          if (p >= 64) {
            if (p == 64) {
              c.forEach((s, j) => au.p(s, 0.24, w + j * 0.02));
              au.n('G5', 1.4, 0.08, 'triangle', 0, w);
            }
            continue;
          }
          if ([0, 2, 3, 5, 6, 7].includes(q)) {
            const up = q == 3 || q == 5 || q == 7,
              L = up ? c.slice(-3).reverse() : c;
            L.forEach((s, j) => au.p(s, (q ? 0.12 : 0.2) * (0.8 + 0.2 * R()), w + j * 0.011));
          }
          if (q == 2 || q == 6) au.h(5200, 0.05, 0.05, 1, 'highpass', w);
          const m = ML.find(m => m[0] == p % 32);
          if (m) {
            au.n(m[2], m[1] * U * 1.4, 0.085, 'triangle', 0, w, 0.012);
            au.n(hzv(m[2]) * 2, m[1] * U * 0.7, 0.026, 'sine', 0, w, 0.006);
          }
        }
        if (J.hit.a) {
          const q = X.filter(q => !q.s).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0],
            d = q ? Math.abs(q.t - t) : 9;
          ar = 1;
          sd ^= 1;
          if (d < 0.17) {
            const g = d < 0.08 ? 1 : 0.7;
            q.s = g;
            J.sc.push(g);
            drum(q.big);
            cb++;
            J.say(cb > 5 && cb % 6 == 0 ? _('{n}번 연속', { n: cb }) : g == 1 ? '딱 맞아요' : '좋아요', g);
            if (cb % 3 == 0) join();
          } else {
            drum(0, 0.4);
            cb = 0;
          }
        }
        for (const q of X)
          if (!q.s && t > q.t + 0.17) {
            q.s = 0.1;
            J.sc.push(0.1);
            cb = 0;
            J.say('놓쳤어요', 0.2);
          }
        ar = Math.max(0, ar - dt * 5.5);
        const s = ar,
          i = 1 - s;
        J.pose(
          [-0.62 - (sd ? 0 : 0.55) * s, -0.16],
          [-0.62 - (sd ? 0.55 : 0) * s, 0.16],
          [0.12 + 0.05 * sin(((t / U) * PI) / 2), 0, 0.05 * sin(((t / U) * PI) / 4)],
          0,
          0.12,
          'sitjob',
        );
        J.J.leg = [-0.5, 0.46];
        nt.material.uniforms.uO.value = 0.95 * clamp(cb / 8, 0.12, 1);
        for (const m of J.au2) {
          const p = m.c.g.position;
          if (m.go) {
            const [x, z] = J.p(...m.go),
              dx = x - p.x,
              dz = z - p.z,
              d = Math.hypot(dx, dz);
            if (d < 0.12) {
              m.a = J.o[2] + face(...m.go);
              m.go = 0;
              m.st = ['clap', 'dance', 'up', 'clap'][J.au2.indexOf(m) % 4];
            } else {
              p.x += (dx / d) * dt * 2.6;
              p.z += (dz / d) * dt * 2.6;
              p.y = J.A.ground(p.x, p.z);
              m.c.g.rotation.y = Math.atan2(dx, dz);
            }
          } else m.c.g.rotation.y += angd(m.c.g.rotation.y, m.a) * Math.min(1, dt * 8);
        }
        J.lane = X.filter(q => q.t - t < 3.2 && q.t - t > -0.3 && !(q.s >= 0.7)).map(q => ({
          d: q.t - t,
          l: '',
          c: (q.big ? 'b ' : '') + (q.s ? 'x' : ''),
        }));
      }
      J.lane = null;
      J.want = null;
      J.tip('박수가 터졌어요');
      for (const m of J.au2) m.st = 'up';
      J.gt.st = 'wave';
      J.st = 'sitclap';
      for (let i = 0; i < 40; i++) au.h(1500 + R() * 1600, 0.03, 0.08, 1.4, 'bandpass', R() * 1.4);
      yield* J.wait(1.5);
    },
  },
  // 해리단길: 기차가 다니던 철길 위 걷기
  haeridan: {
    n: '철길 걷기',
    c: { l: [0, 1, 1.2], y: 0, p: 0.1, w: 3.2, h: 2.6 },
    v: 2.6,
    len: 6.6,
    solo: 1,
    sr: 0,
    far: 3,
    shop: ['라보Labo', '헤아림'],
    re: /카페|빵/,
    h: '기우는 쪽 반대로 눌러 몸을 세워요',
    ks: [
      ['l', '왼쪽'],
      ['r', '오른쪽'],
    ],
    ask: [
      '옛날 해운대역 뒤로 기차가 다녔어예. 2013년에 철길이 옮겨 가고 나서 가게가 하나둘 들어왔지예.',
      '그때 생각나라고 가게 앞에 레일을 깔아 봤는데, 끝까지 안 떨어지고 걸으면 사람들이 구경하러 올 낀데예.',
    ],
    yes: '걸어 볼게요',
    end: [
      ,
      '어릴 때 마이 떨어졌지예. 그래도 끝까지 가셨네예.',
      '중심 잘 잡네예! 구경하던 사람들이 다 웃심더.',
      '한 번도 안 떨어졌네! 기차 다닐 때부터 걸은 사람 같심더.',
    ],
    b(J) {
      const L = 6.6;
      J.put((s, l, b) => {
        s.box(L * 2 + 0.9, 0.05, 1.9, 0, 0.02, 1.2, '#8f8b82');
        for (let i = 0; i < 150; i++)
          s.ico(
            0.045 + J.r() * 0.04,
            (J.r() - 0.5) * (L * 2 + 0.7),
            0.07,
            1.2 + (J.r() - 0.5) * 1.75,
            ['#a19c92', '#7d7970', '#b5afa3'][i % 3],
            0.6,
          );
        for (let i = 0; i <= 26; i++) s.box(0.2, 0.1, 1.7, -L + (i * L) / 13, 0.05, 1.2, i % 3 ? '#6b5140' : '#5c4536');
        for (const q of S2)
          s.box(L * 2 + 0.6, 0.03, 0.13, 0, 0.15, 1.2 + q * 0.55, '#6a5a50')
            .box(L * 2 + 0.6, 0.1, 0.045, 0, 0.17, 1.2 + q * 0.55, '#7c6a5e')
            .box(L * 2 + 0.6, 0.035, 0.09, 0, 0.26, 1.2 + q * 0.55, '#c3c7c8');
        s.box(0.08, 1.7, 0.08, -L - 0.75, 0, 2.1, '#f4f1e8')
          .box(0.72, 0.3, 0.05, -L - 0.75, 1.35, 2.1, '#f4f1e8')
          .box(0.09, 1, 0.09, L + 0.55, 0, 1.2, '#d2432e')
          .box(0.09, 1, 0.09, L + 0.55, 0, 2.0, '#d2432e')
          .box(0.09, 1, 0.09, L + 0.55, 0, 0.4, '#d2432e')
          .box(0.07, 0.16, 1.9, L + 0.55, 0.74, 1.2, '#f4f1e8');
      });
      J.word('옛 철길', -L - 0.75, 2.13, 1.38, 0, 0.66, 0.24, '#f4f1e8', '#1f2a30');
      J.word('옛 철길', -L - 0.75, 2.07, 1.38, PI, 0.66, 0.24, '#f4f1e8', '#1f2a30');
      J.lf = new Burst(
        J,
        new THREE.PlaneGeometry(0.09, 0.06),
        new THREE.MeshLambertMaterial({ color: '#e2b24a', side: THREE.DoubleSide, emissive: '#4a3510' }),
        40,
      );
      J.st = 'job';
      J.w2 = [
        [-3.4, -0.35],
        [-1, -0.5],
        [1.6, -0.4],
        [4.2, -0.5],
        [L + 1.5, 0.3],
      ].map(([u, v], i) => J.man(u, v, 0, ['wave', 'clap', 'up', 'idle', 'up'][i], { apron: 0 }));
      J.lamp(-4, 2.2, 2.4, 7);
      J.lamp(0, 2.4, 2.4, 7);
      J.lamp(4, 2.2, 2.4, 7);
      J.ux = -L;
      J.who(-L, 1.75, PI / 2, 0.29);
      // 앞에서 마주 보며 뒤로 물러나는 카메라
      J.eye = (dt, asp) => {
        const d = asp < 1 ? 6.4 : 4.5,
          [x, z] = J.p(J.ux, 1.75),
          a = J.o[2] + PI / 2 - 0.3,
          y = J.me.y,
          k = J.eo ? 1 - Math.exp(-dt * 5) : 1,
          l = J.eo || (J.eo = V3(x, y, z));
        l.x = lerp(l.x, x, k);
        l.z = lerp(l.z, z, k);
        l.y = lerp(l.y, y, k);
        const T = V3(l.x, l.y + (asp < 1 ? 0.55 : 0.8), l.z),
          P = V3(l.x + sin(a) * d, l.y + 1.9, l.z + cos(a) * d);
        P.lerpVectors(T, P, Math.max(0.4, J.A.clear(T, P)));
        return [P, T];
      };
    },
    *run(J) {
      const au = J.au,
        L = 6.6;
      let u = -L,
        th = 0,
        om = 0,
        gs = 0,
        gt = 1.6,
        gd = 1,
        off = 0,
        slip = 0,
        ph = 0,
        out = 0;
      J.sc = [1];
      const y0 = J.y(J.o[0], J.o[1]) + 0.33;
      J.want = () => {
        const v = th + om * 0.45;
        return { l: v > 0.12, r: v < -0.12 };
      };
      while (u < L) {
        const dt = yield,
          diff = 0.75 + (0.5 * (u + L)) / (2 * L);
        J.ux = u;
        if (off > 0) {
          off -= dt;
          th = lerp(th, 0, 0.2);
          const k = sin(clamp(off / 1, 0, 1) * PI);
          J.who(u, 1.75 + 0.22 * k, PI / 2);
          J.me.y = lerp(y0, y0 - 0.28, k > 0.25 ? 1 : k * 4);
          J.pose([-0.9 * k, 0.9], [-0.9 * k, -0.9], [0.2 * k, 0, 0], 0, 0.12 * k);
          if (off <= 0) J.tip(J.K.h);
        } else {
          gt -= dt;
          if (gt < 0) {
            gd = R() < 0.5 ? -1 : 1;
            gs = 1.05;
            gt = 1.7 + R() * 1.1;
            au.h(520, 1, 0.32, 0.8, 'bandpass', 0, 0.3);
            const [fx, fz] = J.p(u + 1.1, 1.75);
            J.lf.go(0, 0, 0, 9, () => {
              const s = -gd;
              const [x, z] = J.p(u + 0.6 + R() * 2.4, 1.75 - s * (1.6 + R() * 1.2));
              return {
                x,
                y: y0 + 0.2 + R() * 1.8,
                z,
                vx: cos(J.o[2] + PI / 2) * 0 + sin(J.o[2]) * s * (2.4 + R()),
                vz: cos(J.o[2]) * s * (2.4 + R()),
                vy: 0.3 + R() * 0.5,
                g: 0.5,
                t: 1.7,
                ry: R() * 6,
                sp: 6,
              };
            });
          }
          gs = Math.max(0, gs - dt * 1.1);
          // 화면 오른쪽이 +. 마주 보고 있어서 몸은 반대로 기운다
          const i = (J.k.r ? 1 : 0) - (J.k.l ? 1 : 0);
          om += (th * 2.15 + gd * gs * 2.95 * diff + i * 5.6 + 0.25 * sin(J.t * 2.7)) * dt;
          om *= Math.exp(-2.1 * dt);
          th += om * dt;
          u += dt * 1.24 * (1 - Math.min(0.5, Math.abs(th) * 0.4));
          ph += dt * 6.2;
          J.who(u, 1.75, PI / 2, 0);
          J.me.y = y0 + Math.abs(sin(ph)) * 0.015;
          const w = th * 0.62;
          J.pose(
            [-0.12, 1.42 + w * 0.8 + 0.06 * sin(ph)],
            [-0.12, -1.42 + w * 0.8 + 0.06 * sin(ph)],
            [0, 0, w * 0.35],
            0,
            0,
          );
          J.rl = w * 0.42;
          out += Math.max(0, Math.abs(th) - 0.2) * dt;
          if (Math.abs(th) > 1.02) {
            slip++;
            off = 1;
            th = 0;
            om = 0;
            gs = 0;
            J.say('앗, 발을 디뎠어요', 0.2);
            au.h(420, 0.12, 0.4, 0.8);
            au.n(150, 0.2, 0.12, 'triangle', 90);
          }
          if (((ph / PI) | 0) != J.lph) {
            J.lph = (ph / PI) | 0;
            au.n(1250 + R() * 200, 0.05, 0.03, 'triangle');
            au.h(900, 0.03, 0.08, 2);
          }
        }
        J.gz = { p: 0.5 + th * 0.46, z: [0.36, 0.64], k: 'mid', f2: (u + L) / (2 * L) };
        J.roll = off > 0 ? 0 : J.rl;
        J.wob = out;
        J.sc = [clamp(1 - slip * 0.22 - Math.max(0, out - 0.35) * 0.16, 0.1, 1)];
      }
      J.gz = null;
      J.roll = 0;
      J.want = null;
      J.tip('끝까지 왔어요');
      J.say(slip ? '도착!' : '한 번도 안 떨어졌어요');
      for (const m of J.C) m.st = R() < 0.5 ? 'up' : 'clap';
      J.st = 'dance';
      au.good(1);
      yield* J.wait(1.4);
    },
  },
  // 망미: 와이어 감던 나무 실감개 굴리기
  mangmi: {
    n: '실감개 굴리기',
    c: { l: [0, 1, 1], y: 0, p: 0.2, w: 3, h: 2.6 },
    v: 3,
    solo: 1,
    sr: 0,
    far: 3,
    road: 34,
    shop: ['동원재활용', '제이드제이'],
    re: /중고|주방|의류|마켓/,
    h: '좌우로 밀어 물건을 피해 가요',
    ks: [
      ['l', '왼쪽'],
      ['r', '오른쪽'],
    ],
    ask: [
      '와이어 공장에서 쓰던 나무 실감개가 하나 들어왔는데예. 요새는 이거를 카페 탁자로 쓴다 카네예.',
      '저짝 끝까지 좀 굴려 주이소. 길에 내놓은 물건 안 치게 단디 굴리고예.',
    ],
    yes: '굴려 볼게요',
    // 탁자가 된 실감개 뒤에 둘이 나란히 서서 이쪽을 본다
    fin(J) {
      const s = J.dir,
        A = J.A,
        u = (J.K.road + 1.6) * s,
        v = J.lat + 0.2,
        at = (a, b) => {
          let p;
          for (const k of [1, 0.75, 0.5]) {
            p = J.p(u - (0.48 * a + 0.88 * s * b) * k, v + (0.48 * b - 0.88 * s * a) * k);
            if (!A.hit(...p)) break;
          }
          return p;
        },
        w = J.fw + 0.5 * s,
        put = (m, a, b, t) => {
          const [x, z] = at(a, b);
          m.c.g.position.set(x, A.ground(x, z), z);
          m.c.g.rotation.y = w + t;
        },
        [mx, mz] = at(-0.85, 1.5);
      J.me = { x: mx, z: mz, y: A.ground(mx, mz), a: w + 0.12 };
      A.folk.sg = J.p(u, v);
      A.folk.sr = 4;
      put(J.C[0], 0.95, 1.7, -0.15);
      J.C[0].st = 'up';
      if (J.C[1]) put(J.C[1], 2.5, 0.9, -0.7);
      J.eye = (dt, asp) => {
        const m = asp < 1,
          [x, z] = J.p(u, v),
          y = A.ground(x, z),
          T = V3(x, y + (m ? -0.1 : 0.42), z),
          d = m ? 5.5 : 4.7,
          P = V3(x + sin(w) * d, y + (m ? 2.1 : 1.9), z + cos(w) * d);
        P.lerpVectors(T, P, Math.max(0.5, A.clear(V3(x, y + 1.2, z), P)));
        return [P, T];
      };
    },
    end: [
      ,
      '여기저기 부딪쳐도 탁자로는 끄떡없심더. 고맙심더.',
      '잘 굴리네예! 벌써 손님이 앉아 있심더.',
      '흠집 하나 없이 왔네! 공장 다닌 사람인 줄 알겠심더.',
    ],
    b(J) {
      const g = (J.dr = new THREE.Group()),
        r = (J.R = 0.98),
        w = 0.8;
      J.part(s => {
        for (const q of S2) {
          s.cyl(r, 0.07, 0, -0.035, (q * w) / 2, '#a98b63', 30, r, 0, PI / 2).cyl(
            r * 0.94,
            0.012,
            0,
            -0.006,
            q * (w / 2 + 0.038),
            '#bfa178',
            30,
            r * 0.94,
            0,
            PI / 2,
          );
          for (let i = -3; i < 4; i++) {
            const y = i * r * 0.27,
              l = Math.sqrt(Math.max(0.05, 0.86 * r * r - y * y)) * 2;
            s.box(l, 0.018, 0.012, 0, y, q * (w / 2 + 0.046), '#7b5d3b');
          }
          for (let i = 0; i < 6; i++)
            s.cyl(
              0.04,
              0.02,
              cos(i * 1.047) * r * 0.64,
              sin(i * 1.047) * r * 0.64 - 0.01,
              q * (w / 2 + 0.05),
              '#4a4f52',
              8,
              0.04,
              0,
              PI / 2,
            );
          s.cyl(r * 0.15, 0.03, 0, -0.015, q * (w / 2 + 0.05), '#2a2d30', 14, r * 0.15, 0, PI / 2);
        }
        s.cyl(r * 0.5, w, 0, -w / 2, 0, '#5a4128', 18, r * 0.5, 0, PI / 2);
        const n = 8;
        for (let i = 0; i < n; i++)
          s.tor(r * (0.62 + 0.05 * (i % 2)), 0.03, 0, 0, -w / 2 + ((i + 0.5) * w) / n, ['#c77f2c', '#e0a04a'][i % 2]);
      }, g);
      g.rotation.order = 'YXZ';
      J.g.add(g);
      // 굴려 갈 길: 가게 앞에서 좌우 가운데 더 곧게 트인 쪽
      const A = J.A,
        len = J.K.road,
        go = (f, lat) => {
          let n = 0;
          for (let q = 1; q < len + 3; q += 0.5)
            for (const k of [-1.5, -0.75, 0, 0.75, 1.5]) {
              const [x, z] = J.p(q * f, lat + k);
              if (A.hit(x, z)) n += 2;
              else
                for (const [a, b, c = 0.17] of [...A.cir, ...A.poles, ...A.cols])
                  if (Math.hypot(a - x, b - z) < c + 0.5) n++;
            }
          return n;
        };
      let b = null;
      for (const f of S2)
        for (const l of [-0.8, 0, 0.8, 1.6, 2.4]) {
          const n = go(f, l) + Math.abs(l) * 0.5;
          if (!b || n < b.n) b = { n, f, l };
        }
      J.dir = b.f;
      J.lat = b.l;
      J.nn = b.n;
      const ob = (J.ob = []),
        K = [
          s => {
            for (let i = 0; i < 3; i++) s.cone(0.17, 0.5, (i - 1) * 0.01, 0.03, 0, i ? '#e8622c' : '#e8622c', 14);
            s.box(0.42, 0.04, 0.42, 0, 0, 0, '#d2521f').cyl(0.115, 0.09, 0, 0.24, 0, '#f6f2e8', 14, 0.085);
          },
          s =>
            s
              .box(0.6, 0.34, 0.44, 0, 0, 0, '#b98a55')
              .box(0.61, 0.05, 0.45, 0, 0.29, 0, '#a3763f')
              .box(0.5, 0.3, 0.38, 0.03, 0.34, 0.02, '#c99a62', 0.2),
          s => {
            s.cyl(0.2, 0.26, 0, 0, 0, '#8a5a3c', 14, 0.25);
            for (let i = 0; i < 9; i++)
              s.ball(
                0.13,
                cos(i * 0.7) * 0.14,
                0.42 + (i % 3) * 0.1,
                sin(i * 0.7) * 0.14,
                i % 2 ? '#4c8a4a' : '#6aa35a',
                1,
                1,
                1,
                7,
              );
          },
          s =>
            s
              .box(0.5, 0.06, 0.36, 0, 0.42, 0, '#3b6ea5')
              .box(0.04, 0.42, 0.04, -0.2, 0, -0.13, '#8b9397')
              .box(0.04, 0.42, 0.04, 0.2, 0, -0.13, '#8b9397')
              .box(0.04, 0.42, 0.04, -0.2, 0, 0.13, '#8b9397')
              .box(0.04, 0.42, 0.04, 0.2, 0, 0.13, '#8b9397')
              .box(0.5, 0.4, 0.05, 0, 0.48, -0.16, '#3b6ea5'),
        ];
      let p = 0;
      for (let i = 0; i < 7; i++) {
        let w = (J.r() - 0.5) * 2.4;
        if (Math.abs(w - p) < 0.55) w = p > 0 ? w - 1 : w + 1;
        p = w = clamp(w, -1.25, 1.25);
        const u = (6.4 + i * 3.95) * b.f;
        J.put(K[i % 4], u, b.l + w, J.r() * 6);
        ob.push({ u: Math.abs(u), w, r: 0.34 });
      }
      // 끝에는 탁자가 될 자리와 기다리는 손님
      J.put(
        (s, l, b) => {
          for (const q of S2) {
            s.cyl(0.2, 0.05, q * 1.3, 0.4, 0.2, '#c8452f', 14, 0.19);
            for (let i = 0; i < 4; i++) {
              const a = i * 1.571 + 0.785;
              s.cyl(0.018, 0.4, q * 1.3 + cos(a) * 0.14, 0, 0.2 + sin(a) * 0.14, '#3a3f43', 5, 0.018);
            }
          }
        },
        (len + 1.6) * b.f,
        b.l,
      );
      J.end2 = [
        J.man((len + 2.1) * b.f, b.l - 1.35, 0, 'wave', { apron: 0 }),
        J.man((len + 3.1) * b.f, b.l + 0.9, b.f > 0 ? -PI / 2 - 0.4 : PI / 2 + 0.4, 'up', { apron: 0 }),
      ];
      for (const q of [2, 12, 22, 32]) J.lamp(q * b.f, b.l + 1.5, 3.2, 10, '#ffdcae', 1.2);
      J.lamp((len + 3.4) * b.f, b.l - 0.9, 2.5, 9, '#ffdcae', 1);
      J.st = 'job';
      J.x = 0;
      J.wv = 0;
      J.pu = 0;
      J.fw = J.o[2] + (b.f > 0 ? PI / 2 : -PI / 2);
      J.eye = (dt, asp) => {
        const m = asp < 1,
          q = J.ex ?? (J.ex = J.pu);
        J.ex = lerp(J.ex, J.pu, 1 - Math.exp(-dt * 7));
        J.ey = lerp(J.ey ?? J.wv, J.wv, 1 - Math.exp(-dt * 3));
        const [x, z] = J.p((J.ex + 0.4) * J.dir, J.lat + J.ey * 0.6),
          y = J.A.ground(x, z),
          n = sin(J.fw),
          o = cos(J.fw),
          f = m ? 2.2 : 2,
          b = m ? 6.4 : 5,
          a = J.fw + PI + (m ? 0.24 : 0.36),
          T = V3(x + n * f, y + 0.55, z + o * f),
          P = V3(x + sin(a) * b, y + (m ? 6.6 : 4.5), z + cos(a) * b);
        P.lerpVectors(T, P, Math.max(0.35, J.A.clear(T, P)));
        return [P, T];
      };
      J.set = () => {
        const u = J.pu * J.dir,
          v = J.lat + J.wv,
          [x, z] = J.p(u, v),
          y = J.A.ground(x, z);
        J.dr.position.set(x, y + J.R - 0.02, z);
        J.dr.rotation.set(0, J.fw + PI / 2, 0);
        J.dr.rotation.z = 0;
        const [a, b] = J.p((J.pu - 1.34) * J.dir, v);
        J.me = { x: a, z: b, y: J.A.ground(a, b), a: J.fw };
      };
      J.set();
    },
    *run(J) {
      const au = J.au,
        E = J.K.road;
      let v = 0,
        wx = 0,
        hit = 0,
        ro = 0,
        bump = 0,
        stp = 0;
      J.sc = [1];
      const sg = J.dir > 0 ? 1 : -1;
      // 실감개는 굴러가는 축이 옆을 본다
      J.want = () => {
        const n = J.ob.find(o => o.u > J.pu - 0.3 && !o.h),
          nx = J.ob.find(o => n && o.u > n.u),
          d = n ? n.u - J.pu : 9;
        let t = 0;
        if (n && d < 4.6) {
          t = n.w > 0 ? n.w - 1.2 : n.w + 1.2;
          t = clamp(t, -1.4, 1.4);
        }
        const e = (t - J.wv) * -sg;
        return { l: e < -0.32, r: e > 0.32 };
      };
      while (J.pu < E) {
        const dt = yield,
          top = 2.7 + (1 * J.pu) / E;
        bump = Math.max(0, bump - dt);
        v = lerp(v, bump > 0 ? 1.1 : top, 1 - Math.exp(-dt * 2.2));
        const i = ((J.k.r ? 1 : 0) - (J.k.l ? 1 : 0)) * -sg;
        wx = lerp(wx, i * 2.8, 1 - Math.exp(-dt * 8));
        J.wv += wx * dt;
        if (Math.abs(J.wv) > 1.5) {
          J.wv = clamp(J.wv, -1.5, 1.5);
          wx *= -0.3;
        }
        J.pu += v * dt;
        ro += (v * dt) / J.R;
        J.set();
        J.dr.rotation.y = J.fw + PI / 2 + wx * 0.1 * sg * -1;
        J.dr.rotation.z = ro;
        for (const o of J.ob)
          if (!o.h && Math.abs(o.u - J.pu) < 1 && Math.abs(o.w - J.wv) < 0.64) {
            o.h = 1;
            hit++;
            bump = 0.55;
            J.sh = 0.05;
            J.wv += J.wv > o.w ? 0.35 : -0.35;
            J.sc = [clamp(1 - hit * 0.23, 0.1, 1)];
            J.say('쿵! 부딪쳤어요', 0.2);
            au.h(260, 0.24, 0.7, 0.7, 'lowpass');
            au.n(120, 0.2, 0.2, 'triangle', 70);
          }
        stp += dt * v * 2.6;
        const s = sin(stp);
        J.pose([-1.42 + 0.05 * s, -0.06], [-1.42 - 0.05 * s, 0.06], [0.1, 0, 0], 0, 0.26);
        J.st = 'jobwalk';
        J.sv = 0.25;
        au.lv('roll', 0.16 * Math.min(1, v / 4), 160 + v * 18);
        au.lv('gear', 0.012, 420 + 60 * sin(ro * 2));
        J.gz = { f: J.pu / E, k: 'way', o: 0 };
      }
      J.gz = null;
      J.want = null;
      au.lv('roll', 0);
      au.lv('gear', 0);
      J.tip('탁자가 됐어요');
      J.say(hit ? '도착!' : '하나도 안 부딪쳤어요');
      au.good(1);
      const a = J.dr.position.clone(),
        [x, z] = J.p((E + 1.6) * J.dir, J.lat + 0.2),
        b = V3(x, J.A.ground(x, z) + 0.43, z);
      // 옆으로 눕히면 탁자
      J.st = 'up';
      yield* J.wait(0.9, k => {
        const e = sstep(0, 1, k);
        J.dr.position.lerpVectors(a, b, e);
        J.dr.position.y += sin(k * PI) * 0.35;
        J.dr.rotation.set((-PI / 2) * e, J.fw + PI / 2, (ro % (2 * PI)) * (1 - e));
      });
      au.h(300, 0.2, 0.6, 0.7, 'lowpass');
      J.sh = 0.04;
      for (const m of J.C) m.st = 'clap';
      yield* J.wait(1.3);
    },
  },
  // 초량: 물지게 지고 168계단 오르기
  ibagu: {
    n: '물지게 지기',
    c: { l: [0, 1, 0.4], y: 0, p: 0.1, w: 3, h: 2.6 },
    v: 2,
    solo: 1,
    sr: 0,
    far: 3.2,
    shop: ['168도시락국'],
    re: /백반|경양식/,
    h: '물통이 가운데 올 때 발을 디뎌요',
    ks: [['a', '디디기']],
    ask: [
      '피란 시절에는 여 산꼭대기까지 물을 이고 지고 올라갔어예. 계단 밑에 우물이 있었거든예.',
      '그 시절 물지게가 있는데, 저 168계단 우에 한 번만 올려다 주실랍니까? 안 쏟게 살살예.',
    ],
    yes: '지고 가 볼게요',
    end: [
      ,
      '반은 쏟았어도 물은 물이지예. 옛날 어른들 고생이 알 만하지예?',
      '이만하면 밥 짓고도 남겠심더. 욕봤심더!',
      '물이 찰랑찰랑 그대로네! 우리 할매가 보면 놀라겠심더.',
    ],
    b(J) {
      const bk = (J.bk = []),
        y = new THREE.Group();
      J.part(s => {
        s.box(1.62, 0.055, 0.075, 0, 0, 0, '#8a6238');
        for (const q of S2) s.tor(0.03, 0.01, q * 0.76, -0.01, 0, '#4a4f52');
      }, y);
      for (const q of S2) {
        const o = new THREE.Group();
        J.part(s => {
          for (const k of S2) s.bar(V3(0, 0, 0), V3(k * 0.13, -0.42, 0), 0.014, '#d8c49a');
          s.cyl(0.125, 0.24, 0, -0.68, 0, '#9fb0b8', 18, 0.16)
            .tor(0.16, 0.01, 0, -0.44, 0, '#7f9098', 0, PI / 2)
            .tor(0.135, 0.008, 0, -0.6, 0, '#7f9098', 0, PI / 2);
        }, o);
        const w = cyl(0.145, 0.006, lam('#6fb4d8', { emissive: '#1c4a60' }), 18);
        w.position.y = -0.48;
        o.add(w);
        o.position.x = q * 0.76;
        y.add(o);
        bk.push([o, w]);
      }
      y.position.set(0, 0.665, -0.06);
      y.scale.setScalar(0.72);
      J.G.me.body.add(y);
      J.gone = () => y.removeFromParent();
      J.dp = new Burst(
        J,
        new THREE.SphereGeometry(0.022, 6, 5),
        new THREE.MeshLambertMaterial({ color: '#8fd0ee', emissive: '#2a5a70' }),
        70,
      );
      const A = J.A;
      J.x0 = 39.5;
      J.x1 = -8.5;
      J.z0 = -74.15;
      J.pr = 0;
      J.who(0, 0, 0);
      const lt = [0, 0, 0, 6, '#ffdcae', 1.1];
      J.lp.push(lt);
      J.set = () => {
        const x = lerp(J.x0, J.x1, J.pr);
        J.me = { x, z: J.z0, y: A.ground(x, J.z0), a: -PI / 2 };
        lt[0] = x - 1.5;
        lt[1] = J.me.y + 2.5;
        lt[2] = J.z0 + 0.9;
      };
      J.set();
      J.st = 'jobwalk';
      // 위에서 내려다본다. 뒤로 동네와 바다 쪽이 열린다
      J.eye = (dt, asp) => {
        const k = J.eo ? 1 - Math.exp(-dt * 6) : 1,
          l = J.eo || (J.eo = V3(J.me.x, J.me.y, J.me.z));
        l.x = lerp(l.x, J.me.x, k);
        l.y = lerp(l.y, J.me.y, k);
        l.z = J.me.z;
        const d = asp < 1 ? 4.7 : 3.7,
          e = sstep(0.55, 1, J.pr) * 0.25,
          a = -PI / 2 + 0.42 + e,
          x = l.x + sin(a) * d,
          z = l.z + cos(a) * d * 0.5,
          T = V3(l.x, l.y + (asp < 1 ? 0.6 : 0.95), l.z),
          P = V3(x, Math.max(l.y + 3, A.T(x, l.z) + 1.5), z);
        P.lerpVectors(T, P, Math.max(0.45, A.clear(T, P)));
        return [P, T];
      };
      const u = A.ground(J.x1 - 1.6, J.z0);
      J.top = J.man(0, 0, 0, 'wave', { apron: 3, hair: 3, hairC: 4, item: 0, bot: 2 });
      J.top.c.g.position.set(J.x1 - 2, A.ground(J.x1 - 2, J.z0 - 0.3), J.z0 - 0.3);
      J.top.c.g.rotation.y = PI / 2;
    },
    *run(J) {
      const au = J.au;
      let t = 0,
        wt = 1,
        amp = 0.42,
        T = 2.1,
        ph = 0,
        vis = 0,
        last = 0,
        cr = 0,
        ns = 0,
        mv = 0;
      J.sc = [];
      const pend = () => sin(ph);
      let done = 1,
        pr0 = 0;
      const spill = k => {
        wt = Math.max(0, wt - k);
        au.h(2400, 0.25, 0.3 * k * 4, 0.7, 'bandpass', 0, 0.02);
        au.h(900, 0.2, 0.2 * k * 4, 0.8);
        for (const [o] of J.bk) {
          const v = V3();
          o.getWorldPosition(v);
          J.dp.go(v.x, v.y - 0.4, v.z, Math.round(5 + k * 60), () => ({
            vx: (R() - 0.5) * 1.6,
            vz: (R() - 0.5) * 1.6,
            vy: 1 + R() * 1.2,
            t: 0.9,
            fl: v.y - 1.1,
          }));
        }
      };
      J.want = () => ({ a: !J.k.a && !done && Math.abs(pend()) < 0.12 });
      while (J.pr < 1) {
        const dt = yield;
        t += dt;
        T = lerp(2.1, 1.5, J.pr);
        const p0 = ph;
        ph += (dt * 2 * PI) / T;
        const s = pend();
        // 반 바퀴마다 물통이 가운데를 지난다
        const n = Math.round(ph / PI),
          c = ph - n * PI;
        if (n != cr && c > -1.15) {
          if (!done && ns > 0) {
            J.sc.push(0.1);
            spill(0.085);
            J.say('물이 출렁했어요', 0.2);
          }
          cr = n;
          done = 0;
          ns++;
        }
        if (J.hit.a && !done) {
          done = 1;
          const e = Math.abs(s);
          if (e < 0.3) {
            J.sc.push(1);
            J.say('척척');
            mv = 1;
          } else if (e < 0.62) {
            J.sc.push(0.7);
            mv = 0.8;
            spill(0.012);
          } else {
            J.sc.push(0.25);
            spill(0.06);
            mv = 0.5;
            J.say('조금 빨랐어요', 0.3);
          }
          au.n(100, 0.12, 0.3, 'sine', 62);
          au.h(500, 0.06, 0.25, 0.8);
        }
        mv = Math.max(0.32, mv - dt * 0.45);
        J.pr = Math.min(1, J.pr + (dt / 21) * (0.55 + 0.75 * mv));
        J.set();
        const w = (1 - wt) * 0.25;
        J.bk.forEach(([o, q], i) => {
          o.rotation.z = s * (0.2 + w);
          o.rotation.x = 0.08 * cos(ph * 2);
          q.scale.setScalar(0.6 + 0.4 * wt);
          q.position.y = -0.66 + 0.18 * wt;
        });
        J.pose([-1.5, -1.12], [-1.5, 1.12], [-0.06, 0, s * 0.05], 0, 0.1);
        J.J.l = [-0.5, 1.75];
        J.J.r = [-0.5, -1.75];
        J.sv = 0.05 + mv * 0.25;
        J.roll = s * 0.035;
        J.gz = {
          p: 0.5 + 0.46 * s,
          z: [0.36, 0.64],
          k: 'mid',
          f2: J.pr,
          t: _('물 {n}%', { n: Math.round(wt * 100) }),
          s: `${Math.round(J.pr * 168)} / 168`,
        };
      }
      J.gz = null;
      J.want = null;
      J.roll = 0;
      J.sc = [avg(J.sc) * 0.5 + wt * 0.5];
      J.tip('다 올라왔어요');
      J.say(
        wt > 0.97 ? '한 방울도 안 흘렸어요' : _('물 {n}% 남았어요', { n: Math.round(wt * 100) }),
        wt > 0.6 ? 1 : 0.5,
      );
      au.good(1);
      J.top.st = 'up';
      J.st = 'idle';
      yield* J.wait(1.8);
    },
  },
  // 감천: 밑그림 위로 롤러를 밀어 마을 벽화를 칠한다. 먼저 달아 둔 나무 물고기는 건너뛴다
  gamcheon: {
    n: '벽화 칠하기',
    r: { l: [0.75, 1.02, 0], w: 7.6, wm: 4.6, h: 2.7 },
    c: { l: [0, 0.98, -0.2], y: 0, p: 0.1, w: 6.1, wm: 5.3, h: 2.35 },
    v: 2.3,
    sr: 6.5,
    kp: [2.95, 0.25],
    shop: ['다복공방', '솜사탕', '언네임드아일랜드'],
    re: /공방|기념품|소품/,
    h: '누르고 있으면 칠해져요. 나무 물고기는 건너뛰어요',
    ks: [['a', '칠하기']],
    ask: [
      '마을에 세울 벽화 판인데, 물고기는 다 달았고 색칠만 남았어예.',
      '밑그림 위로 밀면 색이 나옵니더. 나무 물고기에는 페인트 안 묻게 건너뛰어 주이소.',
    ],
    yes: '칠해 볼게요',
    end: [
      ,
      '물고기가 쪼매 물들었는데, 그것도 멋입니더.',
      '마을이 훤해졌네예! 다들 사진 찍겠심더.',
      '물고기는 그대로 두고 싹 다 칠했네! 벽화 작가 해도 되겠심더.',
    ],
    b(J) {
      const W = 5,
        H = 1.62,
        hi = J.opt.hi;
      J.put(s => {
        for (const q of S2) {
          s.box(0.11, 1.84, 0.1, q * 2.56, 0, -0.56, '#8a6238').box(
            0.08,
            1.5,
            0.08,
            q * 1.6,
            0,
            -0.78,
            '#6b4a2a',
            0,
            -0.18,
          );
          s.box(0.5, 0.05, 0.3, q * 2.56, 0, -0.56, '#6b4a2a');
        }
        s.box(5.22, 0.08, 0.1, 0, 1.76, -0.56, '#8a6238')
          .box(5.22, 0.08, 0.1, 0, 0.06, -0.56, '#8a6238')
          .box(5.02, 1.64, 0.03, 0, 0.12, -0.6, '#a87b4c');
        // 페인트 통과 받침
        [
          ['#8fc9c0', -2.5, 0.62],
          ['#f2b8a0', -2.18, 0.78],
          ['#f6d98b', -2.62, 0.95],
          ['#a9c9e8', 2.3, 0.92],
        ].forEach(([c, u, v]) =>
          s
            .cyl(0.12, 0.2, u, 0.02, v, '#d9dedf', 16)
            .cyl(0.105, 0.01, u, 0.215, v, c, 16)
            .tor(0.12, 0.006, u, 0.21, v, '#aab2b5', 0, PI / 2),
        );
        s.rb(0.34, 0.05, 0.44, 0.02, -1.82, 0.05, 0.86, '#5a6468', 0.3).box(
          0.26,
          0.01,
          0.3,
          -1.82,
          0.075,
          0.86,
          '#8fc9c0',
          0.3,
        );
      });
      // 밑그림과 완성된 그림을 따로 그려 두고, 롤러가 지나간 자리만 완성된 쪽으로 바꾼다
      const w = hi ? 2048 : 1024,
        h = Math.round((w * H) / W),
        art = line => {
          let sd = 9;
          const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
            c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const x = c.getContext('2d'),
            k = w / 2048;
          x.scale(k, k);
          const HH = h / k,
            box = (a, b, p, q, f, o) => {
              if (line) {
                x.strokeRect(a, b, p, q);
              } else {
                x.fillStyle = f;
                x.fillRect(a, b, p, q);
              }
            };
          x.lineJoin = 'round';
          x.strokeStyle = '#a39a86';
          x.lineWidth = 3;
          if (line) {
            x.fillStyle = '#ece5d6';
            x.fillRect(0, 0, 2048, HH);
            for (let i = 0; i < 260; i++) {
              x.fillStyle = `rgba(120,105,80,${0.02 + r() * 0.04})`;
              x.fillRect(r() * 2048, r() * HH, 30 + r() * 190, 2 + r() * 5);
            }
            sd = 9;
          } else {
            const g = x.createLinearGradient(0, 0, 0, HH * 0.55);
            g.addColorStop(0, '#8ec7dd');
            g.addColorStop(1, '#fbe6c4');
            x.fillStyle = g;
            x.fillRect(0, 0, 2048, HH);
          }
          // 해와 구름, 산
          const cir = (a, b, q, f) => {
            x.beginPath();
            x.arc(a, b, q, 0, 7);
            if (line) x.stroke();
            else {
              x.fillStyle = f;
              x.fill();
            }
          };
          cir(1660, 96, 52, '#f7b45c');
          for (const [a, b] of [
            [330, 80],
            [980, 52],
            [1330, 120],
          ]) {
            if (line) {
              x.beginPath();
              x.ellipse(a, b, 86, 24, 0, 0, 7);
              x.stroke();
            } else
              for (const [p, q, s] of [
                [-44, 6, 24],
                [-8, -8, 34],
                [34, 2, 28],
                [66, 10, 18],
              ])
                cir(a + p, b + q, s, '#fffaf0');
          }
          for (const [y0, am, ph, f] of [
            [190, 46, 0.4, '#9cc3ae'],
            [236, 34, 2.2, '#7fae98'],
          ]) {
            x.beginPath();
            x.moveTo(0, HH);
            for (let a = 0; a <= 2048; a += 32)
              x.lineTo(a, y0 - am * sin(a * 0.0042 + ph) - am * 0.5 * sin(a * 0.0101 + ph * 2));
            x.lineTo(2048, HH);
            if (line) x.stroke();
            else {
              x.fillStyle = f;
              x.fill();
            }
          }
          // 계단처럼 포개진 집
          const P = [
            '#f2b8a0',
            '#9fd3c7',
            '#f6d98b',
            '#a9c9e8',
            '#f0a6b5',
            '#c7dba0',
            '#f4ecdc',
            '#8fb8d9',
            '#e79a7c',
            '#b9a6d6',
          ];
          let pc = 0;
          [
            [292, 0.74],
            [382, 0.9],
            [486, 1.08],
            [606, 1.26],
            [HH + 26, 1.42],
          ].forEach(([b, m], i) => {
            let X = -60 * r();
            while (X < 2048) {
              const a = (104 + r() * 76) * m,
                q = (74 + r() * 46) * m,
                y = b - q - r() * 16;
              let c;
              do c = (r() * P.length) | 0;
              while (c == pc);
              pc = c;
              if (line) {
                x.fillStyle = '#ece5d6';
                x.fillRect(X, y - 10 * m, a, HH);
              }
              box(X, y, a, HH - y, P[c]);
              if (!line) {
                x.fillStyle = 'rgba(60,50,80,.13)';
                x.fillRect(X + a * 0.8, y, a * 0.2, HH - y);
                x.fillStyle = 'rgba(255,255,255,.7)';
                x.fillRect(X - 4, y - 9 * m, a + 8, 11 * m);
              } else x.strokeRect(X - 4, y - 9 * m, a + 8, 11 * m);
              const t = r();
              if (t < 0.3) {
                box(X + a * 0.14, y - 33 * m, 30 * m, 25 * m, '#2e78b8');
                if (!line) {
                  x.fillStyle = '#5b9fd4';
                  x.fillRect(X + a * 0.14, y - 33 * m, 30 * m, 6 * m);
                }
              } else if (t < 0.45) {
                x.strokeStyle = line ? '#a39a86' : '#5a6468';
                x.lineWidth = 3 * m;
                x.beginPath();
                x.moveTo(X + a * 0.7, y - 8 * m);
                x.lineTo(X + a * 0.7, y - 40 * m);
                x.moveTo(X + a * 0.7 - 12 * m, y - 34 * m);
                x.lineTo(X + a * 0.7 + 12 * m, y - 34 * m);
                x.moveTo(X + a * 0.7 - 9 * m, y - 26 * m);
                x.lineTo(X + a * 0.7 + 9 * m, y - 26 * m);
                x.stroke();
                x.lineWidth = 3;
                x.strokeStyle = '#a39a86';
              }
              const n = a > 150 * m ? 3 : 2,
                ww = 24 * m,
                d = r() < 0.5 && i > 1 ? (r() * n) | 0 : -1;
              for (let j = 0; j < n; j++) {
                const u = X + a * (0.1 + (0.7 * (j + 0.5)) / n) - ww / 2,
                  v = y + 19 * m;
                if (j == d) {
                  box(u - 2 * m, v + 2 * m, ww + 4 * m, 54 * m, ['#c8553d', '#2f6f86', '#7a5a3c'][c % 3]);
                } else {
                  if (!line) {
                    x.fillStyle = '#fffaf0';
                    x.fillRect(u - 4 * m, v - 4 * m, ww + 8 * m, ww + 8 * m);
                  }
                  box(u, v, ww, ww, r() < 0.35 ? '#ffd98a' : '#4f7f98');
                  if (!line) {
                    x.fillStyle = '#fffaf0';
                    x.fillRect(u + ww / 2 - 1.5 * m, v, 3 * m, ww);
                  }
                }
              }
              X += a + (r() < 0.22 ? 16 * m : -2);
            }
          });
          const T = new THREE.CanvasTexture(c);
          T.colorSpace = THREE.SRGBColorSpace;
          T.anisotropy = 8;
          return T;
        };
      const mc = (J.mc = document.createElement('canvas'));
      mc.width = 640;
      mc.height = 192;
      J.mx = mc.getContext('2d');
      J.mx.fillStyle = '#000';
      J.mx.fillRect(0, 0, 640, 192);
      J.mx.fillStyle = '#fff';
      const M = (J.mt = new THREE.CanvasTexture(mc)),
        A = art(0),
        m = new THREE.MeshLambertMaterial({ map: art(1) });
      M.generateMipmaps = false;
      M.minFilter = THREE.LinearFilter;
      J.art = [A, M, m.map];
      m.onBeforeCompile = s => {
        s.uniforms.uA = { value: A };
        s.uniforms.uM = { value: M };
        s.fragmentShader =
          'uniform sampler2D uA,uM;\n' +
          s.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\nfloat wm=smoothstep(.3,.7,texture2D(uM,vMapUv).r);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uA,vMapUv).rgb*(.97+.03*sin(vMapUv.y*900.)),wm);',
          );
      };
      J.obj(new THREE.Mesh(new THREE.PlaneGeometry(W, H), m), 0, 0.12 + H / 2, -0.575).receiveShadow = true;
      // 나무 물고기. 헤엄치는 쪽이 골목 안내 방향이라 모두 오른쪽을 본다
      const C = [
        ['#e0553b', '#f8dc92'],
        ['#2f7fa8', '#f4f1e6'],
        ['#e9b43a', '#2c5d8a'],
        ['#4f9a6a', '#f8e6b4'],
        ['#c94f7c', '#f4f1e6'],
        ['#7a5bb0', '#f6d98b'],
        ['#e5803a', '#fff3d8'],
      ];
      J.fi = [];
      let n = 0;
      [
        [-0.9, 1.05],
        [-1.35, 0.55],
        [-1.5, -0.1, 1.35],
      ].forEach((L, row) => {
        for (const u0 of L) {
          const u = u0 + (J.r() - 0.5) * 0.5,
            [c, d] = C[n++],
            o = new THREE.Group();
          J.part(g => {
            g.ball(0.2, 0, 0, 0, c, 0.64, 1.2, 0.13, 22);
            for (const q of S2) g.rb(0.17, 0.075, 0.034, 0.012, -0.27, q * 0.05, 0, c, 0, 0, q * -0.6);
            g.rb(0.12, 0.05, 0.03, 0.01, -0.02, 0.125, 0, d, 0, 0, -0.2);
            for (const p of [-0.11, -0.03, 0.05])
              g.box(0.026, 0.19 - Math.abs(p + 0.02) * 0.75, 0.012, p, -0.095 + Math.abs(p + 0.02) * 0.375, 0.022, d);
            g.ball(0.03, 0.145, 0.022, 0.016, '#fffaf0', 1, 1, 0.6, 10)
              .ball(0.015, 0.152, 0.022, 0.03, '#1d2226', 1, 1, 0.6, 8)
              .cyl(0.01, 0.012, 0, 0.09, 0.02, '#5a6468', 6, 0.01, 0, PI / 2);
          }, o);
          J.obj(o, u, 1.74 - 0.27 - row * 0.54 - 0.02, -0.5);
          o.rotation.z = (J.r() - 0.5) * 0.16;
          J.fi.push({ u, row, o });
        }
      });
      // 롤러
      J.rl0 = new THREE.Group();
      J.hd = J.part(
        s =>
          s
            .cyl(0.05, 0.44, 0, -0.22, 0, '#ffffff', 16)
            .cyl(0.012, 0.5, 0, -0.25, 0, '#5a6468', 6)
            .box(0.012, 0.012, 0.1, 0, -0.25, 0.05, '#5a6468')
            .box(0.012, 0.26, 0.012, 0, -0.25, 0.1, '#5a6468'),
        J.rl0,
      );
      J.pl = cyl(0.017, 1, lam('#c79a62'), 8);
      J.g.add(J.rl0, J.pl);
      J.rl0.rotation.y = J.o[2];
      J.dp = new Burst(
        J,
        new THREE.SphereGeometry(0.018, 6, 5),
        new THREE.MeshLambertMaterial({ color: '#f2b8a0', emissive: '#3a2a24' }),
        90,
      );
      J.st = 'jobwalk';
      J.vis = [J.man(-3.35, 0.5, 0.6, 'idle'), J.man(-4.4, 1.4, 1.2, 'idle', { apron: 0 })];
      bulbs(J, 2.85, -0.5, 2.7);
      for (const u of [-1.9, 0, 1.9]) J.lamp(u, 1.5, 2.5, 4, '#fff0dc');
      J.who(-2.9, 0.4, PI * 0.75);
      J.gone = () => {
        for (const t of J.art) t.dispose();
      };
    },
    *run(J) {
      const au = J.au,
        W = 5,
        HW = 2.44,
        X = u => ((u + W / 2) / W) * 640,
        me = J.G.me,
        v3 = V3(),
        v4 = V3();
      J.pp = [null, null, null];
      let col = 0;
      const aim = (u, row, dir, on, dt, sp) => {
        const h = 1.74 - 0.27 - row * 0.54,
          [x, z] = J.p(u, on ? -0.5 : -0.4),
          y = J.y(J.o[0], J.o[1]) + h;
        J.rl0.position.set(x, y, z);
        J.who(u - dir * 0.66, 0.36, Math.atan2(dir * 0.66, -0.8));
        J.sv = sp * 0.2;
        const a = [-2.35, -1.75, -1.2][row];
        J.pose([a, -0.3], [a + 0.1, 0.25], [[-0.3, -0.05, 0.12][row], 0, 0], 0, 0.04, 'jobwalk');
        me.aR.updateWorldMatrix(true, false);
        v3.set(0, -0.3, 0.04).applyMatrix4(me.aR.matrixWorld);
        const [bx, bz] = J.p(u, -0.3);
        v4.set(bx, y - 0.25, bz);
        J.pl.position.copy(v3);
        const d = v4.clone().sub(v3);
        J.pl.scale.y = d.length();
        J.pl.quaternion.setFromUnitVectors(UP, d.normalize());
        if (sp) J.hd.rotation.y -= dir * dt * sp * 9;
      };
      yield* J.wait(0.35, (k, dt) => aim(-HW - 0.1, 0, 1, 0, dt, 0));
      for (let row = 0; row < 3; row++) {
        const dir = row % 2 ? -1 : 1,
          v = [1.02, 1.24, 1.46][row],
          F = J.fi.filter(f => f.row == row),
          y0 = row * 64;
        let u = -dir * (HW + 0.12),
          pr = 0,
          all = 0,
          done = 0,
          hit = 0,
          dr = 0;
        if (row) J.tip(row == 1 ? '이번에는 거꾸로 밀어요' : '마지막 줄이에요. 조금 빨라요');
        // 물고기가 있는 칸에서는 떼야 한다
        const on = (q, m = 0.33) => F.find(f => Math.abs(f.u - q) < m);
        J.want = () => ({ a: !on(u + dir * 0.05) && !on(u - dir * 0.02) });
        while (dir * u < HW + 0.1) {
          const dt = yield,
            p = u;
          u += dir * v * dt;
          const a = J.k.a ? 1 : 0,
            f = on(u);
          aim(u, row, dir, a, dt, v);
          if (Math.abs(u) < HW) {
            if (!f) all += v * dt;
            if (a) {
              J.mx.fillStyle = '#fff';
              const x0 = Math.min(X(p), X(u)) - 7,
                x1 = Math.max(X(p), X(u)) + 7;
              for (let x = x0; x < x1; x += 3) J.mx.fillRect(x, y0 - 3 + R() * 4, 4, 66 + R() * 4);
              J.mt.needsUpdate = true;
              if (!f) done += v * dt;
              else if (!f.hit && on(u, 0.2)) {
                f.hit = 1;
                hit++;
                const c = ['#a9c9e8', '#f6d98b', '#f2b8a0'][row];
                f.o.traverse(o => {
                  if (o.isMesh) o.material = lam(c);
                });
                J.say('물고기에 묻었어요', 0.2);
                J.sh = 0.03;
                au.h(500, 0.18, 0.4, 0.8);
                au.n(190, 0.2, 0.1, 'triangle', 120);
              }
              dr -= dt;
              if (dr < 0) {
                dr = 0.07;
                const [x, z] = J.p(u, -0.48),
                  y = J.rl0.position.y;
                J.dp.M.material.color.set(['#bfe0ea', '#f6d98b', '#f2b8a0'][row]);
                J.dp.go(x, y - 0.2, z, 1, () => ({
                  vx: (R() - 0.5) * 0.7,
                  vz: (R() - 0.5) * 0.5,
                  vy: 0.3 * R(),
                  t: 0.8,
                  fl: J.y(x, z) + 0.03,
                }));
              }
            }
          }
          pr = a;
          au.lv('roll', a * 0.07, 900);
          au.lv('hiss', a * 0.012);
          J.gz = { f: Math.min(1, done / (HW * 2 - F.length * 0.66)), k: 'way' };
          for (const q of J.fi)
            if (!q.hit && q.row == row) {
              const k = Math.exp(-((q.u - u) ** 2) * 9) * (1 - a);
              q.o.scale.setScalar(1 + 0.14 * k);
            }
        }
        J.want = null;
        au.lv('roll', 0);
        au.lv('hiss', 0);
        const g = clamp((done / Math.max(0.1, all)) * 1.06 - hit * 0.28, 0.1, 1);
        J.mark(g, g > 0.95 ? '빈틈이 없어요' : g > 0.7 ? '잘 칠했어요' : '군데군데 비었어요');
        if (row < 2)
          yield* J.wait(0.75, (k, dt) => {
            const e = sstep(0, 1, k),
              n = row + 1;
            aim(u, k < 0.5 ? row : n, k < 0.5 ? dir : -dir, 0, dt, 0);
            J.rl0.position.y += (k < 0.5 ? -1 : 1) * (k < 0.5 ? e : 1 - e) * 0.54;
          });
      }
      // 놓친 자리는 가게 주인이 마저 칠한 셈으로 두고 완성된 그림을 보여 준다
      J.gz = null;
      if (J.fi.some(f => f.hit)) J.sc = [Math.min(0.77, avg(J.sc))];
      J.tip('벽화가 완성됐어요');
      J.rl0.visible = J.pl.visible = false;
      const [a, b] = J.p(2.2, 0.75);
      J.who(1.75, 0.85, 0.25);
      J.st = 'up';
      J.mx.fillStyle = 'rgba(255,255,255,.16)';
      au.good(1);
      for (const [i, m] of J.vis.entries()) m.st = i ? 'up' : 'clap';
      yield* J.wait(2, (k, dt) => {
        J.mx.fillRect(0, 0, 640 * Math.min(1, k * 1.6), 192);
        J.mt.needsUpdate = true;
        J.fi.forEach((q, i) => q.o.scale.setScalar(1 + 0.12 * Math.max(0, sin(k * 9 - i * 0.7))));
      });
    },
  },
  // 흰여울: 앞바다 묘박지에 닻 내린 배 찾기
  huinnyeoul: {
    n: '배 찾기',
    c: { l: [-0.05, 1.12, 0.1], y: 0.4, p: 0.3, w: 3.3, h: 2.3 },
    v: 1.75,
    kp: [-1.2, -0.35],
    shop: ['흰여울점빵', '온다타', '캔버스다락', '구름에'],
    re: /카페|기념품|소품/,
    h: '좌우로 돌려 배를 찾아요',
    ks: [
      ['l', '왼쪽'],
      ['a', '이 배예요'],
      ['r', '오른쪽'],
    ],
    ask: [
      '요 앞바다가 묘박지라꼬, 배들이 들어갈 자리 날 때까지 닻 내리고 쉬는 데라예.',
      '손님들이 저거는 무슨 배냐고 자꾸 묻는데 내 눈이 침침해가. 망원경으로 좀 찾아봐 주이소.',
    ],
    yes: '찾아 볼게요',
    end: [
      ,
      '배가 워낙 많아서 헷갈리지예. 그래도 고맙심더.',
      '눈이 밝네예! 손님들이 신기해합니더.',
      '배를 척척 알아보네! 선장 해도 되겠심더.',
    ],
    b(J) {
      J.put(s => {
        s.cyl(0.26, 0.05, 0, 0, 0.6, '#3a4146', 22)
          .cyl(0.06, 1.01, 0, 0.05, 0.6, '#5f6b71', 14, 0.05)
          .cyl(0.09, 0.05, 0, 1.05, 0.6, '#3a4146', 16);
      });
      const o = (J.ts = new THREE.Group());
      J.part(s => {
        s.box(0.36, 0.03, 0.05, 0, -0.1, 0, '#3a4146');
        for (const q of S2) s.box(0.035, 0.2, 0.05, q * 0.175, -0.1, 0, '#3a4146');
        s.rb(0.3, 0.19, 0.3, 0.06, 0, 0, -0.01, '#2f7d8c').box(0.306, 0.02, 0.306, 0, -0.01, -0.01, '#e8dcc0');
        for (const q of S2)
          s.cyl(0.062, 0.16, q * 0.075, 0, 0.13, '#2a6b79', 18, 0.07, 0, PI / 2)
            .cyl(0.058, 0.012, q * 0.075, 0, 0.288, '#17242b', 18, 0.058, 0, PI / 2)
            .cyl(0.04, 0.07, q * 0.075, 0, -0.22, '#17242b', 14, 0.034, 0, PI / 2);
        s.box(0.07, 0.1, 0.02, 0, -0.06, 0.146, '#c9a24a');
      }, o);
      J.obj(o, 0, 1.23, 0.6);
      o.scale.setScalar(1.12);
      // 배. 닻을 내린 배는 물살을 따라 모두 같은 쪽을 본다
      const W = J.A.water + 0.42,
        ty = {
          cont: (g, b, c) => {
            hull(g, 5.4, 2.6, 26, 7, c);
            house(g, b, -12.6, 5, 4.6);
            for (let i = 0; i < 7; i++) {
              const n = 2 + ((i * 5 + 2) % 3);
              for (let m = 0; m < n; m++)
                for (const j of S2)
                  g.box(
                    2.6,
                    1.14,
                    2.5,
                    j * 1.34,
                    2.78 + m * 1.2,
                    -9 + i * 2.72,
                    ['#c8553d', '#2f6f9f', '#e0a13c', '#5f8f6a', '#b9bdc0', '#8a4f7a'][
                      (i * 3 + m * 2 + (j > 0 ? 1 : 0)) % 6
                    ],
                  );
            }
          },
          tank: (g, b, c) => {
            hull(g, 5.6, 1.6, 28, 7, c, '#a8584a');
            house(g, b, -13.4, 4.6, 3.8);
            for (const q of [-0.8, 0, 0.8]) g.bar(V3(q, 2.1, -9), V3(q, 2.1, 14), 0.13, '#d9c9b0');
            g.box(4.4, 0.5, 1.2, 0, 1.8, 1.5, '#d9c9b0');
            for (const z of [0, 3]) g.cyl(0.14, 3.2, 0, 1.8, z, '#e8e2d2', 6);
            g.bar(V3(0, 5, 0), V3(1.9, 3.7, 0), 0.1, '#e8e2d2')
              .bar(V3(0, 5, 3), V3(1.9, 3.7, 3), 0.1, '#e8e2d2')
              .cyl(0.1, 3, 0, 1.8, 15, '#e8e2d2', 5);
          },
          bulk: (g, b, c) => {
            hull(g, 5.4, 2.4, 26, 7, c);
            house(g, b, -12.6, 4.8, 4);
            for (let i = 0; i < 5; i++) g.box(3.8, 0.7, 3, 0, 2.6, -8 + i * 4.4, '#c9bfa8');
            for (let i = 0; i < 4; i++) {
              const z = -5.8 + i * 4.4;
              g.cyl(0.42, 3.6, 0, 2.6, z, '#efb52e', 10, 0.34)
                .box(1.1, 0.9, 1.2, 0, 6, z, '#efb52e')
                .bar(V3(0, 6.4, z), V3(0, 8.8, z + 3.5), 0.17, '#efb52e');
            }
          },
          car: (g, b, c) => {
            hull(g, 5.6, 2.2, 28, 6, c);
            bow(g, 5.6, 2.3, 8.4, 11.4, 14.8, '#f3f1ea');
            g.box(5.6, 6.1, 28, 0, 2.3, -2.6, '#f3f1ea')
              .box(5.66, 0.5, 28.05, 0, 5.3, -2.6, c)
              .box(4.6, 1.3, 2.4, 0, 8.4, 8.6, '#f3f1ea')
              .box(5.8, 0.3, 2.6, 0, 9.7, 8.6, '#dcd8cc')
              .box(3, 0.5, 0.3, 0, 2.6, -16.8, '#9aa0a3');
            for (let i = 0; i < 8; i++) g.cyl(0.3, 0.5, i % 2 ? 1.6 : -1.6, 8.4, -14 + i * 2.6, '#c9cdd0', 8);
            for (const q of S2)
              for (let i = 0; i < 3; i++) b.box(0.05, 0.5, 0.5, q * 2.32, 8.95, 7.9 + i * 0.7, '#ffd98a');
            g.box(1.5, 2.2, 1.7, 0, 8.4, -13, c);
          },
          tug: (g, b, c) => {
            hull(g, 3.4, 1.3, 7, 3, '#2b3034', '#b99a6a');
            g.box(2.5, 1.5, 3.2, 0, 1.5, 0.4, c)
              .box(2, 1.3, 1.9, 0, 3, 0.7, '#f6f2e6')
              .box(2.2, 0.2, 2.2, 0, 4.3, 0.7, c)
              .cyl(0.34, 1.5, 0, 3, -1.2, '#2b3034', 10)
              .cyl(0.07, 2.4, 0, 4.4, 0.5, '#d9dcdd', 5);
            for (const q of S2) {
              for (let i = 0; i < 4; i++) g.tor(0.3, 0.13, q * 1.75, 1, -2.6 + i * 1.6, '#16191b', PI / 2);
              for (let i = 0; i < 2; i++) b.box(0.05, 0.5, 0.5, q * 1.02, 3.5, 0.3 + i * 0.8, '#ffe0a0');
            }
            b.ball(0.2, 0, 6.8, 0.5, '#fff3d8', 1, 1, 1, 6);
          },
          fish: (g, b, c) => {
            hull(g, 3.2, 1.7, 11, 4.4, c, '#b99a6a');
            g.box(2.3, 1.9, 3, 0, 1.9, -3, '#f6f2e6')
              .box(1.9, 1.3, 1.8, 0, 3.8, -2.6, '#f6f2e6')
              .box(2.4, 0.18, 3.2, 0, 3.8, -3, c);
            for (const [z, h] of [
              [1.6, 6.4],
              [-5.2, 5.4],
            ])
              g.cyl(0.12, h, 0, 1.8, z, '#e9e2d0', 6).bar(V3(0, 2.6, z), V3(0, 1.8 + h * 0.8, z + 3), 0.09, '#e9e2d0');
            g.bar(V3(0, 8.1, 1.6), V3(0, 7.1, -5.2), 0.04, '#5a6468');
            for (let i = 0; i < 8; i++) b.ball(0.24, 0, 6.6 - i * 0.06, -4.6 + i * 0.84, '#fff6da', 1, 1, 1, 7);
            for (const q of S2) b.box(0.05, 0.5, 1.2, q * 0.97, 4.3, -2.6, '#ffe0a0');
          },
        };
      const hull = (g, w, h, l, n, c, dk = '#8b8f8c') => {
          const z = l / 2 - 3;
          bow(g, w, -1.4, h, z, z + n, c);
          bow(g, w * 1.004, -1.4, 0.35, z, z + n * (0.725 + (0.28 * 2.135) / ((h + 1.4) * 1.22)), '#a03a2c');
          g.box(w, h + 1.4, l, 0, -1.4, -3, c)
            .box(w * 1.006, 1.75, l * 1.002, 0, -1.4, -3, '#a03a2c')
            .box(w * 1.01, 0.14, l * 1.002, 0, h, -3, '#efe9da')
            .box(w * 0.96, 0.1, l * 0.99, 0, h + 0.06, -3, dk);
        },
        house = (g, b, z, w, h) => {
          g.box(w, h, 2.7, 0, 2.2, z, '#f4f0e4')
            .box(w * 1.22, 1, 2.2, 0, 2.2 + h, z + 0.1, '#f4f0e4')
            .box(w * 0.9, 0.2, 2.4, 0, 3.2 + h, z + 0.1, '#d9d3c4')
            .cyl(0.7, 2.2, 0, 2.2 + h * 0.8, z - 2, '#c8553d', 10)
            .cyl(0.09, 2.6, 0, 3.3 + h, z + 0.2, '#e8e2d2', 5);
          for (const q of S2) {
            for (let i = 0; i < 3; i++)
              for (let j = 0; j < Math.floor(h / 1.1); j++)
                if ((i + j * 2) % 3)
                  b.box(0.05, 0.4, 0.5, q * (w / 2 + 0.02), 2.7 + j * 1.05, z - 0.8 + i * 0.8, '#ffd48a');
            b.box(0.05, 0.42, 1.6, q * (w * 0.61 + 0.02), 2.5 + h, z + 0.1, '#ffe6b4');
          }
          b.ball(0.26, 0, 6 + h, z + 0.2, '#fff3d8', 1, 1, 1, 6);
        };
      const N = {
        cont: ['그건 컨테이너선이에요', '컨테이너선이에요. 짐을 상자째 실어요'],
        tank: ['그건 유조선이에요', '유조선이에요. 기름을 실어 날라요'],
        bulk: ['그건 벌크선이에요', '벌크선이에요. 곡식이나 석탄을 실어요'],
        car: ['그건 자동차 운반선이에요', '자동차 운반선이에요. 차를 수천 대 실어요'],
        tug: ['그건 예인선이에요', '예인선이에요. 큰 배를 끌고 밀어요'],
        fish: ['그건 고기잡이배예요', '고기잡이배예요. 불을 켜고 밤새 일해요'],
      };
      const S = [
        ['cont', '#2c5d8a', '컨테이너를 잔뜩 실은 파란 배', 17],
        ['cont', '#d0642c', '컨테이너를 잔뜩 실은 주황 배', 17],
        ['bulk', '#2f7a5a', '노란 크레인이 네 개 달린 초록 배', 17],
        ['car', '#2f6f9f', '건물처럼 네모난 하얀 배', 16],
        ['tank', '#b03a2e', '갑판이 납작한 빨간 배', 18],
        ['tank', '#23292e', '갑판이 납작한 검은 배', 18],
        ['tug', '#efb52e', '조그만 노란 배', 5],
        ['fish', '#4fa3c4', '돛대가 두 개인 하늘색 배', 8],
      ];
      for (let i = S.length - 1; i > 0; i--) {
        const j = (J.r() * (i + 1)) | 0;
        [S[i], S[j]] = [S[j], S[i]];
      }
      const [ex, ez] = J.p(0, 3),
        [e1, e2] = J.p(0, 0.8);
      J.e0 = V3(ex, J.y(e1, e2) + 1.1, ez);
      const hd = J.o[2] + PI / 2 + 0.12;
      J.ss = S.map(([k, c, q, hl], i) => {
        const az = ((-36 + i * 10.3 + (J.r() - 0.5) * 2.2) * PI) / 180,
          d = hl < 9 ? 150 + J.r() * 26 : 205 + ((i * 3) % 4) * 30 + J.r() * 14,
          x = ex + sin(J.o[2] + az) * d,
          z = ez + cos(J.o[2] + az) * d,
          g = new Geo(),
          b = new Geo();
        ty[k](g, b, c);
        const ry = hd + (J.r() - 0.5) * 0.16;
        into(J.s, g, x, W, z, ry);
        into(J.b, b, x, W, z, ry);
        return {
          k,
          q,
          az,
          d,
          x,
          z,
          w: Math.atan((hl * Math.abs(sin(ry - J.o[2] - az))) / d),
          h: W + (hl < 9 ? 2.2 : 3.6),
          no: N[k][0],
          f: N[k][1],
        };
      });
      J.man(1.15, -0.15, -0.5, 'wave', { apron: 0 });
      J.man(1.75, -0.5, -0.6, 'idle', { apron: 0 });
      J.lamp(0.4, 1.5, 2.4, 7);
      J.lamp(-1.2, 1.2, 2.4, 5);
      J.who(0, 0, 0);
      J.pose([-1.62, -0.18], [-1.62, 0.18], [0.02, 0, 0], 0, 0.05);
    },
    *run(J) {
      const au = J.au,
        N = 4,
        D = PI / 180;
      J.pp = Array(N).fill(null);
      au.lv('sea', 0.05);
      au.lv('wind', 0.018);
      J.az = 0.06;
      let av = 0,
        zm = 1,
        pt = 0,
        hd = 0;
      const L = J.ss.map((s, i) => i);
      for (let i = L.length - 1; i > 0; i--) {
        const j = (R() * (i + 1)) | 0;
        [L[i], L[j]] = [L[j], L[i]];
      }
      J.tip('망원경에 눈을 대요');
      yield* J.wait(1.25, (k, dt) => {
        J.ts.rotation.y = J.o[2] + 0.1 * sin(J.t * 2);
      });
      const near = () => J.ss.reduce((a, b) => (Math.abs(b.az - J.az) < Math.abs(a.az - J.az) ? b : a)),
        eye = (dt, asp) => {
          const s = near(),
            tp = Math.atan2(s.h - J.e0.y, s.d),
            t = J.t,
            a = J.o[2] + J.az + 0.0016 * sin(t * 0.9) + 0.0008 * sin(t * 2.3);
          pt = pt ? lerp(pt, tp, 1 - Math.exp(-dt * 3)) : tp;
          J.fov = (2 * Math.atan(Math.tan(6.4 * D * zm) / (0.76 * Math.min(1, asp)))) / D;
          const p = pt + 0.0014 * sin(t * 1.3) - Math.atan(0.1 * Math.tan((J.fov * D) / 2));
          return [J.e0, V3(J.e0.x + sin(a) * cos(p) * 40, J.e0.y + sin(p) * 40, J.e0.z + cos(a) * cos(p) * 40)];
        },
        pan = dt => {
          const i = (J.k.l ? 1 : 0) - (J.k.r ? 1 : 0);
          hd = i ? hd + dt : 0;
          av = lerp(av, i * lerp(7, 22, clamp((hd - 0.12) / 0.6, 0, 1)) * D, 1 - Math.exp(-dt * 8));
          J.az = clamp(J.az + av * dt, -41 * D, 41 * D);
          J.ts.rotation.y = J.o[2] + J.az;
          au.lv('gear', Math.min(0.02, Math.abs(av) * 0.07), 300);
        };
      J.tel = 1;
      J.eye = eye;
      J.tip('좌우로 돌려 배를 찾아요');
      au.h(900, 0.1, 0.2, 0.8);
      for (let n = 0; n < N; n++) {
        const q = J.ss[L[n]],
          T = [17, 15, 13, 12][n];
        let t = T,
          bad = 0,
          ok = 0;
        J.cap = q.q;
        au.n(620, 0.09, 0.05, 'triangle', 760);
        J.want = () => {
          const e = q.az - J.az;
          return Math.abs(e) < 0.5 * q.w
            ? { a: !J.k.a }
            : Math.abs(e) < 2.2 * q.w && Math.abs(av) > 0.07
              ? {}
              : e > 0
                ? { l: 1 }
                : { r: 1 };
        };
        J.hit = {};
        while (t > 0 && !ok) {
          const dt = yield;
          t -= dt;
          pan(dt);
          J.gz = { f: t / T, k: 'way' };
          if (J.hit.a) {
            const s = near(),
              d = Math.abs(s.az - J.az) < s.w * 1.15;
            if (s == q && d) ok = 1;
            else {
              bad++;
              t -= 1;
              J.say(d ? s.no : '여기는 바다뿐이에요', 0.2);
              au.n(196, 0.16, 0.08, 'triangle', 165);
            }
          }
        }
        J.want = null;
        J.gz = null;
        J.mark(ok ? clamp((t / T > 0.4 ? 1 : 0.82) - bad * 0.25, 0.2, 1) : 0.08, ok ? q.f : '저기 있었네요');
        J.hit = {};
        if (ok) for (const f of [98, 123, 147]) au.n(f, 1.1, 0.05, 'sawtooth', f * 0.995, 0.1, 0.12);
        av = 0;
        yield* J.wait(1.9, (k, dt) => {
          J.az = lerp(J.az, q.az, 1 - Math.exp(-dt * 4));
          J.ts.rotation.y = J.o[2] + J.az;
          zm = lerp(zm, 0.74, 1 - Math.exp(-dt * 3));
        });
        J.cap = '';
        yield* J.wait(0.35, (k, dt) => {
          pan(dt);
          zm = lerp(zm, 1, 1 - Math.exp(-dt * 9));
        });
        zm = 1;
      }
      J.cap = '';
      J.tel = 0;
      J.eye = null;
      J.fov = 0;
      J.c0 = null;
      au.lv('gear', 0);
      J.tip('배를 다 찾았어요');
      J.st = 'up';
      for (const m of J.C) m.st = 'clap';
      J.pose([-0.2, 0.1], [-2.8, 0.1], [-0.05, 0, 0]);
      yield* J.wait(1.5);
    },
  },
};
