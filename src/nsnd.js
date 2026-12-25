// 밤 장면 소리. 가까이 가면 들리고 멀어지면 사라진다. 녹음한 소리 없이 모두 코드로 만든다
import { bus, snd, play, roll } from './audio.js';
import { bgm, pluck, hz } from './music.js';
let A, nz;
const LA = 0.14,
  { random: R, sin, PI, max, min } = Math,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const init = () => {
  const b = bus();
  if (!b) return 0;
  if (A != b.A) {
    A = b.A;
    nz = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
    const d = nz.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  }
  return 1;
};
const gain = (v, d) => {
    const g = A.createGain();
    g.gain.value = v;
    g.connect(d);
    return g;
  },
  filt = (ty, f, q, d) => {
    const k = A.createBiquadFilter();
    k.type = ty;
    k.frequency.value = f;
    k.Q.value = q;
    k.connect(d);
    return k;
  };
// 한 번 나는 음과 잡음
const tone = (d, f, t, l, v, ty = 'sine', f2 = 0, atk = 0.004) => {
  t = max(t, A.currentTime);
  const o = A.createOscillator(),
    g = A.createGain();
  o.type = ty;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + l);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0003, t + l);
  o.connect(g);
  g.connect(d);
  o.start(t);
  o.stop(t + l + 0.03);
};
const hit = (d, f, t, l, v, q = 1, ty = 'bandpass', atk = 0.003) => {
  t = max(t, A.currentTime);
  const s = A.createBufferSource(),
    g = A.createGain();
  s.buffer = nz;
  s.loop = l > 0.7;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0003, t + l);
  s.connect(filt(ty, f, q, g));
  g.connect(d);
  s.start(t, R() * 1.2, l + 0.05);
};
// 길게 부는 소리. 여러 음을 겹치고 천천히 들고 난다
const blow = (d, F, t, l, v, lp, ty = 'sawtooth', atk = 0.12, rel = 0.35) => {
  t = max(t, A.currentTime);
  const g = A.createGain(),
    k = filt('lowpass', lp, 0.5, g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + atk);
  g.gain.setValueAtTime(v, t + max(atk, l - rel));
  g.gain.linearRampToValueAtTime(0, t + l);
  g.connect(d);
  for (const f of F) {
    const o = A.createOscillator();
    o.type = ty;
    o.frequency.value = f;
    o.connect(k);
    o.start(t);
    o.stop(t + l + 0.05);
  }
};
// 이어지는 잡음과 이어지는 음
const hum = (d, ty, f, q, v = 0) => {
  const g = gain(v, d),
    s = A.createBufferSource(),
    k = filt(ty, f, q, g);
  s.buffer = nz;
  s.loop = true;
  s.connect(k);
  s.start(0);
  return { g: g.gain, f: k.frequency, x: s };
};
const drone = (d, ty, f, lp, v = 0) => {
  const g = gain(v, d),
    o = A.createOscillator(),
    k = filt('lowpass', lp, 0.6, g);
  o.type = ty;
  o.frequency.value = f;
  o.connect(k);
  o.start(0);
  return { g: g.gain, f: o.frequency, x: o };
};
const to = (p, v, k = 0.08) => p.setTargetAtTime(v, A.currentTime, k);
// 되풀이하는 장단. L: [언제(칸), 할 일], n칸이 한 바퀴
const loop = (L, n, u) => {
  L.sort((a, b) => a[0] - b[0]);
  let i = 0,
    b = 0;
  return {
    re() {
      i = b = 0;
    },
    go(c, now) {
      for (let k = 0; k < 64; k++) {
        const t = (b * n + L[i][0]) * u;
        if (t > c + LA) return;
        if (t >= c - 0.05) L[i][1](now + t - c, b);
        if (++i >= L.length) {
          i = 0;
          b++;
        }
      }
    },
  };
};
// 이따금 나는 소리
const now_and = (a, b, f, w = 0) => {
  let n = w;
  return {
    go(c, t) {
      if (c < n) return;
      n = c + a + R() * (b - a);
      f(t + R() * 0.03);
    },
  };
};
const bell = (d, f, t, l, v) => {
  tone(d, f, t, l, v);
  tone(d, f * 2.76, t, l * 0.4, v * 0.32);
  tone(d, f * 5.4, t, l * 0.16, v * 0.16);
};
const SC = {
  // 철판에 기름 튀는 소리
  sizzle(d) {
    const a = roll(d, 'fry', 0.3),
      k = now_and(
        1.6,
        3.4,
        t => {
          for (let i = 0; i < 2 + R() * 2; i++) play(d, 'ham' + (i % 4), t + i * 0.13, 0.05, 2.3 + R() * 0.3);
        },
        0.8,
      );
    return {
      x: [a],
      go(c, t) {
        to(a.g, 0.32 + 0.08 * sin(c * 2.1) * sin(c * 0.7 + 1), 0.15);
        k.go(c, t);
      },
    };
  },
  // 뻥튀기: 돌아가는 통, 호루라기, 그리고 뻥
  pop(d, E) {
    const a = hum(d, 'lowpass', 240, 0.5, 0.12),
      k = now_and(0.17, 0.21, t => hit(d, 900 + R() * 300, t, 0.03, 0.05, 2));
    let n = 3.1;
    return {
      x: [a],
      re() {
        n = 3.1;
      },
      go(c, t) {
        k.go(c, t);
        if (c > n - 1.15 && !this.w) {
          this.w = 1;
          for (let i = 0; i < 22; i++) tone(d, 2650 + (i % 2) * 190, t + i * 0.032, 0.05, 0.035, 'triangle');
        }
        if (c > n) {
          n = c + 15;
          this.w = 0;
          E.pop = E.t;
          play(d, 'bang', t, 0.95);
          for (let i = 0; i < 26; i++)
            hit(d, 2600 + R() * 2400, t + 0.12 + R() * R() * 1.5, 0.018, 0.09 * R() + 0.03, 3);
        }
      },
    };
  },
  // 찜통에서 김이 오르고 물이 끓는다
  steam(d) {
    const a = hum(d, 'highpass', 2600, 0.4),
      b = roll(d, 'boil', 0.2),
      s = now_and(
        3.6,
        6,
        t => {
          tone(d, 1240, t, 0.35, 0.02);
          tone(d, 1890, t, 0.2, 0.014);
          hit(d, 3000, t, 1.1, 0.09, 0.5, 'highpass', 0.2);
        },
        2.2,
      );
    return {
      x: [a, b],
      go(c, t) {
        to(a.g, 0.022 + 0.014 * sin(c * 0.9), 0.3);
        to(b.g, 0.2 + 0.05 * sin(c * 1.7), 0.3);
        s.go(c, t);
      },
    };
  },
  // 굿거리장단: 덩 기덕 쿵 더러러러 쿵 기덕 쿵 더러러러
  janggu(d) {
    const U = 0.2702,
      kung = (t, v = 1) => {
        tone(d, 104, t, 0.34, 0.42 * v, 'sine', 66);
        hit(d, 260, t, 0.09, 0.22 * v, 0.8, 'lowpass');
      },
      duk = (t, v = 1) => {
        hit(d, 1750, t, 0.07, 0.42 * v, 1.3);
        tone(d, 455, t, 0.06, 0.12 * v, 'triangle', 330);
      },
      gi = t => {
        duk(t - 0.055, 0.4);
        duk(t, 0.85);
      },
      roll = t => {
        for (let i = 0; i < 4; i++) duk(t + i * U * 0.24, 0.5 - 0.07 * i);
      },
      kk = (t, v) => {
        for (const [f, q] of [
          [1130, 1],
          [1710, 0.6],
          [2890, 0.35],
        ])
          tone(d, f, t, 0.13, 0.02 * q * v, 'triangle');
      };
    return {
      m: 0.12,
      ...loop(
        [
          [
            0,
            (t, b) => {
              kung(t, 1.05);
              duk(t, 0.95);
              kk(t, 1.3);
              tone(d, 63, t, 0.5, 0.3, 'sine', 50);
              if (b % 2 == 0)
                for (const [f, v] of [
                  [164, 0.085],
                  [247, 0.03],
                  [331, 0.02],
                ])
                  tone(d, f, t, 3.6, v, 'sine', f * 1.012, 0.03);
            },
          ],
          [2, gi],
          [
            3,
            t => {
              kung(t);
              kk(t, 0.8);
            },
          ],
          [5, roll],
          [
            6,
            t => {
              kung(t);
              kk(t, 1);
              tone(d, 63, t, 0.4, 0.2, 'sine', 50);
            },
          ],
          [8, gi],
          [
            9,
            t => {
              kung(t);
              kk(t, 0.8);
            },
          ],
          [11, roll],
        ],
        12,
        U,
      ),
    };
  },
  // 건널목 종, 기적, 덜컹거리는 바퀴
  rail(d, E) {
    const r = roll(d, 'rail'),
      b = loop(
        [
          [0, t => bell(d, 1046, t, 0.3, 0.075)],
          [1, t => bell(d, 932, t, 0.3, 0.075)],
        ],
        2,
        0.34,
      );
    let h = 0;
    return {
      x: [r],
      re() {
        h = 0;
        b.re();
      },
      go(c, t) {
        if (!E.go) {
          to(r.g, 0, 0.6);
          h = 0;
          return;
        }
        b.go(c, t);
        if (!h) {
          h = 1;
          play(d, 'thorn', t + 0.35, 0.2);
        }
        to(r.g, 0.62 * (E.nr ?? 1), 0.12);
      },
    };
  },
  // 멀리서 배가 서로 부른다
  horn(d) {
    let n = 1.4;
    const w = hum(d, 'lowpass', 420, 0.4);
    return {
      x: [w],
      re() {
        n = 1.4;
      },
      go(c, t) {
        to(w.g, 0.05 + 0.045 * sin(c * 0.75), 0.4);
        if (c < n) return;
        n = c + 24 + R() * 10;
        blow(d, [87.3, 88.1, 174.9, 131.2], t, 2.5, 0.16, 430, 'sawtooth', 0.35, 0.8);
        blow(d, [110, 110.9, 220.4], t + 3.4, 1.9, 0.055, 380, 'sawtooth', 0.3, 0.8);
      },
    };
  },
  // 언덕을 오르는 마을버스. 지나가며 가볍게 경적을 두 번
  bus(d, E) {
    const a = roll(d, 'bus'),
      w = hum(d, 'bandpass', 900, 0.4);
    let p = 0,
      s = 1;
    return {
      x: [a, w],
      re() {
        p = 0;
      },
      go(c, t) {
        const n = E.nr ?? 0,
          v = E.bv ?? 6;
        to(a.f, 0.78 + v * 0.12, 0.25);
        to(a.g, 0.42 * n);
        to(w.g, 0.05 * n * min(1, v / 3));
        if (E.show && !p && c > 3.3) {
          p = 1;
          for (const o of [0, 0.2]) blow(d, [415, 523], t + o, 0.13, 0.035, 2200, 'square', 0.01, 0.03);
        }
        const q = v < 0.05;
        if (q != s) {
          s = q;
          if (n > 0.15) hit(d, 3600, t, 0.7, 0.1 * n, 0.6, 'highpass', 0.03);
        }
      },
    };
  },
  // 엘리베이터: 딩동, 낮은 모터 소리
  lift(d, E) {
    const a = drone(d, 'triangle', 98, 420),
      b = drone(d, 'sine', 196, 900),
      w = hum(d, 'bandpass', 1500, 1.2);
    let m = 0;
    return {
      x: [a, b, w],
      re() {
        m = 0;
      },
      go(c, t) {
        const v = E.mv ? 1 : 0;
        to(a.g, 0.055 * v, 0.25);
        to(b.g, 0.03 * v, 0.25);
        to(w.g, 0.012 * v, 0.25);
        if (v != m) {
          m = v;
          if (v) {
            bell(d, 783.99, t + 0.05, 0.8, 0.06);
            bell(d, 659.25, t + 0.38, 1, 0.055);
          } else bell(d, 1046.5, t, 0.9, 0.05);
        }
      },
    };
  },
  // 아코디언 왈츠. 이 게임에 맞춰 지은 열여섯 마디
  acc(d) {
    const U = 0.462,
      trem = A.createGain(),
      l = A.createOscillator(),
      lg = gain(0.13, trem.gain);
    trem.gain.value = 0.87;
    l.frequency.value = 5.4;
    l.connect(lg);
    l.start(0);
    const lp = filt('lowpass', 3100, 0.4, trem);
    trem.connect(d);
    const reed = (f, t, n, v) => {
      t = max(t, A.currentTime);
      const g = A.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.045);
      g.gain.setValueAtTime(v * 0.92, t + max(0.05, n - 0.07));
      g.gain.linearRampToValueAtTime(0, t + n);
      g.connect(lp);
      for (const [k, q, ty] of [
        [1.0034, 0.5, 'sawtooth'],
        [0.9966, 0.5, 'sawtooth'],
        [0.5, 0.22, 'square'],
      ]) {
        const o = A.createOscillator(),
          h = gain(q, g);
        o.type = ty;
        o.frequency.value = f * k;
        o.connect(h);
        o.start(t);
        o.stop(t + n + 0.03);
      }
    };
    const M = [
        'E5 2,C5 1',
        'A4 3',
        'D5 1,F5 1,E5 1',
        'C5 3',
        'B4 1,D5 1,C5 1',
        'B4 1.5,A4 .5,Ab4 1',
        'A4 2,E4 1',
        'A4 3',
        'F5 2,E5 1',
        'G5 2,E5 1',
        'D5 1,E5 1,F5 1',
        'E5 3',
        'F5 1.5,E5 .5,D5 1',
        'E5 1,C5 1,A4 1',
        'B4 1,C5 1,Ab4 1',
        'A4 3',
      ],
      H = [
        ['A2', 'C4 E4'],
        ['A2', 'C4 E4'],
        ['D3', 'D4 F4'],
        ['A2', 'C4 E4'],
        ['E2', 'D4 Ab4'],
        ['E2', 'D4 Ab4'],
        ['A2', 'C4 E4'],
        ['A2', 'C4 E4'],
        ['F2', 'C4 F4'],
        ['C3', 'C4 E4'],
        ['G2', 'B3 F4'],
        ['C3', 'C4 E4'],
        ['D3', 'D4 F4'],
        ['A2', 'C4 E4'],
        ['E2', 'D4 Ab4'],
        ['A2', 'C4 E4'],
      ],
      L = [];
    M.forEach((m, i) => {
      let b = i * 3;
      for (const q of m.split(',')) {
        const [n, k] = q.split(' '),
          s = b;
        L.push([s, t => reed(hz(n), t, k * U * 0.96, 0.085)]);
        b += +k;
      }
    });
    H.forEach(([b, c], i) => {
      L.push([
        i * 3,
        t => {
          tone(d, hz(b), t, 0.5, 0.17, 'triangle', 0, 0.012);
          tone(d, hz(b) * 2, t, 0.3, 0.05, 'triangle', 0, 0.01);
        },
      ]);
      for (const k of [1, 2])
        L.push([
          i * 3 + k,
          t => {
            for (const n of c.split(' ')) reed(hz(n), t, U * 0.42, 0.028);
          },
        ]);
    });
    return { m: 0.1, x: [{ x: l }], ...loop(L, 48, U) };
  },
  // 그라인더와 커피 기계
  grind(d, E) {
    const a = roll(d, 'grind'),
      s = now_and(
        5,
        8,
        t => {
          hit(d, 3300, t, 1.3, 0.1, 0.5, 'highpass', 0.25);
          tone(d, 1870, t + 1.5, 0.18, 0.02);
          tone(d, 2560, t + 1.62, 0.14, 0.014);
        },
        2.4,
      );
    return {
      x: [a],
      go(c, t) {
        const v = E.on2 ? 1 : 0;
        to(a.g, 0.3 * v, 0.06);
        to(a.f, 0.8 + 0.2 * v, 0.12);
        s.go(c, t);
      },
    };
  },
  // 책장 넘기는 소리와 바람에 흔들리는 종
  chime(d) {
    const P = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093],
      k = now_and(0.45, 1.7, t => {
        const n = R() < 0.35 ? 3 : 1;
        for (let i = 0; i < n; i++) bell(d, P[(R() * 6) | 0], t + i * 0.14, 1.7, 0.035);
      }),
      p = now_and(3, 5.5, t => play(d, 'page', t, 0.12, 0.95 + R() * 0.15), 1.2);
    return {
      x: [],
      go(c, t) {
        k.go(c, t);
        p.go(c, t);
      },
    };
  },
  // 기타, 건반, 카혼
  strum(d) {
    const U = 0.2534,
      C = [
        ['G2 D3 G3 B3 D4 G4', 'B4'],
        ['D3 A3 D4 Gb4', 'A4'],
        ['E2 B2 E3 G3 B3 E4', 'G4'],
        ['C3 G3 C4 E4', 'E4'],
      ],
      L = [],
      st = (ch, t, v, up) => {
        const N = ch.split(' ');
        (up ? N.slice(-3).reverse() : N).forEach((n, i) => {
          const s = A.createBufferSource(),
            q = max(t + i * 0.011, A.currentTime);
          s.buffer = pluck(n);
          s.connect(gain(v * (0.8 + 0.2 * R()), d));
          s.start(q);
        });
      },
      K = t => {
        tone(d, 92, t, 0.2, 0.5, 'sine', 52);
        hit(d, 400, t, 0.05, 0.2, 0.7, 'lowpass');
      },
      S = (t, v = 1) => {
        hit(d, 1700, t, 0.1, 0.32 * v, 0.7);
        tone(d, 210, t, 0.07, 0.12 * v, 'triangle', 170);
      };
    C.forEach(([ch], i) => {
      for (const [k, v, u] of [
        [0, 0.2, 0],
        [2, 0.13, 0],
        [3, 0.1, 1],
        [5, 0.11, 1],
        [6, 0.14, 0],
        [7, 0.1, 1],
      ])
        L.push([i * 8 + k, t => st(ch, t, v, u)]);
      for (const k of [0, 3, 4]) L.push([i * 8 + k, K]);
      for (const k of [2, 6]) L.push([i * 8 + k, S]);
      L.push([i * 8 + 7, t => S(t, 0.35)]);
    });
    [
      [0, 2, 'D5'],
      [2, 1, 'B4'],
      [3, 3, 'D5'],
      [6, 2, 'E5'],
      [8, 3, 'Gb5'],
      [11, 1, 'E5'],
      [12, 4, 'D5'],
      [16, 2, 'B4'],
      [18, 1, 'D5'],
      [19, 3, 'E5'],
      [22, 2, 'G5'],
      [24, 3, 'E5'],
      [27, 1, 'D5'],
      [28, 4, 'C5'],
    ].forEach(([a, n, s]) =>
      L.push([
        a,
        t => {
          const f = hz(s),
            l = n * U;
          tone(d, f, t, l * 1.4, 0.09, 'triangle', 0, 0.012);
          tone(d, f * 2, t, l * 0.7, 0.028, 'sine', 0, 0.006);
          tone(d, f * 4, t, 0.09, 0.012);
        },
      ]),
    );
    return { m: 0.12, x: [], ...loop(L, 32, U) };
  },
};
// 마지막 장면. 골목이 켜질 때마다 한 음씩 올라가고, 다 켜지면 화음이 부푼다
const PN = [523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2637];
export const spark = i => {
  if (!snd.on || !init()) return;
  const t = A.currentTime + 0.01,
    g = gain(0.62, bus().out),
    f = PN[i];
  bell(g, f, t, 2.4, 0.12);
  bell(g, f / 2, t, 1.6, 0.05);
  tone(g, f / 4, t, 0.9, 0.09, 'triangle');
  hit(g, 5200, t, 0.5, 0.035, 0.6, 'highpass', 0.02);
  setTimeout(() => g.disconnect(), 3200);
};
export const swell = k => {
  if (!snd.on || !init()) return;
  const t = A.currentTime + 0.02,
    g = gain(k ? 0.9 : 0.55, bus().out);
  blow(
    g,
    k ? [130.8, 196, 261.6, 329.6, 392] : [98, 146.8, 196],
    t,
    k ? 5.2 : 4.2,
    k ? 0.055 : 0.05,
    k ? 1500 : 620,
    'sawtooth',
    k ? 1.1 : 1.6,
    k ? 2.6 : 1.8,
  );
  if (k) for (const [i, f] of [523.25, 659.26, 783.99, 1046.5].entries()) bell(g, f, t + 0.25 + i * 0.11, 3, 0.07);
  setTimeout(() => g.disconnect(), 7000);
};
// 불꽃이 터지는 소리와 나이아가라가 쏟아지는 소리
export const boom = (at, v = 1, big = 0) => {
  if (!snd.on || !init()) return;
  const t = A.currentTime + at,
    g = gain(v, bus().out);
  play(g, 'burst', t, big ? 0.7 : 0.42, big ? 0.72 : 0.95 + R() * 0.25);
  if (big) tone(g, 62, t, 1.5, 0.35, 'sine', 26);
  setTimeout(() => g.disconnect(), (at + 6) * 1e3);
};
export const cascade = l => {
  if (!snd.on || !init()) return;
  const t = A.currentTime + 0.02,
    g = gain(0.55, bus().out);
  hit(g, 2600, t, l, 0.17, 0.35, 'highpass', 0.9);
  hit(g, 900, t, l, 0.09, 0.4, 'bandpass', 1.1);
  for (let i = 0; i < l * 22; i++)
    hit(g, 2600 + R() * 5200, t + 0.3 + R() * l * 0.85, 0.012 + R() * 0.02, 0.02 + R() * 0.045, 3);
  setTimeout(() => g.disconnect(), (l + 1) * 1e3);
};
const VOL = {
  sizzle: 2.8,
  pop: 0.6,
  steam: 1.38,
  janggu: 0.95,
  rail: 0.47,
  horn: 0.68,
  bus: 0.515,
  lift: 1,
  acc: 1.75,
  grind: 0.84,
  chime: 1.88,
  strum: 0.72,
};
export class NSnd {
  constructor(E) {
    this.E = E;
    this.c = 0;
    this.q = 0;
    this.lv = 0;
  }
  tick(dt, lv) {
    const E = this.E;
    if (!snd.on) lv = 0;
    if (lv < 0.012) {
      if (this.g && (this.q += dt) > 1.2) this.stop();
      else if (this.g) to(this.g.gain, 0, 0.25);
      if (this.g && this.S.m) bgm.duck(1);
      this.lv = 0;
      return;
    }
    if (!this.g) {
      if (!init() || !SC[E.N.s]) return;
      this.g = gain(0, bus().out);
      this.S = SC[E.N.s](this.g, E);
      this.c = 0;
    }
    this.q = 0;
    const S = this.S;
    // 장면을 틀면 가락을 처음부터 다시 시작한다
    if (E.show && !this.sh) {
      this.c = 0;
      S.re?.();
      if (S.m) this.g.gain.cancelScheduledValues?.(A.currentTime);
    }
    this.sh = E.show ? 1 : 0;
    this.c += dt;
    this.lv = lv;
    to(this.g.gain, lv * (E.show ? 1 : 0.72) * VOL[E.N.s], 0.12);
    bgm.duck(1 - (1 - (S.m ?? 0.62)) * (S.m ? lv : E.show ? 1 : 0));
    S.go?.(this.c, A.currentTime);
  }
  stop() {
    if (!this.g) return;
    for (const o of this.S.x || [])
      try {
        o.x.stop();
      } catch {}
    this.g.disconnect();
    this.g = null;
    this.S = null;
    bgm.duck(1);
  }
}
export { init, tone, hit, hum, drone, to, gain, filt, bell, blow, play, roll };
export const now = () => A.currentTime;
