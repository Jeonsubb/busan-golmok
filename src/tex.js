// 결이 있는 소리. 지글거림, 박수, 울음, 발굽, 말소리처럼 음 몇 개로는 비슷해지지 않는 것을 표본 하나하나 계산해 만든다. 녹음한 소리는 쓰지 않는다
// 숫자는 소리 분류기에 들려주며 뜻한 이름이 나오는 쪽으로 골랐다(tools/ear). 화면이 끊기지 않게 따로 도는 일꾼이 미리 만들어 둔다
// lab은 통째로 글자로 바꿔 일꾼에게 넘기므로 바깥 이름을 쓰면 안 된다
export const lab = () => {
  const { PI, sin, cos, exp, tan, tanh, min, max, pow, floor, sqrt, abs } = Math,
    T = 2 * PI;
  const rng = s => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const buf = (sr, l) => new Float32Array((l * sr) | 0),
    gs = R => (R() + R() + R() + R() - 2) * 1.7;
  // 저역, 대역, 고역을 한꺼번에 주는 필터
  const svf = (sr, f, q) => {
    let a = 0,
      b = 0,
      g,
      k,
      d;
    const o = {
      lp: 0,
      bp: 0,
      hp: 0,
      set(f, q) {
        g = tan(PI * min(0.45, f / sr));
        k = 1 / q;
        d = 1 / (1 + g * (g + k));
      },
      go(x) {
        const h = (x - (g + k) * a - b) * d,
          v = g * h,
          p = v + a;
        a = p + v;
        const w = g * p,
          l = w + b;
        b = l + w;
        o.lp = l;
        o.bp = p * k;
        o.hp = h;
        return o;
      },
    };
    o.set(f, q);
    return o;
  };
  // 꺾은선 [[초,값],...]
  const ln = (P, t) => {
    if (t <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++)
      if (t < P[i][0]) {
        const [a, x] = P[i - 1],
          [b, y] = P[i];
        return x + ((y - x) * (t - a)) / (b - a);
      }
    return P[P.length - 1][1];
  };
  // 두드려서 울리고 잦아드는 소리 하나. w면 끝을 넘은 만큼 앞으로 이어 붙인다(되풀이할 때 이음새가 없게)
  const ring = (y, t, f, tau, a, sr, w = 0) => {
    const L = y.length,
      o = (T * f) / sr,
      r = exp(-1 / (tau * sr)),
      c = 2 * r * cos(o),
      q = r * r,
      n = min(L, (tau * sr * 7) | 0);
    let u = 0,
      v = a * sin(o) * 0.98 + a * 0.02,
      i = (t * sr) | 0;
    for (let j = 0; j < n; j++, i++) {
      if (i >= L) {
        if (!w) return;
        i -= L;
      }
      y[i] += v;
      const z = c * v - q * u;
      u = v;
      v = z;
    }
  };
  // 짧은 잡음 한 줌
  const puff = (y, t, l, f, q, a, sr, R, at = 0.002, k = 'bp', w = 0) => {
    const L = y.length,
      F = svf(sr, f, q),
      n = (l * sr * 1.6) | 0;
    let i = (t * sr) | 0;
    for (let j = 0; j < n; j++, i++) {
      if (i >= L) {
        if (!w) return;
        i -= L;
      }
      const s = j / sr;
      y[i] += F.go(R() * 2 - 1)[k] * a * (s < at ? s / at : exp(-(s - at) / (l * 0.3)));
    }
  };
  // 물방울. 터지면서 음이 올라간다
  const bub = (y, t, f, tau, a, up, sr) => {
    const L = y.length,
      n = min(L, (tau * sr * 6) | 0);
    let i = (t * sr) | 0,
      p = 0;
    for (let j = 0; j < n; j++, i++) {
      if (i >= L) i -= L;
      const s = j / sr;
      p += (T * f * (1 + ((up * s) / tau) * 0.2)) / sr;
      y[i] += sin(p) * a * exp(-s / tau) * min(1, j / 12);
    }
  };
  // 천천히 흔들리는 값(0~1)
  const drift = (R, sp) => {
    let a = R(),
      b = R(),
      p = 0;
    return d => {
      p += d * sp;
      while (p > 1) {
        p--;
        a = b;
        b = R();
      }
      return a + (b - a) * (p * p * (3 - 2 * p));
    };
  };
  // 끝과 처음을 겹쳐 끊김 없이 되풀이되게 한다
  const seam = (sr, l, f, x = 0.25) => {
    const n = (l * sr) | 0,
      m = (x * sr) | 0,
      a = new Float32Array(n + m);
    f(a);
    const y = a.slice(0, n);
    for (let i = 0; i < m; i++) {
      const k = i / m;
      y[i] = a[i] * sqrt(k) + a[n + i] * sqrt(1 - k);
    }
    return y;
  };
  const mix = (y, x, t, g, sr) => {
      for (let i = 0, k = (t * sr) | 0; i < x.length && k < y.length; i++, k++) y[k] += x[i] * g;
    },
    add = (y, z) => {
      for (let i = 0; i < y.length; i++) y[i] += z[i];
    };
  // 가까운 벽에 부딪혀 돌아오는 소리
  const room = (y, sr, g, l, lpf = 3500) => {
    const R = rng(9),
      D = [];
    for (let i = 0; i < 26; i++) {
      const t = 0.009 + pow(R(), 1.6) * l;
      D.push([(t * sr) | 0, g * exp((-t / l) * 3.2) * (R() < 0.5 ? -1 : 1)]);
    }
    const o = y.slice(),
      F = svf(sr, lpf, 0.6);
    for (let i = 0; i < y.length; i++) {
      let v = 0;
      for (const [d, a] of D) if (i >= d) v += o[i - d] * a;
      y[i] += F.go(v).lp;
    }
    return y;
  };
  // 넓은 곳의 잔향. 길이가 다른 메아리 넷을 돌려 섞는다
  const verb = (y, sr, g, rt, lpf = 4000, pre = 0.008) => {
    const D = [0.0297, 0.0371, 0.0411, 0.0437].map(d => (d * sr) | 0),
      Z = D.map(d => new Float32Array(d)),
      I = [0, 0, 0, 0],
      K = D.map(d => pow(0.001, d / sr / rt)),
      L = [0, 0, 0, 0],
      o = [0, 0, 0, 0],
      c = 1 - exp((-T * lpf) / sr),
      P = new Float32Array(max(1, (pre * sr) | 0));
    let pi = 0;
    for (let i = 0; i < y.length; i++) {
      const x = P[pi];
      P[pi] = y[i];
      pi = (pi + 1) % P.length;
      let s = 0;
      for (let k = 0; k < 4; k++) {
        L[k] += (Z[k][I[k]] - L[k]) * c;
        o[k] = L[k] * K[k];
        s += o[k];
      }
      for (let k = 0; k < 4; k++) {
        Z[k][I[k]] = x + o[k] - s * 0.5;
        I[k] = (I[k] + 1) % D[k];
      }
      y[i] += (o[0] - o[1] + o[2] - o[3]) * g;
    }
    return y;
  };
  // 끝을 부드럽게 닫고 가장 큰 곳을 1로 맞춘다
  const nm = (y, sr = 0) => {
    if (sr) for (let i = 0, n = min(y.length, (0.06 * sr) | 0); i < n; i++) y[y.length - 1 - i] *= i / n;
    let m = 0;
    for (const v of y) {
      const a = v < 0 ? -v : v;
      if (a > m) m = a;
    }
    if (m) for (let i = 0; i < y.length; i++) y[i] /= m;
    return y;
  };
  // 짐승 목소리. f 높이, F 입 모양(울림 셋), a 크기, br 숨, jt 떨림, tl 어둡기, rg 거칠기, sb 한 번 걸러 약하게
  const vox = (sr, l, { f, F, a, br, jt, tl, Q, G, seed, rg = 0, sb = 0 }) => {
    const y = buf(sr, l),
      R = rng(seed),
      B = G.map(() => svf(sr, 500, 5)),
      lp = svf(sr, tl, 0.6);
    let p = 0,
      j = 0,
      A = 0,
      h = 100,
      od = 1,
      tr = 0;
    for (let i = 0; i < y.length; i++) {
      if (i % 48 == 0) {
        const t = i / sr;
        h = ln(f, t);
        A = ln(a, t);
        j = j * 0.9 + (R() - 0.5) * jt * 2;
        B.forEach((b, k) => b.set(ln(F[k], t), Q[k]));
        tr = rg * (R() - 0.5);
      }
      const dp = (h * (1 + j)) / sr;
      p += dp;
      if (p >= 1) {
        p -= 1;
        od = od > 0 ? 1 - sb : 1;
      }
      let s = 1 - 2 * p;
      if (p < dp) {
        const u = p / dp;
        s += 2 * u - u * u - 1;
      } else if (p > 1 - dp) {
        const u = (p - 1) / dp;
        s += u * u + 2 * u + 1;
      }
      s = lp.go(s * od * (1 + tr) + (R() * 2 - 1) * br).lp;
      let v = 0;
      for (let k = 0; k < B.length; k++) v += B[k].go(s).bp * G[k];
      y[i] = v * A;
    }
    return y;
  };
  // 사람 말. 숨구마다 높이가 내려가고 소리마디마다 자음과 모음을 이어 붙인다. 뜻은 없다
  const VW = [
    [730, 1200, 2600, 3500],
    [500, 1850, 2550, 3500],
    [300, 2250, 3000, 3600],
    [480, 900, 2450, 3400],
    [330, 850, 2300, 3300],
    [560, 1150, 2450, 3400],
    [350, 1450, 2300, 3300],
  ];
  const talk = (y, sr, R, { f0, sc, rate, oq, tl, br, g, acc, dn, cn, pz, bw, sh = 0, vn = 0 }) => {
    const N = y.length,
      q4 = sr / 48e3,
      B = [0, 1, 2, 3].map(() => svf(sr, 500, 8)),
      TL = svf(sr, tl, 0.6),
      FR = svf(sr, 4500, 1),
      G = [1, 0.6, 0.32, 0.16];
    let i = -floor(R() * sr * 0.6),
      p = 0,
      f = f0,
      cur = VW[0].slice(),
      j = 0;
    while (i < N) {
      const n = 3 + floor(R() * 7);
      for (let s = 0; s < n && i < N; s++) {
        const last = s == n - 1,
          L = (1 / rate) * (0.7 + R() * 0.6) * (last ? 1.6 : 1),
          V = VW[sh ? 0 : floor(R() * 7)],
          c = R(),
          ty = sh ? (s ? 0 : 4) : c < cn * 0.35 ? 1 : c < cn * 0.6 ? 2 : c < cn * 0.85 ? 3 : c < cn ? 4 : 0,
          cl = ty == 1 ? 0.045 + R() * 0.03 : ty == 2 ? 0.05 + R() * 0.05 : ty == 3 ? 0.045 : ty == 4 ? 0.035 : 0,
          tg = f0 * (1.16 - (dn * s) / n) * (1 + (R() - 0.5) * acc) * (last ? 0.88 : 1),
          a = g * (0.6 + R() * 0.4) * (last ? 0.75 : 1),
          pk = 0.2 + R() * 0.5,
          q0 = 1 - acc * R() * 0.5,
          q1 = 1 + acc * R() * 0.6,
          q2 = 1 - acc * R() * 0.8,
          V2 = VW[floor(R() * 7)],
          mv = 0.15 + R() * 0.45,
          tot = floor((cl + L) * sr),
          nc = floor(cl * sr);
        for (let k = 0; k < tot; k++, i++) {
          if (k % 32 == 0)
            for (let q = 0; q < 4; q++) {
              const t = V[q] * sc,
                m = k > nc ? (mv * (k - nc)) / (tot - nc) : 0;
              cur[q] += ((t + (V2[q] * sc - t) * m - cur[q]) * (k < nc ? 0.012 : 0.02)) / q4;
              B[q].set(cur[q], cur[q] / (bw * (1 + q * 0.55)));
            }
          const u = max(0, (k - nc) / (tot - nc));
          f += ((tg * (u < pk ? q0 + ((q1 - q0) * u) / pk : q1 + ((q2 - q1) * (u - pk)) / (1 - pk)) - f) * 0.0009) / q4;
          j = j * 0.995 + (R() - 0.5) * 0.0016;
          p += (f * (1 + j)) / sr;
          if (p >= 1) p -= 1;
          const w = R() * 2 - 1;
          let ex = p < oq ? 1.6 * ((2 * p) / oq - (3 * p * p) / oq / oq) : 0,
            e,
            no = 0;
          if (k < nc) {
            const u = k / nc;
            e = 0;
            if (ty == 1) {
              no = u > 0.55 ? exp((-(u - 0.55) * nc) / sr / 0.006) * 0.9 : 0;
              ex = 0;
            } else if (ty == 2) {
              no = sin(PI * u) * 0.55;
              ex = 0;
            } else if (ty == 3) e = 0.28;
            else {
              ex = w * 0.35 * u;
              e = 0.5;
            }
          } else e = min(1, (k - nc) / sr / 0.018) * (u < 0.55 ? 1 : pow(1 - (u - 0.55) / 0.45, 0.9));
          const x = TL.go(ex * (1 - vn) + w * (br * (p < oq ? 1 : 0.3) + vn * 0.8)).lp * e;
          let v = 0;
          for (let q = 0; q < 4; q++) v += B[q].go(x).bp * G[q] * (ty == 3 && k < nc && q ? 0.25 : 1);
          if (no) {
            FR.set(ty == 1 ? 2200 : 5200, 1);
            v += FR.go(w).bp * no * 0.22;
          }
          if (i >= 0 && i < N) y[i] += v * a;
        }
      }
      i += floor(sr * pz * (0.4 + R() * 1.4));
    }
  };
  // 이름: [표본율, 만드는 법, 몇 가지]
  const X = {
    // 발소리. 뒤꿈치가 닿고 밑창이 쓸린다
    step: [
      24e3,
      (sr, i) => {
        const R = rng(20 + i),
          y = buf(sr, 0.6),
          a = 0.88 + R() * 0.24,
          d = 0.94 + R() * 0.12;
        ring(y, 0.002, 100 * d, 0.016, a * 0.167, sr);
        ring(y, 0.002, 451 * d, 0.0033, a, sr);
        puff(y, 0.001, 0.071 * (0.85 + R() * 0.3), 2700 * (0.8 + R() * 0.4), 1.32, a * 0.289, sr, R, 0.024);
        for (let k = 0; k < 81; k++) {
          const u = R();
          ring(y, u * 0.29, 1200 * pow(6, R()), 0.00136 * (0.5 + R()), a * 0.042 * R() * (1 - u * 0.7), sr);
        }
        const t = 0.22 * (0.9 + R() * 0.2);
        ring(y, t, 130 * d, 0.011, a * 0.013, sr);
        puff(y, t, 0.05, 3375, 1.32, a * 0.037, sr, R, 0.024);
        return nm(verb(y, sr, 0.36, 0.8), sr);
      },
      4,
    ],
    // 야옹. 입을 열었다 오므린다
    meow: [
      32e3,
      (sr, i) => {
        const l = [0.5, 0.62, 0.42][i],
          f = [647, 590, 720][i],
          e = [0.94, 0.72, 0.86][i];
        return nm(
          vox(sr, l, {
            f: [
              [0, f],
              [l * 0.3, f * 1.19],
              [l * 0.65, f * 1.1],
              [l, f * 1.19 * e],
            ],
            F: [
              [
                [0, 516],
                [l * 0.35, 1067],
                [l * 0.6, 1013],
                [l, 898],
              ],
              [
                [0, 1200],
                [l * 0.35, 2479],
                [l, 1330],
              ],
              [
                [0, 2900],
                [l, 2465],
              ],
            ],
            a: [
              [0, 0],
              [0.05, 0.5],
              [l * 0.3, 1],
              [l * 0.6, 0.85],
              [l, 0],
            ],
            br: 0.05,
            jt: 0.0021,
            tl: 1500,
            Q: [6.4, 8.3, 10.2],
            G: [1, 1.8, 0.82],
            seed: 2 + i,
            rg: 0.36,
            sb: 0.075,
          }),
          sr,
        );
      },
      3,
    ],
    // 고르릉. 들이쉴 때와 내쉴 때 소리가 다르다
    purr: [
      24e3,
      sr => {
        const l = 3,
          R = rng(6),
          y = buf(sr, l),
          c = l / 2;
        let t = 0;
        while (t < l) {
          const h = (t % c) / c,
            x = h > 0.5,
            e = pow(sin(PI * min(1, (h % 0.5) * 2 * 1.08)), 0.35) * (x ? 0.94 : 1),
            a = max(0, e || 0) * (0.8 + R() * 0.4);
          ring(y, t, 189 * (x ? 0.93 : 1), 0.0065, a, sr, 1);
          ring(y, t, 633 * (0.9 + R() * 0.2), 0.0039, a * 0.89, sr, 1);
          puff(y, t, 0.0104, 392 * (x ? 0.85 : 1), 0.9, a * 0.65, sr, R, 0.002, 'bp', 1);
          t += (1 / (27.7 * (x ? 0.93 : 1))) * (0.96 + R() * 0.08);
        }
        return nm(y);
      },
    ],
    // 갈매기 한 번 우는 소리
    gull: [
      32e3,
      (sr, i) => {
        const l = i ? 0.306 : 0.38,
          f = i ? 920 : 957,
          y = buf(sr, l + 0.3);
        mix(
          y,
          vox(sr, l, {
            f: [
              [0, f],
              [l * 0.25, f * 1.49],
              [l * 0.7, f * 1.34],
              [l, f * 1.04],
            ],
            F: [
              [
                [0, 880],
                [l * 0.3, 1100],
                [l, 880],
              ],
              [
                [0, 3510],
                [l, 2980],
              ],
              [
                [0, 5125],
                [l, 5125],
              ],
            ],
            a: [
              [0, 0],
              [l * 0.12, 1],
              [l * 0.6, 0.8],
              [l, 0],
            ],
            br: 0.02,
            jt: 0.0276,
            tl: 8600,
            Q: [5.6, 6.7, 7.8],
            G: [1, 1.28, 0.234],
            seed: 3 + i,
            rg: 0.17,
            sb: 0.18,
          }),
          0,
          1,
          sr,
        );
        return nm(room(y, sr, 0.09, 0.35), sr);
      },
      2,
    ],
    // 음메
    cow: [
      24e3,
      sr => {
        const l = 1.68,
          y = buf(sr, l + 0.4),
          f = 116.4;
        mix(
          y,
          vox(sr, l, {
            f: [
              [0, f],
              [l * 0.35, f * 1.276],
              [l * 0.7, f * 1.24],
              [l, f * 0.95],
            ],
            F: [
              [
                [0, 289],
                [0.354, 289],
                [0.604, 466],
                [l * 0.8, 442],
                [l, 347],
              ],
              [
                [0, 688],
                [0.654, 983],
                [l, 737],
              ],
              [
                [0, 3296],
                [l, 3131],
              ],
            ],
            a: [
              [0, 0],
              [0.08, 0.35],
              [0.354, 0.45],
              [0.654, 1],
              [l * 0.75, 0.9],
              [l, 0],
            ],
            br: 0.454,
            jt: 0.0036,
            tl: 1100,
            Q: [6.06, 7.9, 9.1],
            G: [1, 1.4, 0.192],
            seed: 4,
            rg: 0.283,
            sb: 0.256,
          }),
          0,
          1,
          sr,
        );
        return nm(room(y, sr, 0.12, 0.3), sr);
      },
    ],
    // 꽥
    duck: [
      32e3,
      sr => {
        const l = 0.19,
          f = 560,
          y = buf(sr, l + 0.35);
        mix(
          y,
          vox(sr, l, {
            f: [
              [0, f],
              [l * 0.2, f * 1.39],
              [l, f * 1.27],
            ],
            F: [
              [
                [0, 764],
                [l * 0.25, 1091],
                [l, 818],
              ],
              [
                [0, 2000],
                [l, 1700],
              ],
              [
                [0, 4600],
                [l, 4600],
              ],
            ],
            a: [
              [0, 0],
              [l * 0.1, 1],
              [l * 0.6, 0.75],
              [l, 0],
            ],
            br: 0.34,
            jt: 0.0021,
            tl: 7340,
            Q: [6.8, 8.1, 9.5],
            G: [1, 0.816, 0.1],
            seed: 3,
            sb: 0.457,
          }),
          0,
          1,
          sr,
        );
        return nm(verb(y, sr, 0.23, 0.5, 3500), sr);
      },
    ],
    // 귀뚜라미
    cricket: [
      32e3,
      sr => {
        const l = 3,
          R = rng(8),
          y = buf(sr, l),
          one = (t, f, g, n) => {
            for (let k = 0; k < n; k++) {
              const L = (0.0238 * (0.9 + R() * 0.2) * sr) | 0,
                i0 = ((t + k * 0.054) * sr) | 0;
              let p = 0;
              for (let j = 0; j < L; j++) {
                const u = j / L;
                p += (T * f * (1 - 0.022 * u) * (1 + (R() - 0.5) * 0.0098)) / sr;
                y[(i0 + j) % y.length] += sin(p) * pow(sin(PI * u), 0.8) * g * (0.6 + 0.4 * min(1, (k + 1) / 3));
              }
            }
          };
        for (let i = 0; i < 9; i++) one((i * l) / 9 + R() * 0.02, 4087 * (0.995 + R() * 0.01), 0.8 + R() * 0.2, 5);
        for (let i = 0; i < 12; i++) one(((i + 0.4) * l) / 12 + R() * 0.05, 4300 * (0.99 + R() * 0.02), 0.3, 5);
        for (let i = 0; i < 24; i++) one(R() * l, 4087 * (0.9 + R() * 0.3), 0.11, 6);
        return nm(y);
      },
    ],
    // 따각. 말발굽 하나
    hoof: [
      48e3,
      (sr, i) => {
        const R = rng(4 + i),
          y = buf(sr, 0.5),
          f = 1249 * (i % 2 ? 0.75 : 1) * (0.96 + R() * 0.08) * (i > 1 ? 0.96 : 1);
        ring(y, 0.002, f, 0.0037, 1, sr);
        ring(y, 0.002, f * 2.215, 0.0026, 0.177, sr);
        ring(y, 0.002, 260, 0.0098, 0.051, sr);
        puff(y, 0.002, 0.0325, 1700 * (0.9 + R() * 0.2), 0.9, 1.23, sr, R, 0.0006);
        return nm(verb(y, sr, 0.665, 0.22, 6900), sr);
      },
      4,
    ],
    // 철판을 두드리는 망치
    ham: [
      48e3,
      (sr, i) => {
        const R = rng(11 + i * 7),
          y = buf(sr, 0.6),
          d = 0.985 + R() * 0.03;
        [1, 1.62, 2.09, 2.74, 3.47, 4.18, 5.21, 6.35, 7.7, 9.1].forEach((q, k) => {
          const m = q * (0.99 + R() * 0.02);
          ring(y, 0.002, 377 * m * d, 0.0125 / m, pow(m, 0.218) * (0.55 + R() * 0.9) * (k ? 1 : 0.763), sr);
        });
        puff(y, 0.002, 0.0407, 2520 * (0.92 + R() * 0.16), 0.7, 3.35, sr, R, 0.0004);
        ring(y, 0.002, 201, 0.016, 0.515, sr);
        return nm(room(y, sr, 0.107, 0.13, 6500), sr);
      },
      4,
    ],
    // 체육관 바닥에 튀는 공
    ball: [
      24e3,
      sr => {
        const R = rng(5),
          y = buf(sr, 1.3);
        ring(y, 0.002, 103, 0.0145, 1, sr);
        ring(y, 0.002, 228, 0.0214, 0.251, sr);
        ring(y, 0.002, 417, 0.0128, 0.1, sr);
        ring(y, 0.002, 1476, 0.086, 0.0126, sr);
        puff(y, 0.002, 0.028, 1885, 0.7, 1.86, sr, R, 0.0008);
        return nm(verb(y, sr, 0.517, 1.5, 3100), sr);
      },
    ],
    // 따르릉
    bike: [
      48e3,
      sr => {
        const R = rng(3),
          y = buf(sr, 1.25);
        for (let i = 0; i < 6; i++) {
          const t = 0.004 + i / 10.5,
            a = (0.7 + R() * 0.3) * (i % 2 ? 0.8 : 1),
            f = 2846;
          for (const [m, g, q] of [
            [1, 1, 1],
            [1.0168, 0.7, 1],
            [2.155, 0.283, 0.5],
            [2.164, 0.14, 0.5],
            [3.953, 0.653, 0.25],
          ])
            ring(y, t, f * m, 0.192 * q, a * g * 0.4, sr);
          puff(y, t, 0.006, 5200, 0.8, a * 0.165, sr, R, 0.0004);
          ring(y, t, 300, 0.004, a * 0.265, sr);
        }
        return nm(y, sr);
      },
    ],
    // 찰칵
    shut: [
      48e3,
      sr => {
        const R = rng(3),
          y = buf(sr, 0.8),
          f = 2370,
          c = (t, g, d) => {
            ring(y, t, f * d, 0.00097, g, sr);
            ring(y, t, f * 1.73 * d, 0.00068, g * 1.03, sr);
            ring(y, t, 859 * d, 0.0053, g * 0.077, sr);
            puff(y, t, 0.028, 4190, 0.7, g * 1.6, sr, R, 0.0004);
          };
        c(0.004, 1, 1);
        c(0.02, 0.4, 1.2);
        c(0.085, 0.88, 0.86);
        c(0.097, 0.44, 1.1);
        for (let t = 0.034; t < 0.29; t += 0.0085) ring(y, t, 3530 * (1 + R() * 0.1), 0.0012, 0.15, sr);
        return nm(verb(y, sr, 0.287, 0.25, 5000), sr);
      },
    ],
    // 밀려와 부서지는 파도
    wave: [
      32e3,
      sr => {
        const l = 4.8,
          b = 1.5,
          y = buf(sr, l),
          R = rng(4),
          A = svf(sr, 274, 1),
          B = svf(sr, 815, 0.5),
          C = svf(sr, 2450, 0.6),
          d = drift(R, 7),
          e = drift(R, 2.3),
          ev = (t, b) => (t < b ? pow(max(0, 1 - (b - t) / 1.07), 2) : exp(b - t));
        for (let i = 0; i < y.length; i++) {
          const t = i / sr,
            w = min(1, t / 0.35) * min(1, (l - t) / 0.8),
            x = R() * 2 - 1,
            E = ev(t, b) + 0.22 * ev(t, b + 1.5);
          y[i] =
            (A.go(x).lp * 1.28 * (0.118 + pow(E, 0.7)) +
              B.go(x).bp * 0.877 * (0.035 + E) * (0.75 + 0.5 * d(1 / sr)) +
              C.go(x).hp * 0.321 * (0.024 + pow(E, 0.8) * (t < b ? 0.4 : 1)) * (0.8 + 0.4 * e(1 / sr))) *
            w;
        }
        for (let k = 0; k < 329; k++) {
          const t = b + pow(R(), 1.6) * 3;
          bub(y, t, 1100 * pow(5, R()), 0.001 + R() * 0.003, 0.0445 * exp(b - t) * R(), 1, sr);
        }
        return nm(y);
      },
    ],
    // 졸졸 흐르는 물
    stream: [
      24e3,
      sr => {
        const l = 3.5,
          R = rng(3),
          y = buf(sr, l),
          d = drift(R, 2.2),
          F = svf(sr, 1286, 0.794),
          H = svf(sr, 235, 0.8);
        for (let k = 0; k < 1010; k++) {
          const f = 750 * pow(7.55, R());
          bub(y, R() * l, f, 0.0104 * pow(750 / f, 0.6) * (0.6 + R() * 0.8), exp(gs(R) * 0.837) * 0.16, 0.15 * R(), sr);
        }
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) {
              const x = R() * 2 - 1;
              a[i] = F.go(x).bp * 0.5 * (0.5 + d(1 / sr)) + H.go(x).lp * 0.312;
            }
          }),
        );
        return nm(y);
      },
    ],
    // 그릇에 물을 붓는 소리
    pour: [
      24e3,
      sr => {
        const l = 3,
          R = rng(3),
          y = buf(sr, l),
          d = drift(R, 14.5),
          F = svf(sr, 1810, 0.834),
          Q = svf(sr, 629, 6.05);
        for (let k = 0; k < 1257; k++)
          bub(y, R() * l, 1107 * pow(5.84, R()), 0.0042 * (0.6 + R() * 0.8), exp(gs(R) * 0.81) * 0.12, 0, sr);
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) a[i] = F.go(R() * 2 - 1).bp * 0.213 * (0.61 + 0.78 * d(1 / sr));
          }),
        );
        const z = y.slice();
        for (let k = 0; k < 2; k++)
          for (let i = 0; i < y.length; i++) {
            const v = Q.go(z[i]).bp;
            if (k) y[i] += v * 1.88;
          }
        return nm(y);
      },
    ],
    // 장작불
    fire: [
      32e3,
      sr => {
        const l = 3.5,
          R = rng(9),
          y = buf(sr, l),
          d = drift(R, 5.85),
          e = drift(R, 1.7),
          F = svf(sr, 117, 0.7),
          H = svf(sr, 2360, 0.6);
        for (let k = 0; k < 86; k++) {
          const t = R() * l,
            a = exp(gs(R) * 0.93) * 0.1;
          for (let c = 0; c < 1 + R() * 1.56; c++)
            ring(y, (t + c * R() * 0.012) % l, 1738 * pow(3.37, R()), 0.0004 * (0.5 + R()), a * (1 - 0.15 * c), sr, 1);
        }
        for (let k = 0; k < 3; k++)
          puff(y, R() * l, 0.02 + R() * 0.03, 469 * (0.7 + R() * 0.8), 1.5, 0.25 + R() * 0.4, sr, R, 0.0008, 'bp', 1);
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) {
              const x = R() * 2 - 1,
                q = d(1 / sr);
              a[i] = F.go(x).lp * 0.188 * (0.3 + q) + H.go(x).bp * 0.0087 * (0.4 + q * e(1 / sr) * 1.4);
            }
          }),
        );
        return nm(y);
      },
    ],
    // 골목을 훑는 바람
    wind: [
      24e3,
      sr => {
        const l = 5,
          R = rng(12),
          d = drift(R, 1.016),
          e = drift(R, 2.74),
          h = drift(R, 6),
          A = svf(sr, 300, 1),
          B = svf(sr, 600, 1),
          C = svf(sr, 130, 0.7),
          D = svf(sr, 3370, 0.6);
        return nm(
          seam(
            sr,
            l,
            a => {
              for (let i = 0; i < a.length; i++) {
                const u = d(1 / sr),
                  v = e(1 / sr),
                  w = h(1 / sr);
                if (i % 64 == 0) {
                  const f = 210.5 * pow(3.2, u * 0.7 + v * 0.3);
                  A.set(f, 2.04);
                  B.set(f * 1.86, 4.45);
                }
                const x = R() * 2 - 1,
                  g = 0.472 + 0.844 * (u * 0.7 + v * 0.3);
                a[i] =
                  A.go(x).bp * g +
                  B.go(x).bp * 0.157 * g * g +
                  C.go(x).lp * 0.815 * g +
                  D.go(x).bp * 0.304 * g * g * (0.4 + w);
              }
            },
            0.6,
          ),
        );
      },
    ],
    // 달군 철판에 기름이 튀는 소리
    fry: [
      32e3,
      sr => {
        const l = 3,
          R = rng(3),
          y = buf(sr, l),
          d = drift(R, 1.74),
          e = drift(R, 0.8),
          F = svf(sr, 1650, 0.6),
          H = svf(sr, 8030, 0.6),
          K = svf(sr, 521, 0.7);
        for (let k = 0; k < 1563; k++)
          ring(y, R() * l, 2730 * pow(3.62, R()), 0.00096 * (0.3 + R() * 1.08), 0.12 * exp(gs(R) * 0.94), sr, 1);
        for (let k = 0; k < 52; k++)
          puff(
            y,
            R() * l,
            0.0051 * (0.5 + R()),
            1910 + R() * 2420,
            1.2,
            0.18 * (0.4 + R() * 0.8),
            sr,
            R,
            0.0005,
            'bp',
            1,
          );
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) {
              const x = R() * 2 - 1;
              a[i] =
                (H.go(F.go(x).hp).lp * 0.263 + K.go(x).bp * 0.19) *
                (0.614 + 0.772 * d(1 / sr) * (0.5 + 0.5 * e(1 / sr)));
            }
          }),
        );
        return nm(y);
      },
    ],
    // 보글보글 끓는 소리
    boil: [
      24e3,
      sr => {
        const l = 3,
          R = rng(3),
          y = buf(sr, l),
          d = drift(R, 5.27),
          F = svf(sr, 6e3, 0.396),
          H = svf(sr, 206, 0.8);
        for (let k = 0; k < 681; k++) {
          const t = R() * l,
            f = 326 * pow(6.8, R()),
            a = exp(gs(R) * 1.02) * 0.16;
          for (let c = 0; c <= 0.891 * R(); c++)
            bub(
              y,
              (t + c * (0.012 + R() * 0.02)) % l,
              f * (1 + c * 0.05),
              0.00712 * sqrt(326 / f) * (0.6 + R() * 0.8),
              a * (1 - 0.1 * c),
              2.47 * R(),
              sr,
            );
        }
        for (let k = 0; k < 57; k++) ring(y, R() * l, 3250 * pow(2.5, R()), 0.0006 + R() * 0.001, 0.02 * R(), sr, 1);
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) {
              const x = R() * 2 - 1;
              a[i] = (F.go(x).bp * 0.649 + H.go(x).lp * 0.973) * (0.887 + 0.227 * d(1 / sr));
            }
          }),
        );
        return nm(y);
      },
    ],
    // 여럿이 치는 박수
    claps: [
      32e3,
      sr => {
        const l = 3,
          R = rng(5),
          y = buf(sr, l);
        for (let k = 0; k < 27; k++) {
          const f = 2200 * pow(1.8, R() * 2 - 1),
            per = 0.2 + R() * 0.14,
            g = 0.3 + R() * 0.7;
          for (let t = R() * per; t < l; t += per * (0.9 + R() * 0.2)) {
            const a = g * (0.7 + R() * 0.6);
            puff(y, t, 0.043 * (0.7 + R() * 0.6), f * (0.9 + R() * 0.2), 3.94, a, sr, R, 0.004, 'bp', 1);
          }
        }
        return nm(room(y, sr, 0.294, 0.864, 3320));
      },
    ],
    // 시장 웅성거림
    babble: [
      32e3,
      sr => {
        const l = 4,
          x = 0.4,
          a = buf(sr, l + x),
          R = rng(31),
          H = svf(sr, 190, 0.7);
        for (let v = 0; v < 13; v++) {
          const hi = R() < 0.5,
            f0 = (hi ? 283 : 162) * (0.86 + R() * 0.3);
          talk(a, sr, R, {
            f0,
            sc: (hi ? 1.14 : 1) * (0.95 + R() * 0.1),
            rate: 6.12 * (0.85 + R() * 0.3),
            oq: 0.45,
            tl: 1973 * (0.7 + R() * 0.6),
            br: 0.05,
            g: pow(R(), 3.96) * 0.9 + 0.1,
            acc: 0.33,
            dn: 0.2,
            cn: 0.93,
            pz: 0.31,
            bw: 62,
            vn: R() < 0.63 ? 0.59 : 0,
          });
        }
        for (let i = 0; i < a.length; i++) a[i] = H.go(a[i]).hp;
        return nm(seam(sr, l, o => o.set(a.subarray(0, o.length)), x));
      },
    ],
    // 야구장 함성
    cheer: [
      32e3,
      sr => {
        const l = 3.6,
          R = rng(6),
          y = buf(sr, l),
          c = buf(sr, l);
        for (let v = 0; v < 15; v++) {
          const hi = R() < 0.55;
          talk(y, sr, R, {
            f0: 235 * (hi ? 1.51 : 1) * (0.8 + R() * 0.45),
            sc: (hi ? 1.14 : 1) * (0.93 + R() * 0.14),
            rate: 1.58 * (0.8 + R() * 0.5),
            oq: 0.48,
            tl: 4460,
            br: 1.07,
            g: 0.3 + R() * 0.7,
            acc: 0.26,
            dn: 0.1,
            cn: 0.6,
            pz: 0.12,
            bw: 123,
            sh: 1,
          });
        }
        nm(y);
        for (let k = 0; k < 18; k++) {
          const f = 1200 + R() * 1700,
            per = 0.2 + R() * 0.14;
          for (let t = 0.1 + R() * per; t < l - 0.2; t += per * (0.9 + R() * 0.2))
            puff(c, t, 0.043 * (0.7 + R() * 0.6), f, 3, 0.3 + R() * 0.7, sr, R, 0.004);
        }
        nm(c);
        for (let i = 0; i < y.length; i++) {
          const t = i / sr;
          y[i] = (y[i] + c[i] * 0.394) * pow(min(1, t / 0.246), 1.4) * min(1, (l - t) / 1.3);
        }
        return nm(verb(y, sr, 0.596, 0.965, 1930), sr);
      },
    ],
    // 시동을 걸고 부르릉
    rev: [
      24e3,
      sr => {
        const l = 3.1,
          R = rng(5),
          y = buf(sr, l),
          r0 = 20.7,
          r1 = 130;
        for (let t = 0.02; t < 0.6; t += 1 / 10.4) {
          puff(y, t, 0.05, 510 * (1 + 0.15 * sin(t * 40)), 2.5, 0.672 * (0.8 + R() * 0.4), sr, R, 0.004);
          ring(y, t, 161, 0.012, 0.538, sr);
        }
        const P = [
          [0, 33],
          [0.15, r0],
          [0.45, 21.8],
          [0.816, r1],
          [0.966, 123.5],
          [1.866, 22.8],
          [2.6, r0],
        ];
        let t = 0.6;
        for (let i = 0; t < l - 0.05; i++) {
          const u = t - 0.6,
            r = ln(P, u),
            a =
              (0.45 + 0.55 * min(1, r / r1)) *
              min(1, (l - t) / 0.5) *
              min(1, u / 0.03 + 0.2) *
              (0.8 + 0.4 * R()) *
              (i % 4 == 1 ? 0.5 : i % 2 ? 0.75 : 1),
            k = 1 + (0.25 * (r - r0)) / (r1 - r0);
          ring(y, t, 124 * k, 0.0166, a, sr);
          ring(y, t, 325 * k, 0.0116, a * 0.446, sr);
          ring(y, t, 782 * k, 0.0075, a * 0.16, sr);
          puff(y, t, min(0.03, 0.9 / r), 1980 * k, 0.8, a, sr, R, 0.0008);
          t += (1 / r) * (0.985 + R() * 0.03);
        }
        nm(y);
        for (let i = 0; i < y.length; i++) y[i] = tanh(y[i] * 4.3);
        return nm(verb(y, sr, 0.24, 0.35, 3000), sr);
      },
    ],
    // 마을버스 디젤 엔진. 세기가 조금씩 다른 여섯 실린더가 돌아가며 터진다. 되풀이하면서 빠르기만 바꿔 튼다
    bus: [
      32e3,
      sr => {
        const n = 126,
          r = 41,
          l = n / r,
          R = rng(5),
          y = buf(sr, l),
          C = Array.from({ length: 6 }, () => 1 - 0.279 * R()),
          d = drift(R, 2.98),
          F = svf(sr, 1240, 0.48),
          H = svf(sr, 2560, 0.6);
        for (let k = 0; k < n; k++) {
          const t = ((k + R() * 0.0315) / r) % l,
            a = C[k % 6] * (0.85 + R() * 0.3);
          ring(y, t, 76.4 * (0.97 + R() * 0.06), 0.0162, a * 0.357, sr, 1);
          ring(y, t, 784 * (0.97 + R() * 0.06), 0.0118, a * 0.186, sr, 1);
          puff(y, t, 0.0135, 2270 * (0.9 + R() * 0.2), 1, a * 1.48, sr, R, 0.0004, 'bp', 1);
        }
        add(
          y,
          seam(sr, l, a => {
            for (let i = 0; i < a.length; i++) {
              const x = R() * 2 - 1;
              a[i] =
                (F.go(x).bp * 0.357 + H.go(x).hp * 0.0274) *
                (0.877 + 0.246 * exp(-(((i / sr) * r) % 1) * 3)) *
                (0.693 + 0.614 * d(1 / sr));
            }
          }),
        );
        const o = new Float32Array(y.length * 2);
        o.set(y);
        o.set(y, y.length);
        return nm(room(o, sr, 0.546, 0.233, 3920).slice(y.length));
      },
    ],
    // 기차 바퀴
    rail: [
      24e3,
      sr => {
        const gp = 0.558,
          n = 5,
          l = gp * n,
          R = rng(5),
          y = buf(sr, l),
          A = svf(sr, 165, 0.7),
          B = svf(sr, 652, 0.55),
          C = svf(sr, 5930, 0.6),
          Q = svf(sr, 2560, 14),
          d = drift(R, 11.6),
          e = drift(R, 7.45);
        const z = seam(
          sr,
          l,
          a => {
            let p = 0;
            for (let i = 0; i < a.length; i++) {
              const w = R() * 2 - 1,
                g = 0.355 + 1.097 * d(1 / sr),
                h = e(1 / sr);
              if (i % 64 == 0) Q.set(2560 * (1 + 0.06 * h), 14);
              p += (T * 2560 * (1 + 0.05 * h)) / sr;
              a[i] =
                (A.go(w).lp * 0.167 + B.go(w).bp * 0.652 + C.go(w).bp * 0.034) * g +
                (Q.go(w).bp * 1.5 + sin(p) * 0.5) * 0.173 * h * h;
            }
          },
          0.35,
        );
        for (let k = 0; k < n; k++)
          for (const [o, v] of [
            [0, 1],
            [0.0756, 0.8],
            [0.278, 0.9],
            [0.3536, 0.72],
          ]) {
            const t = (k * gp + (o * gp) / 0.62) % l,
              a = v * (0.8 + R() * 0.4);
            ring(y, t, 175, 0.03, a * 0.636, sr, 1);
            ring(y, t, 781 * (0.95 + R() * 0.1), 0.0091, a * 0.06, sr, 1);
            puff(y, t, 0.13, 792, 0.6, a * 0.687, sr, R, 0.003, 'bp', 1);
          }
        add(y, z);
        const y2 = buf(sr, l * 2);
        mix(y2, y, 0, 1, sr);
        mix(y2, y, l, 1, sr);
        return nm(verb(y2, sr, 0.652, 1.5).slice(y.length));
      },
    ],
    // 기차 기적
    thorn: [
      24e3,
      sr => {
        const l = 3.1,
          R = rng(4),
          y = buf(sr, l),
          F = [1, 1.188, 1.505, 1.867].map(m => 323.5 * m * (1 + (R() - 0.5) * 0.01)),
          P = F.map(() => R()),
          L = svf(sr, 1200, 0.6),
          B = svf(sr, 1511, 0.6);
        for (let i = 0; i < y.length; i++) {
          const t = i / sr;
          let e = 0,
            b = 0;
          for (const [a, z] of [
            [0.03, 0.59],
            [0.77, 1.94],
          ])
            if (t > a && t < z + 0.12) {
              e = min(1, (t - a) / 0.028) * (t > z ? max(0, 1 - (t - z) / 0.12) : 1);
              b = 0.035 * exp(-(t - a) / 0.05) + (t > z ? 0.176 * (t - z) : 0);
            }
          if (!e) continue;
          let s = 0;
          F.forEach((f, k) => {
            P[k] += (f * (1 - b)) / sr;
            if (P[k] >= 1) P[k]--;
            s += (1 - 2 * P[k]) * (k == 3 ? 0.18 : 1);
          });
          s = tanh((s * 0.4 + (R() * 2 - 1) * 0.6) * 2.29 * e);
          const v = L.go(s).lp;
          y[i] = (v + B.go(v).bp * 2.4) * e;
        }
        return nm(verb(y, sr, 1.2, 2, 4700), sr);
      },
    ],
    // 원두 가는 소리
    grind: [
      32e3,
      sr => {
        const l = 3,
          R = rng(5),
          A = svf(sr, 468, 1.24),
          B = svf(sr, 1722, 1.24),
          C = svf(sr, 1397, 0.6),
          d = drift(R, 15),
          e = drift(R, 3),
          y = seam(
            sr,
            l,
            a => {
              let q = 0;
              for (let i = 0; i < a.length; i++) {
                q += (300 * (1 + 0.034 * (e(1 / sr) - 0.5))) / sr;
                if (q >= 1) q--;
                const g = 0.713 + 0.459 * d(1 / sr),
                  s = (1 - 2 * q) * 0.6 + (q < 0.5 ? 0.3 : -0.3);
                a[i] =
                  tanh((s * 0.4 + A.go(s).bp * 0.1 + B.go(s).bp * 0.12) * g * 2.06) * 0.5 +
                  C.go(R() * 2 - 1).bp * 1.33 * g * 0.5;
              }
            },
            0.3,
          );
        for (let k = 0; k < 111; k++)
          ring(y, R() * l, 1254 * pow(4, R()), 0.0024 * (0.5 + R()), 0.2 * exp(gs(R) * 0.6) * 0.3, sr, 1);
        return nm(y);
      },
    ],
    // 불꽃이 터지고 조금 뒤에 지지직
    burst: [
      32e3,
      sr => {
        const l = 3.4,
          R = rng(5),
          y = buf(sr, l),
          one = (t, g, k) => {
            puff(y, t, 0.326, 62.7 * k, 1, g * 1.82, sr, R, 0.004, 'lp');
            puff(y, t, 0.0615, 1400 * k, 0.5, g * 0.978, sr, R, 0.0015);
          };
        one(0.03, 1, 1);
        one(0.68, 0.5, 1.05);
        nm(y);
        for (let i = 0; i < y.length; i++) y[i] = tanh(y[i] * 1.29);
        for (let k = 0; k < 156; k++) {
          const t = 0.35 + pow(R(), 1.2) * 0.677;
          puff(
            y,
            t,
            0.0213 * (0.5 + R()),
            3650 * (0.7 + R() * 0.8),
            0.91,
            0.451 * R() * (1.3 - t / 2.6),
            sr,
            R,
            0.0005,
          );
        }
        const F = svf(sr, 4200, 0.6);
        for (let i = (0.25 * sr) | 0; i < y.length; i++)
          y[i] += F.go(R() * 2 - 1).hp * 0.114 * max(0, 1 - abs(i / sr - 0.9) / 1.1);
        return nm(verb(y, sr, 0.469, 1.69, 5000, 0.03), sr);
      },
    ],
    // 뻥. 솥이 터지듯 열리고 김이 빠진다
    bang: [
      24e3,
      sr => {
        const R = rng(5),
          y = buf(sr, 1.9);
        puff(y, 0.002, 0.3, 95, 0.8, 2.2, sr, R, 0.002, 'lp');
        puff(y, 0.002, 0.05, 1300, 0.5, 1.3, sr, R, 0.0006);
        puff(y, 0.004, 0.14, 520, 0.6, 0.9, sr, R, 0.001);
        nm(y);
        for (let i = 0; i < y.length; i++) y[i] = tanh(y[i] * 2.6);
        const F = svf(sr, 3200, 0.6);
        for (let i = (0.05 * sr) | 0; i < y.length; i++) {
          const t = i / sr;
          y[i] += F.go(R() * 2 - 1).hp * 0.16 * min(1, (t - 0.05) / 0.08) * exp(-(t - 0.13) / 0.28);
        }
        return nm(verb(y, sr, 0.5, 1.3, 3000, 0.02), sr);
      },
    ],
    // 목탁. 속이 빈 나무가 짧게 운다
    wood: [
      48e3,
      (sr, i) => {
        const R = rng(5 + i),
          y = buf(sr, 0.7),
          d = 1 + (R() - 0.5) * 0.02;
        ring(y, 0.002, 640 * d, 0.016, 1, sr);
        ring(y, 0.002, 1818 * d, 0.0067, 0.135 * (0.7 + R() * 0.6), sr);
        ring(y, 0.002, 3072 * d, 0.0047, 0.188 * (0.7 + R() * 0.6), sr);
        ring(y, 0.002, 270, 0.0176, 0.373, sr);
        puff(y, 0.002, 0.012, 720 * (0.9 + R() * 0.2), 0.8, 1.9, sr, R, 0.0005);
        return nm(verb(y, sr, 0.17, 0.45, 2510), sr);
      },
      3,
    ],
    // 범종. 통나무로 치면 낮은 소리가 오래 울리고, 살짝 어긋난 두 음이 겹쳐 맥놀이가 생긴다
    jong: [
      24e3,
      sr => {
        const y = buf(sr, 4.8),
          R = rng(3);
        [
          [1, 0.45],
          [2.5, 0.248],
          [4.28, 0.485],
          [5.4, 0.494],
          [7.98, 0.345],
          [9.13, 0.372],
        ].forEach(([m, g], k) => {
          const t = 2.52 * pow(m, -0.395),
            d = 1.187 * (1 + k * 0.35);
          ring(y, 0.004, 141 * m - d, t, g, sr);
          ring(y, 0.004, 141 * m + d, t * 0.95, g * 0.712, sr);
        });
        puff(y, 0.003, 0.0304, 585, 0.7, 0.589, sr, R, 0.002, 'lp');
        puff(y, 0.003, 0.012, 1011, 0.8, 0.703, sr, R, 0.0008);
        verb(y, sr, 0.433, 2.89, 3317, 0.02);
        const e = (0.9 * sr) | 0;
        for (let i = 0; i < e; i++) y[y.length - 1 - i] *= i / e;
        return nm(y);
      },
    ],
    // 책장 한 장. 스르륵 넘어가다 탁 눕는다
    page: [
      48e3,
      sr => {
        const R = rng(5),
          l = 0.34,
          y = buf(sr, 0.55),
          n = (l * sr) | 0,
          F = svf(sr, 1880, 0.76);
        for (let i = 0; i < n; i++) {
          const u = i / n;
          if (i % 64 == 0) F.set(1880 * pow(1.6, u), 0.76);
          y[i + 60] += F.go(R() * 2 - 1).bp * (u < 0.76 ? pow(u / 0.76, 1.6) : pow(1 - (u - 0.76) / 0.24, 1.3));
        }
        for (let j = 0; j < 46; j++) {
          const u = pow(R(), 0.7);
          ring(
            y,
            0.002 + u * l,
            2400 * pow(3, R()),
            0.0007 * (0.5 + R()),
            0.34 * R() * (u < 0.76 ? u / 0.76 : 1 - u * 0.4),
            sr,
          );
        }
        puff(y, 0.002 + l * 0.76, 0.02, 1500, 0.8, 1.2, sr, R, 0.001);
        return nm(room(y, sr, 0.1, 0.12), sr);
      },
    ],
  };
  return {
    names: Object.keys(X).flatMap(k => Array.from({ length: X[k][2] || 1 }, (_, i) => (X[k][2] ? k + i : k))),
    make(k, q) {
      let i = 0;
      if (!X[k]) {
        i = +k.slice(-1);
        k = k.slice(0, -1);
      }
      const [s, f] = X[k],
        sr = q || s;
      return { sr, y: f(sr, i) };
    },
  };
};
