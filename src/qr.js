// QR 코드 그리기. 바이트 방식, 오류 복원 L 또는 M
const EC = {
  L: [
    7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  M: [
    10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
};
const BK = {
  L: [
    1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19,
    20, 21, 22, 24, 25,
  ],
  M: [
    1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33,
    35, 37, 38, 40, 43, 45, 47, 49,
  ],
};
const raw = v => {
  let r = (16 * v + 128) * v + 64;
  if (v > 1) {
    const a = ((v / 7) | 0) + 2;
    r -= (25 * a - 10) * a - 55;
    if (v > 6) r -= 36;
  }
  return r >> 3;
};
const mul = (x, y) => {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
};
const gen = n => {
  const g = Array(n).fill(0);
  g[n - 1] = 1;
  let r = 1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      g[j] = mul(g[j], r);
      if (j + 1 < n) g[j] ^= g[j + 1];
    }
    r = mul(r, 2);
  }
  return g;
};
const rem = (d, g) => {
  const r = g.map(() => 0);
  for (const b of d) {
    const f = b ^ r.shift();
    r.push(0);
    g.forEach((c, i) => (r[i] ^= mul(c, f)));
  }
  return r;
};
export function qr(text) {
  const B = [...new TextEncoder().encode(text)];
  let v = 0,
    ec = 'M',
    cap;
  for (const [e, m] of [
    ['M', 11],
    ['L', 40],
  ]) {
    for (v = 1; v <= m; v++) {
      cap = raw(v) - EC[e][v - 1] * BK[e][v - 1];
      if (12 + (v > 9 ? 8 : 0) + B.length * 8 <= cap * 8) break;
    }
    if (v <= m) {
      ec = e;
      break;
    }
  }
  const n = v * 4 + 17,
    bits = [],
    put = (x, l) => {
      for (let i = l - 1; i >= 0; i--) bits.push((x >>> i) & 1);
    };
  put(4, 4);
  put(B.length, v > 9 ? 16 : 8);
  for (const b of B) put(b, 8);
  put(0, Math.min(4, cap * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let p = 0xec; bits.length < cap * 8; p ^= 0xfd) put(p, 8);
  const D = [];
  for (let i = 0; i < bits.length; i += 8) D.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const nb = BK[ec][v - 1],
    el = EC[ec][v - 1],
    R = raw(v),
    sh = nb - (R % nb),
    sl = (R / nb) | 0,
    g = gen(el),
    K = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const l = sl - el + (i < sh ? 0 : 1),
      d = D.slice(k, k + l),
      e = rem(d, g);
    k += l;
    if (i < sh) d.push(0);
    K.push(d.concat(e));
  }
  const C = [];
  for (let i = 0; i < K[0].length; i++)
    K.forEach((b, j) => {
      if (i != sl - el || j >= sh) C.push(b[i]);
    });
  const M = Array.from({ length: n }, () => Array(n).fill(0)),
    F = Array.from({ length: n }, () => Array(n).fill(0)),
    set = (x, y, b) => {
      M[y][x] = b ? 1 : 0;
      F[y][x] = 1;
    };
  for (let i = 0; i < n; i++) {
    set(6, i, i % 2 == 0);
    set(i, 6, i % 2 == 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [n - 4, 3],
    [3, n - 4],
  ])
    for (let y = -4; y < 5; y++)
      for (let x = -4; x < 5; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y)),
          X = cx + x,
          Y = cy + y;
        if (X >= 0 && X < n && Y >= 0 && Y < n) set(X, Y, d != 2 && d != 4);
      }
  const P = [];
  if (v > 1) {
    const a = ((v / 7) | 0) + 2,
      s = Math.floor((v * 8 + a * 3 + 5) / (a * 4 - 4)) * 2;
    P.push(6);
    for (let p = n - 7; P.length < a; p -= s) P.splice(1, 0, p);
  }
  P.forEach((a, i) =>
    P.forEach((b, j) => {
      if (!((i == 0 && j == 0) || (i == 0 && j == P.length - 1) || (i == P.length - 1 && j == 0)))
        for (let y = -2; y < 3; y++)
          for (let x = -2; x < 3; x++) set(a + x, b + y, Math.max(Math.abs(x), Math.abs(y)) != 1);
    }),
  );
  const fmt = m => {
    const d = ((ec == 'L' ? 1 : 0) << 3) | m;
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412,
      q = i => (b >>> i) & 1;
    for (let i = 0; i < 6; i++) set(8, i, q(i));
    set(8, 7, q(6));
    set(8, 8, q(7));
    set(7, 8, q(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, q(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, q(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, q(i));
    set(8, n - 8, 1);
  };
  fmt(0);
  if (v > 6) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const t = (b >>> i) & 1,
        a = n - 11 + (i % 3),
        c = (i / 3) | 0;
      set(a, c, t);
      set(c, a, t);
    }
  }
  let i = 0;
  for (let x = n - 1; x > 0; x -= 2) {
    if (x == 6) x = 5;
    for (let k = 0; k < n; k++)
      for (let j = 0; j < 2; j++) {
        const X = x - j,
          Y = ((x + 1) & 2) == 0 ? n - 1 - k : k;
        if (!F[Y][X] && i < C.length * 8) {
          M[Y][X] = (C[i >> 3] >>> (7 - (i & 7))) & 1;
          i++;
        }
      }
  }
  const mk = [
      (x, y) => (x + y) % 2,
      (x, y) => y % 2,
      x => x % 3,
      (x, y) => (x + y) % 3,
      (x, y) => (((x / 3) | 0) + ((y / 2) | 0)) % 2,
      (x, y) => ((x * y) % 2) + ((x * y) % 3),
      (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2,
      (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
    ],
    ap = m => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && mk[m](x, y) == 0) M[y][x] ^= 1;
    };
  const cost = () => {
    let s = 0,
      dk = 0;
    for (let a = 0; a < 2; a++)
      for (let y = 0; y < n; y++) {
        let r = 0,
          p = -1,
          h = 0;
        for (let x = 0; x < n; x++) {
          const c = a ? M[x][y] : M[y][x];
          if (!a) dk += c;
          if (c == p) {
            r++;
            if (r == 5) s += 3;
            else if (r > 5) s++;
          } else {
            p = c;
            r = 1;
          }
          h = ((h << 1) | c) & 0x7ff;
          if (x > 9 && (h == 0x5d0 || h == 0x05d)) s += 40;
        }
      }
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const c = M[y][x];
        if (c == M[y][x + 1] && c == M[y + 1][x] && c == M[y + 1][x + 1]) s += 3;
      }
    return s + Math.floor(Math.abs(dk * 20 - n * n * 10) / (n * n)) * 10;
  };
  let b = 0,
    bs = 1e9;
  for (let m = 0; m < 8; m++) {
    ap(m);
    fmt(m);
    const s = cost();
    if (s < bs) {
      bs = s;
      b = m;
    }
    ap(m);
  }
  ap(b);
  fmt(b);
  return { n, v, ec, M };
}
// 캔버스에 그린다. u는 한 칸 크기
export const drawQR = (x, q, X, Y, u, k = '#13212c') => {
  x.fillStyle = k;
  for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) if (q.M[j][i]) x.fillRect(X + i * u, Y + j * u, u, u);
};
