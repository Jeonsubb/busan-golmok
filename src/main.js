import * as THREE from 'three';
import { clamp, lerp, angd, U, el, esc, Geo, sstep, CUT, VEIL, WV, OCC } from './util.js';
import { today } from './near.js';
import { City } from './city.js';
import { Show } from './show.js';
import { Thumbs } from './thumb.js';
import { Alley, KIND } from './alley.js';
import { Chara, Gull, DEF, randLook } from './chara.js';
import { Env } from './env.js';
import { snd } from './audio.js';
import { UI } from './ui.js';
import { COURSES } from './courses.js';
import { Quest, FISH } from './quest.js';
import { HOST, GATE, DIM, LIT, LINE, jo } from './say.js';
import { _, nm, gu, lang, stn, stations, guess, table, tag, cj, B0, LANGS } from './i18n.js';
import { GI } from './gift.js';
import { bgm } from './music.js';
import { Post } from './post.js';
import { Grand } from './grand.js';
import { Mirror } from './mirror.js';
import { boom } from './nsnd.js';
import { place } from './ssnd.js';
import { Pad } from './pad.js';
import { JOBS } from './job.js';
import { unpack, when, over } from './hs.js';
import { back, rest, lost, nogl } from './app.js';
import { LS, SS, kept } from './keep.js';
const mob = matchMedia('(pointer:coarse)').matches || innerWidth < 760,
  Q = new URLSearchParams(location.search),
  opt = { hi: !mob && Q.get('q') != 'low', shadow: !mob || Q.get('q') == 'high', mob };
const cv = document.getElementById('c');
let R;
try {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  nogl();
  throw e;
}
R.shadowMap.enabled = opt.shadow;
R.shadowMap.type = THREE.PCFShadowMap;
let pr = Math.min(devicePixelRatio, opt.hi ? 1.75 : 1.4);
const cam = new THREE.PerspectiveCamera(58, 1, 0.1, 2600);
const post = new Post(R, opt.hi);
const size = (W, H) => {
  const o = typeof W == 'number';
  if (!o) {
    W = innerWidth;
    H = innerHeight;
  }
  R.setPixelRatio(o ? 1 : pr);
  R.setSize(W, H, false);
  post.size();
  cam.aspect = W / H;
  cam.fov = cam.aspect < 0.8 ? 70 : 58;
  cam.updateProjectionMatrix();
};
addEventListener('resize', size);
size();
const SK = 'busan-golmok-1',
  G = (window.__g = {
    R,
    cam,
    opt,
    U,
    mode: 'title',
    tod: 9.5,
    flow: true,
    world: null,
    COURSES,
    KIND,
    snd,
    save: null,
    target: null,
    shots: 0,
    lang,
  });
// 다 밝힌 부산 둘러보기(심사·전시용, #all). 다 켠 기록을 지어서 연다. 내 기록은 모습만 빌려 오고 고치지 않는다
// 여럿이 이어 밝히기(행사장용). 한 사람이 골목 하나씩 켜고, 켜진 골목과 켠 사람 얼굴만 이 기기에 쌓인다
const tour = (G.tour = location.hash == '#all');
const RK = SK + '-r',
  getR = () => {
    try {
      return JSON.parse(LS.getItem(RK) || 'null');
    } catch {
      return null;
    }
  },
  putR = o => {
    try {
      LS.setItem(RK, JSON.stringify(o));
    } catch {}
  };
let relay = getR();
if (location.hash == '#relay') {
  relay = { r: 0, n: 0, done: {}, ...relay, on: 1 };
  putR(relay);
}
if (!relay?.on || tour) relay = null;
G.relay = relay;
G.setRelay = (v, clear) => {
  const o = getR() || { r: 0, n: 0, done: {} };
  o.on = v ? 1 : 0;
  if (clear) {
    o.done = {};
    o.n = 0;
    o.r = 0;
    LS.removeItem(SK + '-rn');
  }
  putR(o);
  G.setTour(0);
};
G.setTour = v => {
  try {
    history.replaceState(null, '', location.pathname + location.search + (v ? '#all' : ''));
  } catch {
    location.hash = v ? 'all' : '';
  }
  location.reload();
};
const NK = SK + (relay ? '-rn' : '-n'),
  S0 = {
    look: { ...DEF },
    name: '',
    stamps: {},
    lit: {},
    done: {},
    cart: [],
    photos: [],
    course: 'wondosim',
    seen: 0,
    dist: 0,
    cust: {},
    pr: {},
    cats: {},
    foot: {},
  };
if (relay) {
  G.save = { ...S0, look: randLook(), seen: 1, lang: SS.getItem(SK + '-l') || '' };
  for (const k in relay.done) {
    G.save.done[k] = relay.done[k].t;
    G.save.cust[k] = relay.done[k].c || 0;
  }
} else
  G.save = Object.assign(
    S0,
    (() => {
      try {
        return JSON.parse(LS.getItem(SK) || '{}');
      } catch {
        return {};
      }
    })(),
  );
if (tour)
  G.save = {
    ...S0,
    look: G.save.seen ? G.save.look : randLook(),
    name: G.save.name,
    lang: SS.getItem(SK + '-l') || G.save.lang || '',
    stamps: {},
    lit: {},
    done: {},
    cart: [],
    photos: [],
    cust: {},
    pr: {},
    cats: {},
    foot: {},
    job: {},
    jp: {},
    hs: {},
    towel: 0,
    course: 'wondosim',
    dist: 0,
    seen: 1,
    fin: Date.now(),
  };
try {
  G.nite = tour ? {} : JSON.parse(LS.getItem(NK) || '{}');
} catch {
  G.nite = {};
}
delete G.save.nite;
let gone = 0;
G.store = () => {
  if (tour) return;
  if (relay) {
    if (gone) return;
    for (const k in G.save.done) {
      const d = relay.done[k] || (relay.done[k] = { t: G.save.done[k], v: relay.n, f: G.face(G.save.look) });
      d.c = G.save.cust[k] || 0;
    }
    return putR(relay);
  }
  try {
    LS.setItem(SK, JSON.stringify(G.save));
  } catch {
    G.save.photos = G.save.photos.slice(-3);
    try {
      LS.setItem(SK, JSON.stringify(G.save));
    } catch {}
  }
};
// 다음 사람에게 넘기기. 새로고침해서 처음 화면으로 돌아간다. 마지막 장면까지 봤으면 새 바퀴를 시작한다
G.next = () => {
  if (!relay || gone) return;
  gone = 1;
  if (G.save.fin && G.D.alleys.every(a => relay.done[a.id])) {
    relay.r++;
    relay.done = {};
    LS.removeItem(NK);
  }
  putR(relay);
  SS.removeItem(SK + '-l');
  G.lock = true;
  document.getElementById('fade').classList.add('on');
  setTimeout(() => location.reload(), 380);
};
// 자리를 비우면 다음 사람을 위해 처음 화면으로 돌아간다. 장면이 나오는 동안은 세지 않는다
const IDLE = 75;
let idle = 0;
for (const n of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'])
  addEventListener(n, () => wake(), { passive: true, capture: true });
const wake = () => {
  if (idle > IDLE - 15) ui?.idle(0);
  idle = 0;
};
const away = dt => {
  if (G.mode == 'title') {
    if (ui.open == 'pick' && (idle += dt) > 60) {
      idle = 0;
      ui.close();
    }
    return;
  }
  if ((sw && !sw.card) || (gr && !gr.card) || G.lock) return;
  const r = IDLE - (idle += dt);
  if (r <= 0) {
    idle = -1e9;
    G.next();
  } else if (r <= 15) ui.idle(Math.ceil(r));
};
lang.v = LANGS.some(l => l[0] == G.save.lang)
  ? G.save.lang
  : guess(navigator.languages?.length ? navigator.languages : [navigator.language || 'ko']);
const door = () => {
  document.documentElement.lang = tag();
  if (lang.v == 'ko') return;
  const [a, b] = B0[lang.v] || [_('부산 골목 한 바퀴'), _('부산 지도를 펴는 중')];
  document.title = a;
  document.querySelector('#load b').textContent = a;
  document.getElementById('ldt').textContent = b;
};
door();
// 일본어와 중국어는 문장 표와 제목 글꼴을 그때 내려받는다. 표를 못 받으면 영어로 연다. 글꼴은 못 받아도 기기에 있는 글꼴로 나온다
const tongue = async () => {
  if (!cj()) return;
  try {
    table(await load(`data/lang/${lang.v}.json`));
  } catch {
    lang.v = 'en';
    return door();
  }
  await Promise.all(
    [
      ['Dandi', 'd', '100 900'],
      ['Nanum Pen Script', 'h', '400'],
    ].map(async ([n, k, weight]) => {
      const u = `fonts/${k}${lang.v}.woff2`;
      try {
        document.fonts.add(
          await new FontFace(n, `url(${window.__D?.[u] || u})`, {
            weight,
            unicodeRange: 'U+2018-201D,U+2026,U+3000-30FF,U+3400-9FFF,U+FF00-FFEF',
          }).load(),
        );
      } catch {}
    }),
  );
};
// 폭이 320인 아주 작은 폰은 360으로 놓고 통째로 줄여 보여 준다
{
  const m = document.querySelector('meta[name=viewport]'),
    c = m?.content,
    f = () => {
      const p =
          matchMedia('(orientation:portrait)').matches && Math.min(screen.width || 999, screen.height || 999) < 340,
        v = p ? c.replace('width=device-width,initial-scale=1', 'width=360') : c;
      if (m.content != v) m.content = v;
    };
  if (m) {
    f();
    addEventListener('orientationchange', f);
  }
}
const key = {},
  P = (G.P = {
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
    yaw: Math.PI,
    st: 'idle',
    air: 0,
    en: 1,
    ground: true,
    run: false,
    emote: '',
  }),
  V = (G.V = { yaw: 0, pitch: 0.32, d: 9, drag: 0, t: new THREE.Vector3(), free: 0 });
const joy = { x: 0, y: 0, on: false };
G.key = key;
G.joy = joy;
const load = async (u, f) => {
  if (window.__D?.[u]) return structuredClone(window.__D[u]);
  const r = await fetch(u);
  if (!r.ok) throw Error(u);
  const n = +r.headers.get('content-length') || 0;
  if (!n || !r.body) {
    return r.json();
  }
  const rd = r.body.getReader(),
    a = [];
  let g = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    a.push(value);
    g += value.length;
    f?.(g / n);
  }
  const b = new Uint8Array(g);
  let o = 0;
  for (const c of a) {
    b.set(c, o);
    o += c.length;
  }
  return JSON.parse(new TextDecoder().decode(b));
};
G.load = load;
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.4, 0.4, 70, 16, 1, true),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color('#ff6a3d') }, o: { value: 0.4 } },
    vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float h;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c,(1.-h)*o);}',
  }),
);
beam.renderOrder = 5;
const c0 = new THREE.Vector3(),
  c1 = new THREE.Vector3();
let city,
  show,
  thumbs,
  cenv,
  alley = null,
  aenv = null,
  ui,
  me,
  gull;
async function boot() {
  const bar = document.getElementById('ld');
  const [D] = await Promise.all([load('data/city.json', p => (bar.style.width = p * 70 + '%')), tongue()]);
  G.D = D;
  stations(D.lines);
  if (tour) {
    const t = Date.now(),
      O = 'sasipgyedan ibagu bupyeong gamcheon huinnyeoul gupo jeonpo pnu dongnae mangmi haeridan gijang'.split(' ');
    D.spots.forEach((s, i) => (G.save.stamps[s.id] = t - i * 1e3));
    O.forEach((k, i) => {
      G.save.done[k] = t - (12 - i) * 1e3;
      G.save.cust[k] = 14;
    });
    for (const k of [...O, 'all']) {
      const u = `night/c_${k}.webp`;
      G.nite[k] = window.__D?.[u] || u;
    }
  }
  await Promise.all(
    [
      '16px Dandi',
      '16px "Do Hyeon"',
      '16px "Jua"',
      '16px "Black Han Sans"',
      '16px "Song Myung"',
      '16px "Nanum Pen Script"',
      '600 16px Pretendard',
      '800 16px Pretendard',
      '700 16px Hanja',
    ].map(f => document.fonts.load(f, '가나다 부산 大')),
  );
  bar.style.width = '80%';
  await new Promise(r => setTimeout(r, 30));
  city = G.city = new City(D, opt);
  cenv = new Env(city.scene, opt, false);
  U.far.value = opt.hi ? 300 : 150;
  city.setStamps(G.save.stamps);
  show = G.show = new Show(G, city, cam);
  thumbs = G.thumbs = new Thumbs(G, R, cv);
  city.onLaunch = (x, z, d, k) => {
    if (G.mode == 'title') return;
    const f = gr ? gr.C.gwangan : P.p,
      l = Math.hypot(x - f.x, z - f.z);
    boom(d + 0.1 + Math.min(l, 200) / 340, gr ? (k == 'big' ? 1 : 0.62) : clamp(0.62 - l / 300, 0.08, 0.5), k == 'big');
  };
  if (opt.hi) mir = G.mir = new Mirror(R, city.seaMat);
  city.scene.add(beam);
  me = G.me = new Chara(G.save.look, 1.4);
  gull = G.gull = new Gull();
  city.scene.add(me.g, gull.g);
  G.world = city;
  const s = city.L.busanstation;
  spawn(...plaza(-0.6, 6.1), s.rot);
  G.byId = Object.fromEntries(D.spots.map(s => [s.id, s]));
  for (const a of D.alleys) G.byId[a.id] = a;
  // 골목 주소(#gamcheon)로 열면 그 골목부터 시작한다. 골목 입구 안내판의 QR이 이 주소를 연다. 뒤에 행사가 붙으면(#gamcheon/...) 그 행사로 연다
  const hid = () => location.hash.slice(1).split('/')[0];
  G.hs = (!relay && unpack(location.hash)) || null;
  G.at = (!relay && D.alleys.find(a => a.id == hid())) || null;
  if (G.hs?.id != G.at?.id) G.hs = null;
  if (G.at && !G.save.seen) me.set((G.save.look = randLook()));
  addEventListener('hashchange', () => {
    if (/^#(relay|all)$/.test(location.hash) || D.alleys.some(a => a.id == hid())) location.reload();
  });
  ui = G.ui = new UI(G);
  pad = G.pad = new Pad(G, {
    wake,
    skip: () => skip(),
    photo: () => {
      if (!ui.open) shoot();
    },
    tick: () => snd.click(),
    first: () => {
      if (G.mode == 'play' && !ui.open) ui.hello(alley ? 'alley' : false);
    },
  });
  city.setLit(G.save.done, false);
  back(G, ui);
  rest(G);
  lost(cv, G);
  bar.style.width = '100%';
  city.update(0.01, P.p, cam.position);
  document.body.classList.add('ready');
  requestAnimationFrame(loop);
  setTimeout(() => document.getElementById('load').remove(), 700);
}
function spawn(x, z, yaw) {
  V.to = null;
  V.mw = 0;
  P.sl = null;
  const w = G.world,
    p = { x, y: 0, z };
  w.collide(p, 0.4, -99);
  P.p.set(p.x, w.kind == 'city' ? w.ground(p.x, p.z, w.T(p.x, p.z) + 0.2, 1.2) : w.ground(p.x, p.z), p.z);
  P.v.set(0, 0, 0);
  P.st = 'idle';
  P.ground = true;
  if (yaw == 'auto') {
    let b = 0,
      bv = -1;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      c0.set(P.p.x, P.p.y + 1.35, P.p.z);
      c1.set(c0.x - Math.sin(a) * 8.6, c0.y + 2.7, c0.z - Math.cos(a) * 8.6);
      let v = w.clear(c0, c1);
      c1.set(c0.x + Math.sin(a) * 12, c0.y + 0.6, c0.z + Math.cos(a) * 12);
      v += w.clear(c0, c1) * 0.6;
      if (v > bv + 0.01) {
        bv = v;
        b = a;
      }
    }
    yaw = b;
  }
  if (yaw != null) {
    P.yaw = yaw;
    V.yaw = yaw + Math.PI;
  }
  V.t.copy(P.p);
  gull.g.position.copy(P.p).add(new THREE.Vector3(1, 2, 0));
}
G.spawn = spawn;
// 역 광장의 한 자리
const plaza = (a, b) => {
  const s = city.L.busanstation,
    c = Math.cos(s.rot),
    q = Math.sin(s.rot);
  return [s.x + a * c + b * q, s.z - a * q + b * c];
};
const note = () => {
  if (kept || tour || note.on) return;
  note.on = 1;
  setTimeout(() => ui.toast(_('이 브라우저는 저장이 막혀 있어요. 창을 닫으면 기록이 사라져요'), 5200), 2200);
};
G.start = () => {
  snd.init();
  bgm.start();
  note();
  city.setLit(G.save.done);
  const b = city.L.busanstation,
    at = Math.hypot(b.x - P.p.x, b.z - P.p.z) < 9;
  if (at) spawn(...plaza(-0.6, 6.1), b.rot);
  else spawn(P.p.x, P.p.z, 'auto');
  G.mode = 'play';
  V.d = 7.4;
  V.pitch = 0.27;
  document.body.classList.add('play');
  pickTarget();
};
// 지도를 건너뛰고 첫 화면에서 골목으로 바로 들어간다
G.quick = async id => {
  if (G.lock) return;
  snd.init();
  bgm.start();
  note();
  G.q1 = !relay && !G.save.seen;
  G.save.seen = 1;
  if (relay) relay.n++;
  G.store();
  await G.enter(id, () => {
    if (alley) leave(false);
    ui.begin();
    G.mode = 'play';
    document.body.classList.add('play');
  });
  if (ui.open == 'talk') G.q0 = 1;
  else ui.hello('alley');
  if (tour && alley?.D.id == id) G.night();
};
// 동네 일만 바로 하기. 골목에 들어가는 동안 가게 앞에 무대를 차려 둔다
G.gig = async id => {
  if (G.lock || relay) return;
  snd.init();
  bgm.start();
  note();
  if (alley?.D.id == id) {
    G.lock = true;
    await G.fade(async () => {
      ui.begin();
      alley.quest.gig(alley.jobAt);
    }, 280);
    G.lock = false;
    return;
  }
  G.q1 = G.q1 || !G.save.seen;
  G.save.seen = 1;
  G.store();
  await G.enter(
    id,
    () => {
      if (alley) leave(false);
      ui.begin();
      G.mode = 'play';
      document.body.classList.add('play');
    },
    1,
  );
};
// 일을 마치고 그 골목을 걸어 본다
G.stroll = quit => {
  const a = alley,
    Q = a?.quest,
    q = Q?.q;
  if (!q || G.lock) return;
  G.lock = true;
  G.fade(() => {
    ui.begin();
    Q.q = null;
    Q.go = null;
    Q.jobOut(q);
    prog();
  }, 280).then(() => {
    G.lock = false;
    if (alley != a) return;
    if (quit) return ui.pick('job');
    if (!G.save.done[a.D.id] && !a.hi) {
      a.hi = 1;
      ui.talk(
        _('골목지기'),
        [
          _('일 솜씨가 좋다고 벌써 소문이 났습니더.'),
          _('이 골목에는 불 꺼진 집이 아직 많아예. 왼쪽 위 쪽지에 적힌 집만 더 도와주면 골목이 싹 환해집니더.'),
        ],
        null,
        { who: 'host', then: () => ui.hello('alley') },
      );
    }
  });
};
G.fade = async (fn, ms = 350) => {
  const f = document.getElementById('fade');
  f.classList.add('on');
  await new Promise(r => setTimeout(r, ms));
  await fn();
  await new Promise(r => setTimeout(r, 80));
  f.classList.remove('on');
};
G.goStation = async (s, from) => {
  G.lock = true;
  snd.train();
  await ui.ride(s, from);
  await G.fade(async () => {
    if (alley) leave(false);
    spawn(...land(s, 1.9));
  }, 200);
  G.lock = false;
  ui.toast(_('{s}에 내렸어요', { s: stn(s) }));
};
// 도착할 자리와 볼 방향. 등 뒤가 트이고, 찾아온 곳이 앞이나 옆에 보이는 자리를 고른다
const land = (s, r0) => {
  let b = [s.x, s.z + r0, 0],
    bs = -9;
  for (const r of [r0, r0 + 0.6, r0 + 1.3, r0 + 2.2, r0 + 3.4])
    for (let i = 0; i < 16; i++) {
      const a = i * 0.3927,
        x = s.x + Math.cos(a) * r,
        z = s.z + Math.sin(a) * r,
        y = city.T(x, z);
      if (y < 0.4 || city.inBox(x, z, 0.55)) continue;
      const rd = city.road(x, z, 0.1) ? 0.35 : 0;
      for (let j = 0; j < 12; j++) {
        const w = j * 0.5236,
          sx = Math.sin(w),
          sz = Math.cos(w),
          d = (sx * (s.x - x) + sz * (s.z - z)) / r;
        c0.set(x, y + 1.4, z);
        c1.set(x - sx * 7.2, y + 3.5, z - sz * 7.2);
        let v = city.clear(c0, c1) * 1.6 - rd - r * 0.03 + (d < -0.45 ? -1 : d > 0.25 ? 0.3 : 0);
        if (v < bs) continue;
        c1.set(x + sx * 14, y + 2.4, z + sz * 14);
        v += city.clear(c0, c1) * 0.7;
        if (v > bs) {
          bs = v;
          b = [x, z, w];
        }
      }
    }
  return b;
};
G.goSpot = async s => {
  G.lock = true;
  await G.fade(async () => {
    if (alley) leave(false);
    spawn(...land(s, 2.3));
  });
  G.lock = false;
};
function pickTarget() {
  const c = COURSES.find(c => c.id == G.save.course);
  let b = null,
    bd = 1e9;
  const at = alley ? alley.meta : P.p;
  if (c)
    for (const i of c.s) {
      if (doneId(i)) continue;
      const s = G.byId[i];
      if (!s) continue;
      const d = Math.hypot(s.x - at.x, s.z - at.z);
      if (d < bd) {
        bd = d;
        b = s;
      }
    }
  G.target = b;
  ui?.course();
}
const doneId = (G.doneId = i => (typeof i == 'string' ? !!G.save.done[i] : !!G.save.stamps[i]));
G.pickTarget = pickTarget;
G.enter = async (id, pre, gig) => {
  if (G.lock) return;
  G.lock = true;
  snd.click();
  let go = 0;
  const D = await load(`data/alley/${id}.json`);
  await G.fade(async () => {
    pre?.();
    alley = G.alley = new Alley(D, opt, G.hs?.id == id ? { ...G.hs, jb: JOBS[id].shop } : null);
    alley.folk.cam = cam.position;
    alley.meta = G.byId[id];
    aenv = new Env(alley.scene, opt, D.th);
    if (alley.sea) {
      mir?.off();
      alley.seaM = city.seaMat.clone();
      alley.seaM.uniforms.uLA.value = city.D.alleys.map(() => new THREE.Vector3());
      alley.seaM.uniforms.uLB.value = 0;
      alley.seaM.uniforms.uFl.value = new THREE.Color(0, 0, 0);
      alley.seaM.uniforms.uT = U.time;
      alley.seaM.uniforms.uH.value = city.seaMat.uniforms.uH.value;
      alley.seaM.uniforms.uB.value = new THREE.Vector4(1e5, 1e5, 1, 1);
      alley.seaM.uniforms.uDk.value = 0.42;
      const g = new THREE.PlaneGeometry(4000, 4000);
      g.rotateX(-Math.PI / 2);
      const o = new THREE.Mesh(g, alley.seaM);
      o.position.y = alley.water + 0.4;
      alley.scene.add(o);
    }
    G.world = alley;
    alley.scene.add(me.g);
    me.g.scale.setScalar(1.7);
    gull.g.visible = false;
    const L = G.save.lit[id] || (G.save.lit[id] = []);
    for (const s of alley.slots)
      if (L.includes(s.n + '|' + s.ad)) {
        s.on = true;
        s.shown = 1;
        alley.setLit(s, 1);
      }
    if (G.save.done[id]) alley.finale();
    {
      const N = alley.folk.nav,
        F = N.field(N.near(...D.spawn)).D;
      alley.need = clamp(Math.floor(alley.slots.filter(s => s.nd >= 0 && F[s.nd] < 1e8).length * 0.8), 3, 8);
    }
    alley.pets(G.save.cats[id] || []);
    {
      const E = alley.night();
      if (G.save.done[id]) E.open();
      E.g.visible = true;
      alley.veil(1);
      R.compile(alley.scene, cam);
      alley.veil(0);
      R.compile(alley.scene, cam);
      E.g.visible = false;
    }
    errands();
    prog();
    const d = alley.dir;
    spawn(D.spawn[0], D.spawn[1], Math.atan2(d[0], d[1]));
    V.d = 6.2;
    V.pitch = Math.max(
      0.2 -
        clamp(
          Math.atan((alley.T(D.spawn[0] + d[0] * 16, D.spawn[1] + d[1] * 16) - alley.T(...D.spawn)) / 16) * 0.8,
          0,
          0.32,
        ),
      steep(...D.spawn, d, 6.2),
    );
    go = G.noWalk || gig ? 0 : walkIn(!G.save.done[id] && !L.length);
    ui.alley(true);
    alley.folk.words = words;
    alley.slots
      .filter(s => s.on)
      .slice(0, opt.hi ? 6 : 3)
      .forEach(s => alley.folk.guests(s, 1, { x: s.fx, z: s.fz }));
    if (gig) alley.quest.gig(alley.jobAt);
  }, 380);
  G.lock = false;
  if (gig) return;
  if (go) {
    await go;
    if (alley?.D.id != id) return;
  }
  if (!G.save.done[id] && !G.save.lit[id].length) {
    if ((go && (await new Promise(r => (hail = { t: 0, r })))) || alley?.D.id != id) return;
    const H = alley.hs && !over(alley.hs) && alley.slots.some(s => s.hs) ? alley.hs : null;
    const ft = today(G.save.foot[id]);
    ui.talk(
      _('골목지기'),
      [
        H
          ? '어서 오이소. {n} 준비가 한창입니더. 간판에 청사초롱 단 집이 함께하는 집이라예.'
          : ft
            ? '진짜로 여까지 와 주셨네예! 발로 찾아온 손님이 제일 반갑습니더.'
            : '어서 오이소. ' + HOST[id],
        ft
          ? '눈앞에 걸린 간판을 폰 속에서도 함 찾아보이소. 불 꺼진 사정하고 부탁은 지어낸 이야기고예.'
          : '간판은 다 {gu}에 진짜로 있는 가게 이름입니더. 불 꺼진 사정하고 부탁은 지어낸 이야기고예.',
        '세 집이 일손이 모자란다 카니까 좀 도와주이소. 가다가 어두운 집이 보이면 불도 켜 주고예.',
      ].map(t => (t.startsWith('어서') && !H ? _('어서 오이소. ') + _(HOST[id]) : _(t, { gu: gu(D.gu), n: H?.n }))),
      null,
      {
        who: 'host',
        then: () => {
          if (G.q0) {
            G.q0 = 0;
            ui.hello('alley');
          }
        },
      },
    );
  }
};
// 카메라가 등 뒤 비탈에 묻히지 않는 각도
const steep = (x, z, d, l) =>
  Math.asin(clamp((alley.T(x - d[0] * l, z - d[1] * l) - alley.T(x, z) - 0.35) / l, -1, 0.62));
// 골목에 들어설 때는 문 밖에서 걸어 들어온다. 움직이면 바로 넘겨주고, 다른 키를 누르면 안까지 건너뛴다.
// 골목지기는 가까이 왔을 때나 한참 서성일 때 말을 건다
let wk = null,
  hail = null;
function walkIn(first) {
  const A = alley,
    [gx, , gz] = A.gate,
    u = A.gu,
    sp = A.D.spawn;
  let o = 1.7;
  while (o > -1 && A.hit(gx - u[0] * o, gz - u[1] * o)) o -= 0.3;
  const x = gx - u[0] * o,
    z = gz - u[1] * o,
    l = Math.hypot(sp[0] - x, sp[1] - z),
    v = clamp(l / (first ? 3.1 : 2.4), 2.2, 4.4),
    b = [V.pitch, V.d];
  spawn(x, z, Math.atan2(u[0], u[1]));
  V.d = 8.4;
  V.pitch = Math.max(0.06, steep(x, z, u, 8.4) + 0.06);
  V.up = 0.9;
  wk = { t: 0, k: 0, v, T: l / v + 0.6, a: [V.pitch, V.d], b, L: [[gx + u[0] * 0.8, gz + u[1] * 0.8], [...sp]] };
  document.body.classList.add('cine', 'now');
  cine = true;
  setTimeout(() => document.body.classList.remove('now'), 260);
  if (first)
    ui.cap(
      A.hs
        ? { n: A.hs.n, d: [nm(A.meta), when(A.hs)].filter(Boolean).join(' · ') }
        : { n: nm(A.meta), d: GATE[A.D.id] },
    );
  return new Promise(r => (wk.r = r));
}
const walkEnd = skip => {
  if (!wk || wk.o) return;
  wk.o = 1;
  ui.cap();
  const r = wk.r;
  if (!skip) return r();
  const b = wk.b,
    d = alley.dir;
  G.lock = true;
  G.fade(async () => {
    if (!alley) return;
    spawn(...alley.D.spawn, Math.atan2(d[0], d[1]));
    [V.pitch, V.d] = b;
    V.up = 0;
    wk = null;
  }, 140).then(() => {
    G.lock = false;
    r();
  });
};
const words = p => {
  const a = alley,
    L = a.slots.filter(s => s.on && Math.hypot(s.x - P.p.x, s.z - P.p.z) < 45),
    A = p.st == 'stay' && p.s ? LINE : a.fin || (L.length > 2 && Math.random() < 0.7) ? LIT : DIM;
  let t = A[(Math.random() * A.length) | 0];
  if (t.includes('{s}')) {
    if (!L.length) return _(LIT[0]);
    t = _(t, { s: nm(L[(Math.random() * L.length) | 0]) });
  } else t = _(t);
  return t;
};
// 카메라가 벽에 안 끼는 가게인지
const roomy = s =>
  s.rm ??
  (s.rm =
    (c0.set(s.fx, s.y + 1.55, s.fz),
    [0, 0.35, -0.35].filter(
      o => alley.clear(c0, c1.set(s.fx + Math.sin(s.a + o) * 4.6, s.y + 2.5, s.fz + Math.cos(s.a + o) * 4.6)) > 0.85,
    ).length > 1));
function errands() {
  const a = alley,
    sp = a.D.spawn,
    g = {};
  a.err = [];
  a.jb = null;
  const N = a.folk.nav,
    { D: F, P: FP } = N.field(N.near(...sp)),
    dd = s => (s.nd < 0 ? 1e9 : F[s.nd]),
    S9 = a.slots.filter(s => dd(s) > 14 && dd(s) < 1e8),
    SA = S9.filter(s => !s.bk && roomy(s)),
    S0 = SA.length >= 6 ? SA : S9,
    S1 = S0.filter(s => dd(s) < 115),
    // 행사로 들어왔으면 함께하는 집에서 고른다. 세 집이 안 되면 있는 집부터 넣고 나머지는 이웃집으로 채운다
    H = a.hs ? [S1, SA, S9].map(L => L.filter(s => s.hs)).find((L, i) => L.length > 2 || i > 1) : [],
    S = H.length > 2 ? H : S1.length >= 6 ? S1 : S0.sort((a, b) => dd(a) - dd(b)).slice(0, 6),
    pick = k => {
      const L = S.filter(s => k.includes(s.k) && !a.err.includes(s));
      if (!L.length) return;
      const f = L.filter(s => !s.on),
        M = (f.length ? f : L).slice(0, 26);
      a.err.push(M[(Math.random() * M.length) | 0]);
    };
  // 그 동네 일을 맡길 가게를 맨 앞에 둔다. 이름으로 찾고, 없으면 같은 업종 가운데 앞이 트인 집을 고른다
  const K = JOBS[a.D.id],
    can = s => s.nd >= 0 && dd(s) < 1e8,
    j =
      a.jobAt ||
      (a.jobAt =
        K.shop.map(n => a.slots.find(s => s.n == n && can(s))).find(Boolean) ||
        S9.filter(s => can(s) && K.re.test(s.s) && roomy(s)).sort((p, q) => dd(p) - dd(q))[0]);
  if (j && !j.on && (H.length < 3 || j.hs)) {
    a.jb = j;
    a.err.push(j);
  }
  if (H.length < 3) for (const s of H) if (!s.on && !a.err.includes(s) && a.err.length < 3) a.err.push(s);
  if (a.err.length < 3) pick(['food']);
  const fs = S.filter(s => FISH.test(s.s) && !s.on && !a.err.includes(s)),
    fx = fs.length && Math.random() < 0.65;
  if (a.err.length < (fx ? 2 : 3)) pick(['cafe']);
  if (fx && a.err.length < 3) a.err.push(fs[(Math.random() * fs.length) | 0]);
  else if (a.err.length < 3) pick(['shop', 'craft']);
  while (a.err.length < 3) {
    const n = a.err.length;
    pick(['food', 'cafe', 'shop', 'craft']);
    if (a.err.length == n) break;
  }
  // 동네 일을 맡길 집이 멀면 가까운 부탁부터 하면서 걸어가게 뒤로 돌린다
  if (a.jb && dd(a.jb) > 70 && a.err.length > 1) a.err.push(a.err.splice(a.err.indexOf(a.jb), 1)[0]);
  {
    // 들어서자마자 뒤돌아 가지 않게, 걸어 들어온 쪽 앞에 있는 집을 첫 부탁으로 둔다
    const fr = s => {
        let i = s.nd,
          k = i;
        while (i >= 0 && F[i] > 7) {
          k = i;
          i = FP[i];
        }
        const q = k >= 0 && F[k] > 7 ? N.n[k] : { x: s.fx, z: s.fz };
        return (q.x - sp[0]) * a.dir[0] + (q.z - sp[1]) * a.dir[1] > 0;
      },
      near = L => L.sort((p, q) => dd(p) - dd(q));
    if (a.err[0] && !fr(a.err[0])) {
      let f = near(a.err.filter(s => !s.on && fr(s)))[0];
      if (!f) {
        const c = near(S.filter(s => !s.on && !a.err.includes(s) && fr(s))).slice(0, 6),
          k = a.err.findLastIndex(s => s != a.jb && !s.on && (H.length > 2 || !s.hs));
        if (c.length && k >= 0) {
          f = c[(Math.random() * c.length) | 0];
          a.err[k] = f;
        }
      }
      if (f) {
        a.err.splice(a.err.indexOf(f), 1);
        a.err.unshift(f);
      }
    }
  }
  a.sel = a.err.find(s => !s.on) || null;
  a.quest?.drop();
  a.quest = a.quest || new Quest(G, a);
  a.folk.unkeep(a.err);
  a.quest.plan(a.err.filter(s => !s.on));
}
G.reroll = () => {
  errands();
  prog();
};
G.prog = () => alley && prog();
G.tgt = () => (alley ? alley.quest?.go || (tour ? null : alley.sel) : G.target);
// 불 켠 집과 다녀간 손님을 적어 둔다
G.keep = (s, n) => {
  const id = alley.D.id,
    L = G.save.lit[id],
    k = s.n + '|' + s.ad;
  if (!L.includes(k)) L.push(k);
  G.save.cust[id] = (G.save.cust[id] || 0) + n;
  G.store();
};
G.guests = () => Object.values(G.save.cust).reduce((a, b) => a + b, 0);
G.people = () => (relay ? new Set(Object.values(relay.done).map(d => d.v)).size : 1);
function prog() {
  const a = alley,
    l = a.slots.filter(s => s.on).length,
    e = a.err.filter(s => s.on).length;
  a.nLit = l;
  a.nErr = e;
  const d = G.save.done[a.D.id];
  a.progress(d ? 1 : clamp((l / a.need) * 0.6 + (e / a.err.length) * 0.3, 0, 0.9));
  if (!a.sel || a.sel.on) a.sel = a.err.find(s => !s.on) || null;
  ui.errand();
  if (!d && l >= a.need && e >= a.err.length) {
    G.save.done[a.D.id] = Date.now();
    G.store();
    a.progress(1);
    a.finale(P.p);
    snd.done();
    bgm.set(1);
    fin = 4.6;
    V.to = null;
    crane = rise();
    finY = crane ? crane.y : view();
    setTimeout(() => {
      if (alley == a) G.night(true);
    }, 3900);
  }
  bgm.set(d ? 1 : clamp((l / a.need) * 0.55 + (e / a.err.length) * 0.4, 0, 0.92));
}
// 밤 장면. 처음 밝힌 날은 장면이 끝나면 완성 카드가 뜨고, 그다음부터는 가까이 가서 다시 볼 수 있다
let sw = null;
const swf = new THREE.Vector3();
G.night = async first => {
  const a = alley,
    E = a?.ev;
  if (!E || sw) return;
  G.lock = true;
  await G.fade(async () => {
    if (alley != a) return;
    crane = null;
    fin = 0;
    E.open();
    E.from?.(P.p);
    E.show = 0.001;
    swf.set(E.c[0], a.ground(E.c[0], E.c[1]), E.c[1]);
    sw = { a, E, first, t: 0, T: (E.N.T || 6) + 0.5 };
    // 장면이 끝나면 그 자리에 서 있게 미리 옮겨 둔다. 카메라 방향도 장면 끝과 맞춘다
    const o = E.goal || E.outs?.[0];
    if (o) {
      P.p.set(o[0], a.ground(o[0], o[1]), o[1]);
      P.v.set(0, 0, 0);
      P.st = 'idle';
      P.ground = true;
      P.emote = '';
      P.yaw = o[2];
      const c = E.cam(E.N.T || 6, cam.aspect)[0];
      V.yaw = Math.atan2(c.x - o[0], c.z - o[1]);
      V.pitch = 0.2;
      V.d = 5.4;
      V.to = null;
    }
    a.folk.far = E.N.fw ?? 5.5;
    a.folk.sg = E.c;
    a.folk.sr = E.N.sr || 5.2;
    ui.cap(E.N);
    a.nt = 1;
  }, 240);
  G.lock = false;
};
G.nightOut = () => {
  if (!sw || sw.out) return;
  sw.out = 1;
  const f = sw.first;
  ui.cap();
  G.fade(async () => {
    if (sw) {
      sw.E.show = 0;
      sw.a.folk.far = 0;
    }
    sw = null;
    V.t.copy(P.p);
  }, 240).then(() => {
    if (f && !G.save.fin && G.D.alleys.every(a => G.save.done[a.id])) setTimeout(G.grand, 700);
  });
};
// 열두 골목을 다 밝힌 날의 마지막 장면. 수첩에서 다시 볼 수 있다
let gr = null;
G.gr = () => gr;
G.grand = async () => {
  if (gr) return;
  for (let i = 0; i < 60 && (G.lock || sw); i++) await new Promise(r => setTimeout(r, 100));
  G.lock = true;
  await G.fade(async () => {
    if (ui.open) ui.close();
    const at = alley?.meta;
    if (alley) leave(false);
    gr = new Grand(G, cam);
    gr.back = !G.save.fin ? 'sea' : at;
    R.shadowMap.autoUpdate = false;
    me.g.visible = gull.g.visible = false;
    bgm.set(1);
    ui.cap({
      n: '열두 골목의 밤',
      d: relay ? '한 사람이 한 골목씩, 밝힌 순서대로 불이 켜져요.' : '직접 밝힌 순서대로 골목마다 불이 켜져요.',
    });
  }, 420);
  G.lock = false;
};
// 처음 본 날은 광안리 모래밭에서 다리를 바라보며 끝난다. 다시 본 것이면 있던 자리로 돌아간다
const seaside = () => {
  const w = city.gwangan,
    s = G.D.spots.find(s => s.n == '광안리 해수욕장');
  if (!w || !s) return;
  let b = null,
    bs = 1e9;
  for (let r = 3; r < 13; r += 0.7)
    for (let i = 0; i < 20; i++) {
      const x = s.x + Math.cos(i * 0.314) * r,
        z = s.z + Math.sin(i * 0.314) * r,
        t = city.T(x, z);
      if (t < 0.42 || t > 1.5 || city.inBox(x, z, 0.8)) continue;
      let f = 0;
      for (const k of [2, 4, 7])
        if (
          city.T(lerp(x, w.x, k / 52), lerp(z, w.z, k / 52)) > t + 0.4 ||
          city.inBox(lerp(x, w.x, k / 52), lerp(z, w.z, k / 52), 0.5)
        )
          f = 1;
      let bk = 0;
      for (const k of [3, 6, 8.5]) if (city.inBox(x - ((w.x - x) / 52) * k, z - ((w.z - z) / 52) * k, 0.4)) bk += 1;
      const q = t + f * 9 + bk * 1.2 + r * 0.06;
      if (q < bs) {
        bs = q;
        b = [x, z];
      }
    }
  if (!b) return;
  const y = Math.atan2(w.x - b[0], w.z - b[1]);
  spawn(b[0], b[1], y);
  V.d = 6.4;
  V.pitch = 0.27;
  V.yaw = y + Math.PI + 0.16;
  V.free = 3;
};
G.seaside = seaside;
G.grandOut = () => {
  if (!gr || gr.out) return;
  gr.out = 1;
  if (relay) return G.next();
  G.fade(async () => {
    const bk = gr.back;
    gr.end();
    gr = null;
    R.shadowMap.autoUpdate = true;
    me.g.visible = gull.g.visible = true;
    bgm.set(-1);
    city.setLit(G.save.done);
    if (G.flow) G.tod = 20.4;
    if (bk == 'sea') seaside();
    else if (bk) {
      spawn(bk.x, bk.z + 3.4, 'auto');
      V.d = 9;
      V.pitch = 0.3;
    }
    V.t.copy(P.p);
    pickTarget();
  }, 300);
};
const grTick = dt => {
  const q = gr;
  q.update(dt);
  if (!q.c2 && q.t > q.T1 + 0.4) {
    q.c2 = 1;
    ui.cap({
      n: '부산에 불이 다 들어왔어요',
      d: relay
        ? _('{p}명이 이어서 밝혔고, 손님 {n}명이 다녀갔어요.', { p: G.people(), n: G.guests() })
        : _('손님 {n}명이 골목을 다녀갔어요.', { n: G.guests() }),
    });
  }
  if (q.card) {
    if (q.rdy && !q.out && !ui.open) G.grandOut();
    return;
  }
  if (q.t > q.T) {
    q.card = 1;
    ui.cap();
    G.save.fin = G.save.fin || Date.now();
    G.store();
    ui.grand()
      .catch(e => console.error(e))
      .then(() => (q.rdy = 1));
  }
};
const swTick = dt => {
  const q = sw;
  if (q.E.K) swf.copy(q.E.K.position);
  if (!dt) return;
  q.t += dt;
  if (!q.sn && q.t > q.T * (q.E.N.q || 0.62)) q.sn = 1;
  if (q.card && !q.out && !ui.open) return G.nightOut();
  if (q.t < q.T || q.card || q.out) return;
  if (!q.first) return G.nightOut();
  q.card = 1;
  ui.cap();
  ui.golmokDone(q.a);
};
const skip = () => {
  if (sw && !sw.card && sw.t > 0.8) sw.t = sw.T;
  if (gr && !gr.card && gr.t > 1.2) {
    gr.n = 12;
    gr.t = gr.T;
  }
};
addEventListener('keydown', skip);
addEventListener('pointerdown', skip);
G.sw = () => sw;
function leave(sp = true) {
  if (!alley) return;
  walkEnd();
  wk = null;
  V.up = 0;
  if (ui.open == 'talk') ui.tkEnd();
  const m = alley.meta;
  alley.quest?.drop();
  bgm.set(-1);
  snd.room(0);
  city.scene.add(me.g);
  me.g.scale.setScalar(1.4);
  gull.g.visible = true;
  const a = alley;
  a.ev?.au.stop();
  alley = G.alley = null;
  G.world = city;
  city.setLit(G.save.done);
  ui.alley(false);
  if (sp) spawn(...land(m, 3.2));
  a.dispose();
  V.d = 9;
  V.pitch = 0.3;
  pickTarget();
  if (G.q1 && sp) {
    G.q1 = 0;
    setTimeout(() => {
      if (!alley && !gr && !ui.open) ui.hello('out');
    }, 900);
  }
}
G.leave = async () => {
  if (G.lock) return;
  G.lock = true;
  await G.fade(async () => leave());
  G.lock = false;
};
// 할 수 있는 일 찾기
let act = null;
G.act = () => act;
function find() {
  const p = P.p;
  if (G.mode != 'play' || G.lock || ui.open || sw || gr || G.job?.me) return null;
  let b = null,
    bd = 1e9;
  const t = (d, r, o) => {
    if (d < r && d < bd) {
      bd = d;
      b = o;
    }
  };
  if (!alley) {
    if (P.st == 'glide') return null;
    for (const s of G.D.spots)
      t(Math.hypot(s.x - p.x, s.z - p.z), s == G.target ? 4.2 : 2.7, {
        k: 'spot',
        s,
        l: G.save.stamps[s.id] ? '다시 보기' : '도장 찍기',
        n: s.n,
      });
    for (const s of G.D.alleys)
      t(Math.hypot(s.x - p.x, s.z - p.z) * 0.8, 2.9, { k: 'alley', s, l: '골목으로 들어가기', n: s.n });
    for (const s of city.st) t(Math.hypot(s.x - p.x, s.z - p.z), 2.3, { k: 'st', s, l: '지하철 타기', n: s.n + '역' });
  } else {
    const Q = alley.quest,
      qa = Q?.acts(t, p);
    if (!qa) {
      const f = [Math.sin(P.yaw), Math.cos(P.yaw)];
      for (const s of alley.slots) {
        const d = Math.hypot(s.fx - p.x, s.fz - p.z);
        if (d < 2.5 && Math.abs(s.y - p.y) < 3)
          t(d - (f[0] * (s.x - p.x) + f[1] * (s.z - p.z)) * 0.25, 2.5, {
            k: 'shop',
            s,
            l: s.on ? '가게 보기' : alley.err.includes(s) && s.qt ? '부탁 듣기' : s.shown ? '가게 보기' : '불 켜기',
            n: s.n,
          });
      }
    }
    if (!qa)
      for (const c of alley.cats.L)
        if (c.st != 'run' && c.st != 'pet')
          t(Math.hypot(c.x - p.x, c.z - p.z) * 0.7, 1.5, { k: 'cat', c, l: '쓰다듬기', n: c.met ? _(c.n) : '' });
    const h = alley.host.g.position,
      g = alley.gate;
    if (!qa) t(Math.hypot(h.x - p.x, h.z - p.z) + 0.3, 2.4, { k: 'host', l: '골목지기와 이야기', n: '' });
    const E = alley.ev;
    if (!qa && E?.on)
      for (const o of E.outs || [E.c])
        t(Math.hypot(o[0] - p.x, o[1] - p.z) + 0.35, 2.7, { k: 'night', l: E.N.l, n: _(E.N.n) });
    t(Math.hypot(g[0] - p.x, g[2] - p.z), 2.4, { k: 'out', l: '부산 지도로 나가기', n: '' });
  }
  return b;
}
G.place = place;
G.doAct = () => {
  if (wk && !wk.o) return walkEnd(1);
  if (!act) return;
  const a = act;
  if (ui.hp) ui.hp.act = 1;
  if (a.k == 'spot') {
    const n = !G.save.stamps[a.s.id];
    G.place(a.s, n ? 0.45 : 0.08);
    if (n) {
      G.save.stamps[a.s.id] = Date.now();
      G.store();
      city.setStamps(G.save.stamps);
      snd.stamp();
      setTimeout(() => {
        if (show.on) {
          P.emote = 'pose';
          city.sp3.hop(a.s.id);
        }
      }, 620);
      setTimeout(() => {
        if (P.emote == 'pose') P.emote = '';
      }, 2700);
    }
    pickTarget();
    show.go(a.s, ui.spot(a.s, n, 1));
  } else if (a.k == 'alley') G.enter(a.s.id);
  else if (a.k == 'st') ui.map('metro', a.s);
  else if (a.k == 'out') G.leave();
  else if (a.k == 'q') alley.quest.act(a);
  else if (a.k == 'cat') pet(a.c);
  else if (a.k == 'night') G.night();
  else if (a.k == 'host') {
    const l = alley;
    duo(l.host.g.position);
    ui.talk(
      _('골목지기'),
      G.save.done[l.D.id]
        ? today(G.save.foot[l.D.id])
          ? [
              _('진짜로 와 보니 어떻습니꺼? 폰 속보다 훨씬 낫지예? 냄새도 나고예.'),
              _('수첩에 담은 집이 바로 코앞입니더. 길 찾기는 수첩에 있습니더.'),
            ]
          : [_('골목이 훤하네예. 덕분입니더.'), _('수첩에 담은 집은 진짜로 함 들러 보이소. 길 찾기는 수첩에 있습니더.')]
        : [
            l.sel
              ? _('{s}, 아직 몬 찾았지예? 왼쪽 위 화살표를 따라가면 됩니더.', { s: nm(l.sel) })
              : _('부탁은 다 들어줬네예. {n}곳만 더 불 켜 주면 됩니더.', { n: Math.max(0, l.need - l.nLit) }),
          ],
      { k: _('다른 부탁 받기'), f: () => G.reroll() },
      { who: 'host' },
    );
  } else if (a.k == 'shop') {
    const s = a.s;
    if (!s.on && alley.err.includes(s) && s.qt) return alley.quest.ask(s);
    if (!s.on && !s.shown) {
      alley.light(s);
      snd.lamp();
      G.keep(s, 1);
      alley.folk.guests(s, 1);
      prog();
    }
    ui.shop(s);
  }
};
// 둘이 나란히 보이게 옆으로 돌아간다
const side = (o, d = 3.5) => {
  const p = P.p,
    a = Math.atan2(o.x - p.x, o.z - p.z);
  c0.set((p.x + o.x) / 2, p.y + 0.9, (p.z + o.z) / 2);
  let b = 0,
    y = V.yaw;
  for (const s of [1.35, -1.35, 1.9, -1.9, 0.9, -0.9]) {
    const t = a + s;
    c1.set(c0.x + Math.sin(t) * 3.4, c0.y + 0.9, c0.z + Math.cos(t) * 3.4);
    const k = alley.clear(c0, c1) - Math.abs(angd(V.yaw, t)) * 0.12;
    if (k > b) {
      b = k;
      y = t;
    }
  }
  V.to = { yaw: y, pitch: 0.2, d, t: 2.6, b: [V.pitch, V.d] };
  V.free = 3.4;
};
G.side = side;
// far는 골목지기 첫인사. 골목이 보이게 거의 뒤에서 본다
// 말하는 동안 두 사람과 간판이 한 화면에 들어오게 비스듬히 뒤에서 본다. 말이 끝나면 보던 쪽으로 돌아온다. 너무 붙어 있으면 한 발 물러선다
const duo = (o, s0, far) => {
  const p = P.p,
    dx = o.x - p.x,
    dz = o.z - p.z,
    l = Math.hypot(dx, dz);
  if (!alley || l > 3.6 || l < 0.05) return;
  const a = Math.atan2(dx, dz),
    q = Math.max(l, 1.5);
  P.yaw = a;
  P.emote = '';
  let x = p.x,
    z = p.z;
  if (l < q - 0.05) {
    x = o.x - Math.sin(a) * q;
    z = o.z - Math.cos(a) * q;
    if (alley.hit(x, z) || Math.abs(alley.ground(x, z) - p.y) > 0.5) {
      x = p.x;
      z = p.z;
    } else P.sl = [x, z, 0.8];
  }
  const mx = (x + o.x) / 2,
    mz = (z + o.z) / 2,
    d = far ? 5.4 : (cam.aspect < 0.8 ? 4.7 : 4.3) + (q - 1.5) * 0.9,
    B0 = far ? 2.7 : 2.3;
  let b = -9,
    y = V.yaw;
  c0.set(mx, p.y + 1.15, mz);
  // 옆 가게 차양이나 밤 장면 구조물(168계단 레일 따위)이 눈앞을 막는 쪽은 피하고, 다 막혔으면 조금 위에서 내려다본다
  const L = alley.slots.filter(s => s.aw && Math.hypot(s.x - mx, s.z - mz) < 9),
    E = alley.ev?.g,
    rc = E?.visible && new THREE.Raycaster(),
    shade = () => {
      if (alley.E?.block(c0, c1)) return 0.9;
      if (rc) {
        const r = c1.clone().sub(c0);
        rc.far = r.length();
        rc.set(c0, r.normalize());
        if (rc.intersectObject(E, true).some(h => !h.object.material.transparent)) return 0.9;
      }
      for (let i = 1; i <= 10; i++) {
        const k = i / 10,
          X = lerp(c0.x, c1.x, k),
          Y = lerp(c0.y, c1.y, k),
          Z = lerp(c0.z, c1.z, k);
        for (const s of L) {
          const u = X - s.x,
            v = Z - s.z,
            S = Math.sin(s.a),
            C = Math.cos(s.a),
            n = u * S + v * C;
          if (n > -0.1 && n < 1.6 && Math.abs(u * C - v * S) < s.w / 2 + 0.35 && Y > s.y + 1.5 && Y < s.y + 2.8)
            return 0.8;
        }
      }
      return 0;
    };
  let pt = 0.16;
  for (const h of [0.16, 0.42])
    for (const s of [B0, -B0, B0 - 0.25, 0.25 - B0, B0 - 0.55, 0.55 - B0, B0 + 0.25, -B0 - 0.25]) {
      const t = a + s;
      c1.set(mx + Math.sin(t) * Math.cos(h) * d, c0.y + Math.sin(h) * d, mz + Math.cos(t) * Math.cos(h) * d);
      const k =
        alley.clear(c0, c1) * 1.5 -
        Math.abs(angd(V.yaw, t)) * 0.14 -
        Math.abs(Math.abs(s) - B0) * 0.3 -
        (s0 ? Math.abs(angd(s0.a, t)) * 0.16 : 0) -
        (h > 0.2 ? 0.35 : 0) -
        shade();
      if (k > b) {
        b = k;
        y = t;
        pt = h;
      }
    }
  V.to = { yaw: y, pitch: pt, d, t: 1e9, tk: 1, b: V.to?.b || [V.pitch, V.d, V.yaw] };
  V.m = [mx, mz];
  V.free = 2;
  alley.tk = o;
};
G.duo = duo;
const pet = c => {
  const o = c.c.g.position,
    p = P.p;
  const pa = Math.atan2(o.x - p.x, o.z - p.z),
    pd = Math.hypot(o.x - p.x, o.z - p.z);
  P.yaw = pa;
  if (pd < 1.02) {
    p.x = o.x - Math.sin(pa) * 1.02;
    p.z = o.z - Math.cos(pa) * 1.02;
    alley.collide(p, 0.35);
  }
  P.emote = 'pet';
  alley.cats.pet(c);
  side(o);
  snd.purr();
  if (c.met) return;
  c.met = true;
  const L = G.save.cats[alley.D.id] || (G.save.cats[alley.D.id] = []);
  L.push(c.i);
  G.store();
  setTimeout(() => snd.ok(2), 500);
  ui.toast(
    L.length >= 3
      ? _('{c}, 이 골목 고양이를 다 만났어요', { c: _(c.n) })
      : _('{c}{을} 만났어요. 이 골목 고양이 {n}/3', { c: _(c.n), 을: jo(c.n, '을', '를'), n: L.length }),
  );
};
G.catN = () => Object.values(G.save.cats).reduce((a, b) => a + b.length, 0);
G.item = s => {
  const D = alley?.D,
    o = { n: s.n, k: s.k, s: s.s, ad: s.ad, al: D ? D.n : s.al };
  if (D) {
    o.id = D.id;
    o.la = +(D.lat - s.fz / 110940).toFixed(5);
    o.ln = +(D.lon + s.fx / (111320 * Math.cos((D.lat * Math.PI) / 180))).toFixed(5);
  }
  return o;
};
G.cart = s => {
  const i = G.save.cart.findIndex(c => c.n == s.n && c.ad == s.ad);
  if (i >= 0) G.save.cart.splice(i, 1);
  else G.save.cart.push(G.item(s));
  G.store();
  snd.click();
  return i < 0;
};
// 입력
const shoot = () =>
  ui.photo(
    alley?.quest?.q?.k == 'photo' && Math.hypot(alley.quest.q.s.fx - P.p.x, alley.quest.q.s.fz - P.p.z) < 9
      ? alley.quest.q
      : null,
  );
let pad = null;
const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
addEventListener('keydown', e => {
  if (typing()) return;
  const k = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  if (G.job && G.mode == 'play' && !ui.open && ui.workKey(k, 1, e.repeat)) return;
  if (!e.repeat) {
    if (wk && !wk.o) {
      const m = /^(Key[WASD]|Arrow|Shift)/.test(k);
      walkEnd(!m);
      if (!m) return;
    }
    if (ui?.key(k)) return;
    if (G.mode == 'play' && !ui.open) {
      if (k == 'KeyE' || k == 'Enter') G.doAct();
      if (k == 'Space') jump();
      if (k == 'KeyM') ui.map();
      if (k == 'KeyB') ui.book();
      if (k == 'KeyP') shoot();
      if (k == 'Digit1') P.emote = P.emote == 'wave' ? '' : 'wave';
      if (k == 'Digit2') P.emote = P.emote == 'dance' ? '' : 'dance';
      if (k == 'KeyF' && act?.k == 'shop') ui.shop(act.s);
    }
  }
  key[k] = true;
});
addEventListener('keyup', e => {
  key[e.code] = false;
  ui?.workKey?.(e.code, 0);
});
addEventListener('blur', () => {
  for (const k in key) key[k] = false;
});
function jump() {
  if (P.st == 'glide') return;
  if (P.ground || P.st == 'swim') {
    P.v.y = alley ? 6.4 : 8.6;
    P.ground = false;
    P.air = 0;
    P.st = 'air';
    snd.jump();
  } else if (!alley && P.en > 0.02) {
    P.st = 'glide';
    P.v.y = Math.max(P.v.y, 2.5);
    snd.gull();
  }
}
G.jump = jump;
let pt = new Map(),
  pin = 0;
let tap = null;
cv.addEventListener('pointerdown', e => {
  walkEnd();
  if (G.job?.me) return;
  tap = [e.clientX, e.clientY];
  pt.set(e.pointerId, [e.clientX, e.clientY]);
  cv.setPointerCapture(e.pointerId);
  cv.classList.add('g');
  document.activeElement?.blur();
});
cv.addEventListener('pointermove', e => {
  const o = pt.get(e.pointerId);
  if (!o) return;
  if (pt.size == 2) {
    const [a, b] = [...pt.values()],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pin) V.d = clamp((V.d * pin) / d, 2.5, 40);
    pin = d;
  } else if (show.on) show.turn(e.clientX - o[0], e.clientY - o[1]);
  else {
    if (V.to?.tk && V.to.t <= 0) V.to = null;
    V.yaw -= (e.clientX - o[0]) * 0.0052;
    V.pitch = clamp(V.pitch + (e.clientY - o[1]) * 0.0042, -0.45, 1.35);
    V.free = 1.6;
  }
  pt.set(e.pointerId, [e.clientX, e.clientY]);
});
for (const n of ['pointerup', 'pointercancel'])
  cv.addEventListener(n, e => {
    if (show?.on && show.q.w > 0.9 && tap && n == 'pointerup' && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 6)
      ui.close();
    pt.delete(e.pointerId);
    pin = 0;
    cv.classList.remove('g');
  });
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    V.d = clamp(V.d * (1 + Math.sign(e.deltaY) * 0.1), 2.5, alley ? 16 : 42);
  },
  { passive: false },
);
let stepT = 0;
function move(dt) {
  if (G.job?.me) {
    const J = G.job,
      m = J.me;
    P.p.set(m.x, m.y, m.z);
    P.v.set(0, 0, 0);
    P.yaw = m.a;
    P.st = 'idle';
    P.ground = true;
    P.emote = '';
    me.J = J.J;
    me.g.position.copy(P.p);
    me.g.rotation.set(0, P.yaw, J.roll || 0, 'YXZ');
    me.anim(dt, J.st, J.sv || 0);
    return;
  }
  const w = G.world,
    a = !!alley,
    lk = G.lock || ui.open || G.mode != 'play' || sw || gr;
  let ix = 0,
    iy = 0;
  if (!lk) {
    ix = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + joy.x;
    iy = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) + joy.y;
  }
  const m = Math.min(1, Math.hypot(ix, iy));
  if (m > 0.05) walkEnd();
  const run = key.ShiftLeft || key.ShiftRight || P.run || (joy.on && m > 0.92);
  const top = P.st == 'glide' ? (run ? 34 : 23) : P.st == 'swim' ? 6 : a ? (run ? 8 : 4.4) : run ? 16 : 8.5;
  let mx = 0,
    mz = 0;
  if (m > 0.05) {
    P.emote = '';
    const y = V.yaw + Math.PI + Math.atan2(-ix, iy);
    P.yaw += angd(P.yaw, y) * Math.min(1, dt * (P.st == 'glide' ? 3.2 : 12));
    mx = Math.sin(P.yaw) * m;
    mz = Math.cos(P.yaw) * m;
    if (!V.free && Math.abs(ix) > 0.1) V.yaw -= ix * dt * (P.st == 'glide' ? 0.9 : 0.75);
  } else if (P.st == 'glide') {
    mx = Math.sin(P.yaw) * 0.55;
    mz = Math.cos(P.yaw) * 0.55;
  }
  if (wk && !wk.o && !G.lock) {
    const w = wk;
    if ((w.t += dt) > 0.6) {
      const q = w.L[0],
        dx = q[0] - P.p.x,
        dz = q[1] - P.p.z;
      if (Math.hypot(dx, dz) < 0.45) {
        w.L.shift();
        if (!w.L.length) walkEnd();
      }
      P.yaw +=
        angd(P.yaw, w.L.length > 1 || Math.hypot(dx, dz) > 1.6 ? Math.atan2(dx, dz) : Math.atan2(...alley.dir)) *
        Math.min(1, dt * 5);
      mx = (Math.sin(P.yaw) * w.v) / top;
      mz = (Math.cos(P.yaw) * w.v) / top;
      if (w.t > 9) walkEnd();
    }
  }
  const k = Math.min(1, dt * (P.ground ? 11 : P.st == 'glide' ? 2.6 : 4));
  P.v.x = lerp(P.v.x, mx * top, k);
  P.v.z = lerp(P.v.z, mz * top, k);
  if (P.sl) {
    const q = P.sl,
      dx = q[0] - P.p.x,
      dz = q[1] - P.p.z,
      l = Math.hypot(dx, dz);
    if (l < 0.03 || (q[2] -= dt) < 0 || m > 0.05) P.sl = null;
    else {
      const v = Math.min(2.4, l * 8);
      P.v.x = (dx / l) * v;
      P.v.z = (dz / l) * v;
    }
  }
  const p = P.p,
    ox = p.x,
    oz = p.z,
    n = Math.max(1, Math.ceil((Math.hypot(P.v.x, P.v.z) * dt) / 0.35));
  for (let i = 0; i < n; i++) {
    p.x += (P.v.x * dt) / n;
    p.z += (P.v.z * dt) / n;
    w.collide(p, a ? 0.36 : 0.32, p.y);
  }
  // 집 틈에 끼어 못 나가면 갈매기를 타라고 알려 준다
  if (
    !a &&
    U.night.value > 0.6 &&
    !G.save.pr.nl &&
    !gr &&
    !show.on &&
    !ui.open &&
    Object.keys(G.save.stamps).length > 1
  ) {
    G.save.pr.nl = 1;
    G.store();
    ui.toast(_('도장 찍은 곳에 불이 들어왔어요. 지도에서 골라 다시 가 봐요'));
  }
  if (!a) {
    P.jam =
      m > 0.5 && P.ground && Math.hypot(p.x - ox, p.z - oz) < dt * 1.2
        ? (P.jam || 0) + dt
        : Math.min(0, (P.jam || 0) + dt * 0.2);
    if (P.jam > 1.1) {
      let c = 0;
      for (let i = 0; i < 8; i++)
        for (const r of [0.9, 1.7])
          if (w.inBox(p.x + Math.cos(i * 0.7854) * r, p.z + Math.sin(i * 0.7854) * r, 0.3, p.y + 0.6)) {
            c++;
            break;
          }
      P.jam = c > 4 ? -4 : 0;
      if (c > 4)
        ui.toast(
          _(
            opt.mob
              ? '길이 막혔으면 점프 단추를 두 번 눌러 갈매기를 타요'
              : '길이 막혔으면 스페이스를 두 번 눌러 갈매기를 타요',
          ),
        );
    }
  }
  const up = P.ground ? (a ? 0.8 : 0.6) : 0.35,
    g = a ? w.ground(p.x, p.z) : w.ground(p.x, p.z, p.y, up),
    wl = a ? w.water + 0.4 : 0,
    deep = g < wl - 0.75;
  if (P.st == 'glide') {
    const cl = key.Space || G.up;
    if (cl && P.en > 0) {
      P.v.y = lerp(P.v.y, 7.5, dt * 4);
      P.en = Math.max(0, P.en - dt / 7);
    } else P.v.y = lerp(P.v.y, -2.1, dt * 2.2);
    p.y += P.v.y * dt;
    if (p.y > 95) p.y = 95;
    gull.flap = cl && P.en > 0 ? 1 : 0.15;
    if (p.y <= Math.max(g, wl - 0.4) + 0.02) {
      p.y = Math.max(g, wl - 0.5);
      P.st = deep ? 'swim' : 'idle';
      P.ground = !deep;
      P.v.y = 0;
      if (!deep) snd.step();
    }
  } else if (P.ground && !deep) {
    if (g < p.y - (a ? 1 : 0.75)) {
      P.ground = false;
      P.v.y = 0;
      P.air = 0;
    } else p.y = lerp(p.y, g, Math.min(1, dt * 22));
  } else if (deep && p.y <= wl - 0.5 + 0.05) {
    P.st = 'swim';
    P.ground = false;
    p.y = lerp(p.y, wl - 0.62 + Math.sin(U.time.value * 2) * 0.04, Math.min(1, dt * 8));
    P.v.y = 0;
  } else {
    P.v.y -= dt * (a ? 18 : 21);
    p.y += P.v.y * dt;
    P.air += dt;
    P.st = 'air';
    if (p.y <= g) {
      p.y = g;
      P.ground = true;
      P.v.y = 0;
      P.st = 'idle';
      snd.step();
    }
  }
  if (P.st == 'swim' && !deep && g > wl - 0.8) {
    P.st = 'idle';
    P.ground = true;
  }
  const sp = Math.hypot(p.x - ox, p.z - oz) / dt;
  if (P.ground) {
    P.st = sp > 0.6 ? 'move' : 'idle';
    P.en = Math.min(1, P.en + dt * 0.5);
    if (sp > 0.6) {
      stepT += dt * (run ? 3.6 : 2.4);
      if (stepT > 1) {
        stepT = 0;
        snd.step();
      }
    }
  }
  if (!a && G.mode == 'play') G.save.dist += sp * dt * 25;
  if (sw?.E.me) {
    me.anim(dt, sw.E.me.st);
    return;
  }
  if (G.mode == 'title') return;
  me.g.position.copy(p);
  me.g.rotation.y = P.yaw;
  const st = P.emote && P.st == 'idle' ? P.emote : P.st;
  me.anim(dt, G.pose || st, clamp(sp / (a ? 8 : 16), 0, 1));
}
const gv = new THREE.Vector3(),
  gx = new THREE.Vector3();
// 첫 화면: 갈매기에 매달린 내 캐릭터가 화면 옆에서 같이 난다. 화면은 왼쪽으로 흐르니 왼쪽 앞을 보고 난다
// 세로 화면에서는 제목 위 빈 하늘에 들어갈 만큼만 키운다
// 이어 밝히기 화면에서는 가로로 늘어선 얼굴 줄을 가리지 않게 하늘 쪽으로 올린다
let rt = 250,
  rq = 0;
function ride(dt) {
  const t = U.time.value,
    k = cam.aspect < 0.8,
    H = innerHeight;
  if ((rq -= dt) <= 0) {
    rq = 0.5;
    rt = document.querySelector('#title h1')?.getBoundingClientRect().top || rt;
  }
  const tn = Math.tan((cam.fov * Math.PI) / 360),
    fr = Math.max(110, rt - 46),
    D = k ? clamp((1.62 * H) / tn / fr, 8.2, 22) : 5.7,
    h = tn * D,
    w = h * cam.aspect,
    o = me.g.position;
  cam.updateMatrixWorld();
  gx.setFromMatrixColumn(cam.matrixWorld, 0);
  const y = Math.atan2(-gx.x, -gx.z) + 0.62 + Math.sin(t * 0.37) * 0.12,
    r = Math.sin(t * 0.8) * 0.05;
  o.set(
    (k ? -0.07 : relay ? 0.55 : 0.47) * w + Math.sin(t * 0.53) * 0.14,
    (k ? 1 - (46 + rt) / H : relay ? 0.36 : 0.03) * h + Math.sin(t * 1.1) * 0.1,
    -D,
  ).applyMatrix4(cam.matrixWorld);
  o.y += k && rt < 165 ? 300 : -1.35;
  me.g.rotation.set(0, y, r, 'YXZ');
  me.anim(dt, 'glide');
  gull.g.position.set(o.x + Math.sin(y) * 0.4, o.y + 1.93, o.z + Math.cos(y) * 0.4);
  gull.g.rotation.set(Math.sin(t * 1.1 + 1.6) * 0.05, y, r, 'YXZ');
  gull.g.scale.setScalar(1.75);
  gull.anim(dt, 0.12 + 0.5 * Math.max(0, Math.sin(t * 0.45)) ** 6);
  gull.legs(dt, me);
  gull.tt = 1;
}
function bird(dt) {
  if (alley || G.mode == 'title') return;
  const p = P.p,
    t = U.time.value;
  let f = 0.25;
  if (gull.tt) {
    gull.tt = 0;
    gull.g.position.set(p.x + 1.4, p.y + 3.4, p.z + 1.4);
  }
  if (P.st == 'glide') {
    gv.set(p.x + Math.sin(P.yaw) * 0.4, p.y + 1.93, p.z + Math.cos(P.yaw) * 0.4);
    gull.k = Math.min(1, (gull.k || 0) + dt * 2.6);
    gull.g.position.lerp(gv, Math.max(gull.k, Math.min(1, dt * 14)));
    gull.g.rotation.set(-P.v.y * 0.03, P.yaw, angd(P.yaw, gull.py ?? P.yaw) * 2, 'YXZ');
    gull.g.scale.setScalar(lerp(gull.g.scale.x, 1.75, dt * 8));
    f = gull.flap || 0.2;
  } else {
    gull.k = 0;
    /* 도장 찍는 동안에는 명소를 가리지 않게 머리 바로 위에서 같이 카메라를 본다 */ const a = t * 0.5,
      so = show.on,
      gr0 = so ? 0.12 : 1.7;
    gv.set(
      p.x + Math.cos(a) * gr0,
      p.y + (so ? 2.62 : 2.7) + Math.sin(t * 1.6) * (so ? 0.07 : 0.15),
      p.z + Math.sin(a) * gr0,
    );
    const o = gull.g.position,
      dx = gv.x - o.x,
      dz = gv.z - o.z;
    o.lerp(gv, Math.min(1, dt * 3.2));
    if (so) gull.g.rotation.set(0, gull.g.rotation.y + angd(gull.g.rotation.y, P.yaw) * Math.min(1, dt * 5), 0, 'YXZ');
    else if (Math.hypot(dx, dz) > 0.05)
      gull.g.rotation.set(0, gull.g.rotation.y + angd(gull.g.rotation.y, Math.atan2(dx, dz)) * dt * 5, 0, 'YXZ');
    gull.g.scale.setScalar(lerp(gull.g.scale.x, 0.95, dt * 5));
  }
  gull.py = P.yaw;
  gull.anim(dt, f);
  gull.legs(dt, P.st == 'glide' ? me : null);
}
let zoom = 1,
  fin = 0,
  finY = 0;
// 불 켜질 가게가 가장 많이 보이는 길 쪽
function view() {
  let b = -1,
    y = V.yaw;
  const A = new THREE.Vector3(P.p.x, P.p.y + 1.6, P.p.z),
    B = new THREE.Vector3();
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * 6.2832,
      sx = Math.sin(t),
      sz = Math.cos(t);
    let n = 0;
    for (const s of alley.slots) {
      const dx = s.fx - A.x,
        dz = s.fz - A.z,
        d = Math.hypot(dx, dz);
      if (d < 6 || d > 62 || (dx * sx + dz * sz) / d < 0.8) continue;
      B.set(s.fx, A.y + 0.4, s.fz);
      if (alley.clear(A, B) > 0.93) n += 1 + 8 / d;
    }
    const k = alley.clear(A, B.set(A.x - sx * 7, A.y + 1, A.z - sz * 7));
    const q = [-0.5, 0.5].reduce((v, o) => {
      const u = Math.sin(t + o),
        w = Math.cos(t + o),
        x = A.x - sx * 7 * k,
        z = A.z - sz * 7 * k;
      return v + alley.clear({ x, y: A.y + 1, z }, { x: x + u * 9, y: A.y + 1, z: z + w * 9 });
    }, 0);
    n *= (0.35 + 0.65 * k) * (0.3 + 0.35 * q);
    if (n > b) {
      b = n;
      y = t + Math.PI;
    }
  }
  return y;
}
// 골목이 다 켜지면 지붕 위로 올라가 불이 번져 가는 골목을 보여 준다. 가게 불빛이 가장 많이 보이는 자리를 고른다
let crane = null,
  cine = false;
function rise() {
  const p = P.p,
    A = new THREE.Vector3(p.x, p.y + 1.7, p.z),
    B = new THREE.Vector3(),
    C = new THREE.Vector3();
  let b = null,
    bs = -1;
  const L = alley.slots.filter(s => Math.hypot(s.fx - p.x, s.fz - p.z) < 70),
    hi = alley.D.th == 'hill' || alley.D.th == 'sea',
    BL = hi ? alley.D.b.map(b => [b[1][0], b[1][1]]) : [];
  for (let i = 0; i < 20; i++) {
    const y = i * 0.31416,
      sx = Math.sin(y),
      sz = Math.cos(y);
    for (const [h, d] of hi
      ? [
          [34, 34],
          [27, 30],
          [20, 24],
          [14, 15],
        ]
      : [
          [21, 17],
          [17, 14],
          [13, 12],
          [10, 9],
        ]) {
      B.set(p.x + sx * d, p.y + h, p.z + sz * d);
      if (alley.clear(A, B) < 1) continue;
      let n = 0;
      for (const s of L) {
        const dx = s.fx - B.x,
          dz = s.fz - B.z,
          l = Math.hypot(dx, dz),
          f = -(dx * sx + dz * sz) / l;
        if (f < 0.72 || l < 6 || l > 66) continue;
        const face = (Math.sin(s.a) * -dx + Math.cos(s.a) * -dz) / l;
        if (face < 0.15) continue;
        C.set(s.x + Math.sin(s.a) * 0.7, s.y + 2.7, s.z + Math.cos(s.a) * 0.7);
        if (alley.clear(B, C) > 0.9) n += face * (0.4 + 14 / (l + 8));
      }
      if (hi)
        for (const [x, z] of BL) {
          const dx = x - B.x,
            dz = z - B.z,
            l = Math.hypot(dx, dz);
          if (l > 18 && l < 130 && -(dx * sx + dz * sz) / l > 0.8) n += 0.035;
        }
      if (alley.sea)
        for (const k of [45, 80, 120])
          for (const o of [-0.4, 0, 0.4])
            if (alley.T(B.x - Math.sin(y + o) * k, B.z - Math.cos(y + o) * k) < alley.water + 0.5) n += 0.55;
      n *= 1 + h * 0.012;
      if (n > bs) {
        bs = n;
        b = { p: B.clone(), l: new THREE.Vector3(p.x - sx * d * 0.85, p.y + 0.5, p.z - sz * d * 0.85), y };
      }
    }
  }
  return b && { ...b, t: 0, w: 0, o: 0 };
}
function camera(dt) {
  if (wk && dt) {
    const q = wk;
    q.k = Math.min(1, q.k + dt / (q.o ? 0.8 : q.T));
    const e = sstep(0.18, 1, q.k);
    if (!q.o) {
      V.pitch = lerp(q.a[0], q.b[0], e);
      V.d = lerp(q.a[1], q.b[1], e);
      V.yaw += angd(V.yaw, P.yaw + Math.PI) * (1 - Math.exp(-dt * 3.2));
    } else {
      const f = 1 - Math.exp(-dt * 5);
      V.d = lerp(V.d, q.b[1], f);
      if (V.free <= 0) V.pitch = lerp(V.pitch, q.b[0], f);
    }
    V.up = q.o ? lerp(V.up, 0, 1 - Math.exp(-dt * 6)) : lerp(0.9, 0, e);
    if (q.o && q.k >= 1) {
      V.up = 0;
      wk = null;
    }
  }
  const w = G.world,
    H = alley ? 1.55 + (V.up || 0) - 0.4 * (V.mw || 0) : 1.35;
  if (G.mode == 'title') {
    const t = U.time.value * 0.035,
      s = city.gwangan || { x: 240, z: 120 },
      a = t + 2.4;
    cam.position.set(s.x + Math.cos(a) * 74, 27 + Math.sin(t * 2) * 5, s.z + Math.sin(a) * 66);
    const h = city.T(cam.position.x, cam.position.z) + 9;
    if (cam.position.y < h) cam.position.y = h;
    cam.lookAt(s.x, 7, s.z);
    return;
  }
  if (fin > 0) {
    fin -= dt;
    const k = 1 - Math.exp(-dt * 1.6);
    V.d = lerp(V.d, 8, k);
    V.pitch = lerp(V.pitch, 0.17, k);
    V.yaw += angd(V.yaw, finY) * (1 - Math.exp(-dt * 2.4));
    if (fin <= 0) V.d = 6.2;
  }
  if (V.to) {
    const o = V.to;
    if (o.tk && o.t > 0 && !ui.tk) o.t = 0;
    const k = 1 - Math.exp(-dt * (o.t > 0 ? 4 : 2.6)),
      b = o.t > 0 ? [o.pitch, o.d] : o.b;
    if (o.t > 0) V.yaw += angd(V.yaw, o.yaw) * k;
    else if (b[2] != null) V.yaw += angd(V.yaw, b[2]) * k * 1.3;
    V.pitch = lerp(V.pitch, b[0], k);
    V.d = lerp(V.d, b[1], k);
    if ((o.t -= dt) < -1.2 || (o.t < 2 && Math.hypot(P.v.x, P.v.z) > 1 && o.t > 0 && !(o.t = 0))) V.to = null;
  }
  V.free = Math.max(0, V.free - dt);
  if (P.st == 'glide' && !V.free && !(key.KeyS || key.ArrowDown)) V.yaw += angd(V.yaw, P.yaw + Math.PI) * dt * 0.9;
  const f = 1 - Math.exp(-dt * 14);
  V.mw = lerp(V.mw || 0, V.to?.tk && V.to.t > 0 ? 1 : 0, 1 - Math.exp(-dt * 4.5));
  const mw = V.mw > 0.004 ? V.mw : (V.mw = 0);
  V.t.x = lerp(V.t.x, mw ? lerp(P.p.x, V.m[0], mw) : P.p.x, f);
  V.t.y = lerp(V.t.y, P.p.y, 1 - Math.exp(-dt * 9));
  V.t.z = lerp(V.t.z, mw ? lerp(P.p.z, V.m[1], mw) : P.p.z, f);
  const ed = G.mode == 'edit',
    lo = ed && innerWidth <= 760 && innerHeight > 480,
    d = lo ? 4.15 : ed ? 3.6 : V.d,
    py = ed ? 0.1 : V.pitch;
  c0.set(V.t.x, V.t.y + (ed ? 0.78 : H), V.t.z);
  if (ed && !lo) c0.addScaledVector(c1.set(Math.cos(V.yaw), 0, -Math.sin(V.yaw)), 0.85);
  // 카드나 말상자가 아래를 덮는 작은 화면에서는 렌즈를 밀어 사람이 그 위에 서게 한다
  const ls = lo ? 0.285 : innerHeight <= 480 ? 0.13 * V.mw : 0;
  if (ls != (V.ls || 0)) {
    V.ls = ls;
    if (ls) cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * ls, innerWidth, innerHeight);
    else cam.clearViewOffset();
  }
  // 등 뒤가 바로 벽이면 카메라가 머리에 파묻히니, 가려지지 않는 데까지 올라가서 내려다본다
  const at = p => {
    const c = Math.cos(p) * d;
    c1.set(c0.x + Math.sin(V.yaw) * c, c0.y + Math.sin(p) * d, c0.z + Math.cos(V.yaw) * c);
    if (wk && alley)
      c1.y = Math.min(c1.y, alley.gate[1] + 2.7 + Math.max(0, Math.abs(alley.gn(c1.x, c1.z)) - 0.7) * 0.55);
    return ed ? 1 : alley ? alley.view(c0, c1) : w.clear(c0, c1, 0.92);
  };
  let k = at(py);
  {
    const mn = Math.min(d, 3.1);
    let up = 0;
    const cw = !ed && alley && !crane && !sw && !G.job?.me && !show.on && !(wk && !wk.o) ? alley.cw : null,
      cg = cw && alley.cg;
    V.wq = k * d < mn - 0.01 && !cg ? cw : null;
    V.in = 0;
    if (V.wq) k = mn / d;
    else if (!ed && k * d < mn - 0.01) {
      let b = k;
      for (let p = py + 0.13; p < 1.37; p += 0.13) {
        const q = at(p);
        if (q > b + 0.02) {
          b = q;
          up = p - py;
        }
        if (q * d >= mn) break;
      }
      if (cg && b * d < mn - 0.01) {
        V.wq = cw;
        k = mn / d;
        up = 0;
      }
    }
    const u = V.lf || 0;
    V.lf = ed ? 0 : lerp(u, up, 1 - Math.exp(-dt * (up > u ? 8 : 3)));
    if (V.lf < 0.004) V.lf = 0;
    if (V.lf || up) k = at(py + V.lf);
    if (!ed) k = Math.max(k, Math.min(1, (mn * 0.75) / d));
    // 큰 명소가 카메라와 주인공 사이에 끼면 그 자리를 비운다
    const q = !alley && !ed && G.mode == 'play' ? city.vh : null,
      a = VEIL.uVa.value,
      b = VEIL.uVb.value;
    if (q && (b.w < 0.02 || (a.x == q[0] && a.y == q[1]))) {
      a.set(q[0], q[1], q[4], q[5]);
      b.x = q[2];
      b.y = q[3];
      b.z = V.t.y - 0.05;
    }
    const h = q && a.x == q[0] && a.y == q[1] ? 1 : 0;
    b.w = lerp(b.w, h, 1 - Math.exp(-dt * 9));
    if (b.w < 0.02 && !h) b.w = 0;
    // 모서리를 돌 때 확 당겨지지 않게, 그 벽을 비운 채로 빠르게 다가간다
    if (cw && !cg && k < zoom - 0.02 && dt) {
      V.in = 1;
      V.wq = cw;
      WV.uWk.value = 1;
    }
  }
  zoom = k < zoom ? (V.in ? lerp(zoom, k, Math.min(1, dt * 13)) : k) : lerp(zoom, k, Math.min(1, dt * 4));
  cam.position.lerpVectors(c0, c1, zoom);
  if (crane) {
    if (!alley) crane = null;
    else {
      const q = crane;
      q.t += dt;
      if (!q.o && !ui.open && (q.t > 5.6 || Math.hypot(P.v.x, P.v.z) > 2.5)) q.o = 1;
      q.w = clamp(q.w + (q.o ? -dt / 1.1 : dt / 3.8), 0, 1);
      const e = q.w * q.w * (3 - 2 * q.w);
      cam.position.lerp(q.p, e);
      c0.lerp(q.l, e);
      if (q.o && !q.w) crane = null;
    }
  }
  show.step(dt, cam, c0);
  {
    const on = (!!crane && !crane.o) || !!sw || !!gr || (!!wk && !wk.o);
    if (on != cine) document.body.classList.toggle('cine', (cine = on));
  }
  if (sw) {
    swTick(dt);
    if (sw) {
      const [p, l] = sw.E.cam(sw.t, cam.aspect);
      cam.position.copy(p);
      c0.copy(l);
    }
  }
  if (gr) {
    grTick(dt);
    if (gr) {
      const [p, l] = gr.view(cam.aspect);
      cam.position.copy(p);
      c0.copy(l);
    }
  }
  if (G.job?.me && alley) {
    const [p, l] = G.job.cam(dt, cam.aspect, cam.aspect < 0.8 ? 70 : 58);
    cam.position.copy(p);
    c0.copy(l);
  }
  // 세로 화면으로 사진을 찍을 때는 화각을 넓혀서 간판이 한 장에 들어오게 한다
  if (G.job?.fov) {
    cam.fov = G.job.fov;
    cam.updateProjectionMatrix();
  } else if (!gr) {
    const v0 = cam.aspect < 0.8 ? (G.shot ? 98 : 70) : 58,
      v = show.q ? lerp(v0, show.q.f, show.q.e) : v0;
    if (cam.fov != v) {
      cam.fov = Math.abs(cam.fov - v) < 0.3 ? v : lerp(cam.fov, v, 1 - Math.exp(-dt * 9));
      cam.updateProjectionMatrix();
    }
  }
  if (!alley && cam.position.y < 0.35) cam.position.y = 0.35;
  cam.lookAt(c0);
  if (alley || (G.mode == 'play' && !gr)) {
    const r =
      crane || sw || G.shot || G.job?.me || show.on || (wk && !wk.o)
        ? 0
        : alley?.quest?.q?.k == 'gull'
          ? 3.6
          : ui.tk || P.emote == 'pet'
            ? 2.1
            : 1.1;
    CUT.uCr.value = r ? lerp(CUT.uCr.value, r, Math.min(1, dt * 4)) : 0;
    cam.updateMatrixWorld();
    {
      const q = V.wq,
        k = WV.uWk;
      if (q) V.wl = q;
      k.value = lerp(k.value, q ? 1 : 0, 1 - Math.exp(-dt * 12));
      if (k.value < 0.02 && !q) k.value = 0;
      if (alley && V.wl) {
        const w = V.wl,
          M = cam.matrixWorldInverse;
        WV.uWq.value.set(w[0], V.t.y, w[1]).applyMatrix4(M);
        WV.uWn.value.set(w[2], 0, w[3]).transformDirection(M);
        WV.uWt.value.set(-w[3], 0, w[2]).transformDirection(M);
      } else k.value = 0;
      alley?.veil(k.value > 0);
    }
    CUT.uCb.value.set(V.t.x, V.t.y + 1.05, V.t.z).applyMatrix4(cam.matrixWorldInverse);
    CUT.uCu.value.setFromMatrixColumn(cam.matrixWorldInverse, 1);
    CUT.uCd.value = crane || sw || (wk && !wk.o) ? 0.01 : CUT.uCb.value.length();
  }
  if (!alley) {
    OCC.uOk.value = G.mode == 'play' && !show.on && !gr && !G.shot ? 1 - (show.q?.w || 0) : 0;
    OCC.uCp.value.copy(cam.position);
    OCC.uPp.value.set(V.t.x, V.t.y + 0.95, V.t.z);
  }
}
let last = 0,
  fA = 0,
  fN = 0,
  hud = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  const raw = (now - last) / 1000;
  last = now;
  if (document.hidden) return;
  if (G.pause) return;
  pad?.step(dt);
  step(dt);
  if (G.mode == 'play' && raw < 0.5 && !gr && !sw) {
    fA += raw;
    fN++;
    if (fA > 4) {
      const f = fN / fA;
      G.fps = f;
      if (f < 50 && rk > 0.5 && !mirX) mirX = 1;
      else if (f < 42 && post.on) {
        post.off();
        opt.fx = false;
      } else if (f < 32 && pr > 0.9) {
        pr = Math.max(0.85, pr - 0.25);
        size();
      } else if (f < 26 && R.shadowMap.enabled && pr <= 0.9) {
        cenv.sun.castShadow = false;
        if (aenv) aenv.sun.castShadow = false;
      }
      fA = fN = 0;
    }
  }
}
function step(dt) {
  if (relay && dt) away(dt);
  U.time.value += dt;
  if (G.flow && G.mode != 'edit') G.tod = (G.tod + dt / 28) % 24;
  const w = G.world;
  move(dt);
  bird(dt);
  camera(dt);
  if (G.mode == 'title') ride(dt);
  const f = G.mode == 'title' ? cam.position : gr ? gr.focus : sw ? swf : P.p;
  U.focus.value.copy(f);
  if (alley) {
    aenv.set(
      G.atod ??
        { hill: 18.35, sea: 18.2, market: 19.05, cafe: 18.95 }[alley.D.th] +
          (alley.nt = lerp(alley.nt || 0, alley.fin ? 1 : 0, 1 - Math.exp(-dt * 0.7))) *
            ({ hill: 1.62, sea: 1.68 }[alley.D.th] || 0.75),
      f,
      alley.seaM,
    );
    alley.update(dt, f);
    if (sw?.E.me) {
      const M = sw.E.me;
      me.g.position.set(M.x, M.y, M.z);
      me.g.rotation.y = M.a;
    }
    alley.quest?.update(dt);
    alley.cats?.update(dt, P, snd);
    alley.feet(me, cam.position);
    if (P.emote == 'pet' && !alley.cats.L.some(c => c.st == 'pet')) P.emote = '';
  } else {
    cenv.set(G.mode == 'title' ? 18.7 : G.mode == 'edit' ? 10 : gr ? 21.2 : G.tod, f, city.seaMat, G.mode == 'edit');
    city.front = G.mode == 'edit' ? { x: P.p.x, z: P.p.z, s: Math.sin(P.yaw), c: Math.cos(P.yaw) } : null;
    city.idle = G.mode == 'title';
    city.show = !!gr || G.mode == 'title' || (G.tod > 20 && G.tod < 22.6);
    city.update(dt, f, cam.position);
    flash();
    const t = G.target;
    beam.visible = !!t && G.mode == 'play' && !G.shot && !gr;
    if (t) {
      beam.position.set(t.x, city.T(t.x, t.z) + 35, t.z);
      const d = Math.hypot(t.x - f.x, t.z - f.z);
      beam.scale.x = beam.scale.z = clamp(d / 45, 0.5, 5);
      beam.material.uniforms.o.value = 0.38 * sstep(5, 26, d);
    }
  }
  // 인사를 듣기 전에 벌써 부탁을 받았으면 첫인사는 건너뛴다
  if (hail && alley && (alley.quest?.q || alley.nLit > 0)) {
    const r = hail.r;
    hail = null;
    r(1);
  }
  if (hail && !ui.open && !G.lock) {
    const s = alley?.D.spawn,
      d = s ? Math.hypot(P.p.x - s[0], P.p.z - s[1]) : 0;
    if (d < 3.4 || (d < 14 && (hail.t += dt) > 6)) {
      const r = hail.r;
      hail = null;
      r();
    }
  }
  act = wk && !wk.o ? null : find();
  if (!alley && dt) mirror();
  thumbs.step();
  draw(dt);
  ui.frame(dt, act);
  if ((hud += dt) > 0.5) {
    hud = 0;
    const y = P.p.y;
    if (alley)
      (snd.amb(alley.sea ? 0.7 : 0.05, 0.7, U.time.value), snd.room(alley.lit * 0.8 + alley.folk.crowd(P.p) * 0.06));
    else {
      let s = 0;
      sea1 = 0;
      for (let i = 0; i < 36 && !sea1; i++) {
        const a = i * 0.5236,
          r = [14, 38, 80][(i / 12) | 0];
        if (city.T(P.p.x + Math.cos(a) * r, P.p.z + Math.sin(a) * r) < -0.3) sea1 = 1;
      }
      for (let i = 0; i < 8; i++)
        if (city.T(P.p.x + Math.cos(i * 0.785) * 16, P.p.z + Math.sin(i * 0.785) * 16) < 0) s += 0.125;
      snd.amb(s, city.cell(city.lc, P.p.x, P.p.z) == 0 ? 0.8 : 0.2, U.time.value);
    }
    G.saveT = (G.saveT || 0) + 1;
    if (G.saveT % 20 == 0 && G.mode == 'play') G.store();
  }
  // 장면이 한창일 때 엽서 한 장을 남긴다
  if (dt && sw?.sn == 1) {
    sw.sn = 2;
    keepNite(sw.a.D.id, ui.view(960, 600));
  }
  // 부산 전체에 불이 들어온 모습도 한 장 남긴다
  if (dt && gr?.sn == 1) {
    gr.sn = 2;
    const t = gr.t;
    gr.t = gr.S + 12 * gr.D + 2.2;
    keepNite('all', ui.view(1600, 747));
    gr.t = t;
  }
}
const keepNite = (k, v) => {
  G.nite[k] = v;
  if (!tour)
    try {
      LS.setItem(NK, JSON.stringify(G.nite));
    } catch {}
};
G.step = step;
G.post = post;
G.size = size;
// 물에 비친 모습. 둘레에 바다가 있을 때만 그리고, 느려지면 가장 먼저 끈다
let mir = null,
  sea1 = 0,
  rk = 0,
  mirX = 0;
const vv = new THREE.Vector2();
function mirror() {
  const F = city.fire;
  R.getDrawingBufferSize(vv);
  city.px = (vv.y * 0.5) / Math.tan((cam.fov * Math.PI) / 360);
  if (F) F.px = city.niag.u.uP.value = city.px;
  if (!mir) return;
  rk = lerp(rk, sea1 && !mirX ? 1 : 0, 0.06);
  const k = alley ? 0 : gr ? (gr.e > 0.02 ? Math.min(1, gr.e * 3) : 0) : G.mode == 'title' ? 1 : rk > 0.02 ? rk : 0;
  if (!k) return mir.off();
  if (F) {
    F.m.uniforms.uP.value = city.niag.u.uP.value = (city.px * mir.h) / vv.y;
  }
  mir.render(
    city.scene,
    cam,
    city.noRef ||
      (city.noRef = [
        city.seaO,
        me.g,
        gull.g,
        beam,
        city.carO,
        city.postMesh,
        ...city.chunks.filter(c => c[2]).map(c => c[0]),
      ]),
    k,
  );
  if (F) F.m.uniforms.uP.value = city.niag.u.uP.value = city.px;
}
// 불꽃이 터질 때 도시와 바다가 잠깐 밝아진다
const flash = () => {
  const F = city.fire;
  if (!F) return;
  const k = F.flash;
  city.seaMat.uniforms.uFl.value.copy(F.fc).multiplyScalar(k * 0.5);
  if (k > 0.01 && cenv) {
    cenv.hemi.intensity += k * 1.1;
    cenv.hemi.color.lerp(F.fc, Math.min(0.5, k * 0.5));
  }
};
// 불이 하나둘 켜질수록 골목에 색이 돌아온다
let mood = 0;
function draw(dt) {
  const k = post.k,
    n = U.night.value;
  if (alley) {
    mood = lerp(mood, alley.fin ? 1 : alley.lit, dt ? 1 - Math.exp(-dt * 1.2) : 0);
    k.bloom = 0.4 + 0.18 * mood;
    k.sat = 0.74 + 0.32 * mood;
    k.exp = 0.92 + 0.04 * mood;
    k.con = 0.24;
    k.vig = 0.34 - 0.08 * mood;
    k.warm = 0.75;
    /* 일할 때는 가게 유리창이 바로 뒤라 덜 번지게 */ if (G.job) k.bloom = 0.18;
  } else {
    mood = 0;
    k.bloom = 0.16 + 0.7 * n;
    k.sat = 1.06;
    k.exp = 1;
    k.con = 0.16;
    k.vig = 0.16;
    k.warm = 0.35;
  }
  post.render(G.world.scene, cam, U.time.value);
}
// 캐릭터 증명사진. 큰 화면 한쪽에 그려서 옮겨 담는다
let ps = null;
G.portrait = (look, w, h, { yaw = 0.4, bg = '#f1f4f5', st = 'idle', z = 4.1, y = 0.78, fov = 28 } = {}) => {
  if (!ps) {
    ps = new THREE.Scene();
    const a = new THREE.HemisphereLight('#ffffff', '#bdb4a4', 2.1),
      b = new THREE.DirectionalLight('#fff2dd', 2.3);
    b.position.set(3, 6, 7);
    ps.add(a, b);
  }
  const c = new Chara(look, 1.4);
  c.g.rotation.y = yaw;
  ps.add(c.g);
  for (let i = 0; i < 24; i++) c.anim(0.05, st);
  ps.background = new THREE.Color(bg);
  const cm = new THREE.PerspectiveCamera(fov, w / h, 0.1, 50);
  cm.position.set(0, y + 0.35, z);
  cm.lookAt(0, y, 0);
  const k = Math.min(1, cv.width / pr / w, cv.height / pr / h),
    W = w * k,
    H = h * k,
    a = R.shadowMap.autoUpdate;
  R.shadowMap.autoUpdate = false;
  R.setViewport(0, 0, W, H);
  R.setScissor(0, 0, W, H);
  R.setScissorTest(true);
  R.render(ps, cm);
  const o = document.createElement('canvas');
  o.width = (W * pr) | 0;
  o.height = (H * pr) | 0;
  o.getContext('2d').drawImage(cv, 0, cv.height - o.height, o.width, o.height, 0, 0, o.width, o.height);
  R.setScissorTest(false);
  R.setViewport(0, 0, innerWidth, innerHeight);
  R.shadowMap.autoUpdate = a;
  ps.remove(c.g);
  c.dispose();
  if (G.world) draw(0);
  return o;
};
G.look = l => {
  G.save.look = l;
  me.set(l);
  G.store();
};
G.face = l => G.portrait(l, 92, 92, { yaw: 0.3, z: 2.35, y: 1.18, bg: '#f1f4f5' }).toDataURL('image/webp', 0.86);
boot().catch(e => {
  console.error(e);
  document.getElementById('ldt').textContent = _('지도를 불러오지 못했어요. 새로고침해 주세요.');
});
