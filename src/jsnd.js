// 동네 일 소리. 짧은 소리는 그때그때 울리고, 이어지는 소리(물줄기, 기름, 불)는 크기만 바꾼다
import { bus, snd } from './audio.js';
import { bgm, pluck, hz } from './music.js';
import { init, tone, hit, hum, drone, to, gain, filt, now, roll, play } from './nsnd.js';
const LOOP = { gear: ['bandpass', 700, 2.4], roll: ['lowpass', 190, 0.8], hiss: ['highpass', 3600, 0.4] };
// 계산해 둔 결을 쓰는 것. [이름, 크기, 기준 높이]. 높이를 주면 빠르기로 바꾼다
const TX = {
  pour: ['pour', 1.31, 1500],
  drip: ['stream', 1.44, 0, 1.5],
  sizzle: ['fry', 5.62],
  oil: ['fry', 3.87, 0, 0.8],
  fire: ['fire', 3.6],
  sea: ['wave', 0.8],
  wind: ['wind', 0.9],
};
export class JSnd {
  constructor() {
    this.ok = snd.on && init();
    if (this.ok) this.d = gain(1.05, bus().out);
    this.L = {};
  }
  // 음 하나: 높이, 길이, 크기, 소리꼴, 미끄러질 높이, 늦출 시간
  n(f, l, v, ty = 'sine', f2 = 0, w = 0, atk = 0.004) {
    if (this.ok) tone(this.d, typeof f == 'string' ? hz(f) : f, now() + w, l, v, ty, f2, atk);
  }
  // 잡음 하나
  h(f, l, v, q = 1, ty = 'bandpass', w = 0, atk = 0.003) {
    if (this.ok) hit(this.d, f, now() + w, l, v, q, ty, atk);
  }
  // 뜯는 줄 소리
  p(s, v = 0.4, w = 0) {
    if (!this.ok) return;
    const c = bus().A,
      o = c.createBufferSource();
    o.buffer = pluck(s);
    o.connect(gain(v, this.d));
    o.start(now() + w);
  }
  // 이어지는 소리의 크기
  lv(k, v, f) {
    if (!this.ok) return;
    const x = TX[k],
      o = this.L[k] || (this.L[k] = x ? roll(this.d, x[0], 0, x[3] || 1) : hum(this.d, ...LOOP[k]));
    to(o.g, x ? v * x[1] : v, 0.05);
    if (f) to(o.f, x ? f / x[2] : f, 0.06);
  }
  // 계산해 둔 소리 한 번
  s(k, v, q = 1, w = 0, l = 0, at) {
    if (this.ok) play(this.d, k, now() + w, v, q, l, at);
  }
  // 리드 소리(아코디언). 손을 뗄 때까지 이어진다
  reed(s, l = 0.4, v = 0.11, w = 0) {
    if (!this.ok) return;
    const c = bus().A,
      t = now() + w,
      g = c.createGain(),
      lp = filt('lowpass', 3000, 0.4, this.d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.04);
    g.gain.setValueAtTime(v * 0.9, t + Math.max(0.05, l - 0.08));
    g.gain.linearRampToValueAtTime(0, t + l);
    g.connect(lp);
    for (const [k, q, ty] of [
      [1.0034, 0.5, 'sawtooth'],
      [0.9966, 0.5, 'sawtooth'],
      [0.5, 0.2, 'square'],
    ]) {
      const o = c.createOscillator(),
        e = gain(q, g);
      o.type = ty;
      o.frequency.value = hz(s) * k;
      o.connect(e);
      o.start(t);
      o.stop(t + l + 0.04);
    }
  }
  good(q) {
    q > 0.85
      ? (this.n(784, 0.3, 0.07, 'triangle'), this.n(1175, 0.45, 0.06, 'triangle', 0, 0.08))
      : q > 0.45
        ? this.n(659, 0.3, 0.06, 'triangle')
        : this.n(196, 0.18, 0.08, 'triangle', 160);
  }
  duck(v) {
    bgm.duck(v);
  }
  stop() {
    bgm.duck(1);
    if (!this.ok) return;
    for (const k in this.L)
      try {
        this.L[k].x.stop();
      } catch {}
    const d = this.d;
    to(d.gain, 0, 0.08);
    setTimeout(() => d.disconnect(), 600);
    this.ok = 0;
  }
}
