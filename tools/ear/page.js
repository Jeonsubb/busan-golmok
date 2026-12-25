// 게임에서 나는 소리를 하나씩 뽑아 서버(ear.mjs)로 보낸다. 시간을 직접 넘기며 OfflineAudioContext에 적었다가 한꺼번에 만든다
import { snd } from '../../src/audio.js';
import { place, kinds } from '../../src/ssnd.js';
import { NSnd, boom, cascade, spark, swell } from '../../src/nsnd.js';
import { JSnd } from '../../src/jsnd.js';
const NK = ['sizzle', 'pop', 'steam', 'janggu', 'rail', 'horn', 'bus', 'lift', 'acc', 'grind', 'chime', 'strum'],
  UI = [
    'step',
    'jump',
    'stamp',
    'lamp',
    'meow',
    'purr',
    'gull',
    'done',
    'shutter',
    'click',
    'no',
    'ok',
    'shoo',
    'train',
    'boom',
  ],
  LP = {
    pour: 0.05,
    drip: 0.03,
    sizzle: 0.06,
    oil: 0.09,
    fire: 0.07,
    gear: 0.05,
    roll: 0.12,
    sea: 0.05,
    wind: 0.05,
    hiss: 0.03,
  },
  W = window;
const LEN = {
  spot: kinds.length * 6.5,
  night: NK.length * 11,
  ui: UI.length * 3.2 + 20,
  loop: Object.keys(LP).length * 4.2,
  amb: 22,
};
const run = async set => {
  const L = [];
  let t = 0.2;
  W.DUR = Math.ceil(LEN[set] + 3);
  snd.init();
  if (set == 'spot')
    for (const k of kinds) {
      W.adv(t);
      W.seed(11);
      L.push(['s_' + k, t, place({ id: 262, k: 'etc' }, 0, k) || 3]);
      t += 6.5;
    }
  if (set == 'night')
    for (const k of NK) {
      W.adv(t);
      W.seed(5);
      const E = { N: { s: k }, show: 1, t: 0, go: 1, nr: 1, bv: 6, mv: 1, on2: 1 },
        N = new NSnd(E),
        a = t;
      let c = 0;
      W.adv(t + 9, dt => {
        c += dt;
        E.t = c;
        if (k == 'rail') E.nr = Math.max(0, 1 - Math.abs(c - 4.5) / 4.5);
        if (k == 'bus') {
          E.nr = Math.max(0, 1 - Math.abs(c - 4.5) / 5);
          E.bv = c > 4 && c < 6 ? 0 : 6;
        }
        if (k == 'lift') E.mv = c > 1 && c < 6 ? 1 : 0;
        if (k == 'grind') E.on2 = c % 5 < 3.4 ? 1 : 0;
        N.tick(dt, 1);
      });
      const g = N.g;
      if (g) {
        g.gain.cancelScheduledValues(W.VT);
        g.gain.setValueAtTime(0, W.VT + 0.05);
      }
      L.push(['n_' + k, a, 9]);
      t += 11;
    }
  if (set == 'ui') {
    for (const k of UI) {
      W.adv(t);
      W.seed(3);
      if (k == 'step')
        for (let i = 0; i < 5; i++) {
          W.adv(t + i * 0.36);
          snd.step();
        }
      else k == 'ok' ? snd.ok(3) : snd[k]();
      L.push(['u_' + k, t, 2.6]);
      t += 3.2;
    }
    for (const [k, f, l] of [
      ['spark', () => spark(3), 3],
      ['swell', () => swell(1), 5.5],
      ['burst', () => boom(0, 1, 1), 3.5],
      ['cascade', () => cascade(4), 4.5],
    ]) {
      W.adv(t);
      f();
      L.push(['u_' + k, t, l]);
      t += l + 0.5;
    }
  }
  if (set == 'amb')
    for (const [k, f] of [
      ['a_wave', () => snd.amb(0.7, 0, 0)],
      ['a_room', () => snd.room(1)],
    ]) {
      f();
      const a = t;
      W.adv(t + 6, () => f());
      L.push([k, a + 1.5, 4.4]);
      snd.amb(0, 0, 0);
      snd.room(0);
      t += 9;
      W.adv(t);
    }
  if (set == 'loop') {
    const J = new JSnd();
    for (const k in LP) {
      W.adv(t);
      J.lv(k, LP[k]);
      W.adv(t + 3);
      J.lv(k, 0);
      L.push(['l_' + k, t, 3]);
      t += 4.2;
    }
  }
  const c = (await W.OAC.startRendering()).getChannelData(0),
    o = new Int16Array(c.length);
  let mx = 0;
  for (let i = 0; i < c.length; i++) {
    mx = Math.max(mx, Math.abs(c[i]));
    o[i] = Math.max(-1, Math.min(1, c[i])) * 32767;
  }
  await fetch('/put?set=' + set + '&max=' + mx.toFixed(2) + '&list=' + encodeURIComponent(JSON.stringify(L)), {
    method: 'POST',
    body: o.buffer,
  });
};
// 묶음마다 새로 열어야 소리 장치가 새로 선다
const q = new URLSearchParams(location.search).get('set'),
  S = Object.keys(LEN),
  i = q ? S.indexOf(q) : 0;
document.body.textContent = '뽑는 중: ' + S[i];
run(S[i]).then(
  () => {
    if (S[i + 1]) location.search = '?set=' + S[i + 1];
    else document.body.textContent = '다 뽑았어요. 결과는 터미널에 나와요';
  },
  e => {
    document.body.textContent = '실패 ' + (e.stack || e);
  },
);
