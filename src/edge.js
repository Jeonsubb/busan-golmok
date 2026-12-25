// 골목 길 가장자리. 평지에는 배수로를 놓고, 비탈에서는 길을 옆으로 평평하게 깎아 축대와 담을 세운다
import * as THREE from 'three';
import { clamp, lerp, patch, rng, Geo, sstep, AO, matC, veil } from './util.js';
import { CLR } from './night.js';
// 비탈 골목의 담 모양. white 흰 담(흰여울), paint 색칠한 담(감천), rail 쇠 난간
const HILL = { gamcheon: 'paint', ibagu: 'rail', huinnyeoul: 'white', sasipgyedan: 'rail' };
const RAIL = { ibagu: '#2f6f4c', sasipgyedan: '#59636b' },
  PAINT = ['#8ecbe0', '#f3c969', '#ef9a86', '#a3d3a4', '#f4e8b8', '#e6adbd', '#f7f2e4', '#92b9e0'];
// 이바구길 계단과 엘리베이터 둘레에는 이미 난간이 있다
const NO = { ibagu: (x, z) => z < -68 && z > -92 && x > -20 && x < 54 };
const P0 = 0.32,
  LEDGE = 2.75,
  LOW = 1.72,
  PI2 = Math.PI / 2;
export class Edge {
  constructor(A) {
    const D = A.D,
      C = (this.C = A.opt.hi ? 0.5 : 0.75),
      o = (this.o = D.R + 30),
      n = (this.n = Math.ceil((2 * o) / C) + 1),
      N2 = n * n,
      hill = (this.hill = HILL[D.id]);
    this.A = A;
    // 길 한가운데를 따라 촘촘히 찍은 점. 높이는 앞뒤로 고르게 다듬는다
    const S = [];
    for (const [, w, , f] of D.ways) {
      const P = [[f[0], f[1]]];
      for (let i = 2; i < f.length; i += 2) {
        const a = f[i - 2],
          b = f[i - 1],
          m = Math.max(1, Math.ceil(Math.hypot(f[i] - a, f[i + 1] - b) / C));
        for (let k = 1; k <= m; k++) P.push([lerp(a, f[i], k / m), lerp(b, f[i + 1], k / m)]);
      }
      let H = hill ? P.map(p => A.T0(p[0], p[1])) : null;
      if (H)
        for (let q = 0; q < 2; q++)
          H = H.map((_, i) => {
            const r = Math.min(5, i, H.length - 1 - i);
            let a = 0;
            for (let j = -r; j <= r; j++) a += H[i + j];
            return a / (2 * r + 1);
          });
      P.forEach((p, i) => S.push({ x: p[0], z: p[1], hw: w / 2, h: H?.[i] }));
    }
    const mx = (this.mx = new Float32Array(N2)),
      lay = (L, ext, cw) => {
        const d0 = new Float32Array(N2).fill(9),
          h0 = hill && new Float32Array(N2),
          W = hill && new Float32Array(N2);
        for (const p of L) {
          const r = p.hw + ext,
            r2 = r * r,
            i0 = Math.max(0, Math.ceil((p.x - r + o) / C)),
            i1 = Math.min(n - 1, ((p.x + r + o) / C) | 0),
            j0 = Math.max(0, Math.ceil((p.z - r + o) / C)),
            j1 = Math.min(n - 1, ((p.z + r + o) / C) | 0);
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) {
              const x = i * C - o - p.x,
                z = j * C - o - p.z,
                q = x * x + z * z;
              if (q > r2) continue;
              const k = j * n + i,
                d = Math.sqrt(q) - p.hw;
              if (cw && d < -0.12 && p.hw > mx[k]) mx[k] = p.hw;
              if (d < d0[k]) {
                d0[k] = d;
                if (cw) cw[k] = p.hw;
              }
              if (W) {
                let w = 1 - q / r2;
                w *= w;
                w *= w;
                W[k] += w;
                h0[k] += w * p.h;
              }
            }
        }
        if (W) for (let k = 0; k < N2; k++) if (W[k]) h0[k] /= W[k];
        return [d0, h0];
      };
    const cw = (this.cw = new Float32Array(N2)),
      [c1, h1] = lay(S, hill ? 2.6 : 0.9, cw);
    this.c1 = c1;
    if (!hill) return;
    // 가게 앞은 길과 같은 높이로 이어 붙인다
    const L = [];
    for (const s of D.s.slice(0, A.opt.hi ? 999 : 168)) {
      const nx = Math.sin(s[2]),
        nz = Math.cos(s[2]),
        X = s[0] + nx,
        Z = s[1] + nz;
      let b = null,
        bd = 1e9;
      for (const p of S) {
        const dx = p.x - X,
          dz = p.z - Z;
        if (dx * nx + dz * nz < -0.4) continue;
        const d = Math.hypot(dx, dz) - p.hw;
        if (d < bd) {
          bd = d;
          b = p;
        }
      }
      if (!b) continue;
      const e = Math.max(0, bd),
        h = clamp(A.T0(X, Z), b.h - 0.3 * e, b.h + 0.3 * e),
        w = s[3] / 2;
      for (let u = -w; u <= w + 0.01; u += Math.max(0.4, w / Math.ceil(w / 0.5)))
        for (const v of [0.45, 1.15]) L.push({ x: s[0] + nz * u + nx * v, z: s[1] - nx * u + nz * v, hw: 0.75, h });
      const l = Math.hypot(b.x - X, b.z - Z);
      if (e > 0.9 && e < 14)
        for (let t = 0.6; t < l; t += 0.5)
          L.push({ x: lerp(X, b.x, t / l), z: lerp(Z, b.z, t / l), hw: 1, h: lerp(h, b.h, Math.min(1, t / (e + 1))) });
    }
    const [c2, h2] = lay(L, 2.6);
    this.c2 = c2;
    const cd = (this.cd = new Float32Array(N2)),
      ch = (this.ch = new Float32Array(N2));
    for (let k = 0; k < N2; k++) {
      cd[k] = Math.min(c1[k], c2[k]);
      ch[k] = c1[k] > 8 ? h2[k] : c2[k] > 8 ? h1[k] : lerp(h2[k], h1[k], sstep(1.3, 0, c1[k]));
    }
  }
  g(F, x, z) {
    const n = this.n,
      fx = clamp((x + this.o) / this.C, 0, n - 1.001),
      fz = clamp((z + this.o) / this.C, 0, n - 1.001),
      i = fx | 0,
      j = fz | 0,
      a = fx - i,
      b = fz - j,
      k = j * n + i;
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + n] * (1 - a) + F[k + n + 1] * a) * b;
  }
  // 더 넓은 길 안에 들어와 있는지. 겹친 길 조각은 그리지 않는다
  under(x, z, hw) {
    const n = this.n,
      k = clamp(Math.round((z + this.o) / this.C), 0, n - 1) * n + clamp(Math.round((x + this.o) / this.C), 0, n - 1);
    return this.cw[k] > hw + 0.05 && this.c1[k] < -0.3;
  }
  // 더 넓은 길에 덮인 자리면 그만큼 낮춘다. 좁은 길이 넓은 길 위로 비어져 나오지 않는다
  sink(x, z, hw) {
    const n = this.n,
      k = clamp(Math.round((z + this.o) / this.C), 0, n - 1) * n + clamp(Math.round((x + this.o) / this.C), 0, n - 1);
    return this.mx[k] > hw + 0.05 ? (this.hill ? 0.06 : 0.03) : 0;
  }
  // 걸어 다니는 높이
  h(x, z, t) {
    const d = this.g(this.cd, x, z);
    if (this.sy && d > P0) {
      const n = this.n,
        fx = clamp((x + this.o) / this.C, 0, n - 1.001),
        fz = clamp((z + this.o) / this.C, 0, n - 1.001);
      if (this.cov[(fz | 0) * n + (fx | 0)]) return this.g(this.sy, x, z);
    }
    if (d > 0.68) return t;
    const h = this.g(this.ch, x, z);
    return d < P0 ? h : lerp(h, t, (d - P0) / (0.68 - P0));
  }
  // 땅 그물의 높이. 길 밑은 길보다 조금 낮게 깔고, 길 바로 바깥은 비탈이 길 위로 비어져 나오지 않게 누른다
  y(x, z, t) {
    const d = this.g(this.cd, x, z);
    if (d > LOW) return t;
    const h = this.g(this.ch, x, z),
      a = this.g(this.c1, x, z);
    if (this.g(this.c2, x, z) <= 0.5) return h - (a < 0.2 ? 0.07 : 0);
    if (a <= -0.6) return h - 0.07;
    if (a <= P0) return Math.min(t, h) - 0.07;
    return d <= P0 ? h : Math.min(t, h - 0.07);
  }
  // 비탈 골목 땅. 길 둘레만 잘게 나눈다
  mesh(c) {
    const A = this.A,
      { N, st } = A.D,
      o = this.o,
      k = A.opt.hi ? 5 : 4,
      M = (N - 1) * k + 1,
      q = st / k,
      id = new Int32Array(M * M).fill(-1),
      p = [],
      col = [],
      I = [];
    const v = (i, j) => {
      const m = j * M + i;
      if (id[m] >= 0) return id[m];
      const x = i * q - o,
        z = j * q - o,
        a = Math.min(N - 2, (i / k) | 0),
        b = Math.min(N - 2, (j / k) | 0),
        u = i / k - a,
        w = j / k - b,
        s = b * N + a;
      p.push(x, this.y(x, z, A.T0(x, z) - 0.02), z);
      for (let e = 0; e < 3; e++)
        col.push(lerp(lerp(c[s * 3 + e], c[s * 3 + 3 + e], u), lerp(c[(s + N) * 3 + e], c[(s + N) * 3 + 3 + e], u), w));
      return (id[m] = p.length / 3 - 1);
    };
    for (let b = 0; b < N - 1; b++)
      for (let a = 0; a < N - 1; a++) {
        let f = false;
        for (let j = -1; j <= k + 1 && !f; j++)
          for (let i = -1; i <= k + 1; i++)
            if (this.g(this.cd, (a * k + i) * q - o, (b * k + j) * q - o) < LOW + 0.2) {
              f = true;
              break;
            }
        const s = f ? 1 : k;
        for (let j = 0; j < k; j += s)
          for (let i = 0; i < k; i += s) {
            const x = a * k + i,
              z = b * k + j,
              A0 = v(x, z),
              B = v(x, z + s),
              E = v(x + s, z),
              F = v(x + s, z + s);
            I.push(A0, B, E, B, F, E);
          }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  // 거리 그림에서 등고선을 뽑아 일정한 간격의 점으로 바꾼다. 법선은 길 바깥쪽
  line(F, lv, step = 1) {
    const n = this.n,
      C = this.C,
      o = this.o,
      K = new Map(),
      X = new Map(),
      pt = (i, j, v) => {
        const a = j * n + i,
          k = a * 2 + v;
        if (!K.has(k)) {
          const p = F[a] - lv,
            q = F[v ? a + n : a + 1] - lv,
            t = p / (p - q);
          K.set(k, [(i + (v ? 0 : t)) * C - o, (j + (v ? t : 0)) * C - o]);
        }
        return k;
      },
      T = [
        [],
        [[3, 0]],
        [[0, 1]],
        [[3, 1]],
        [[1, 2]],
        [
          [3, 0],
          [1, 2],
        ],
        [[0, 2]],
        [[3, 2]],
        [[2, 3]],
        [[2, 0]],
        [
          [0, 1],
          [2, 3],
        ],
        [[2, 1]],
        [[1, 3]],
        [[1, 0]],
        [[0, 3]],
        [],
      ];
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const k = j * n + i,
          c = (F[k] < lv ? 1 : 0) | (F[k + 1] < lv ? 2 : 0) | (F[k + n + 1] < lv ? 4 : 0) | (F[k + n] < lv ? 8 : 0);
        if (!c || c == 15) continue;
        const e = q => (q == 0 ? pt(i, j, 0) : q == 1 ? pt(i + 1, j, 1) : q == 2 ? pt(i, j + 1, 0) : pt(i, j, 1));
        for (const [a, b] of T[c]) X.set(e(a), e(b));
      }
    const to = new Set(X.values()),
      out = [],
      run = a => {
        const L = [],
          s = a;
        let loop = false;
        while (a != null && X.has(a)) {
          L.push(K.get(a));
          const b = X.get(a);
          X.delete(a);
          a = b;
          if (a == s) {
            loop = true;
            break;
          }
        }
        if (!loop && a != null) L.push(K.get(a));
        if (L.length < 4) return;
        if (loop) L.push(L[0]);
        const Q = L.map((p, i) => {
          const a = L[i - 1] || (loop ? L[L.length - 2] : p),
            b = L[i + 1] || (loop ? L[1] : p);
          return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
        });
        let l = 0;
        const D = [0];
        for (let i = 1; i < Q.length; i++) D.push((l += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])));
        if (l < 2.5) return;
        const m = Math.max(3, Math.round(l / step)),
          R = [];
        let i = 1;
        for (let k = 0; k <= m; k++) {
          const s = (l * k) / m;
          while (i < Q.length - 1 && D[i] < s) i++;
          const t = (s - D[i - 1]) / (D[i] - D[i - 1] || 1);
          R.push([lerp(Q[i - 1][0], Q[i][0], t), lerp(Q[i - 1][1], Q[i][1], t), 0, 0, s]);
        }
        for (let k = 0; k <= m; k++) {
          const a = R[k - 1] || (loop ? R[m - 1] : R[k]),
            b = R[k + 1] || (loop ? R[1] : R[k]),
            x = b[0] - a[0],
            z = b[1] - a[1],
            d = Math.hypot(x, z) || 1;
          R[k][2] = -z / d;
          R[k][3] = x / d;
        }
        R.loop = loop;
        out.push(R);
      };
    for (const a of [...X.keys()]) if (!to.has(a)) run(a);
    for (const a of [...X.keys()]) if (X.has(a)) run(a);
    return out;
  }
  // 길섶 배수로. 넓은 길에는 경계석
  gutter() {
    const A = this.A,
      R = A.D.R + 20,
      B = new Buf();
    for (const L of this.line(this.c1, 0, 1.1))
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1],
          b = L[i],
          mx = (a[0] + b[0]) / 2,
          mz = (a[1] + b[1]) / 2;
        if (Math.hypot(mx, mz) > R || A.hit(mx + a[2] * 0.17, mz + a[3] * 0.17)) continue;
        const hw = this.g(this.cw, mx - a[2] * 0.3, mz - a[3] * 0.3),
          k = Math.abs(hw - 1.2) < 0.05 ? 5 : hw >= 3.9 ? 4 : 3,
          q = (p, d) => [p[0] + p[2] * d, A.T(p[0] - p[2] * 0.1, p[1] - p[3] * 0.1) + 0.031, p[1] + p[3] * d],
          w = k == 4 ? 0.2 : 0.34;
        B.quad(
          q(a, -0.02),
          q(b, -0.02),
          q(b, w),
          q(a, w),
          [0, 1, 0],
          [a[4], 0, k],
          [b[4], 0, k],
          [b[4], 1, k],
          [a[4], 1, k],
          '#ffffff',
        );
      }
    const m = mat();
    m.polygonOffset = true;
    m.polygonOffsetFactor = -3;
    m.polygonOffsetUnits = -6;
    const o = B.mesh(A.ao(m));
    o.receiveShadow = true;
    A.scene.add(o);
  }
  // 비탈 흙 색
  tc(x, z) {
    const { N, st } = this.A.D,
      c = this.A.cT,
      u = clamp((x + this.o) / st, 0, N - 1.001),
      v = clamp((z + this.o) / st, 0, N - 1.001),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = (j * N + i) * 3,
      q = (j * N + N + i) * 3;
    return [0, 1, 2].map(e => lerp(lerp(c[k + e], c[k + 3 + e], a), lerp(c[q + e], c[q + 3 + e], a), b));
  }
  // 축대와 담, 길섶 비탈
  walls() {
    const A = this.A,
      D = A.D,
      N = A.folk.nav,
      R = D.R + 24,
      Z = CLR[D.id],
      B = new Buf(),
      G = new Buf(),
      rl = new Geo(),
      r = rng(D.s.length * 31 + 7),
      sty = this.hill;
    this.S = new Map();
    this.fish = [];
    const skirt = [];
    // 사람이 드나드는 틈
    const gap = [[A.gate[0], A.gate[2], A.D.id == 'huinnyeoul' ? 1.5 : 2.9]],
      cut = (x0, z0, x1, z1) => {
        const l = Math.hypot(x1 - x0, z1 - z0),
          m = Math.ceil(l / 0.6);
        for (let k = 0; k <= m; k++) {
          const x = lerp(x0, x1, k / m),
            z = lerp(z0, z1, k / m);
          if (this.g(this.cd, x, z) > P0 - 0.15) gap.push([x, z, 1.35]);
        }
      };
    cut(...D.spawn, A.gate[0], A.gate[2]);
    N.n.forEach((q, i) => {
      for (const [j] of q.e) if (j > i) cut(q.x, q.z, N.n[j].x, N.n[j].z);
    });
    for (const s of A.all) if (s.nd >= 0) cut(s.fx, s.fz, N.n[s.nd].x, N.n[s.nd].z);
    const gh = new Map(),
      K = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4);
    for (const g of gap)
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const k = K(g[0] + i * 4, g[1] + j * 4);
          gh.get(k)?.push(g) || gh.set(k, [g]);
        }
    const open = (x, z) =>
      gh.get(K(x, z))?.some(g => Math.hypot(g[0] - x, g[1] - z) < g[2]) ||
      (Z && Math.hypot(x - Z[0], z - Z[1]) < Z[2]) ||
      NO[D.id]?.(x, z);
    for (const L of this.line(this.cd, P0)) {
      const m = L.length,
        q = L.map(([x, z, nx, nz, s]) => {
          const h = this.g(this.ch, x - nx * 0.3, z - nz * 0.3),
            X = x + nx * LEDGE,
            Q = z + nz * LEDGE,
            b = A.hit(x, z) ? 2 : A.hit(x + nx * 0.3, z + nz * 0.3) ? 1 : 0;
          return {
            x,
            z,
            nx,
            nz,
            s,
            h,
            d: A.T0(x + nx * 0.9, z + nz * 0.9) - h,
            X,
            Z: Q,
            H: b ? h : A.T(X, Q),
            c: this.tc(X, Q),
            b,
            o: open(x, z) || Math.hypot(x, z) > R,
          };
        });
      const d = q.map((p, i) => (q[Math.max(0, i - 1)].d + p.d + q[Math.min(m - 1, i + 1)].d) / 3);
      q.forEach((p, i) => {
        p.d = d[i];
        p.t = p.b || p.o ? 0 : p.d > 0.38 ? 1 : p.d < -0.5 ? 2 : 0;
      });
      // 짧게 끊긴 담은 걷고, 담 사이의 짧은 틈은 잇는다
      const runs = () => {
        const O = [];
        for (let i = 0, j; i < m; i = j) {
          for (j = i + 1; j < m && q[j].t == q[i].t;) j++;
          O.push([i, j, q[i].t]);
        }
        return O;
      };
      for (const [i, j, t] of runs())
        if (!t && j - i < 3 && i && j < m && q[i - 1].t == q[j].t && !q.slice(i, j).some(p => p.o || p.b))
          for (let k = i; k < j; k++) q[k].t = q[j].t;
      for (const [i, j, t] of runs()) if (t && j - i < 4) for (let k = i; k < j; k++) q[k].t = 0;
      let c = PAINT[(r() * 8) | 0],
        cn = 9 + r() * 7;
      for (let i = 0; i < m - 1; i++) {
        const a = q[i],
          b = q[i + 1];
        if (a.b == 2 && b.b == 2) continue;
        const t = a.t && a.t == b.t ? a.t : 0,
          w = (p, e, y) => [p.x + p.nx * e, y, p.z + p.nz * e],
          ta = Math.max(0.3, a.d + 0.14),
          tb = Math.max(0.3, b.d + 0.14),
          ni = [-a.nx, 0, -a.nz],
          no = [a.nx, 0, a.nz],
          up = [0, 1, 0];
        if ((cn -= 1) < 0) {
          c = PAINT[(r() * 8) | 0];
          cn = 9 + r() * 7;
        }
        if (t == 1) {
          const k = sty == 'white' ? 1 : 0,
            cc = sty == 'white' ? '#f3f1ea' : sty == 'paint' ? '#b4b0a4' : '#a7a59c',
            e = '#d8d4c8';
          B.quad(
            w(a, 0, a.h - 0.25),
            w(b, 0, b.h - 0.25),
            w(b, 0, b.h + tb),
            w(a, 0, a.h + ta),
            ni,
            [a.s, -0.25, k],
            [b.s, -0.25, k],
            [b.s, tb, k],
            [a.s, ta, k],
            cc,
          );
          B.quad(
            w(a, -0.05, a.h + ta - 0.09),
            w(b, -0.05, b.h + tb - 0.09),
            w(b, -0.05, b.h + tb),
            w(a, -0.05, a.h + ta),
            ni,
            [a.s, 9, 2],
            [b.s, 9, 2],
            [b.s, 9, 2],
            [a.s, 9, 2],
            e,
          );
          B.quad(
            w(a, -0.05, a.h + ta),
            w(b, -0.05, b.h + tb),
            w(b, 0.24, b.h + tb),
            w(a, 0.24, a.h + ta),
            up,
            [a.s, 9, 2],
            [b.s, 9, 2],
            [b.s, 9, 2],
            [a.s, 9, 2],
            e,
          );
          G.gq(w(a, 0.22, a.h + ta - 0.02), w(b, 0.22, b.h + tb - 0.02), [b.X, b.H, b.Z], [a.X, a.H, a.Z], a.c, b.c);
          this.seg(a, b, Math.min(a.h + ta, b.h + tb));
          if (sty == 'paint' && ta > 0.8 && r() < 0.07) this.fish.push([a, a.h + ta * 0.55]);
        } else if (t == 2) {
          const ya = Math.min(A.T0(a.x + a.nx * 0.4, a.z + a.nz * 0.4), a.h) - 0.7,
            yb = Math.min(A.T0(b.x + b.nx * 0.4, b.z + b.nz * 0.4), b.h) - 0.7,
            rail = sty == 'rail',
            H = rail ? 0.2 : 0.8,
            k = sty == 'white' ? 1 : 2,
            cc = sty == 'white' ? '#f6f4ee' : rail ? '#b9b6ab' : c,
            e = sty == 'paint' ? '#efe9da' : '#dedacd';
          B.quad(
            w(a, 0, a.h - 0.1),
            w(b, 0, b.h - 0.1),
            w(b, 0, b.h + H),
            w(a, 0, a.h + H),
            ni,
            [a.s, -0.1, k],
            [b.s, -0.1, k],
            [b.s, H, k],
            [a.s, H, k],
            cc,
          );
          B.quad(
            w(b, 0.25, yb),
            w(a, 0.25, ya),
            w(a, 0.25, a.h + H),
            w(b, 0.25, b.h + H),
            no,
            [b.s, yb - b.h, 0],
            [a.s, ya - a.h, 0],
            [a.s, H, 0],
            [b.s, H, 0],
            sty == 'white' ? '#c9c5b8' : '#aaa79c',
          );
          B.quad(
            w(a, -0.03, a.h + H),
            w(b, -0.03, b.h + H),
            w(b, 0.29, b.h + H),
            w(a, 0.29, a.h + H),
            up,
            [a.s, 9, 2],
            [b.s, 9, 2],
            [b.s, 9, 2],
            [a.s, 9, 2],
            e,
          );
          B.quad(
            w(a, -0.03, a.h + H - 0.07),
            w(b, -0.03, b.h + H - 0.07),
            w(b, -0.03, b.h + H),
            w(a, -0.03, a.h + H),
            ni,
            [a.s, 9, 2],
            [b.s, 9, 2],
            [b.s, 9, 2],
            [a.s, 9, 2],
            e,
          );
          G.gq(w(a, 0.1, ya), w(b, 0.1, yb), [b.X, b.H, b.Z], [a.X, a.H, a.Z], a.c, b.c);
          if (rail) {
            const V = (p, y) => new THREE.Vector3(p.x + p.nx * 0.12, p.h + y, p.z + p.nz * 0.12),
              q = RAIL[D.id];
            for (const y of [0.98, 0.6]) rl.bar(V(a, y), V(b, y), 0.05, q);
            if (i % 2 == 0) rl.box(0.055, 0.85, 0.055, a.x + a.nx * 0.12, a.h + 0.15, a.z + a.nz * 0.12, q);
          } else if (sty == 'paint' && r() < 0.045) this.fish.push([a, a.h + 0.44]);
          this.seg(a, b, Math.min(a.h, b.h) + 0.8);
        } else {
          G.gq(w(a, -0.03, a.h - 0.004), w(b, -0.03, b.h - 0.004), [b.X, b.H, b.Z], [a.X, a.H, a.Z], a.c, b.c);
          skirt.push(
            [w(a, -0.03, a.h), w(b, -0.03, b.h), [a.X, a.H, a.Z]],
            [w(b, -0.03, b.h), [b.X, b.H, b.Z], [a.X, a.H, a.Z]],
          );
        }
        // 담이 끝나는 자리
        const e = (p, t) => {
          if (t == 2 && sty != 'rail') {
            const y = Math.min(A.T0(p.x + p.nx * 0.4, p.z + p.nz * 0.4), p.h) - 0.6;
            B.box(
              p.x + p.nx * 0.125,
              y,
              p.z + p.nz * 0.125,
              0.36,
              p.h + 0.95 - y,
              Math.atan2(p.nx, p.nz),
              sty == 'white' ? '#f6f4ee' : '#efe9da',
              p.h - y,
            );
          } else if (t == 1) {
            const h = Math.max(0.3, p.d + 0.14);
            B.tri(
              w(p, 0, p.h - 0.25),
              w(p, 0, p.h + h),
              [p.X, p.H, p.Z],
              [0, -0.25, 0],
              [0, h, 0],
              [LEDGE, p.H - p.h, 0],
              '#aaa79c',
            );
          }
        };
        if (t != a.t && a.t) e(a, a.t);
        if (t != b.t && b.t) e(b, b.t);
      }
    }
    this.lay(skirt);
    if (G.p.length) A.scene.add(Object.assign(new THREE.Mesh(G.geo(), A.mT), { receiveShadow: true }));
    if (B.p.length) {
      const o = B.mesh(A.ao(mat()));
      A.vm.push([o, o.material, veil(A.ao(mat()), 0.45)]);
      o.castShadow = o.receiveShadow = true;
      A.scene.add(o);
    }
    // 감천 담벼락의 물고기 길잡이
    for (const [p, y] of this.fish) {
      const a = Math.atan2(-p.nx, -p.nz),
        c = ['#e2604a', '#3f8fc4', '#f0b63c', '#5aa86a', '#d77fa0', '#f4efe2'][(r() * 6) | 0],
        L = new Geo(),
        f = r() < 0.5 ? 1 : -1;
      L.ball(0.27, 0, 0, 0, c, 0.52, 1, 0.16, 12)
        .cone(0.17, 0.24, -0.36 * f, -0.12, 0, c, 3, 0, 0, f > 0 ? -PI2 : PI2)
        .ball(0.035, 0.15 * f, 0.04, 0.05, '#1f2a30', 1, 1, 0.6, 6);
      for (let i = 0; i < 3; i++) L.box(0.025, 0.15, 0.012, (-0.02 - i * 0.085) * f, -0.075, 0.045, '#ffffff');
      rl.put(L, p.x - p.nx * 0.05, y, p.z - p.nz * 0.05, a);
    }
    if (rl.p.length) A.scene.add(rl.mesh(matC));
    this.bush(open);
  }
  // 담 없이 이어 붙인 길섶은 보이는 비탈을 그대로 밟게 한다. 세모마다 격자 점 높이를 적어 둔다
  lay(T) {
    const n = this.n,
      C = this.C,
      o = this.o,
      F = new Float32Array(n * n).fill(-1e9),
      cov = new Uint8Array(n * n);
    for (const [a, b, c] of T) {
      const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(D) < 1e-6) continue;
      const X = [a[0], b[0], c[0]],
        Z = [a[2], b[2], c[2]];
      for (
        let j = Math.max(0, Math.ceil((Math.min(...Z) + o) / C));
        j <= Math.min(n - 1, (Math.max(...Z) + o) / C);
        j++
      )
        for (
          let i = Math.max(0, Math.ceil((Math.min(...X) + o) / C));
          i <= Math.min(n - 1, (Math.max(...X) + o) / C);
          i++
        ) {
          const x = i * C - o,
            z = j * C - o,
            u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D,
            v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D,
            w = 1 - u - v;
          if (u < -0.02 || v < -0.02 || w < -0.02) continue;
          const k = j * n + i;
          F[k] = Math.max(F[k], u * a[1] + v * b[1] + w * c[1]);
        }
    }
    const S = new Float32Array(n * n),
      t = k => {
        const x = (k % n) * C - o,
          z = ((k / n) | 0) * C - o,
          T0 = this.A.T0(x, z);
        return F[k] > -1e8 ? Math.max(F[k], this.y(x, z, T0 - 0.02)) : this.h(x, z, T0);
      },
      done = new Uint8Array(n * n);
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const k = j * n + i,
          q = [k, k + 1, k + n, k + n + 1];
        if (!q.some(e => F[e] > -1e8)) continue;
        cov[k] = 1;
        for (const e of q)
          if (!done[e]) {
            done[e] = 1;
            S[e] = t(e);
          }
      }
    this.cov = cov;
    this.sy = S;
  }
  // 비탈에 덤불과 바위
  bush(open) {
    const A = this.A,
      D = A.D,
      r = rng(D.s.length * 53 + 11),
      n = A.opt.hi ? 620 : 200,
      G = [],
      o = D.R + 14,
      c = new THREE.Color();
    for (let i = 0; i < n * 14 && G.length < n; i++) {
      const x = (r() * 2 - 1) * o,
        z = (r() * 2 - 1) * o;
      if (Math.hypot(x, z) > o || this.g(this.cd, x, z) < LEDGE + 0.4) continue;
      const y = A.T0(x, z),
        s = Math.hypot(A.T0(x + 1.5, z) - A.T0(x - 1.5, z), A.T0(x, z + 1.5) - A.T0(x, z - 1.5)) / 3;
      if (
        s < 0.26 ||
        y + D.base < 1 ||
        [
          [0, 0],
          [1.1, 0],
          [-1.1, 0],
          [0, 1.1],
          [0, -1.1],
        ].some(q => A.hit(x + q[0], z + q[1]))
      )
        continue;
      const k = 2 + ((r() * 3) | 0);
      for (let j = 0; j < k && G.length < n; j++) {
        const a = r() * 6.283,
          d = j ? 0.5 + r() * 0.7 : 0,
          X = x + Math.cos(a) * d,
          Z = z + Math.sin(a) * d;
        G.push([X, A.T0(X, Z), Z, 0.32 + r() * 0.5, r(), r() * 6.283]);
      }
    }
    if (!G.length) return;
    const M = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 1),
        patch(new THREE.MeshLambertMaterial({ flatShading: true }), {
          key: 'bush',
          fc: 'diffuseColor.rgb*=.86+.28*vn(gl_FragCoord.xy*.02);',
        }),
        G.length,
      ),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      p = new THREE.Vector3(),
      s = new THREE.Vector3(),
      P = ['#6f8450', '#5c7646', '#83904f', '#94935a', '#4f6b45'];
    G.forEach((g, i) => {
      const k = g[4] < 0.1,
        w = g[3] * (k ? 0.8 : 1);
      m.compose(
        p.set(g[0], g[1] + w * (k ? 0.12 : 0.34), g[2]),
        q.setFromEuler(e.set(0, g[5], 0)),
        s.set(w * (k ? 1.25 : 1.1), w * (k ? 0.62 : 0.78 + 0.3 * g[4]), w),
      );
      M.setMatrixAt(i, m);
      M.setColorAt(i, c.set(k ? '#8f8c82' : P[((g[4] * 50) % 5) | 0]));
    });
    M.castShadow = M.receiveShadow = true;
    M.frustumCulled = false;
    A.scene.add(M);
  }
  seg(a, b, y) {
    const s = [a.x + a.nx * 0.12, a.z + a.nz * 0.12, b.x + b.nx * 0.12, b.z + b.nz * 0.12, y],
      k0 = this.k(Math.min(s[0], s[2]) - 1),
      k1 = this.k(Math.max(s[0], s[2]) + 1),
      l0 = this.k(Math.min(s[1], s[3]) - 1),
      l1 = this.k(Math.max(s[1], s[3]) + 1);
    for (let i = k0; i <= k1; i++)
      for (let j = l0; j <= l1; j++) {
        const k = i * 4096 + j;
        this.S.get(k)?.push(s) || this.S.set(k, [s]);
      }
  }
  k(v) {
    return Math.floor(v / 4);
  }
  // 담에 부딪힌다. 뛰어서 담보다 높이 오르면 넘어간다
  // 두 자리를 바로 이었을 때 담이나 축대에 막히는지
  cross(ax, az, bx, bz) {
    if (!this.S) return false;
    const dx = bx - ax,
      dz = bz - az,
      l = Math.hypot(dx, dz) || 1,
      n = Math.ceil(l / 0.3);
    for (let i = 1; i < n; i++) {
      const d = (l * i) / n;
      if (d < 0.45) continue;
      const x = ax + (dx * i) / n,
        z = az + (dz * i) / n,
        L = this.S.get(this.k(x) * 4096 + this.k(z));
      if (!L) continue;
      const y = this.A.T(x, z);
      for (const s of L) {
        if (y > s[4] - 0.32) continue;
        const ex = s[2] - s[0],
          ez = s[3] - s[1],
          t = clamp(((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        if (Math.hypot(x - s[0] - ex * t, z - s[1] - ez * t) < 0.34) return true;
      }
    }
    return false;
  }
  // 두 점 사이 눈길이 담에 가리는지
  block(a, b) {
    if (!this.S) return false;
    const l = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(l / 0.25);
    for (let i = 1; i <= n; i++) {
      const k = i / n,
        x = lerp(a.x, b.x, k),
        y = lerp(a.y, b.y, k),
        z = lerp(a.z, b.z, k),
        L = this.S.get(this.k(x) * 4096 + this.k(z));
      if (L)
        for (const s of L) {
          if (y > s[4] + 0.12) continue;
          const u = s[2] - s[0],
            v = s[3] - s[1],
            t = clamp(((x - s[0]) * u + (z - s[1]) * v) / (u * u + v * v || 1), 0, 1);
          if (Math.hypot(x - s[0] - u * t, z - s[1] - v * t) < 0.3) return true;
        }
    }
    return false;
  }
  wall(x, z, r) {
    for (const s of this.S?.get(this.k(x) * 4096 + this.k(z)) || []) {
      const u = s[2] - s[0],
        v = s[3] - s[1],
        t = clamp(((x - s[0]) * u + (z - s[1]) * v) / (u * u + v * v || 1), 0, 1);
      if (Math.hypot(x - s[0] - u * t, z - s[1] - v * t) < r) return true;
    }
    return false;
  }
  hit(p, r, y) {
    const L = this.S?.get(this.k(p.x) * 4096 + this.k(p.z));
    if (!L) return;
    r += 0.12;
    for (const s of L) {
      if (y > s[4] - 0.32) continue;
      const dx = s[2] - s[0],
        dz = s[3] - s[1],
        t = clamp(((p.x - s[0]) * dx + (p.z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        x = p.x - s[0] - dx * t,
        z = p.z - s[1] - dz * t,
        d = Math.hypot(x, z);
      if (d < r && d > 1e-4) {
        p.x += (x / d) * (r - d);
        p.z += (z / d) * (r - d);
      }
    }
  }
}
// 네모와 세모를 모아 한 덩어리로 만든다. w는 [길이, 높이, 무늬]
class Buf {
  constructor() {
    this.p = [];
    this.nn = [];
    this.w = [];
    this.c = [];
    this.q = new THREE.Color();
  }
  v(p, n, w, c) {
    this.p.push(...p);
    this.nn.push(...n);
    this.w.push(...w);
    this.c.push(c.r, c.g, c.b);
  }
  nor(a, b, c) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      u = c[0] - a[0],
      v = c[1] - a[1],
      w = c[2] - a[2],
      n = [y * w - z * v, z * u - x * w, x * v - y * u],
      l = Math.hypot(...n) || 1,
      s = n[1] < 0 ? -1 : 1;
    return n.map(e => (e / l) * s);
  }
  // 겉이 n 쪽을 보게 감는 방향을 맞춘다
  back(a, b, d, n) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      u = d[0] - a[0],
      v = d[1] - a[1],
      w = d[2] - a[2];
    return (y * w - z * v) * n[0] + (z * u - x * w) * n[1] + (x * v - y * u) * n[2] < 0;
  }
  quad(a, b, c, d, n, wa, wb, wc, wd, col) {
    const q = this.q.set(col);
    for (const [p, w] of this.back(a, b, d, n)
      ? [
          [a, wa],
          [d, wd],
          [b, wb],
          [b, wb],
          [d, wd],
          [c, wc],
        ]
      : [
          [a, wa],
          [b, wb],
          [d, wd],
          [b, wb],
          [c, wc],
          [d, wd],
        ])
      this.v(p, n, w, q);
  }
  // 땅과 같은 재질로 잇는 비탈. 색은 자리마다 땅에서 가져온다
  gq(a, b, c, d, ca, cb) {
    const n = this.nor(a, b, d),
      k = this.back(a, b, d, n),
      A = [a, ca],
      B = [b, cb],
      C = [c, cb],
      D = [d, ca];
    for (const [p, q] of k ? [A, D, B, B, D, C] : [A, B, D, B, C, D]) {
      this.p.push(...p);
      this.nn.push(...n);
      this.c.push(...q);
    }
  }
  tri(a, b, c, wa, wb, wc, col) {
    const q = this.q.set(col),
      n = this.nor(a, b, c);
    this.v(a, n, wa, q);
    this.v(b, n, wb, q);
    this.v(c, n, wc, q);
  }
  // 담 끝에 세우는 네모 기둥
  box(x, y, z, s, h, a, col, v0) {
    const c = Math.cos(a),
      n = Math.sin(a),
      k = s / 2,
      W = (u, v, e) => [x + u * c + v * n, y + e, z - u * n + v * c],
      P = [
        [-k, k],
        [k, k],
        [k, -k],
        [-k, -k],
      ];
    P.forEach((p, i) => {
      const q = P[(i + 1) % 4],
        N = [(p[0] + q[0]) / 2 / k, (p[1] + q[1]) / 2 / k];
      this.quad(
        W(...p, 0),
        W(...q, 0),
        W(...q, h),
        W(...p, h),
        [N[0] * c + N[1] * n, 0, -N[0] * n + N[1] * c],
        [0, -v0, 2],
        [s, -v0, 2],
        [s, h - v0, 2],
        [0, h - v0, 2],
        col,
      );
    });
    this.quad(
      W(...P[0], h),
      W(...P[1], h),
      W(...P[2], h),
      W(...P[3], h),
      [0, 1, 0],
      [0, 9, 2],
      [s, 9, 2],
      [s, 9, 2],
      [0, 9, 2],
      col,
    );
  }
  geo() {
    const g = new THREE.BufferGeometry(),
      A = (k, a) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    A('position', this.p);
    A('normal', this.nn);
    A('color', this.c);
    if (this.w.length) A('aW', this.w);
    return g;
  }
  mesh(m) {
    return new THREE.Mesh(this.geo(), m);
  }
}
// 무늬: 0 견치석, 1 물결 그린 흰 담, 2 민무늬, 3 배수로, 4 경계석, 5 시멘트
const mat = () =>
  patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'ew',
    vh: 'attribute vec3 aW;varying vec3 vE,vW;',
    vb: 'vE=aW;vW=position;',
    fh:
      'varying vec3 vE,vW;' +
      AO +
      'float bx(float a,float b,float v,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}',
    fc: `float u=vE.x,v=vE.y,k=vE.z,wd=fwidth(u)+.004,wv=fwidth(v)+.004,nr=clamp(1.2-wd*9.,0.,1.);vec3 b=diffuseColor.rgb;
  if(k<.5){vec2 q=mat2(.7071,.7071,-.7071,.7071)*vec2(u,v)/.4,f=abs(fract(q)-.5);float j=smoothstep(.39,.47,max(f.x,f.y));b*=mix(1.,.82+.34*h21(floor(q)),nr);b=mix(b,b*.58,j*nr*.85);b*=.9+.2*vn(vec2(u,v)*1.7);b*=1.-.25*smoothstep(.4,-.1,v)*vn(vec2(u*2.,3.));}
  else if(k<1.5){float w=.055*sin(u*1.05)+.025*sin(u*2.3+1.);float s=bx(.30,.40,v+w,wv)+bx(.47,.50,v+w*1.2,wv);b=mix(b,vec3(.22,.50,.74),clamp(s,0.,1.)*.86);b*=.93+.1*vn(vec2(u*.8,v*1.6));b*=1.-.2*smoothstep(.22,-.05,v)*(.4+.6*vn(vec2(u*3.,2.)));}
  else if(k<2.5){b*=.93+.11*vn(vec2(u*.9,v*1.7));b*=1.-.22*smoothstep(.2,-.05,v)*(.4+.6*vn(vec2(u*3.,2.)));}
  else if(k<3.5){float m=mod(u,8.4);vec3 c=vec3(.47,.462,.45)*(.94+.1*h21(vec2(floor(u/.55),2.)));c=mix(c,c*.66,(1.-smoothstep(.02,.02+wd,abs(fract(u/.55+.5)-.5)*.55))*nr);c=mix(c,c*.62,bx(.4,.6,v,.03)*bx(.2,.34,mod(u,.55),wd)*nr*.7);if(m<1.1){float e=abs(fract(u*15.)-.5);c=mix(vec3(.30,.31,.32),vec3(.10,.105,.11),smoothstep(.2,.3,e)*bx(.12,.88,v,.03)*nr+.35*(1.-nr));c=mix(c,vec3(.42,.43,.43),1.-bx(.03,1.07,m,wd));}b=c*(1.-.45*smoothstep(.84,1.,v))*(1.-.3*smoothstep(.12,.0,v));}
  else if(k<4.5){b=vec3(.55,.545,.525)*(.94+.1*h21(vec2(floor(u),5.)));b=mix(b,b*.6,(1.-smoothstep(.015,.015+wd,abs(fract(u+.5)-.5)))*nr);b*=1.-.3*smoothstep(.1,.0,v);}
  else b=vec3(.56,.55,.52)*(.9+.16*vn(vW.xz*3.));
  if(k>2.5)b*=gao(vW.xz);diffuseColor.rgb=b;`,
  });
