// 명소마다 하나씩 세우는 작은 모형. 부산시 명소 정보의 사진을 보고 특징만 단순하게 옮겼다. 정면은 +z(우체통 쪽)
import * as THREE from 'three';
import { Geo, U, lerp, rng } from './util.js';
export const PI = Math.PI,
  S2 = [-1, 1],
  V = (x, y, z) => new THREE.Vector3(x, y, z);
// 글자판은 전부 그림 한 장에 모아 둔다. 왼쪽 위 귀퉁이는 글자가 없는 면이 쓰는 흰 칸이다
export class Atlas {
  constructor(hi) {
    this.N = 2048;
    const k = hi ? 1 : 0.5,
      c = (this.c = document.createElement('canvas'));
    c.width = c.height = this.N * k;
    const q = (this.q = c.getContext('2d'));
    q.scale(k, k);
    q.fillStyle = '#fff';
    q.fillRect(0, 0, this.N, this.N);
    this.S = [
      [0, 62],
      [12, 0],
    ];
    this.m = new Map();
  }
  // 칸마다 크기가 달라서, 지금까지 채운 윤곽(S: 시작 x, 높이) 위에서 가장 위쪽 빈자리를 골라 넣는다
  cell(key, w, h, draw) {
    let o = this.m.get(key);
    if (o) return o;
    const N = this.N,
      S = this.S,
      q = this.q,
      e = 0.8;
    let b = null;
    for (let i = 0; i < S.length && S[i][0] + w <= N; i++) {
      let y = 0;
      for (let j = i; j < S.length && S[j][0] < S[i][0] + w + 2; j++) y = Math.max(y, S[j][1]);
      if (y + h <= N && (!b || y < b[1])) b = [S[i][0], y, i];
    }
    if (!b) {
      console.warn('글자판이 넘침', key);
      return [3 / N, 1 - 3 / N, 3 / N, 1 - 3 / N];
    }
    const [x, y, i] = b,
      r = x + w + 2;
    let j = i;
    while (j < S.length && S[j][0] < r) j++;
    const l = S[j - 1][1];
    S.splice(i, j - i, [x, y + h + 2], ...(r < (S[j]?.[0] ?? N) ? [[r, l]] : []));
    q.save();
    q.translate(x, y);
    q.beginPath();
    q.rect(0, 0, w, h);
    q.clip();
    draw(q, w, h);
    q.restore();
    o = [(x + e) / N, 1 - (y + h - e) / N, (x + w - e) / N, 1 - (y + e) / N];
    this.m.set(key, o);
    return o;
  }
  tex() {
    const t = new THREE.CanvasTexture(this.c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
// 글자판을 붙일 수 있는 조립기
export class SG extends Geo {
  constructor(at) {
    super();
    this.at = at;
    this.sq = [];
  }
  quad(uv, w, h, x, y, z, ry = 0, rx = 0) {
    const e = new THREE.Euler(rx, ry, 0, 'YXZ'),
      P = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) =>
        V((a * w) / 2, (b * h) / 2, 0)
          .applyEuler(e)
          .add(V(x, y, z)),
      ),
      T = [
        [uv[0], uv[1]],
        [uv[2], uv[1]],
        [uv[2], uv[3]],
        [uv[0], uv[3]],
      ];
    this.sq.push([this.p.length / 3, [0, 1, 2, 0, 2, 3].flatMap(i => T[i])]);
    return this.tri(P[0], P[1], P[2], '#ffffff').tri(P[0], P[2], P[3], '#ffffff');
  }
  // t 글자, w×h 크기, 가운데 자리. v면 세로쓰기
  sign(
    t,
    w,
    h,
    x,
    y,
    z,
    { bg = '#ffffff', fg = '#20262b', f = '800', ff = 'Pretendard', ry = 0, rx = 0, v = 0, bd, ls = 0 } = {},
  ) {
    const H = v ? Math.round((54 * h) / w) : 62,
      W = v ? 54 : Math.min(620, Math.round((62 * w) / h)),
      fs = (v ? 42 : 43) * (/Pen/.test(ff) ? 1.42 : 1);
    return this.quad(
      this.at.cell([t, W, H, bg, fg, v].join(), W, H, q => {
        q.fillStyle = bg;
        q.fillRect(0, 0, W, H);
        if (bd) {
          q.strokeStyle = bd;
          q.lineWidth = 4;
          q.strokeRect(4, 4, W - 8, H - 8);
        }
        q.fillStyle = fg;
        q.textAlign = 'center';
        q.textBaseline = 'middle';
        if (v) {
          const L = [...t],
            s = Math.min(fs, (H / L.length) * 0.86);
          q.font = `${f} ${s}px ${ff}`;
          L.forEach((c, i) => q.fillText(c, W / 2, (H * (i + 0.54)) / L.length, W * 0.9));
        } else {
          q.font = `${f} ${fs}px ${ff}`;
          q.letterSpacing = ls + 'px';
          q.fillText(t, W / 2, H * 0.54, W * 0.9);
        }
      }),
      w,
      h,
      x,
      y,
      z,
      ry,
      rx,
    );
  }
  // 직접 그리는 판
  art(key, w, h, x, y, z, draw, { ry = 0, rx = 0, px = 150 } = {}) {
    const W = px,
      H = Math.round((px * h) / w);
    return this.quad(this.at.cell(key, W, H, draw), w, h, x, y, z, ry, rx);
  }
  geo() {
    const g = super.geo(),
      n = this.p.length / 3,
      u = new Float32Array(n * 2),
      e = 3 / 2048;
    for (let i = 0; i < n; i++) {
      u[i * 2] = e;
      u[i * 2 + 1] = 1 - e;
    }
    for (const [i, t] of this.sq) u.set(t, i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    return g;
  }
}
// ── 부품 ──
export const disc = (g, r, t, x, y, z, c, k = 16, ry = 0) => g.cyl(r, t, x, y - t / 2, z, c, k, r, ry, PI / 2);
// 세모 지붕. 마루는 x 방향
export const prism = (g, w, d, h, x, y, z, c, e = c, ry = 0) => {
  const a = V(0, 1, 0),
    P = (p, q, r) =>
      V((p * w) / 2, q * h, (r * d) / 2)
        .applyAxisAngle(a, ry)
        .add(V(x, y, z)),
    A = P(-1, 0, 1),
    B = P(1, 0, 1),
    F = P(1, 0, -1),
    E = P(-1, 0, -1),
    D = P(-1, 1, 0),
    G = P(1, 1, 0);
  return g.tri(A, B, G, c).tri(A, G, D, c).tri(F, E, D, c).tri(F, D, G, c).tri(A, D, E, e).tri(B, F, G, e);
};
// 앞을 보는 납작한 다각형
export const flat = (g, P, x, y, z, c) => {
  for (let i = 1; i < P.length - 1; i++)
    g.tri(V(x + P[0][0], y + P[0][1], z), V(x + P[i][0], y + P[i][1], z), V(x + P[i + 1][0], y + P[i + 1][1], z), c);
  return g;
};
// 옆모습 다각형을 두께 있게 세운다. 첫 점에서 다른 점이 다 보여야 한다
export const extr = (g, P, z0, z1, c, c2 = c) => {
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      A = V(a[0], a[1], z0),
      B = V(b[0], b[1], z0),
      C = V(b[0], b[1], z1),
      D = V(a[0], a[1], z1);
    g.tri(A, D, C, c2).tri(A, C, B, c2);
  }
  flat(g, P, 0, 0, z1, c);
  const Q = P.slice().reverse();
  for (let i = 1; i < P.length - 1; i++)
    g.tri(V(P[0][0], P[0][1], z0), V(P[i + 1][0], P[i + 1][1], z0), V(P[i][0], P[i][1], z0), c);
  return g;
};
// 네 면 가운데 한 면에 붙일 것을 정면이라고 생각하고 짓는다
export const face = (g, ry, f, x = 0, z = 0) => {
  const t = new Geo();
  f(t);
  g.put(t, x, 0, z, ry);
  return g;
};
// 창문 한 줄. gl에는 밤에 켜지는 불빛이 들어간다
export const win = (
  g,
  gl,
  x0,
  x1,
  n,
  y,
  w,
  h,
  z,
  { c = '#3b4c57', fr, arch = 0, p = 0.65, lit = '#ffd592', bar = 0 } = {},
) => {
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? lerp(x0, x1, i / (n - 1)) : (x0 + x1) / 2;
    if (fr) {
      g.box(w + 0.1, h + 0.09, 0.05, x, y - 0.05, z, fr);
      if (arch) disc(g, w / 2 + 0.05, 0.05, x, y + h, z, fr, 14);
    }
    g.box(w, h, 0.05, x, y, z + 0.02, c);
    if (arch) disc(g, w / 2, 0.05, x, y + h, z + 0.02, c, 14);
    if (bar && fr) {
      g.box(0.03, h, 0.05, x, y, z + 0.03, fr);
      if (bar > 1) g.box(w, 0.03, 0.05, x, y + h / 2, z + 0.03, fr);
    }
    if (gl && ((i * 7 + Math.round(y * 13)) % 10) / 10 < p) {
      gl.box(w * 0.94, h * 0.94, 0.02, x, y + h * 0.03, z + 0.06, lit);
      if (arch) disc(gl, (w / 2) * 0.94, 0.02, x, y + h, z + 0.06, lit, 14);
    }
  }
};
// 네 면에 창을 낸 건물. R은 [y, 창 높이] 줄, n은 [앞, 옆] 칸 수
export const bld = (
  g,
  gl,
  {
    w,
    d,
    h,
    x = 0,
    y = 0,
    z = 0,
    c,
    base,
    cap,
    R = [],
    n = [4, 3],
    ww = 0.42,
    fr,
    arch,
    wc,
    gap = 0.34,
    back = 1,
    p,
    bar,
    skip,
  },
) => {
  g.box(w, h, d, x, y, z, c);
  if (base) g.box(w + 0.1, 0.3, d + 0.1, x, y, z, base);
  if (cap) g.box(w + 0.16, 0.16, d + 0.16, x, y + h - 0.04, z, cap);
  for (const [k, [ry, L, D, m]] of [
    [0, w, d, n[0]],
    [PI / 2, d, w, n[1]],
    [PI, w, d, n[0]],
    [-PI / 2, d, w, n[1]],
  ].entries()) {
    if ((k == 2 && !back) || skip?.includes(k)) continue;
    const t = new Geo(),
      u = new Geo();
    for (const [yy, hh] of R)
      win(t, u, -L / 2 + gap + ww / 2, L / 2 - gap - ww / 2, m, y + yy, ww, hh, D / 2, { fr, arch, c: wc, p, bar });
    g.put(t, x, 0, z, ry);
    gl.put(u, x, 0, z, ry);
  }
  return g;
};
// 정면으로 올라가는 계단
export const stair = (g, w, n, h, d, x, z, c = '#cfc8ba', c2 = '#bdb5a6') => {
  for (let i = 0; i < n; i++) g.box(w, (h * (i + 1)) / n, d / n, x, 0, z - ((i + 0.5) * d) / n, i % 2 ? c : c2);
  return g;
};
// 한옥. n은 정면 칸 수
export const hanok = (
  g,
  gl,
  {
    w = 3,
    d = 1.7,
    h = 1.15,
    x = 0,
    y = 0,
    z = 0,
    wall = '#efe6d2',
    wood = '#74503a',
    roof = '#48525a',
    n = 3,
    b = 0.24,
    ov = 0.5,
    rh = 0.8,
    rl = 0.5,
    door = '#f1e7cd',
    grid = '#8a6444',
    band,
    maru = 0,
    open = [],
    bc = '#b3aa99',
  } = {},
) => {
  const Y = y + b;
  g.box(w + 0.5, b, d + 0.5, x, y, z, bc).box(w, h, d - 0.24, x, Y, z - 0.06, wall);
  const cw = w / n;
  for (let i = 0; i <= n; i++)
    for (const s of S2) g.cyl(0.065, h, x - w / 2 + i * cw, Y, z + s * (d / 2 - 0.06), wood, 8);
  g.box(w + 0.1, 0.12, 0.1, x, Y + h - 0.12, z + d / 2 - 0.05, band || wood).box(
    w + 0.1,
    0.12,
    0.1,
    x,
    Y + h - 0.12,
    z - d / 2 + 0.05,
    band || wood,
  );
  if (band) g.box(w + 0.06, 0.14, d + 0.04, x, Y + h - 0.02, z, band);
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + (i + 0.5) * cw,
      Z = z + d / 2 - 0.17;
    if (open.includes(i)) {
      g.box(cw * 0.82, h * 0.86, 0.04, X, Y, Z, '#2c2320');
      gl?.box(cw * 0.74, h * 0.76, 0.02, X, Y + 0.03, Z + 0.04, '#e8a765');
      continue;
    }
    const dw = cw * 0.38;
    for (const s of S2) {
      g.box(dw, h * 0.76, 0.04, X + s * dw * 0.54, Y + 0.05, Z, door);
      gl?.box(dw * 0.96, h * 0.72, 0.02, X + s * dw * 0.54, Y + 0.07, Z + 0.022, '#ffd9a0');
      for (let k = 1; k < 3; k++)
        g.box(0.02, h * 0.76, 0.03, X + s * dw * 0.54 - dw / 2 + (k * dw) / 3, Y + 0.05, Z + 0.026, grid);
      for (let k = 1; k < 4; k++) g.box(dw, 0.02, 0.03, X + s * dw * 0.54, Y + 0.05 + k * h * 0.19, Z + 0.026, grid);
    }
  }
  if (maru) g.box(w, 0.1, 0.5, x, Y + 0.12, z + d / 2 + 0.16, '#a9794c');
  g.giwa(w + ov * 2, d + ov * 2, rh, x, Y + h, z, roof, 0, rl);
  return g;
};
export const tree = (g, k, x, z, s = 1, y = 0, c) => {
  switch (k) {
    case 'pine':
      return g
        .cyl(0.1 * s, 0.9 * s, x, y, z, '#6b4e38', 5)
        .cone(0.75 * s, 1.3 * s, x, y + 0.6 * s, z, '#3f7a48', 7)
        .cone(0.55 * s, 1.1 * s, x, y + 1.25 * s, z, '#4a8a50', 7)
        .cone(0.34 * s, 0.8 * s, x, y + 1.9 * s, z, '#579a58', 7);
    case 'sol':
      return g
        .cyl(0.1 * s, 0.85 * s, x, y, z, '#7d5842', 6, 0.085 * s, 0, 0, 0.18)
        .cyl(0.09 * s, 0.8 * s, x + 0.035 * s, y + 0.79 * s, z, '#7d5842', 6, 0.06 * s, 0, 0, -0.28)
        .ball(0.66 * s, x + 0.12 * s, y + 1.58 * s, z, '#3f7a48', 0.4, 1, 0.9, 9)
        .ball(0.45 * s, x + 0.56 * s, y + 1.22 * s, z + 0.1 * s, '#4c8c52', 0.38, 1, 1, 8)
        .ball(0.42 * s, x - 0.44 * s, y + 1.14 * s, z - 0.1 * s, '#46834c', 0.38, 1, 1, 8);
    case 'cedar':
      return g
        .cyl(0.11 * s, 2.3 * s, x, y, z, '#85573d', 6, 0.08 * s)
        .cone(0.52 * s, 1.5 * s, x, y + 1.35 * s, z, '#3c7046', 8)
        .cone(0.42 * s, 1.3 * s, x, y + 2.05 * s, z, '#47804e', 8)
        .cone(0.27 * s, 0.95 * s, x, y + 2.85 * s, z, '#528d57', 8);
    case 'meta':
      return g
        .cyl(0.12 * s, 1.4 * s, x, y, z, '#8a5b42', 6, 0.09 * s)
        .cone(0.62 * s, 1.7 * s, x, y + 0.7 * s, z, '#6d9a4b', 9)
        .cone(0.5 * s, 1.6 * s, x, y + 1.5 * s, z, '#7aa755', 9)
        .cone(0.33 * s, 1.4 * s, x, y + 2.4 * s, z, '#89b562', 9);
    case 'gin':
      return g
        .cyl(0.14 * s, 1.3 * s, x, y, z, '#7a6350', 6, 0.1 * s)
        .ico(0.95 * s, x, y + 2 * s, z, c || '#e6bd38', 1.15, 1)
        .ico(0.6 * s, x + 0.6 * s, y + 1.65 * s, z + 0.2 * s, c || '#dcae2c', 0.95, 1)
        .ico(0.55 * s, x - 0.55 * s, y + 1.6 * s, z - 0.15 * s, c || '#efca4c', 0.95, 1);
    case 'maple':
      return tree(g, 'gin', x, z, s, y, '#d8662f');
    case 'cyp':
      return g.cyl(0.07 * s, 0.3 * s, x, y, z, '#6b4e38', 5).cone(0.34 * s, 2 * s, x, y + 0.2 * s, z, '#3f6f44', 9);
    case 'willow':
      g.cyl(0.12 * s, 1.5 * s, x, y, z, '#7a6350', 6, 0.09 * s).ico(0.8 * s, x, y + 1.9 * s, z, '#8fb55c', 0.7, 1);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        g.cone(
          0.17 * s,
          1.3 * s,
          x + Math.cos(a) * 0.66 * s,
          y + 0.62 * s,
          z + Math.sin(a) * 0.66 * s,
          i % 2 ? '#9ac067' : '#86ad55',
          5,
          0,
          PI,
        );
      }
      return g;
    case 'big':
      g.cyl(0.22 * s, 1.5 * s, x, y, z, '#6f543f', 7, 0.16 * s);
      for (const [a, b, e, r] of [
        [0, 2.5, 0, 1.05],
        [0.85, 2.1, 0.25, 0.75],
        [-0.85, 2.15, -0.1, 0.8],
        [0.2, 2.05, -0.75, 0.7],
        [-0.15, 2.05, 0.75, 0.72],
      ])
        g.ico(r * s, x + a * s, y + b * s, z + e * s, r > 0.78 ? '#5f9a49' : '#6fab55', 0.82, 1);
      return g;
    default:
      return g
        .cyl(0.12 * s, 0.9 * s, x, y, z, '#74553d', 5, 0.1 * s)
        .ico(0.85 * s, x, y + 1.5 * s, z, '#6aa851', 0.92, 1);
  }
};
export const bush = (g, x, z, r = 0.3, c = '#4f8c4b', y = 0) => g.ico(r, x, y + r * 0.6, z, c, 0.8, 1);
// 꽃밭. 줄기 없이 낮게 깐다
export const bloom = (g, x0, x1, z0, z1, n, C, { r = 0.075, h = 0.16, s = 1, y = 0, ok } = {}) => {
  const R = rng(s * 97 + n);
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, R()),
      z = lerp(z0, z1, R());
    if (ok && !ok(x, z)) continue;
    const q = r * (0.75 + R() * 0.6);
    g.ico(q, x, y + h * (0.6 + R() * 0.7), z, C[(R() * C.length) | 0], 0.8);
  }
  return g;
};
export const rail = (g, P, h = 0.75, c = '#d9dedd', { n = 0, t = 0.04, glass, y = 0 } = {}) => {
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      m = n || Math.max(1, Math.round(l / 0.7)),
      A = V(a[0], y + h, a[1]),
      B = V(b[0], y + h, b[1]);
    g.bar(A, B, t * 1.3, c);
    if (glass)
      g.box(
        l - 0.05,
        h * 0.78,
        0.025,
        (a[0] + b[0]) / 2,
        y + 0.08,
        (a[1] + b[1]) / 2,
        glass,
        -Math.atan2(b[1] - a[1], b[0] - a[0]),
      );
    else g.bar(A.clone().setY(y + h * 0.5), B.clone().setY(y + h * 0.5), t * 0.8, c);
    for (let k = i > 1 ? 1 : 0; k <= m; k++) {
      const e = k / m;
      g.box(t * 1.2, h, t * 1.2, lerp(a[0], b[0], e), y, lerp(a[1], b[1], e), c);
    }
  }
  return g;
};
export const bench = (g, x, z, ry = 0, c = '#a9743f', y = 0) =>
  face(
    g,
    ry,
    t => {
      for (let i = 0; i < 3; i++) t.box(1.1, 0.05, 0.12, 0, y + 0.36, -0.14 + i * 0.14, c);
      for (const s of S2) t.box(0.07, 0.36, 0.36, s * 0.42, y, 0, '#4a5257');
    },
    x,
    z,
  );
export const car = (g, x, z, ry, c, s = 1, y = 0) => {
  const t = new Geo();
  t.rb(0.78 * s, 0.34 * s, 1.6 * s, 0.1 * s, 0, 0.34 * s, 0, c)
    .rb(0.68 * s, 0.3 * s, 0.86 * s, 0.1 * s, 0, 0.62 * s, -0.08 * s, '#33444f')
    .rb(0.62 * s, 0.06 * s, 0.7 * s, 0.03 * s, 0, 0.78 * s, -0.08 * s, c);
  for (const a of S2)
    for (const b of S2)
      t.cyl(0.17 * s, 0.12 * s, a * 0.36 * s, 0.11 * s, b * 0.5 * s, '#23272a', 12, 0.17 * s, 0, 0, PI / 2);
  for (const a of S2)
    t.box(0.16 * s, 0.09 * s, 0.03, a * 0.24 * s, 0.33 * s, 0.8 * s, '#fff3c9').box(
      0.14 * s,
      0.08 * s,
      0.03,
      a * 0.26 * s,
      0.36 * s,
      -0.8 * s,
      '#c8372c',
    );
  return g.put(t, x, y, z, ry);
};
export const umb = (g, x, z, r, h, c, y = 0) =>
  g
    .cyl(0.035, h, x, y, z, '#e9e6dc', 6)
    .cone(r, r * 0.42, x, y + h - 0.06, z, c, 9)
    .ball(0.05, x, y + h + r * 0.4, z, '#e9e6dc', 1, 1, 1, 5);
export const rock = (g, r, x, z, c = '#8d8576', sy = 0.8, y = 0) => g.ico(r, x, y + r * sy * 0.45, z, c, sy);
export const pagoda = (g, x, z, n, s = 1, c = '#d8d3c6', y = 0) => {
  g.box(0.9 * s, 0.22 * s, 0.9 * s, x, y, z, c);
  let Y = y + 0.22 * s;
  for (let i = 0; i < n; i++) {
    const w = (0.62 - (0.42 * i) / n) * s,
      h = (i ? 0.24 : 0.42) * s;
    g.box(w, h, w, x, Y, z, c).box(w + 0.24 * s, 0.07 * s, w + 0.24 * s, x, Y + h, z, '#c3bdae');
    Y += h + 0.07 * s;
  }
  return g.cone(0.07 * s, 0.35 * s, x, Y, z, '#b9934a', 6);
};
// 등 달린 줄. a에서 b까지 k개
export const bulbs = (g, gl, a, b, k, { sag = 0.3, r = 0.06, C = ['#ffdf9a'], w = '#4a5257' } = {}) => {
  let p = a.clone();
  for (let i = 1; i <= k; i++) {
    const t = i / k,
      q = a.clone().lerp(b, t);
    q.y -= Math.sin(t * PI) * sag;
    g.bar(p, q, 0.018, w);
    if (i < k) {
      const c = C[i % C.length];
      g.ball(r, q.x, q.y - r, q.z, c, 1.1, 1, 1, 7);
      gl.ball(r * 1.04, q.x, q.y - r, q.z, c, 1.1, 1, 1, 7);
    }
    p = q;
  }
};
// 한 사람 모양 조각상
export const statue = (g, x, y, z, s = 1, c = '#6b5136', { arm = [0.2, -0.2], robe = 0, ry = 0 } = {}) => {
  const t = new Geo();
  if (robe) t.cyl(0.3, 0.95, 0, 0, 0, c, 10, 0.17);
  else for (const q of S2) t.rb(0.15, 0.62, 0.17, 0.05, q * 0.1, 0.31, 0, c);
  t.rb(0.42, 0.52, 0.25, 0.09, 0, 0.88, 0, c).ball(0.19, 0, 1.32, 0.01, c, 1.08, 1, 1, 10);
  S2.forEach((q, i) => {
    const a = arm[i],
      l = 0.52;
    t.bar(V(q * 0.24, 1.06, 0), V(q * 0.24 + Math.sin(a) * l * q, 1.06 - Math.cos(a) * l, 0.05), 0.12, c);
  });
  const u = new Geo();
  for (let i = 0; i < t.p.length; i++) u.p[i] = t.p[i] * s;
  u.n = t.n;
  u.c = t.c;
  return g.put(u, x, y, z, ry);
};
// 네발짐승. 머리는 +z
export const beast = (
  g,
  x,
  z,
  ry,
  s,
  c,
  { y = 0, horn, head, leg = '#3b3029', tail = 1, wool, snout, ear = 1 } = {},
) => {
  const t = new Geo(),
    h = head || c;
  for (const a of S2) for (const b of S2) t.cyl(0.07 * s, 0.42 * s, a * 0.16 * s, 0, b * 0.3 * s, leg, 6);
  if (wool) {
    for (let i = 0; i < 13; i++)
      t.ico(
        0.21 * s,
        Math.cos(i * 2.4) * 0.15 * s,
        (0.55 + 0.14 * Math.sin(i * 1.7)) * s,
        (i / 12 - 0.5) * 0.7 * s,
        c,
        1,
        1,
      );
  } else t.rb(0.44 * s, 0.44 * s, 0.95 * s, 0.16 * s, 0, 0.6 * s, 0, c);
  t.rb(0.26 * s, 0.28 * s, 0.34 * s, 0.1 * s, 0, 0.8 * s, 0.6 * s, h).rb(
    0.19 * s,
    0.17 * s,
    0.16 * s,
    0.06 * s,
    0,
    0.73 * s,
    0.78 * s,
    snout || h,
  );
  if (ear) for (const a of S2) t.ball(0.07 * s, a * 0.17 * s, 0.88 * s, 0.53 * s, h, 0.6, 1.3, 0.8, 6);
  if (horn) for (const a of S2) t.cone(0.04 * s, 0.2 * s, a * 0.12 * s, 0.93 * s, 0.58 * s, horn, 6, 0, 0, -a * 0.5);
  for (const a of S2) t.ball(0.026 * s, a * 0.1 * s, 0.84 * s, 0.775 * s, '#1c1c1c', 1, 1, 1, 5);
  if (tail) t.cyl(0.025 * s, 0.38 * s, 0, 0.42 * s, -0.5 * s, c, 5, 0.02 * s, 0, 0.3);
  return g.put(t, x, y, z, ry);
};
