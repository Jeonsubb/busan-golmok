import { lab } from './tex.js';
let A,
  out,
  wave,
  city,
  room,
  on = true;
const N = (f, t, d, v, ty = 'sine', s = 0) => {
  if (!A || !on) return;
  const o = A.createOscillator(),
    g = A.createGain(),
    n = A.currentTime + t;
  o.type = ty;
  o.frequency.setValueAtTime(f, n);
  if (s) o.frequency.exponentialRampToValueAtTime(s, n + d);
  g.gain.setValueAtTime(0, n);
  g.gain.linearRampToValueAtTime(v, n + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0008, n + d);
  o.connect(g);
  g.connect(out);
  o.start(n);
  o.stop(n + d + 0.05);
};
const noise = (d, f, v, q = 1) => {
  if (!A || !on) return;
  const b = A.createBuffer(1, A.sampleRate * d, A.sampleRate),
    c = b.getChannelData(0);
  for (let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / c.length) ** 2;
  const s = A.createBufferSource(),
    k = A.createBiquadFilter(),
    g = A.createGain();
  s.buffer = b;
  k.type = 'bandpass';
  k.frequency.value = f;
  k.Q.value = q;
  g.gain.value = v;
  s.connect(k);
  k.connect(g);
  g.connect(out);
  s.start();
};
export const bus = () => (A ? { A, out } : null);
// 계산해 둔 소리. 화면이 끊기지 않게 따로 도는 일꾼에게 맡겨 미리 만들고, 일꾼을 못 쓰면 쉬는 틈에 하나씩 만든다
const L = lab(),
  BF = new Map(),
  WT = {};
const put = (k, { sr, y }) => {
    const b = A.createBuffer(1, y.length, sr);
    b.copyToChannel(y, 0);
    BF.set(k, b);
    WT[k]?.splice(0).forEach(f => f(b));
    return b;
  },
  sound = k => BF.get(k) || put(k, L.make(k)),
  ready = (k, f) => (BF.has(k) ? f(BF.get(k)) : (WT[k] ??= []).push(f));
const warm = () => {
  const K = L.names,
    slow = () => {
      const k = K.find(k => !BF.has(k));
      if (k) {
        sound(k);
        setTimeout(slow, 250);
      }
    };
  try {
    const w = new Worker(
      URL.createObjectURL(
        new Blob(
          [
            `const L=(${lab})();for(const k of ${JSON.stringify(K)}){const o=L.make(k);postMessage([k,o],[o.y.buffer])}close()`,
          ],
          { type: 'text/javascript' },
        ),
      ),
    );
    w.onmessage = e => {
      const [k, o] = e.data;
      if (!BF.has(k)) put(k, o);
    };
    w.onerror = slow;
  } catch {
    slow();
  }
};
// 한 번 튼다. v 크기, q 빠르기(높이도 같이 바뀐다), l을 주면 그 길이만큼 이어 틀고 서서히 닫는다
export const play = (d, k, t, v = 1, q = 1, l = 0, at = 0.05) => {
  t = Math.max(t, A.currentTime);
  const s = A.createBufferSource(),
    g = A.createGain();
  s.buffer = sound(k);
  s.playbackRate.value = q;
  if (l) {
    s.loop = true;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + at);
    g.gain.setValueAtTime(v, t + Math.max(at, l * 0.6));
    g.gain.linearRampToValueAtTime(0, t + l);
  } else g.gain.value = v;
  s.connect(g);
  g.connect(d);
  s.start(t, l ? Math.random() * s.buffer.duration * 0.6 : 0);
  if (l) s.stop(t + l + 0.05);
};
// 이어서 튼다. 크기(g)와 빠르기(f)를 바깥에서 바꾼다. 아직 만드는 중이면 다 되는 대로 들린다
export const roll = (d, k, v = 0, q = 1) => {
  const s = A.createBufferSource(),
    g = A.createGain();
  let off = 0;
  s.loop = true;
  s.playbackRate.value = q;
  g.gain.value = v;
  s.connect(g);
  g.connect(d);
  ready(k, b => {
    if (off) return;
    s.buffer = b;
    s.start(A.currentTime, Math.random() * b.duration);
  });
  return {
    g: g.gain,
    f: s.playbackRate,
    x: {
      stop() {
        off = 1;
        try {
          s.stop();
        } catch {}
      },
    },
  };
};
const one = (k, v, q = 1, w = 0, l = 0, at) => {
  if (A && on) play(out, k, A.currentTime + w, v, q, l, at);
};
// 멈췄다가 다시 켜기. 전화를 받으면 폰이 소리를 끊어 두기도 한다
export const hush = v => {
  if (!A || v == (A.state != 'running')) return;
  try {
    (v ? A.suspend() : A.resume())?.catch?.(() => {});
  } catch {}
};
// 소리마다 크기. tools/ear로 들리는 크기를 재서 맞췄다
const V = { step: 0.11, meow: 0.085, purr: 0.088, gull: 0.034, shut: 0.3 };
export const snd = {
  init() {
    if (A) return;
    try {
      A = new AudioContext();
    } catch {
      return;
    }
    out = A.createGain();
    out.gain.value = 0.7;
    out.connect(A.destination);
    const loop = (f, q) => {
      const b = A.createBuffer(1, A.sampleRate * 4, A.sampleRate),
        c = b.getChannelData(0);
      let l = 0;
      for (let i = 0; i < c.length; i++) {
        l = l * 0.97 + (Math.random() * 2 - 1) * 0.03;
        c[i] = l * 6;
      }
      const s = A.createBufferSource(),
        k = A.createBiquadFilter(),
        g = A.createGain();
      s.buffer = b;
      s.loop = true;
      k.type = 'lowpass';
      k.frequency.value = f;
      k.Q.value = q;
      g.gain.value = 0;
      s.connect(k);
      k.connect(g);
      g.connect(out);
      s.start();
      return g;
    };
    city = loop(260, 0.3);
    const two = (k, q) => {
      const g = A.createGain();
      g.gain.value = 0;
      g.connect(out);
      roll(g, k, 1);
      roll(g, k, 1, q);
      return g;
    };
    wave = two('wave', 0.83);
    room = roll(out, 'babble');
    room = room.g;
    warm();
  },
  room(v) {
    if (A) room.setTargetAtTime(on ? Math.min(0.18, v * 0.135) * (0.8 + 0.4 * Math.random()) : 0, A.currentTime, 0.5);
  },
  amb(sea, ct, t) {
    if (!A) return;
    const m = on ? 1 : 0;
    wave.gain.setTargetAtTime(m * sea * (0.24 + 0.05 * Math.sin(t * 0.8)), A.currentTime, 0.3);
    city.gain.setTargetAtTime(m * ct * 0.1, A.currentTime, 0.4);
  },
  toggle() {
    on = !on;
    return on;
  },
  get on() {
    return on;
  },
  step() {
    one('step' + ((Math.random() * 4) | 0), V.step * (0.8 + Math.random() * 0.4), 0.92 + Math.random() * 0.16);
  },
  jump() {
    N(280, 0, 0.16, 0.07, 'triangle', 520);
  },
  stamp() {
    noise(0.12, 180, 0.9, 0.7);
    N(90, 0, 0.16, 0.3, 'sine', 50);
    [784, 1046.5].forEach((f, i) => N(f, 0.16 + i * 0.1, 0.5, 0.06, 'triangle'));
  },
  lamp() {
    noise(0.025, 2600, 0.25, 2);
    N(660, 0.04, 0.35, 0.05, 'triangle');
    N(990, 0.1, 0.4, 0.035);
  },
  meow(v = 1, q = 0) {
    one('meow' + (q ? 2 : (Math.random() * 2) | 0), V.meow * v, q ? 1.12 : 0.9 + Math.random() * 0.2);
  },
  purr() {
    one('purr', V.purr, 1, 0, 2.4, 0.3);
  },
  gull() {
    [0, 0.42, 0.78].forEach((w, i) => one('gull' + (i ? 1 : 0), V.gull * (1 - 0.2 * i), 1 - 0.05 * i, w));
  },
  done() {
    [523.25, 659.25, 784, 1046.5, 1318.5].forEach((f, i) => N(f, i * 0.13, 0.9, 0.07, 'triangle'));
  },
  shutter() {
    one('shut', V.shut);
  },
  click() {
    noise(0.02, 1800, 0.14, 2);
  },
  no() {
    N(196, 0, 0.16, 0.07, 'triangle', 165);
    N(165, 0.15, 0.24, 0.07, 'triangle', 131);
  },
  ok(n) {
    [659.25, 783.99, 1046.5].slice(0, n).forEach((f, i) => {
      N(f, i * 0.12, 0.7, 0.06, 'triangle');
      N(f * 2, i * 0.12, 0.4, 0.018);
    });
  },
  shoo() {
    N(330, 0, 0.34, 0.1, 'sawtooth', 620);
    noise(0.3, 1400, 0.35, 0.7);
  },
  train() {
    [659.25, 587.3, 523.25, 587.3].forEach((f, i) => N(f, i * 0.17, 0.5, 0.045, 'sine'));
    noise(1.4, 200, 0.35, 0.5);
  },
  boom() {
    N(110, 0, 0.7, 0.1, 'sine', 38);
    noise(0.7, 700, 0.12, 0.4);
  },
};
