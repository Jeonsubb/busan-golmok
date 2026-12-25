// 골목 자료 점검. 상가정보를 새로 넣거나 간판을 고친 다음 npm run check로 돌린다. 브라우저 없이 골목 열두 곳을 지어 보고 잰다
// 못 가는 가게(문 앞까지 길이 없음), 문 앞이 막힌 가게, 비탈에 가리는 카메라, 기둥이나 벽에 겹쳐 선 사람, 영어가 빠진 문장을 찾는다
import fs from 'fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'url';
import os from 'os';
import path from 'path';
const lerp = (a, b, t) => a + (b - a) * t,
  H = /[가-힣]/;
let bad = 0;
const fail = (...a) => {
  bad++;
  console.log('  문제', ...a);
};
// 그림판은 흉내만 낸다
{
  const gr = { addColorStop() {} },
    ctx = () =>
      new Proxy(
        {},
        {
          get: (t, k) =>
            k == 'getImageData'
              ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) })
              : k == 'createImageData'
                ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
                : k == 'measureText'
                  ? s => ({
                      width: String(s).length * 40,
                      actualBoundingBoxAscent: 30,
                      actualBoundingBoxDescent: 5,
                      actualBoundingBoxLeft: 0,
                      actualBoundingBoxRight: 40,
                    })
                  : /^create/.test(String(k))
                    ? () => gr
                    : k in t
                      ? t[k]
                      : () => {},
          set: (t, k, v) => ((t[k] = v), true),
        },
      ),
    el = () => {
      const c = {
        width: 300,
        height: 150,
        style: {},
        getContext: () => c.x || (c.x = ctx()),
        toDataURL: () => '',
        addEventListener() {},
        append() {},
        classList: { add() {}, remove() {} },
      };
      return c;
    };
  Object.assign(globalThis, {
    document: { createElement: el, createElementNS: el },
    window: globalThis,
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 2,
    Path2D: function () {
      return ctx();
    },
  });
}
const out = path.join(os.tmpdir(), 'busan-golmok-check.mjs');
await build({
  stdin: {
    contents:
      "export * from './src/alley.js';export {code} from './src/hs.js';export {Atlas} from './src/spot.js';export {make,MOD} from './src/spots.js'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { Alley, code, Atlas, make, MOD } = await import(pathToFileURL(out) + '?' + Date.now());
// main.js가 걸을 때 쓰는 카메라 계산. 주인공 몸이 땅에 가리면 0에 가깝다
const view = (A, x, z, yaw, py, d) => {
  const y = A.ground(x, z),
    a = { x, y: y + 1.55, z },
    b = { x: 0, y: 0, z: 0 },
    mn = Math.min(d, 3.1),
    at = p => {
      const c = Math.cos(p) * d;
      b.x = a.x + Math.sin(yaw) * c;
      b.y = a.y + Math.sin(p) * d;
      b.z = a.z + Math.cos(yaw) * c;
      return A.view(a, b);
    };
  let k = at(py),
    up = 0;
  const cw = A.cw,
    cg = cw && A.cg;
  let w = k * d < mn - 0.01 && !cg && cw;
  if (w) k = mn / d;
  else if (k * d < mn - 0.01) {
    let m = k;
    for (let p = py + 0.13; p < 1.37; p += 0.13) {
      const q = at(p);
      if (q > m + 0.02) {
        m = q;
        up = p - py;
      }
      if (q * d >= mn) break;
    }
    if (cg && m * d < mn - 0.01) {
      w = cw;
      k = mn / d;
      up = 0;
    }
  }
  if (up) k = at(py + up);
  else at(py);
  k = Math.max(k, Math.min(1, (mn * 0.75) / d));
  const c = [lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)];
  let n = 0;
  for (const h of [0.35, 0.95, 1.6]) {
    let ok = 1;
    for (let i = 0; i < 40 && ok; i++) {
      const t = i / 40;
      if (lerp(c[1], y + h, t) < A.T(lerp(c[0], x, t), lerp(c[2], z, t)) - 0.02) ok = 0;
    }
    n += ok;
  }
  return n / 3;
};
let signs = 0,
  seenN = 0;
for (const id of Object.keys(JSON.parse(fs.readFileSync('tools/alleys.json', 'utf8')))) {
  const f = `public/data/alley/${id}.json`;
  if (!fs.existsSync(f)) continue;
  const D = JSON.parse(fs.readFileSync(f, 'utf8')),
    N0 = D.s.filter(s => s[4]).length,
    A = new Alley(D, { hi: true }),
    V = A.folk.nav,
    F = V.field(V.near(...D.spawn)).D;
  signs += N0;
  const far = A.slots.filter(s => !(s.nd >= 0 && F[s.nd] < 1e8)),
    shut = A.slots.filter(s => {
      const p = { x: s.fx, y: A.T(s.fx, s.fz), z: s.fz };
      A.collide(p, 0.35);
      return s.nd >= 0 && Math.hypot(p.x - s.fx, p.z - s.fz) > 1.3;
    }),
    noad = A.slots.filter(s => !s.ad || !s.n);
  let n = 0,
    b = 0;
  for (const q of V.n)
    if (Math.hypot(q.x, q.z) < D.R - 12 && !A.hit(q.x, q.z)) {
      const p = { x: q.x, y: A.T(q.x, q.z), z: q.z };
      A.collide(p, 0.35);
      for (let i = 0; i < 12; i++) {
        n++;
        if (view(A, p.x, p.z, (i * Math.PI) / 6, 0.2, 6.2) < 0.4) b++;
      }
    }
  console.log(`${D.n} 간판 ${N0} 갈 수 있음 ${A.slots.length - far.length} 카메라 가림 ${((b / n) * 100).toFixed(2)}%`);
  // 가게 주인, 밤 장면의 사람과 매대가 기둥, 전봇대, 벽에 겹치지 않는지. 걸어다니는 사람은 몇 초 동안 걸려 보며 잰다
  {
    const ob = [...A.cols, ...A.poles],
      on = (x, z, r) => {
        const c = ob.find(c => Math.hypot(x - c[0], z - c[1]) < r + (c[2] ?? 0.1) - 0.02);
        if (c) return '기둥';
        for (let i = 0; i < 8; i++)
          if (A.hit(x + Math.cos(i * 0.785) * r * 0.7, z + Math.sin(i * 0.785) * r * 0.7)) return '벽';
        return '';
      };
    let c = 0;
    for (const s of A.slots)
      if (s.nd >= 0) {
        const k = A.folk.keeper(s),
          w = on(k.x, k.z, 0.3);
        c++;
        if (w) fail('사장님이', w + '에 겹침', s.n, s.ad);
      }
    const E = A.night();
    if (E) {
      const seen = new Set(),
        say = (n, w) => {
          const k = n + w;
          if (w && !seen.has(k)) {
            seen.add(k);
            fail('밤 장면', n, w + '에 겹침');
          }
        };
      E.open();
      E.show = 0.01;
      if (E.me) say('내 자리', on(E.me.x, E.me.z, 0.32));
      for (const o of E.outs || []) say('끝나고 서는 자리', on(o[0], o[1], 0.32));
      E.cir.forEach((q, i) => say('매대나 물건 ' + i, on(q[0], q[1], q[2] * 0.75)));
      for (let t = 0; t < 45; t += 0.25) {
        E.update(0.25, { x: E.c[0], y: 0, z: E.c[1] });
        E.C.forEach((m, i) => {
          if (t && m.st != 'move') return;
          const o = m.c.g.position;
          c++;
          say('사람 ' + i + ' ' + m.st, on(o.x, o.z, m.st == 'move' ? 0.22 : 0.3));
        });
      }
    }
    seenN += c;
  }
  if (A.slots.length - far.length < 8 && id != 'ibagu') fail('갈 수 있는 가게가 여덟 곳이 안 됨');
  if (far.length > Math.max(2, A.slots.length * 0.25))
    fail(
      '길이 닿지 않는 가게',
      far.length,
      far
        .slice(0, 4)
        .map(s => s.n)
        .join(', '),
    );
  for (const s of shut) fail('문 앞이 막힘', s.n, s.ad);
  for (const s of noad) fail('이름이나 주소가 빔', s.n, s.ad);
  if (b / n > 0.005) fail('비탈에 카메라가 자주 가림');
}
console.log('간판 모두', signs, '선 자리 확인', seenN);
// 행사 주소에 쓰는 가게 세 글자가 같은 골목에서 겹치지 않는지
for (const f of fs.readdirSync('public/data/alley')) {
  const m = new Map();
  for (const s of JSON.parse(fs.readFileSync('public/data/alley/' + f, 'utf8')).s)
    if (s[4]) {
      const c = code(s[4], s[7]),
        k = s[4] + '|' + s[7];
      if (m.has(c) && m.get(c) != k) fail('행사 주소가 겹치는 가게', f, m.get(c), k);
      m.set(c, k);
    }
}
// 명소 모형의 글자판이 어떤 차례로 지어도 그림 한 장에 다 들어가고 서로 겹치지 않는지
{
  const ids = Object.keys(MOD),
    w0 = console.warn;
  let top = 0,
    sd = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  let ov = 0;
  console.warn = () => ov++;
  for (let t = 0; t < 40; t++) {
    const at = new Atlas(1);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    for (const id of ids) make(+id, at);
    const R = [...at.m.values()].map(o => [o[0] * 2048, 2048 - o[3] * 2048, o[2] * 2048, 2048 - o[1] * 2048]);
    R.push([0, 0, 11, 60]);
    if (ov) fail('명소 글자판이 넘침', ov);
    ov = 0;
    for (let i = 0; i < R.length; i++)
      for (let j = 0; j < i; j++) {
        const a = R[i],
          b = R[j];
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) fail('명소 글자판이 겹침', i, j);
      }
    top = Math.max(top, ...R.map(r => r[3]));
  }
  console.warn = w0;
  console.log('명소 모형', ids.length, '글자판 높이', Math.ceil(top), '/ 2048');
}
// _('...') 안의 한국어가 en.js에 다 있는지
{
  const { EN } = await import(pathToFileURL(path.resolve('src/en.js')));
  let n = 0;
  for (const f of fs.readdirSync('src').filter(f => f.endsWith('.js') && f != 'en.js'))
    for (const m of fs.readFileSync('src/' + f, 'utf8').matchAll(/(?<![\w$])_\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) {
      const t = m[2].replace(/\\(.)/g, '$1');
      if (H.test(t)) {
        n++;
        if (EN[t] == null) fail('영어 없음', f, t);
      }
    }
  console.log('영어 문장 확인', n);
}
// 일본어와 중국어 표에 빠진 말이 없는지, 자리표({n} 같은 것)가 맞는지, 우리말이 남지 않았는지
{
  const E = await import(pathToFileURL(path.resolve('src/en.js'))),
    I = await import(pathToFileURL(path.resolve('src/i18n.js'))),
    C = JSON.parse(fs.readFileSync('public/data/city.json', 'utf8')),
    ph = t => (t.replace(/\{[을이은]\}/g, '').match(/\{.+?\}|<br>/g) || []).sort().join();
  const need = {
    EN: Object.keys(E.EN),
    GU: Object.keys(E.GU),
    CAT: Object.keys(E.CAT),
    NAME: Object.keys(E.NAME),
    DESC: Object.keys(E.DESC),
    ST: [...new Set(C.lines.flatMap(l => l.st.map(s => s.n ?? s[0] ?? s)))],
    INF: [...new Set(C.spots.flatMap(s => [s.open, s.off, s.fee]).filter(t => t && /[가-힣]/.test(t)))],
  };
  for (const v of I.LANGS.map(l => l[0]).filter(v => v != 'ko' && v != 'en')) {
    const T = JSON.parse(fs.readFileSync(`public/data/lang/${v}.json`, 'utf8'));
    let n = 0;
    for (const k in need)
      for (const q of need[k]) {
        const t = T[k]?.[q];
        n++;
        if (t == null || (!t && k != 'INF')) fail(v, '빠진 말', k, q);
        else if (/[가-힣]/.test(t)) fail(v, '우리말이 남음', k, q, t);
        else if (k == 'EN' && ph(q) != ph(t)) fail(v, '자리표가 다름', q, t);
      }
    I.lang.v = v;
    I.table(T);
    I.stations?.(C.lines);
    let w = 0;
    for (const s of C.spots)
      if (s.tr) {
        const t = I.way(s.tr, s);
        w++;
        if (/[가-힣]/.test(t)) fail(v, '가는 길에 우리말이 남음', s.id, t);
      }
    console.log(v, '문장', n, '가는 길', w);
  }
  I.lang.v = 'ko';
}
fs.unlinkSync(out);
console.log(bad ? `고칠 곳 ${bad}` : '이상 없음');
process.exitCode = bad ? 1 : 0;
