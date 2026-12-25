// 명소 모형을 놓을 자리를 정한다. 실제 좌표에서 가장 가까우면서 길을 막지 않고, 덜 비탈지고, 앞이 트인 곳을 고른다.
// 결과는 public/data/city.json에 적는다: spots[].m=[x,z,방향,바닥 높이,가장 낮은 땅], rb=비울 건물, rt=비울 나무, hs=고른 땅
// node tools/place.mjs [명소 번호...]  번호를 주면 후보를 자세히 보여 준다
import fs from 'fs';
import { MOD } from '../src/spots.js';
const F = 'public/data/city.json',
  D = JSON.parse(fs.readFileSync(F, 'utf8')),
  m = D.meta,
  see = process.argv.slice(2);
const dec = (s, T) => {
  const b = Buffer.from(s, 'base64');
  return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const H = Float32Array.from(dec(D.h, Int16Array), v => v / 100),
  bxz = dec(D.bxz, Int16Array),
  bm = dec(D.bmeta, Uint8Array),
  txz = dec(D.txz, Int16Array),
  HW = [0.55, 0.7, 0.9, 1, 1.1],
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ln = (a, b, t) => a + (b - a) * t;
// 광안대교 밑은 게임에서 바다로 판다
{
  const w = (129.1289 - m.lon0) * m.kx,
    v = -(35.1478 - m.lat0) * m.kz;
  for (let j = 0; j < m.H; j++)
    for (let i = 0; i < m.W; i++) {
      const x = m.x0 + i * m.C - w,
        z = m.z0 + j * m.C - v;
      if (Math.hypot(x, z) < 25 && Math.abs(x * -0.784 + z * -0.621) < 8)
        H[j * m.W + i] = Math.min(H[j * m.W + i], -1.2);
    }
}
const T = (x, z) => {
  const fx = cl((x - m.x0) / m.C, 0, m.W - 1.001),
    fz = cl((z - m.z0) / m.C, 0, m.H - 1.001),
    i = fx | 0,
    j = fz | 0,
    a = fx - i,
    b = fz - j,
    k = j * m.W + i,
    A = H[k],
    B = H[k + m.W],
    C = H[k + 1],
    E = H[k + m.W + 1];
  return a + b <= 1 ? A + a * (C - A) + b * (B - A) : E + (1 - a) * (B - E) + (1 - b) * (C - E);
};
const grid = S => {
  const M = new Map();
  return {
    put(x, z, o) {
      const k = Math.floor(x / S) * 8192 + Math.floor(z / S);
      (M.get(k) || M.set(k, []).get(k)).push(o);
    },
    near(x, z, r) {
      const L = [];
      for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++)
        for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) {
          const a = M.get(i * 8192 + j);
          if (a) L.push(...a);
        }
      return L;
    },
  };
};
// 길: 0.8마다 한 점
const RG = grid(8);
for (const [c, br, , f] of D.roads) {
  const s = br ? 3 : 2;
  for (let i = s; i < f.length; i += s) {
    const ax = f[i - s] / 10,
      ay = br ? f[i - s + 1] / 10 : 0,
      az = f[i - 1] / 10,
      bx = f[i] / 10,
      by = br ? f[i + 1] / 10 : 0,
      bz = f[i + s - 1] / 10,
      l = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(l / 0.8) || 1;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      RG.put(ln(ax, bx, t), ln(az, bz, t), { x: ln(ax, bx, t), z: ln(az, bz, t), c, br, y: ln(ay, by, t), w: HW[c] });
    }
  }
}
const BG = grid(8),
  B = [];
for (let i = 0; i < bxz.length / 2; i++) {
  const x = bxz[i * 2] / 20,
    z = bxz[i * 2 + 1] / 20,
    j = i * 6,
    h0 = bm[j + 2] / 6,
    b = {
      i,
      x,
      z,
      r: (-bm[j] / 255) * Math.PI,
      h: h0 > 11 ? 11 + (h0 - 11) * 0.42 : h0,
      w: bm[j + 3] / 50,
      d: bm[j + 4] / 50,
    };
  b.R = Math.hypot(b.w, b.d) / 2;
  b.c = Math.cos(b.r);
  b.s = Math.sin(b.r);
  B.push(b);
  BG.put(x, z, b);
}
const TG = grid(8);
for (let i = 0; i < txz.length / 2; i++)
  TG.put(txz[i * 2] / 20, txz[i * 2 + 1] / 20, { i, x: txz[i * 2] / 20, z: txz[i * 2 + 1] / 20 });
// 네모 두 개가 겹치나
const rect = (x, z, r, w, d) => ({ x, z, w, d, c: Math.cos(r), s: Math.sin(r), R: Math.hypot(w, d) / 2 });
const hit = (a, b) => {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.hypot(dx, dz) > a.R + b.R) return false;
  for (const p of [a, b])
    for (const [ux, uz] of [
      [p.c, -p.s],
      [p.s, p.c],
    ]) {
      let ra = 0,
        rb = 0;
      for (const [q, k] of [
        [a, 0],
        [b, 1],
      ]) {
        const e = (Math.abs(ux * q.c - uz * q.s) * q.w) / 2 + (Math.abs(ux * q.s + uz * q.c) * q.d) / 2;
        k ? (rb = e) : (ra = e);
      }
      if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
    }
  return true;
};
const inR = (q, x, z, g = 0) => {
  const dx = x - q.x,
    dz = z - q.z;
  return Math.abs(dx * q.c - dz * q.s) < q.w / 2 + g && Math.abs(dx * q.s + dz * q.c) < q.d / 2 + g;
};
const at = (q, a, b) => [q.x + a * q.c + b * q.s, q.z - a * q.s + b * q.c];
// 이미 자리 잡은 것들. 둥근 자리로 본다
// 모형으로 바꾼 큰 명소는 자리만 남아 있다
const NEW = [
  'bexco',
  'cinema',
  'yonggungsa',
  'stadium',
  'beomeosa',
  'jukseong',
  'maritime',
  'sanseong',
  'dongnae',
  'un',
  'lotteworld',
  'eulsukdo',
  'yeongdo',
  'songdocable',
  'gimhae',
];
for (const a of D.alleys) {
  a.o || (a.o = [a.x, a.z]);
  [a.x, a.z] = a.o;
}
const busy = [];
for (const l of D.lm) if (!NEW.includes(l.id)) busy.push([l.x, l.z, l.r + 0.4]);
for (const a of D.alleys) busy.push([a.x, a.z, 3.1]);
for (const l of D.lines) for (const s of l.st) busy.push([s.x, s.z, 1.7]);
{
  const s = D.lm.find(l => l.id == 'busanstation');
  for (const [a, b] of [
    [0, 5],
    [-5, 4.5],
    [5, 4.5],
    [0, 8.6],
  ])
    busy.push([s.x + a * Math.cos(s.rot) + b * Math.sin(s.rot), s.z - a * Math.sin(s.rot) + b * Math.cos(s.rot), 3]);
}
const fixed = D.spots.filter(s => !MOD[s.id]);
for (const s of D.spots) {
  s.o || (s.o = [s.x, s.z]);
  [s.x, s.z] = s.o;
  delete s.m;
} // o는 처음 자리. 다시 돌려도 여기서 시작한다
for (const s of fixed) busy.push([s.x, s.z, 1.3]);
// 처음 만나는 명소는 역에서 나오는 사람 쪽으로 얼굴을 돌린다
const FACE = { 266: (s => [s.x, s.z])(D.lm.find(l => l.id == 'busanstation')) };
const put = [],
  lock = new Set(),
  hs = new Map();
const road = (x, z, g, min = 1) =>
  RG.near(x, z, g + 1.2).some(p => p.c >= min && Math.hypot(p.x - x, p.z - z) < p.w + g);
const face = (s, x, z, q) => {
  const f = FACE[s.id];
  if (!f) return 0;
  const a = f[0] - x,
    b = f[1] - z;
  return (1 - (a * q.s + b * q.c) / (Math.hypot(a, b) || 1)) * 3;
};
function best(s, wide) {
  const M = MOD[s.id],
    [w, d, , o = {}] = M,
    L = [],
    R = wide || (o.sea || o.edge ? 26 : 13),
    st = o.sea || o.edge ? 1 : 0.75;
  for (let gx = -R; gx <= R; gx += st)
    for (let gz = -R; gz <= R; gz += st) {
      const D0 = Math.hypot(gx, gz);
      if (D0 > R) continue;
      const x = s.x + gx,
        z = s.z + gz,
        near = busy.filter(b => Math.hypot(b[0] - x, b[1] - z) < b[2] + Math.hypot(w, d) / 2),
        tc = T(x, z);
      if (o.sea ? tc > -0.3 : tc < (o.edge ? -1 : 0.3)) continue;
      for (let k = 0; k < 24; k++) {
        const r = (k * Math.PI) / 12,
          q = rect(x, z, r, w + 0.3, d + 0.3);
        if (
          near.some(b => {
            const dx = b[0] - x,
              dz = b[1] - z,
              u = Math.abs(dx * q.c - dz * q.s) - q.w / 2,
              v = Math.abs(dx * q.s + dz * q.c) - q.d / 2;
            return Math.hypot(Math.max(u, 0), Math.max(v, 0)) < b[2];
          })
        )
          continue;
        const g = rect(x, z, r, w + 1.2, d + 1.2);
        if (put.some(p => hit(g, p.q) || (p.po && inR(g, p.po[0], p.po[1], 0.4)))) continue;
        let c = D0 * 0.16 + (1 - q.c) * 0.22 + face(s, x, z, q),
          lo = 9e9,
          hi = -9e9,
          wet = 0,
          n = 0;
        for (let a = -1; a <= 1; a += 0.25)
          for (let b = -1; b <= 1; b += 0.25) {
            const [X, Z] = at(q, (a * q.w) / 2, (b * q.d) / 2),
              t = T(X, Z);
            lo = Math.min(lo, t);
            hi = Math.max(hi, t);
            n++;
            if (t < 0.25) wet++;
          }
        if (o.sea) {
          if (wet / n < 0.72) continue;
          c += (1 - wet / n) * 3;
        } else if (o.edge) {
          const f = T(...at(q, 0, d / 2)),
            e = T(...at(q, 0, -d / 2 - 0.6)),
            e2 = T(...at(q, 0, -d / 2 - 3));
          if (f < 0.6 || e > f - 0.5) continue;
          c += e2 < 0.1 ? 0 : 2.5;
        } else {
          if (wet) continue;
          c += (hi - lo) * 0.95 + Math.max(0, hi - lo - 1.2) * 2.4;
        }
        let bad = 0,
          small = 0;
        for (const p of RG.near(x, z, q.R + 1.4)) {
          if (p.br && !o.sea && p.y - hi > 5.5) continue;
          if (inR(q, p.x, p.z, p.w * (p.c ? 0.98 : 0.7))) {
            if (p.c > 0 || p.br) {
              bad = 1;
              break;
            }
            small++;
          }
        }
        if (bad) continue;
        c += small * 0.13;
        const Y = rect(...at(q, 0, d / 2 + 1.15), r, w * 0.96, 2.3),
          V = rect(...at(q, 0, d / 2 + 4.6), r, w * 0.8, 4.6);
        let nb = 0;
        for (const b of BG.near(x, z, q.R + 9)) {
          if (hit(q, b) || hit(Y, b)) {
            nb++;
            c += 0.12 + b.w * b.d * 0.018 + b.h * 0.05;
          } else if (hit(V, b)) c += 0.16 + b.h * 0.13;
        }
        // 골목 문이나 고가도로가 앞을 가리면 다른 자리를 찾는다
        {
          const F = rect(...at(q, 0, d / 2 + 4), r, w * 1.1, 8);
          for (const a of D.alleys) {
            if (inR(F, a.x, a.z, 1.6)) c += 2.2;
            if (Math.hypot(a.x - x, a.z - z) < 14 && hit(rect(a.x, a.z + 5, 0, 4.6, 8), q)) c += 2.4;
          }
          let k = 0;
          for (const p of RG.near(F.x, F.z, F.R)) if (p.br && p.y - hi > 0.7 && inR(F, p.x, p.z, 0.4)) k++;
          c += Math.min(3, k * 0.12);
        }
        for (const p of put) if (hit(rect(...at(q, 0, d / 2 + 3), r, w, 6), p.q)) c += 1.2;
        // 우체통은 앞쪽 가장자리에. 가운데 서면 모형을 가린다
        let po = null,
          pc = 9e9;
        const P = o.sea ? [] : [];
        if (o.sea || o.edge) {
          for (let a = -1.6; a <= 1.6; a += 0.2)
            for (let b = -6; b <= 6; b += 0.5)
              P.push([
                (a * w) / 2,
                b < 0 ? b - d / 2 : b + d / 2,
                Math.abs(a) * 0.12 + Math.abs(b) * 0.22 + (b < 0 ? 0.5 : 0),
              ]);
          for (const e of [-1, 1])
            for (let a = 0.6; a < 5; a += 0.5)
              for (const b of [-0.5, 0, 0.5]) P.push([e * (w / 2 + a), b * d, a * 0.25 + 0.1]);
        } else
          for (const e of [-1, 1])
            for (const [u, v, k] of [
              [w / 2 - 0.35, 0.62, 0],
              [w / 2 - 0.35, 1, 0.05],
              [w / 2 - 1, 0.75, 0.1],
              [w / 2 + 0.25, 0.4, 0.12],
              [w / 2 - 0.35, 1.6, 0.2],
              [0, 0.95, 0.4],
              [w / 2 - 1, 1.8, 0.3],
              [0, 1.9, 0.55],
            ])
              P.push([e * u, d / 2 + v, k]);
        for (const [u, v, k] of P) {
          if (k >= pc) continue;
          const [X, Z] = at(q, u, v),
            t = T(X, Z);
          if (
            t < 0.32 ||
            road(X, Z, 0.5) ||
            busy.some(b => Math.hypot(b[0] - X, b[1] - Z) < Math.min(b[2], 2.6) + 0.2) ||
            put.some(p => inR(p.q, X, Z, 0.7) || Math.hypot(p.po[0] - X, p.po[1] - Z) < 3.6) ||
            fixed.some(f => Math.hypot(f.x - X, f.z - Z) < 4.2)
          )
            continue;
          if (o.sea && BG.near(X, Z, 3).some(b => inR(b, X, Z, 0.75))) continue;
          const e = k + (o.sea || o.edge ? 0 : Math.abs(t - hi) * 0.35);
          if (e < pc) {
            pc = e;
            po = [X, Z, t];
          }
        }
        if (!po) continue;
        c += pc;
        let rd = 9;
        for (const p of RG.near(po[0], po[1], 7))
          rd = Math.min(rd, Math.hypot(p.x - po[0], p.z - po[1]) - p.w + (p.c ? 0 : 0.6));
        c += Math.max(0, rd - 1.2) * 0.09;
        L.push({ c, x, z, r, q, Y, lo, hi, po, nb, D0, rd, small });
      }
    }
  L.sort((a, b) => a.c - b.c);
  return L;
}
// 바다와 벼랑 끝부터, 그다음 큰 것부터
const J = D.spots
  .filter(s => MOD[s.id])
  .sort((a, b) => {
    const k = s => {
      const M = MOD[s.id],
        o = M[3] || {};
      return (o.sea ? 100 : o.edge ? 90 : 0) + M[0] * M[1];
    };
    return k(b) - k(a);
  });
const rb = new Set(),
  rt = new Set(),
  rep = [];
for (const s of J) {
  const M = MOD[s.id],
    o = M[3] || {};
  let L = best(s);
  if (!L.length) L = best(s, o.sea || o.edge ? 44 : 24);
  if (!L.length) {
    console.log('자리 없음', s.id, s.n);
    continue;
  }
  const b = L[0];
  if (see.includes(String(s.id)))
    console.log(
      s.id,
      s.n,
      L.slice(0, 4)
        .map(
          e =>
            `점수 ${e.c.toFixed(2)} 거리 ${e.D0.toFixed(1)} 방향 ${(e.r * 57.3) | 0} 높이차 ${(e.hi - e.lo).toFixed(2)} 건물 ${e.nb} 길 ${e.rd.toFixed(1)}`,
        )
        .join(' | '),
    );
  let y = o.sea
    ? 0
    : o.edge
      ? Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map(a => T(...at(b.q, a * M[0], M[1] / 2))))
      : b.hi;
  // 살짝 비탈진 곳은 땅을 고른다. 이미 고른 땅은 건드리지 않는다
  if (!o.sea && !o.edge && b.hi - b.lo > 0.12) {
    const V = [];
    for (let i = Math.floor((b.x - b.q.R - m.x0) / m.C); i <= Math.ceil((b.x + b.q.R - m.x0) / m.C); i++)
      for (let j = Math.floor((b.z - b.q.R - m.z0) / m.C); j <= Math.ceil((b.z + b.q.R - m.z0) / m.C); j++)
        if (inR(b.q, m.x0 + i * m.C, m.z0 + j * m.C, m.C * 0.72)) V.push(j * m.W + i);
    if (b.hi - b.lo < 2.6 && V.every(k => !lock.has(k) && H[k] > 0.35)) {
      const a = V.map(k => H[k]).sort((p, q) => p - q),
        t = Math.max(0.45, a[a.length >> 1]);
      for (const k of V) {
        H[k] = +t.toFixed(2);
        lock.add(k);
        hs.set(k, Math.round(t * 100));
      }
      y = -9;
      b.lo = 9e9;
      for (let a = -1; a <= 1; a += 0.25)
        for (let c = -1; c <= 1; c += 0.25) {
          const t = T(...at(b.q, (a * b.q.w) / 2, (c * b.q.d) / 2));
          y = Math.max(y, t);
          b.lo = Math.min(b.lo, t);
        }
    }
  }
  if (!o.sea && !o.edge)
    for (let i = Math.floor((b.x - b.q.R - m.x0) / m.C); i <= Math.ceil((b.x + b.q.R - m.x0) / m.C); i++)
      for (let j = Math.floor((b.z - b.q.R - m.z0) / m.C); j <= Math.ceil((b.z + b.q.R - m.z0) / m.C); j++)
        if (inR(b.q, m.x0 + i * m.C, m.z0 + j * m.C, m.C * 0.72)) lock.add(j * m.W + i);
  s.m = [
    +b.x.toFixed(2),
    +b.z.toFixed(2),
    +b.r.toFixed(4),
    +(y + (o.sea ? 0 : 0.03)).toFixed(2),
    +Math.min(b.lo, y).toFixed(2),
    M[0],
    M[1],
  ];
  s.x = +b.po[0].toFixed(2);
  s.z = +b.po[1].toFixed(2);
  put.push({ q: b.q, po: b.po, s });
  for (const e of BG.near(b.x, b.z, b.q.R + 5)) if (hit(b.q, e) || hit(b.Y, e) || inR(e, s.x, s.z, 0.85)) rb.add(e.i);
  const g = rect(b.x, b.z, b.r, M[0] + 1.1, M[1] + 1.1);
  for (const e of TG.near(b.x, b.z, b.q.R + 5))
    if (inR(g, e.x, e.z) || inR(b.Y, e.x, e.z, 0.4) || Math.hypot(e.x - s.x, e.z - s.z) < 1.2) rt.add(e.i);
  rep.push([s.id, s.n, b.D0, b.hi - b.lo, b.nb, b.rd, b.c, y - b.lo]);
}
// 골목 문도 여기서 자리를 정하고 땅을 고른다. 비탈이면 문 한쪽이 떠 보인다
for (const a of D.alleys) {
  let b = null;
  for (let r = 0; r < 16 && !(r >= 9 && b && b.hi - b.lo < 1.6); r += 0.5)
    for (let k = 0; k < (r ? 24 : 1); k++) {
      const x = a.x + Math.cos((k * Math.PI) / 12) * r,
        z = a.z + Math.sin((k * Math.PI) / 12) * r;
      if (
        D.spots.some(s => Math.hypot(s.x - x, s.z - z) < 3) ||
        D.lm.some(l => !NEW.includes(l.id) && Math.hypot(l.x - x, l.z - z) < Math.min(l.r, 2.5) + 1)
      )
        continue;
      for (const w of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const g = (w * Math.PI) / 4,
          q = rect(x, z, g, 4.1, 2.9);
        if (
          [-1.8, -0.9, 0, 0.9, 1.8].some(k => {
            const [X, Z] = at(q, k, 0);
            return (
              road(X, Z, 0.42) ||
              T(X, Z) < 0.35 ||
              BG.near(X, Z, 3).some(e => !rb.has(e.i) && inR(e, X, Z, 0.65)) ||
              put.some(p => Math.hypot(p.q.x - x, p.q.z - z) < p.q.R + 3 && inR(p.q, X, Z, 0.6))
            );
          })
        )
          continue;
        let lo = 9e9,
          hi = -9e9;
        for (let i = -1.95; i < 2; i += 0.65)
          for (let j = -1.35; j < 1.4; j += 0.45) {
            const t = T(...at(q, i, j));
            lo = Math.min(lo, t);
            hi = Math.max(hi, t);
          }
        let c = r * 0.22 + (hi - lo) * 0.9 + Math.abs(w) * 0.07;
        for (const p of put) {
          const f = rect(...at(p.q, 0, p.q.d / 2 + 3.5), Math.atan2(p.q.s, p.q.c), p.q.w, 7);
          if (inR(f, x, z, 1.8)) c += 1.6;
        }
        // 앞이 길을 보고 트여 있어야 지나가다 간판이 보인다
        let rd = 9;
        for (let j = 1.5; j < 7; j += 0.5) {
          const [X, Z] = at(q, 0, j);
          if (T(X, Z) < 0.2) {
            c += 1.4;
            break;
          }
          if (
            BG.near(X, Z, 3).some(e => !rb.has(e.i) && inR(e, X, Z, 0.5)) ||
            put.some(p => Math.hypot(p.q.x - X, p.q.z - Z) < p.q.R + 1 && inR(p.q, X, Z, 0.3))
          ) {
            c += (7 - j) * 0.2;
            break;
          }
          if (rd > 8 && road(X, Z, 0.1, 0)) rd = j;
        }
        c += rd > 8 ? 0.9 : rd * 0.06;
        if (!b || c < b.c) b = { c, x, z, lo, hi, r, g };
      }
    }
  if (!b) {
    console.log('문 자리 없음', a.id);
    continue;
  }
  a.x = +b.x.toFixed(2);
  a.z = +b.z.toFixed(2);
  a.r = +b.g.toFixed(4);
  a.f = 1;
  const q = rect(a.x, a.z, b.g, 4.1, 2.9),
    V = [];
  for (let i = Math.floor((a.x - q.R - m.x0) / m.C); i <= Math.ceil((a.x + q.R - m.x0) / m.C); i++)
    for (let j = Math.floor((a.z - q.R - m.z0) / m.C); j <= Math.ceil((a.z + q.R - m.z0) / m.C); j++)
      if (inR(q, m.x0 + i * m.C, m.z0 + j * m.C, m.C * 0.72)) V.push(j * m.W + i);
  const K = V.filter(k => lock.has(k))
    .map(k => H[k])
    .sort((p, q) => p - q);
  if (b.hi - b.lo > 0.12 && V.every(k => H[k] > -1.2) && (!K.length || K[K.length - 1] - K[0] < 0.35)) {
    const t = K.length
      ? K[K.length >> 1]
      : [...V].map(k => H[k]).sort((p, q) => p - q)[
          b.hi - b.lo > 2 ? Math.round((V.length - 1) * 0.72) : V.length >> 1
        ];
    for (const k of V) {
      if (lock.has(k)) continue;
      H[k] = +t.toFixed(2);
      lock.add(k);
      hs.set(k, Math.round(t * 100));
    }
  }
  let l2 = 9e9,
    h2 = -9e9;
  for (let i = -1.95; i < 2; i += 0.65)
    for (let j = -1.35; j < 1.4; j += 0.45) {
      const t = T(...at(q, i, j));
      l2 = Math.min(l2, t);
      h2 = Math.max(h2, t);
    }
  console.log(
    '문',
    a.id,
    '옮김',
    b.r.toFixed(1),
    '방향',
    Math.round(b.g * 57.3),
    '비탈',
    (b.hi - b.lo).toFixed(2),
    '→',
    (h2 - l2).toFixed(2),
    '점수',
    b.c.toFixed(2),
  );
}
// 우체통 둘레가 집으로 빙 막혀 있으면 가장 덜 헐고 나가는 길을 튼다
{
  const S = 0.5,
    R = 26,
    N = Math.round((2 * R) / S) + 1;
  for (const e of [...D.spots, ...D.alleys]) {
    const g = new Int32Array(N * N),
      X = i => e.x - R + i * S,
      Z = j => e.z - R + j * S;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = X(i),
          z = Z(j);
        if (T(x, z) < 0.12) {
          g[j * N + i] = -1;
          continue;
        }
        if (put.some(p => Math.hypot(p.q.x - x, p.q.z - z) < p.q.R + 1 && inR(p.q, x, z, 0.25))) {
          g[j * N + i] = -1;
          continue;
        }
        for (const b of BG.near(x, z, 3))
          if (!rb.has(b.i) && inR(b, x, z, 0.44)) {
            g[j * N + i] = b.i + 1;
            break;
          }
      }
    const D1 = new Float32Array(N * N).fill(1e9),
      pr = new Int32Array(N * N).fill(-1),
      B = [...Array(4000)].map(() => []),
      c = (N - 1) / 2;
    const add = (k, d, f) => {
      if (d < D1[k]) {
        D1[k] = d;
        pr[k] = f;
        B[Math.min(3999, d | 0)].push(k);
      }
    };
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) if (g[(c + b) * N + c + a] == 0) add((c + b) * N + c + a, 0, -1);
    let end = -1;
    for (let q = 0; q < 4000 && end < 0; q++)
      for (let n = 0; n < B[q].length; n++) {
        const k = B[q][n];
        if ((D1[k] | 0) != q) continue;
        const i = k % N,
          j = (k / N) | 0;
        if (i == 0 || j == 0 || i == N - 1 || j == N - 1) {
          end = k;
          break;
        }
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const t = k + b * N + a;
          if (g[t] < 0) continue;
          add(t, D1[k] + (g[t] ? 60 : 1), k);
        }
      }
    const L = new Set();
    for (let k = end; k >= 0; k = pr[k]) if (g[k] > 0) L.add(g[k] - 1);
    if (end < 0) console.log('길 없음', e.id, e.n);
    else if (L.size) {
      for (const i of L) rb.add(i);
      console.log('길 틈', e.id, e.n, '집', L.size);
    }
  }
}
D.rb = [...rb].sort((a, b) => a - b);
D.rt = [...rt].sort((a, b) => a - b);
D.hs = [...hs].flat();
// 다시 돌려도 같은 결과가 나오게 원래 높이는 건드리지 않고 고른 곳만 따로 적는다
fs.writeFileSync(F, JSON.stringify(D));
const q = k =>
  rep
    .slice()
    .sort((a, b) => b[k] - a[k])
    .slice(0, 9)
    .map(r => `${r[0]} ${r[1]} ${r[k].toFixed(2)}`)
    .join(', ');
console.log(`놓은 곳 ${rep.length}/${J.length} · 비운 건물 ${rb.size} · 나무 ${rt.size} · 고른 땅 ${hs.size}칸`);
console.log('실제 자리에서 먼 곳:', q(2));
console.log('비탈:', q(3));
console.log('축대 높이:', q(7));
console.log('건물 많이 비움:', q(4));
console.log('길에서 먼 우체통:', q(5));
console.log('점수 나쁨:', q(6));
