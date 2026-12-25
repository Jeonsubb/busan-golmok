// 도장을 찍으면 카메라가 명소 앞으로 돌아 들어간다. 카드가 가리지 않는 자리에 명소와 주인공이 함께 들어오는 쪽을 고른다
import * as THREE from 'three';
import { clamp, lerp, angd, sstep, DUCK } from './util.js';
import { BIG } from './thumb.js';
import { MOD } from './spots.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// 큰 명소는 상자를 재지 않고 키만 적어 둔다
const TALL = { dadaepo: 2.8, tower: 10.4 };
export class Show {
  constructor(G, city, cam) {
    this.G = G;
    this.C = city;
    this.cam = cam;
    this.q = null;
    this.t = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  }
  // a에서 b까지 보이나. 땅이나 비켜 줄 수 없는 것에 막히면 9, 보통 건물에 막히면 그 비율
  see(a, b) {
    const n = Math.ceil(a.distanceTo(b) / 0.4),
      C = this.C;
    let k = 0;
    for (let i = 1; i < n - 1; i++) {
      const t = i / n,
        x = lerp(a.x, b.x, t),
        y = lerp(a.y, b.y, t),
        z = lerp(a.z, b.z, t);
      if (y < C.T(x, z) + 0.1) return 9;
      const h = C.hit(x, z, y);
      if (h == 2) return 9;
      k += h;
    }
    return k / n;
  }
  // s 앞에서 카드 e를 빼고 남은 화면에 맞춘다
  go(s, e) {
    const { C, G } = this,
      p = G.P.p,
      W = innerWidth,
      H = innerHeight,
      side = e.offsetLeft > W * 0.3,
      x1 = side ? e.offsetLeft : W,
      y1 = side ? H : e.offsetTop,
      M = C.sp3.by.get(s.id),
      B = [],
      b = M?.bb;
    let rot, w, d, l;
    if (b) {
      const c = Math.cos(M.rot),
        q = Math.sin(M.rot);
      for (const x of [b[0], b[3]])
        for (const y of [Math.max(0, b[1]), b[4]])
          for (const z of [b[2], b[5]]) B.push(V(M.x + x * c + z * q, M.y + y, M.z - x * q + z * c));
      rot = M.rot;
      w = b[3] - b[0];
      d = b[5] - b[2];
    } else {
      l = C.L[BIG[s.id]];
      if (!l) return;
      const y = l.y ?? Math.max(C.T(l.x, l.z), 0.3),
        r = Math.min(l.r, 5) * 0.8;
      for (const x of [-r, r])
        for (const h of [0, TALL[l.id] || 3.4]) for (const z of [-r, r]) B.push(V(l.x + x, y + h, l.z + z));
      rot = Math.atan2(p.x - l.x, p.z - l.z);
      w = d = r * 2;
    }
    const m = new THREE.Box3().setFromPoints(B),
      c = m.getCenter(V()),
      pc = V(p.x, p.y + 1, p.z);
    for (const [x, y] of [
      [-0.5, 0],
      [0.5, 0],
      [0, 2.05],
    ])
      B.push(V(p.x + x, p.y + y, p.z + x));
    // 멀리 떨어진 바다 위 명소면 주인공 쪽으로 조금 당겨 본다
    const l0 = c.clone().lerp(pc, 0.16);
    l0.y = lerp(c.y, p.y + 1, 0.12);
    const t = this.t,
      f = W / H < 0.8 ? 48 : 40,
      kx = (x1 / W) * 0.93,
      ky = (y1 / H) * (side ? 0.84 : 0.86),
      D = V(),
      v = V(),
      o = V(),
      R = Math.hypot(w, d) / 2 + 0.35;
    t.fov = f;
    t.aspect = W / H;
    t.updateProjectionMatrix();
    let best = null;
    const e0 = MOD[s.id]?.[3]?.el,
      EL = e0 != null ? [e0, e0 + 0.12] : [0.24, 0.4, 0.62];
    for (const az of [0.45, -0.45, 0.2, -0.2, 0.75, -0.75, 1.05, -1.05, 1.4, -1.4])
      for (const el of EL) {
        D.set(Math.sin(rot + az) * Math.cos(el), Math.sin(el), Math.cos(rot + az) * Math.cos(el));
        let L = 3.4;
        for (; L < 60; L *= 1.05) {
          t.position.copy(l0).addScaledVector(D, L);
          t.lookAt(l0);
          t.updateMatrixWorld();
          if (
            B.every(q => {
              v.copy(q).project(t);
              return v.z < 1 && Math.abs(v.x) < kx && Math.abs(v.y) < ky;
            })
          )
            break;
        }
        const P = t.position;
        if (P.y < C.T(P.x, P.z) + 0.7 || C.hit(P.x, P.z, P.y) == 2) continue;
        const h = Math.hypot(D.x, D.z),
          hx = D.x / h,
          hz = D.z / h,
          sw = (Math.abs(w * Math.cos(az)) + Math.abs(d * Math.sin(az))) / 2,
          sd = (Math.abs(w * Math.sin(az)) + Math.abs(d * Math.cos(az))) / 2 + 0.35,
          q = (a, y, g) => {
            const e = this.see(
              P,
              o.set(c.x + hx * sd + hz * sw * a, m.min.y + (m.max.y - m.min.y) * y, c.z + hz * sd - hx * sw * a),
            );
            if (e > 1) bad += g;
            return e > 1 ? -g : -Math.min(1, e * 3) * g * 0.13;
          };
        let bad = 0;
        const cl =
            q(-0.7, 0.2, 0.4) +
            q(0, 0.2, 0.55) +
            q(0.7, 0.2, 0.4) +
            q(-0.7, 0.75, 0.4) +
            q(0, 0.75, 0.55) +
            q(0.7, 0.75, 0.4) +
            (e => (e > 1 ? -0.9 : -e * 0.3))(this.see(P, o.copy(pc))),
          u = (p.x - c.x) * Math.cos(rot + az) - (p.z - c.z) * Math.sin(rot + az),
          n = (p.x - c.x) * D.x + (p.z - c.z) * D.z,
          hw = (Math.abs(w * Math.cos(az)) + Math.abs(d * Math.sin(az))) / 2;
        const k =
          cl -
          Math.abs(az) * 0.3 -
          Math.max(0, Math.abs(az) - 0.75) * 1.1 -
          Math.abs(el - 0.26) * 0.7 -
          L * 0.014 -
          (n > 0 && Math.abs(u) < hw * 0.85 ? 1 - Math.abs(u) / (hw * 0.85) : 0) * 0.8 -
          (n < -0.2 && Math.abs(u) < hw ? 1.2 : 0);
        if (!best || k > best.k) best = { k, p: P.clone(), R, bad, az, el };
      }
    if (!best) return;
    this.last = best;
    DUCK.uPo.value.set(s.x, s.z);
    DUCK.uDy.value = p.y;
    const a = this.q;
    this.q = {
      s,
      p: best.p,
      l: l0,
      f,
      w: a ? a.w : 0,
      e: a ? a.e : 0,
      on: true,
      ox: (W - x1) / 2,
      oy: (H - y1) / 2,
      W,
      H,
      ta: 0,
      te: 0,
      t: 0,
      c: [c.x, c.z, R],
      tn: ((Math.tan((f * Math.PI) / 360) * W) / H) * (x1 / W),
      yaw: Math.atan2(best.p.x - p.x, best.p.z - p.z),
    };
  }
  // 카드를 띄운 채로 끌면 둘러본다
  turn(dx, dy) {
    const q = this.q;
    if (q) {
      q.ta = clamp(q.ta - dx * 0.0058, -1.5, 1.5);
      q.te = clamp(q.te + dy * 0.02, -1.6, 5);
    }
  }
  get on() {
    return !!this.q?.on;
  }
  step(dt, cam, c0) {
    const q = this.q;
    if (!q) return;
    const G = this.G;
    if (q.on && (G.ui.open != 'spot' || G.alley)) {
      q.on = false;
      const p = G.P.p,
        M = this.C.sp3.by.get(q.s.id),
        y = G.V.yaw;
      // 걷던 쪽으로 돌아가면 모형 속이 되는 자리에서는 지금 보던 쪽에 그대로 선다
      if (
        !G.alley &&
        M &&
        this.C.sp3.cross(M, V(p.x + Math.sin(y) * 8, p.y + 3.6, p.z + Math.cos(y) * 8), V(p.x, p.y + 0.95, p.z))
      )
        G.V.yaw = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    }
    q.t += dt;
    q.w = clamp(q.w + (q.on ? dt / 1.05 : -dt / 0.62), 0, 1);
    const e = (q.e = q.w * q.w * (3 - 2 * q.w)),
      l = q.l,
      A = cam.position,
      aa = Math.atan2(A.x - l.x, A.z - l.z),
      ab =
        Math.atan2(q.p.x - l.x, q.p.z - l.z) +
        (q.sa = lerp(q.sa || 0, q.ta, 1 - Math.exp(-dt * 9))) +
        Math.sin(q.t * 0.3) * 0.05;
    let d = angd(aa, ab);
    if (q.d != null && Math.abs(d - q.d) > Math.PI) d += d < q.d ? Math.PI * 2 : -Math.PI * 2;
    q.d = d;
    const a = aa + d * e,
      r = lerp(Math.hypot(A.x - l.x, A.z - l.z), Math.hypot(q.p.x - l.x, q.p.z - l.z), e);
    A.set(
      l.x + Math.sin(a) * r,
      lerp(A.y, q.p.y + (q.se = lerp(q.se || 0, q.te, 1 - Math.exp(-dt * 9))), e) +
        Math.sin(Math.PI * e) * Math.min(1.6, Math.abs(d) * 0.5),
      l.z + Math.cos(a) * r,
    );
    const y = this.C.T(A.x, A.z) + 0.6;
    if (A.y < y) A.y = y;
    c0.lerp(l, e);
    cam.setViewOffset(q.W, q.H, q.ox * e, q.oy * e, q.W, q.H);
    {
      const R = Math.hypot(q.p.x - l.x, q.p.z - l.z),
        sx = Math.sin(ab),
        sz = Math.cos(ab),
        x = l.x + sx * R,
        z = l.z + sz * R;
      DUCK.uDa.value.set(x, z, -sx, -sz);
      DUCK.uDb.value.set(
        (x - q.c[0]) * sx + (z - q.c[1]) * sz - q.c[2] * 0.8,
        q.tn * 1.02,
        sstep(0.04, 0.62, q.w),
        1.1,
      );
    }
    if (q.on) G.P.yaw += angd(G.P.yaw, q.yaw) * (1 - Math.exp(-dt * 7));
    if (!q.on && !q.w) this.end();
  }
  end() {
    this.q = null;
    DUCK.uDb.value.z = 0;
    this.cam.clearViewOffset();
  }
}
