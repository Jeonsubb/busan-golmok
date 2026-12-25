// 골목 살림: 고무대야 화분, 소주 상자, 장독, 빨래, 배달 오토바이. 벽에 붙여 한 덩어리로 만든다
import { Geo, matC, rng } from './util.js';
const GR = ['#4c8a4e', '#6ba257', '#3f7a4a', '#86b064'],
  CR = ['#3c7f4c', '#2f63a6', '#c33b2b', '#d6a52c'],
  CL = ['#c9473a', '#f2efe6', '#2c5d8a', '#e9b43a', '#e58fa0', '#7fb7cf', '#6f8f6a'];
// 칸 하나: u는 벽을 따라, v는 벽에서 길 쪽으로, h는 높이
const K = {
  basin(o, r) {
    o.cy(0.2, 0.24, 0, 0, 0.32, '#b4382a', 14, 0.27);
    o.cy(0.245, 0.015, 0, 0.225, 0.32, '#5b4635', 14);
    const f = r() < 0.45 ? ['#e06a7e', '#f0c64a', '#f4efe6', '#c9473a'][(r() * 4) | 0] : 0;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9,
        d = i ? 0.13 : 0;
      o.ic(0.075 + r() * 0.035, Math.cos(a) * d, 0.3 + r() * 0.1, 0.32 + Math.sin(a) * d, GR[(r() * 4) | 0], 1.25);
      if (f && i % 2) o.bl(0.032, Math.cos(a) * d, 0.43 + r() * 0.05, 0.32 + Math.sin(a) * d + 0.03, f);
    }
  },
  leek(o, r) {
    o.b(0.66, 0.24, 0.38, 0, 0, 0.3, '#eef0ec');
    o.b(0.58, 0.02, 0.3, 0, 0.225, 0.3, '#5b4635');
    for (let i = 0; i < 12; i++)
      o.b(
        0.022,
        0.2 + r() * 0.14,
        0.022,
        -0.24 + i * 0.044,
        0.23,
        0.3 + (r() - 0.5) * 0.2,
        GR[(r() * 4) | 0],
        0,
        (r() - 0.5) * 0.3,
        (r() - 0.5) * 0.3,
      );
  },
  onggi(o, r) {
    for (const [u, v, s] of [
      [-0.3, 0.32, 1],
      [0.16, 0.36, 0.78],
      [0.5, 0.26, 0.6],
    ]) {
      o.cy(0.15 * s, 0.24 * s, u, 0, v, '#5e3a28', 14, 0.24 * s);
      o.cy(0.24 * s, 0.17 * s, u, 0.24 * s, v, '#6a4330', 14, 0.17 * s);
      o.cy(0.2 * s, 0.045 * s, u, 0.41 * s, v, '#4c2e20', 14, 0.17 * s);
      o.bl(0.035 * s, u, 0.47 * s, v, '#4c2e20');
    }
  },
  crate(o, r) {
    const n = 2 + ((r() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const c = CR[(r() * 4) | 0];
      o.b(0.5, 0.3, 0.36, (r() - 0.5) * 0.04, i * 0.305, 0.28, c);
      o.b(0.42, 0.07, 0.37, (r() - 0.5) * 0.02, i * 0.305 + 0.17, 0.28, '#1d2a24');
    }
    for (let i = 0; i < 8; i++) {
      const u = -0.18 + (i % 4) * 0.12,
        v = 0.2 + (i >> 2) * 0.15;
      o.cy(0.036, 0.13, u, n * 0.305 - 0.06, v, '#2f7a48', 8);
      o.cy(0.013, 0.08, u, n * 0.305 + 0.07, v, '#2f7a48', 6);
    }
  },
  chair(o, r) {
    const n = 1 + ((r() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const u = (i - 0.5 * (n - 1)) * 0.62,
        c = ['#2f63a6', '#c33b2b', '#3c7f4c'][(r() * 3) | 0],
        d = (r() - 0.5) * 0.7;
      o.at(u, 0.42, d);
      o.b(0.38, 0.035, 0.36, 0, 0.38, 0, c);
      o.b(0.36, 0.34, 0.03, 0, 0.44, -0.17, c, 0, -0.12);
      for (const a of [-1, 1]) for (const b of [-1, 1]) o.b(0.035, 0.38, 0.035, a * 0.16, 0, b * 0.15, c);
    }
    o.at(0, 0, 0);
  },
  gas(o) {
    for (const u of [-0.2, 0.2]) {
      o.cy(0.155, 0.78, u, 0, 0.26, '#a7afb1', 14);
      o.bl(0.153, u, 0.78, 0.26, '#a7afb1', 0.55);
      o.cy(0.07, 0.1, u, 0.84, 0.26, '#7d878a', 10);
      o.b(0.32, 0.1, 0.012, u, 0.42, 0.415, '#c33b2b', 0);
    }
  },
  brick(o, r) {
    for (let i = 0; i < 9; i++) {
      const l = i < 4 ? 0 : i < 7 ? 1 : 2,
        k = i < 4 ? i : i < 7 ? i - 4 : i - 7;
      o.cy(0.125, 0.2, -0.4 + k * 0.265 + l * 0.13, l * 0.205, 0.25, i % 5 == 3 ? '#cfc4b4' : '#35312f', 12);
    }
  },
  meter(o) {
    o.b(0.26, 0.36, 0.13, 0, 1.35, 0.07, '#c9cecb');
    o.cy(0.075, 0.03, 0, 1.5, 0.14, '#eef2f1', 12);
    o.b(0.03, 2.4, 0.03, 0.2, 0.3, 0.03, '#9aa1a0');
    o.b(0.34, 0.03, 0.03, 0.04, 1.74, 0.03, '#9aa1a0');
  },
  post(o, r) {
    o.b(0.3, 0.24, 0.13, 0, 1.2, 0.07, '#c23a2c');
    o.b(0.2, 0.018, 0.012, 0, 1.37, 0.14, '#4d150e');
    o.b(0.17, 0.24, 0.012, (r() - 0.5) * 0.6 + 0.45, 1.25, 0.01, '#f1ead8');
  },
  bill(o, r) {
    for (let i = 0; i < 3; i++) {
      const u = -0.42 + i * 0.42,
        w = 0.32,
        h = 0.44,
        y = 1.12 + (r() - 0.5) * 0.16;
      o.b(
        w,
        h,
        0.012,
        u,
        y,
        0.012,
        ['#f4eedd', '#f0c95a', '#dfe7e4', '#e7b7a2'][(r() * 4) | 0],
        0,
        0,
        (r() - 0.5) * 0.06,
      );
      o.b(w * 0.7, 0.05, 0.014, u, y + h * 0.72, 0.013, '#b5382c');
      for (let k = 0; k < 3; k++)
        o.b(w * (0.4 + r() * 0.3), 0.022, 0.014, u, y + h * (0.2 + k * 0.14), 0.013, '#4b5358');
    }
  },
  wash(o, r) {
    for (const u of [-1.05, 1.05]) {
      o.cy(0.03, 1.95, u, 0, 0.42, '#8d9599', 7);
      o.b(0.04, 0.04, 0.5, u, 1.9, 0.42, '#8d9599');
    }
    for (const v of [0.24, 0.6]) o.b(2.1, 0.012, 0.012, 0, 1.93, v, '#2b2f33');
    let u = -0.85;
    while (u < 0.8) {
      const w = 0.26 + r() * 0.18,
        h = 0.36 + r() * 0.3,
        v = r() < 0.5 ? 0.24 : 0.6;
      o.b(w, h, 0.02, u + w / 2, 1.93 - h, v, CL[(r() * 7) | 0]);
      u += w + 0.07;
    }
  },
  scoot(o, r) {
    const c = ['#d8dedd', '#c9473a', '#2c5d8a', '#2f363c'][(r() * 4) | 0],
      b = ['#d6493a', '#e9b43a', '#3f8a63'][(r() * 3) | 0],
      v = 0.42;
    for (const u of [-0.6, 0.62]) {
      o.to(0.17, 0.065, u, 0.23, v, '#1f2326');
      o.bx(0.09, 0.12, u, 0.23, v, '#aab2b4');
    }
    o.b(0.62, 0.08, 0.26, 0.08, 0.24, v, '#2b3034');
    o.r(0.72, 0.34, 0.3, 0.09, -0.42, 0.3, v, c);
    o.r(0.56, 0.1, 0.27, 0.045, -0.36, 0.65, v, '#23272a');
    o.r(0.09, 0.62, 0.34, 0.04, 0.47, 0.3, v, c, 0, 0, 0.22);
    o.r(0.34, 0.07, 0.15, 0.03, 0.64, 0.42, v, c);
    o.b(0.04, 0.34, 0.04, 0.42, 0.8, v, '#4a4f53', 0, 0, 0.2);
    o.b(0.04, 0.04, 0.58, 0.38, 1.1, v, '#23272a');
    o.bl(0.075, 0.5, 0.98, v, '#fbf4d8');
    o.r(0.44, 0.4, 0.42, 0.04, -0.68, 0.76, v, b);
    o.b(0.445, 0.05, 0.425, -0.68, 0.96, v, '#fbf7ec');
  },
  bike(o, r) {
    const c = ['#2c5d8a', '#c9473a', '#3f8a63', '#e9b43a'][(r() * 4) | 0],
      v = 0.26,
      p = (a, b, t = 0.032, k = c) => o.ba(a, b, v, t, k);
    for (const u of [-0.52, 0.52]) {
      o.to(0.32, 0.022, u, 0.34, v, '#24282b');
      o.bl(0.04, u, 0.34, v, '#8d9599');
    }
    p([-0.52, 0.34], [-0.12, 0.36]);
    p([-0.12, 0.36], [0.36, 0.78]);
    p([-0.12, 0.36], [-0.24, 0.8]);
    p([-0.24, 0.72], [0.38, 0.74]);
    p([-0.52, 0.34], [-0.22, 0.7]);
    p([0.52, 0.34], [0.38, 0.84]);
    p([0.38, 0.84], [0.36, 0.98]);
    o.b(0.22, 0.05, 0.13, -0.25, 0.8, v, '#24282b');
    o.b(0.05, 0.03, 0.46, 0.34, 0.98, v, '#24282b');
    o.b(0.28, 0.2, 0.3, 0.6, 0.72, v, '#a5784d');
  },
  cart(o, r) {
    o.b(1.1, 0.07, 0.62, 0, 0.34, 0.42, '#8a6a47');
    for (const u of [-0.28, 0.3]) o.to(0.17, 0.045, u, 0.2, 0.76, '#23272a');
    o.b(0.04, 0.7, 0.04, 0.62, 0.34, 0.16, '#6d7577', 0, 0, -0.3);
    o.b(0.04, 0.7, 0.04, 0.62, 0.34, 0.68, '#6d7577', 0, 0, -0.3);
    o.b(0.04, 0.04, 0.56, 0.72, 1, 0.42, '#6d7577');
    for (let i = 0; i < 4; i++)
      o.b(
        0.4 + r() * 0.1,
        0.26,
        0.42,
        -0.26 + (i % 2) * 0.48,
        0.41 + (i >> 1) * 0.265,
        0.42,
        ['#b98a5a', '#c79a68', '#eef0ec'][(r() * 3) | 0],
        (r() - 0.5) * 0.12,
      );
  },
  tub(o, r) {
    for (const [u, c] of [
      [-0.34, '#b4382a'],
      [0.34, '#2f63a6'],
    ]) {
      o.cy(0.26, 0.2, u, 0, 0.4, c, 16, 0.33);
      o.cy(0.3, 0.012, u, 0.165, 0.4, '#8fb9c6', 16);
      for (let i = 0; i < 3; i++)
        o.bl(
          0.09,
          u + (i - 1) * 0.14,
          0.19,
          0.4 + (r() - 0.5) * 0.24,
          ['#8fa6b5', '#c9d3d8', '#e59b84'][(r() * 3) | 0],
          0.35,
          1.5,
          0.55,
        );
    }
  },
  ice(o, r) {
    for (let i = 0; i < 4; i++) {
      const l = i >> 1;
      o.b(0.52, 0.24, 0.36, -0.28 + (i % 2) * 0.55 + (r() - 0.5) * 0.03, l * 0.27, 0.28, '#f1f3f0');
      o.b(0.54, 0.035, 0.38, -0.28 + (i % 2) * 0.55, l * 0.27 + 0.235, 0.28, '#dfe5e4');
      o.b(0.5, 0.05, 0.37, -0.28 + (i % 2) * 0.55, l * 0.27 + 0.1, 0.28, '#2f63a6');
    }
  },
  buoy(o, r) {
    for (const [u, h, c] of [
      [-0.25, 0.17, '#ef7a2c'],
      [0.1, 0.17, '#ef7a2c'],
      [-0.08, 0.44, '#f2d04a'],
      [0.42, 0.14, '#f4efe6'],
    ])
      o.bl(h > 0.3 ? 0.16 : 0.17, u, h, 0.28, c);
    o.to(0.2, 0.03, 0.5, 0.05, 0.42, '#d9c49a', Math.PI / 2);
    o.to(0.16, 0.03, 0.5, 0.1, 0.42, '#d9c49a', Math.PI / 2);
  },
  bench(o) {
    o.b(1.4, 0.06, 0.4, 0, 0.4, 0.34, '#9a7650');
    o.b(1.4, 0.06, 0.05, 0, 0.62, 0.13, '#9a7650');
    o.b(1.4, 0.06, 0.05, 0, 0.76, 0.12, '#9a7650');
    for (const u of [-0.55, 0.55]) {
      o.b(0.06, 0.4, 0.36, u, 0, 0.34, '#3a4247');
      o.b(0.05, 0.5, 0.05, u, 0.4, 0.12, '#3a4247');
    }
  },
  // 물고기 떼가 벽을 따라 헤엄친다
  shoal(o, r) {
    const c = ['#2f63a6', '#e9b43a', '#d6493a', '#f4efe6', '#3f8a63', '#7fb7cf'];
    for (let i = 0; i < 13; i++) {
      const t = i / 12,
        u = -1.1 + t * 2.2 + (r() - 0.5) * 0.12,
        h = 1.35 + Math.sin(t * 5) * 0.28 + (r() - 0.5) * 0.34,
        k = c[(r() * 6) | 0];
      o.bl(0.085, u, h, 0.04, k, 0.55, 1.5, 0.3);
      o.b(0.06, 0.09, 0.02, u - 0.14, h - 0.045, 0.03, k, 0, 0, 0.75);
    }
  },
};
const KIT = {
  hill: 'basin5 leek3 onggi3 wash2 chair2 brick2 gas2 meter3 post2 shoal2 scoot1',
  sea: 'basin4 leek2 onggi3 wash3 buoy3 chair2 gas1 meter2 post2 bench1',
  market: 'crate4 ice3 tub3 chair3 cart3 basin2 scoot2 meter2 bill2 leek1',
  cafe: 'scoot3 bike3 basin3 crate2 chair2 meter2 bill3 post2 bench2 leek1',
};
const FLAT = new Set(['meter', 'post', 'bill', 'shoal']),
  WIDE = { wash: 1.3, scoot: 1, bike: 1, cart: 1, bench: 0.9, tub: 0.8, ice: 0.7, shoal: 1.3, onggi: 0.8 };
class Cell {
  constructor() {
    this.g = new Geo();
    this.at(0, 0, 0);
  }
  put(x, y, z, a) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.a = a;
    this.at(0, 0, 0);
    return this;
  }
  at(u, v, d) {
    this.U = u;
    this.W = v;
    this.d = d;
  }
  q(u, v) {
    const c = Math.cos(this.d),
      s = Math.sin(this.d),
      U = this.U + u * c + v * s,
      V = this.W - u * s + v * c,
      C = Math.cos(this.a),
      S = Math.sin(this.a);
    return [this.x + C * U + S * V, this.z - S * U + C * V];
  }
  b(w, h, d, u, y, v, c, r = 0, rx = 0, rz = 0) {
    const [x, z] = this.q(u, v);
    this.g.box(w, h, d, x, this.y + y, z, c, this.a + this.d + r, rx, rz);
  }
  r(w, h, d, e, u, y, v, c, r = 0, rx = 0, rz = 0) {
    const [x, z] = this.q(u, v);
    this.g.rb(w, h, d, e, x, this.y + y + h / 2, z, c, this.a + this.d + r, rx, rz);
  }
  cy(r, h, u, y, v, c, k = 12, r2 = r) {
    const [x, z] = this.q(u, v);
    this.g.cyl(r, h, x, this.y + y, z, c, k, r2);
  }
  bl(r, u, y, v, c, sy = 1, sx = 1, sz = 1) {
    const [x, z] = this.q(u, v);
    this.g.ball(r, x, this.y + y, z, c, sy, sx, sz, 10, this.a + this.d);
  }
  ic(r, u, y, v, c, sy = 1) {
    const [x, z] = this.q(u, v);
    this.g.ico(r, x, this.y + y, z, c, sy, 0);
  }
  to(r, t, u, y, v, c, rx = 0) {
    const [x, z] = this.q(u, v);
    this.g.tor(r, t, x, this.y + y, z, c, this.a + this.d, rx);
  }
  bx(r, h, u, y, v, c) {
    const [x, z] = this.q(u, v);
    this.g.cyl(r, h, x, this.y + y - h / 2, z, c, 10, r, this.a + this.d, Math.PI / 2);
  }
  ba(a, b, v, t, c) {
    const p = q => {
      const [x, z] = this.q(q[0], v);
      return this.V(x, this.y + q[1], z);
    };
    this.g.bar(p(a), p(b), t, c);
  }
}
// 길 양쪽 벽 자리를 훑는다. 가게 앞, 전봇대, 출발하는 곳은 비켜 간다
export function walls(A, step, r) {
  const D = A.D,
    o = [],
    W = D.ways.filter(w => w[1] <= 8 && w[0] != 'primary' && w[0] != 'secondary');
  for (const w of W) {
    const f = w[3];
    let d = step * r();
    for (let i = 2; i < f.length; i += 2) {
      const ax = f[i - 2],
        az = f[i - 1],
        dx = f[i] - ax,
        dz = f[i + 1] - az,
        l = Math.hypot(dx, dz) || 1;
      for (; d < l; d += step * (0.7 + r() * 0.6)) {
        const cx = ax + (dx * d) / l,
          cz = az + (dz * d) / l;
        if (Math.hypot(cx, cz) > D.R - 13) continue;
        for (const s of [-1, 1]) {
          const nx = (-dz / l) * s,
            nz = (dx / l) * s;
          let b = null,
            k = 0.4;
          for (; k < w[1] / 2 + 3; k += 0.2) if ((b = A.hit(cx + nx * k, cz + nz * k))) break;
          if (!b) continue;
          const hx = cx + nx * k,
            hz = cz + nz * k;
          let q = null,
            bd = 9;
          for (let j = 0; j < b.n; j++) {
            const e = (j + 1) % b.n,
              x0 = b.p[j * 2],
              z0 = b.p[j * 2 + 1],
              ex = b.p[e * 2] - x0,
              ez = b.p[e * 2 + 1] - z0,
              L = Math.hypot(ex, ez);
            if (L < 1) continue;
            const t = ((hx - x0) * ex + (hz - z0) * ez) / L,
              c = Math.abs((hx - x0) * ez - (hz - z0) * ex) / L;
            if (t < -0.3 || t > L + 0.3 || c > bd) continue;
            bd = c;
            let ax = ez / L,
              az = -ex / L;
            if (ax * nx + az * nz > 0) {
              ax = -ax;
              az = -az;
            }
            const u = Math.min(L - 0.35, Math.max(0.35, t));
            q = {
              x: x0 + (ex * u) / L,
              z: z0 + (ez * u) / L,
              nx: ax,
              nz: az,
              a: Math.atan2(ax, az),
              room: k,
              edge: Math.min(u, L - u),
            };
          }
          if (!q || bd > 0.5) continue;
          if (
            A.all.some(s => {
              const x = q.x - s.x,
                z = q.z - s.z,
                S = Math.sin(s.a),
                C = Math.cos(s.a),
                u = x * C - z * S,
                v = x * S + z * C;
              return Math.abs(u) < s.w / 2 + 1.1 && v > -1 && v < 3;
            })
          )
            continue;
          if (
            Math.hypot(q.x - D.spawn[0], q.z - D.spawn[1]) < 5 ||
            A.poles.some(p => Math.hypot(p[0] - q.x, p[1] - q.z) < 1.1)
          )
            continue;
          o.push(q);
        }
      }
      d -= l;
    }
  }
  return o;
}
// 비탈에서는 낮은 쪽에 맞춘다
const seatY = (A, q, k, w) =>
  FLAT.has(k)
    ? A.T(q.x + q.nx * 0.4, q.z + q.nz * 0.4)
    : Math.min(
        ...[-1, 1].map(s => A.T(q.x + q.nx * 0.35 + q.nz * w * 0.6 * s, q.z + q.nz * 0.35 - q.nx * w * 0.6 * s)),
      ) + 0.01;
export function props(A, V) {
  const D = A.D,
    r = rng(D.id.length * 131 + D.s.length * 7),
    o = new Cell(),
    kit = KIT[D.th].split(' ').flatMap(s => Array(+s.slice(-1)).fill(s.slice(0, -1)));
  o.V = V;
  const sp = D.spawn,
    L = walls(A, 3.4, r).sort((a, b) => Math.hypot(a.x - sp[0], a.z - sp[1]) - Math.hypot(b.x - sp[0], b.z - sp[1])),
    put = [],
    max = A.opt.hi ? 230 : 70;
  for (const q of L) {
    if (put.length >= max) break;
    let k = kit[(r() * kit.length) | 0];
    if (D.id == 'gijang' && r() < 0.2) k = 'buoy';
    const w = WIDE[k] || 0.55;
    if (
      (!FLAT.has(k) && q.room < 1.15) ||
      ((k == 'wash' || k == 'cart' || k == 'scoot') && q.room < 1.9) ||
      q.edge < w * 0.7 ||
      put.some(p => Math.hypot(p.x - q.x, p.z - q.z) < w + p.w + 0.35)
    )
      continue;
    // 축대나 담에 박히는 자리는 거른다
    const e = FLAT.has(k) ? 0.08 : 0.38;
    if (A.E.wall(q.x + q.nx * e, q.z + q.nz * e, FLAT.has(k) ? 0.2 : w * 0.62 + 0.2)) continue;
    const y = seatY(A, q, k, w);
    if (
      !FLAT.has(k) &&
      Math.abs(
        A.T(q.x + q.nx * 0.35 + q.nz * w * 0.6, q.z + q.nz * 0.35 - q.nx * w * 0.6) -
          A.T(q.x + q.nx * 0.35 - q.nz * w * 0.6, q.z + q.nz * 0.35 + q.nx * w * 0.6),
      ) > 0.34
    )
      continue;
    if (r() < 0.24) continue;
    o.put(q.x, y, q.z, q.a);
    K[k](o, r);
    put.push({ x: q.x, z: q.z, w, k, a: q.a, f: FLAT.has(k) });
  }
  if (o.g.p.length) A.scene.add(o.g.mesh(matC));
  return put;
}
