import * as THREE from 'three';
import { Geo, patch, lerp, angd, duckAt } from './util.js';
import { OPT } from './chara.js';
// 길을 걷는 사람들. 한 덩어리로 묶어 한 번에 그리고, 팔다리는 정점 셰이더에서 흔든다
const R = Math.random,
  pick = a => a[(R() * a.length) | 0],
  BAG = ['#d6493a', '#2c5d8a', '#e9b43a', '#3f8a63', '#2f363c', '#e58fa0'];
// 몸 부분: 0 가만히, 1 다리, 2 팔, 3 여행 가방, 4 긴 머리, 5 배낭 / 색 자리: 0 그대로, 1 살, 2 머리, 3 윗옷, 4 아래옷, 5 가방
function body() {
  const p = [],
    n = [],
    c = [],
    a = [];
  const put = (part, side, slot, f) => {
      const g = new Geo();
      f(g);
      for (let i = 0; i < g.p.length / 3; i++) a.push(part, side, slot);
      p.push(...g.p);
      n.push(...g.n);
      c.push(...g.c);
    },
    W = '#ffffff';
  put(0, 0, 3, g => g.rb(0.35, 0.34, 0.21, 0.06, 0, 0.51, 0, W));
  put(0, 0, 4, g => g.rb(0.33, 0.1, 0.2, 0.05, 0, 0.36, 0, W));
  put(0, 0, 1, g => g.rb(0.36, 0.33, 0.33, 0.1, 0, 0.865, 0, W));
  put(0, 0, 0, g => {
    for (const s of [-1, 1])
      g.box(0.045, 0.062, 0.012, s * 0.075, 0.835, 0.163, '#26201e').ball(
        0.03,
        s * 0.107,
        0.795,
        0.153,
        '#ef9a86',
        0.6,
        1,
        0.35,
        6,
      );
  });
  put(0, 0, 2, g =>
    g
      .rb(0.385, 0.18, 0.355, 0.09, 0, 0.975, -0.012, W)
      .rb(0.38, 0.2, 0.1, 0.05, 0, 0.89, -0.14, W)
      .rb(0.34, 0.07, 0.06, 0.028, 0, 0.98, 0.152, W),
  );
  put(4, 0, 2, g => {
    g.rb(0.37, 0.44, 0.09, 0.045, 0, 0.75, -0.155, W);
    for (const s of [-1, 1]) g.rb(0.055, 0.3, 0.12, 0.026, s * 0.183, 0.83, -0.06, W);
  });
  for (const s of [-1, 1]) {
    put(1, s, 4, g => g.rb(0.15, 0.3, 0.17, 0.045, s * 0.088, 0.2, 0, W));
    put(1, s, 0, g => g.rb(0.16, 0.085, 0.225, 0.035, s * 0.088, 0.04, 0.022, '#f4f2ec'));
    put(2, s, 3, g => g.rb(0.115, 0.27, 0.135, 0.045, s * 0.232, 0.54, 0, W));
    put(2, s, 1, g => g.rb(0.095, 0.09, 0.11, 0.04, s * 0.232, 0.35, 0, W));
  }
  put(3, 0, 5, g => g.rb(0.15, 0.36, 0.25, 0.035, -0.3, 0.26, -0.3, W));
  put(3, 0, 0, g => {
    g.box(0.02, 0.2, 0.02, -0.27, 0.43, -0.3, '#4a4f52')
      .box(0.02, 0.2, 0.02, -0.33, 0.43, -0.3, '#4a4f52')
      .box(0.09, 0.02, 0.03, -0.3, 0.62, -0.3, '#33383b');
    for (const s of [-1, 1]) g.box(0.03, 0.05, 0.05, -0.3 + s * 0.055, 0.03, -0.38, '#26292b');
  });
  put(5, 0, 5, g => g.rb(0.27, 0.29, 0.13, 0.05, 0, 0.52, -0.16, W));
  const g = new THREE.BufferGeometry(),
    F = THREE.Float32BufferAttribute;
  g.setAttribute('position', new F(p, 3));
  g.setAttribute('normal', new F(n, 3));
  g.setAttribute('color', new F(c, 3));
  g.setAttribute('aP', new F(a, 3));
  return g;
}
const VH = 'attribute vec3 aP;attribute vec4 iX;attribute float iV;varying float vF;',
  VB = `vF=iV;{float ph=iX.x,am=iX.y,k=aP.x;if(k>.5&&k<2.5){float ar=step(1.5,k),py=mix(.34,.655,ar),an=sin(ph)*aP.y*am*mix(.66,-.6,ar);if(ar>.5&&aP.y<0.&&iX.z>.5&&iX.z<1.5)an=.34;float y=transformed.y-py,z=transformed.z;transformed.y=py+y*cos(an)-z*sin(an);transformed.z=y*sin(an)+z*cos(an);}
  if(k>2.5&&k<3.5)transformed*=step(.5,iX.z)*step(iX.z,1.5);if(k>3.5&&k<4.5)transformed*=iX.w;if(k>4.5)transformed*=step(1.5,iX.z);if(k<2.5||k>3.5)transformed.y+=abs(sin(ph))*.03*am;}`;
// 카메라와 주인공 사이로 지나가는 사람은 점점이 옅어진다

export class Crowd {
  constructor(C, opt) {
    this.C = C;
    const N = (this.N = opt.hi ? 64 : 26),
      g = body(),
      V = (k, n) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n);
        g.setAttribute(k, a);
        return a;
      },
      c = new THREE.Color(),
      X = (this.X = V('iX', 4)),
      F = (this.F = V('iV', 1)),
      K = [V('iS', 3), V('iH', 3), V('iT', 3), V('iB', 3), V('iG', 3)];
    X.setUsage(THREE.DynamicDrawUsage);
    F.setUsage(THREE.DynamicDrawUsage);
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true }), {
        key: 'crowd',
        cv: 'vis(vF);',
        fh: 'varying float vF;',
        vh: VH + 'attribute vec3 iS,iH,iT,iB,iG;',
        vb: VB + '{float s=aP.z;if(s>.5)vColor.rgb=s<1.5?iS:s<2.5?iH:s<3.5?iT:s<4.5?iB:iG;}',
      }),
      o = (this.o = new THREE.InstancedMesh(g, mat, N));
    o.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'crowdD',
      vh: VH,
      vb: VB + 'transformed*=step(.45,iV);',
    });
    o.castShadow = true;
    o.frustumCulled = false;
    C.scene.add(o);
    this.P = [...Array(N)].map((_, i) => {
      [pick(OPT.skin.slice(0, 4)), pick(OPT.hairC.slice(0, 5)), pick(OPT.topC), pick(OPT.botC), pick(BAG)].forEach(
        (h, k) => K[k].set(c.set(h).toArray(), i * 3),
      );
      return {
        l: null,
        ph: R() * 6,
        s: 1.24 + R() * 0.24,
        v: 0.95 + R() * 0.6,
        o: 0.36 + R() * 0.22,
        h: R() < 0.45 ? 1 : 0,
        g: R() < 0.16 ? 2 : 0,
      };
    });
    // 길 가까이를 빨리 찾게 칸마다 길 토막을 적어 둔다
    this.L = C.lane.filter(l => !l.b);
    this.M = new Map();
    this.L.forEach((l, i) =>
      l.p.forEach((p, k) => {
        if (k % 2 || k >= l.p.length - 1) return;
        const q = this.key(p[0], p[2]);
        let a = this.M.get(q);
        a || this.M.set(q, (a = []));
        a.push(i, k);
      }),
    );
    this.M4 = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.U = new THREE.Vector3(0, 1, 0);
    this.v = new THREE.Vector3();
    this.z = new THREE.Vector3();
    this.t = 0;
    this.Z = new THREE.Matrix4().makeScale(0, 0, 0);
    // 정해 둔 자리에 서 있는 사람
    this.fix = (C.stand || []).slice(0, opt.hi ? 7 : 4);
  }
  key(x, z) {
    return Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  }
  free(x, z) {
    const C = this.C;
    return C.T(x, z) > 0.35 && !C.inBox(x, z, 0.32) && !C.plot(x, z, 0.1) && !C.road(x, z, 0.12);
  }
  at(l, u, s, o) {
    const P = l.p,
      i = Math.min(P.length - 2, Math.max(0, u | 0)),
      t = u - i,
      A = P[i],
      B = P[i + 1],
      dx = B[0] - A[0],
      dz = B[2] - A[2],
      d = Math.hypot(dx, dz) || 0.01,
      w = l.f ? s * o * 0.9 : s * (l.w + o);
    return [lerp(A[0], B[0], t) - (dz / d) * w, lerp(A[2], B[2], t) + (dx / d) * w, d];
  }
  spawn(a, i, f, first) {
    const C = this.C,
      S = C.L.busanstation,
      W = C.paths;
    if (W && i % 5 == 0 && Math.hypot(f.x - S.x, f.z - S.z) < 42) {
      const l = pick(W);
      a.l = l;
      a.r = R() < 0.5 ? 1 : -1;
      a.u = first ? R() * (l.p.length - 1.01) : a.r > 0 ? 0.01 : l.p.length - 1.02;
      a.d = R() < 0.5 ? 1 : -1;
      a.g = R() < 0.62 ? 1 : R() < 0.4 ? 2 : 0;
    } else {
      a.l = null;
      for (let t = 0; t < 5 && !a.l; t++) {
        const n = R() * 6.283,
          r = first ? 5 + R() * 38 : 26 + R() * 18,
          L = this.M.get(this.key(f.x + Math.cos(n) * r, f.z + Math.sin(n) * r));
        if (!L) continue;
        const j = (((R() * L.length) / 2) | 0) * 2,
          l = this.L[L[j]],
          u = L[j + 1] + R() * 0.9,
          d = R() < 0.5 ? 1 : -1,
          q = this.at(l, u, d, a.o);
        if (
          Math.hypot(q[0] - f.x, q[1] - f.z) > (first ? 3 : 20) &&
          this.free(q[0], q[1]) &&
          R() < C.town(q[0], q[1]) * 0.16 + 0.04
        ) {
          a.l = l;
          a.u = u;
          a.d = d;
          a.r = R() < 0.5 ? 1 : -1;
        }
      }
      if (!a.l) return false;
      a.g = a.g == 1 ? 0 : a.g;
    }
    const q = this.at(a.l, a.u, a.d, a.o);
    a.x = q[0];
    a.z = q[1];
    a.y = C.ground(a.x, a.z, C.T(a.x, a.z) + (a.l.f ? 1.9 : 0.3), 0.6);
    a.cv = 0;
    a.w = 0;
    a.f = first ? 1 : 0;
    a.a = null;
    return true;
  }
  update(dt, f, cam) {
    const o = this.o;
    this.cam = cam;
    this.at0 = f;
    this.dt = dt;
    if (this.C.idle) {
      o.visible = false;
      return;
    }
    o.visible = true;
    const first = !this.on || Math.hypot(f.x - this.fx, f.z - this.fz) > 24;
    this.on = 1;
    this.fx = f.x;
    this.fz = f.z;
    this.t += dt;
    for (let i = 0; i < this.N; i++) {
      const a = this.P[i];
      if (i >= this.N - this.fix.length) {
        const s = this.fix[this.N - 1 - i];
        if (Math.hypot(s.x - f.x, s.z - f.z) < 60)
          this.put(
            i,
            a,
            s.x,
            s.y,
            s.z,
            s.a + Math.sin(this.t * 0.7 + i * 2) * 0.12,
            1,
            1.57,
            0.05 + 0.05 * Math.sin(this.t * 1.6 + i),
            s.g,
          );
        else o.setMatrixAt(i, this.Z);
        continue;
      }
      if (a.l && Math.hypot(a.x - f.x, a.z - f.z) > 50) a.l = null;
      if (!a.l && !((first || R() < dt * 4) && this.spawn(a, i, f, first))) {
        o.setMatrixAt(i, this.Z);
        continue;
      }
      const dx = f.x - a.x,
        dz = f.z - a.z,
        pd = Math.hypot(dx, dz);
      if (a.a != null && pd < 1.25 && dx * Math.sin(a.a) + dz * Math.cos(a.a) > 0.2 && f.y < a.y + 1.2) {
        /* 앞이 막히면 잠깐 섰다가 돌아선다 */ a.w = Math.max(a.w, 0.35);
        if ((a.q = (a.q || 0) + dt) > 0.8) {
          a.q = 0;
          a.r = -a.r;
          a.w = 0.1;
        }
      } else a.q = 0;
      a.w -= dt;
      a.cv = lerp(a.cv, a.w > 0 ? 0 : a.v, 1 - Math.exp(-dt * 7));
      const L = a.l.p.length - 1,
        c = this.at(a.l, a.u, a.d, a.o);
      a.u += (a.r * a.cv * dt) / c[2];
      if (a.l.f) {
        if (a.u <= 0 || a.u >= L - 0.02) {
          a.l = null;
          o.setMatrixAt(i, this.Z);
          continue;
        }
      } else {
        const u = a.u + a.r * 0.9;
        let k = u < 0 || u >= L;
        if (!k) {
          const q = this.at(a.l, u, a.d, a.o);
          k = !this.free(q[0], q[1]);
        }
        if (k) {
          a.r = -a.r;
          a.u = Math.min(L - 0.03, Math.max(0, a.u));
          a.w = 0.5 + R() * 2;
        }
      }
      const q = this.at(a.l, a.u, a.d, a.o),
        e = 1 - Math.exp(-dt * 8);
      a.x = lerp(a.x, q[0], e);
      a.z = lerp(a.z, q[1], e);
      a.y = lerp(a.y, this.C.ground(a.x, a.z, a.y + 0.1, 0.6), 1 - Math.exp(-dt * 12));
      const m = this.at(a.l, Math.min(L - 0.01, Math.max(0, a.u + a.r * 0.5)), a.d, a.o),
        y = Math.atan2(m[0] - a.x, m[1] - a.z);
      a.a = a.a == null ? y : a.a + angd(a.a, y) * (1 - Math.exp(-dt * 6));
      a.f = Math.min(1, a.f + dt * 2.5);
      a.ph += a.cv * dt * 5.4;
      this.put(i, a, a.x, a.y, a.z, a.a, a.f, a.ph, Math.min(1, a.cv / a.v), a.g);
    }
    o.instanceMatrix.needsUpdate = true;
    this.X.needsUpdate = this.F.needsUpdate = true;
  }
  // 카메라 코앞이거나 주인공을 가리는 자리면 0
  veil(x, y, z) {
    const c = this.cam,
      f = this.at0;
    if (!c) return 1;
    const dx = f.x - c.x,
      dy = f.y + 1 - c.y,
      dz = f.z - c.z,
      L = dx * dx + dy * dy + dz * dz,
      px = x - c.x,
      py = y + 1 - c.y,
      pz = z - c.z;
    if (px * px + pz * pz < 7.8) return 0;
    const t = (px * dx + py * dy + pz * dz) / L;
    return t > 0 && t < 1 && Math.hypot(px - dx * t, pz - dz * t) < (t < 0.86 ? 0.95 : 0.95 - (t - 0.86) * 2.8) ? 0 : 1;
  }
  put(i, a, x, y, z, r, f, ph, am, g) {
    const F = this.C.front;
    if (F && (x - F.x) * F.s + (z - F.z) * F.c > -0.9) f = 0;
    this.Q.setFromAxisAngle(this.U, r);
    this.M4.compose(this.v.set(x, y, z), this.Q, this.z.setScalar(a.s * f));
    this.o.setMatrixAt(i, this.M4);
    this.X.setXYZW(i, ph, am, g, a.h);
    const v = this.veil(x, y, z) * (1 - duckAt(x, z, 1.6));
    a.k = a.k == null || !this.dt || Math.abs(v - a.k) < 0.09 ? v : lerp(a.k, v, 1 - Math.exp(-this.dt * 11));
    this.F.setX(i, a.k);
  }
}
