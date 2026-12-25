// 게임 소리가 뜻한 대로 들리는지 재는 도구 (맥에서만). node tools/ear/ear.mjs [포트] 다음에 브라우저로 http://127.0.0.1:5187 을 연다
// 소리를 하나씩 뽑아 맥에 들어 있는 소리 분류기에 들려주고, 뜻한 이름의 확률과 들리는 크기(LUFS)를 적는다. 게임 빌드에는 들어가지 않는다
import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const PT = +process.argv[2] || 5187,
  H = path.dirname(fileURLToPath(import.meta.url)),
  O = path.resolve('build/ear');
fs.mkdirSync(O, { recursive: true });
if (!fs.existsSync(O + '/ear') || fs.statSync(O + '/ear').mtimeMs < fs.statSync(H + '/ear.swift').mtimeMs) {
  console.log('분류기 준비');
  execFileSync('swiftc', ['-O', H + '/ear.swift', '-o', O + '/ear'], { stdio: ['ignore', 'ignore', 'inherit'] });
}
execFileSync(
  'node_modules/.bin/esbuild',
  [H + '/page.js', '--bundle', '--format=iife', '--log-level=error', '--outfile=' + O + '/page.js'],
  { stdio: 'inherit' },
);
// 뜻한 이름. 분류기가 모르는 소리(목탁, 책장, 풍경, 멜로디)는 비워 두고 들리는 이름만 본다
const WANT = {
  s_wave: 'sea_waves ocean',
  s_rock: 'sea_waves ocean',
  s_reed: 'duck_quack',
  s_water: 'stream_burbling',
  s_cheer: 'cheering crowd applause',
  s_horn: 'foghorn',
  s_train: 'train rail_transport train_horn',
  s_coffee: 'blender liquid_pouring',
  s_hammer: 'hammer',
  s_horse: 'horse_clip_clop',
  s_bike: 'bicycle_bell',
  s_engine: 'engine engine_accelerating_revving engine_starting',
  s_market: 'chatter crowd babble speech',
  s_shoe: 'basketball_bounce',
  s_cow: 'cow_moo',
  s_alley: 'person_walking bird_chirp_tweet',
  s_cricket: 'cricket_chirp',
  s_temple: 'bell',
  s_hill: 'wind',
  s_bridge: 'person_walking wind',
  s_cable: 'wind bell',
  s_bird: 'bird_chirp_tweet bird',
  s_great: 'bell church_bell gong',
  s_acc: 'accordion',
  s_drum: 'drum percussion',
  n_sizzle: 'frying_food',
  n_pop: 'boom gunshot_gunfire firecracker fireworks',
  n_steam: 'boiling',
  n_rail: 'rail_transport train train_horn',
  n_bus: 'bus truck engine engine_idling',
  n_grind: 'blender power_tool',
  n_horn: 'foghorn',
  n_acc: 'accordion',
  n_janggu: 'drum percussion',
  n_strum: 'guitar acoustic_guitar',
  u_step: 'person_walking',
  u_meow: 'cat_meow',
  u_purr: 'cat_purr',
  u_gull: 'bird_squawk bird',
  u_shutter: 'camera',
  u_burst: 'fireworks boom',
  l_pour: 'liquid_pouring',
  l_drip: 'liquid_trickle_dribble stream_burbling',
  l_sizzle: 'frying_food',
  l_oil: 'frying_food boiling',
  l_fire: 'fire fire_crackle',
  l_sea: 'sea_waves ocean',
  l_wind: 'wind',
};
// 들리는 크기. BS.1770 K 가중, 0.2초 창
const lufs = x => {
  const B = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ];
  let y = Float64Array.from(x);
  for (const [a, b, c, d, e] of B) {
    let p = 0,
      q = 0,
      r = 0,
      s = 0;
    y = y.map(v => {
      const o = a * v + b * p + c * q - d * r - e * s;
      q = p;
      p = v;
      s = r;
      r = o;
      return o;
    });
  }
  const w = 9600,
    h = 2400,
    m = [];
  for (let i = 0; i + w <= y.length; i += h) {
    let s = 0;
    for (let k = i; k < i + w; k++) s += y[k] * y[k];
    m.push(s / w);
  }
  const f = m.filter(v => v > 1e-9),
    a = f.reduce((s, v) => s + v, 0) / f.length,
    g = f.filter(v => v > a * 0.1);
  return -0.691 + 10 * Math.log10(g.reduce((s, v) => s + v, 0) / g.length);
};
let sum = 0,
  cnt = 0;
const low = [];
// 소리가 잦아든 뒤의 빈 시간은 잘라 내고 들려준다. 짧은 소리는 빈 시간이 길면 점수가 낮게 나온다
const trim = (pcm, [k, t, l]) => {
  const a = Math.max(0, (t * 48000) | 0),
    b = Math.min(pcm.length, ((t + l) * 48000) | 0);
  let m = 0,
    e = a;
  for (let i = a; i < b; i++) m = Math.max(m, Math.abs(pcm[i]));
  for (let i = a; i < b; i++) if (Math.abs(pcm[i]) > m * 0.02) e = i;
  return [k, t, Math.min(l, (e - a) / 48000 + 0.1)];
};
const score = (set, list, max) => {
  const f = O + '/' + set,
    b = fs.readFileSync(f + '.pcm'),
    pcm = new Int16Array(b.buffer, b.byteOffset, b.length / 2);
  fs.writeFileSync(f + '.json', JSON.stringify((list = list.map(e => trim(pcm, e)))));
  const R = JSON.parse(
    execFileSync(O + '/ear', [f + '.pcm', f + '.json', '8', 'json'], {
      maxBuffer: 1e8,
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  );
  console.log('\n' + set + ' (가장 큰 값 ' + max + ')');
  for (const [k, t, l] of list) {
    const r = R[k],
      w = (WANT[k] || '').split(' ').filter(Boolean),
      v = Math.max(0, ...w.map(x => r[x] || 0)),
      x = Float64Array.from(pcm.subarray(((t - 0.05) * 48000) | 0, ((t + l + 0.4) * 48000) | 0), v => v / 32768);
    if (w.length) {
      sum += v;
      cnt++;
      if (v < 0.5) low.push(k);
    }
    console.log(
      k.padEnd(11),
      w.length ? v.toFixed(2) : '  · ',
      (lufs(x).toFixed(1) + 'dB').padStart(8),
      ' 들리는 이름:',
      Object.entries(r)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([a, b]) => a + ' ' + b.toFixed(2))
        .join(', '),
    );
  }
  if (set == 'amb') {
    console.log(
      `\n뜻한 이름이 있는 소리 ${cnt}가지 평균 ${(sum / cnt).toFixed(2)}. 0.5보다 낮은 것: ${low.join(', ') || '없음'}`,
    );
    setTimeout(() => process.exit(), 1500);
  }
};
const T = { '/': [H + '/ear.html', 'text/html; charset=utf-8'], '/page.js': [O + '/page.js', 'text/javascript'] };
http
  .createServer((q, s) => {
    const u = new URL(q.url, 'http://a');
    if (u.pathname == '/put') {
      const B = [];
      q.on('data', d => B.push(d)).on('end', () => {
        const set = u.searchParams.get('set'),
          L = u.searchParams.get('list');
        if (!/^[a-z]+$/.test(set)) {
          s.writeHead(400);
          return s.end();
        }
        fs.writeFileSync(O + '/' + set + '.pcm', Buffer.concat(B));
        s.end('ok');
        score(set, JSON.parse(L), u.searchParams.get('max'));
      });
      return;
    }
    const f = T[u.pathname];
    if (!f) {
      s.writeHead(404);
      return s.end();
    }
    s.writeHead(200, { 'content-type': f[1], 'cache-control': 'no-store' });
    fs.createReadStream(f[0]).pipe(s);
  })
  .listen(PT, '127.0.0.1', () => console.log(`브라우저로 http://127.0.0.1:${PT} 을 여세요. 다 재면 스스로 끝나요`));
