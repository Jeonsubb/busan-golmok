import * as THREE from 'three';
import { gates } from './gate.js';
import { clamp, lerp, rng, Geo, patch, U, matV, matC, cut, CUT, WV, veil, sstep, AO, angd } from './util.js';
import { Chara } from './chara.js';
import { Folk } from './folk.js';
import { props } from './props.js';
import { Cats } from './cat.js';
import { Night, CLR, FIX } from './night.js';
import { Foot } from './foot.js';
import { Edge } from './edge.js';
import { lamps, banner, code, front, over } from './hs.js';
export const KIND = { food: '밥집', cafe: '카페·간식', shop: '가게', craft: '작업실' };
const SIGN = [
  ['#f7f4ea', '#1f2a30'],
  ['#1c3a52', '#f7f1df'],
  ['#a92f25', '#fff3d2'],
  ['#2b2622', '#f2dba8'],
  ['#f0c040', '#2a2018'],
  ['#23573f', '#f7f3e4'],
  ['#6d4630', '#fbeed2'],
  ['#f7f4ea', '#b02e24'],
  ['#e9e2d0', '#23573f'],
  ['#d9642e', '#fffaf0'],
  ['#f7f4ea', '#1c4f7c'],
];
const FONT = ['"Do Hyeon"', '"Jua"', '"Black Han Sans"', '"Song Myung"', '"Nanum Pen Script"'];
const WALL = {
  cafe: ['#d9d0c0', '#b3694d', '#a45a43', '#e9e3d5', '#c7bfae', '#8f9795', '#d3c2a4'],
  hill: ['#7cc4e0', '#f7c25e', '#f08f78', '#93d09a', '#f8e7a6', '#e8a3bb', '#faf4e6', '#7fb0e2', '#f2a955', '#b9e0d6'],
  sea: ['#fbfaf5', '#f4f1e8', '#fdfdfa', '#e6eef0', '#f7f2e2', '#dfe9ec'],
  market: ['#d8cfbd', '#c0b6a2', '#e4ddcd', '#b9785c', '#a9b2b2', '#cdbf9f'],
};
// 유리 지붕. 주인공보다 앞에 있는 유리는 걷어 내서 시야를 막지 않는다
const glz = () => {
  const m = patch(
      new THREE.MeshBasicMaterial({
        color: '#dfeaf0',
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      {
        key: 'glz',
        vh: 'varying float vGd;',
        vb: 'vGd=length((modelViewMatrix*vec4(position,1.)).xyz);',
        fh: 'uniform float uCd;varying float vGd;',
        fc: 'diffuseColor.a*=smoothstep(uCd,uCd*1.9,vGd);if(diffuseColor.a<.004)discard;',
      },
    ),
    f = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    f(s);
    s.uniforms.uCd = CUT.uCd;
  };
  return m;
};
// 간판에는 지점 이름을 빼고 가게 이름만 쓴다. 카드에는 전체 이름이 나온다
const SHORT = n =>
  n.replace(/(?:부산)?(?:서면전포|전포|해리단길|부산대역|부평|책방골목|망미지|망미|동광동40계단|우동)점$/, '') || n;
export class Alley {
  // hs: 행사 주소로 들어왔을 때의 행사
  constructor(D, opt, hs) {
    FIX[D.id]?.(D);
    this.D = D;
    this.opt = opt;
    this.hs = hs;
    this.kind = 'alley';
    this.scene = new THREE.Scene();
    this.scale = 1.7;
    this.water = -D.base;
    this.tick = [];
    this.lit = 0;
    this.r = rng(D.id.length * 77 + D.s.length);
    const sp = D.spawn;
    D.s.sort((a, b) => Math.hypot(a[0] - sp[0], a[1] - sp[1]) - Math.hypot(b[0] - sp[0], b[1] - sp[1]));
    if (hs) front(D.s, hs, opt.hi ? 999 : 168);
    this.E = new Edge(this);
    // 간판을 뺀 가게는 이름 없는 자리로 남아 있다. 난수 순서가 그대로라 옆집과 골목 모양이 바뀌지 않는다
    this.all = D.s
      .slice(0, opt.hi ? 999 : 168)
      .map((s, i) => ({
        i,
        x: s[0],
        z: s[1],
        a: s[2],
        w: s[3],
        n: s[4],
        k: s[5],
        s: s[6],
        ad: s[7],
        lit: 0,
        on: false,
        y: this.T(s[0], s[1]),
        fx: s[0] + Math.sin(s[2]) * 1.3,
        fz: s[1] + Math.cos(s[2]) * 1.3,
      }));
    this.slots = this.all.filter(s => s.n);
    if (hs) for (const s of this.slots) s.hs = hs.c.has(code(s.n, s.ad));
    this.cir = [];
    this.uD = { value: 0 };
    this.P = D.b.map(b => {
      const p = b[1],
        n = p.length / 2;
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9,
        g = 0,
        lo = 1e9,
        hi = -1e9;
      for (let i = 0; i < n; i++) {
        const x = p[i * 2],
          z = p[i * 2 + 1],
          y = this.T(x, z);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
        g += y / n;
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      return { p, n, x0, x1, z0, z1, g, lo, hi, top: lerp(g, hi, 0.5) + b[0] * 3 + 0.5, lv: b[0] };
    });
    this.hash = new Map();
    this.P.forEach(b => {
      for (let i = Math.floor((b.x0 - 1) / 8); i <= Math.floor((b.x1 + 1) / 8); i++)
        for (let j = Math.floor((b.z0 - 1) / 8); j <= Math.floor((b.z1 + 1) / 8); j++) {
          const k = i * 999 + j;
          this.hash.get(k)?.push(b) || this.hash.set(k, [b]);
        }
    });
    this.shade();
    this.seat();
    this.terrain();
    this.paths();
    this.houses();
    this.fronts();
    this.signs();
    this.poles = [];
    this.street();
    this.people();
    this.E.gutter();
    if (this.E.hill) this.E.walls();
    this.props = props(this, (x, y, z) => new THREE.Vector3(x, y, z));
    {
      const F = new Foot(this, Math.max(1, this.props.length));
      for (const p of this.props)
        if (!p.f) F.add(p.x + Math.sin(p.a) * 0.36, p.z + Math.cos(p.a) * 0.36, p.w * 1.35, 0.7, p.a, 0.62);
      F.done();
    }
    if (hs && !over(hs)) {
      lamps(this);
      banner(this);
    }
    this.foot = new Foot(this, opt.hi ? 110 : 56);
    this.lights = [...Array(opt.hi ? 7 : 3)].map(() => {
      const l = new THREE.PointLight('#ffc983', 0, 13, 1.6);
      this.scene.add(l);
      return l;
    });
  }
  T(x, z) {
    const t = this.T0(x, z);
    return this.E.hill ? this.E.h(x, z, t) : t;
  }
  T0(x, z) {
    const D = this.D,
      o = D.R + 30,
      fx = clamp((x + o) / D.st, 0, D.N - 1.001),
      fz = clamp((z + o) / D.st, 0, D.N - 1.001),
      i = fx | 0,
      j = fz | 0,
      a = fx - i,
      b = fz - j,
      k = j * D.N + i,
      h = D.h,
      A = h[k],
      B = h[k + D.N],
      C = h[k + 1],
      E = h[k + D.N + 1];
    return a + b <= 1 ? A + a * (C - A) + b * (B - A) : E + (1 - a) * (B - E) + (1 - b) * (C - E);
  }
  ground(x, z) {
    return this.T(x, z) + 0.05;
  }
  near(x, z) {
    return this.hash.get(Math.floor(x / 8) * 999 + Math.floor(z / 8));
  }
  hit(x, z) {
    const a = this.near(x, z);
    if (a)
      for (const b of a) {
        if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
        if (pip(b, x, z)) return b;
      }
    return null;
  }
  collide(p, r, y = p.y) {
    const l = Math.hypot(p.x, p.z),
      m = this.D.R - 10;
    if (l > m) {
      p.x *= m / l;
      p.z *= m / l;
    }
    for (const c of this.cir) {
      const dx = p.x - c[0],
        dz = p.z - c[1],
        d = Math.hypot(dx, dz),
        q = c[2] + r;
      if (d < q) {
        p.x = c[0] + (d ? dx / d : 1) * q;
        p.z = c[1] + (d ? dz / d : 0) * q;
      }
    }
    const a = this.near(p.x, p.z);
    if (a)
      for (let n = 0; n < 2; n++)
        for (const b of a) {
          if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
          let bd = 1e9,
            bx = 0,
            bz = 0;
          for (let i = 0; i < b.n; i++) {
            const j = (i + 1) % b.n,
              ax = b.p[i * 2],
              az = b.p[i * 2 + 1],
              dx = b.p[j * 2] - ax,
              dz = b.p[j * 2 + 1] - az,
              t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1),
              qx = ax + dx * t,
              qz = az + dz * t,
              d = Math.hypot(p.x - qx, p.z - qz);
            if (d < bd) {
              bd = d;
              bx = qx;
              bz = qz;
            }
          }
          const ins = pip(b, p.x, p.z);
          if (ins || bd < r) {
            const dx = ((p.x - bx) / (bd || 1)) * (ins ? -1 : 1),
              dz = ((p.z - bz) / (bd || 1)) * (ins ? -1 : 1);
            p.x = bx + dx * r;
            p.z = bz + dz * r;
          }
        }
    this.E.hit(p, r, y);
  }
  clear(a, b) {
    for (let i = 1; i <= 12; i++) {
      const k = i / 12,
        x = lerp(a.x, b.x, k),
        y = lerp(a.y, b.y, k),
        z = lerp(a.z, b.z, k);
      if (y < this.T(x, z) + 0.3) return Math.max(0.1, (i - 1) / 12);
      const q = this.hit(x, z);
      if (q && q.top > y) return Math.max(0.1, (i - 1) / 12);
    }
    return 1;
  }
  // 카메라용. 주인공 머리 a에서 카메라 b까지 벽과 담에 처음 걸리는 데를 정확히 잰다. 모서리에 반쯤 가리는 것도 걸린 것으로 친다
  // cw에 그 벽을 남긴다: [주인공에서 벽에 내린 점, 길 쪽 방향]. 땅에 걸렸으면 비운다
  // cg는 그 벽을 비워도 뒤의 땅이 더 높아 mn 안에서 다시 가리는지 (비탈의 축대)
  view(a, b, mn = 3.1) {
    const ux = b.x - a.x,
      uz = b.z - a.z,
      L = Math.hypot(ux, uz) || 1,
      d = Math.hypot(L, b.y - a.y),
      E = this.E,
      P = new Set(),
      Q = new Set(),
      n = Math.ceil(L / 2) + 1;
    let m = 1;
    this.cw = null;
    this.cg = 0;
    for (let i = 0; i <= n; i++) {
      const x = a.x + (ux * i) / n,
        z = a.z + (uz * i) / n;
      for (const h of this.near(x, z) || []) P.add(h);
      if (E.S) for (const s of E.S.get(E.k(x) * 4096 + E.k(z)) || []) Q.add(s);
    }
    const X = (ax, az, bx, bz, top) => {
      const ex = bx - ax,
        ez = bz - az,
        D = ux * ez - uz * ex;
      if (Math.abs(D) < 1e-6) return;
      for (const o of [0, 0.24, -0.24]) {
        const wx = ax - a.x + (uz / L) * o,
          wz = az - a.z - (ux / L) * o,
          t = (wx * ez - wz * ex) / D,
          s = (wx * uz - wz * ux) / D;
        if (t < 0.001 || t >= m || s < 0 || s > 1 || lerp(a.y, b.y, t) > top) continue;
        const l = Math.hypot(ex, ez) || 1,
          h = ((a.x - ax) * ez - (a.z - az) * ex) / l,
          g = h < 0 ? -1 : 1,
          nx = (ez / l) * g,
          nz = (-ex / l) * g;
        m = t;
        this.cw = [a.x - nx * Math.abs(h), a.z - nz * Math.abs(h), nx, nz];
      }
    };
    for (const h of P)
      for (let i = 0; i < h.n; i++) {
        const j = (i + 1) % h.n;
        X(h.p[i * 2], h.p[i * 2 + 1], h.p[j * 2], h.p[j * 2 + 1], h.top);
      }
    for (const s of Q) X(s[0], s[1], s[2], s[3], s[4] + 0.12);
    const lo = k => lerp(a.y, b.y, k) < this.T(lerp(a.x, b.x, k), lerp(a.z, b.z, k)) + 0.3;
    for (let i = 1; i <= 12 && i / 12 < m; i++)
      if (lo(i / 12)) {
        let p = (i - 1) / 12,
          q = i / 12;
        for (let j = 0; j < 5; j++) {
          const c = (p + q) / 2;
          lo(c) ? (q = c) : (p = c);
        }
        this.cw = null;
        return Math.max(0.1, p);
      }
    if (m < 1 && this.cw)
      for (let i = 1; i <= 6; i++) {
        const k = lerp(m, Math.min(1, mn / d), i / 6);
        if (k > m && lo(k)) {
          this.cg = 1;
          break;
        }
      }
    return m < 1 ? Math.max(0.1, m - 0.3 / d) : 1;
  }
  // 벽을 비울 때만 비울 수 있는 재질로 바꿔 끼운다. 늘 끼워 두면 느려진다
  veil(on) {
    if (this.vo !== on) {
      this.vo = on;
      for (const [o, a, b] of this.vm) o.material = on ? b : a;
    }
  }
  shade() {
    const D = this.D,
      o = D.R + 30,
      n = this.opt.hi ? 1024 : 512,
      k = n / (2 * o),
      c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    for (const b of this.P) {
      x.beginPath();
      for (let i = 0; i < b.n; i++) x.lineTo((b.p[i * 2] + o) * k, (b.p[i * 2 + 1] + o) * k);
      x.fill();
    }
    const im = x.getImageData(0, 0, n, n).data;
    let a = new Float32Array(n * n),
      t = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) a[i] = im[i * 4 + 3];
    const blur = r => {
      for (const [s, u] of [
        [1, n],
        [n, 1],
      ]) {
        for (let j = 0; j < n; j++) {
          let v = 0;
          for (let i = -r; i < n; i++) {
            if (i + r < n) v += a[j * u + (i + r) * s];
            if (i - r - 1 >= 0) v -= a[j * u + (i - r - 1) * s];
            if (i >= 0) t[j * u + i * s] = v / (2 * r + 1);
          }
        }
        [a, t] = [t, a];
      }
    };
    const r = Math.max(1, Math.round(0.75 * k));
    blur(r);
    blur(r);
    const q = Uint8Array.from(a),
      m = (this.tA = new THREE.DataTexture(q, n, n, THREE.RedFormat));
    m.magFilter = m.minFilter = THREE.LinearFilter;
    m.needsUpdate = true;
    const H = new Uint16Array(D.N * D.N);
    for (let i = 0; i < H.length; i++) H[i] = THREE.DataUtils.toHalfFloat(D.h[i]);
    const g = (this.tH = new THREE.DataTexture(H, D.N, D.N, THREE.RedFormat, THREE.HalfFloatType));
    g.magFilter = g.minFilter = THREE.LinearFilter;
    g.needsUpdate = true;
    this.uA = {
      uAO: { value: m },
      uHt: { value: g },
      uAp: { value: new THREE.Vector4(o, 1 / (2 * o), 1 / D.st, 1 / D.N) },
    };
  }
  ao(m) {
    const f = m.onBeforeCompile;
    m.onBeforeCompile = s => {
      f(s);
      Object.assign(s.uniforms, this.uA);
    };
    return m;
  }
  terrain() {
    const { N, st, R, h } = this.D,
      o = R + 30;
    let g = new THREE.PlaneGeometry((N - 1) * st, (N - 1) * st, N - 1, N - 1);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      c = (this.cT = new Float32Array(N * N * 3)),
      I = [],
      b = new THREE.Color({ cafe: '#aaa79e', market: '#a8a59c', hill: '#a5a392', sea: '#a9a894' }[this.D.th]),
      gr = new THREE.Color('#6f8f58'),
      sd = new THREE.Color('#8b8577'),
      q = new THREE.Color();
    for (let i = 0; i < N * N; i++) {
      p.setY(i, h[i] - 0.02);
      const x = i % N,
        z = (i / N) | 0,
        s = Math.hypot(
          (h[z * N + Math.min(x + 1, N - 1)] - h[z * N + Math.max(x - 1, 0)]) / (2 * st),
          (h[Math.min(z + 1, N - 1) * N + x] - h[Math.max(z - 1, 0) * N + x]) / (2 * st),
        );
      q.copy(b).lerp(
        gr,
        this.D.th == 'hill'
          ? sstep(0.75, 1.2, s) * 0.7
          : this.D.th == 'sea'
            ? sstep(0.35, 0.6, s)
            : sstep(0.4, 0.7, s) * 0.6,
      );
      if (h[i] + this.D.base < 3) q.lerp(sd, 0.8);
      c.set([q.r, q.g, q.b], i * 3);
    }
    for (let j = 0; j < N - 1; j++)
      for (let i = 0; i < N - 1; i++) {
        const a = j * N + i;
        I.push(a, a + N, a + 1, a + N, a + N + 1, a + 1);
      }
    g.setIndex(I);
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (this.E.hill) {
      g.dispose();
      g = this.E.mesh(c);
    }
    const m = (this.mT = this.ao(
      patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
        key: 'ag',
        vh: 'varying vec3 vW;',
        vb: 'vW=position;',
        fh: 'varying vec3 vW;' + AO,
        fc: 'diffuseColor.rgb*=.88+.2*vn(vW.xz*1.6)*vn(vW.xz*.23+4.)+.05*vn(vW.xz*9.);diffuseColor.rgb*=gao(vW.xz);',
      }),
    ));
    const M = new THREE.Mesh(g, m);
    M.receiveShadow = true;
    this.scene.add(M);
  }
  paths() {
    const A = [],
      w = this.D.ways;
    for (const [h, wd, nm, f] of w) {
      let P = [],
        L = 0;
      for (let i = 0; i < f.length; i += 2) {
        const q = [f[i], f[i + 1]];
        if (i) {
          const o = P[P.length - 1],
            d = Math.hypot(q[0] - o[0], q[1] - o[1]),
            m = Math.ceil(d / 1.2);
          for (let k = 1; k <= m; k++) P.push([lerp(o[0], q[0], k / m), lerp(o[1], q[1], k / m)]);
        } else P.push(q);
      }
      const ty = h == 'steps' ? 2 : wd >= 8 ? 0 : wd >= 4.5 ? 1 : 3,
        hw = wd / 2,
        yo = 0.02 + wd * 0.001;
      const nrm = i => {
        const a = P[Math.max(0, i - 1)],
          b = P[Math.min(P.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1;
        return [-dz / l, dx / l];
      };
      const sn = this.E.hill ? Math.max(3, Math.ceil(wd / 1.2)) : 3;
      let pr = null;
      P.forEach((p, i) => {
        if (i) L += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
        const n = nrm(i),
          S = [...Array(sn + 1)].map((_, k) => {
            const s = (k / sn) * 2 - 1,
              x = p[0] + n[0] * hw * s,
              z = p[1] + n[1] * hw * s;
            return [x, this.T(x, z) + yo - this.E.sink(x, z, hw), z, s * hw, L, ty];
          }),
          un =
            this.E.under(p[0] + n[0] * hw, p[1] + n[1] * hw, hw) &&
            this.E.under(p[0] - n[0] * hw, p[1] - n[1] * hw, hw);
        S.un = un;
        if (pr && !(un && pr.un))
          for (let k = 0; k < sn; k++)
            for (const q of [pr[k], pr[k + 1], S[k], pr[k + 1], S[k + 1], S[k]]) A.push(...q);
        pr = S;
      });
      for (const p of [P[0], P[P.length - 1]])
        if (!this.E.under(p[0], p[1], hw))
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * 6.2832,
              b = ((i + 1) / 12) * 6.2832,
              pt = (x, z) => [x, this.T(x, z) + yo - 0.004 - this.E.sink(x, z, hw), z, 5, x + z, ty == 2 ? 3 : ty];
            A.push(
              ...pt(p[0], p[1]),
              ...pt(p[0] + Math.cos(b) * hw, p[1] + Math.sin(b) * hw),
              ...pt(p[0] + Math.cos(a) * hw, p[1] + Math.sin(a) * hw),
            );
          }
    }
    const n = A.length / 6,
      p = new Float32Array(n * 3),
      r = new Float32Array(n * 3),
      nn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        p[i * 3 + k] = A[i * 6 + k];
        r[i * 3 + k] = A[i * 6 + 3 + k];
      }
      nn[i * 3 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
    const m = patch(
      new THREE.MeshLambertMaterial({
        color: '#ffffff',
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
      {
        key: 'ap',
        vh: 'attribute vec3 aR;varying vec3 vR,vW;',
        vb: 'vR=aR;vW=position;',
        fh: 'varying vec3 vR,vW;' + AO,
        fc: `float t=vR.z;float w=length(fwidth(vW.xz));vec3 c;if(t<.5){c=vec3(.33,.34,.35);float l=1.-smoothstep(.07,.1+w,abs(vR.x));c=mix(c,vec3(.78,.6,.2),l*step(0.01,abs(vR.x)+fract(vR.y)));}else if(t<1.5){c=vec3(.50,.485,.47);float e=smoothstep(.0,.1,abs(vR.x)-1.);vec2 q=fract(vW.xz*.23+vn(vW.xz*.15));c*=1.-.1*smoothstep(.62,.66,vn(vW.xz*.42+7.));vec2 mq=vec2(vR.x-.6,(fract(vR.y/19.)-.5)*19.);float md=length(mq),mn=clamp(1.2-w*14.,0.,1.);vec2 mg=abs(fract(mq*mat2(.707,-.707,.707,.707)*8.)-.5);vec3 mc=vec3(.35,.35,.36)*(1.+.28*mn*smoothstep(.2,.3,max(mg.x,mg.y))*step(md,.33));mc*=1.+.34*(smoothstep(.335-w,.335+w,md)-smoothstep(.385-w,.385+w,md));mc*=1.-.4*smoothstep(.4-w,.41,md);c=mix(c,mc,smoothstep(.43+w,.42,md));}
      else if(t<2.5){float f=fract(vR.y/.42);c=mix(vec3(.62,.60,.55),vec3(.36,.35,.33),smoothstep(.0,.12,f)*(1.-smoothstep(.12,.3,f)));c*=.9+.12*step(.5,f);}
      else{vec2 q=vec2(vW.x,vW.z*2.);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=abs(fract(q*1.6)-.5);float j=smoothstep(.44,.49,max(f.x,f.y))*clamp(1.-w*4.,0.,1.);c=mix(vec3(.60,.52,.45),vec3(.50,.47,.44),h21(floor(q*1.6)));c*=1.-j*.28;}
      c*=1.02+.12*vn(vW.xz*2.3)+.07*vn(vW.xz*17.);diffuseColor.rgb*=c*gao(vW.xz);`,
      },
    );
    this.ao(m);
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    this.scene.add(o);
  }
  houses() {
    const pos = [],
      nor = [],
      col = [],
      aW = [],
      aB = [],
      r = this.r,
      pal = WALL[this.D.th],
      c = new THREE.Color(),
      rf = new THREE.Color(),
      prop = new Geo(),
      { R } = this.D;
    const extra = [],
      sp0 = this.D.spawn;
    for (let i = 0; i < 220; i++) {
      const a = r() * 6.283,
        d = R + 4 + r() * 22,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        y = this.T(x, z);
      if (
        y + this.D.base < 2 ||
        (this.D.th == 'sea' && y < this.T(...sp0) - 3) ||
        (this.D.id == 'haeridan' && offRail(x, z) < 17)
      )
        continue;
      const s = 4 + r() * 3,
        t = r() * 1.5,
        q = [];
      for (let k = 0; k < 4; k++) {
        const e = t + k * 1.5708;
        q.push(x + Math.cos(e) * s, z + Math.sin(e) * s);
      }
      extra.push({
        p: q,
        n: 4,
        g: y,
        lo: y - 2,
        hi: y,
        top: y + (this.D.th == 'hill' || this.D.th == 'sea' ? 4 + r() * 4 : 7 + r() * 16),
        lv: 4,
      });
    }
    const push = (a, b, e, cc, n, W, B) => {
      pos.push(...a, ...b, ...e);
      for (let i = 0; i < 3; i++) {
        nor.push(...n);
        col.push(cc.r, cc.g, cc.b);
        aB.push(...B);
      }
      aW.push(...W);
    };
    for (const b of [...this.P, ...extra]) {
      const sd = r();
      c.set(pal[(r() * pal.length) | 0]).multiplyScalar(0.93 + r() * 0.1);
      const rr = r();
      rf.set(
        this.D.th == 'sea'
          ? ['#4d86a8', '#5f8d74', '#a3a39b'][(rr * 3) | 0]
          : rr < 0.5
            ? '#4f8a63'
            : rr < 0.62
              ? '#b0583c'
              : rr < 0.7
                ? '#4a7fa8'
                : '#94938c',
      );
      const { p, n } = b;
      let ar = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        ar += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
      }
      const o = ar > 0 ? 1 : -1,
        y0 = b.lo - 1.2,
        y1 = b.top,
        gy = lerp(b.g, b.hi, 0.5),
        B = [(y1 - 0.5 - gy) / 3, sd, gy];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          ax = p[i * 2],
          az = p[i * 2 + 1],
          bx = p[j * 2],
          bz = p[j * 2 + 1],
          L = Math.hypot(bx - ax, bz - az);
        if (L < 0.05) continue;
        const N = [((bz - az) / L) * o, 0, (-(bx - ax) / L) * o],
          A0 = [ax, y0, az],
          A1 = [ax, y1, az],
          B0 = [bx, y0, bz],
          B1 = [bx, y1, bz],
          w = (u, y) => [u, y - gy, L];
        push(A0, B0, A1, c, N, [...w(0, y0), ...w(L, y0), ...w(0, y1)], B);
        push(B0, B1, A1, c, N, [...w(L, y0), ...w(L, y1), ...w(0, y1)], B);
        if (L > 3.4 && b.lv > 1 && r() < 0.3) {
          const t = 0.25 + r() * 0.5,
            h = gy + 3 * (1 + ((r() * (b.lv - 1)) | 0)) + 0.5;
          if (h < y1 - 1)
            prop
              .box(
                0.8,
                0.62,
                0.36,
                lerp(ax, bx, t) + N[0] * 0.22,
                h,
                lerp(az, bz, t) + N[2] * 0.22,
                '#d9dbd8',
                Math.atan2(N[0], N[2]),
              )
              .cyl(
                0.23,
                0.04,
                lerp(ax, bx, t) + N[0] * 0.42,
                h + 0.31,
                lerp(az, bz, t) + N[2] * 0.42,
                '#6d7577',
                10,
                0.23,
                Math.atan2(N[0], N[2]),
                Math.PI / 2,
              );
        }
      }
      const sh = [];
      for (let i = 0; i < n; i++) sh.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
      let tr = [];
      try {
        tr = THREE.ShapeUtils.triangulateShape(sh, []);
      } catch {}
      for (const t of tr) {
        const q = t.map(i => [sh[i].x, y1 - 0.45, sh[i].y]);
        push(q[0], q[1], q[2], rf, [0, 1, 0], [0, 0, -1, 0, 0, -1, 0, 0, -1], B);
      }
      if (b.x0 != null && (b.x1 - b.x0) * (b.z1 - b.z0) > 30) {
        let cx = 0,
          cz = 0;
        for (let i = 0; i < n; i++) {
          cx += p[i * 2] / n;
          cz += p[i * 2 + 1] / n;
        }
        if (sd < 0.55 && pip(b, cx, cz))
          prop
            .cyl(0.75, 1.15, cx, y1 + 0.05, cz, sd < 0.42 ? '#2f77b8' : '#e0b23c', 12, 0.7)
            .cyl(0.3, 0.15, cx, y1 + 1.2, cz, '#25639c', 10)
            .box(1.2, 0.5, 1.2, cx, y1 - 0.45, cz, '#8a8a84');
        if (sd > 0.35 && pip(b, cx + 1.8, cz + 1))
          prop
            .box(2, 2, 1.8, cx + 1.8, y1 - 0.45, cz + 1, '#cfc9bb')
            .box(2.2, 0.12, 2, cx + 1.8, y1 + 1.55, cz + 1, '#6a8f76');
      }
    }
    const g = new THREE.BufferGeometry(),
      A = (k, a) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    A('position', pos);
    A('normal', nor);
    A('color', col);
    A('aW', aW);
    A('aB', aB);
    const sea = this.D.th == 'sea',
      m = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
        key: sea ? 'ahs' : 'ah',
        vh: 'attribute vec3 aW,aB;varying vec3 vA,vB,vP;',
        vb: 'vA=aW;vB=aB;vP=position;',
        fh:
          AO +
          'uniform float uDn;varying vec3 vA,vB,vP;float bx(float a,float b,float v,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}',
        fc: `float gl=0.;if(vA.z>0.){float L=vA.z,u=vA.x,v=vA.y,sd=vB.y;float wd=max(fwidth(u),fwidth(v))+.004;vec3 b=diffuseColor.rgb;float near=clamp(1.2-wd*9.,0.,1.);
        if(sd<.3){vec2 q=vec2(u*4.2,v*11.);q.x+=step(1.,mod(floor(q.y),2.))*.5;vec2 f=abs(fract(q)-.5);b*=mix(1.,.9+.16*h21(floor(q)),near);b=mix(b,b*1.22,smoothstep(.41,.47,max(f.x,f.y*.82))*near*.6);}else if(sd<.45){vec2 f=abs(fract(vec2(u,v)*3.2)-.5);b*=1.-smoothstep(.44,.48,max(f.x,f.y))*.14*near;}
        b*=.9+.14*vn(vec2(u,v)*.9+sd*30.)-.10*smoothstep(1.,-1.,v)*vn(vec2(u*2.,v));b*=1.-.12*vn(vec2(u*3.,v*.25+sd*9.));
        if(v<0.)b=mix(b,vec3(.55,.54,.50),.75);
        float fl=floor(v/3.),fv=fract(v/3.)*3.,n=max(1.,floor(L/2.7)),fu=fract(u/L*n)*(L/n),cw=L/n;float k=h21(vec2(floor(u/L*n),fl)+sd*91.);
        if(v>0.&&fl<vB.x-.02&&L>1.7){float ww=min(cw*.5,1.5),x=fu-cw*.5;if(fl<.5&&k<.3){float d=bx(-.5,.5,x,wd)*bx(-1.,2.1,fv,wd);b=mix(b,${sea ? 'mix(vec3(.13,.36,.55),vec3(.30,.55,.62),step(.15,k))' : 'mix(vec3(.30,.36,.38),vec3(.42,.28,.2),step(.15,k))'},d);b=mix(b,b*1.4,bx(.3,.36,x,wd)*bx(.9,1.1,fv,wd)*d);}
          else{float o=bx(-ww*.5-.09,ww*.5+.09,x,wd)*bx(.86,2.34,fv,wd),i=bx(-ww*.5,ww*.5,x,wd)*bx(.95,2.25,fv,wd);b=mix(b,${sea ? 'sd<.62?vec3(.17,.42,.62):vec3(.92,.92,.89)' : 'sd<.6?vec3(.92,.92,.89):vec3(.25,.24,.23)'},o);vec3 gs=mix(vec3(.20,.27,.32),vec3(.36,.44,.48),smoothstep(-.6,.9,x*.7+fv-1.6));gs=mix(gs,vec3(.75,.71,.62),step(.72,k)*step(x,(k-.72)*3.));b=mix(b,gs,i);b=mix(b,${sea ? 'sd<.62?vec3(.17,.42,.62):vec3(.92,.92,.89)' : 'sd<.6?vec3(.92,.92,.89):vec3(.25,.24,.23)'},i*(bx(-.03,.03,x,wd)));gl=i*step(1.-(.22+.5*uDn),fract(k*7.3))*(.75+.25*fract(k*13.));b=mix(b,vec3(.6,.59,.56),bx(-ww*.5-.16,ww*.5+.16,x,wd)*bx(.78,.86,fv,wd));
            if(fl<.5&&k>.55)b=mix(b,vec3(.35,.36,.36),i*step(.5,fract(x*7.))*.7*near);}}
        b*=1.-.16*bx(-.04,.05,fv,wd)*step(1.,fl);b*=wao(vP);diffuseColor.rgb=b;}else diffuseColor.rgb*=.85+.2*vn(vP.xz*1.4);`,
        fe: 'totalEmissiveRadiance+=vec3(1.,.76,.44)*gl*(.25+.6*uN);',
      });
    const ob = m.onBeforeCompile,
      wire = s => {
        ob(s);
        s.uniforms.uDn = this.uD;
        Object.assign(s.uniforms, this.uA);
      };
    m.onBeforeCompile = wire;
    const m2 = m.clone();
    m2.onBeforeCompile = wire;
    m2.customProgramCacheKey = m.customProgramCacheKey;
    const o = new THREE.Mesh(g, m);
    (this.vm || (this.vm = [])).push([o, m, veil(m2, 0.3)]);
    o.castShadow = o.receiveShadow = true;
    this.scene.add(o);
    this.scene.add(prop.mesh(matV));
  }
  fronts() {
    const S = this.all,
      n = S.length,
      G = new Geo(),
      no = new Proxy({}, { get: () => () => no }),
      r = this.r;
    const o = (this.glass = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      patch(new THREE.MeshLambertMaterial(), {
        key: 'af',
        vh: 'attribute vec4 aS;varying vec4 vS;varying vec3 vL,vO;',
        vb: 'vS=aS;vL=position;vO=normal;',
        fh: 'varying vec4 vS;varying vec3 vL,vO;float bx(float a,float b,float v,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}',
        fc: `float W=vS.x,sd=vS.z,li=vS.y;float u=(vL.x+.5)*W,v=(vL.y+.5)*2.35;float wd=fwidth(u)+.004;vec3 fr=sd<.33?vec3(.20,.19,.18):sd<.66?vec3(.45,.30,.20):vec3(.86,.85,.80);vec3 c=fr;float gl=0.;if(vO.z>.5){float n=max(2.,floor(W/1.05)),f=fract(u/W*n)*(W/n),cw=W/n,k=floor(u/W*n);bool dr=k==floor(n*.5);float p=bx(.06,cw-.06,f,wd)*(dr?bx(.05,2.12,v,wd):bx(.55,2.2,v,wd));
        vec2 q=vec2(u*1.8,v*2.6);float sh=step(.55,h21(floor(q)+sd*50.))*step(.8,v)*(dr?0.:1.);vec3 inn=mix(vec3(.10,.13,.15),vec3(.18,.21,.23),v*.4);vec3 warm=mix(vec3(.95,.66,.34),vec3(1.,.84,.56),smoothstep(.2,2.,v));warm*=.8+.2*vn(vec2(u*2.,v*2.)+sd*20.);warm=mix(warm,mix(vec3(.55,.25,.15),vec3(.35,.45,.35),h21(floor(q)+3.)),sh*.6*bx(.15,.85,fract(q.x),.1)*bx(.1,.7,fract(q.y),.1));c=mix(fr,mix(inn,warm,li),p);gl=p*li;if(dr)c=mix(c,vec3(.8,.75,.6),bx(cw-.2,cw-.14,f,wd)*bx(.9,1.3,v,wd));float rf=smoothstep(.02,.0,abs(fract((u+v*.6)*.35)-.5)-.06);c+=rf*p*.05*(1.-li);}
      diffuseColor.rgb=c;`,
        fe: 'totalEmissiveRadiance+=c*gl*.3;',
      }),
      Math.max(n, 1),
    ));
    const aS = (this.aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      v = new THREE.Vector3(),
      sc = new THREE.Vector3();
    const AW = [
      ['#c0392b', '#f4efe2'],
      ['#2d6b57', '#f4efe2'],
      ['#2c5a80', '#f4efe2'],
      ['#d99a2b', '#f7ecd0'],
      ['#5a4636', '#d8c7a5'],
      ['#e8e2d2', '#8f8a7e'],
    ];
    for (const s of S) {
      const g = s.n ? G : no;
      q.setFromAxisAngle(up, s.a);
      if (s.pj) {
        const a = Math.sin(s.a),
          b = Math.cos(s.a);
        g.box(
          0.12,
          0.86,
          0.86,
          s.x - (b * s.w) / 2 + a * 0.62,
          s.y + 3.22 + (this.T(s.x + a * 0.6, s.z + b * 0.6) - this.T(s.x, s.z)) * 0,
          s.z + (a * s.w) / 2 + b * 0.62,
          '#39393a',
          s.a,
        );
      }
      const nx = Math.sin(s.a),
        nz = Math.cos(s.a),
        tx = nz,
        tz = -nx,
        at = (a, d) => [s.x + tx * a + nx * d, s.z + tz * a + nz * d];
      s.y = Math.max(this.T(...at(0, 0.3)), this.T(...at(0, 0.9)));
      M.compose(
        v.set(s.x + nx * 0.02, s.y + 1.13, s.z + nz * 0.02),
        q,
        s.n ? sc.set(s.w, 2.35, 0.16) : sc.set(0, 0, 0),
      );
      o.setMatrixAt(s.i, M);
      aS.setXYZW(s.i, s.w, 0, r(), 0);
      g.box(s.w + 0.16, 0.86, 0.12, s.x + nx * 0.1, s.y + 2.36, s.z + nz * 0.1, '#39393a', s.a);
      const e = r();
      if (e < 0.42) {
        s.aw = 1;
        const [a, b] = AW[(r() * AW.length) | 0],
          m = Math.max(4, Math.round(s.w / 0.42)),
          p = s.w / m;
        for (let i = 0; i < m; i++) {
          const [x, z] = at(-s.w / 2 + (i + 0.5) * p, 0.62);
          g.box(p, 0.05, 1.15, x, s.y + 2.12, z, i % 2 ? a : b, s.a, 0.3).box(
            p,
            0.17,
            0.03,
            ...(q => [q[0], s.y + 1.83, q[1]])(at(-s.w / 2 + (i + 0.5) * p, 1.17)),
            i % 2 ? a : b,
            s.a,
          );
        }
      } else if (e < 0.7)
        for (const k of [-0.3, 0.3]) {
          const [x, z] = at(s.w * k, 0.5);
          g.box(0.05, 0.05, 0.7, x, s.y + 3.28, z, '#333', s.a).cone(
            0.16,
            0.16,
            ...(q => [q[0], s.y + 3.12, q[1]])(at(s.w * k, 0.82)),
            '#2b2b2b',
            10,
          );
        }
      const pt = (a, d) => {
        const [x, z] = at(a, d);
        g.cyl(0.17, 0.3, x, this.T(x, z), z, ['#b5623f', '#e8e2d4', '#5b6266'][(r() * 3) | 0], 9, 0.2).ico(
          0.26 + r() * 0.1,
          x,
          this.T(x, z) + 0.5,
          z,
          r() < 0.5 ? '#4c8a4e' : '#6ba257',
          1.1,
          1,
        );
      };
      if (r() < 0.75) pt(-s.w / 2 + 0.2, 0.45);
      if (r() < 0.45) pt(s.w / 2 - 0.2, 0.45);
      const e2 = r(),
        [px, pz] = at(s.w * 0.32, 1),
        py = this.T(px, pz);
      if (s.k == 'cafe' && e2 < 0.7)
        g.cyl(0.34, 0.04, px, py + 0.68, pz, '#f0ebde', 14)
          .cyl(0.03, 0.68, px, py, pz, '#444', 6)
          .cyl(0.17, 0.42, ...(q => [q[0], this.T(...q), q[1]])(at(s.w * 0.32 - 0.6, 1)), '#9a6b45', 9)
          .cyl(0.17, 0.42, ...(q => [q[0], this.T(...q), q[1]])(at(s.w * 0.32 + 0.55, 1)), '#9a6b45', 9);
      else if (s.k == 'food' && e2 < 0.6)
        g.box(0.55, 0.85, 0.05, px, py + 0.03, pz, '#3a2c22', s.a, -0.17)
          .box(0.45, 0.65, 0.055, px, py + 0.13, pz, '#f1ead6', s.a, -0.17)
          .box(0.3, 0.04, 0.06, px, py + 0.6, pz, '#b5382c', s.a, -0.17)
          .box(0.3, 0.03, 0.06, px, py + 0.45, pz, '#555', s.a, -0.17)
          .box(0.3, 0.03, 0.06, px, py + 0.36, pz, '#555', s.a, -0.17);
      else if (s.k == 'shop' && e2 < 0.8) {
        const q = s.s;
        if (/슈퍼|식료품|채소|과일|수산|건어물|곡물/.test(q))
          for (let i = 0; i < 3; i++) {
            const [x, z] = at(-s.w * 0.25 + i * 0.62, 0.72);
            const y = this.T(x, z);
            g.box(0.56, 0.38, 0.5, x, y, z, '#a87c4f', s.a);
            const c = ['#d5453a', '#e6a532', '#6d9d4a', '#e9d9b5', '#7fb1c9', '#c58ab0'][(r() * 6) | 0];
            for (let k = 0; k < 6; k++)
              g.ball(
                0.09,
                x + ((k % 3) - 1) * 0.15 * nz,
                y + 0.42,
                z + (k < 3 ? -0.1 : 0.1) - ((k % 3) - 1) * 0.15 * nx,
                c,
                1,
                1,
                1,
                6,
              );
          }
        else if (/의류|섬유|침구/.test(q)) {
          const [x0, z0] = at(-s.w * 0.25 - 0.1, 0.78),
            [x1, z1] = at(-s.w * 0.25 + 1.3, 0.78),
            y = this.T(x0, z0);
          for (const [x, z] of [
            [x0, z0],
            [x1, z1],
          ]) {
            g.box(0.05, 1.42, 0.05, x, y, z, '#4a4d50', s.a);
            g.box(0.06, 0.04, 0.46, x, y, z, '#4a4d50', s.a);
          }
          g.box(1.46, 0.045, 0.045, (x0 + x1) / 2, y + 1.4, (z0 + z1) / 2, '#4a4d50', s.a);
          const c = ['#b9493f', '#e4ddcb', '#3f5a78', '#d9b45a', '#6f8f6a', '#2f3438', '#d59aa8', '#8a7f73'];
          for (let k = 0; k < 7; k++) {
            const t = (k + 0.8) / 7.6,
              h = 0.62 + r() * 0.3;
            g.box(0.1, h, 0.36, x0 + (x1 - x0) * t, y + 1.36 - h, z0 + (z1 - z0) * t, c[(r() * 8) | 0], s.a);
          }
        } else if (/꽃/.test(q))
          for (let i = 0; i < 4; i++) {
            const [x, z] = at(-s.w * 0.28 + i * 0.42, 0.75),
              y = this.T(x, z);
            g.box(0.26, 0.3, 0.26, x, y, z, '#8d8f8c', s.a);
            const c = ['#e08a9a', '#f0d36a', '#e9e4dc', '#c9574c', '#b48ac2'][(r() * 5) | 0];
            for (let k = 0; k < 5; k++)
              g.ball(0.09, x + (r() - 0.5) * 0.24, y + 0.42 + r() * 0.14, z + (r() - 0.5) * 0.24, c, 1, 1, 1, 6);
          }
        else if (/서점|문구|중고|기념품|예술|주방|장난감/.test(q)) {
          const [x, z] = at(-s.w * 0.2, 0.78),
            y = this.T(x, z);
          g.box(1.25, 0.07, 0.55, x, y + 0.62, z, '#9a7650', s.a);
          g.box(1.05, 0.62, 0.4, x, y, z, '#7b5c3d', s.a);
          const c = ['#b9493f', '#e4ddcb', '#3f5a78', '#d9b45a', '#6f8f6a'];
          for (let i = 0; i < 4; i++) {
            const [u, v] = at(-s.w * 0.2 - 0.42 + i * 0.28, 0.78);
            g.box(0.2, 0.08 + r() * 0.16, 0.28, u, y + 0.69, v, c[(r() * 5) | 0], s.a + (r() - 0.5) * 0.2);
          }
        }
      }
    }
    {
      const m = o.material,
        m2 = m.clone();
      m2.onBeforeCompile = m.onBeforeCompile;
      m2.customProgramCacheKey = m.customProgramCacheKey;
      this.vm.push([o, m, veil(m2, 0.4)]);
    }
    o.geometry.setAttribute('aS', aS);
    o.frustumCulled = false;
    this.scene.add(o);
    this.scene.add(G.mesh(matC));
  }
  signs() {
    const S = this.all,
      CW = 480,
      CH = 96,
      per = 84;
    this.sg = [];
    const r = this.r;
    for (let a = 0; a < S.length; a += per) {
      const L = S.slice(a, a + per),
        cv = document.createElement('canvas');
      cv.width = 1920;
      cv.height = 2048;
      const x = cv.getContext('2d'),
        p = [],
        uv = [],
        nn = [],
        lt = [];
      x.textBaseline = 'middle';
      L.forEach((s, i) => {
        const cx = (i % 4) * CW,
          cy = ((i / 4) | 0) * CH,
          ci = s.k == 'cafe' ? [0, 3, 6, 8, 0][(r() * 5) | 0] : (r() * SIGN.length) | 0,
          [bg, fg] = SIGN[ci],
          f =
            FONT[
              s.k == 'cafe'
                ? [1, 3, 4, 0][(r() * 4) | 0]
                : s.k == 'food'
                  ? [0, 1, 2, 2, 0][(r() * 5) | 0]
                  : (r() * 4) | 0
            ];
        if (!s.n) return;
        x.fillStyle = bg;
        x.fillRect(cx, cy, CW, CH);
        x.fillStyle = fg;
        const asp = s.w / 0.72,
          W = Math.min(384, 96 * asp);
        let fs = f.includes('Pen') ? 84 : 62;
        x.font = `${fs}px ${f}`;
        const sn = SHORT(s.n);
        let tw = x.measureText(sn).width;
        const stretch = 384 / (96 * asp);
        const mx = 384 * 0.88;
        let sx = stretch;
        if (tw * sx > mx) {
          const k = Math.max(0.62, mx / (tw * sx));
          sx *= k;
          if (tw * sx > mx) {
            fs *= mx / (tw * sx);
            x.font = `${fs}px ${f}`;
            tw = x.measureText(sn).width;
          }
        }
        x.save();
        x.textAlign = 'center';
        x.translate(cx + 192, cy + (s.k == 'food' || s.k == 'shop' ? 44 : 50));
        x.scale(sx, 1);
        x.fillText(sn, 0, 0);
        x.restore();
        if (s.k == 'food' || s.k == 'shop') {
          x.save();
          x.globalAlpha = 0.75;
          x.textAlign = 'center';
          x.font = '600 15px Pretendard';
          x.translate(cx + 192, cy + 84);
          x.scale(stretch, 1);
          x.fillText(s.s.replace(' 소매업', '').replace('그 외 기타 ', '').replace('기타 ', ''), 0, 0);
          x.restore();
        }
        x.fillStyle = fg;
        x.fillRect(cx + 384, cy, 96, 96);
        x.fillStyle = bg;
        x.textAlign = 'center';
        const q = s.n.replace(/[^가-힣A-Za-z0-9]/g, '').slice(0, 4) || s.n[0];
        x.font = `${q.length > 2 ? 38 : q.length > 1 ? 42 : 60}px ${f}`;
        if (q.length > 2) {
          x.fillText(q.slice(0, 2), cx + 432, cy + 30);
          x.fillText(q.slice(2), cx + 432, cy + 68);
        } else x.fillText(q, cx + 432, cy + 50);
        const nx = Math.sin(s.a),
          nz = Math.cos(s.a),
          tx = nz,
          tz = -nx,
          quad = (ox, oy, oz, ux, uz, w, h, u0, u1, N) => {
            const P = [
                [-1, 0],
                [1, 0],
                [-1, 1],
                [1, 1],
              ].map(([a, b]) => [ox + (ux * a * w) / 2, oy + b * h, oz + (uz * a * w) / 2]),
              V = [
                [u0, cy + CH - 1],
                [u1, cy + CH - 1],
                [u0, cy + 1],
                [u1, cy + 1],
              ].map(([a, b]) => [a / 1920, 1 - b / 2048]);
            for (const k of [0, 1, 2, 1, 3, 2]) {
              p.push(...P[k]);
              uv.push(...V[k]);
              nn.push(...N);
              lt.push(0);
            }
          };
        s.v0 = lt.length;
        quad(s.x + nx * 0.17, s.y + 2.42, s.z + nz * 0.17, tx, tz, s.w, 0.74, cx + 1, cx + 383, [nx, 0, nz]);
        if (s.pj) {
          const bx = s.x - (tx * s.w) / 2 + nx * 0.62,
            bz = s.z - (tz * s.w) / 2 + nz * 0.62;
          for (const d of [-1, 1])
            quad(bx + tx * 0.07 * d, s.y + 3.25, bz + tz * 0.07 * d, -nx * d, -nz * d, 0.8, 0.8, cx + 385, cx + 479, [
              tx * d,
              0,
              tz * d,
            ]);
        }
        s.v1 = lt.length;
        s.at = this.sg.length;
      });
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const la = new THREE.Float32BufferAttribute(lt, 1);
      g.setAttribute('aL', la);
      const m = cut(
        patch(new THREE.MeshLambertMaterial({ map: t }), {
          key: 'as',
          vh: 'attribute float aL;varying float vK;',
          vb: 'vK=aL;',
          fh: 'varying float vK;',
          fc: 'float gy=dot(diffuseColor.rgb,vec3(.33));vec3 bs=diffuseColor.rgb;diffuseColor.rgb=mix(mix(vec3(gy),bs,.45)*.55,bs,vK);',
          fe: 'totalEmissiveRadiance+=bs*vK*.46;',
        }),
        'as',
      );
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      this.scene.add(o);
      this.sg.push({ la, t });
    }
  }
  // 유리 지붕 아래에 있나. 지붕이 없는 곳이면 null
  under(p) {
    let b = 1e9,
      v = null;
    for (const q of this.vt) {
      const d = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2;
      if (d < b) {
        b = d;
        v = q;
      }
    }
    if (!v || b > (v[3] + 3) ** 2) return null;
    const e = Math.max(0, b - 4);
    return e < v[3] ** 2 && p.y < v[1] + 4.9 + Math.sqrt(v[3] ** 2 - e);
  }
  seat() {
    const D = this.D,
      sp = D.spawn;
    this.main = D.ways.filter(w => w[4] && w[0] != 'primary' && w[0] != 'secondary');
    // 입구 문 자리. 출발점 뒤쪽 길 위에 세우고, 길이 굽으면 그 자리 길 방향에 맞춘다
    const sg = this.main.flatMap(w => {
        const f = w[3],
          o = [];
        for (let i = 2; i < f.length; i += 2) o.push([f[i - 2], f[i - 1], f[i], f[i + 1]]);
        return o;
      }),
      on = (x, z) =>
        sg
          .map(s => {
            const dx = s[2] - s[0],
              dz = s[3] - s[1],
              l = Math.hypot(dx, dz) || 1,
              t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (l * l), 0, 1);
            return [Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z), dx / l, dz / l, s[0] + dx * t, s[1] + dz * t];
          })
          .sort((a, b) => a[0] - b[0])[0] || [9, 0, 1, x, z];
    const w0 = on(...sp),
      d0 = (this.dir = D.sd || [w0[1], w0[2]]),
      gd =
        [9, 10, 11, 12, 13, 8, 7, 6, 5].find(d =>
          [-3, -1.5, 0, 1.5, 3].every(k => !this.hit(sp[0] - d0[0] * d + d0[1] * k, sp[1] - d0[1] * d - d0[0] * k)),
        ) || 9;
    let gx = sp[0] - d0[0] * gd,
      gz = sp[1] - d0[1] * gd,
      gu = d0;
    if (D.gt) [gx, gz, ...gu] = D.gt;
    else {
      const q = on(gx, gz),
        k = q[1] * d0[0] + q[2] * d0[1];
      if (q[0] > 0.2 && q[0] < 3.5 && Math.abs(k) > 0.55) {
        gx = q[3];
        gz = q[4];
        gu = [q[1] * Math.sign(k), q[2] * Math.sign(k)];
      }
    }
    this.gate = [gx, this.T(gx, gz), gz];
    this.gu = gu;
    this.gn = (x, z) => (x - gx) * gu[0] + (z - gz) * gu[1];
    // 문 앞을 가리는 돌출 간판은 달지 않는다
    for (const s of this.all) {
      const a = this.gn(s.x, s.z);
      s.pj = s.w > 2.6 && !(a < 1.5 && a > -13 && Math.abs((s.x - gx) * gu[1] - (s.z - gz) * gu[0]) < 6);
    }
  }
  street() {
    this.vt = [];
    this.cols = [];
    const g = new Geo(),
      D = this.D,
      Z = CLR[D.id],
      inZ = (x, z, k = 0) => Z && Math.hypot(x - Z[0], z - Z[1]) < Z[2] + k,
      wires = [],
      bulbs = [],
      r = this.r,
      sp = D.spawn;
    const main = this.main;
    const walk = (f, step, cb) => {
      let acc = step * 0.5;
      for (let i = 2; i < f.length; i += 2) {
        const ax = f[i - 2],
          az = f[i - 1],
          dx = f[i] - ax,
          dz = f[i + 1] - az,
          l = Math.hypot(dx, dz);
        let d = acc;
        while (d < l) {
          cb(ax + (dx * d) / l, az + (dz * d) / l, dx / l, dz / l);
          d += step;
        }
        acc = d - l;
      }
    };
    const [gx, gy, gz] = this.gate,
      gu = this.gu,
      ga = Math.atan2(-gu[0], -gu[1]),
      gn = this.gn;
    // 전봇대는 가게 앞을 막지 않게 가게와 가게 사이에 세운다
    const front = (a, b) =>
      this.all.some(s => {
        const dx = a - s.x,
          dz = b - s.z,
          n = Math.sin(s.a),
          c = Math.cos(s.a),
          f = dx * n + dz * c;
        return f > -0.4 && f < 4.4 && Math.abs(dx * c - dz * n) < s.w / 2 + 0.15;
      });
    for (const w of main) {
      if ((w[1] >= 4 && w[0] != 'tertiary') || w[1] == 8) {
        let pr = null;
        walk(w[3], 24, (x, z, ux, uz) => {
          let q = null,
            q0 = null;
          for (const o of [0, 1.6, -1.6, 3.2, -3.2, 4.8, -4.8, 6.4, -6.4]) {
            for (const s of [1, -1]) {
              const a = x + ux * o - uz * (w[1] / 2 - 0.1) * s,
                b = z + uz * o + ux * (w[1] / 2 - 0.1) * s;
              if (
                this.hit(a, b) ||
                Math.hypot(a - sp[0], b - sp[1]) <= 7 ||
                (gn(a, b) < 2.6 && gn(a, b) > -13 && Math.hypot(a - gx, b - gz) < 13)
              )
                continue;
              if (!front(a, b)) {
                q = [a, b];
                break;
              }
              q0 = q0 || [a, b];
            }
            if (q) break;
          }
          if (!(q = q || q0) || inZ(...q)) return;
          this.poles.push(q);
          const y = this.T(...q);
          g.cyl(0.15, 8.6, q[0], y - 0.2, q[1], '#8d8b84', 8, 0.11)
            .box(1.7, 0.1, 0.1, q[0], y + 7.8, q[1], '#6d6b66', Math.atan2(ux, uz))
            .box(1.3, 0.1, 0.1, q[0], y + 7.1, q[1], '#6d6b66', Math.atan2(ux, uz))
            .cyl(0.155, 1, q[0], y + 0.4, q[1], '#d9b13b', 8);
          if (r() < 0.4) g.cyl(0.26, 0.8, q[0] + uz * 0.4, y + 6.1, q[1] - ux * 0.4, '#7c8285', 9);
          const c = new THREE.Vector3(q[0], y, q[1]),
            nx = -uz,
            nz = ux;
          if (pr && pr.distanceTo(c) < 34)
            for (const [o, h] of [
              [-0.75, 7.95],
              [0, 7.95],
              [0.75, 7.95],
              [-0.55, 7.25],
              [0.55, 7.25],
              [0.1, 6.4],
            ]) {
              let P = null;
              for (let k = 0; k <= 8; k++) {
                const t = k / 8,
                  v = new THREE.Vector3().lerpVectors(pr, c, t);
                v.x += nx * o;
                v.z += nz * o;
                v.y += h - Math.sin(t * Math.PI) * (0.5 + Math.abs(o) * 0.3);
                if (P) wires.push(P.x, P.y, P.z, v.x, v.y, v.z);
                P = v;
              }
            }
          pr = c;
        });
      }
      if (w[1] <= 6)
        walk(w[3], 8.5, (x, z, ux, uz) => {
          if (Math.hypot(x, z) > D.R - 12 || (gn(x, z) < 3 && Math.hypot(x - gx, z - gz) < 15)) return;
          const hw = w[1] / 2 + 0.7,
            nx = -uz,
            nz = ux,
            y = this.T(x, z) + 4.9;
          let P = null;
          for (let k = 0; k <= 8; k++) {
            const t = (k / 8) * 2 - 1,
              vx = x + nx * hw * t,
              vz = z + nz * hw * t,
              vy = y - (1 - t * t) * 0.55;
            if (P) wires.push(...P, vx, vy, vz);
            P = [vx, vy, vz];
            if (k % 2 == 1 || k == 4) bulbs.push([vx, vy - 0.12, vz, Math.hypot(x - sp[0], z - sp[1])]);
          }
        });
    }
    if (D.th == 'market') {
      const L = main
          .filter(w => w[1] <= 8)
          .map(w => {
            let l = 0;
            for (let i = 2; i < w[3].length; i += 2) l += Math.hypot(w[3][i] - w[3][i - 2], w[3][i + 1] - w[3][i - 1]);
            return [l, w];
          })
          .sort((a, b) => b[0] - a[0])
          .slice(0, 5),
        pp = [],
        pn = [];
      for (const [, w] of L) {
        let pr = null;
        const hw = w[1] / 2 + 0.55;
        walk(w[3], 4, (x, z, ux, uz) => {
          if ((Z?.[3] == 1 && inZ(x, z)) || (gn(x, z) < 0.7 && Math.hypot(x - gx, z - gz) < 17)) {
            pr = null;
            return;
          }
          const y = this.T(x, z),
            nx = -uz,
            nz = ux,
            a = Math.atan2(ux, uz);
          g.tor(hw, 0.07, x, y + 5, z, '#7e8b91', a, 0, 0, Math.PI);
          this.vt.push([x, y, z, hw]);
          const nc = Z?.[3] == 2 && inZ(x, z);
          for (const s of [-1, 1])
            if (!nc && !this.hit(x + nx * hw * s, z + nz * hw * s)) {
              g.cyl(0.07, 5, x + nx * hw * s, y, z + nz * hw * s, '#7e8b91', 6);
              this.cols.push([x + nx * hw * s, z + nz * hw * s, 0.07]);
            }
          const c = [];
          for (let k = 0; k <= 8; k++) {
            const t = (k / 8) * Math.PI;
            c.push([x + nx * Math.cos(t) * hw, y + 5 + Math.sin(t) * hw, z + nz * Math.cos(t) * hw]);
          }
          const nr = pr && Math.hypot(pr[4][0] - c[4][0], pr[4][2] - c[4][2]) < 5;
          if (nr)
            for (const k of [0, 8]) g.bar(new THREE.Vector3(...pr[k]), new THREE.Vector3(...c[k]), 0.11, '#7e8b91');
          if (nr)
            for (let k = 0; k < 8; k++)
              for (const q of [pr[k], pr[k + 1], c[k], pr[k + 1], c[k + 1], c[k]]) {
                pp.push(...q);
                pn.push(0, 1, 0);
              }
          pr = c;
        });
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3));
      this.scene.add(new THREE.Mesh(q, glz()));
    }
    // 골목 입구 문
    {
      const m = new THREE.Matrix4().makeRotationY(ga).setPosition(gx, gy, gz),
        W = main.map(w => ({
          w: w[1],
          p: w[3].reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []),
        })),
        [q] = gates([{ id: D.id, m, o: { ways: W, c: sp } }], this.opt.hi ? 150 : 92);
      for (const o of q.o) this.scene.add(o);
      this.gt = { lit: q.lit, v: 0, k: 0 };
      q.lit(0);
      for (const s of [-1, 1])
        this.cir.push([gx + Math.cos(ga) * q.post[0] * s, gz - Math.sin(ga) * q.post[0] * s, q.post[1]]);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    this.scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#24272b' })));
    bulbs.sort((a, b) => a[3] - b[3]);
    const bm = (this.bulbM = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.13, 10, 8),
        patch(new THREE.MeshBasicMaterial(), {
          key: 'bulb',
          vb: '{vec3 io=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed*=smoothstep(2.2,5.5,distance(io,cameraPosition));}',
        }),
        bulbs.length || 1,
      )),
      M = new THREE.Matrix4(),
      c = new THREE.Color('#6b675d');
    bulbs.forEach((b, i) => {
      M.makeTranslation(b[0], b[1], b[2]);
      bm.setMatrixAt(i, M);
      bm.setColorAt(i, c);
    });
    bm.frustumCulled = false;
    this.bulbs = bulbs;
    this.bulbN = 0;
    this.scene.add(bm);
    this.scene.add(g.mesh(matC));
    if (D.base > 1 && D.h.some(h => h + D.base < 1.5)) this.sea = true;
  }
  // 밤 장면은 골목에 들어올 때 미리 지어 두고, 불이 다 켜지면 연다
  night() {
    return (this.ev = new Night(this, this.opt));
  }
  people() {
    const D = this.D,
      h = (this.host = new Chara({ skin: 1, hair: 3, hairC: 4, top: 4, topC: 4, bot: 0, botC: 3, item: 3 }, 1.62)),
      sp = D.spawn,
      hs = D.id == 'huinnyeoul' ? -1.25 : 1.1,
      px = sp[0] + this.dir[0] * 3 + this.dir[1] * hs,
      pz = sp[1] + this.dir[1] * 3 - this.dir[0] * hs;
    h.g.position.set(px, this.ground(px, pz), pz);
    h.g.rotation.y = Math.atan2(sp[0] - px, sp[1] - pz);
    this.scene.add(h.g);
    this.folk = new Folk(this, this.opt);
  }
  pets(met) {
    this.cats = new Cats(this, met);
  }
  light(s, now) {
    s.on = true;
    if (now) s.lit = 1;
  }
  setLit(s, v) {
    s.lit = v;
    this.aS.setY(s.i, v);
    this.aS.needsUpdate = true;
    const g = this.sg[s.at];
    for (let i = s.v0; i < s.v1; i++) g.la.setX(i, v);
    g.la.needsUpdate = true;
  }
  progress(p) {
    this.lit = p;
  }
  finale(f) {
    this.fin = 1;
    this.gt.k = f ? -Math.hypot(this.gate[0] - f.x, this.gate[2] - f.z) / 16 - 0.4 : 9;
    for (const s of this.slots) if (!s.on && s.shown !== 1) s.k0 = f ? -Math.hypot(s.x - f.x, s.z - f.z) / 16 - 0.4 : 9;
  }
  update(dt, f) {
    for (const s of this.slots)
      if ((s.on || s.pre || this.fin) && s.shown !== 1) {
        s.k0 = (s.k0 || 0) + dt * 1.6;
        if (s.k0 < 0) continue;
        const v = s.k0 > 1 ? 1 : s.k0 < 0.35 ? (Math.sin(s.k0 * 70) > 0 ? 0.6 : 0.1) : s.k0;
        this.setLit(s, v);
        if (v == 1) s.shown = 1;
      }
    {
      const q = this.gt;
      if (this.fin && q.v < 1) {
        q.k += dt * 1.2;
        q.v = q.k < 0 ? 0 : q.k > 1 ? 1 : q.k < 0.45 ? (Math.sin(q.k * 60) > 0 ? 0.7 : 0.08) : q.k;
        q.lit(q.v, this.opt.hi ? 2 : 1);
      }
    }
    this.uD.value = lerp(this.uD.value, this.lit, dt * 0.8);
    const want = Math.floor(this.bulbs.length * this.lit);
    if (this.bulbN < want) {
      const c = new THREE.Color();
      for (let k = 0; k < Math.max(1, this.bulbs.length * dt * 0.45) && this.bulbN < want; k++)
        this.bulbM.setColorAt(
          this.bulbN++,
          c.set(['#ffcf78', '#ffdc96', '#ffbd5c'][this.bulbN % 3]).multiplyScalar(this.opt.hi ? 2.4 : 1),
        );
      this.bulbM.instanceColor.needsUpdate = true;
    }
    const L = [
      ...this.slots.filter(s => s.on || s.shown),
      ...(this.gt.v > 0.1
        ? [
            {
              x: this.gate[0],
              y: this.gate[1] + 0.8,
              z: this.gate[2],
              a: Math.atan2(-this.gu[0], -this.gu[1]) + Math.PI,
              lit: this.gt.v,
            },
          ]
        : []),
    ]
      .map(s => [Math.hypot(s.x - f.x, s.z - f.z), s])
      .sort((a, b) => a[0] - b[0]);
    const E = this.ev,
      Wj = this.quest?.q?.j?.lp,
      W = Wj || (E?.on && (E.show || E.d < 44) ? E.lp : []),
      wk = Wj && this.opt.hi ? 0.5 + 0.45 * (1 - (this.quest.q.s?.lit || 0)) : 1;
    this.lights.forEach((l, i) => {
      const w = W[i];
      l.color.set(w?.[4] || '#ffc983');
      if (w) {
        l.position.set(w[0], w[1], w[2]);
        l.intensity = lerp(l.intensity, w[3] * (wk < 1 ? Math.max(w[5] || 0, wk) : 1), 0.16);
        return;
      }
      i -= W.length;
      const s = L[i]?.[1];
      if (s && L[i][0] < 40) {
        l.position.set(s.x + Math.sin(s.a) * 2.1, s.y + 2, s.z + Math.cos(s.a) * 2.1);
        l.intensity = lerp(l.intensity, 5.6 * s.lit, 0.1);
      } else l.intensity = 0;
    });
    {
      const g = this.host.g,
        x = f.x - g.position.x,
        z = f.z - g.position.z,
        d = Math.hypot(x, z);
      if (d < 4.5) g.rotation.y += angd(g.rotation.y, Math.atan2(x, z)) * Math.min(1, dt * 5);
      this.host.anim(dt, this.tk == g.position ? (this.tkw ? 'talk' : 'idle') : d < 6 ? 'wave' : 'idle');
    }
    this.host.g.visible = !(this.folk.far && this.folk.mid(this.host.g.position, f));
    this.folk.update(dt, f, this.lit);
    E?.update(dt, f);
    for (const t of this.tick) t(dt, f);
  }
  // 사람, 고양이, 밤 장면 물건 밑에 그늘을 깐다
  feet(me, cam) {
    const F = this.foot.clear(),
      near = o => Math.hypot(o.x - cam.x, o.z - cam.z) < 46,
      man = (g, k = 0.72) => {
        if (g.visible && near(g.position)) F.add(g.position.x, g.position.z, 0.64, 0.64, 0, k, g.position.y);
      };
    if (me.g.visible) {
      const o = me.g.position,
        h = o.y - this.ground(o.x, o.z),
        J = this.ev?.show;
      F.add(o.x, o.z, 0.66, 0.66, 0, J ? 0.72 : 0.72 * clamp(1 - h / 1.6, 0, 1), J ? o.y : null);
    }
    man(this.host.g);
    for (const p of this.folk.P) man(p.c.g);
    for (const k of this.folk.K.values()) man(k.c.g);
    for (const c of this.cats?.L || [])
      if (c.c.g.visible && near(c.c.g.position))
        F.add(c.c.g.position.x, c.c.g.position.z, 0.36, 0.46, c.c.g.rotation.y, 0.7);
    const E = this.ev;
    if (E?.g.visible) {
      for (const m of E.C) if (m.c.g.parent == E.g) man(m.c.g);
      for (const [x, z, r] of E.cir) if (near({ x, z })) F.add(x, z, r * 1.55, r * 1.55, 0, 0.55);
    }
    F.done();
  }
  dispose() {
    this.tA.dispose();
    this.tH.dispose();
    this.scene.traverse(o => {
      o.geometry?.dispose();
      if (o.material && o.material !== matV && o.material !== matC) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
}
// 해리단길 남쪽, 걷어 낸 동해남부선 자리까지 거리
const RL = [
    [178, 68],
    [161, 81],
    [105, 124],
    [70, 148],
    [20, 186],
  ],
  offRail = (x, z) => {
    let b = 1e9;
    for (let i = 1; i < RL.length; i++) {
      const [a, c] = RL[i - 1],
        dx = RL[i][0] - a,
        dz = RL[i][1] - c,
        t = clamp(((x - a) * dx + (z - c) * dz) / (dx * dx + dz * dz), 0, 1);
      b = Math.min(b, Math.hypot(x - a - dx * t, z - c - dz * t));
    }
    return b;
  };
function pip(b, x, z) {
  let c = false;
  for (let i = 0, j = b.n - 1; i < b.n; j = i++) {
    const xi = b.p[i * 2],
      zi = b.p[i * 2 + 1],
      xj = b.p[j * 2],
      zj = b.p[j * 2 + 1];
    if (zi > z != zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
