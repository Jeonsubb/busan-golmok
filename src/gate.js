import * as THREE from 'three';
import { Geo, cut, patch, lerp, rng } from './util.js';
// 골목 입구 문. 지금 서 있는 입구 간판과 아치를 사진으로 보고 모양과 색만 단순하게 옮겼다. 마크와 캐릭터는 옮기지 않았다
// x는 좌우, y는 위, +z가 골목 바깥. 단위는 미터이고 가운데 4.4미터는 비워 둔다
const S = [-1, 1],
  PEN = '"Nanum Pen Script"',
  DO = '"Do Hyeon"',
  BL = '"Black Han Sans"',
  JU = '"Jua"',
  PR = '800 Pretendard',
  ft = f => f.replace(/^(\d00 )?/, '$1100px ');
const rc = (a, b, c, d) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];
const disc = (x, y, r, n = 40) =>
  [...Array(n)].map((_, i) => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r]);
// 점 사이를 부드럽게 잇는다
const soft = (P, n = 8) => {
  const c = new THREE.CatmullRomCurve3(
    P.map(p => new THREE.Vector3(p[0], p[1], 0)),
    false,
    'centripetal',
  );
  return c.getPoints(P.length * n).map(p => [p.x, p.y]);
};
const line = (c, P, w, col, close) => {
  c.beginPath();
  P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  if (close) c.closePath();
  c.lineWidth = w;
  c.strokeStyle = col;
  c.lineJoin = c.lineCap = 'round';
  c.stroke();
};
const fill = (c, P, col) => {
  c.beginPath();
  P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
  c.fillStyle = col;
  c.fill();
};
const dot = (c, x, y, r, col) => {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = col;
  c.fill();
};
const grad = (c, y0, y1, a, b) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
};

class Kit {
  constructor(atlas) {
    this.A = atlas;
    this.g = new Geo();
    this.gl = new Geo();
    this.f = { p: [], n: [], q: [] };
    this.d = { p: [], n: [], q: [] };
    this.l = { p: [], n: [], q: [] };
    this.o = this.f;
    this.post = [2.75, 0.34];
  }
  tri(o, cell, V, nz) {
    for (const v of V) {
      o.p.push(v[0], v[1], v[2]);
      o.n.push(0, 0, nz);
      o.q.push(cell, v[0], v[1]);
    }
  }
  // 불이 들어와도 빛나지 않는 판 (기둥, 나무 팻말)
  dull(f) {
    this.o = this.d;
    f();
    this.o = this.f;
    return this;
  }
  // 오려 낸 판. 앞뒤에 그림을 그리고 옆면은 한 가지 색
  slab(out, z, d, side, paint, holes = []) {
    const sh = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], p[1])));
    for (const h of holes) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ShapeGeometry(sh),
      P = g.attributes.position,
      I = g.index.array,
      b = [1e9, 1e9, -1e9, -1e9];
    for (const p of out) {
      b[0] = Math.min(b[0], p[0]);
      b[1] = Math.min(b[1], p[1]);
      b[2] = Math.max(b[2], p[0]);
      b[3] = Math.max(b[3], p[1]);
    }
    const F = this.A.cell(b, paint, 1),
      B = this.A.cell(b, paint, -1);
    for (let i = 0; i < I.length; i += 3) {
      const v = [0, 1, 2].map(k => [P.getX(I[i + k]), P.getY(I[i + k])]);
      this.tri(
        this.o,
        F,
        v.map(q => [...q, z + d / 2]),
        1,
      );
      this.tri(
        this.o,
        B,
        [v[0], v[2], v[1]].map(q => [...q, z - d / 2]),
        -1,
      );
    }
    const c = new THREE.Color(side);
    for (const L of [out, ...holes]) {
      let ar = 0;
      L.forEach((p, i) => {
        const q = L[(i + 1) % L.length];
        ar += p[0] * q[1] - q[0] * p[1];
      });
      const s = (ar > 0 ? 1 : -1) * (L == out ? 1 : -1);
      L.forEach((p, i) => {
        const q = L[(i + 1) % L.length],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = Math.hypot(dx, dy);
        if (l < 1e-6) return;
        const n = [(dy / l) * s, (-dx / l) * s, 0],
          a = [p[0], p[1], z - d / 2],
          e = [q[0], q[1], z - d / 2],
          f = [q[0], q[1], z + d / 2],
          h = [p[0], p[1], z + d / 2];
        for (const v of [a, e, f, a, f, h]) {
          this.g.p.push(...v);
          this.g.n.push(...n);
          this.g.c.push(c.r, c.g, c.b);
        }
      });
    }
    return this;
  }
  // 글자 모양대로 오린 입체 글자. 얇은 겹을 여러 장 세워 두께를 낸다. bz를 주면 뒤에서도 바로 읽히게 뒤쪽에 한 벌 더 붙인다
  word(s, x, y, h, z, d, front, side, font = DO, { w = 9, rot = 0, sp = 0, n = 5, bz } = {}) {
    const m = this.A.ctx;
    m.font = ft(font);
    const W = Math.min(w, (m.measureText(s).width / 100) * h * 1.02 + sp * s.length),
      b = [x - W / 2 - 0.06, y - h * 0.62, x + W / 2 + 0.06, y + h * 0.62],
      mk = (col, sgn) =>
        this.A.cell(
          b,
          (c, t) =>
            t(s, x, y, h, Array.isArray(col) ? null : col, { font, w: W, sp, each: Array.isArray(col) ? col : null }),
          sgn,
          1,
        );
    const q = [
        [b[0], b[1]],
        [b[2], b[1]],
        [b[2], b[3]],
        [b[0], b[3]],
      ],
      co = Math.cos(rot),
      si = Math.sin(rot);
    for (const [z0, s] of bz == null
      ? [[z, 1]]
      : [
          [z, 1],
          [bz, -1],
        ]) {
      const F = mk(front, s),
        E = mk(side, s);
      for (let i = 0; i <= n; i++) {
        const zz = z0 + s * ((d * i) / n - d / 2),
          P = q.map(p => {
            const dx = p[0] - x,
              dy = p[1] - y;
            return [x + dx * co - dy * si, y + dx * si + dy * co, zz, p[0], p[1]];
          });
        for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          const v = P[k];
          this.l.p.push(v[0], v[1], v[2]);
          this.l.n.push(0, 0, s);
          this.l.q.push(i == n ? F : E, v[3], v[4]);
        }
      }
    }
    return this;
  }
  // 굽은 관
  pipe(P, r, c, k = 6, sg = 0, closed = false) {
    const u = new THREE.CatmullRomCurve3(
      P.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0)),
      closed,
      'centripetal',
    );
    this.g.add(new THREE.TubeGeometry(u, sg || P.length * 5, r, k, closed).toNonIndexed(), 0, 0, 0, 1, 1, 1, c);
    return this;
  }
  // 줄전구
  bulbs(P, r = 0.065, c = '#ffd58a') {
    for (const p of P)
      this.gl.ball(r, p[0], p[1], p[2] ?? 0.3, Array.isArray(c) ? c[P.indexOf(p) % c.length] : c, 1, 1, 1, 6);
    return this;
  }
}
// 여러 문의 그림을 한 장에 모은다
class Atlas {
  constructor(px) {
    this.px = px;
    this.L = [];
    this.ctx = document.createElement('canvas').getContext('2d');
  }
  cell(b, paint, m, clear) {
    this.L.push({
      b,
      paint,
      m,
      clear,
      w: Math.ceil((b[2] - b[0]) * this.px) + 6,
      h: Math.ceil((b[3] - b[1]) * this.px) + 6,
    });
    return this.L.length - 1;
  }
  done() {
    const L = [...this.L].sort((a, b) => b.h - a.h),
      area = L.reduce((s, c) => s + c.w * c.h, 0),
      W = Math.max(...L.map(c => c.w), 2 ** Math.ceil(Math.log2(Math.sqrt(area) * 1.1)));
    let x = 0,
      y = 0,
      h = 0;
    for (const c of L) {
      if (x + c.w > W) {
        x = 0;
        y += h;
        h = 0;
      }
      c.x = x;
      c.y = y;
      x += c.w;
      h = Math.max(h, c.h);
    }
    const H = Math.ceil((y + h) / 4) * 4,
      v = document.createElement('canvas');
    v.width = W;
    v.height = H;
    const c = v.getContext('2d'),
      px = this.px;
    for (const e of L) {
      const { b, m } = e;
      c.save();
      c.beginPath();
      c.rect(e.x, e.y, e.w, e.h);
      c.clip();
      c.setTransform(m * px, 0, 0, -px, e.x + 3 + (m > 0 ? -b[0] : b[2]) * px, e.y + 3 + b[3] * px);
      const T = (s, x, y, h, col, { font = DO, w = 99, rot = 0, al = 'center', st = 0, sc, sp = 0, each } = {}) => {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.scale((m * h) / 100, -h / 100);
        c.font = ft(font);
        c.textAlign = al == 'center' ? 'center' : (al == 'left') == m > 0 ? 'left' : 'right';
        c.textBaseline = 'middle';
        const mw = c.measureText(s).width,
          k = Math.min(1, (w * 100) / h / (mw + (sp * s.length * 100) / h));
        if (k < 1) c.scale(k, 1);
        if (st) {
          c.lineWidth = st * 100;
          c.lineJoin = 'round';
          c.strokeStyle = sc || col;
          c.strokeText(s, 0, 6);
        }
        if (each || sp) {
          let X = -(mw + ((sp * 100) / h) * (s.length - 1)) / 2;
          c.textAlign = 'left';
          [...s].forEach((q, i) => {
            c.fillStyle = each ? each[i % each.length] : col;
            c.fillText(q, X, 6);
            X += c.measureText(q).width + (sp * 100) / h;
          });
        } else {
          c.fillStyle = col;
          c.fillText(s, 0, 6);
        }
        c.restore();
      };
      e.paint(c, T, m);
      c.restore();
    }
    this.W = W;
    this.H = H;
    const t = (this.tex = new THREE.CanvasTexture(v));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return this;
  }
  uv(i, x, y) {
    const { b, m, x: X, y: Y } = this.L[i];
    return [(X + 3 + (m > 0 ? x - b[0] : b[2] - x) * this.px) / this.W, 1 - (Y + 3 + (b[3] - y) * this.px) / this.H];
  }
}
const legs = (k, x, c, w = 0.3, h = 3.5, d = w) => {
  for (const s of S) k.g.box(w, h + 1.4, d, s * x, -1.4, 0, c);
  return k;
};
// 단순한 갈매기 한 마리
const gull = (c, x, y, s, a = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  c.beginPath();
  c.moveTo(-1, 0.1);
  c.quadraticCurveTo(-0.55, 0.62, 0, 0.02);
  c.quadraticCurveTo(0.5, 0.55, 1, -0.02);
  c.quadraticCurveTo(0.5, 0.26, 0.05, -0.2);
  c.quadraticCurveTo(-0.45, 0.25, -1, 0.1);
  c.fillStyle = '#f7fbfd';
  c.fill();
  c.restore();
};
const fishP = (x, y, l, a = 0, h = 0.4) => {
  const P = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    P.push([(t - 0.5) * l * 0.78 - 0.11 * l, Math.sin(Math.pow(t, 0.8) * Math.PI) * l * h * 0.5]);
  }
  P.push([l * 0.28, l * 0.02], [l * 0.5, l * 0.2], [l * 0.43, 0], [l * 0.5, -l * 0.2], [l * 0.28, -l * 0.02]);
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    P.push([(t - 0.5) * l * 0.78 - 0.11 * l, -Math.sin(Math.pow(t, 0.8) * Math.PI) * l * h * 0.5]);
  }
  const u = [];
  for (const p of P)
    if (!u.length || Math.hypot(p[0] - u[u.length - 1][0], p[1] - u[u.length - 1][1]) > 0.008) u.push(p);
  if (Math.hypot(u[0][0] - u[u.length - 1][0], u[0][1] - u[u.length - 1][1]) < 0.008) u.pop();
  const c = Math.cos(a),
    s = Math.sin(a);
  return u.map(([p, q]) => [x + p * c - q * s, y + p * s + q * c]);
};
const house = (k, x, y, z, w, h, d, c, rf, ry = 0) => {
  const g = k.g,
    co = Math.cos(ry),
    si = Math.sin(ry),
    L = (a, b, e) => new THREE.Vector3(x + a * co + e * si, y + b, z - a * si + e * co);
  g.box(w, h, d, x, y, z, c, ry);
  const e = w / 2 + 0.03,
    f = d / 2 + 0.03,
    t = h + w * 0.42;
  g.tri(L(-e, h, f), L(0, t, f), L(e, h, f), c).tri(L(-e, h, -f), L(e, h, -f), L(0, t, -f), c);
  for (const s of S)
    g.tri(L(s * e, h - 0.02, f), L(0, t + 0.03, f), L(0, t + 0.03, -f), rf).tri(
      L(s * e, h - 0.02, f),
      L(0, t + 0.03, -f),
      L(s * e, h - 0.02, -f),
      rf,
    );
  g.box(
    w * 0.26,
    h * 0.34,
    0.02,
    x + Math.sin(ry) * (d / 2 + 0.01),
    y + h * 0.36,
    z + Math.cos(ry) * (d / 2 + 0.01),
    '#fdf3d3',
    ry,
  );
};

const G = {
  // 깡통 뚜껑 같은 둥근 타공판과 색유리 판. 붉은 타일 기둥
  bupyeong(k) {
    const g = k.g;
    k.dull(() => {
      for (const s of S)
        k.slab(rc(s * 2.78 - 0.29, -1.4, s * 2.78 + 0.29, 3.5), 0, 0.5, '#a83217', c => {
          c.fillStyle = '#cf4422';
          c.fillRect(-9, -9, 18, 18);
          for (let i = 0; i < 16; i++) {
            c.fillStyle = i % 3 ? '#d9512c' : '#c53e1d';
            c.fillRect(s * 2.78 - 0.29 + (i % 2) * 0.3, i * 0.31 - 1.4, 0.28, 0.29);
          }
        });
      k.slab(rc(-3.12, 3.3, 3.12, 3.78), 0, 0.56, '#8d969c', c => {
        c.fillStyle = '#b4bcc1';
        c.fillRect(-9, 0, 18, 9);
        for (let i = 0; i < 7; i++) {
          c.fillStyle = '#8a949b';
          c.fillRect(-9, 3.33 + i * 0.068, 18, 0.022);
        }
      });
    });
    const glass = (P, z, h) => {
      const r = rng(h * 977 + 3),
        cx = P.reduce((a, p) => a + p[0], 0) / P.length;
      k.slab(P, z, 0.2, '#2b3048', c => {
        const r = rng(h * 977 + 3);
        c.fillStyle = '#2b3048';
        c.fillRect(-9, 0, 18, 12);
        const C =
          h == 1
            ? ['#8e2434', '#b8354a', '#d4584a', '#7a2b57', '#e0786a']
            : h == 2
              ? ['#1f7f77', '#38a08a', '#7ec46b', '#2f86b8', '#5fb7c9']
              : ['#f1ede6', '#d9d4e6', '#c8dfe2', '#f3d9d5', '#e9efd6'];
        c.save();
        c.translate(cx, 5);
        c.rotate(h == 2 ? -0.5 : 0.5);
        for (let y = -4; y < 4; y += 0.34)
          for (let x = -4; x < 4;) {
            const w = 0.28 + r() * 0.42;
            c.fillStyle = C[(r() * C.length) | 0];
            c.beginPath();
            c.moveTo(x + 0.03, y + 0.03);
            c.lineTo(x + w - 0.03, y + 0.05);
            c.lineTo(x + w - 0.05, y + 0.31);
            c.lineTo(x + 0.05, y + 0.29);
            c.fill();
            x += w;
          }
        c.restore();
        line(c, P, 0.09, '#2b3048', 1);
      });
    };
    glass(
      [
        [-3, 3.8],
        [-1.2, 3.8],
        [-1.52, 5.2],
        [-1.2, 6.95],
        [-3, 6.95],
        [-2.68, 5.2],
      ],
      0,
      1,
    );
    glass(
      [
        [1.2, 3.8],
        [3, 3.8],
        [2.68, 5.2],
        [3, 6.95],
        [1.2, 6.95],
        [1.52, 5.2],
      ],
      0,
      2,
    );
    glass(
      [
        [-1.18, 3.8],
        [1.18, 3.8],
        [1.46, 5.2],
        [-1.46, 5.2],
      ],
      0.02,
      3,
    );
    k.slab(disc(0, 5.55, 1.66), 0.2, 0.3, '#8f2f47', c => {
      c.fillStyle = '#2c3452';
      c.fillRect(-3, 3, 6, 6);
      for (let y = -1.6; y < 1.6; y += 0.1) for (let x = -1.6; x < 1.6; x += 0.1) dot(c, x, 5.55 + y, 0.017, '#4d5878');
      for (const [r, a, b] of [
        [1.28, 1.3, 4.7],
        [1.12, 1.45, 4.4],
      ]) {
        c.beginPath();
        c.arc(0, 5.55, r, a, b);
        c.lineWidth = 0.07;
        c.strokeStyle = '#8d97ab';
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 5.55, 1.6, 0, 7);
      c.lineWidth = 0.1;
      c.strokeStyle = '#a83b55';
      c.stroke();
    });
    const t = (s, x, y, h, c, dia) =>
      k.slab(
        dia
          ? [
              [x, y - h],
              [x + h, y],
              [x, y + h],
              [x - h, y],
            ]
          : rc(x - h, y - h, x + h, y + h),
        0.43,
        0.12,
        '#e8e3d8',
        (q, T) => {
          q.fillStyle = c;
          q.fillRect(x - h, y - h, h * 2, h * 2);
          T(s, x, y, (dia ? 1.08 : 1.5) * h, '#ffffff', { font: PEN, st: 0.055 });
        },
      );
    t('부', -1.36, 5.42, 0.33, '#e07a3e');
    t('평', -0.66, 5.42, 0.33, '#7fae3c');
    t('깡', 0.2, 5.78, 0.62, '#2f9cc4', 1);
    t('통', 1.06, 5.42, 0.33, '#3f64b0');
    k.word('시장', 0.5, 4.6, 0.62, 0.4, 0.1, '#ffffff', '#8f97a8', PEN, { bz: 0 });
    k.bulbs(
      [...Array(26)].map((_, i) => [
        Math.cos((i / 26) * 6.2832) * 1.76,
        5.55 + Math.sin((i / 26) * 6.2832) * 1.76,
        0.3,
      ]),
    ).bulbs([...Array(15)].map((_, i) => [-2.8 + i * 0.4, 3.24, 0.24]));
  },
  // 파도 모양 판에 뾰족한 흰 아치. 구포의 구는 거북 구
  gupo(k) {
    const a = 2.45,
      y0 = 1.1,
      h = 3.9,
      q = (h * h - a * a) / (2 * a),
      R = a + q,
      arc = (r, n = 18) => {
        const m = Math.acos(q / r);
        return [...Array(n + 1)].map((_, i) => {
          const f = (m * i) / n;
          return [-q + r * Math.cos(f), y0 + r * Math.sin(f)];
        });
      },
      I = arc(R),
      O = arc(R + 0.36),
      mir = L => L.map(p => [-p[0], p[1]]).reverse();
    k.slab(
      [
        [a + 0.36, -1.4],
        ...O,
        ...mir(O).slice(1),
        [-a - 0.36, -1.4],
        [-a, -1.4],
        ...mir(I).reverse(),
        ...[...I].reverse().slice(1),
        [a, -1.4],
      ],
      0.1,
      0.5,
      '#d3d8da',
      c => {
        c.fillStyle = '#f3f4f1';
        c.fillRect(-9, -2, 18, 12);
        for (const L of [O, mir(O)]) line(c, L, 0.07, '#cdd3d5');
      },
    );
    const M = arc(R + 0.2).filter(p => p[1] > 3.45),
      top = soft([
        [-3.5, 4.2],
        [-3.05, 4.35],
        [-2.95, 5.4],
        [-2.75, 6.2],
        [-1.8, 6.95],
        [-0.7, 7.15],
        [0.3, 6.95],
        [1.1, 6.8],
        [1.9, 6.98],
        [2.75, 6.85],
        [2.98, 5.6],
        [3.08, 4.4],
        [3.5, 4.25],
      ]);
    k.slab(
      [[-3.5, 3.55], ...top, [3.5, 3.6], [M[0][0], 3.55], ...M, ...mir(M).slice(1)],
      -0.12,
      0.26,
      '#3f8fbd',
      (c, T) => {
        c.fillStyle = grad(c, 3.4, 7.2, '#8fd2ef', '#4aa9dc');
        c.fillRect(-9, 3, 18, 5);
        for (const [x, y, s, b] of [
          [-3.02, 3.95, 0.3, 0.1],
          [-2.3, 5.35, 0.4, -0.2],
          [2.35, 5.45, 0.42, 0.2],
          [3.05, 3.95, 0.28, 0],
          [1.95, 6.4, 0.3, 0.1],
          [-2, 6.55, 0.28, 0],
        ])
          gull(c, x, y, s, b);
        T('정이 있는', -0.62, 6.72, 0.3, '#16436e', { font: JU });
      },
    );
    k.word('구포시장', 0, 6.08, 0.84, 0.1, 0.18, '#17406b', '#0f2c4b', BL, { w: 3.1, bz: -0.34 });
    k.g.box(0.1, 0.7, 0.1, 0, 4.2, 0.05, '#5a3a2a');
    k.slab(rc(-1.02, 3.5, 1.02, 4.2), 0.05, 0.16, '#4a2e20', (c, T) => {
      c.fillStyle = '#6d4331';
      c.fillRect(-2, 3, 4, 2);
      c.lineWidth = 0.04;
      c.strokeStyle = '#a77a5f';
      c.strokeRect(-0.96, 3.56, 1.92, 0.58);
      T('구포시장', 0, 3.93, 0.36, '#fff6e6', { font: DO });
      T('GUPO MARKET', 0, 3.67, 0.13, '#f0d9c2', { font: PR });
    });
    const g = k.g;
    g.ball(0.22, -0.02, 4.24, 0.06, '#4f9a55', 0.62, 1.1, 1, 12)
      .ball(0.235, -0.02, 4.21, 0.06, '#8bc06a', 0.3, 1.12, 1.02, 12)
      .ball(0.1, 0.25, 4.32, 0.12, '#8bc06a', 1, 1, 1, 9);
    for (const s of S)
      g.ball(0.017, 0.3, 4.35, 0.12 + s * 0.055, '#1c2320', 1, 1, 1, 6).ball(
        0.06,
        -0.02 + s * 0.15,
        4.17,
        0.2,
        '#7ab05c',
        0.6,
      );
    k.post = [2.62, 0.32];
    k.bulbs(O.filter((_, i) => i % 2 == 1).flatMap(p => S.map(s => [p[0] * s * 0.985, p[1] - 0.05, 0.4])));
  },
  // 파도 아치에 앞바다에서 나는 것들을 붙였다
  gijang(k) {
    const top = soft(
        [
          [-3.05, -1.4],
          [-3.1, 1.4],
          [-3.12, 3],
          [-2.95, 4.1],
          [-2.4, 4.95],
          [-1.4, 5.42],
          [-0.3, 5.42],
          [0.6, 5.12],
          [1.35, 5],
          [1.75, 5.35],
          [2.2, 6],
          [2.9, 6.25],
          [3.5, 5.85],
          [3.62, 5.1],
          [3.4, 4.2],
          [3.12, 3],
          [3.08, 1.4],
          [3.05, -1.4],
        ],
        7,
      ),
      inn = soft(
        [
          [2.36, -1.4],
          [2.36, 1.6],
          [2.2, 2.75],
          [1.55, 3.45],
          [0.4, 3.68],
          [-0.7, 3.62],
          [-1.7, 3.3],
          [-2.25, 2.6],
          [-2.36, 1.6],
          [-2.36, -1.4],
        ],
        7,
      );
    k.slab([...top, ...inn], 0, 0.46, '#174f86', c => {
      c.fillStyle = grad(c, -1.4, 6, '#2a7ec0', '#1d5fa6');
      c.fillRect(-9, -2, 18, 9);
      for (const [d, w, q] of [
        [-0.34, 0.17, '#3fb0cf'],
        [-0.62, 0.1, '#8fdbe3'],
        [-0.86, 0.2, '#2f95c8'],
      ])
        line(
          c,
          top.map(p => [p[0] * 0.93, p[1] + d]),
          w,
          q,
        );
      line(
        c,
        soft([
          [1.5, 4.5],
          [2.1, 5.15],
          [2.75, 5.4],
          [3.05, 5],
          [2.7, 4.7],
          [2.45, 4.9],
        ]),
        0.12,
        '#c9f0f2',
      );
    });
    k.word('기장시장', -0.35, 4.55, 1.06, 0.3, 0.2, '#f4f6f8', '#8fa3b5', BL, { w: 3.3, rot: -0.04, bz: -0.33 });
    const cut = (P, z, s, f) => k.slab(P, z, 0.08, s, f);
    cut(fishP(-2.35, 4.42, 1.05, -0.95, 0.46), 0.34, '#8d2f2b', c => {
      fill(c, rc(-4, 3, 0, 6), '#d9553f');
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 9; j++) {
          c.beginPath();
          c.arc(-3 + i * 0.15, 3.7 + j * 0.15, 0.075, 0, 3.2);
          c.lineWidth = 0.018;
          c.strokeStyle = '#f08a6c';
          c.stroke();
        }
      dot(c, -2.6, 4.78, 0.06, '#fff');
      dot(c, -2.6, 4.78, 0.034, '#222');
    });
    for (const [x, y, l, r] of [
      [-2.72, 2.2, 0.62, 0.12],
      [-2.66, 1.86, 0.56, 0.05],
      [-2.74, 1.54, 0.6, 0.16],
    ])
      cut(fishP(x, y, l, r, 0.24), 0.3, '#6c7f8c', c => {
        c.fillStyle = grad(c, y - 0.12, y + 0.12, '#eef4f6', '#7f98a8');
        c.fillRect(-4, 1, 3, 2);
        dot(c, x - l * 0.36, y + 0.01, 0.022, '#222');
      });
    cut(
      soft(
        [
          [-2.85, 2.62],
          [-3.02, 3.05],
          [-2.86, 3.3],
          [-3, 3.62],
          [-2.76, 3.52],
          [-2.66, 3.86],
          [-2.52, 3.48],
          [-2.3, 3.66],
          [-2.42, 3.24],
          [-2.2, 3.1],
          [-2.5, 2.9],
          [-2.56, 2.62],
        ],
        4,
      ),
      0.3,
      '#2f6b43',
      c => {
        fill(c, rc(-4, 2, -1, 5), '#4c9a56');
        line(
          c,
          [
            [-2.7, 2.7],
            [-2.65, 3.6],
          ],
          0.04,
          '#a9d58a',
        );
        line(
          c,
          [
            [-2.68, 3],
            [-2.85, 3.35],
          ],
          0.03,
          '#a9d58a',
        );
        line(
          c,
          [
            [-2.66, 3],
            [-2.42, 3.4],
          ],
          0.03,
          '#a9d58a',
        );
      },
    );
    // 오징어
    cut(
      [
        [2.3, 5.28],
        [2.62, 4.86],
        [2.5, 4.84],
        [2.5, 4.44],
        [2.62, 4.02],
        [2.5, 4.06],
        [2.42, 3.9],
        [2.36, 4.1],
        [2.28, 3.88],
        [2.22, 4.1],
        [2.14, 3.92],
        [2.08, 4.1],
        [1.98, 4.04],
        [2.1, 4.44],
        [2.1, 4.84],
        [1.98, 4.86],
      ],
      0.34,
      '#b9a9ae',
      c => {
        fill(c, rc(1, 3, 4, 6), '#f3e9e6');
        line(
          c,
          [
            [2.3, 5.15],
            [2.3, 4.5],
          ],
          0.03,
          '#dcc7c6',
        );
        for (const s of S) dot(c, 2.3 + s * 0.1, 4.32, 0.045, '#26211f');
      },
    );
    const g = k.g,
      x = 2.86,
      y = 5.52,
      z = 0.34,
      q = '#d8482c';
    g.ball(0.3, x, y, z, q, 0.72, 1.15, 0.4, 12);
    for (const s of S) {
      g.ball(0.13, x + s * 0.46, y + 0.3, z, '#c63d24', 0.9, 1.1, 0.5, 9)
        .cone(0.05, 0.17, x + s * 0.41, y + 0.38, z, '#c63d24', 6, 0, 0, s * 0.3)
        .cone(0.05, 0.17, x + s * 0.54, y + 0.37, z, '#c63d24', 6, 0, 0, -s * 0.3)
        .cyl(0.04, 0.26, x + s * 0.37, y + 0.05, z, q, 6, 0.04, 0, 0, -s * 0.6)
        .ball(0.03, x + s * 0.09, y + 0.25, z + 0.08, '#1f1c1b', 1, 1, 1, 6);
      for (let i = 0; i < 3; i++)
        g.bar(
          new THREE.Vector3(x + s * 0.26, y - 0.02 - i * 0.07, z),
          new THREE.Vector3(x + s * (0.56 - i * 0.03), y - 0.02 - i * 0.13, z),
          0.045,
          q,
        );
    }
    k.post = [2.72, 0.38];
    k.bulbs(top.filter((p, i) => p[1] > 2.6 && i % 3 == 0).map(p => [p[0], p[1] + 0.02, 0.28]));
  },
  // 기와지붕과 문살 무늬. 지붕 밑에 청사초롱
  dongnae(k) {
    const g = k.g;
    for (const s of S) {
      g.box(0.72, 1.75, 0.72, s * 2.75, -1.4, 0, '#a9a294').cyl(0.23, 3.2, s * 2.75, 0.3, 0, '#8e3326', 14);
      for (const [y, c] of [
        [2.92, '#2f7f78'],
        [3.06, '#e4c069'],
        [3.12, '#34559a'],
        [3.26, '#d9d3c3'],
      ])
        g.cyl(0.245, 0.1, s * 2.75, y, 0, c, 14);
    }
    k.slab(rc(-3.05, 3.38, 3.05, 3.66), 0, 0.34, '#7a2b20', c => {
      fill(c, rc(-4, 3, 4, 4), '#8e3326');
      for (let i = -9; i <= 9; i++) {
        dot(c, i * 0.33, 3.52, 0.085, i % 2 ? '#2f7f78' : '#e4c069');
        dot(c, i * 0.33, 3.52, 0.04, '#f1ead8');
      }
    });
    k.slab(rc(-2.62, 3.7, 2.62, 4.94), 0, 0.18, '#7a2b20', c => {
      fill(c, rc(-4, 3, 4, 6), '#efe9da');
      const t = '#3f8f86';
      for (let i = 0; i < 4; i++) {
        const x = -1.95 + i * 1.3,
          y = 4.32,
          P = r =>
            [...Array(8)].map((_, j) => [x + Math.cos(j * 0.7854 + 0.3927) * r, y + Math.sin(j * 0.7854 + 0.3927) * r]);
        for (const r of [0.14, 0.3, 0.46]) line(c, P(r), 0.045, t, 1);
        for (const p of P(0.46))
          line(
            c,
            [
              [x + (p[0] - x) * 0.3, y + (p[1] - y) * 0.3],
              [x + (p[0] - x) * 1.24, y + (p[1] - y) * 1.24],
            ],
            0.04,
            t,
          );
        c.lineWidth = 0.06;
        c.strokeStyle = t;
        c.strokeRect(x - 0.62, y - 0.58, 1.24, 1.16);
        for (const a of S)
          for (const b of S)
            line(
              c,
              [
                [x + a * 0.62, y + b * 0.3],
                [x + a * 0.36, y + b * 0.3],
                [x + a * 0.36, y + b * 0.58],
              ],
              0.035,
              t,
            );
      }
    });
    k.slab(rc(-2.62, 4.98, 2.62, 5.78), 0.06, 0.24, '#2a2624', (c, T) => {
      fill(c, rc(-4, 4, 4, 7), '#26262a');
      c.lineWidth = 0.06;
      c.strokeStyle = '#8e3326';
      c.strokeRect(-2.56, 5.04, 5.12, 0.68);
      T('동래시장', 0, 5.4, 0.62, '#f6f1e4', { font: JU, sp: 0.2 });
    });
    g.box(6.3, 0.14, 1.5, 0, 5.78, 0, '#6d3325').giwa(7.1, 2.3, 1.05, 0, 5.9, 0, '#4b5650', 0, 0.66);
    for (let i = -9; i <= 9; i++)
      for (const s of S) {
        const x = i * 0.36,
          u = Math.abs(i) / 9;
        g.bar(
          new THREE.Vector3(x * 0.68, 6.9 - 0.02, s * 0.06),
          new THREE.Vector3(x, 6.02 + 0.1 * u * u, s * 1.12),
          0.075,
          '#5d6962',
        );
      }
    for (const s of S) g.box(0.3, 0.34, 0.3, s * 2.36, 6.86, 0, '#59636c');
    for (const s of S) {
      const x = s * 1.7,
        z = 0.45;
      g.box(0.02, 0.5, 0.02, x, 3.2, z, '#3a2c24')
        .cyl(0.13, 0.05, x, 3.18, z, '#3a2c24', 10)
        .cyl(0.13, 0.04, x, 2.62, z, '#3a2c24', 10)
        .cyl(0.012, 0.24, x, 2.38, z, '#c0392b', 5);
      k.gl.ball(0.21, x, 2.98, z, '#e2553f', 0.85, 1, 1, 12).ball(0.2, x, 2.8, z, '#4b78d0', 0.7, 1, 1, 12);
    }
    k.bulbs(
      [...Array(13)].map((_, i) => [-2.88 + i * 0.48, 5.72, 0.86]),
      0.055,
    );
  },
  // 흰 띠 위에 줄지어 앉은 작은 집들
  gamcheon(k) {
    const g = k.g,
      Y = x => 4.62 + 0.95 * (1 - (x / 3.4) ** 2),
      r = rng(41),
      C = ['#f2b8a2', '#f6dc8e', '#a9d8cf', '#9ec7e8', '#f3c3d3', '#c6e2a6', '#fbead0', '#c9b9e6'],
      F = ['#e46a4c', '#efa03c', '#3f9a8c', '#3d7fc0', '#d95f86', '#5da348', '#c98a3d', '#7a66b8'];
    for (const s of S)
      g.cyl(0.11, 6.2, s * 2.95, -1.4, 0, '#f4f3ee', 10).cyl(0.17, 0.5, s * 2.95, -0.02, 0, '#d7d6cf', 10);
    for (const z of [-0.2, 0.2])
      k.pipe(
        [...Array(9)].map((_, i) => {
          const x = -3.4 + i * 0.85;
          return [x, Y(x), z];
        }),
        0.075,
        '#f7f6f1',
        6,
        30,
      );
    for (let i = 0; i <= 16; i++) {
      const x = -3.3 + i * 0.4125;
      g.box(0.05, 0.05, 0.4, x, Y(x) - 0.03, 0, '#e6e4dc');
    }
    k.pipe(
      [
        [-2.7, Y(-2.7)],
        [-1.9, 4.05],
        [0, 3.42],
        [1.9, 4.05],
        [2.7, Y(2.7)],
      ],
      0.055,
      '#efe0b4',
      6,
      26,
    );
    for (let i = 0; i < 16; i++) {
      const x = -3.22 + i * 0.43,
        w = 0.3 + r() * 0.1,
        j = (r() * C.length) | 0;
      house(
        k,
        x,
        Y(x) + 0.05,
        (r() - 0.5) * 0.16,
        w,
        0.24 + r() * 0.14,
        0.34,
        C[j],
        F[(j + ((r() * 3) | 0)) % F.length],
        (r() - 0.5) * 0.7,
      );
    }
    for (const [x, y, w, h, i] of [
      [-1.42, 4.32, 0.52, 0.42, 0],
      [-0.82, 4.5, 0.58, 0.5, 2],
      [-0.14, 4.62, 0.62, 0.52, 1],
      [0.56, 4.52, 0.58, 0.5, 3],
      [1.2, 4.36, 0.54, 0.42, 4],
    ])
      house(k, x, y, -0.06, w, h, 0.34, C[i], F[(i + 5) % 8], (i - 2) * 0.1);
    k.slab(
      [
        [-1.95, 3.72],
        [1.95, 3.72],
        [1.95, 4.36],
        [-1.95, 4.36],
      ],
      0.22,
      0.12,
      '#15191d',
      (c, T) => {
        fill(c, rc(-3, 3, 3, 5), '#20262c');
        T('감천문화마을', 0, 4.12, 0.44, '#fffaf0', { font: DO, w: 3.6 });
        T('GAMCHEON CULTURE VILLAGE', 0, 3.83, 0.14, '#d9d3c6', { font: PR, w: 3.6 });
      },
    );
    k.post = [2.95, 0.2];
    k.bulbs(
      [...Array(15)].map((_, i) => {
        const x = -3.15 + i * 0.45;
        return [x, Y(x) - 0.14, 0.28];
      }),
      0.06,
      ['#ffd58a', '#ffe7b8', '#ffc27a'],
    );
  },
  // 스테인리스 소용돌이 장식과 하늘색 안내판
  huinnyeoul(k) {
    const g = k.g,
      st = '#b3bcc2',
      X = 2.3;
    for (const s of S) {
      g.box(0.52, 2.3, 0.52, s * X, -1.4, 0, '#f1efe8')
        .box(0.62, 0.1, 0.62, s * X, 0.9, 0, '#dcd9cf')
        .box(0.54, 0.12, 0.54, s * X, 0.5, 0, '#4a86b8')
        .box(0.54, 0.05, 0.54, s * X, 0.38, 0, '#4a86b8');
      for (const d of [-0.11, 0.11]) g.cyl(0.05, 2.7, s * X + d, 0.9, 0, st, 8);
      // 소용돌이
      const sp = (cx, cy, r, a, t) =>
        [...Array(15)].map((_, i) => {
          const u = i / 14,
            q = a + t * u * 5.2,
            R = r * (1 - u * 0.72);
          return [cx + Math.cos(q) * R, cy + Math.sin(q) * R, 0];
        });
      k.pipe(
        [
          [s * X, 3.4],
          [s * 2.42, 4.1],
          [s * 2.2, 4.6],
          [s * 1.75, 4.72],
        ],
        0.05,
        st,
        6,
        18,
      );
      k.pipe(sp(s * 2.2, 4.98, 0.36, s > 0 ? 3.6 : -0.46, -s), 0.038, st, 5, 34)
        .pipe(sp(s * 1.02, 5.16, 0.3, s > 0 ? 3.5 : -0.36, -s), 0.034, st, 5, 34)
        .pipe(sp(s * 2.72, 4.36, 0.24, s > 0 ? 3.3 : -0.16, -s), 0.032, st, 5, 30);
    }
    k.pipe(
      [
        [-X, 3.6],
        [-1.6, 3.7],
        [0, 3.72],
        [1.6, 3.7],
        [X, 3.6],
      ],
      0.055,
      st,
      6,
      20,
    );
    k.slab(
      [
        [-2.02, 3.74],
        [-1.86, 4.76],
        [1.62, 4.76],
        [2.06, 3.74],
      ],
      0.06,
      0.16,
      '#8d989f',
      (c, T) => {
        c.fillStyle = grad(c, 3.7, 4.8, '#cdebf7', '#5db2e2');
        c.fillRect(-3, 3, 6, 2);
        for (const [x, y, r] of [
          [-1.5, 3.86, 0.2],
          [-1.2, 3.82, 0.15],
          [1.35, 3.84, 0.2],
          [1.66, 3.86, 0.16],
          [0.9, 3.8, 0.12],
        ])
          dot(c, x, y, r, 'rgba(255,255,255,.75)');
        line(
          c,
          [
            [-2.02, 3.74],
            [-1.86, 4.76],
            [1.62, 4.76],
            [2.06, 3.74],
          ],
          0.08,
          '#c5cdd2',
          1,
        );
        T('흰여울문화마을', -0.1, 4.4, 0.5, '#173a63', { font: JU, w: 3.2 });
        T('HUINNYEOUL CULTURE VILLAGE', -0.02, 4, 0.15, '#1f4d7c', { font: PR, w: 3.2 });
      },
    );
    k.slab(disc(0, 5.2, 0.46, 30), 0.05, 0.22, '#a9b3ba', c => {
      dot(c, 0, 5.2, 0.46, '#c9d1d6');
      dot(c, 0, 5.2, 0.4, '#2a6fb4');
      for (const [y, o] of [
        [5.32, 0],
        [5.16, 0.3],
        [5, 0.1],
      ])
        line(
          c,
          [...Array(13)].map((_, i) => [-0.3 + i * 0.05, y + Math.sin(i * 0.9 + o) * 0.035]),
          0.045,
          '#fff',
        );
    });
    k.post = [X, 0.34];
    k.bulbs(
      [...Array(11)].map((_, i) => [-2.1 + i * 0.42, 3.54 - 0.07 * Math.sin((i / 10) * Math.PI), 0.12]),
      0.055,
    );
  },
  // 나무판과 흰 판을 덧댄 담벼락 간판. 비탈을 오르는 빨간 차
  ibagu(k) {
    const g = k.g,
      wood = c => {
        fill(c, rc(-9, -2, 9, 9), '#6f3f29');
        for (let i = 0; i < 44; i++) {
          c.fillStyle = i % 3 == 1 ? '#7d4a31' : i % 3 ? '#744430' : '#66391f';
          c.fillRect(-9, -1.4 + i * 0.19, 18, 0.175);
        }
      };
    k.dull(() => {
      for (const s of S)
        k.slab(rc(s * 2.75 - 0.27, -1.4, s * 2.75 + 0.27, s > 0 ? 5.1 : 4.45), 0, 0.44, '#5a3220', wood);
    });
    const top = x => 4.55 + (x + 3.05) * 0.105,
      P = [
        [-3.05, 3.3],
        [3.05, 3.3],
        [3.05, top(3.05)],
        [-3.05, top(-3.05)],
      ];
    k.slab(P, 0.06, 0.36, '#8d877c', (c, T) => {
      fill(c, rc(-4, 3, 4, 6), '#f2eee4');
      for (let i = -8; i < 9; i++)
        line(
          c,
          [
            [i * 0.42, 3],
            [i * 0.42, 6],
          ],
          0.018,
          '#dcd6c8',
        );
      c.save();
      c.beginPath();
      [
        [-3.1, 3.2],
        [-2.1, 3.2],
        [-1.75, 3.42],
        [-2.05, 3.55],
        [-1.7, 3.7],
        [-2.15, 3.9],
        [-1.9, 4.05],
        [-2.3, 4.2],
        [-2.02, 4.42],
        [-2.4, 4.6],
        [-2.3, 4.9],
        [-3.1, 4.9],
      ].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      c.closePath();
      c.clip();
      wood(c);
      c.restore();
      c.save();
      c.beginPath();
      c.moveTo(3.1, 3.2);
      c.lineTo(0.9, 3.2);
      c.bezierCurveTo(1.4, 3.5, 1.7, 3.3, 2.1, 3.75);
      c.bezierCurveTo(2.3, 4.1, 2.7, 3.85, 3.1, 4.3);
      c.closePath();
      c.clip();
      wood(c);
      c.restore();
      T('초량 이바구길', 0.08, 4.18, 1, '#1d1a18', { font: PEN, st: 0.035, w: 3.2, rot: 0.05 });
      T('이바구 = 이야기', -0.62, 3.56, 0.24, '#b3362a', { font: JU });
    });
    const a = Math.atan(0.105);
    for (const z of [-0.16, 0.16])
      g.bar(new THREE.Vector3(-3.3, top(-3.3) + 0.1, z), new THREE.Vector3(3.5, top(3.5) + 0.1, z), 0.07, '#7f8a90');
    for (let i = 0; i < 12; i++) {
      const x = -3.1 + i * 0.56;
      g.box(0.08, 0.1, 0.44, x, top(x), 0, '#5d666b', 0, 0, a);
    }
    const X = 1.15,
      Y = top(1.15) + 0.62;
    g.rb(1.25, 0.78, 0.66, 0.12, X, Y, 0, '#d13b2c', 0, 0, a)
      .rb(1.27, 0.12, 0.68, 0.04, X + 0.03, Y - 0.24, 0, '#f4eee2', 0, 0, a)
      .rb(1.06, 0.1, 0.5, 0.04, X - 0.04, Y + 0.42, 0, '#8d2a20', 0, 0, a);
    for (const s of S)
      for (const d of [-0.36, 0.02, 0.4])
        g.rb(
          0.3,
          0.3,
          0.02,
          0.008,
          X + d * Math.cos(a) - 0.02,
          Y + 0.09 + d * Math.sin(a),
          s * 0.335,
          '#bfe0ea',
          0,
          0,
          a,
        );
    k.gl
      .ball(0.06, X + 0.64, Y + 0.02, 0.18, '#ffe9ae', 1, 1, 1, 7)
      .ball(0.06, X + 0.64, Y + 0.02, -0.18, '#ffe9ae', 1, 1, 1, 7);
    k.bulbs(
      [...Array(14)].map((_, i) => [-2.86 + i * 0.44, 3.24, 0.2]),
      0.06,
    );
  },
  // 계단 모양으로 깎은 갈색 판
  sasipgyedan(k) {
    const g = k.g;
    for (const s of S)
      k.slab(rc(s * 2.75 - 0.3, -1.4, s * 2.75 + 0.3, 3.4), 0, 0.46, '#2b2421', c => {
        fill(c, rc(-9, -2, 9, 9), '#3b322d');
        if (s > 0) {
          fill(c, rc(2.53, 1.1, 2.97, 2.5), '#e9e4d8');
          for (let i = 0; i < 9; i++)
            fill(c, rc(2.6, 1.2 + i * 0.09, 2.9 - (i % 3) * 0.05, 1.23 + i * 0.09), '#8d8578');
          fill(c, rc(2.6, 2.05, 2.9, 2.4), '#7a6a58');
        }
      });
    const P = [
      [-3.08, 3.35],
      [3.08, 3.35],
      [3.08, 4.3],
      [1.9, 4.3],
      [1.9, 4.62],
      [0.72, 4.62],
      [0.72, 4.94],
      [-0.46, 4.94],
      [-0.46, 5.26],
      [-3.08, 5.26],
    ];
    k.slab(P, 0.02, 0.52, '#2b2421', (c, T, m) => {
      c.fillStyle = grad(c, 3.3, 5.3, '#37302b', '#443a34');
      c.fillRect(-4, 3, 8, 3);
      if (m < 0) {
        T('40계단', -1.6, 4.32, 1.05, '#fffdf6', { font: BL, w: 2.7 });
      }
      T('문화관광 테마거리', 1.35, 3.98, 0.38, '#fbf8f1', { font: PR, w: 2.9 });
      T('40-GYEDAN CULTURE THEME STREET', 1.35, 3.62, 0.13, '#d3c9ba', { font: PR, w: 2.9 });
    });
    k.word('40', -2.22, 4.36, 1.5, 0.33, 0.1, '#fffdf6', '#8f857a', BL, { w: 1.35, bz: null }).word(
      '계단',
      -0.82,
      4.2,
      0.98,
      0.33,
      0.1,
      '#fffdf6',
      '#8f857a',
      BL,
      { w: 1.3 },
    );
    for (const s of S) {
      g.box(1, 0.52, 0.96, s * 2.86, -0.06, 0, '#7a4632').box(1.06, 0.07, 1.02, s * 2.86, 0.46, 0, '#935a42');
      for (let i = 0; i < 9; i++) g.box(0.02, 0.46, 0.98, s * 2.86 - 0.44 + i * 0.11, -0.03, 0, '#6a3a28');
    }
    k.post = [2.8, 0.44];
    k.bulbs(
      P.slice(2, 10).flatMap((p, i, L) =>
        i % 2
          ? []
          : [
              [p[0], p[1] + 0.05, 0.2],
              ...(L[i + 1] ? [1, 2].map(j => [lerp(p[0], L[i + 1][0], j / 3), p[1] + 0.05, 0.2]) : []),
            ],
      ),
      0.055,
    );
  },
  // 붉은 철골에 볼트. 공구 거리였던 자리의 커피 주전자
  jeonpo(k) {
    const g = k.g,
      R = '#c4493b',
      D = '#a23a2f',
      H = (a, b, w = 0.34) => {
        const A = new THREE.Vector3(...a),
          B = new THREE.Vector3(...b),
          d = B.clone().sub(A),
          l = Math.hypot(d.x, d.y),
          n = new THREE.Vector3(-d.y / l, d.x / l, 0).multiplyScalar(w / 2);
        for (const s of S) {
          const o = n.clone().multiplyScalar(s);
          const p = A.clone().add(o),
            q = B.clone().add(o),
            ang = Math.atan2(d.y, d.x);
          g.box(l, 0.07, 0.42, (p.x + q.x) / 2, (p.y + q.y) / 2 - 0.035, 0, R, 0, 0, ang);
        }
        g.box(l, w, 0.07, (A.x + B.x) / 2, (A.y + B.y) / 2 - w / 2, 0, D, 0, 0, Math.atan2(d.y, d.x));
      },
      T = x => 4.92 - (x + 3.1) * 0.155;
    H([-2.78, -1.4, 0], [-2.78, T(-2.78), 0]);
    H([2.78, -1.4, 0], [2.78, T(2.78), 0]);
    H([-3.2, 3.42, 0], [3.2, 3.42, 0], 0.26);
    H([-3.5, T(-3.5), 0], [3.5, T(3.5), 0], 0.34);
    k.slab(
      [
        [-2.6, 3.56],
        [2.6, 3.56],
        [2.6, T(2.6) - 0.17],
        [-2.6, T(-2.6) - 0.17],
      ],
      0,
      0.1,
      '#a23a2f',
      c => {
        fill(c, rc(-4, 3, 4, 6), '#bfe0d6');
        for (let i = -2; i < 3; i++)
          line(
            c,
            [
              [i * 1.04 + 0.52, 3.5],
              [i * 1.04 + 0.52, 5],
            ],
            0.07,
            R,
          );
        line(c, rc(-2.6, 3.56, 2.6, 3.6), 0.06, R);
        c.lineWidth = 0.035;
        c.strokeStyle = '#fff';
        c.fillStyle = '#fff';
        // 잔, 콩, 드리퍼
        const cup = (x, y, s) => {
          c.strokeRect(x - 0.16 * s, y - 0.12 * s, 0.32 * s, 0.24 * s);
          c.beginPath();
          c.arc(x + 0.2 * s, y, 0.07 * s, -1.5, 1.5);
          c.stroke();
          for (const d of [-0.07, 0.05])
            line(
              c,
              [
                [x + d * s, y + 0.18 * s],
                [x + (d + 0.03) * s, y + 0.25 * s],
                [x + d * s, y + 0.32 * s],
              ],
              0.022,
              '#fff',
            );
        };
        cup(-2.05, 3.95, 1.15);
        cup(1.05, 3.76, 0.7);
        c.beginPath();
        c.moveTo(-1.2, 4.25);
        c.lineTo(-0.8, 4.25);
        c.lineTo(-0.95, 3.98);
        c.lineTo(-1.05, 3.98);
        c.closePath();
        c.stroke();
        c.strokeRect(-1.14, 3.72, 0.28, 0.2);
        for (const [x, y, a] of [
          [-0.1, 3.95, 0.5],
          [0.14, 3.8, -0.6],
          [2.05, 3.74, 0.4],
        ]) {
          c.save();
          c.translate(x, y);
          c.rotate(a);
          c.beginPath();
          c.ellipse(0, 0, 0.13, 0.09, 0, 0, 7);
          c.stroke();
          c.beginPath();
          c.moveTo(-0.11, 0);
          c.quadraticCurveTo(0, 0.05, 0.11, 0);
          c.stroke();
          c.restore();
        }
      },
    );
    const a = -Math.atan(0.155);
    k.word('전포카페거리', 0.25, T(0.25) + 0.66, 0.86, 0.06, 0.24, '#ffffff', '#4c5458', BL, { w: 4.4, rot: a });
    g.box(4.6, 0.05, 0.3, 0.25, T(0.25) + 0.16, 0.06, '#8f999e', 0, 0, a);
    for (const s of S)
      for (const y of [0.5, 1.5, 2.5, 3.1])
        for (const d of [-0.16, 0.16])
          g.cyl(0.035, 0.05, s * 2.78 + d * 0.9, y, 0.215, '#7d2b22', 6, 0.035, 0, Math.PI / 2);
    // 금빛 주전자
    const x = -2.55,
      y = T(-2.55) + 0.2,
      q = '#d9a63c';
    g.cyl(0.3, 0.42, x, y, 0, q, 14, 0.2)
      .cyl(0.2, 0.05, x, y + 0.42, 0, '#b98628', 14)
      .ball(0.045, x, y + 0.5, 0, '#3a2b1c')
      .tor(0.2, 0.03, x + 0.36, y + 0.24, 0, '#b98628', 0, 0, -1.57, Math.PI);
    k.pipe(
      [
        [x - 0.26, y + 0.08],
        [x - 0.5, y + 0.12],
        [x - 0.56, y + 0.4],
        [x - 0.74, y + 0.46],
      ],
      0.035,
      q,
      6,
      14,
    );
    // 볼트 로봇
    {
      const x = -3.62,
        z = 0.5,
        m = '#9aa4aa';
      for (const s of S)
        g.cyl(0.07, 0.5, x + s * 0.13, 0, z, '#c79a3a', 8)
          .cyl(0.1, 0.09, x + s * 0.13, 0.24, z, m, 6)
          .rb(0.17, 0.1, 0.28, 0.04, x + s * 0.13, 0.05, z + 0.05, '#6f787d');
      g.cyl(0.25, 0.48, x, 0.5, z, m, 6)
        .cyl(0.27, 0.07, x, 0.6, z, '#c79a3a', 6)
        .cyl(0.27, 0.07, x, 0.82, z, '#c79a3a', 6)
        .cyl(0.08, 0.1, x, 0.98, z, '#6f787d', 8);
      for (const s of S)
        g.cyl(0.055, 0.44, x + s * 0.34, 0.5, z + 0.05, '#c79a3a', 8, 0.055, 0, 0.35, s * 0.22).ball(
          0.085,
          x + s * 0.4,
          0.5,
          z + 0.13,
          m,
          1,
          1,
          1,
          8,
        );
      g.cyl(0.24, 0.2, x, 1.07 + 0.13, z, m, 18, 0.24, 0, Math.PI / 2)
        .cyl(0.2, 0.03, x, 1.285, z + 0.11, '#f4efe2', 18, 0.2, 0, Math.PI / 2)
        .box(0.025, 0.15, 0.01, x + 0.03, 1.3, z + 0.135, '#c0392b', 0, 0, -0.6)
        .cyl(0.12, 0.1, x, 1.52, z, '#6f787d', 6);
      for (const s of S) g.ball(0.02, x + s * 0.08, 1.25, z + 0.135, '#222', 1, 1, 0.4, 6);
    }
    k.post = [2.78, 0.3];
    k.bulbs(
      [...Array(14)].map((_, i) => [-2.86 + i * 0.44, 3.2, 0.16]),
      0.06,
    );
  },
  // 길 모양으로 구부린 파란 관과 큰 글자
  haeridan(k) {
    const g = k.g,
      b = '#5f9bd0',
      r = 0.17;
    k.pipe(
      [
        [-2.85, -1.4],
        [-2.85, 1],
        [-2.85, 3],
        [-2.85, 4.4],
        [-2.72, 4.95],
        [-2.25, 5.18],
        [-1.2, 5.2],
        [0, 5.2],
        [0.9, 5.2],
      ],
      r,
      b,
      8,
      44,
    );
    k.pipe(
      [
        [0.9, 5.2],
        [1.55, 5.2],
        [2.15, 5.16],
        [2.5, 4.86],
        [2.2, 4.56],
        [1.6, 4.5],
        [1.28, 4.24],
        [1.56, 3.96],
        [2.2, 3.9],
        [2.72, 3.72],
        [2.85, 3.3],
        [2.85, 2.2],
        [2.85, 1],
        [2.85, -1.4],
      ],
      r,
      b,
      8,
      64,
    );
    g.box(4, 0.12, 0.3, -0.78, 3.42, 0, '#eef2f4');
    for (const x of [-2.4, -0.8, 0.8]) g.box(0.05, 1.75, 0.05, x, 3.45, -0.1, '#d5dde2');
    k.word('해리단길', -0.76, 4.12, 1.32, 0.05, 0.28, ['#2f7fc4', '#fdfdfb', '#fdfdfb', '#fdfdfb'], '#93a4b1', BL, {
      w: 3.7,
    });
    k.word('#', -2.06 - 0.86, 5.62, 0.7, 0.02, 0.16, '#2f7fc4', '#1f5a90', BL);
    // 나무 화살표 팻말
    const x = -3.55,
      z = 0.4;
    g.box(0.12, 2.9, 0.12, x, -0.1, z, '#5a3e2b');
    k.dull(() => {
      for (const [i, [t, d, s]] of [
        ['해리단길', '0.00km', -1],
        ['황리단길', '76.03km', 1],
        ['객리단길', '266.57km', -1],
      ].entries()) {
        const y = 2.52 - i * 0.4,
          P =
            s > 0
              ? [
                  [x - 0.72, y - 0.15],
                  [x + 0.62, y - 0.15],
                  [x + 0.84, y],
                  [x + 0.62, y + 0.15],
                  [x - 0.72, y + 0.15],
                ]
              : [
                  [x + 0.72, y - 0.15],
                  [x + 0.72, y + 0.15],
                  [x - 0.62, y + 0.15],
                  [x - 0.84, y],
                  [x - 0.62, y - 0.15],
                ];
        k.slab(P, z + 0.09, 0.06, '#8c6a49', (c, T) => {
          fill(c, rc(x - 1, y - 0.3, x + 1, y + 0.3), '#b99467');
          for (let j = 0; j < 5; j++)
            line(
              c,
              [
                [x - 1, y - 0.13 + j * 0.065],
                [x + 1, y - 0.12 + j * 0.06],
              ],
              0.008,
              '#a27f55',
            );
          T(t, x - 0.24, y - 0.005, 0.21, '#fffaf0', { font: DO });
          T(d, x + 0.38, y - 0.01, 0.13, '#fffaf0', { font: PR });
        });
      }
    });
    k.post = [2.85, 0.22];
    k.bulbs(
      [...Array(12)].map((_, i) => [-2.4 + i * 0.4, 5.42 - 0.03 * Math.sin(i), 0]),
      0.06,
    );
  },
  // 여기는 망미골목입니다. 청록 지도판 아래에 처마 모양
  mangmi(k, o) {
    const g = k.g,
      be = '#a38c73';
    k.dull(() => {
      for (const s of S)
        k.slab(rc(s * 2.75 - 0.3, -1.4, s * 2.75 + 0.3, 3.5), 0, 0.36, '#998672', c => {
          fill(c, rc(-9, -2, 9, 9), be);
          fill(c, rc(-9, -2, 9, 0.55), '#77747c');
        });
      k.slab(rc(-3.05, 3.4, 3.05, 4.72), 0, 0.36, '#998672', (c, T) => {
        fill(c, rc(-4, 3, 4, 5), be);
        if (c) T('mangmi alleys', -1.9, 3.57, 0.18, '#f3eadd', { font: PR });
      });
    });
    k.word('여기는', -2.42, 4.42, 0.3, 0.21, 0.05, '#fffdf7', '#6d5c49', DO, { n: 2, bz: -0.21 })
      .word('망미골목', -1.42, 3.98, 0.7, 0.21, 0.06, '#fffdf7', '#6d5c49', DO, { w: 2.5, n: 2, bz: -0.21 })
      .word('입니다', -0.42, 3.58, 0.28, 0.21, 0.05, '#fffdf7', '#6d5c49', DO, { n: 2, bz: -0.21 });
    const E = soft(
      [
        [0.25, 3.55],
        [0.42, 3.28],
        [0.5, 3.02],
        [0.62, 2.98],
        [0.9, 3.16],
        [1.3, 3.24],
        [1.65, 3.25],
        [2, 3.22],
        [2.35, 3.12],
        [2.6, 2.96],
        [2.75, 3],
        [2.8, 3.3],
        [2.95, 3.55],
      ],
      5,
    );
    k.slab([...E, [2.95, 4.95], [0.25, 4.95]], 0.26, 0.12, '#1c6f6b', c => {
      fill(c, rc(0, 2, 4, 6), '#2b9a94');
      // 실제 골목 길 모양
      const W = o?.ways;
      c.save();
      c.beginPath();
      c.rect(0.4, 3.55, 2.4, 1.28);
      c.clip();
      if (W)
        for (const w of W)
          line(
            c,
            w.p.map(([x, z]) => [1.6 + (x - o.c[0]) * 0.0125, 4.2 - (z - o.c[1]) * 0.0125]),
            w.w > 7 ? 0.085 : 0.05,
            '#f4fbf9',
          );
      else
        for (const L of [
          [
            [0.5, 3.75],
            [2.7, 4.5],
          ],
          [
            [0.9, 4.7],
            [1.1, 3.7],
          ],
          [
            [1.6, 4.8],
            [1.85, 3.8],
          ],
          [
            [2.2, 4.8],
            [2.4, 4],
          ],
        ])
          line(c, L, 0.07, '#f4fbf9');
      c.restore();
      dot(c, 1.6, 4.2, 0.075, '#e2553f');
      for (let i = 0; i < 9; i++) fill(c, rc(0.72 + i * 0.24, 3.26, 0.83 + i * 0.24, 3.44), '#1f7d78');
    });
    // 책 더미와 고양이
    let y = 4.72;
    for (const [w, h, c, x, a] of [
      [1, 0.16, '#2c5d8a', -1.9, 0.08],
      [0.92, 0.14, '#e9b43a', -1.86, -0.1],
      [0.86, 0.17, '#b9493f', -1.93, 0.12],
      [0.7, 0.12, '#3f8a63', -1.88, -0.04],
    ]) {
      g.rb(w, h, 0.5, 0.02, x, y + h / 2, 0, c, a).box(
        w - 0.05,
        h - 0.05,
        0.02,
        x + Math.sin(a) * 0.25,
        y + 0.025,
        Math.cos(a) * 0.25,
        '#fbf8ef',
        a,
      );
      y += h;
    }
    g.ball(0.17, -1.9, y + 0.13, 0, '#e8a04c', 0.85, 1.25, 0.8, 12).ball(
      0.115,
      -1.72,
      y + 0.31,
      0.06,
      '#e8a04c',
      0.92,
      1,
      1,
      12,
    );
    for (const s of S)
      g.cone(0.045, 0.09, -1.72 + s * 0.065, y + 0.38, 0.06, '#d98c35', 5).ball(
        0.013,
        -1.72 + s * 0.04,
        y + 0.33,
        0.165,
        '#1f1c1b',
        1,
        1,
        1,
        6,
      );
    k.pipe(
      [
        [-2.08, y + 0.08, 0],
        [-2.28, y + 0.1, 0.05],
        [-2.32, y + 0.28, 0.05],
      ],
      0.03,
      '#d98c35',
      6,
      10,
    );
    k.bulbs(
      [...Array(14)].map((_, i) => [-2.86 + i * 0.44, 3.34, 0.2]).filter(p => p[0] < 0.3),
      0.06,
    ).bulbs(
      [...Array(8)].map((_, i) => [0.3 + i * 0.37, 5.02, 0.26]),
      0.06,
    );
  },
  // 흰 트러스에 둥근 무지개 간판, 풍선 등
  pnu(k) {
    const g = k.g,
      w = '#eceff0',
      V = (...a) => new THREE.Vector3(...a);
    for (const s of S) {
      const x = s * 2.75;
      for (const a of S) for (const b of S) g.box(0.055, 6.6, 0.055, x + a * 0.17, -1.4, b * 0.17, w);
      for (let i = 0; i < 15; i++) {
        const y = -0.2 + i * 0.36,
          q = i % 2 ? 1 : -1;
        for (const b of S) g.bar(V(x - 0.17 * q, y, b * 0.17), V(x + 0.17 * q, y + 0.36, b * 0.17), 0.032, w);
      }
      g.box(0.6, 0.1, 0.6, x, -0.02, 0, '#8f979b');
    }
    for (const a of [4.84, 5.18]) for (const b of S) g.box(5.84, 0.055, 0.055, 0, a, b * 0.17, w);
    for (let i = 0; i < 16; i++) {
      const x = -2.9 + i * 0.3625,
        q = i % 2 ? 1 : 0;
      for (const b of S) g.bar(V(x, q ? 4.86 : 5.2, b * 0.17), V(x + 0.3625, q ? 5.2 : 4.86, b * 0.17), 0.03, w);
    }
    k.slab(disc(0, 5.35, 1.02, 40), 0, 0.44, '#6d5a48', (c, T) => {
      const R = ['#d6453d', '#ee8f3a', '#f3cf4c', '#58a85a', '#3f86c8', '#6a57a8'];
      R.forEach((q, i) => dot(c, 0, 5.35, 1.02 - i * 0.042, q));
      dot(c, 0, 5.35, 0.77, '#ead9b6');
      T('젊음의', 0, 5.6, 0.46, '#a8691f', { font: JU });
      T('거리', 0, 5.13, 0.5, '#a8691f', { font: JU });
    });
    k.slab(rc(-1.75, 3.52, 1.75, 4.12), 0, 0.14, '#8f979b', (c, T) => {
      fill(c, rc(-3, 3, 3, 5), '#21395c');
      T('부산대 앞 골목', 0, 3.83, 0.42, '#ffffff', { font: DO, w: 3.2 });
    });
    for (const s of S) g.box(0.03, 0.75, 0.03, s * 1.5, 4.1, 0, '#6d7478');
    const C = ['#7fe0c4', '#b8a2f0', '#ff8fb3', '#ffb46b', '#8fd16a', '#6fb4f2', '#f4f0e4'];
    [
      [-2.3, 4.42, 0.24],
      [-1.95, 3.95, 0.15],
      [-2.42, 3.86, 0.13],
      [-1.35, 4.5, 0.17],
      [2.28, 4.4, 0.25],
      [1.98, 3.9, 0.14],
      [2.4, 3.72, 0.16],
      [1.3, 4.48, 0.16],
      [-0.72, 4.36, 0.12],
      [0.74, 4.36, 0.12],
    ].forEach(([x, y, r], i) => {
      g.box(0.012, 5 - y, 0.012, x, y, 0.24, '#5c6469');
      k.gl.ball(r, x, y, 0.24, C[i % 7], 1, 1, 1, 12);
    });
    k.post = [2.75, 0.32];
  },
};
export const HASGATE = id => !!G[id];
// L: [{id, m(자리 행렬), o(지도 자료)}]. 골목 하나에는 크게, 도시에는 열두 개를 작은 그림 한 장으로
export function gates(L, px = 128) {
  const A = new Atlas(px),
    K = L.map(e => {
      const k = new Kit(A);
      G[e.id](k, e.o);
      return k;
    });
  A.done();
  const N = new THREE.Matrix3(),
    v = new THREE.Vector3();
  const face = (o, M) => {
    const g = new THREE.BufferGeometry(),
      n = o.p.length / 3,
      P = new Float32Array(n * 3),
      Q = new Float32Array(n * 3),
      T = new Float32Array(n * 2);
    N.getNormalMatrix(M);
    for (let i = 0; i < n; i++) {
      v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2])
        .applyMatrix4(M)
        .toArray(P, i * 3);
      v.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2])
        .applyMatrix3(N)
        .normalize()
        .toArray(Q, i * 3);
      const [a, b] = A.uv(o.q[i * 3], o.q[i * 3 + 1], o.q[i * 3 + 2]);
      T[i * 2] = a;
      T[i * 2 + 1] = b;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
    g.computeBoundingSphere();
    return g;
  };
  return L.map((e, i) => {
    const k = K[i],
      o = [],
      mk = (g, m, c = true) => {
        const q = new THREE.Mesh(g, m);
        q.castShadow = c;
        q.receiveShadow = c;
        o.push(q);
        return q;
      },
      mf = al =>
        cut(
          new THREE.MeshLambertMaterial({
            map: A.tex,
            emissive: '#ffffff',
            emissiveMap: A.tex,
            emissiveIntensity: 0.16,
            alphaTest: al ? 0.5 : 0,
            side: al ? THREE.DoubleSide : THREE.FrontSide,
          }),
          al ? 'gl' : 'gf',
        ),
      b = cut(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#000000' }), 'gb'),
      m1 = mf(0),
      g = k.g.geo().applyMatrix4(e.m);
    g.computeBoundingSphere();
    mk(g, b);
    mk(face(k.f, e.m), m1);
    if (k.d.p.length) {
      const q = mf(0);
      q.emissiveIntensity = 0.14;
      mk(face(k.d, e.m), q);
    }
    let m2 = null;
    if (k.l.p.length) mk(face(k.l, e.m), (m2 = mf(1)));
    const u = k.gl.geo().applyMatrix4(e.m);
    u.computeBoundingSphere();
    const m3 = cut(
      patch(new THREE.MeshBasicMaterial({ vertexColors: true }), {
        key: 'gu',
        vh: 'varying vec3 vViewPosition;',
        vb: 'vViewPosition=-(modelViewMatrix*vec4(transformed,1.)).xyz;',
        fh: 'varying vec3 vViewPosition;',
      }),
      'gu',
    );
    mk(u, m3, false);
    // v: 0 꺼짐, 1 켜짐. hi면 전구를 더 밝게 두어 번지게 한다
    const lit = (v, hi = 1, b = v) => {
      for (const m of [m1, m2]) if (m) m.emissiveIntensity = lerp(m == m2 ? 0.34 : 0.2, m == m2 ? 0.84 : 0.88, v);
      m3.color.setScalar(lerp(0.34, hi > 1 ? 2 : 1.1, b));
    };
    lit(0);
    return { o, lit, post: k.post };
  });
}
