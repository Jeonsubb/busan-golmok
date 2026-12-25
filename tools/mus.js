// 2분 31초 판 설정(마디 하나 2.727초). 가락은 여덟 마디마다 처음으로 돌아온다. 첫 화면, 동네 일(16마디), 밤 풍경(40마디)에 맞춰 세기를 바꾼다
//  앞부분 mA6: DUR 136.5, ST0 0, STN 381, ADV 130.15(마지막 화음)
//   BARS [.95×12, .35, .35, .5, .65, 1×7, .35, .35, .5×5, .65×7, .7×3, 1×8], LAPS [0×8, 1×8, 0×8, 2×8, 1×8, 0×8]
//  순서: DUR·BARS·LAPS·ST0·STN을 넣고 MUS.snd.init(), MUS.bgm.start(), MUS.bgm.set(1), adv(ADV), MUS.end(ADV), OAC.startRendering()
// 영상 배경음악만 따로 뽑는다. 게임 음악 모듈을 그대로 쓰되, 마디마다 세기(BARS)와 가락(LAPS)을 장면에 맞춘다
import { snd, bus } from '../src/audio.js';
import { bgm, pluck, hz } from '../src/music.js';
// 마지막 화음: 천천히 긁어 올린 기타와 종소리
const end = t => {
  const { A, out } = bus(),
    g = (v, d) => {
      const x = A.createGain();
      x.gain.value = v;
      x.connect(d);
      return x;
    },
    m = g(0.62, out);
  ['F2', 'C3', 'F3', 'A3', 'C4', 'E4', 'G4'].forEach((n, i) => {
    const s = A.createBufferSource();
    s.buffer = pluck(n);
    s.connect(g(0.42 - 0.02 * i, m));
    s.start(t + i * 0.028);
  });
  [
    ['A4', 0],
    ['C5', 0.08],
    ['F5', 0.16],
    ['A5', 0.26],
    ['C6', 0.4],
  ].forEach(([n, d]) => {
    const f = hz(n);
    for (const [k, v, l] of [
      [1, 0.05, 3.4],
      [3, 0.011, 0.8],
      [5.4, 0.005, 0.25],
    ]) {
      const o = A.createOscillator(),
        e = A.createGain();
      o.frequency.value = f * k;
      e.gain.setValueAtTime(0, t + d);
      e.gain.linearRampToValueAtTime(v, t + d + 0.005);
      e.gain.exponentialRampToValueAtTime(0.0003, t + d + l);
      o.connect(e);
      e.connect(m);
      o.start(t + d);
      o.stop(t + d + l + 0.05);
    }
  });
};
window.MUS = { snd, bgm, end };
