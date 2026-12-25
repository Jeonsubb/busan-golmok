// 명소 소리. 도장을 찍으면 그 자리에서 날 법한 소리가 한 번 난다. 녹음한 소리 없이 모두 코드로 만든다
import { bus, snd } from './audio.js';
import { init, tone, hit, gain, bell, blow, now, play } from './nsnd.js';
const R = Math.random;
// 자주 쓰는 조각들
const cry = (d, t, v = 0.022, f = 1480) =>
  [0, 0.4, 0.74].forEach((w, i) =>
    play(d, 'gull' + (i ? 1 : 0), t + w, v * 2.2 * (1 - 0.22 * i), (f / 1480) * (1 - 0.05 * i)),
  );
const tap = (d, t, v = 1, f = 560) =>
  play(d, 'wood' + ((R() * 3) | 0), t, 0.5 * v * (0.85 + R() * 0.3), (f / 560) * (0.99 + R() * 0.02));
const chirp = (d, f, t, l, v, k = 1.4) => tone(d, f, t, l, v, 'sine', f * k, 0.012);
const flip = (d, t, v = 1) => play(d, 'page', t, 0.4 * v, 0.94 + R() * 0.14);
const foot = (d, t, v = 1, f = 360) => play(d, 'step' + ((R() * 4) | 0), t, 0.5 * v, 0.8 + f / 1800);
const kung = (d, t, v = 1) => {
    tone(d, 104, t, 0.36, 0.5 * v, 'sine', 66);
    hit(d, 260, t, 0.09, 0.24 * v, 0.8, 'lowpass');
  },
  duk = (d, t, v = 1) => {
    hit(d, 1750, t, 0.07, 0.42 * v, 1.3);
    tone(d, 455, t, 0.06, 0.12 * v, 'triangle', 330);
  };
const leaf = (d, t, l, v) => hit(d, 3600, t, l, v, 0.5, 'bandpass', l * 0.4);
const clop = (d, t, v, i = 0) => play(d, 'hoof' + (i & 3), t, 0.7 * v, 0.96 + R() * 0.08);
const P = [523.25, 587.33, 659.26, 783.99, 880, 1046.5, 1174.7, 1318.5];
// d 나갈 곳, t 시작, r 명소마다 다른 값(0~1). 돌려주는 값은 길이(초)
const S = {
  // 파도가 밀려오고 갈매기가 운다
  wave(d, t, r) {
    play(d, 'wave', t, 0.6, 0.95 + r * 0.15);
    cry(d, t + 0.4 + r * 0.5, 0.05, 1380 + r * 220);
    return 4.2;
  },
  // 바닷가 바위에 부딪는 물
  rock(d, t, r) {
    hit(d, 520, t, 1.2, 0.3, 0.4, 'lowpass', 0.05);
    hit(d, 2900, t + 0.03, 0.8, 0.12, 0.4, 'highpass', 0.05);
    play(d, 'wave', t + 0.1, 0.6, 1.25 + r * 0.12);
    for (let i = 0; i < 7; i++) tone(d, 900 + R() * 900, t + 0.55 + R() * 0.8, 0.07, 0.02, 'sine', 1700 + R() * 700);
    cry(d, t + 1.6, 0.032);
    return 3.8;
  },
  // 목탁이 점점 빨라지고 처마 끝 풍경이 운다
  temple(d, t, r) {
    let u = t;
    for (const g of [0.36, 0.3, 0.24, 0.19, 0.16, 0.14, 0.13, 0.13]) {
      tap(d, u, 0.95, 540 + r * 60);
      u += g;
    }
    [1760, 2217, 2637, 1976].forEach((f, i) => bell(d, f * (1 + r * 0.03), t + 0.35 + i * 0.5 + R() * 0.08, 2, 0.032));
    return 3.6;
  },
  // 큰절 범종
  great(d, t, r) {
    play(d, 'jong', t, 0.6, 0.94 + r * 0.12);
    bell(d, 2093, t + 1.3, 2, 0.026);
    bell(d, 2637, t + 1.75, 2, 0.022);
    return 4.8;
  },
  // 숲속 새
  bird(d, t, r) {
    const b = 2300 + r * 1100;
    leaf(d, t, 2.4, 0.05);
    for (let i = 0; i < 3; i++) {
      const u = t + 0.05 + i * 0.66 + R() * 0.08,
        n = 3 + ((i + ((r * 5) | 0)) % 3);
      for (let k = 0; k < n; k++) chirp(d, b * (1 + 0.07 * k), u + k * 0.095, 0.075, 0.075, r < 0.5 ? 1.4 : 0.72);
    }
    chirp(d, b * 1.5, t + 1.15, 0.16, 0.03, 1.25);
    return 2.6;
  },
  // 산바람과 뻐꾸기
  hill(d, t, r) {
    play(d, 'wind', t, 0.5, 1, 2.9, 0.9);
    const f = 700 + r * 90;
    for (const o of [0.3, 1.5]) {
      tone(d, f, t + o, 0.24, 0.13, 'sine', f * 0.97, 0.03);
      tone(d, f * 0.79, t + o + 0.3, 0.4, 0.13, 'sine', f * 0.77, 0.03);
    }
    return 3.2;
  },
  // 갈대밭 바람과 물새
  reed(d, t, r) {
    leaf(d, t, 1.7, 0.1);
    leaf(d, t + 1.05, 1.8, 0.08);
    play(d, 'wind', t, 0.08, 1.2, 2.8, 0.9);
    for (const [o, v] of [
      [0.3, 1],
      [0.5, 0.85],
      [0.71, 0.7],
      [1.6, 0.75],
      [1.8, 0.6],
    ])
      play(d, 'duck', t + o, 0.42 * v, 0.97 + r * 0.05);
    return 3;
  },
  // 잔잔한 물가
  water(d, t, r) {
    play(d, 'stream', t, 0.5, 0.95 + r * 0.1, 2.8, 0.6);
    chirp(d, 2600 + r * 600, t + 0.9, 0.09, 0.05);
    chirp(d, 2900 + r * 600, t + 1.02, 0.09, 0.05);
    return 2.8;
  },
  // 야구장 함성과 박수
  cheer(d, t) {
    play(d, 'cheer', t, 0.6);
    play(d, 'claps', t + 0.3, 0.2, 1, 3, 0.5);
    return 3.4;
  },
  // 회전목마 오르골과 미끄러져 내려가는 바람
  ride(d, t) {
    const U = 0.165;
    [784, 659.3, 523.3, 587.3, 659.3, 698.5, 784, 1046.5, 880, 784].forEach((f, i) =>
      blow(d, [f, f * 2.004], t + i * U, U * 0.94, 0.05, 3600, 'square', 0.012, 0.05),
    );
    for (let i = 0; i < 4; i++) {
      tone(d, [130.8, 98, 130.8, 98][i], t + i * U * 3, 0.22, 0.24, 'triangle');
      for (const k of [1, 2]) tone(d, 329.6, t + (i * 3 + k) * U, 0.1, 0.06, 'triangle');
    }
    hit(d, 900, t + 0.55, 1.7, 0.3, 0.7, 'bandpass', 0.85);
    [1100, 1500].forEach(f => hit(d, f, t + 1.25, 1, 0.09, 2, 'bandpass', 0.3));
    return 2.7;
  },
  // 항구 뱃고동
  horn(d, t, r) {
    const k = 0.94 + r * 0.12;
    blow(d, [87.3 * k, 88.1 * k, 174.9 * k, 131.2 * k], t, 2.4, 0.3, 430, 'sawtooth', 0.35, 0.8);
    play(d, 'wave', t + 0.2, 0.12, 1.1);
    cry(d, t + 2.1, 0.04);
    return 3.6;
  },
  // 해변열차. 종이 울리고 기적을 울리며 들어온다
  train(d, t) {
    for (let i = 0; i < 4; i++) bell(d, i % 2 ? 932 : 1046, t + i * 0.26, 0.34, 0.07);
    play(d, 'thorn', t + 0.5, 0.32);
    play(d, 'rail', t + 0.2, 0.5, 1, 3.2, 0.8);
    return 3.3;
  },
  // 케이블카. 출발 종이 울리고 바닷바람 속에서 바퀴가 기둥을 타고 넘는다
  cable(d, t, r) {
    bell(d, 1046.5, t, 0.8, 0.075);
    bell(d, 784, t + 0.28, 1, 0.065);
    play(d, 'wind', t + 0.1, 0.5, 0.98 + r * 0.08, 2.9, 0.7);
    for (const u of [1, 2]) for (let i = 0; i < 3; i++) hit(d, 420, t + u + i * 0.1, 0.07, 0.16, 1.1);
    return 3;
  },
  // 흔들다리를 건너는 발소리와 바람
  bridge(d, t, r) {
    play(d, 'wind', t, 0.2, 1.05, 3, 0.6);
    for (let i = 0; i < 6; i++) {
      foot(d, t + 0.05 + i * 0.44, 1.2, 300);
      tone(d, 620 + (i % 2) * 90 + r * 60, t + 0.07 + i * 0.44, 0.16, 0.014, 'triangle');
    }
    play(d, 'wave', t + 0.4, 0.1);
    return 3;
  },
  // 책장 넘기는 소리
  page(d, t, r) {
    for (const o of [0, 0.42, 0.95]) flip(d, t + o, 1);
    foot(d, t + 1.45, 0.5, 240);
    bell(d, P[3 + ((r * 4) | 0)], t + 1.5, 1.6, 0.05);
    return 2.8;
  },
  // 영사기가 돌고 화면이 켜진다
  film(d, t) {
    for (let i = 0; i < 38; i++) {
      hit(d, 2100, t + i / 17, 0.018, 0.26, 2.4);
      if (i % 2) hit(d, 700, t + i / 17, 0.03, 0.13, 2);
    }
    hit(d, 420, t, 2.3, 0.09, 0.8, 'bandpass', 0.2);
    tone(d, 1000, t + 0.55, 0.1, 0.09);
    tone(d, 1000, t + 1.25, 0.1, 0.09);
    blow(d, [261.6, 392, 523.3, 659.3], t + 1.7, 1.3, 0.035, 2400, 'sawtooth', 0.25, 0.7);
    return 3.1;
  },
  // 라디오 시보
  radio(d, t) {
    hit(d, 1800, t, 0.5, 0.08, 0.4, 'bandpass', 0.05);
    for (let i = 0; i < 3; i++) tone(d, 440, t + 0.15 + i * 0.42, 0.13, 0.16, 'sine', 0, 0.008);
    tone(d, 880, t + 1.41, 0.75, 0.16, 'sine', 0, 0.01);
    return 2.4;
  },
  // 원두를 갈고 물을 붓고 잔을 놓는다
  coffee(d, t) {
    play(d, 'grind', t, 0.4, 1, 1.05, 0.08);
    play(d, 'pour', t + 1.05, 0.3, 1.1, 1.1, 0.2);
    for (const [f, o] of [
      [2380, 2.15],
      [3570, 2.15],
      [1975, 2.28],
    ])
      tone(d, f, t + o, 0.4, 0.05);
    return 2.8;
  },
  // 배에 슨 녹을 떨어내는 망치
  hammer(d, t) {
    [0, 0.39, 0.78, 1.4, 1.79, 2.18].forEach((o, i) =>
      play(d, 'ham' + (i % 4), t + o, i % 3 == 2 ? 0.6 : 0.42 + R() * 0.08, 0.985 + R() * 0.03),
    );
    return 2.9;
  },
  // 덩 덕 쿵덕쿵, 북과 장구
  drum(d, t) {
    const U = 0.205;
    for (const [k, b] of [
      [0, 2],
      [2, 1],
      [3, 0],
      [4, 1],
      [6, 0],
      [7, 1],
      [8, 2],
      [10, 1],
    ]) {
      const u = t + k * U;
      if (b != 1) kung(d, u, b ? 1.1 : 0.9);
      if (b) duk(d, u, 0.85);
    }
    for (const [f, v] of [
      [164, 0.1],
      [247, 0.04],
      [331, 0.026],
    ])
      tone(d, f, t + 8 * U, 2.2, v, 'sine', f * 1.012, 0.03);
    return 3.4;
  },
  // 맑은 종 다섯 번
  glass(d, t, r) {
    const k = (r * 3) | 0;
    [0, 2, 4, 3, 5].forEach((n, i) => bell(d, P[Math.min(7, n + k)], t + i * 0.17, 1.9, 0.095 - 0.008 * i));
    return 2.8;
  },
  // 조용히 한 번. 기리는 곳에서는 소리를 낮춘다
  still(d, t, r) {
    const f = 262 * (1 + r * 0.06);
    for (const [k, l, v] of [
      [1, 3.6, 0.22],
      [1.007, 3.6, 0.1],
      [2.01, 2.8, 0.12],
      [3.02, 1.9, 0.06],
      [4.1, 1.1, 0.025],
    ])
      tone(d, f * k, t + 0.1, l, v, 'sine', 0, 0.03);
    return 3.8;
  },
  // 경주로를 지나가는 말발굽
  horse(d, t) {
    for (let i = 0; i < 9; i++)
      clop(d, t + i * 0.294 + (i % 2 ? 0.006 : 0), [0.45, 0.55, 0.7, 0.85, 1, 1, 0.85, 0.65, 0.45][i], i);
    play(d, 'cheer', t + 0.6, 0.03, 1, 2, 0.8);
    return 2.9;
  },
  // 자전거 종
  bike(d, t) {
    play(d, 'bike', t, 0.4);
    play(d, 'bike', t + 0.95, 0.32, 1.01);
    return 2.3;
  },
  // 건널목 신호와 꼬마 자동차
  signal(d, t) {
    for (let i = 0; i < 4; i++) {
      tone(d, 880, t + i * 0.36, 0.13, 0.14, 'triangle', 0, 0.006);
      tone(d, 698.5, t + i * 0.36 + 0.16, 0.13, 0.12, 'triangle', 0, 0.006);
    }
    for (const o of [1.55, 1.74]) blow(d, [415, 523], t + o, 0.13, 0.08, 2300, 'square', 0.01, 0.03);
    return 2.2;
  },
  // 시동을 걸고 한 번 부르릉
  engine(d, t) {
    play(d, 'rev', t, 0.6);
    return 3.1;
  },
  // 실험실의 반짝이는 소리
  lab(d, t, r) {
    [523.3, 784, 659.3, 1046.5, 1318.5, 1568].forEach((f, i) => {
      tone(d, f, t + i * 0.12, 0.16, 0.075, 'square');
      tone(d, f, t + i * 0.12 + 0.2, 0.16, 0.026, 'square');
    });
    tone(d, 260 + r * 60, t + 0.85, 0.9, 0.13, 'sine', 1240, 0.15);
    tone(d, 1240, t + 1.72, 0.7, 0.09, 'sine', 620, 0.02);
    return 2.6;
  },
  // 시장의 웅성거림과 손종
  market(d, t) {
    play(d, 'babble', t, 0.6, 1, 2.8, 0.35);
    for (const o of [0.1, 0.26, 0.42]) for (const f of [1480, 2210, 3330]) tone(d, f, t + o, 0.25, 0.012);
    return 2.8;
  },
  // 공 튀는 소리와 운동화 밑창
  shoe(d, t) {
    let o = 0;
    for (const [g, v] of [
      [0.36, 1],
      [0.35, 0.95],
      [0.34, 0.9],
      [0.33, 1],
      [0.32, 0.9],
      [0, 0.8],
    ]) {
      play(d, 'ball', t + o, 0.6 * v, 0.97 + R() * 0.06);
      o += g;
    }
    hit(d, 2900, t + 0.86, 0.09, 0.05, 9, 'bandpass', 0.02);
    play(d, 'babble', t + 0.6, 0.04, 1.1, 2, 0.6);
    return 2.8;
  },
  // 꽃시계
  clock(d, t) {
    for (let i = 0; i < 6; i++) hit(d, i % 2 ? 1900 : 2600, t + i * 0.25, 0.025, 0.5, 3);
    [659.3, 523.3, 587.3, 392].forEach((f, i) => bell(d, f, t + 1.5 + i * 0.3, 1.9, 0.12));
    return 4.2;
  },
  // 소막마을의 소
  cow(d, t) {
    play(d, 'cow', t, 0.6);
    bell(d, 740, t + 1.6, 0.6, 0.05);
    bell(d, 740, t + 1.92, 0.6, 0.035);
    return 2.7;
  },
  // 40계단의 아코디언. 밤 장면에 쓰는 왈츠 첫머리
  acc(d, t) {
    const U = 0.25,
      reed = (f, o, n, v) => {
        blow(d, [f * 1.0034, f * 0.9966], t + o * U, n * U * 0.97, v, 3100, 'sawtooth', 0.045, 0.06);
        blow(d, [f / 2], t + o * U, n * U * 0.97, v * 0.4, 1300, 'square', 0.045, 0.06);
      };
    [
      [659.3, 0, 2],
      [523.3, 2, 1],
      [440, 3, 3],
      [587.3, 6, 1],
      [698.5, 7, 1],
      [659.3, 8, 1],
      [523.3, 9, 3],
    ].forEach(([f, o, n]) => reed(f, o, n, 0.1));
    for (let b = 0; b < 4; b++) {
      tone(d, b == 2 ? 146.8 : 110, t + b * 3 * U, 0.42, 0.22, 'triangle', 0, 0.012);
      for (const k of [1, 2]) for (const f of b == 2 ? [293.7, 349.2] : [261.6, 329.6]) reed(f, b * 3 + k, 0.45, 0.03);
    }
    return 3.6;
  },
  // 비탈 계단을 오르는 발소리, 참새, 저 위로 지나가는 마을버스
  alley(d, t, r) {
    for (let i = 0; i < 6; i++) foot(d, t + i * 0.42, 0.6, 270 + i * 18);
    for (const o of [0.3, 0.42, 0.54, 1.35, 1.46]) chirp(d, 3500 + r * 400 + R() * 300, t + o, 0.07, 0.02, 1.35);
    for (const o of [1.95, 2.14]) blow(d, [415, 523], t + o, 0.13, 0.02, 1900, 'square', 0.01, 0.03);
    play(d, 'bus', t + 1.3, 0.08, 1.1, 1.6, 0.7);
    return 2.9;
  },
  // 밤 골목 풀벌레
  cricket(d, t, r) {
    play(d, 'cricket', t, 0.4, 1 + r * 0.04, 2.8, 0.3);
    for (let i = 0; i < 4; i++) foot(d, t + 0.3 + i * 0.5, 0.45, 300);
    return 2.8;
  },
  // 비눗방울처럼 가벼운 소리. 아이들 많은 공원
  play(d, t, r) {
    for (let i = 0; i < 8; i++) {
      const f = 600 + ((i * 5 + ((r * 7) | 0)) % 8) * 140;
      tone(d, f, t + i * 0.13, 0.12, 0.1, 'sine', f * 1.9, 0.01);
    }
    leaf(d, t, 2, 0.05);
    for (const o of [1.2, 1.34]) chirp(d, 2700 + r * 500, t + o, 0.08, 0.07);
    return 2.4;
  },
  // 가마에서 꺼낸 그릇
  bowl(d, t, r) {
    [0, 0.5, 1].forEach((o, i) => {
      const f = [880, 1174.7, 988][i] * (1 + r * 0.04);
      for (const [k, v, l] of [
        [1, 0.14, 1.1],
        [2.32, 0.06, 0.6],
        [4.25, 0.03, 0.25],
      ])
        tone(d, f * k, t + o, l, v);
    });
    for (let i = 0; i < 14; i++) hit(d, 1400 + R() * 2400, t + R() * 1.6, 0.02, 0.1 * R() + 0.03, 3);
    return 2.4;
  },
};
// 어디에서 무슨 소리가 나나. 적지 않은 곳은 갈래(k)를 따른다
const AT = {
  wave: [262, 265, 280, 286, 366, 373, 377, 255, 285, 281],
  rock: [258, 259, 278, 279, 290, 326, 334, 287],
  temple: [425, 433, 458, 459],
  great: [261, 402, 347],
  bird: [260, 397, 456, 457, 848, 1142, 1449, 804, 343, 450],
  hill: [396, 426, 432, 359, 371, 444, 445, 298],
  reed: [304, 325, 1434, 1673, 1674, 1677],
  water: [430, 436, 362],
  cheer: [527],
  ride: [1310],
  horn: [257, 291, 315, 333, 369, 1179, 832],
  train: [348],
  cable: [1422],
  bridge: [833, 1676],
  page: [272, 295, 1031, 418],
  acc: [364],
  alley: [365],
  glass: [1185],
  film: [361, 367, 421, 1440],
  radio: [308],
  coffee: [508, 1696],
  hammer: [256],
  drum: [346, 409, 269, 301, 439],
  still: [277, 275, 273, 288, 501, 370, 296, 267],
  horse: [335],
  bike: [463],
  signal: [313],
  engine: [1322],
  lab: [340, 302, 420],
  market: [415, 1305, 1710],
  shoe: [813],
  clock: [368, 550],
  cow: [483],
  cricket: [358],
  play: [344, 354],
};
const KD = {
    beach: 'wave',
    temple: 'temple',
    mount: 'hill',
    park: 'bird',
    village: 'cricket',
    museum: 'glass',
    etc: 'glass',
  },
  ID = {};
for (const k in AT) for (const i of AT[k]) ID[i] = k;
ID[804] = 'bowl';
// 소리마다 크기가 들쭉날쭉하지 않게 맞춘 값
const VOL = {
  wave: 0.552,
  rock: 0.661,
  temple: 1.5,
  great: 0.74,
  bird: 2.37,
  hill: 0.751,
  reed: 0.957,
  water: 0.734,
  cheer: 0.702,
  ride: 1.0,
  horn: 0.363,
  train: 0.572,
  cable: 0.72,
  bridge: 1.21,
  page: 1.52,
  film: 3.31,
  radio: 2.45,
  coffee: 1.15,
  hammer: 2.4,
  drum: 1.01,
  glass: 1.33,
  still: 0.62,
  horse: 1.87,
  bike: 0.524,
  signal: 1.82,
  engine: 0.431,
  lab: 2.24,
  market: 0.636,
  shoe: 1.01,
  clock: 1.41,
  cow: 0.761,
  acc: 0.88,
  alley: 2.7,
  cricket: 0.43,
  play: 2.63,
  bowl: 1.41,
};
export const kinds = Object.keys(S),
  kindOf = s => ID[s.id] || KD[s.k] || 'glass';
export const place = (s, at = 0, k = kindOf(s)) => {
  if (!snd.on || !init()) return 0;
  const d = gain((VOL[k] ?? 1) * 0.8, bus().out),
    t = now() + at + 0.01,
    l = S[k](d, t, ((s.id * 2654435761) >>> 0) / 4294967296);
  setTimeout(() => d.disconnect(), (at + l + 1) * 1e3);
  return l;
};
