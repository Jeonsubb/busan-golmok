// 골목 음악. 직접 지은 여덟 마디 가락을 코드로 연주한다. 불이 켜질수록 악기가 하나씩 들어온다
import { bus } from './audio.js';
const N = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
export const hz = s => {
  const m = /^([A-G]b?)(\d)$/.exec(s);
  return 440 * 2 ** ((N[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
};
const BPM = 88,
  E8 = 60 / BPM / 2,
  SW = 0.09; // 뒷박을 살짝 늦춘다
// 반 마디마다 [베이스, 기타 음 셋]
const CH = [
  ['F2', 'A3 C4 E4'],
  ['F2', 'A3 C4 E4'],
  ['E2', 'G3 Bb3 D4'],
  ['A2', 'G3 Db4 E4'],
  ['D2', 'F3 A3 C4'],
  ['D2', 'F3 A3 C4'],
  ['C2', 'Eb3 G3 Bb3'],
  ['F2', 'Eb3 A3 C4'],
  ['Bb2', 'F3 A3 D4'],
  ['Bb2', 'F3 A3 D4'],
  ['A2', 'E3 G3 C4'],
  ['D2', 'Gb3 C4 D4'],
  ['G2', 'F3 Bb3 D4'],
  ['G2', 'F3 Bb3 D4'],
  ['C2', 'F3 G3 Bb3'],
  ['C2', 'E3 G3 Bb3'],
].map(([b, g]) => [b, g.split(' ')]);
// 가락: [시작 8분음표, 길이, 음]
const M1 = [
  [0, 3, 'C5'],
  [3, 1, 'A4'],
  [4, 2, 'C5'],
  [6, 2, 'D5'],
  [8, 3, 'E5'],
  [11, 1, 'D5'],
  [12, 2, 'Db5'],
  [14, 2, 'A4'],
  [16, 3, 'D5'],
  [19, 1, 'C5'],
  [20, 2, 'A4'],
  [22, 2, 'F4'],
  [24, 3, 'G4'],
  [27, 1, 'Bb4'],
  [28, 4, 'A4'],
  [32, 3, 'D5'],
  [35, 1, 'C5'],
  [36, 2, 'D5'],
  [38, 2, 'F5'],
  [40, 2, 'E5'],
  [42, 2, 'C5'],
  [44, 2, 'A4'],
  [46, 2, 'Gb4'],
  [48, 2, 'G4'],
  [50, 2, 'Bb4'],
  [52, 2, 'D5'],
  [54, 2, 'F5'],
  [56, 4, 'F5'],
  [60, 2, 'E5'],
  [62, 2, 'C5'],
];
const M2 = [
  [1, 1, 'A4'],
  [2, 1, 'C5'],
  [3, 3, 'E5'],
  [6, 2, 'C5'],
  [9, 1, 'Bb4'],
  [10, 2, 'D5'],
  [12, 4, 'Db5'],
  [17, 1, 'A4'],
  [18, 1, 'C5'],
  [19, 3, 'F5'],
  [22, 2, 'E5'],
  [24, 3, 'Eb5'],
  [27, 1, 'D5'],
  [28, 4, 'C5'],
  [33, 1, 'D5'],
  [34, 1, 'F5'],
  [35, 3, 'A5'],
  [38, 2, 'F5'],
  [40, 3, 'G5'],
  [43, 1, 'E5'],
  [44, 4, 'D5'],
  [48, 2, 'Bb4'],
  [50, 2, 'D5'],
  [52, 3, 'F5'],
  [55, 1, 'D5'],
  [56, 4, 'C5'],
  [60, 4, 'E5'],
];
const BL = [
  [5, 'C6'],
  [6, 'E6'],
  [13, 'E6'],
  [21, 'A5'],
  [22, 'C6'],
  [29, 'C6'],
  [31, 'A5'],
  [37, 'D6'],
  [38, 'F6'],
  [45, 'C6'],
  [53, 'D6'],
  [54, 'Bb5'],
  [61, 'G5'],
  [63, 'Bb5'],
];
let A,
  o,
  wet,
  lp,
  dk = 1,
  st = 0,
  next = 0,
  lv = -1,
  want = -1,
  on = true,
  vol = 0,
  buf = {},
  timer = 0,
  nz;
const g = (v, d) => {
  const x = A.createGain();
  x.gain.value = v;
  x.connect(d);
  return x;
};
// 튕긴 줄 소리(카플러스-스트롱). 줄 7분의 1 지점을 손끝으로 뜯은 모양에서 시작한다
export const pluck = s => {
  if (!A) init();
  if (buf[s]) return buf[s];
  const f = hz(s),
    R = A.sampleRate,
    P = R / f - 0.5,
    n = Math.floor(P),
    fr = P - n,
    L = (R * 2.6) | 0,
    b = A.createBuffer(1, L, R),
    d = b.getChannelData(0),
    r = new Float32Array(n + 1),
    c = 0.14 * n;
  let q = 0,
    a = 0;
  for (let i = 0; i <= n; i++) {
    q += (Math.random() * 2 - 1 - q) * 0.3;
    r[i] = (i < c ? i / c : (n - i) / (n - c)) + q * 0.6;
    a += r[i] / (n + 1);
  }
  for (let i = 0; i <= n; i++) r[i] -= a;
  // 소수점 길이는 두 칸을 섞어 음을 정확히 맞춘다
  const D = new Float32Array(L + 2),
    k = Math.pow(0.001, 1 / (f * (f < 150 ? 3.4 : 2.5)));
  let m = 0;
  for (let i = 0; i < L; i++) {
    if (i <= n) D[i] = r[i];
    else {
      const x = (1 - fr) * D[i - n] + fr * D[i - n - 1],
        y = (1 - fr) * D[i - n - 1] + fr * (D[i - n - 2] || 0);
      D[i] = k * 0.5 * (x + y);
    }
    m = Math.max(m, Math.abs(D[i]));
  }
  for (let i = 0; i < L; i++) d[i] = ((D[i] * 0.9) / m) * Math.min(1, i / 60, (L - i) / 3000);
  return (buf[s] = b);
};
const str = (s, t, v, dst) => {
  const x = A.createBufferSource(),
    e = g(v, dst);
  x.buffer = pluck(s);
  x.connect(e);
  x.start(Math.max(t, A.currentTime));
};
const sine = (f, t, d, v, ty = 'sine', atk = 0.004) => {
  const x = A.createOscillator(),
    e = A.createGain();
  x.type = ty;
  x.frequency.value = f;
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(v, t + atk);
  e.gain.exponentialRampToValueAtTime(0.0004, t + d);
  x.connect(e);
  e.connect(o);
  x.start(t);
  x.stop(t + d + 0.05);
};
const bell = (s, t, v) => {
  const f = hz(s);
  sine(f, t, 1.5, v);
  sine(f * 3, t, 0.35, v * 0.22);
  sine(f * 5.4, t, 0.12, v * 0.1);
};
let reed;
const mel = (s, t, d, v) => {
  const x = A.createOscillator(),
    e = A.createGain(),
    f = A.createBiquadFilter(),
    l = A.createOscillator(),
    lg = A.createGain();
  reed =
    reed ||
    A.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.42, 0.36, 0.16, 0.13, 0.05, 0.05, 0.02]));
  x.setPeriodicWave(reed);
  x.frequency.value = hz(s);
  f.type = 'lowpass';
  f.frequency.value = 2400;
  l.frequency.value = 5.1;
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(5, t + Math.min(d, 0.45));
  l.connect(lg);
  lg.connect(x.detune);
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(v, t + 0.05);
  e.gain.setValueAtTime(v, t + Math.max(0.06, d - 0.09));
  e.gain.linearRampToValueAtTime(0, t + d + 0.03);
  x.connect(f);
  f.connect(e);
  e.connect(o);
  x.start(t);
  l.start(t);
  x.stop(t + d + 0.08);
  l.stop(t + d + 0.08);
};
const hiss = (t, d, f, v, q = 0.8) => {
  const x = A.createBufferSource(),
    k = A.createBiquadFilter(),
    e = A.createGain();
  x.buffer = nz;
  k.type = 'bandpass';
  k.frequency.value = f;
  k.Q.value = q;
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(v, t + 0.008);
  e.gain.exponentialRampToValueAtTime(0.0004, t + d);
  x.connect(k);
  k.connect(e);
  e.connect(o);
  x.start(t, Math.random() * 0.6);
  x.stop(t + d + 0.02);
};
function init() {
  const b = bus();
  if (!b) return false;
  A = b.A;
  o = A.createGain();
  o.gain.value = 0;
  lp = A.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6200;
  o.connect(lp);
  lp.connect(b.out);
  // 좁은 골목에서 울리는 만큼만 잔향
  const L = (A.sampleRate * 1.5) | 0,
    i = A.createBuffer(2, L, A.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = i.getChannelData(c);
    let q = 0;
    for (let k = 0; k < L; k++) {
      q += (Math.random() * 2 - 1 - q) * 0.5;
      d[k] = q * (1 - k / L) ** 3.2;
    }
  }
  wet = A.createConvolver();
  wet.buffer = i;
  const w = g(0.3, b.out);
  lp.connect(wet);
  wet.connect(w);
  nz = A.createBuffer(1, A.sampleRate, A.sampleRate);
  const d = nz.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  next = A.currentTime + 0.15;
  st = 0;
  return true;
}
// 8분음표 하나
function tick(i, t) {
  const k = i % 64,
    h = CH[k >> 2],
    e = k % 4,
    L = lv,
    odd = i % 2,
    T = t + (odd ? SW * E8 : 0) + Math.random() * 0.008,
    lap = ((i / 64) | 0) % 4,
    q = 0.8 + Math.random() * 0.2;
  const G = 0.36 * q;
  if (e == 0 && k % 8 == 0) str(h[0].replace('2', '3'), T, G * 0.75, o);
  if (e == 1) str(h[1][1], T, G * 0.6, o);
  if (e == 2) {
    str(h[1][0], T, G * 0.62, o);
    str(h[1][2], T + 0.012, G * 0.7, o);
  }
  if (e == 3 && (L > 0 || k % 8 == 7)) str(h[1][lap % 2 ? 2 : 1], T, G * 0.5, o);
  if (e == 0 && k % 8 == 4) str(h[1][0], T, G * 0.6, o);
  if (L > 0.12) {
    const f = hz(h[0]);
    if (e == 0) {
      sine(f, T, 0.6, 0.17, 'sine', 0.014);
      sine(f * 2, T, 0.55, 0.1, 'triangle', 0.012);
    }
    if (e == 3 && k % 8 == 3)
      sine(f * 3 > 150 ? f * 1.5 * (f * 1.5 < 60 ? 2 : 1) : f * 3, T, 0.3, 0.075, 'triangle', 0.012);
  }
  if (L > 0.3) {
    hiss(T, odd ? 0.07 : 0.045, 6200, odd ? 0.05 : 0.026, 1.2);
  }
  if ((L > 0.45 && e == 2 && k % 4 == 2 && k % 8 != 2) || (L > 0.45 && k % 8 == 2)) hiss(T, 0.16, 1900, 0.05, 0.6);
  if (L > 0.6) for (const b of BL) if (b[0] == k) bell(b[1], T, (lap == 2 ? 0.06 : 0.045) * q);
  if (L > 0.8) if (lap != 2) for (const m of lap == 1 ? M2 : M1) if (m[0] == k) mel(m[2], T, m[1] * E8 * 0.96, 0.075);
  if (L >= 1 && (k % 8 == 0 || k % 8 == 3)) sine(82, T, 0.16, 0.17, 'sine', 0.004);
}
function pump() {
  if (!A) return;
  const n = A.currentTime;
  vol += ((on && want != -9 ? (want < 0 ? 0.6 : 0.72 + 0.36 * Math.max(0, want)) : 0) - vol) * 0.09;
  o.gain.setTargetAtTime(vol * dk, n, dk < 1 ? 0.18 : 0.5);
  if (next < n) next = n + 0.05;
  while (next < n + 0.32) {
    if (st % 8 == 0 && lv != want) lv = want;
    tick(st++, next);
    next += E8;
  }
}
export const bgm = {
  start() {
    if (!A && init()) {
      pump();
      timer = setInterval(pump, 110);
    }
  },
  set(v) {
    want = v;
  },
  duck(v) {
    dk = v;
  },
  toggle() {
    on = !on;
    return on;
  },
  get on() {
    return on;
  },
  get level() {
    return lv;
  },
};
