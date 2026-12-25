import { clamp, lerp, el, esc, lines } from './util.js';
import { OPT, randLook } from './chara.js';
import { KIND } from './alley.js';
import { COURSES } from './courses.js';
import { snd } from './audio.js';
import { bgm } from './music.js';
import { ic, wire } from './icons.js';
import { GIFTS, GI, WORK } from './gift.js';
import { NIGHT } from './night.js';
import { qr, drawQR } from './qr.js';
import { looks } from './quest.js';
import { JOBS } from './job.js';
import { _, nm, gu, cat, adr, en, fo, cj, lang, LANGS, SIGN, halve, stn, des, inf, way } from './i18n.js';
import { NAME, GU } from './en.js';
import { when, over } from './hs.js';
import { fest } from './fest.js';
import { keep, far, copy } from './app.js';
import { LS, SS } from './keep.js';
import { able, locate, around, rough, ll, today, why, foot, mark, when2 } from './near.js';

const $ = i => document.getElementById(i);
const km = u => {
  const m = u * 25;
  return m < 1000 ? Math.max(10, Math.round(m / 10) * 10) + 'm' : (m / 1000).toFixed(1) + 'km';
};
const day = t => {
  const d = new Date(t);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};
const kmap = s => `https://map.kakao.com/link/map/${encodeURIComponent(s.n)},${s.lat},${s.lng}`;
const ksea = s => `https://map.kakao.com/link/search/${encodeURIComponent('부산 ' + s.ad + ' ' + s.n)}`;
// 담은 집을 가장 덜 걷는 순서로 세운다. 일곱 집까지는 모든 순서를 다 따져 본다
const walkway = L => {
  const P = L.filter(s => s.la),
    O = L.filter(s => !s.la);
  if (P.length < 3) return [...P, ...O];
  const d = (a, b) => Math.hypot(a.la - b.la, (a.ln - b.ln) * 0.818),
    n = P.length,
    H = P.slice(0, 7);
  let b = null,
    bd = 1e9;
  const go = (a, r, l) => {
    if (l >= bd) return;
    if (!r.length) {
      bd = l;
      b = a;
      return;
    }
    r.forEach((s, i) =>
      go(
        [...a, s],
        r.filter((_, k) => k != i),
        a.length ? l + d(a[a.length - 1], s) : 0,
      ),
    );
  };
  go([], H, 0);
  for (const s of P.slice(7)) b.push(s);
  return [...b, ...O];
};
// 카카오맵 길찾기 주소. 들를 곳은 출발과 도착을 빼고 다섯까지 된다
const kwalk = L => {
  const P = L.filter(s => s.la)
    .slice(0, 7)
    .map(s => `${encodeURIComponent(s.n.replace(/[,/]/g, ' '))},${s.la},${s.ln}`);
  return P.length > 1
    ? `https://map.kakao.com/link/by/walk/${P.join('/')}`
    : P.length
      ? `https://map.kakao.com/link/to/${P[0]}`
      : '';
};
let ALS = [];
const an = n => nm(ALS.find(a => a.n == n) || { n });
const ARR = '<svg viewBox="0 0 24 24"><path d="M12 3.500 18.500 19 12 15.600 5.500 19z"/></svg>';
const X = () => '<button class="x" aria-label="' + _('닫기') + '">' + ic('close', 20) + '</button>';
const mc0 = document.createElement('canvas').getContext('2d'),
  tw = (t, f) => {
    mc0.font = f;
    return mc0.measureText(t).width;
  };

// 도장 그림
const IC = {
  beach: '<path d="M8 40q8-9 16 0t16 0 16 0M8 50q8-9 16 0t16 0 16 0"/><path d="M32 30V12M18 22q14-20 28 0z"/>',
  mount: '<path d="M6 50 24 20l9 14 7-10 18 26z"/><path d="M19 28l5 4 4-4"/>',
  temple: '<path d="M8 28q24-4 24-16 0 12 24 16M14 28v20M50 28v20M26 28v20M38 28v20M8 50h48"/>',
  museum: '<path d="M8 24 32 10l24 14zM14 24v22M26 24v22M38 24v22M50 24v22M8 50h48"/>',
  park: '<path d="M32 52V28M32 38l-9-8M32 34l8-7"/><path d="M32 8c-14 0-20 10-16 20s28 10 32 0S46 8 32 8z"/>',
  village: '<path d="M6 50V32l12-9 12 9v18M30 50V26l14-11 14 11v24M4 50h56M14 50V40h8v10M40 34h8v8h-8z"/>',
  etc: '<path d="M32 54s18-18 18-30a18 18 0 1 0-36 0c0 12 18 30 18 30z"/><circle cx="32" cy="24" r="7"/>',
  alley:
    '<path d="M12 54V14M52 54V14M6 14h52M8 22h48M22 22v6M32 22v9M42 22v6"/><circle cx="22" cy="31" r="3"/><circle cx="32" cy="34" r="3"/><circle cx="42" cy="31" r="3"/>',
};
// 영어 이름을 낱말 단위로 줄 나눔
const wrap = (t, m) => {
  const o = [];
  for (const w of t.split(' ')) {
    const l = o[o.length - 1];
    if ((l != null && (l + ' ' + w).length <= m) || o.length > 2) o[o.length - 1] += ' ' + w;
    else o.push(w);
  }
  return o;
};
const line = k =>
  `<g fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${IC[k] || IC.etc}</g>`;
export const stamp = (n, gu, k, t, on = true) => {
  const s = [...n],
    h = Math.ceil(s.length / 2),
    a = en() ? wrap(n, 11) : s.length < 8 ? [n] : cj() ? halve(n) : [s.slice(0, h).join(''), s.slice(h).join('')],
    em = q =>
      cj() ? [...q].reduce((w, c) => w + (/[ -~]/.test(c) ? 0.6 : 0.96), 0) : [...q].length * (en() ? 0.6 : 0.94);
  const rot = (Math.abs(s.reduce((q, c) => (q * 31 + c.charCodeAt(0)) | 0, 7)) % 17) - 8,
    fs = Math.min(a.length > 2 ? 12.5 : a.length > 1 ? 18 : 23, 108 / Math.max(...a.map(em)));
  return `<svg class="stp${on ? '' : ' off'}" viewBox="0 0 160 160" style="--r:${on ? rot : 0}deg"><g fill="none" stroke="currentColor"><circle cx="80" cy="80" r="73" stroke-width="4"/><circle cx="80" cy="80" r="66" stroke-width="1.3"/></g><g transform="translate(51 23) scale(.9)">${line(k)}</g><g fill="currentColor" text-anchor="middle" font-family="Dandi">${a.map((q, i) => `<text x="80" y="${a.length > 2 ? 93 + i * 14.5 : (a.length > 1 ? 101 : 107) + i * 19}" font-size="${fs.toFixed(1)}">${esc(q)}</text>`).join('')}<text x="80" y="${a.length > 2 ? 138 : a.length > 1 ? 137 : 131}" font-size="11" font-family="Pretendard" font-weight="600">${esc(t || gu)}</text></g></svg>`;
};
const JOB = { carry: '배달', find: '손님 찾기', photo: '홍보 사진', gull: '갈매기 쫓기' };
const mini = (s, k, on, attr, f) =>
  `<button class="ms${on ? ' on' : ''}" ${attr}><span data-pic="${s.id}"><svg viewBox="0 0 64 64">${line(k)}</svg></span>${f ? `<u class="fo" title="${_('발도장')} ${day(f)}">${ic('foot', 17)}</u>` : ''}<b>${esc(nm(s))}</b></button>`;
// 도장에 넣을 이름을 두 줄로. 띄어쓰기가 있으면 가운데에 가까운 데서 자른다
const two = n => {
  const N = [...n];
  if (en()) return wrap(n, 13);
  if (N.length < 8) return [n];
  if (cj()) return halve(n);
  const h = N.length / 2,
    g =
      N.map((c, i) => (c == ' ' ? i : -1))
        .filter(i => i > 0)
        .sort((a, b) => Math.abs(a - h) - Math.abs(b - h))[0] ?? Math.ceil(h);
  return [N.slice(0, g).join(''), N.slice(g).join('').trim()];
};

export class UI {
  constructor(G) {
    this.G = G;
    ALS = G.D.alleys;
    this.open = '';
    this.lab = [];
    this.tT = 0;
    this.exp = false;
    const u = $('ui');
    document.body.classList.toggle('hi', G.opt.hi);
    const dock = [
      ['map', _('지도'), 'M'],
      ['book', _('수첩'), 'B'],
      ['photo', _('사진'), 'P', 'camera'],
      ['set', _('설정'), '', 'gear'],
    ];
    u.innerHTML = `
    <section id="title"${G.tour ? ' class="tu"' : ''}><h1>${_('부산 골목 <br>한 바퀴')}</h1>${G.relay ? this.board() : G.at ? this.here(G.at) : G.tour ? `<p>${_('열두 골목을 다 밝힌 부산이에요.<br>여기서 본 것은 내 기록에 남지 않아요.')}</p>` : `<p>${_('걷고, 갈매기 타고, 지하철 타고.<br>명소 {a}곳과 골목 {b}곳을 돌아봐요.', { a: G.D.spots.length, b: G.D.alleys.length })}</p>`}<div class="row"><button class="b pri lg" id="go"></button><button class="b gh lg" id="pk">${_('골목부터 가기')}</button><button class="b gh lg" id="jb">${G.at ? _('{j} 30초 돕기', { j: _(JOBS[G.at.id].n) }) : _('동네 일 하기')}</button><button class="b lg" id="again">${_('처음부터')}</button></div></section><label id="lg">${ic('globe', 19)}<select aria-label="${_('말')}">${LANGS.map(l => `<option value="${l[0]}" lang="${l[2]}"${l[0] == lang.v ? ' selected' : ''}>${l[1]}</option>`).join('')}</select>${ic('down', 15)}</label>
    <footer id="src">${_('지도 © OpenStreetMap 기여자 · 명소 부산광역시 공공데이터 · 가게 소상공인시장진흥공단 상가정보 2026년 9월 · 서체 부산단디고딕')}${G.relay ? '' : `<span class="lk">${G.tour ? '' : `<button id="mk">${_('골목 안내판 만들기')}</button>`}<button id="tu">${_(G.tour ? '원래 게임으로' : '다 밝힌 부산 둘러보기')}</button></span>`}</footer>
    <section id="edit"></section>
    <div id="hud">
      <div id="labs"></div>
      <div id="tl"><div id="plate"><b></b><span></span></div><section id="task"><div id="nav"><span class="cmp">${ARR}</span><b></b><i></i></div><div id="slip"></div></section></div>
      <div id="tr"><div id="mw"><canvas id="mini" width="340" height="340"></canvas></div><span id="clk"></span><nav>${dock.map(d => `<button data-a="${d[0]}"${d[2] ? ` data-tip="${d[2]}"` : ''}>${ic(d[3] || d[0])}<span>${d[1]}</span></button>`).join('')}</nav></div>
      <button id="act"><kbd>E</kbd><span><i></i><b></b></span></button>
      <div id="en">${ic('bird', 20)}<u><i></i></u></div><div id="qm"></div><div id="help"></div><div id="shop"></div>
    </div>
    <i id="al0"></i><div id="toast" role="status"></div><div id="talk"></div><div id="pan"></div>
    <div id="photo"><div id="ck"></div><div class="fr"><i></i><i></i><i></i><i></i></div><div class="bar"><button data-p="pose" aria-label="${_('자세 바꾸기')}">${ic('pose')}</button><button data-p="snap" class="sh" aria-label="${_('찍기')}"></button><button data-p="x" aria-label="${_('그만 찍기')}">${ic('close')}</button></div></div>
    <div id="ride"></div>
    <div id="tc"><div id="joy"><i></i></div><button id="bj" aria-label="${_('점프')}">${ic('up', 28)}</button><button id="br" aria-label="${_('달리기')}">${ic('run', 24)}</button></div>`;
    const has = Object.keys(G.save.stamps).length || G.save.seen,
      go = $('go'),
      ag = $('again');
    const all = G.relay && G.D.alleys.every(a => G.save.done[a.id]);
    const sta = () => {
      this.begin();
      if (has) {
        G.start();
        this.hello();
      } else this.edit(true);
    };
    go.innerHTML =
      _(
        G.relay
          ? all
            ? '부산의 밤 보기'
            : '내 차례 시작하기'
          : G.at
            ? '이 골목 들어가기'
            : has
              ? '이어서 하기'
              : '시작하기',
      ) + ic('right', 20);
    ag.hidden = !has || !!G.relay || !!G.at;
    $('pk').hidden = $('jb').hidden = !!G.relay;
    $('jb').onclick = () => {
      snd.init();
      snd.click();
      G.at ? G.gig(G.at.id) : this.pick('job');
    };
    if (G.at) $('pk').textContent = _(has ? '이어서 하기' : '부산역에서 시작하기');
    $('pk').onclick = () => {
      snd.init();
      snd.click();
      G.at ? sta() : this.pick();
    };
    go.onclick = () => {
      snd.init();
      snd.click();
      if (G.relay && !all) return this.pick();
      if (G.at) return G.quick(G.at.id);
      if (all) {
        this.begin();
        G.start();
        G.grand();
      } else sta();
    };
    if ($('tu')) $('tu').onclick = () => G.setTour(!G.tour);
    if (G.tour) {
      go.innerHTML = _('골목 밤 풍경 보기') + ic('right', 20);
      $('pk').textContent = _('마지막 장면 보기');
      ag.hidden = false;
      ag.textContent = _('부산 걷기');
      go.onclick = () => {
        snd.init();
        snd.click();
        this.pick();
      };
      $('pk').onclick = () => {
        snd.init();
        snd.click();
        this.begin();
        G.start();
        G.grand();
      };
      ag.onclick = () => {
        snd.init();
        snd.click();
        this.begin();
        G.start();
        this.hello();
      };
    }
    $('lg').onchange = e => this.tongue(e.target.value);
    if ($('ft')) $('ft').onclick = () => this.hereNow(G.at);
    if ($('mk'))
      $('mk').onclick = () => {
        snd.init();
        snd.click();
        this.pick('sign');
      };
    if (!G.tour)
      ag.onclick = () => {
        if (ag.dataset.s) {
          LS.removeItem('busan-golmok-1');
          location.reload();
        } else {
          ag.dataset.s = 1;
          ag.textContent = _('기록이 지워져요. 한 번 더 누르기');
        }
      };
    u.querySelector('#tr nav').onclick = e => {
      const b = e.target.closest('button'),
        a = b?.dataset.a;
      if (!a) return;
      b.blur();
      snd.click();
      a == 'set' ? this.setting() : this[a]();
    };
    $('act').onclick = () => {
      $('act').blur();
      G.doAct();
    };
    $('photo').onclick = e => {
      const a = e.target.closest('button')?.dataset.p;
      if (a == 'snap') this.snap();
      if (a == 'pose') this.nextPose();
      if (a == 'x') this.photoOff();
    };
    $('pan').onclick = e => {
      if (e.target.id == 'pan') this.close();
    };
    this.touch();
    this.base();
    this.mc = $('mini').getContext('2d');
  }
  // 말 바꾸기. 화면을 처음부터 다시 그린다
  tongue(v) {
    const G = this.G;
    if (v == lang.v || !LANGS.some(l => l[0] == v)) return;
    snd.click();
    G.save.lang = v;
    if (G.relay || G.tour) SS.setItem('busan-golmok-1-l', G.save.lang);
    G.store();
    location.reload();
  }
  // 첫 화면을 걷어 낸다
  begin() {
    for (const i of ['title', 'src', 'lg']) $(i)?.remove();
    const p = $('pan');
    clearTimeout(this.pt);
    p.className = '';
    p.innerHTML = '';
    p.inert = true;
    document.body.classList.remove('paneled');
    this.open = '';
  }
  // 골목 입구에서 QR을 찍고 온 사람의 첫 화면
  here(a) {
    const i = this.G.D.alleys.indexOf(a),
      d = this.G.save.done[a.id],
      H = this.G.hs;
    if (H) {
      const o = over(H),
        w = when(H);
      return (
        `<div class="hr hs"><i style="--x:${i % 4};--y:${(i / 4) | 0}"></i><div><b>${esc(H.n)}</b><span>${[nm(a), w].filter(Boolean).map(esc).join(' · ')}</span></div></div><p>${o ? _('이 행사는 끝났어요.<br>골목은 언제든 걸을 수 있어요.') : _('청사초롱 단 집 {n}곳이 함께해요.<br>세 집만 도와주면 골목이 다시 환해져요. 5분쯤 걸려요.', { n: H.c.size })}</p>` +
        this.ftb(a)
      );
    }
    return (
      `<div class="hr"><i style="--x:${i % 4};--y:${(i / 4) | 0}"></i><div><b>${esc(nm(a))}</b><span>${_('{gu} · 실제 가게 간판 {n}개', { gu: gu(a.gu), n: Math.min(a.m, this.G.opt.hi ? 999 : 168) })}</span></div></div><p>${_(d ? '이 골목은 이미 환하게 밝혔어요.<br>다시 들어가 둘러볼까요?' : '게임 속 이 골목은 아직 불이 꺼져 있어요.<br>세 집만 도와주면 다시 환해져요. 5분쯤 걸려요.')}</p>` +
      this.ftb(a)
    );
  }
  // 진짜 골목에 서 있는 사람에게만 뜻이 있는 단추라 폰에서만 보인다
  ftb(a) {
    const t = this.G.save.foot[a.id],
      d = today(t);
    return able() && this.G.opt.mob
      ? `<button id="ft"${d ? ' disabled' : ''}>${ic('foot', 20)}<span>${_(d ? '오늘 발도장을 찍었어요' : '골목에 도착했다면 발도장 찍기')}</span></button>`
      : '';
  }
  async hereNow(a) {
    const G = this.G,
      b = $('ft'),
      q = b.querySelector('span'),
      t0 = q.textContent;
    if (b.dataset.w) return;
    b.dataset.w = 1;
    snd.init();
    snd.click();
    q.textContent = _('위치를 보고 있어요');
    let m;
    try {
      const p = await locate(G.D.meta),
        o = around(G.D, p).find(o => o.s == a);
      if (!b.isConnected) return;
      if (o.in) {
        q.textContent = _('오늘 발도장을 찍었어요');
        b.disabled = true;
        return this.arrive(o);
      }
      m = rough(p)
        ? why('rough')
        : _('{s}까지 {d} 남았어요. 골목에 도착하면 다시 눌러 주세요.', { s: nm(a), d: km(o.d / 25) });
    } catch (e) {
      if (!b.isConnected) return;
      m = why(e);
    }
    delete b.dataset.w;
    q.textContent = t0;
    this.toast(m, 5200);
  }
  // 발도장을 찍고 카드를 띄운다. 명소면 게임 도장도 같이 찍는다
  arrive({ s, al }) {
    const G = this.G,
      S = G.save,
      t = Date.now(),
      go = al && G.alley?.D.id != s.id;
    S.foot[s.id] = t;
    const q = al ? G.D.spots.find(q => q.n == s.n) : s;
    if (q && !S.stamps[q.id]) {
      S.stamps[q.id] = t;
      G.city.setStamps(S.stamps);
      G.pickTarget();
    }
    G.store();
    snd.stamp();
    const p = this.panel(
      'foot',
      `<article class="cd two ftc" role="dialog" aria-label="${_('발도장')}">${X()}<div class="sl">${foot(two(nm(s)).map(esc), t)}<small>${_('발도장 {n}개째', { n: Object.keys(S.foot).length })}</small></div><div class="sr"><small>${esc(gu(s.gu))}</small><h2>${_('{s}에 진짜로 왔네요', { s: esc(nm(s)) })}</h2><p>${_(al ? '이 골목에서 담은 가게 영수증에 오늘 날짜로 발도장이 함께 찍혀요. 밤 엽서에도 남아요.' : '수첩에 발도장이 남았어요. 게임 도장도 같이 찍어 뒀어요.')}</p><div class="row">${go ? `<button class="b pri" data-g>${_('이 골목 들어가기')}</button>` : `<button class="b pri" data-c>${_('계속하기')}</button>`}${document.body.classList.contains('play') ? `<button class="b" data-k>${_('수첩 보기')}</button>` : ''}</div></div></article>`,
    );
    p.querySelector('.stp').classList.add('hit');
    p.querySelector('.cd').onclick = e => {
      const d = e.target.closest('button')?.dataset;
      if (!d) return;
      if (d.g != null) G.quick(s.id);
      if (d.c != null) this.close();
      if (d.k != null) {
        snd.click();
        this.book(al ? '골목' : '도장');
      }
    };
  }
  // 내 둘레. 진짜로 서 있는 곳에서 가까운 골목과 명소를 보여 주고, 다 왔으면 발도장을 찍는다
  async near() {
    const G = this.G,
      D = G.D;
    snd.init();
    if (this.open != 'map') this.map();
    const i = $('mi'),
      k = (this.nk = (this.nk || 0) + 1),
      put = h => {
        i.innerHTML = `<div class="nr">${h}<p class="pv">${_('위치는 이 기기에서 거리만 재고 버려요. 저장하거나 보내지 않아요.')}</p></div>`;
        i.classList.remove('on');
        i.offsetWidth;
        i.classList.add('on');
      },
      live = () => i.isConnected && k == this.nk && i.querySelector('.nr'),
      bad = t => {
        put(
          `<h3>${_('내 둘레')}</h3><p>${t}</p><div class="row"><button class="b" data-r>${_('다시 해 보기')}</button></div>`,
        );
      };
    i.onclick = e => {
      const b = e.target.closest('button');
      if (!b || !i.querySelector('.nr')) return;
      if (b.dataset.r != null) {
        snd.click();
        this.near();
      }
      if (b.dataset.f) this.arrive(L[+b.dataset.f]);
    };
    put(`<h3>${_('내 둘레')}</h3><p>${_('위치를 보고 있어요')}</p>`);
    let L = [];
    try {
      const p = await locate(D.meta);
      if (!live()) return;
      if (rough(p)) return bad(why('rough'));
      const A = around(D, p);
      if (A[0].d > 25e3)
        return put(
          `<h3>${_('내 둘레')}</h3><p>${_('가장 가까운 {s}까지 {d}예요. 부산에 오면 여기서 가까운 골목과 명소를 찾아 발도장을 찍어 보세요.', { s: esc(nm(A[0].s)), d: km(A[0].d / 25) })}</p>`,
        );
      L = [...A.filter(o => o.in), ...A.filter(o => !o.in)].slice(0, innerHeight < 481 ? 3 : 4);
      put(
        `<h3>${_('내 둘레')}</h3><ul>${L.map((o, j) => {
          const [a, b] = ll(D.meta, o.s);
          return `<li class="${o.al ? 'al' : ''}"><p><b>${esc(nm(o.s))}</b><small>${_(o.al ? '골목 · {d}' : '명소 · {d}', { d: km(o.d / 25) })}</small></p>${!o.in ? `<a class="b sm" target="_blank" rel="noopener" href="https://map.kakao.com/link/to/${encodeURIComponent(o.s.n.replace(/[,/]/g, ' '))},${a},${b}">${_('길 찾기')}</a>` : today(G.save.foot[o.s.id]) ? `<em>${ic('check', 16)}${_('오늘 찍음')}</em>` : `<button class="b sm ink" data-f="${j}">${ic('foot', 17)}${_('발도장 찍기')}</button>`}</li>`;
        }).join('')}</ul>`,
      );
      this.mapMe(p);
    } catch (e) {
      if (live()) bad(why(e));
    }
  }
  // 이어 밝히기 첫 화면. 골목마다 불을 켠 사람 얼굴이 하나씩 찬다
  board() {
    const G = this.G,
      R = G.relay,
      A = G.D.alleys,
      n = A.filter(a => R.done[a.id]).length,
      lt = Math.max(0, ...Object.values(R.done).map(d => d.t));
    return `<p>${_('한 사람이 골목 하나씩 불을 켜요.<br>열두 곳이 다 켜지면 부산의 밤이 시작돼요.')}</p><ol class="fc">${A.map(
      a => {
        const d = R.done[a.id];
        return `<li class="${d ? 'on' : ''}${d?.t == lt ? ' nw' : ''}"><i>${d?.f ? `<img src="${d.f}" alt="">` : ic('lamp', 22)}</i><span>${esc(nm(a))}</span></li>`;
      },
    ).join(
      '',
    )}</ol><p class="ct">${n == A.length ? _('{p}명이 이어서 열두 골목을 다 밝혔어요', { p: G.people() }) : n ? _('지금까지 {n}곳을 밝혔어요. 다녀간 손님은 {g}명이에요.', { n, g: G.guests() }) : _('아직 한 곳도 안 켜졌어요. 첫 불을 켜 주세요.')}</p>`;
  }
  // 골목 고르기. 지도를 건너뛰고 바로 들어간다. 켜진 골목은 밤 엽서로 바뀐다
  pick(tab = 'al') {
    const G = this.G,
      S = G.save,
      R = G.relay,
      A = G.D.alleys,
      left = A.filter(a => !S.done[a.id]).length,
      jb = tab == 'job',
      sg_ = tab == 'sign',
      jn = A.filter(a => S.job?.[a.id]).length;
    let L = { ...S.look };
    const p = this.panel(
        'pick',
        `<article class="cd pk" role="dialog" aria-label="${_(jb ? '동네 일 고르기' : sg_ ? '안내판 만들기' : '골목 고르기')}"><div class="pl${sg_ ? ' sgn' : ''}">${
          R
            ? ''
            : `<div class="seg">${[
                ['al', '골목 밝히기'],
                ['job', '동네 일'],
                ['sign', '안내판'],
              ]
                .map(t => `<button data-t="${t[0]}" class="${t[0] == tab ? 'on' : ''}">${_(t[1])}</button>`)
                .join('')}</div>`
        }<h2>${_(jb ? '무슨 일을<br>도와줄까요?' : sg_ ? '어느 골목에<br>세울까요?' : R ? '어느 골목을<br>밝힐까요?' : G.tour ? '어느 골목의<br>밤을 볼까요?' : '어느 골목부터<br>갈까요?')}</h2>${sg_ ? '' : `<div class="me"><span></span><button class="b sm">${ic('dice', 18)}${_('다른 모습')}</button></div>`}<p>${sg_ ? _('골목 입구에 세우는 QR 안내판이에요. 행사 이름과 함께하는 가게를 넣으면 행사 안내판이 돼요.') : jb ? _('하나에 30초쯤 걸려요.<br>잘 도울수록 손님이 많이 와요.') + `<br><b>${jn > 11 ? _('열두 가지를 다 해서 일꾼 수건을 받았어요') : jn ? _('열두 가지 중 {n}가지를 해 봤어요', { n: jn }) : _('열두 가지를 다 하면 일꾼 수건을 받아요')}</b>` : R ? _('남은 골목은 {n}곳이에요. 하나에 5분쯤 걸려요.', { n: left }) : _(G.tour ? '고르면 그 골목의 밤 풍경이 바로 나와요. 끝나면 골목을 걸어 다닐 수 있어요.' : '하나에 5분쯤 걸려요. 골목에서 나오면 부산 전체를 이어서 돌아다닐 수 있어요.')}</p></div>${
          jb
            ? this.jobs()
            : `<div class="pt${sg_ ? ' sgn' : ''}">${A.map((a, i) => {
                const d = S.done[a.id],
                  r = R?.done[a.id],
                  n = d && G.nite[a.id];
                return `<button data-a="${a.id}" class="${d ? 'dn' : ''}"${r ? ' disabled' : ''}><span style="${n ? `background:url(${n}) 50%/cover` : `--x:${i % 4};--y:${(i / 4) | 0}`}">${r?.f ? `<img src="${r.f}" alt="">` : ''}</span><b>${esc(nm(a))}</b><small>${r ? _('손님 {n}명', { n: r.c || 0 }) : d ? _('불 켬') : gu(a.gu)}</small></button>`;
              }).join('')}</div>`
        }${X()}</article>`,
      ),
      me = p.querySelector('.me>span');
    const face = () => {
      me.replaceChildren(G.portrait(L, 150, 176, { yaw: 0.45, z: 4.2, y: 0.8 }));
    };
    if (me) face();
    if (me)
      p.querySelector('.me button').onclick = () => {
        L = randLook();
        G.save.look = L;
        G.me.set(L);
        snd.click();
        face();
      };
    const sg = p.querySelector('.seg');
    if (sg)
      sg.onclick = e => {
        const t = e.target.closest('[data-t]')?.dataset.t;
        if (t && t != tab) {
          snd.click();
          this.pick(t);
        }
      };
    p.querySelector('.pt').onclick = e => {
      const b = e.target.closest('[data-a],[data-j]');
      if (!b || b.disabled || G.lock) return;
      p.querySelectorAll('.pt button').forEach(q => q.classList.toggle('go', q == b));
      if (sg_) {
        snd.click();
        return this.sign(b.dataset.a, 1);
      }
      b.dataset.j ? G.gig(b.dataset.j) : G.quick(b.dataset.a);
    };
  }
  allJobs() {
    return this.G.D.alleys.every(a => this.G.save.job?.[a.id]);
  }
  // 걸쳐 볼 수 있는 기념품 단추
  wear(i, back) {
    const G = this.G,
      S = G.save,
      b = el('button');
    b.append(
      G.portrait({ ...S.look, item: 6 + i }, 96, 112, {
        yaw: back ? Math.PI - 0.7 : 0.45,
        ...(GIFTS[i].hat ? { z: 4.5, y: 0.91 } : {}),
      }),
      el('span', '', _(GIFTS[i].n)),
    );
    b.classList.toggle('on', S.look.item == 6 + i);
    b.onclick = e => {
      e.stopPropagation();
      const on = S.look.item == 6 + i;
      G.look({ ...S.look, item: on ? 0 : 6 + i });
      snd.click();
      [...b.parentNode.children].forEach(q => q.classList.remove('on'));
      b.classList.toggle('on', !on);
    };
    return b;
  }
  // 동네 일 열두 칸. 해 본 일에는 가장 높은 점수를 적는다
  jobs() {
    const G = this.G,
      S = G.save;
    return `<div class="pt jb">${G.D.alleys
      .map((a, i) => {
        const n = S.job?.[a.id] || 0,
          p = S.jp?.[a.id];
        return `<button data-j="${a.id}" class="${n ? 'dn' : ''}"><span style="--x:${i % 4};--y:${(i / 4) | 0}">${n ? `<em>${p != null ? _('{n}점', { n: p }) : ''}${[1, 2, 3].map(k => `<i class="${k <= n ? 'on' : ''}">${ic('man', 13)}</i>`).join('')}</em>` : ''}</span><b>${_(JOBS[a.id].n)}</b><small>${esc(nm(a))}</small></button>`;
      })
      .join('')}</div>`;
  }
  // 일을 마치고 받는 점수표. 무대는 뒤에 그대로 둔다
  wage(q, back) {
    const G = this.G,
      K = JOBS[G.alley.D.id],
      n = q.n,
      best = q.was && q.p > q.was,
      tw = this.allJobs() && (!G.save.towel || q.tw);
    if (tw) {
      q.tw = 1;
      G.save.towel = 1;
      G.store();
      if (G.job) G.job.tw = 0.1;
    }
    this.work(null);
    document.body.classList.add('jobbing');
    const p = this.panel(
      'wage',
      `<article class="cd wg" role="dialog" aria-label="${_('점수')}"><div class="no"><b>${back ? q.p : 0}</b><i>${_('점')}</i>${q.was ? `<small${best ? ' class="up"' : ''}>${best ? _('최고 기록이에요') : _('최고 {n}점', { n: Math.max(q.was, q.p) })}</small>` : ''}</div><div class="tx"><h2>${_(K.n)}<small>${esc(nm(q.s))}</small></h2><p>${_(K.end[n])}</p><div class="sc">${[1, 2, 3].map(k => `<i class="${k <= n ? 'on' : ''}" style="--i:${k}">${ic('man', 22)}</i>`).join('')}<span>${_('손님 {n}명이 찾아와요', { n })}</span></div></div>${tw ? `<div class="rw"><i></i><p><b>${_(GIFTS[WORK].n)}</b>${_(GIFTS[WORK].d)}</p><button class="b sm ink" data-t>${_(G.save.look.item == 6 + WORK ? '둘렀어요' : '목에 두르기')}</button></div>` : ''}<div class="row"><button class="b pri" data-r>${ic('again', 18)}${_('한 번 더')}</button><button class="b" data-o>${_('다른 일 하기')}</button><button class="b" data-w>${_('이 골목 걷기')}</button></div></article>`,
    );
    if (tw) {
      p.querySelector('.rw i').append(
        G.portrait({ ...G.save.look, item: 6 + WORK }, 84, 84, { yaw: 0.3, z: 2.5, y: 1.02 }),
      );
      p.querySelector('[data-t]').onclick = e => {
        const on = G.save.look.item == 6 + WORK;
        G.look({ ...G.save.look, item: on ? 0 : 6 + WORK });
        snd.click();
        e.currentTarget.textContent = _(on ? '목에 두르기' : '둘렀어요');
      };
      if (!back) setTimeout(() => snd.done(), 900);
    }
    this.wt = Date.now();
    if (!back && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const b = p.querySelector('.no b');
      let i = 0;
      const tm = setInterval(() => {
        i++;
        b.textContent = Math.round(q.p * (1 - Math.pow(1 - i / 22, 3)));
        if (i > 21 || !b.isConnected) clearInterval(tm);
      }, 32);
    } else p.querySelector('.no b').textContent = q.p;
    p.querySelector('.row').onclick = e => {
      const d = e.target.closest('button')?.dataset;
      if (!d || G.lock) return;
      snd.click();
      if (d.r != null) G.gig(G.alley.D.id);
      if (d.o != null) this.pick('job');
      if (d.w != null) G.stroll();
    };
  }
  // 자리를 비웠을 때 묻는 말
  idle(n) {
    let e = $('idle');
    if (!n) return e?.remove();
    if (!e) {
      e = el('div', '', `<b>${_('아직 계신가요?')}</b><p></p><button class="b pri">${_('계속하기')}</button>`);
      e.id = 'idle';
      $('ui').append(e);
    }
    e.querySelector('p').textContent = _('{n}초 뒤에 처음 화면으로 돌아가요', { n });
  }
  touch() {
    const G = this.G,
      j = $('joy'),
      k = j.firstElementChild;
    if (!G.opt.mob) return;
    document.body.classList.add('mob');
    let id = null;
    const mv = e => {
      const r = j.getBoundingClientRect(),
        x = (e.clientX - r.left - r.width / 2) / (r.width / 2),
        y = (e.clientY - r.top - r.height / 2) / (r.height / 2),
        l = Math.max(1, Math.hypot(x, y));
      G.joy.x = x / l;
      G.joy.y = -y / l;
      G.joy.on = true;
      k.style.transform = `translate(${(x / l) * 38}px,${(y / l) * 38}px)`;
    };
    j.onpointerdown = e => {
      id = e.pointerId;
      j.setPointerCapture(id);
      mv(e);
    };
    j.onpointermove = e => {
      if (e.pointerId == id) mv(e);
    };
    j.onpointerup = j.onpointercancel = () => {
      id = null;
      G.joy.x = G.joy.y = 0;
      G.joy.on = false;
      k.style.transform = '';
    };
    $('bj').onpointerdown = e => {
      e.preventDefault();
      G.jump();
      G.up = true;
    };
    $('bj').onpointerup = $('bj').onpointercancel = $('bj').onpointerleave = () => (G.up = false);
    $('br').onclick = () => {
      G.P.run = !G.P.run;
      $('br').classList.toggle('on', G.P.run);
    };
  }

  // 바탕 지도: 게임 지형을 그대로 위에서 본 그림
  base() {
    const D = this.G.D,
      C = this.G.city,
      m = D.meta,
      W = m.W,
      H = m.H,
      Z = (this.bs = this.G.opt.hi ? 5 : 3),
      q3 = Z / 3,
      c = el('canvas'),
      x = c.getContext('2d');
    c.width = W * Z;
    c.height = H * Z;
    const t = el('canvas');
    t.width = W;
    t.height = H;
    const q = t.getContext('2d'),
      im = q.createImageData(W, H),
      pal = [
        [238, 236, 230],
        [183, 209, 172],
        [209, 225, 186],
        [226, 222, 190],
        [246, 234, 196],
        [226, 228, 228],
      ];
    for (let i = 0; i < W * H; i++) {
      const h = C.h[i],
        X = i % W;
      let p;
      if (h <= 0) {
        const k = clamp(-h / 500, 0, 1);
        p = [lerp(170, 118, k), lerp(212, 178, k), lerp(226, 207, k)];
      } else {
        p = pal[C.lc[i]] || pal[0];
        const s = X < W - 1 && i + W < W * H ? clamp(1 + (C.h[i + 1] - h + (C.h[i + W] - h)) / 1000, 0.84, 1.08) : 1,
          o = C.gid[i] ? 1 : 0.5;
        p = p.map(v => lerp(222, v * s, o));
      }
      im.data.set([p[0], p[1], p[2], 255], i * 4);
    }
    q.putImageData(im, 0, 0);
    x.fillStyle = '#76b2cf';
    x.fillRect(0, 0, W * Z, H * Z);
    x.imageSmoothingQuality = 'high';
    x.filter = `blur(${(Z * 0.55).toFixed(1)}px)`;
    x.drawImage(t, 0, 0, W * Z, H * Z);
    x.filter = 'none';
    const k = Z / m.C,
      tx = v => (v - m.x0) * k + Z / 2,
      tz = v => (v - m.z0) * k + Z / 2;
    x.lineCap = x.lineJoin = 'round';
    for (const cl of [0, 1, 2, 3, 4])
      for (const pass of cl > 1 ? [0, 1] : [1]) {
        x.strokeStyle = pass ? (cl > 1 ? '#fff' : '#fbfbf9') : '#c3c9c8';
        x.lineWidth = ([0.6, 1, 1.8, 2.2, 2.5][cl] + (pass ? 0 : 0.8)) * q3;
        x.beginPath();
        for (const r of D.roads) {
          if (r[0] != cl) continue;
          const f = r[3],
            s = r[1] ? 3 : 2;
          for (let i = 0; i < f.length; i += s) {
            const a = tx(f[i] / 10),
              b = tz(f[i + s - 1] / 10);
            i ? x.lineTo(a, b) : x.moveTo(a, b);
          }
        }
        x.stroke();
      }
    x.strokeStyle = 'rgba(60,84,104,.32)';
    x.lineWidth = 1.1 * q3;
    x.setLineDash([4 * q3, 4 * q3]);
    for (const g of D.gu)
      for (const p of g.p) {
        x.beginPath();
        for (let i = 0; i < p.length; i += 2) x.lineTo(tx(p[i]), tz(p[i + 1]));
        x.closePath();
        x.stroke();
      }
    // 자료가 끝나는 가장자리는 바다색으로 풀어 준다
    x.setLineDash([]);
    for (const [ax, ay, bx, by] of [
      [0, 0, 26 * Z, 0],
      [W * Z, 0, (W - 26) * Z, 0],
      [0, 0, 0, 26 * Z],
      [0, H * Z, 0, (H - 26) * Z],
    ]) {
      const f = x.createLinearGradient(ax, ay, bx, by);
      f.addColorStop(0, 'rgba(118,178,207,1)');
      f.addColorStop(1, 'rgba(118,178,207,0)');
      x.fillStyle = f;
      x.fillRect(0, 0, W * Z, H * Z);
    }
    this.bm = c;
    this.bk = k;
    this.b0 = [m.x0 - Z / 2 / k, m.z0 - Z / 2 / k];
  }

  // 꾸미기
  edit(first) {
    const G = this.G,
      L = { ...G.save.look },
      e = $('edit');
    G.mode = 'edit';
    document.body.classList.add('editing');
    G.V.yaw = G.P.yaw;
    const T = {
        얼굴: [
          ['skin', _('피부')],
          ['hair', _('머리 모양')],
          ['hairC', _('머리 색')],
        ],
        옷: [
          ['top', _('윗옷')],
          ['topC', _('윗옷 색')],
          ['bot', _('아래옷')],
          ['botC', _('아래옷 색')],
        ],
        소품: [['item', _('들고 갈 것')]],
      },
      own = GIFTS.map((g, i) => [g, i]).filter(([g, i]) => (i == WORK ? this.allJobs() : G.save.done[g.id]));
    let tab = '얼굴';
    const draw = () => {
      e.innerHTML = `<h2>${_('누가 떠날까요?')}</h2><input id="nm" maxlength="8" placeholder="${_('이름을 적어 주세요')}" aria-label="${_('이름')}" value="${esc(G.save.name)}"><div class="sg3">${Object.keys(
        T,
      )
        .map(t => `<button data-t="${t}" class="${t == tab ? 'on' : ''}">${_(t)}</button>`)
        .join('')}</div>
        <div class="ops">${T[tab].map(([k, n]) => `<div class="op"><span>${n}</span><div>${OPT[k].map((v, i) => (v[0] == '#' ? `<button class="sw${L[k] == i ? ' on' : ''}" data-k="${k}" data-i="${i}" style="--c:${v}" aria-label="${n} ${i + 1}"></button>` : `<button class="ch${L[k] == i ? ' on' : ''}" data-k="${k}" data-i="${i}">${_(v)}</button>`)).join('')}</div></div>`).join('')}${tab == '소품' ? `<div class="op"><span>${_('골목 기념품')}</span>${own.length ? `<div>${own.map(([g, i]) => `<button class="ch${L.item == 6 + i ? ' on' : ''}" data-k="item" data-i="${6 + i}">${_(g.n)}</button>`).join('')}</div>` : `<p>${_('골목에 불을 다 켜면 하나씩 생겨요.')}</p>`}</div>` : ''}</div>
        <div class="row"><button class="b sq" id="rnd" aria-label="${_('아무렇게나 고르기')}" title="${_('아무렇게나 고르기')}">${ic('dice')}</button><button class="b pri" id="ok">${first ? _('부산역에서 출발') + ic('right', 20) : _('다 됐어요')}</button></div>`;
      $('nm').oninput = q => {
        G.save.name = q.target.value;
      };
      $('rnd').onclick = () => {
        Object.assign(L, randLook());
        G.look({ ...L });
        snd.click();
        draw();
      };
      $('ok').onclick = () => {
        snd.click();
        e.innerHTML = '';
        document.body.classList.remove('editing');
        G.save.seen = 1;
        G.store();
        G.V.yaw = G.P.yaw + Math.PI;
        G.start();
        if (first) this.hello(true);
      };
    };
    e.onclick = q => {
      const t = q.target.closest('[data-t]');
      if (t) {
        tab = t.dataset.t;
        snd.click();
        return draw();
      }
      const b = q.target.closest('[data-k]');
      if (!b) return;
      L[b.dataset.k] = +b.dataset.i;
      G.look({ ...L });
      G.P.emote = 'wave';
      clearTimeout(this.wv);
      this.wv = setTimeout(() => (G.P.emote = ''), 900);
      snd.click();
      draw();
    };
    draw();
  }

  hello(first) {
    this.tT = 1;
    const m = this.G.opt.mob,
      al = first == 'alley',
      h = $('help'),
      r = (k, t, q) => `<dt data-h="${q}">${k}</dt><dd>${t}${ic('check', 15)}</dd>`,
      K = s =>
        s
          .split(' ')
          .map(q => `<kbd>${q}</kbd>`)
          .join('');
    const pd = document.body.classList.contains('pad'),
      jp = _('점프, 공중에서 한 번 더 누르면 갈매기');
    h.innerHTML =
      '<dl>' +
      (pd
        ? r(_('왼쪽 스틱'), _('걷기'), 'walk') +
          r(_('오른쪽 스틱'), _('둘러보기'), 'look') +
          (al ? r(K('A'), _('불 켜기, 말 걸기'), 'act') : r(K('B'), jp, 'gull'))
        : m
          ? r(_('왼쪽 원'), _('걷기'), 'walk') +
            r(_('화면 밀기'), _('둘러보기'), 'look') +
            (al ? '' : r(ic('up', 18), jp, 'gull'))
          : r(K('W A S D'), _('걷기'), 'walk') +
            r(K('Shift'), _('달리기'), 'run') +
            (al ? r(K('E'), _('불 켜기, 말 걸기'), 'act') : r(K('Space'), jp, 'gull')) +
            r(_('끌기'), _('둘러보기'), 'look')) +
      '</dl>';
    h.classList.add('on');
    this.hp = { n: {}, t: first ? 75 : 9 };
    if (first == 'out')
      this.talk(
        _('갈매기'),
        [
          _('골목 밖은 부산 전체예요. 멀리 갈 땐 제 다리를 잡아요. 점프하고 한 번 더 뛰면 돼요.'),
          _('빨간 우체통이 보이면 도장을 찍고, 전구 달린 문이 보이면 골목으로 들어가 봐요.'),
        ],
        null,
        { who: 'gull' },
      );
    else if (first && !al)
      this.talk(
        _('갈매기'),
        [
          _('{n}님, 부산역 도착이에요. 멀리 갈 땐 제 다리를 잡아요. 점프하고 한 번 더 뛰면 돼요.', {
            n: this.G.save.name ? this.G.save.name + (fo() ? '' : ' ') : _('여행자'),
          }),
          _('빨간 우체통이 보이면 도장을 찍고, 전구 달린 문이 보이면 골목으로 들어가 봐요.'),
          _('첫 길은 역 앞에서 원도심까지로 잡아 뒀어요. 지도에서 다른 길로 바꿔도 돼요.'),
        ],
        null,
        { who: 'gull' },
      );
  }
  // 해 본 조작은 하나씩 지운다. 다 해 보거나 시간이 지나면 접는다
  helped(dt) {
    const q = this.hp,
      G = this.G;
    if (!q) return;
    const h = $('help');
    if (!h.classList.contains('on')) {
      this.hp = null;
      return;
    }
    if (this.open || this.tk || G.lock) return;
    const v = Math.hypot(G.P.v.x, G.P.v.z),
      a = !!G.alley,
      on = { walk: v > 1.5, run: v > (a ? 6 : 11), look: G.V.free > 1.45, gull: G.P.st == 'glide', act: q.act };
    for (const e of h.querySelectorAll('dt:not(.ok)')) {
      const k = e.dataset.h;
      if (on[k] && (q.n[k] = (q.n[k] || 0) + dt) > (k == 'gull' || k == 'act' ? 0.05 : 0.5)) {
        e.classList.add('ok');
        snd.tick?.();
      }
    }
    if (!h.querySelector('dt:not(.ok)') && !q.end) {
      q.end = 1;
      q.t = 1.1;
    }
    if ((q.t -= dt) < 0) {
      h.classList.remove('on');
      this.hp = null;
    }
  }
  toast(t, ms = 2600) {
    const e = $('toast');
    this.ta = performance.now();
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(this.tt);
    this.tt = setTimeout(() => e.classList.remove('on'), ms);
  }

  // 말풍선: 글자가 차례로 나오고, 아무 데나 누르면 넘어간다
  talk(who, L, x, o = {}) {
    let i = 0,
      n = 0,
      tm = 0;
    const last = () => i == L.length - 1;
    const e = $('talk'),
      show = q => {
        n = q;
        {
          const A = this.G.alley;
          if (A) A.tkw = n < L[i].length;
        }
        e.querySelector('p').innerHTML = `${esc(L[i].slice(0, n))}<span>${esc(L[i].slice(n))}</span>`;
        e.firstElementChild.classList.toggle('full', n >= L[i].length);
      };
    const draw = () => {
      e.innerHTML = `<div class="bx"><header>${ic({ gull: 'bird', keeper: 'shop', guest: 'man' }[o.who] || 'lamp', 18)}<b>${esc(who)}</b></header><p></p>${o.score ? `<div class="sc">${[1, 2, 3].map(k => `<i class="${k <= o.score ? 'on' : ''}" style="--i:${k}">${ic('man', 22)}</i>`).join('')}<span>${_('손님 {n}명이 찾아와요', { n: o.score })}</span></div>` : ''}<footer><span class="dots">${L.length > 1 ? L.map((_, k) => `<i class="${k == i ? 'on' : ''}"></i>`).join('') : ''}</span>${x && last() ? `<button class="b sm" data-x>${x.k}</button>` : ''}${o.yes && last() ? `<button class="b sm" data-z>${_('나중에')}</button>` : ''}<button class="b sm ink" data-n>${!last() ? _('다음') : o.yes ? _(o.yes) : _('알겠어요')}<kbd>E</kbd></button></footer></div>`;
      show(0);
      clearInterval(tm);
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) show(L[i].length);
      else
        tm = setInterval(() => {
          show(n + (en() ? 2 : 1));
          if (n >= L[i].length) clearInterval(tm);
        }, 22);
    };
    const end = ok => {
      clearInterval(tm);
      {
        const A = this.G.alley;
        if (A) A.tk = null;
      }
      e.classList.remove('on');
      document.body.classList.remove('talking');
      this.tk = null;
      if (this.open == 'talk') this.open = '';
      o.then?.(ok === true);
    };
    const nx = () => {
      if (this.tk != nx) return;
      if (n < L[i].length) {
        clearInterval(tm);
        return show(L[i].length);
      }
      snd.click();
      if (++i < L.length) draw();
      else end(true);
    };
    e.onclick = q => {
      if (q.target.closest('[data-x]')) {
        end();
        return x.f();
      }
      if (q.target.closest('[data-z]')) {
        snd.click();
        return end();
      }
      if (q.target.closest('.bx')) nx();
    };
    {
      const A = this.G.alley;
      if (A && (!o.who || o.who == 'host')) {
        A.tk = A.host.g.position;
        if (!(this.G.V.to?.tk && this.G.V.to.t > 0)) this.G.duo(A.host.g.position, null, 1);
      }
    }
    this.tk = nx;
    this.tkEnd = end;
    this.open = 'talk';
    document.body.classList.add('talking');
    e.classList.add('on');
    draw();
  }
  key(k) {
    if (this.open == 'wage') {
      const f = document.activeElement,
        in_ = $('pan').contains(f) && f.tagName == 'BUTTON';
      if (k == 'Escape') {
        this.G.stroll();
        return true;
      }
      if (['KeyE', 'Enter', 'Space'].includes(k)) {
        if (Date.now() - this.wt > 900) (in_ ? f : $('pan').querySelector('[data-r]')).click();
        return true;
      }
      return false;
    }
    if (this.open == 'talk' && k == 'Escape') {
      this.tkEnd();
      return true;
    }
    if (this.tk && ['KeyE', 'Enter', 'Space'].includes(k)) {
      this.tk();
      return true;
    }
    if (this.open == 'photo') {
      if (k == 'Space' || k == 'Enter') {
        this.snap();
        return true;
      }
      if (k == 'Tab' || k == 'KeyE') {
        this.nextPose();
        return true;
      }
      if (k == 'Escape' || k == 'KeyP') {
        this.photoOff();
        return true;
      }
      return false;
    }
    if (
      this.open &&
      (k == 'Escape' ||
        (k == 'KeyM' && this.open == 'map') ||
        (k == 'KeyB' && this.open == 'book') ||
        (k == 'KeyE' && this.open == 'spot'))
    ) {
      this.close();
      return true;
    }
    return false;
  }
  close() {
    if (this.open != 'wage' && this.G.job?.done) return this.wage(this.G.alley.quest.q, 1);
    const p = $('pan');
    p.classList.remove('on');
    p.inert = true;
    document.body.classList.remove('paneled');
    this.open = '';
    snd.click();
    clearTimeout(this.pt);
    this.pt = setTimeout(() => {
      p.innerHTML = '';
    }, 220);
  }
  panel(k, h) {
    const p = $('pan'),
      same = this.open == k;
    clearTimeout(this.pt);
    if (!same && performance.now() - this.ta > 400) $('toast').classList.remove('on'); // 지나간 알림이 창을 가리지 않게
    this.open = k;
    p.inert = false;
    p.innerHTML = h;
    p.className = 'on ' + k + (same ? ' still' : '');
    document.body.classList.add('paneled');
    p.querySelector('.x')?.addEventListener('click', () => this.close());
    if (document.body.classList.contains('pad'))
      requestAnimationFrame(() => this.open == k && this.G.pad.move(p, 0, 1));
    return p;
  }

  // 할 일 카드: 걷는 길
  course() {
    const G = this.G,
      c = COURSES.find(c => c.id == G.save.course),
      e = $('slip');
    if (!c || G.alley) return;
    const n = c.s.filter(G.doneId).length,
      all = n == c.s.length;
    e.className = this.exp ? 'open' : '';
    e.innerHTML = `<button class="hd" aria-expanded="${this.exp}"><span>${_(c.n)}</span><small>${n}/${c.s.length}</small>${ic('down', 18)}</button><div class="sgb">${c.s.map(i => `<i class="${G.doneId(i) ? 'dn' : G.target == G.byId[i] ? 'nw' : ''}"></i>`).join('')}</div>
      <ol>${c.s
        .map(i => {
          const s = G.byId[i],
            d = G.doneId(i);
          return `<li class="${d ? 'dn' : ''}${G.target == s ? ' nw' : ''}" data-i="${i}"><em>${d ? ic('check', 14) : ''}</em>${esc(nm(s))}</li>`;
        })
        .join('')}</ol>${all ? `<button class="b sm pri">${_('다른 길 고르기')}</button>` : ''}`;
    e.querySelector('.hd').onclick = q => {
      q.currentTarget.blur();
      this.exp = !this.exp;
      snd.click();
      this.course();
    };
    e.querySelector('ol').onclick = q => {
      const l = q.target.closest('li');
      if (!l || l.classList.contains('dn')) return;
      G.target = G.byId[l.dataset.i];
      snd.click();
      this.course();
    };
    const b = e.querySelector('.b');
    if (b) b.onclick = () => this.book('길');
    if (all && !this['cd' + c.id] && G.mode == 'play') {
      this['cd' + c.id] = 1;
      snd.done();
      this.toast(_("'{c}' 길을 다 걸었어요", { c: _(c.n) }));
    }
  }
  alley(on) {
    document.body.classList.toggle('alley', on);
    $('help').classList.remove('on');
    this.am = null;
    this.wl = -1;
    if (!on) {
      $('shop').classList.remove('on');
      this.course();
    }
  }
  // 할 일 카드: 골목지기 쪽지
  errand() {
    const a = this.G.alley,
      e = $('slip');
    if (!a) return;
    const d = this.G.save.done[a.D.id],
      q = a.quest?.q;
    e.className = 'er open' + (q ? ' q' : '');
    this.am2 = q;
    e.innerHTML =
      (q
        ? this.job(q) +
          `<button class="qx" aria-label="${_('그만하기')}" title="${_('그만하기')}">${ic('close', 15)}</button>`
        : this.G.tour
          ? `<div class="tb"><button class="b sm" data-tp>${_('다른 골목 보기')}</button><button class="b sm gh" data-th>${_('처음 화면으로')}</button></div>`
          : `<ol>${a.err.map((s, i) => `<li data-i="${i}" class="${s.on ? 'dn' : ''}${a.sel == s ? ' nw' : ''}">${a.sel == s ? `<em class="cmp">${ARR}</em>` : `<em>${s.on ? ic('check', 14) : ''}</em>`}<span>${esc(nm(s))}<small>${_(s.qt == 'job' ? JOBS[a.D.id].n : JOB[s.qt] || KIND[s.k])}</small></span>${a.sel == s ? `<i>${this.dist(s)}</i>` : ''}</li>`).join('')}</ol>`) +
      `<div class="lt">${wire(a.need, d ? a.need : a.nLit)}<p>${d ? _('골목에 불이 다 켜졌어요') : `${_('불 켠 집')} <b>${Math.min(a.nLit, a.need)}</b> / ${a.need}`}</p></div>`;
    if (a.nLit > this.wl && this.wl >= 0) e.querySelectorAll('.wire g')[a.nLit - 1]?.classList.add('new');
    this.wl = a.nLit;
    const qx = e.querySelector('.qx');
    if (qx)
      qx.onclick = () => {
        snd.click();
        a.quest.drop();
        this.toast(_('부탁을 그만뒀어요. 가게에 다시 가면 받을 수 있어요'));
      };
    const tp = e.querySelector('[data-tp]');
    if (tp) {
      tp.onclick = () => {
        snd.click();
        tp.blur();
        this.pick('al');
      };
      e.querySelector('[data-th]').onclick = () => location.reload();
    }
    const ol = e.querySelector('ol');
    if (ol)
      ol.onclick = q => {
        const l = q.target.closest('li');
        if (l && !a.err[l.dataset.i].on) {
          a.sel = a.err[l.dataset.i];
          this.errand();
          snd.click();
        }
      };
  }

  // 지금 하는 부탁
  job(q) {
    const A = `<em class="cmp">${ARR}</em>`,
      go = (t, s) =>
        `<div class="jb">${A}<span><small>${t}</small><b>${esc(nm(s))}</b></span><i>${this.dist(s)}</i></div>`;
    if (q.k == 'carry') return go(_(q.c ? '커피 배달' : '저녁 배달'), q.to);
    if (q.k == 'find')
      return q.got
        ? go(_('손님 모셔다 드리기'), q.s)
        : `<div class="jb">${A}<span><small>${_('{it} 주인 찾기', { it: q.it })}</small><b class="nr"></b></span></div><p class="who">${looks(
            q.look,
          )
            .map((t, i) => `<span>${i ? '' : `<u style="background:${OPT.topC[q.look.topC]}"></u>`}${t}</span>`)
            .join('')}</p>`;
    if (q.k == 'photo') return go(_('가게 홍보 사진'), q.s);
    if (q.k == 'job') return go(_(JOBS[this.G.alley.D.id].n), q.s);
    return `<div class="jb"><em class="cmp st">${ic('bird', 24)}</em><span><small>${esc(nm(q.s))}</small><b>${_('갈매기 쫓기')}</b></span></div>`;
  }
  // 동네 일 화면: 위에는 할 일, 아래에는 눈금과 누를 단추
  work(J) {
    $('jo')?.remove();
    document.body.classList.toggle('jobbing', !!J);
    this.wj = J;
    if (!J) return;
    const e = el('div');
    e.id = 'jo';
    e.innerHTML =
      '<div class="jsc"></div><header><b></b><p></p><div class="pp"></div></header><div class="jcp"></div><div class="tg"></div><div class="pop"></div><footer><div class="gz"></div><div class="ln"><b></b><div></div></div><div class="ks"></div></footer><button class="b sm gh qt">' +
      _('그만하기') +
      '</button>';
    $('ui').append(e);
    e.querySelector('header b').textContent = _(J.K.n);
    e.querySelector('.qt').onclick = () => {
      snd.click();
      this.workOut();
    };
    const ks = e.querySelector('.ks');
    ks.onpointerdown = q => {
      const b = q.target.closest('button');
      if (!b) return;
      q.preventDefault();
      b.setPointerCapture(q.pointerId);
      J.down(b.dataset.k);
    };
    ks.onpointerup = ks.onpointercancel = q => {
      const b = q.target.closest('button');
      if (b) J.free(b.dataset.k);
    };
    ks.oncontextmenu = q => q.preventDefault();
    J.dirty = 1;
    this.wb = '';
    this.wp = 0;
    this.workT();
  }
  // 키보드: E·스페이스는 가운데, 방향키와 A·D는 좌우
  workOut() {
    const G = this.G,
      Q = G.alley.quest;
    if (G.lock) return;
    if (Q.q?.gig) return G.stroll(1);
    Q.drop();
    this.toast(_('부탁을 그만뒀어요. 가게에 다시 가면 받을 수 있어요'));
  }
  workKey(c, on, rep) {
    const J = this.wj;
    if (!J || !J.me) return false;
    if (c == 'Escape' && on) {
      this.workOut();
      return true;
    }
    const k = {
      KeyE: 'a',
      Enter: 'a',
      Space: 'a',
      ArrowDown: 'a',
      KeyS: 'a',
      ArrowUp: 'a',
      KeyW: 'a',
      ArrowLeft: 'l',
      KeyA: 'l',
      ArrowRight: 'r',
      KeyD: 'r',
    }[c];
    if (!k) return on && /^(Key[MBPF]|Digit)/.test(c);
    if (rep) return true;
    const has = J.K.ks.some(q => q[0] == k);
    if (has) on ? J.down(k) : J.free(k);
    return true;
  }
  workT() {
    const J = this.wj,
      e = $('jo');
    if (!J || !e) return;
    const $q = s => e.querySelector(s);
    if (e.sc != !!J.tel) $q('.jsc').classList.toggle('on', (e.sc = !!J.tel));
    if (e.cp != (J.cap || '')) {
      e.cp = J.cap || '';
      const c = $q('.jcp');
      if (e.cp) c.textContent = _(e.cp);
      c.classList.toggle('on', !!e.cp);
    }
    if (J.dirty) {
      J.dirty = 0;
      this.jh = 0;
      $q('header p').textContent = _(J.hint);
      $q('.pp').innerHTML = J.pp
        .map(v => `<i class="${v == null ? '' : v > 0.8 ? 'g' : v > 0.45 ? 'm' : 'no'}"></i>`)
        .join('');
      const ks = J.K.ks.map(k => (J.btn?.[0] == k[0] ? [k[0], J.btn[1], k[2], 1] : k)),
        h = ks
          .map(
            k =>
              `<button data-k="${k[0]}" class="${k[3] ? 'hot' : ''}"${k[2] ? ` style="--c:${k[2]}"` : ''}><kbd>${{ a: 'E', l: '←', r: '→' }[k[0]]}</kbd><span>${_(k[1])}</span></button>`,
          )
          .join('');
      if (h != this.wb) {
        this.wb = h;
        $q('.ks').innerHTML = h;
      }
    }
    for (const b of $q('.ks').children) {
      b.classList.toggle('on', !!J.k[b.dataset.k]);
      b.classList.toggle('lit', J.lit == b.dataset.k);
    }
    $q('.ks').classList.toggle('mute', !!J.mute);
    const ln = $q('.ln'),
      NL = J.lane;
    ln.classList.toggle('on', !!NL);
    if (NL) {
      const N = ln.lastChild;
      while (N.children.length < NL.length) N.append(el('i'));
      [...N.children].forEach((o, i) => {
        const q = NL[i];
        o.hidden = !q;
        if (!q) return;
        if (o.t != q.l) {
          o.t = q.l;
          o.textContent = _(q.l);
        }
        if (o.className != q.c) o.className = q.c;
        o.style.left = (13 + q.d * 27).toFixed(2) + '%';
      });
    }
    const g = $q('.gz'),
      z = J.gz;
    g.classList.toggle('on', !!z);
    if (z) {
      if (!g.firstChild) g.innerHTML = '<u><s></s><i></i><b></b></u><span></span>';
      g.dataset.k = z.k || '';
      const [u, t] = g.children,
        [s, i, b] = u.children,
        x = v => (clamp(v, 0, 1) * 100).toFixed(2) + '%';
      s.hidden = !z.z;
      if (z.z) {
        s.style.left = x(z.z[0]);
        s.style.width = x(z.z[1] - z.z[0]);
      }
      i.style.width = x(z.f ?? 0);
      b.hidden = z.p == null;
      if (z.p != null) b.style.left = x(z.p);
      u.style.setProperty('--f2', x(z.f2 ?? 0));
      t.innerHTML = z.t ? `<b>${z.t}</b>${z.s || ''}` : '';
    }
    const p = J.pop;
    if (p && p.i != this.wp) {
      this.wp = p.i;
      const o = $q('.pop');
      o.innerHTML = `<b class="${p.q > 0.8 ? 'g' : p.q > 0.45 ? 'm' : 'no'}">${esc(p.t)}</b>`;
    }
    const T = $q('.tg'),
      v = this.v4 || (this.v4 = this.G.cam.position.clone());
    while (T.children.length < J.tags.length) T.append(el('div'));
    [...T.children].forEach((o, i) => {
      const t = J.tags[i];
      if (!t) {
        o.hidden = true;
        return;
      }
      o.hidden = false;
      if (o.h != t.h) {
        o.h = t.h;
        o.innerHTML = '<p>' + t.h + '</p><u><i></i></u>';
      }
      o.lastChild.hidden = t.p == null;
      if (t.p != null) o.lastChild.firstChild.style.width = (clamp(t.p, 0, 1) * 100).toFixed(1) + '%';
      v.set(t.x, t.y, t.z).project(this.G.cam);
      /* 여럿이 함께 외칠 때 화면 밖 사람 것은 접는다 */ if (J.tags.length > 1 && Math.abs(v.x) > 0.96) {
        o.hidden = true;
        return;
      }
      const w = o.offsetWidth / 2 + 10,
        h = o.offsetHeight,
        x = clamp(((v.x + 1) / 2) * innerWidth, w, innerWidth - w),
        hd = this.jh || (this.jh = $q('header').getBoundingClientRect());
      let y = Math.max(innerHeight <= 480 ? 100 : 150, ((1 - v.y) / 2) * innerHeight);
      /* 왼쪽 위 안내 칸과 겹치면 그 아래로 내린다 */ if (x - w < hd.right && y - h < hd.bottom + 4)
        y = hd.bottom + h + 12;
      o.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    });
    J.view?.(e);
  }
  // 아래쪽 눈금: 국물과 온기, 또는 남은 생선
  meter() {
    const q = this.G.alley?.quest?.q,
      e = $('qm'),
      k = q && (q.k == 'carry' || q.k == 'gull') && !this.open ? q.k + (q.c || '') : '';
    if (k != this.mk) {
      this.mk = k;
      e.classList.toggle('on', !!k);
      if (k)
        e.innerHTML =
          q.k == 'carry'
            ? `<span class="so">${ic('soup', 22)}<b>${_(q.c ? '커피' : '국물')}</b><u><i></i></u></span><span class="ho">${ic('fire', 22)}<b>${_('온기')}</b><u><i></i></u></span>`
            : `<span class="fi">${q.fish.map(() => `<i>${ic('fish', 22)}</i>`).join('')}</span><span class="ti"><u><i></i></u></span>`;
    }
    if (!k) return;
    if (q.k == 'carry') {
      const [a, b] = e.children,
        w = (o, v) => {
          o.lastChild.firstChild.style.transform = `scaleX(${v.toFixed(3)})`;
          o.classList.toggle('low', v < 0.38);
        };
      w(a, q.soup);
      w(b, q.hot);
      a.classList.toggle('sp', q.sp > 0);
    } else {
      e.querySelectorAll('.fi i').forEach((o, i) => o.classList.toggle('no', i >= q.n));
      e.querySelector('.ti u i').style.transform = `scaleX(${clamp(q.T / this.G.alley.quest.TT, 0, 1).toFixed(3)})`;
    }
  }

  spot(s, nw, live) {
    const G = this.G,
      S = G.save.stamps,
      n = Object.values(S).filter(t => t <= (S[s.id] || 9e15)).length,
      L = G.D.spots.filter(q => q.gu == s.gu),
      k = L.filter(q => S[q.id]).length,
      t = live && nw && G.target && !G.alley ? G.target : null;
    const p = this.panel(
      'spot',
      `<article class="cd ${live ? 'sd' : 'two pcd'}" role="dialog" aria-label="${esc(nm(s))}">${X()}<div class="sl">${live ? '' : '<div class="ph"></div>'}${stamp(nm(s), gu(s.gu), s.k, day(S[s.id] || Date.now()))}<small>${_('도장 {n}개째', { n })}</small></div><div class="sr"><small>${esc(gu(s.gu))} <b class="gn">${k == L.length ? _('명소를 다 돌았어요') : `${k}/${L.length}`}</b></small><h2>${esc(nm(s))}</h2><p>${esc(des(s))}</p><dl>${[
        ['여는 때', inf(s.open)],
        ['쉬는 날', inf(s.off)],
        ['요금', inf(s.fee)],
        ['가는 길', way(s.tr)],
      ]
        .map(a => [_(a[0]), a[1]])
        .filter(a => a[1])
        .map(a => `<dt>${a[0]}</dt><dd>${esc(a[1])}</dd>`)
        .join(
          '',
        )}</dl><div class="row"><button class="b pri" data-c>${_('계속 걷기')}</button><a class="b" target="_blank" rel="noopener" href="${kmap(s)}">${ic('pin', 18)}${_('카카오맵')}</a></div>${t ? `<div class="nx"><span>${_('다음')}</span><b>${esc(nm(t))}</b><i>${this.dist(t)}</i></div>` : ''}</div></article>`,
    );
    p.classList.toggle('live', !!live);
    p.querySelector('[data-c]').onclick = () => this.close();
    if (nw) p.querySelector('.stp').classList.add('hit');
    const f = p.querySelector('.ph');
    if (f) G.thumbs.put(f, s.id, 400, 440);
    return p.firstElementChild;
  }
  // 화면에 들어오는 그림부터 채운다
  pics(g, z, on) {
    const T = this.G.thumbs;
    T.clear();
    const io = new IntersectionObserver(
      E => {
        for (const e of E)
          if (e.isIntersecting) {
            io.unobserve(e.target);
            const id = +e.target.dataset.pic;
            T.put(e.target, id, z, z, on(id));
          }
      },
      { root: g, rootMargin: '160px' },
    );
    g.querySelectorAll('[data-pic]').forEach(e => io.observe(e));
  }
  shop(s) {
    const G = this.G,
      e = $('shop'),
      has = () => G.save.cart.some(c => c.n == s.n && c.ad == s.ad);
    const d = () => {
      const h = has();
      e.innerHTML = `<small>${_(KIND[s.k])}<span> · ${esc(cat(s.s))}</span>${fo() ? `<i lang="ko"> · ${esc(s.n)}</i>` : ''}</small><h3>${esc(nm(s))}${fo() ? `<i lang="ko">${esc(s.n)}</i>` : ''}</h3><p>${esc(adr(s.ad))}</p>${s.hs ? `<p class="hz">${ic('lamp', 15)}${esc(G.alley.hs.n)}</p>` : ''}<div class="row"><button class="b${h ? '' : ' pri'}">${ic(h ? 'check' : 'book', 18)}${_(h ? '담았어요' : '수첩에 담기')}</button><a class="b sq" target="_blank" rel="noopener" href="${ksea(s)}" aria-label="${_('카카오맵에서 찾기')}" title="${_('카카오맵에서 찾기')}">${ic('pin', 20)}</a></div>${s == G.alley?.jobAt && !G.relay ? `<button class="b jw">${ic('work', 18)}${_(JOBS[G.alley.D.id].n)}<small>${G.save.jp?.[G.alley.D.id] != null ? _('최고 {n}점', { n: G.save.jp[G.alley.D.id] }) : _('30초')}</small></button>` : ''}`;
      const jw = e.querySelector('.jw');
      if (jw)
        jw.onclick = () => {
          e.classList.remove('on');
          G.gig(G.alley.D.id);
        };
      e.querySelector('button').onclick = q => {
        q.currentTarget.blur();
        this.toast(G.cart(s) ? _('{s}, 수첩에 담았어요', { s: nm(s) }) : _('수첩에서 뺐어요'));
        d();
      };
    };
    d();
    clearTimeout(this.sht);
    e.classList.add('on');
    this.sh = s;
    this.zT = 0;
  }
  // 밤 장면 자막
  cap(N) {
    let c = $('cap');
    if (!N) {
      if (c) {
        c.classList.remove('on');
        setTimeout(() => c.remove(), 500);
      }
      return;
    }
    c?.remove();
    c = el('div', '', `<h2>${_(N.n)}</h2><p>${_(N.d)}</p>`);
    c.id = 'cap';
    document.getElementById('ui').append(c);
    setTimeout(() => c.classList.add('on'), 60);
  }
  golmokDone(a) {
    const G = this.G,
      D = a.D,
      Y = G.relay,
      shot = this.view(900, 300),
      gi = GI[D.id],
      gf = GIFTS[gi],
      nw = G.save.cust[D.id] || 0,
      look = { ...G.save.look, item: 6 + gi, yaw: 0 },
      back = ['ibagu', 'huinnyeoul', 'mangmi', 'haeridan'].includes(D.id),
      W = walkway(a.err.map(G.item)),
      R = kwalk(W),
      q = R && (Y || !G.opt.mob) && qr(R),
      last = Y && G.D.alleys.every(b => G.save.done[b.id]),
      HS = a.hs && !over(a.hs) && a.slots.some(s => s.hs) ? a.slots.filter(s => s.hs) : null;
    const p = this.panel(
      'done',
      `<article class="cd fin" role="dialog" aria-label="${_('골목 완성')}"><header style="--v:url(${shot})">${wire(12, 12, 560)}${HS ? `<small class="ev">${esc(a.hs.n)}</small>` : ''}<h2>${_('{a}에<br>불이 다 들어왔어요', { a: nm(a.meta) })}</h2><p>${_('오늘 다녀간 손님 {n}명', { n: `<b>${nw}</b>` })}</p><div class="sl">${stamp(nm(a.meta), gu(D.gu), 'alley', day(Date.now()))}</div></header><div class="sr"><div class="gf"><span></span><div><small>${_('골목 기념품')}</small><h3>${_(gf.n)}</h3><p>${_(gf.d)}</p>${Y ? '' : `<button class="b sm ink" data-w>${_('바로 쓰기')}</button>`}</div></div><div class="rt"><div><h3>${_('오늘 도운 세 집')}</h3><ol>${W.map((s, i) => `<li><i>${i + 1}</i><div><b>${esc(nm(s))}</b><small>${fo() ? esc(s.n) + ' · ' : ''}${_(KIND[s.k])}</small><span>${esc(adr(s.ad))}</span></div></li>`).join('')}</ol></div>${q ? `<figure><canvas></canvas><figcaption>${_('폰으로 찍으면<br>걸어가는 길이 열려요')}</figcaption></figure>` : R ? `<a class="b" target="_blank" rel="noopener" href="${R}">${ic('route', 18)}${_('걸어가는 길 보기')}</a>` : ''}</div><div class="row">${Y ? `<button class="b pri" data-n>${_(last ? '마지막 장면 보기' : '다음 사람에게 넘기기')}</button><button class="b" data-m>${_('더 둘러보기')}</button>` : `<button class="b pri" data-s>${HS ? _('함께하는 {n}곳 수첩에 담기', { n: HS.length }) : _('세 집 수첩에 담기')}</button><button class="b" data-m>${_('더 둘러보기')}</button><button class="b" data-o>${_('골목 나가기')}</button>`}</div></div></article>`,
    );
    const c = G.portrait(look, 132, 150, { yaw: back ? Math.PI - 0.7 : 0.45, ...(gf.hat ? { z: 4.5, y: 0.91 } : {}) });
    p.querySelector('.gf>span').append(c);
    if (q) {
      const u = 6,
        k = p.querySelector('.rt canvas');
      k.width = k.height = q.n * u;
      k.style.width = k.style.height = q.n * Math.max(2, Math.floor(186 / q.n)) + 'px';
      drawQR(k.getContext('2d'), q, 0, 0, u);
    }
    p.querySelector('.stp').classList.add('hit');
    snd.stamp();
    const on = (k, f) => {
      const b = p.querySelector(`[data-${k}]`);
      if (b) b.onclick = f;
    };
    on('w', q => {
      G.look({ ...G.save.look, item: 6 + gi });
      snd.click();
      q.target.innerHTML = ic('check', 16) + _('쓰는 중');
      q.target.disabled = true;
    });
    // 담은 다음에는 같은 단추로 영수증을 바로 볼 수 있다
    on('s', q => {
      const b = q.currentTarget;
      if (b.dataset.k) {
        this.ra = D.n;
        return this.book('담은 가게');
      }
      for (const s of HS || a.err) if (!G.save.cart.some(c => c.n == s.n && c.ad == s.ad)) G.cart(s);
      b.dataset.k = 1;
      b.innerHTML = ic('receipt', 18) + _('영수증 보기');
    });
    on('m', () => this.close());
    on('o', () => {
      this.close();
      G.leave();
    });
    on('n', () => {
      if (last) return this.close();
      snd.click();
      G.next();
    });
  }
  // 밤 엽서. 골목의 밤 장면에서 한 장씩 모은다
  night(id) {
    const G = this.G,
      a = G.byId[id],
      N = NIGHT[id],
      p = this.panel(
        'night',
        `<article class="cd nc" role="dialog" aria-label="${_('밤 엽서')}">${X()}<img src="${G.nite[id]}" alt=""><div class="sr"><small>${esc(nm(a))} · ${gu(a.gu)}</small><h2>${_(N.n)}</h2><p>${_(N.d)}</p><div class="row"><button class="b pri" data-v>${ic('camera', 18)}${_('엽서로 저장')}</button><button class="b" data-g>${_('이 골목으로 가기')}</button><button class="b" data-q>${ic('qr', 18)}${_('입구 안내판')}</button><button class="b" data-b>${_('수첩으로')}</button></div></div></article>`,
      );
    p.querySelector('[data-q]').onclick = () => {
      snd.click();
      this.sign(id);
    };
    p.querySelector('[data-v]').onclick = async () =>
      this.save(await this.postcard(id), `${_('부산골목')}-${nm(a)}.png`);
    p.querySelector('[data-b]').onclick = () => this.book('골목');
    p.querySelector('[data-g]').onclick = () => {
      this.close();
      if (G.alley) return this.toast(_('골목에서 나가면 지도가 길을 알려 줘요'));
      G.target = a;
      this.course();
      this.toast(_('{s}까지 안내할게요', { s: nm(a) }));
    };
  }
  // 골목 입구나 가게 계산대에 세울 A4 안내판. QR을 찍으면 이 게임이 그 골목에서 바로 열린다. 길에 붙는 것이라 늘 여러 말을 같이 적는다
  link(id) {
    return /^http/.test(location.protocol) ? location.origin + location.pathname + '#' + id : '';
  }
  // 안내판에 넣는 골목 그림. 크게 찍어 둔 밤 그림을 쓰고, 없으면 내가 모은 엽서, 그것도 없으면 고르기 화면의 작은 그림을 쓴다
  async nite(id) {
    const G = this.G,
      get = async u => {
        const im = new Image();
        im.src = u;
        await im.decode();
        return im;
      };
    for (const u of [window.__D?.[`night/${id}.webp`] || `night/${id}.webp`, G.nite[id]])
      if (u)
        try {
          return await get(u);
        } catch {}
    const im = await get(getComputedStyle($('al0')).backgroundImage.slice(5, -2)),
      i = G.D.alleys.findIndex(a => a.id == id),
      w = im.width / 4,
      h = im.height / 3,
      c = el('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(im, (i % 4) * w, ((i / 4) | 0) * h, w, h, 0, 0, w, h);
    return c;
  }
  async board4(id, u = this.link(id), ad = u) {
    const G = this.G,
      a = G.byId[id],
      c = el('canvas'),
      x = c.getContext('2d'),
      W = (c.width = 1654),
      H = (c.height = 2339),
      m = 116,
      ph = 1024,
      im = await this.nite(id);
    const T = (t, X, Y, f, k) => {
        x.font = f;
        x.fillStyle = k;
        x.fillText(t, X, Y);
      },
      fit = (t, w, s, f) => {
        do x.font = `${s}px ${f}`;
        while (x.measureText(t).width > w && --s > 20);
        return s;
      };
    x.fillStyle = '#fbf8ef';
    x.fillRect(0, 0, W, H);
    const s = Math.max(W / im.width, ph / im.height);
    x.imageSmoothingQuality = 'high';
    x.save();
    x.beginPath();
    x.rect(0, 0, W, ph);
    x.clip();
    x.drawImage(im, (W - im.width * s) / 2, (ph - im.height * s) / 2, im.width * s, im.height * s);
    x.restore();
    const s1 = fit(a.n, W - m * 2, 170, 'Dandi');
    T(a.n, m - 6, ph + 206, `${s1}px Dandi`, '#13212c');
    T(`${NAME[id]}, ${GU[a.gu]}`, m, ph + 294, '600 40px Pretendard', '#6d695c');
    // 오른쪽 QR
    const q = qr(u || location.href.slice(0, 60)),
      k = Math.floor(560 / q.n),
      z = q.n * k,
      X = W - m - z,
      Y = ph + 392;
    if (u) drawQR(x, q, X, Y, k);
    else {
      x.strokeStyle = '#b9b3a1';
      x.lineWidth = 4;
      x.setLineDash([16, 12]);
      x.strokeRect(X, Y, z, z);
      x.setLineDash([]);
      x.textAlign = 'center';
      T('QR', X + z / 2, Y + z / 2 + 18, '56px Dandi', '#b9b3a1');
      x.textAlign = 'left';
    }
    // 왼쪽 안내
    const w = X - m - 70,
      s2 = fit('이 골목에 불을 켜 보세요', w, 76, 'Dandi');
    T('이 골목에 불을 켜 보세요', m, Y + 62, `${s2}px Dandi`, '#d5341f');
    let y = Y + 150;
    x.font = '500 42px Pretendard';
    for (const t of ['폰 카메라로 QR을 찍으면 게임 속 이 골목이 바로 열려요. 설치 없이 5분이면 돼요.'])
      for (const l of lines(x, t, w)) {
        T(l, m, y, '500 42px Pretendard', '#24313a');
        y += 62;
      }
    y += 34;
    x.font = '500 33px Pretendard';
    for (const l of lines(
      x,
      'Scan to step into this alley and turn its lights back on. Free, no install, about five minutes.',
      w,
    )) {
      T(l, m, y, '500 33px Pretendard', '#6d695c');
      y += 48;
    }
    // 골목에 온 사람만 찍을 수 있는 발도장
    mark(x, m + 45, y + 36, 45, 0, '#1d5f8a');
    T('여기 와야만 찍히는 발도장이 있어요', m + 114, y + 30, '600 36px Pretendard', '#1d5f8a');
    T('Collect a stamp you can only get right here', m + 114, y + 70, '500 27px Pretendard', '#6d695c');
    // QR을 못 찍는 사람을 위해 주소도 적는다
    if (ad) {
      const h = ad.replace(/^https?:\/\//, '');
      let f = 33;
      do x.font = `600 ${f}px Pretendard`;
      while (x.measureText(h).width > w && --f > 16);
      T(h, m, Y + z - 4, `600 ${f}px Pretendard`, '#13212c');
    }
    SIGN.forEach(([t, f], i) => T(t, m, Y + z + 58 + i * 41, `500 28px Pretendard,${f}`, '#6d695c'));
    x.fillStyle = '#ded8c6';
    x.fillRect(m, H - 190, W - m * 2, 3);
    T('부산 골목 한 바퀴', m, H - 104, '56px Dandi', '#13212c');
    x.textAlign = 'right';
    T('가게 이름은 모두 실제 상호예요', W - m, H - 122, '500 31px Pretendard', '#24313a');
    T('Shop names in the game are all real', W - m, H - 78, '500 27px Pretendard', '#6d695c');
    x.textAlign = 'left';
    return c;
  }
  // pk: 골목 고르기에서 왔는지. 돌아갈 곳이 다르다
  async sign(id, pk) {
    const G = this.G,
      a = G.byId[id],
      c = await this.board4(id),
      u = this.link(id),
      p = this.panel(
        'sign',
        `<article class="cd sn" role="dialog" aria-label="${_('입구 안내판')}">${X()}<div class="sl"></div><div class="sr"><small>${esc(nm(a))}</small><h2>${_('입구 안내판')}</h2><p>${_('골목 입구나 가게 계산대에 세워 두세요. 지나가던 사람이 폰으로 찍으면 이 골목이 바로 열려요. A4 한 장 크기예요.')}</p>${u ? `<p class="u">${esc(u.replace(/^https?:\/\//, ''))}</p>` : `<p class="nt">${_('지금은 파일로 열려 있어서 QR에 넣을 주소가 없어요. 인터넷 주소로 열면 저장할 수 있어요.')}</p>`}<div class="row"><button class="b pri" data-v${u ? '' : ' disabled'}>${ic('camera', 18)}${_('그림으로 저장')}</button>${u ? `<button class="b" data-u>${ic('qr', 18)}${_('주소 복사')}</button>` : ''}<button class="b" data-h>${ic('gift', 18)}${_('행사용으로 만들기')}</button><button class="b" data-b>${_(pk || !G.nite[id] ? '골목 고르기' : '엽서로 돌아가기')}</button></div></div></article>`,
      );
    p.querySelector('.sl').append(c);
    p.querySelector('[data-h]').onclick = () => {
      snd.click();
      fest(this, id, pk);
    };
    if (u)
      p.querySelector('[data-u]').onclick = async () => {
        await copy(far(u), p);
        snd.click();
        this.toast(_('주소를 복사했어요'));
      };
    p.querySelector('[data-v]').onclick = () => this.save(c, `${_('부산골목')}-${nm(a)}-${_('입구 안내판')}.png`);
    p.querySelector('[data-b]').onclick = () => {
      snd.click();
      pk || !G.nite[id] ? this.pick('sign') : this.night(id);
    };
  }
  async postcard(id) {
    const G = this.G,
      a = G.byId[id],
      N = NIGHT[id],
      c = el('canvas'),
      x = c.getContext('2d'),
      im = new Image();
    im.src = G.nite[id];
    await im.decode();
    c.width = 1280;
    c.height = 1000;
    x.fillStyle = '#fbf8ef';
    x.fillRect(0, 0, 1280, 1000);
    x.drawImage(im, 40, 40, 1200, 750);
    x.fillStyle = '#24313a';
    x.textBaseline = 'alphabetic';
    x.font = '72px "Nanum Pen Script"';
    x.fillText(_(N.n), 52, 862);
    x.fillStyle = '#5f5c50';
    x.font = '500 23px Pretendard';
    lines(x, _(N.d), 800)
      .slice(0, 3)
      .forEach((t, i) => x.fillText(t, 54, 902 + i * 33));
    x.textAlign = 'right';
    x.fillStyle = '#24313a';
    x.font = '700 28px Dandi';
    x.fillText(nm(a), 1228, 858);
    x.font = '600 21px Pretendard';
    x.fillStyle = '#8b8778';
    x.fillText(gu(a.gu), 1228, 892);
    x.fillText(`${_('부산 골목 한 바퀴')} · ${day(G.save.done[id] || Date.now())}`, 1228, 924);
    if (G.save.foot[id]) mark(x, 1142, 138, 74, G.save.foot[id], 'rgba(255,255,255,.94)', 0.1);
    return c;
  }
  // 다 밝힌 부산을 크게 깔고 열두 장을 그 아래에 모은 포스터
  async poster() {
    const G = this.G,
      S = G.save,
      c = el('canvas'),
      x = c.getContext('2d'),
      W = 1800,
      bh = 840,
      m = 60,
      g = 18,
      w = (W - m * 2 - g * 5) / 6,
      h = w * 0.625,
      y0 = bh + 38,
      pic = async (k, X, Y, w, h, r) => {
        if (!G.nite[k]) return 0;
        const im = new Image();
        im.src = G.nite[k];
        await im.decode();
        x.save();
        x.beginPath();
        x.roundRect(X, Y, w, h, r);
        x.clip();
        const s = Math.max(w / im.width, h / im.height);
        x.drawImage(im, X + (w - im.width * s) / 2, Y + (h - im.height * s) / 2, im.width * s, im.height * s);
        x.restore();
        return 1;
      };
    c.width = W;
    c.height = bh + 38 + 2 * (h + 84) + 58;
    x.fillStyle = '#111d27';
    x.fillRect(0, 0, W, c.height);
    await pic('all', 0, 0, W, bh, 0);
    let q = x.createLinearGradient(0, bh - 420, 0, bh);
    q.addColorStop(0, 'rgba(17,29,39,0)');
    q.addColorStop(0.72, 'rgba(17,29,39,.78)');
    q.addColorStop(1, '#111d27');
    x.fillStyle = q;
    x.fillRect(0, bh - 420, W, 421);
    x.textBaseline = 'alphabetic';
    x.fillStyle = '#fff';
    x.font = '124px Dandi';
    x.fillText(_('부산의 밤'), m - 4, bh - 74);
    x.fillStyle = '#d3dce1';
    x.font = '500 29px Pretendard';
    x.fillText(
      [
        G.relay ? _('이어서 밝힌 사람 {n}명', { n: G.people() }) : S.name && _('불 켠 사람 {n}', { n: S.name }),
        _('다녀간 손님 {n}명', { n: G.guests() }),
        G.catN() && _('만난 고양이 {n}마리', { n: G.catN() }),
      ]
        .filter(Boolean)
        .join('   '),
      m,
      bh - 10,
    );
    x.textAlign = 'right';
    x.fillText(day(S.fin || Date.now()), W - m, bh - 10);
    x.textAlign = 'left';
    const L = G.D.alleys.slice().sort((a, b) => (S.done[a.id] || 9e15) - (S.done[b.id] || 9e15));
    for (const [i, a] of L.entries()) {
      const X = m + (i % 6) * (w + g),
        Y = y0 + ((i / 6) | 0) * (h + 84);
      if (!(await pic(a.id, X, Y, w, h, 12))) {
        x.fillStyle = '#1c2c38';
        x.beginPath();
        x.roundRect(X, Y, w, h, 12);
        x.fill();
        x.fillStyle = '#7f909b';
        x.font = '500 17px Pretendard';
        x.textAlign = 'center';
        lines(x, _('골목에서 밤 장면을 보면 엽서가 생겨요'), w - 50).forEach((t, k, A) =>
          x.fillText(t, X + w / 2, Y + h / 2 + 6 + (k - (A.length - 1) / 2) * 25),
        );
        x.textAlign = 'left';
      }
      const fc = G.relay?.done[a.id]?.f;
      if (fc) {
        const im = new Image();
        im.src = fc;
        await im.decode();
        const r = 34,
          cx = X + w - r - 10,
          cy = Y + h - r - 10;
        x.save();
        x.beginPath();
        x.arc(cx, cy, r + 3, 0, 7);
        x.fillStyle = '#fff';
        x.fill();
        x.beginPath();
        x.arc(cx, cy, r, 0, 7);
        x.clip();
        x.drawImage(im, cx - r, cy - r, r * 2, r * 2);
        x.restore();
      }
      let f = 27;
      do x.font = `${f}px Dandi`;
      while (x.measureText(nm(a)).width > w - 4 && --f > 16);
      x.fillStyle = '#fff';
      x.fillText(nm(a), X + 2, Y + h + 34);
      f = 18;
      do x.font = `500 ${f}px Pretendard`;
      while (x.measureText(_(NIGHT[a.id].n)).width > w - 4 && --f > 12);
      x.fillStyle = '#93a3ae';
      x.fillText(_(NIGHT[a.id].n), X + 2, Y + h + 60);
    }
    x.fillStyle = '#93a3ae';
    x.font = '500 20px Pretendard';
    x.fillText(`${_('부산 골목 한 바퀴')}   ${_('간판은 모두 실제 부산 가게예요')}`, m + 2, c.height - 26);
    return c;
  }
  async grand() {
    const G = this.G,
      c = await this.poster(),
      p = this.panel(
        'grand',
        `<article class="cd gd" role="dialog" aria-label="${_('부산의 밤')}">${X()}<div class="gp"></div><div class="row"><button class="b pri" data-v>${ic('camera', 18)}${_('포스터로 저장')}</button><button class="b" data-m>${_(G.relay || G.tour ? '처음 화면으로' : '계속 둘러보기')}</button></div></article>`,
      );
    p.querySelector('.gp').append(c);
    p.querySelector('[data-v]').onclick = () => this.save(c, `${_('부산골목')}-${_('부산의 밤')}.png`);
    p.querySelector('[data-m]').onclick = () => (G.tour ? location.reload() : this.close());
  }
  setting() {
    const G = this.G,
      p = this.panel(
        'set',
        `<article class="cd st" role="dialog" aria-label="${_('설정')}">${X()}<h2>${_('설정')}</h2>${[
          ['효과음', 's'],
          ['음악', 'b'],
        ]
          .map(
            a =>
              `<div class="ln"><span>${_(a[0])}</span><button class="tg" data-${a[1]} role="switch" aria-label="${_(a[0])}"><i></i></button></div>`,
          )
          .join(
            '',
          )}<div class="ln col"><span>${_('말')}</span><div class="sg3 lg">${LANGS.map(l => `<button data-l="${l[0]}" lang="${l[2]}" class="${l[0] == lang.v ? 'on' : ''}">${l[1]}</button>`).join('')}</div></div><div class="ln col"><span>${_('시간')}</span><div class="sg3">${[
          ['흐르게', -1],
          ['아침', 8.5],
          ['한낮', 12],
          ['노을', 18.4],
          ['밤', 21.5],
        ]
          .map(a => `<button data-t="${a[1]}">${_(a[0])}</button>`)
          .join(
            '',
          )}</div></div><div class="ln"><span>${_('캐릭터')}</span><button class="b sm" data-e>${_('모습 바꾸기')}</button></div><div class="ln"><span>${_('여럿이 이어 밝히기')}<small>${_('행사장에서 한 사람이 골목 하나씩')}</small></span>${G.relay ? `<button class="b sm" data-c>${_('새로 시작')}</button>` : ''}<button class="tg${G.relay ? ' on' : ''}" data-y role="switch" aria-checked="${!!G.relay}" aria-label="${_('여럿이 이어 밝히기')}"><i></i></button></div><div class="ln"><span>${_('다 밝힌 부산 둘러보기')}<small>${_('밤 풍경과 마지막 장면을 바로 봐요. 내 기록은 그대로예요')}</small></span><button class="b sm" data-u>${_(G.tour ? '원래 게임으로' : '열기')}</button></div><p class="src">${_('지도와 건물 © OpenStreetMap 기여자(ODbL). 땅 높이는 AWS Terrain Tiles(Mapzen). 명소는 부산광역시 명소 정보, 가게는 소상공인시장진흥공단 상가정보 2026년 9월분이에요. 그사이 문을 닫았거나 옮긴 가게가 있을 수 있으니 가기 전에 꼭 확인해 주세요. 불 꺼진 사정과 부탁, 사람들이 하는 말은 지어낸 이야기예요. 높이는 산이 잘 보이게 실제보다 높였어요. 제목 글씨는 부산광역시가 만든 부산단디고딕이에요.')} ${_('위치는 내 둘레를 보고 발도장을 찍을 때만 이 기기에서 쓰고, 저장하거나 보내지 않아요.')}</p></article>`,
      );
    const d = () => {
      const s = p.querySelector('[data-s]');
      s.classList.toggle('on', !!snd.on);
      s.setAttribute('aria-checked', !!snd.on);
      const q = p.querySelector('[data-b]');
      q.classList.toggle('on', !!bgm.on);
      q.setAttribute('aria-checked', !!bgm.on);
      p.querySelectorAll('[data-t]').forEach(b =>
        b.classList.toggle('on', G.flow ? b.dataset.t == '-1' : +b.dataset.t == G.fix),
      );
    };
    d();
    p.querySelector('.cd').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.u != null) {
        snd.click();
        return G.setTour(!G.tour);
      }
      if (b.dataset.s != null) {
        snd.toggle();
        d();
      }
      if (b.dataset.b != null) {
        bgm.toggle();
        d();
      }
      if (b.dataset.l) return this.tongue(b.dataset.l);
      if (b.dataset.y != null) {
        snd.click();
        if (G.relay && !b.dataset.k) {
          b.dataset.k = 1;
          return this.toast(_('한 번 더 누르면 꺼져요. 켜 둔 골목은 남아 있어요.'));
        }
        G.setRelay(!G.relay);
      }
      if (b.dataset.c != null) {
        snd.click();
        if (b.dataset.k) return G.setRelay(1, 1);
        b.dataset.k = 1;
        b.textContent = _('다 지우고 새로 시작');
      }
      if (b.dataset.t) {
        const t = +b.dataset.t;
        G.flow = t < 0;
        if (t >= 0) G.tod = G.fix = t;
        d();
      }
      if (b.dataset.e != null) {
        if (G.alley) return this.toast(_('골목에서 나간 다음 바꿀 수 있어요'));
        this.close();
        G.P.yaw = 0;
        this.edit();
      }
    };
  }

  // 지도 · 지하철
  map(mode = 'map', from) {
    const G = this.G,
      D = G.D,
      m = D.meta,
      W = m.W * m.C,
      H = m.H * m.C,
      at = G.alley ? G.alley.meta : G.P.p,
      mt = mode == 'metro',
      F = '13px Dandi';
    const p = this.panel(
        'map',
        `<div class="mp${mt ? ' mt' : ''}" role="dialog" aria-label="${_('부산 지도')}"><svg id="mv" viewBox="0 0 10 10"><image x="${this.b0[0]}" y="${this.b0[1]}" width="${W}" height="${H}"/><g id="mg"></g></svg>
      <header><h2>${mt ? _('{s}에서 어디로 갈까요?', { s: esc(stn(from)) }) : _('부산 지도')}</h2><div class="fl">${[
        ['spot', '명소'],
        ['al', '골목'],
        ['st', '지하철'],
      ]
        .map(a => `<button class="on ${a[0]}" data-f="${a[0]}">${_(a[1])}</button>`)
        .join('')}</div></header>${X()}
      <div class="zm"><button data-z="in" aria-label="${_('크게')}">${ic('plus', 20)}</button><button data-z="out" aria-label="${_('작게')}">${ic('minus', 20)}</button><button data-z="me" aria-label="${_('내 위치로')}">${ic('here', 20)}</button>${able() && !G.relay && !mt ? `<button data-z="near" aria-label="${_('내 둘레 보기')}" title="${_('내 둘레 보기')}">${ic('foot', 22)}</button>` : ''}</div><aside id="mi"></aside></div>`,
      ),
      v = $('mv'),
      g = $('mg');
    this.bu = this.bu || this.bm.toDataURL('image/jpeg', 0.86);
    v.querySelector('image').setAttribute('href', this.bu);
    let h = '';
    for (const q of D.gu) h += `<text class="gu" x="${q.x}" y="${q.z}">${gu(q.n)}</text>`;
    h += '<g class="st">';
    for (const l of D.lines)
      for (const a of l.path) {
        let s = '';
        for (let i = 0; i < a.length; i += 2) s += a[i] + ' ' + a[i + 1] + ' ';
        h += `<polyline points="${s}" class="ca"/><polyline points="${s}" stroke="${l.c}"/>`;
      }
    G.city.st.forEach(
      (s, i) =>
        (h += `<g class="mk stn" data-t="st" data-i="${i}" data-x="${s.x}" data-z="${s.z}"><circle r="${s.l.length > 1 ? 5.5 : 4}" stroke="${s.l[0].c}"/><text y="-10">${esc(nm(s))}</text></g>`),
    );
    h += '</g><g class="spot">';
    D.spots.forEach(
      (s, i) =>
        (h += `<g class="mk sp${G.save.stamps[s.id] ? ' dn' : ''}" data-t="spot" data-i="${i}" data-x="${s.x}" data-z="${s.z}"><circle r="12" class="hit"/><circle r="5"/><text y="-11">${esc(nm(s))}</text></g>`),
    );
    h += '</g><g class="al">';
    D.alleys.forEach((s, i) => {
      const w = tw(nm(s), F) + 30;
      h += `<g class="mk ga${G.save.done[s.id] ? ' dn' : ''}" data-t="al" data-i="${i}" data-x="${s.x}" data-z="${s.z}"><line x2="0" y2="0"/><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12"/><circle cx="${-w / 2 + 12}" r="3.6"/><text x="${7}" y="4.600">${esc(nm(s))}</text></g>`;
    });
    h += `</g><g class="mk rl" style="display:none" data-x="0" data-z="0"><circle r="17"/><circle r="7"/></g><g class="mk me" data-x="${at.x}" data-z="${at.z}"><circle r="17"/><path d="M0-11 8 8 0 4-8 8z" transform="rotate(${180 - G.P.yaw * 57.3})"/></g>`;
    g.innerHTML = h;

    let pick = null,
      rl = null,
      b = v.getBoundingClientRect(),
      as = b.width / b.height,
      w = mt ? 640 : Math.min(900, b.width * 0.72),
      cx = at.x,
      cz = at.z;
    const mk = [...g.querySelectorAll('.mk')],
      ga = mk.filter(e => e.classList.contains('ga'));
    // 골목 이름표가 겹치면 위아래로 벌린다
    const spread = k => {
      const L = ga.map(e => ({
        e,
        x: e.dataset.x / k,
        y: e.dataset.z / k,
        w: e.querySelector('rect').width.baseVal.value / 2,
        d: 0,
      }));
      L.push({ x: at.x / k, y: at.z / k, w: 18, d: 0, fix: 1 });
      if (rl) L.push({ x: rl.x / k, y: rl.z / k, w: 18, d: 0, fix: 1 });
      if (pick) L.push({ x: pick.x / k, y: pick.z / k - 14, w: pick.w, d: 0, fix: 1 });
      for (let t = 0; t < 40; t++) {
        let mvd = 0;
        for (let i = 0; i < L.length; i++)
          for (let j = 0; j < i; j++) {
            const p = L[i],
              q = L[j];
            if (Math.abs(p.x - q.x) > p.w + q.w + 2) continue;
            const gap = p.y + p.d - q.y - q.d,
              ov = (p.fix || q.fix ? 31 : 27) - Math.abs(gap);
            if (ov <= 0.1) continue;
            const s = (gap || 0.1) > 0 ? 1 : -1,
              f = p.fix || q.fix ? 1 : 0.5;
            if (!p.fix) p.d += s * ov * f;
            if (!q.fix) q.d -= s * ov * f;
            mvd = 1;
          }
        if (!mvd) break;
      }
      for (const o of L) {
        if (o.fix) continue;
        const c = Math.abs(o.d) > 3;
        o.e.setAttribute(
          'transform',
          `translate(${o.e.dataset.x} ${o.e.dataset.z}) scale(${k}) translate(0 ${o.d.toFixed(1)})`,
        );
        const l = o.e.querySelector('line');
        l.setAttribute('y2', -o.d);
        l.style.display = c ? '' : 'none';
      }
    };
    const up = () => {
      b = v.getBoundingClientRect();
      as = b.width / b.height;
      w = clamp(w, 120, Math.max(W, H * as) * 1.02);
      cx = clamp(cx, m.x0, m.x0 + W);
      cz = clamp(cz, m.z0, m.z0 + H);
      v.setAttribute('viewBox', `${cx - w / 2} ${cz - w / as / 2} ${w} ${w / as}`);
      const k = w / b.width;
      mk.forEach(e => e.setAttribute('transform', `translate(${e.dataset.x} ${e.dataset.z}) scale(${k})`));
      spread(k);
      v.style.setProperty('--k', k);
      v.classList.toggle('near', k < 0.42);
      v.classList.toggle('stn1', k < (mt ? 0.75 : 0.5));
    };
    up();
    const zoom = (f, ox = 0, oz = 0) => {
      w *= f;
      cx += ox * (1 - f);
      cz += oz * (1 - f);
      up();
    };
    this.mapBy = (x, z, f) => {
      cx += x * w;
      cz += z * w;
      f ? zoom(f) : up();
    };
    this.mapTo = (x, z) => {
      cx = x;
      cz = z;
      up();
    };
    this.mapMe = q => {
      const e = g.querySelector('.rl'),
        n = b.width < 761 && b.height > 480;
      rl = q;
      e.dataset.x = q.x;
      e.dataset.z = q.z;
      e.style.display = '';
      g.appendChild(e);
      w = Math.min(w, n ? 170 : 320);
      /* 카드가 덮은 자리를 빼고 남은 곳 한가운데에 둔다 */ const k = w / b.width;
      cx = q.x - (n ? 0 : ($('mi').offsetWidth / 2) * k);
      cz = q.z + (n ? ($('mi').offsetHeight / 2 - 50) * k : 0);
      up();
    };
    let dr = null,
      mv = 0,
      pd = 0;
    const ps = new Map();
    v.onpointerdown = e => {
      ps.set(e.pointerId, [e.clientX, e.clientY]);
      dr = [e.clientX, e.clientY];
      mv = 0;
    };
    v.onpointermove = e => {
      if (!ps.has(e.pointerId)) return;
      ps.set(e.pointerId, [e.clientX, e.clientY]);
      if (ps.size == 2) {
        const [a, c] = [...ps.values()],
          d = Math.hypot(a[0] - c[0], a[1] - c[1]);
        if (pd) zoom(pd / d);
        pd = d;
        mv = 9;
        return;
      }
      const k = w / b.width;
      cx -= (e.clientX - dr[0]) * k;
      cz -= (e.clientY - dr[1]) * k;
      mv += Math.abs(e.clientX - dr[0]) + Math.abs(e.clientY - dr[1]);
      dr = [e.clientX, e.clientY];
      if (mv > 4) up();
    };
    v.onpointerup =
      v.onpointercancel =
      v.onpointerleave =
        e => {
          ps.delete(e.pointerId);
          pd = 0;
        };
    v.onwheel = e => {
      e.preventDefault();
      const k = w / b.width;
      zoom(
        e.deltaY > 0 ? 1.16 : 1 / 1.16,
        (e.clientX - b.left - b.width / 2) * k,
        (e.clientY - b.top - b.height / 2) * k,
      );
    };
    p.querySelector('.zm').onclick = e => {
      const z = e.target.closest('button')?.dataset.z;
      if (!z) return;
      snd.click();
      if (z == 'near') return this.near();
      if (z == 'me') {
        cx = at.x;
        cz = at.z;
        up();
      } else zoom(z == 'in' ? 0.7 : 1 / 0.7);
    };

    const info = $('mi'),
      near = s =>
        G.city.st.reduce(
          (a, q) => {
            const d = Math.hypot(q.x - s.x, q.z - s.z);
            return d < a[0] ? [d, q] : a;
          },
          [1e9, null],
        );
    const sel = (t, i) => {
      const o = g.querySelector('.sel');
      if (o) {
        o.classList.remove('sel');
        o.pa.appendChild(o);
      }
      const e = g.querySelector(`[data-t=${t}][data-i="${i}"]`);
      if (e) {
        e.pa = e.parentNode;
        e.classList.add('sel');
        g.appendChild(e);
      }
      const s = t == 'st' ? G.city.st[i] : t == 'al' ? D.alleys[i] : D.spots[i],
        ds = Math.hypot(s.x - at.x, s.z - at.z);
      if (t == 'st') {
        const r = from ? this.route(from, s) : null;
        info.innerHTML = `<small>${s.l.map(l => `<em style="background:${l.c}">${_(l.n)}</em>`).join('')}</small><h3>${esc(stn(s))}</h3><p>${from && from != s ? (r ? _('{n}정거장', { n: r.n }) + (r.t ? _(', {n}번 갈아타기', { n: r.t }) : '') : _('이 노선으로는 바로 이어지지 않아요. 걸어서 갈아타는 셈 치고 데려다 줄게요.')) : from == s ? _('지금 있는 역이에요.') : _('여기서 {d}', { d: km(ds) })}</p><div class="row"><button class="b pri" ${from == s ? 'disabled' : ''}>${_('이 역으로 가기')}</button></div>`;
        info.querySelector('button').onclick = () => {
          this.close();
          G.goStation(s, from);
        };
      } else {
        const [nd, ns] = near(s),
          al = t == 'al',
          ok = al ? G.save.done[s.id] : G.save.stamps[s.id],
          lit = G.save.lit[s.id]?.length;
        info.innerHTML = `${al ? '' : '<div class="ph"></div>'}<small>${esc(gu(s.gu))}${G.save.foot[s.id] ? ' · ' + _('발도장') + ' ' + day(G.save.foot[s.id]) : ok ? ' · ' + _('다녀왔어요') : ''}</small><h3>${esc(nm(s))}</h3><p>${al ? (lit ? _('불 켠 집 {n}곳', { n: lit }) : _('아직 불을 켠 집이 없어요')) : esc(des(s, 86))}</p><p class="d">${_('여기서 {d}', { d: km(ds) })} · ${_('{s}에서 {d}', { s: esc(stn(ns)), d: km(nd) })}</p><div class="row"><button class="b pri" data-g>${ic('route', 18)}${_('길 안내')}</button><button class="b" data-s>${_('{s}으로 가기', { s: esc(stn(ns)) })}</button></div>`;
        if (!al) G.thumbs.put(info.querySelector('.ph'), s.id, 344, 136);
        info.querySelector('[data-g]').onclick = () => {
          G.target = s;
          this.close();
          this.course();
          if (G.alley) this.toast(_('골목에서 나가면 안내할게요'));
        };
        info.querySelector('[data-s]').onclick = () => {
          this.close();
          G.target = s;
          G.goStation(ns, from);
        };
      }
      pick = t == 'al' ? null : { x: s.x, z: s.z, w: tw(nm(s), '15px Dandi') / 2 + 4 };
      up();
      info.classList.remove('on');
      info.offsetWidth;
      info.classList.add('on');
    };
    v.onclick = e => {
      const q = e.target.closest('.mk');
      if (mv > 5 || !q || !q.dataset.t) {
        if (mv <= 5) info.classList.remove('on');
        return;
      }
      snd.click();
      sel(q.dataset.t, +q.dataset.i);
    };
    p.querySelector('.fl').onclick = e => {
      const f = e.target.dataset.f;
      if (f) {
        snd.click();
        e.target.classList.toggle('on');
        g.querySelector('g.' + f).style.display = e.target.classList.contains('on') ? '' : 'none';
      }
    };
    if (!mt && G.target && !G.alley) {
      const i = D.spots.indexOf(G.target);
      i >= 0 ? sel('spot', i) : sel('al', D.alleys.indexOf(G.target));
    }
  }
  route(a, b) {
    if (a == b) return { n: 0, t: 0 };
    const st = this.G.city.st;
    if (!this.gr) {
      this.gr = new Map(st.map(s => [s, []]));
      for (const l of this.G.D.lines) {
        let p = null;
        for (const s of l.st) {
          const q = st.find(o => o.n == s.n && o.l.includes(l));
          if (p && q) {
            this.gr.get(p).push([q, l]);
            this.gr.get(q).push([p, l]);
          }
          p = q || p;
        }
      }
    }
    const D = new Map(),
      Q = [[0, 0, a, null]];
    while (Q.length) {
      Q.sort((x, y) => x[0] - y[0]);
      const [c, n, s, l, t = 0] = Q.shift();
      if (s == b) return { n, t };
      const k = s.n + (l?.id || '') + s.x;
      if (D.has(k)) continue;
      D.set(k, 1);
      for (const [q, m] of this.gr.get(s) || []) {
        const x = l && l != m ? 1 : 0;
        Q.push([c + 1 + x * 4, n + 1, q, m, t + x]);
      }
    }
    return null;
  }
  // 지하철 안내판: 앞뒤 역이 같이 보인다
  async ride(s, from) {
    const e = $('ride'),
      l = s.l.find(q => from?.l.includes(q)) || s.l[0],
      i = l.st.findIndex(q => q.n == s.n),
      a = l.st[i - 1],
      b = l.st[i + 1];
    e.innerHTML = `<div class="sg" style="--c:${l.c}"><small>${_(l.n)}</small><h2>${esc(nm(s))}</h2><p>${esc(fo() ? s.n : s.en || '')}</p><div class="tr"><span>${esc(a ? nm(a) : '')}</span><i></i><span>${esc(b ? nm(b) : '')}</span></div></div>`;
    e.classList.add('on');
    await new Promise(r => setTimeout(r, 2000));
    setTimeout(() => e.classList.remove('on'), 420);
  }

  // 수첩
  book(tab = '도장') {
    const G = this.G,
      S = G.save,
      D = G.D,
      ns = Object.keys(S.stamps).length,
      nd = Object.keys(S.done).length,
      cd = c => c.s.filter(G.doneId).length;
    const T = [
      ['도장', 'stamp', ns],
      ['골목', 'lamp', nd],
      ...(G.relay ? [] : [['동네 일', 'work', D.alleys.filter(a => S.job?.[a.id]).length]]),
      ['길', 'route', COURSES.filter(c => cd(c) == c.s.length).length],
      ['담은 가게', 'receipt', S.cart.length],
      ['사진', 'camera', S.photos.length],
    ];
    const p = this.panel(
        'book',
        `<article class="bk" role="dialog" aria-label="${_('수첩')}">${X()}<nav><h2>${_('수첩')}</h2>${T.map(t => `<button data-tab="${t[0]}" class="${t[0] == tab ? 'on' : ''}">${ic(t[1], 20)}<span>${_(t[0])}</span><small>${t[2]}</small></button>`).join('')}</nav><div class="pg"></div></article>`,
      ),
      g = p.querySelector('.pg');
    p.querySelector('nav').onclick = e => {
      const b = e.target.closest('[data-tab]');
      if (b) {
        snd.click();
        this.book(b.dataset.tab);
      }
    };
    const hd = (t, n, all) => `<h2>${t}<span class="nw"><b>${n}</b>${all ? `<small>/ ${all}</small>` : ''}</span></h2>`;
    const go = s => {
      G.target = s;
      this.close();
      this.course();
      this.toast(_('{s}까지 안내할게요', { s: nm(s) }));
    };
    if (tab == '도장') {
      const F = Object.keys(S.foot)
          .filter(i => G.byId[i])
          .sort((a, b) => S.foot[b] - S.foot[a]),
        nb = able() && !G.relay;
      g.innerHTML =
        hd(_('{n}의 도장', { n: esc(S.name || _('여행자')) }), ns, D.spots.length) +
        (nb || F.length
          ? `<section class="fts">${ic('foot', 30)}<div><b>${_('발도장')}${F.length ? `<i>${F.length}</i>` : ''}</b><p>${_('진짜 부산에서 그 자리에 서면 찍을 수 있어요.')}</p></div>${nb ? `<button class="b sm ink" data-near>${_('내 둘레 보기')}</button>` : ''}${
              F.length
                ? `<ul>${F.slice(0, 8)
                    .map(i => `<li>${esc(nm(G.byId[i]))}<small>${day(S.foot[i])}</small></li>`)
                    .join('')}</ul>`
                : ''
            }</section>`
          : '') +
        [...new Set(D.spots.map(s => s.gu))]
          .map(u => {
            const L = D.spots.filter(s => s.gu == u);
            return [L.filter(s => S.stamps[s.id]).length, u, L];
          })
          .sort((a, b) => b[0] - a[0])
          .map(
            ([k, u, L]) =>
              `<h3>${gu(u)}<small>${k}/${L.length}</small></h3><div class="sts">${L.map(s => mini(s, s.k, S.stamps[s.id], `data-id="${s.id}"`, S.foot[s.id] || S.foot[ALS.find(a => a.n == s.n)?.id])).join('')}</div>`,
          )
          .join('');
      g.onclick = e => {
        if (e.target.closest('[data-near]')) {
          snd.click();
          return this.near();
        }
        const b = e.target.closest('[data-id]');
        if (!b) return;
        const s = G.byId[b.dataset.id];
        S.stamps[s.id] ? this.spot(s) : go(s);
      };
      this.pics(g, 96, id => !!S.stamps[id]);
    }
    if (tab == '골목') {
      const np = D.alleys.filter(a => G.nite[a.id]).length;
      g.innerHTML =
        hd(_('불 켠 골목'), nd, D.alleys.length) +
        (nd
          ? `<h3>${_('밤 엽서')}<small>${np}/${D.alleys.length}</small></h3>${S.fin || nd == D.alleys.length ? `<div class="row gq">${S.fin ? `<button class="b sm ink" data-p>${_('열두 장 모아 보기')}</button>` : ''}<button class="b sm${S.fin ? '' : ' ink'}" data-f>${_(S.fin ? '마지막 장면 다시 보기' : '마지막 장면 보기')}</button></div>` : `<p class="nt gq">${_('골목을 다 밝히면 밤 엽서가 한 장씩 생겨요. 열두 장이 모이면 부산 전체에 불이 들어와요.')}</p>`}`
          : '') +
        `<div class="gl">${D.alleys
          .map(a => {
            const d = S.done[a.id],
              n = (S.lit[a.id] || []).length;
            const c = S.cust[a.id] || 0,
              g = GIFTS[GI[a.id]];
            const pv = G.nite[a.id];
            return `<button class="${d ? 'dn' : ''}${pv ? ' np' : ''}" data-a="${a.id}">${pv ? `<div class="pv" style="background-image:url(${pv})"></div>` : ''}${wire(8, d ? 8 : Math.min(7, n), 232)}${S.foot[a.id] ? `<u class="fo">${ic('foot', 16)}${day(S.foot[a.id])}</u>` : ''}<b>${esc(nm(a))}</b><span>${gu(a.gu)} · ${d || n ? _('손님 {n}명', { n: c }) : _('아직 어두워요')}</span><em>${ic('gift', 16)}${_(g.n)}<i>${ic('cat', 16)}${(S.cats[a.id] || []).length}/3</i></em></button>`;
          })
          .join('')}</div>`;
      if (nd) {
        const w = el('div', 'gs');
        for (const a of D.alleys)
          if (S.done[a.id]) w.append(this.wear(GI[a.id], ['ibagu', 'huinnyeoul', 'mangmi', 'haeridan'].includes(a.id)));
        if (this.allJobs()) w.append(this.wear(WORK));
        g.append(el('h3', '', _('받은 기념품')), w);
      }
      g.onclick = e => {
        const b = e.target.closest('[data-a],[data-p],[data-f]');
        if (!b) return;
        if (b.dataset.p != null) return this.grand();
        if (b.dataset.f != null) return G.grand();
        const a = b.dataset.a;
        if (G.nite[a]) {
          snd.click();
          this.night(a);
        } else go(G.byId[a]);
      };
    }
    if (tab == '동네 일') {
      const n = D.alleys.filter(a => S.job?.[a.id]).length;
      g.innerHTML =
        hd(_('해 본 동네 일'), n, D.alleys.length) +
        `<p class="nt gq">${_(n == D.alleys.length ? '열두 가지를 다 해 봤어요. 누르면 언제든 다시 할 수 있어요.' : '누르면 바로 그 골목으로 가서 일을 도와요. 열두 가지를 다 하면 일꾼 수건을 받아요.')}</p>` +
        this.jobs();
      if (this.allJobs()) {
        const w = el('div', 'gs');
        w.append(this.wear(WORK));
        g.append(el('h3', '', _('받은 기념품')), w);
      }
      g.onclick = e => {
        const b = e.target.closest('[data-j]');
        if (b) G.gig(b.dataset.j);
      };
    }
    if (tab == '길') {
      g.innerHTML =
        `<h2>${_('걷는 길')}</h2><div class="cs">` +
        COURSES.map(c => {
          const n = cd(c),
            on = c.id == S.course;
          return `<section class="${on ? 'on' : ''}"><div><b>${_(c.n)}</b><p>${_(c.d)}</p></div><button class="b sm${on ? '' : ' ink'}" data-c="${c.id}"${on ? ' disabled' : ''}>${on ? `${_('걷는 중')} ${n}/${c.s.length}` : _('이 길로 걷기')}</button><ol>${c.s.map(i => `<li class="${G.doneId(i) ? 'dn' : ''}">${esc(nm(G.byId[i]))}</li>`).join('')}</ol></section>`;
        }).join('') +
        '</div>';
      g.onclick = e => {
        const c = e.target.closest('[data-c]')?.dataset.c;
        if (c) {
          S.course = c;
          G.store();
          G.pickTarget();
          this.close();
        }
      };
    }
    if (tab == '담은 가게') {
      const A = [...new Set(S.cart.map(s => s.al))].reverse();
      if (!A.includes(this.ra)) this.ra = A[0];
      const L = walkway(S.cart.filter(s => s.al == this.ra)),
        R = kwalk(L);
      g.innerHTML =
        hd(_('진짜로 가 볼 집'), S.cart.length) +
        (L.length
          ? `${A.length > 1 ? `<div class="chp">${A.map(a => `<button data-a="${esc(a)}" class="${a == this.ra ? 'on' : ''}">${esc(an(a))}<small>${S.cart.filter(s => s.al == a).length}</small></button>`).join('')}</div>` : ''}<div class="rc"><div><canvas></canvas><button class="b" data-v>${ic('receipt', 18)}${_('영수증으로 저장')}</button></div><div class="ls">${L.map(s => `<div><i>${L.length > 1 ? L.indexOf(s) + 1 : ic('pin', 14)}</i><p><b>${esc(nm(s))}</b><small>${_(KIND[s.k])}</small><span>${esc(adr(s.ad))}</span></p><a class="b sm" target="_blank" rel="noopener" href="${ksea(s)}">${_('찾기')}</a><button class="b sm sq" data-d="${S.cart.indexOf(s)}" aria-label="${_('{n} 빼기', { n: esc(nm(s)) })}" title="${_('빼기')}">${ic('trash', 16)}</button></div>`).join('')}${R ? `<a class="b pri" target="_blank" rel="noopener" href="${R}">${ic('route', 18)}${_(L.length > 1 ? '이 순서로 걸어가기' : '여기까지 길 찾기')}</a><p class="nt">${_(L.length > 7 ? '카카오맵이 열려요. 한 번에 일곱 집까지 이어 줘요.' : '카카오맵이 열려요. 번호는 가까운 순서로 이은 거예요.')}</p>` : ''}</div></div>`
          : `<p class="em">${_('골목에서 마음에 드는 가게를 담으면 여기 모여요. 주소와 길 찾기까지 그대로 들고 나갈 수 있어요.')}</p>`);
      const c = g.querySelector('canvas');
      if (c) this.receipt(c, L, R);
      g.onclick = e => {
        const d = e.target.closest('button')?.dataset;
        if (!d) return;
        if (d.a) {
          this.ra = d.a;
          snd.click();
          this.book(tab);
        }
        if (d.d) {
          S.cart.splice(+d.d, 1);
          G.store();
          this.book(tab);
        }
        if (d.v != null) this.save(c, `${_('부산골목')}-${an(this.ra)}.png`);
      };
    }
    if (tab == '사진')
      g.innerHTML =
        hd(_('찍은 사진'), S.photos.length) +
        (S.photos.length
          ? `<div class="ph">${S.photos.map(q => `<img src="${q}" alt="">`).join('')}</div>`
          : `<p class="em">${_(G.opt.mob ? '위쪽 사진 단추를 누르면 찍을 수 있어요. 찍은 사진은 엽서로 저장돼요.' : 'P를 누르면 사진을 찍을 수 있어요. 찍은 사진은 엽서로 저장돼요.')}</p>`);
  }
  receipt(c, L, R) {
    const S = this.G.save,
      w = 560,
      q = R && qr(R),
      u = q && Math.max(4, Math.floor(345 / q.n)),
      F = S.foot[ALS.find(a => a.n == this.ra)?.id],
      h = (q ? 483 + q.n * u : 391) + L.length * 78 + (F ? 118 : 0);
    c.width = w;
    c.height = h;
    const x = c.getContext('2d'),
      INK = '#2a2a28',
      tx = (t, X, Y, f, a = 'left', k = INK) => {
        x.font = f;
        x.textAlign = a;
        x.fillStyle = k;
        x.fillText(t, X, Y);
      },
      ln = y => {
        x.strokeStyle = INK;
        x.lineWidth = 1.5;
        x.setLineDash([6, 5]);
        x.beginPath();
        x.moveTo(36, y);
        x.lineTo(w - 36, y);
        x.stroke();
        x.setLineDash([]);
      };
    x.fillStyle = '#fdfcf7';
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < w; i += 20)
      for (const [a, b] of [
        [h, h - 10],
        [0, 10],
      ]) {
        x.beginPath();
        x.moveTo(i, a);
        x.lineTo(i + 10, b);
        x.lineTo(i + 20, a);
        x.fill();
      }
    x.globalCompositeOperation = 'source-over';
    const P = 'Pretendard',
      an0 = this.ra;
    tx(_('부산 골목 한 바퀴'), w / 2, 72, '36px Dandi', 'center');
    tx(`${an(an0)} · ${day(Date.now())}`, w / 2, 104, `600 17px ${P}`, 'center', '#666');
    ln(128);
    let y = 166;
    // 골목에 직접 와서 찍은 발도장. 가게에서 보고 진짜 들른 손님인지 안다
    if (F) {
      mark(x, 92, 187, 45, F, '#1d5f8a');
      tx(_('이 골목에 직접 왔어요'), 158, 182, `800 20px ${P}`);
      tx(_('발도장 {t}', { t: when2(F) }), 158, 210, `600 17px ${P}`, 'left', '#666');
      ln(246);
      y += 118;
    }
    L.forEach((s, i) => {
      const k = _(KIND[s.k]);
      x.font = `600 17px ${P}`;
      const kw = x.measureText(k).width;
      let f = 25;
      x.font = `${f}px Dandi`;
      const n = `${L.length > 1 ? i + 1 + '. ' : ''}${nm(s)}`;
      while (x.measureText(n).width > w - 92 - kw && f > 16) x.font = `${--f}px Dandi`;
      tx(n, 36, y, `${f}px Dandi`);
      tx(k, w - 36, y, `600 17px ${P}`, 'right', '#666');
      let a = (fo() && nm(s) != s.n ? s.n + ' · ' : '') + adr(s.ad);
      x.font = `400 16px ${P}`;
      while (x.measureText(a).width > w - 72) a = a.slice(0, -1);
      tx(a, 36, y + 26, `400 16px ${P}`, 'left', '#666');
      y += 78;
    });
    ln(y - 20);
    if (q) {
      tx(
        _(L.length > 1 ? '폰으로 찍으면 걸어가는 길이 이어져요' : '폰으로 찍으면 가는 길이 나와요'),
        w / 2,
        y + 20,
        `700 18px ${P}`,
        'center',
      );
      drawQR(x, q, ((w - q.n * u) / 2) | 0, y + 44, u, INK);
      y += 88 + q.n * u;
      ln(y - 20);
    }
    for (const [a, b] of [
      [_('다녀간 손님'), _('{n}명', { n: this.G.guests() })],
      [_('불 켠 골목'), _('{n}곳', { n: Object.keys(S.done).length })],
      [_('찍은 도장'), _('{n}개', { n: Object.keys(S.stamps).length })],
      [_('만난 고양이'), _('{n}마리', { n: this.G.catN() })],
    ]) {
      tx(a, 36, y + 16, `600 18px ${P}`);
      tx(b, w - 36, y + 16, `800 18px ${P}`, 'right');
      y += 31;
    }
    ln(y + 4);
    tx(_('가기 전에 영업 여부를 꼭 확인하세요'), w / 2, y + 38, `400 16px ${P}`, 'center', '#666');
    tx(_('상가정보 2026년 9월 기준'), w / 2, y + 62, `400 14px ${P}`, 'center', '#999');
  }
  save(c, n) {
    return keep(c, n);
  }
  photo(q) {
    const G = this.G;
    if (G.P.st == 'glide') return this.toast(_('내려와서 찍어 볼까요?'));
    this.open = 'photo';
    this.pq = q || null;
    $('ck').innerHTML = q ? ['간판', '주인', '나'].map(t => `<span>${ic('check', 16)}${_(t)}</span>`).join('') : '';
    G.shot = true;
    this.pi = 0;
    G.pose = 'pose';
    document.body.classList.add('shoot');
    G.P.yaw = G.V.yaw;
    G.me.g.rotation.y = G.V.yaw;
    this.vd = G.V.d;
    G.V.d = G.alley ? 3.8 : 5;
    G.V.pitch = 0.12;
    if (q) {
      const s = q.s;
      G.V.yaw = s.a + 0.5;
      G.P.yaw = s.a + 0.2;
      G.V.t.copy(G.P.p);
      G.V.d = 3.1;
      if (!G.save.pr.ph) {
        G.save.pr.ph = 1;
        this.toast(
          _(G.opt.mob ? '두 손가락을 오므리면 물러서고, 끌면 돌아가요' : '휠을 굴리면 물러서고, 끌면 돌아가요'),
        );
      }
    }
  }
  nextPose() {
    const p = ['pose', 'wave', 'dance', 'idle', 'air'];
    this.pi = (this.pi + 1) % p.length;
    this.G.pose = p[this.pi];
    snd.click();
  }
  photoOff() {
    const G = this.G;
    this.pq = null;
    G.shot = false;
    G.pose = '';
    this.open = '';
    G.V.d = this.vd;
    document.body.classList.remove('shoot');
  }
  place() {
    const G = this.G;
    if (this.pq) return nm(this.pq.s);
    if (G.alley) return nm(G.alley.meta);
    const p = G.P.p;
    let b = null,
      d = 26;
    for (const s of [...G.D.spots, ...G.D.alleys]) {
      const q = Math.hypot(s.x - p.x, s.z - p.z);
      if (q < d) {
        d = q;
        b = s;
      }
    }
    return b ? nm(b) : this.gn(p);
  }
  // 서 있는 구 이름. 지도에는 김해, 양산, 울주 땅도 조금 들어 있다
  gn(p) {
    const C = this.G.city;
    return gu(C.gu(p.x, p.z)) || _(C.T(p.x, p.z) > 0.25 ? '부산 바깥' : '부산 앞바다');
  }
  // 지금 화면을 그림으로 떠 둔다
  // 세로 화면을 그대로 자르면 가운데 띠만 남으니, 그림 비율로 한 번 더 그려서 뜬다
  view(w, h) {
    const G = this.G,
      s = G.R.domElement,
      c = el('canvas'),
      x = c.getContext('2d'),
      t = w / h,
      tall = innerWidth / innerHeight < t * 0.7;
    c.width = w;
    c.height = h;
    if (tall) G.size(w, h);
    G.step(0);
    let sw = s.width,
      sh = sw / t;
    if (sh > s.height) {
      sh = s.height;
      sw = sh * t;
    }
    x.drawImage(s, (s.width - sw) / 2, (s.height - sh) * 0.5, sw, sh, 0, 0, w, h);
    if (tall) {
      G.size();
      G.step(0);
    }
    return c.toDataURL('image/jpeg', 0.86);
  }
  snap() {
    const G = this.G,
      src = G.R.domElement;
    G.step(0);
    const W = 1200,
      H = 800,
      c = el('canvas');
    c.width = W + 80;
    c.height = H + 190;
    const x = c.getContext('2d');
    x.fillStyle = '#fbf8ef';
    x.fillRect(0, 0, c.width, c.height);
    const a = src.width / src.height,
      t = W / H;
    let sw = src.width,
      sh = src.height,
      sx = 0,
      sy = 0;
    if (a > t) {
      sw = sh * t;
      sx = (src.width - sw) / 2;
    } else {
      sh = sw / t;
      sy = (src.height - sh) / 2;
    }
    x.drawImage(src, sx, sy, sw, sh, 40, 40, W, H);
    x.fillStyle = '#24313a';
    x.font = '64px "Nanum Pen Script"';
    x.textBaseline = 'middle';
    x.fillText(_('{p}에서', { p: this.place() }), 52, H + 108);
    x.textAlign = 'right';
    x.font = '600 22px Pretendard';
    x.fillStyle = '#8b8778';
    x.fillText(`${_('부산 골목 한 바퀴')} · ${day(Date.now())}`, W + 28, H + 112);
    snd.shutter();
    const f = $('photo');
    f.classList.add('fl');
    setTimeout(() => f.classList.remove('fl'), 260);
    const s = el('canvas');
    s.width = 480;
    s.height = (480 * c.height) / c.width;
    s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
    G.save.photos.unshift(s.toDataURL('image/jpeg', 0.8));
    G.save.photos.length = Math.min(12, G.save.photos.length);
    G.store();
    this.lastShot = c;
    const n = this.place();
    const v = $('toast');
    v.innerHTML = `${_('엽서로 만들었어요')} <button class="b sm">${_('파일로 저장')}</button>`;
    v.classList.add('on');
    clearTimeout(this.tt);
    this.tt = setTimeout(() => v.classList.remove('on'), 5000);
    v.querySelector('button').onclick = () => this.save(c, `${_('부산골목')}-${n}.png`);
    if (this.pq && G.alley) G.alley.quest.shot();
  }
  // 매 프레임
  frame(dt, act) {
    const G = this.G;
    if (G.mode != 'play') return;
    if (this.wj) this.workT();
    const a = $('act'),
      k = act && !this.open ? act.k + (act.s?.n || '') + act.l : '';
    if (k != this.ak) {
      this.ak = k;
      a.classList.toggle('on', !!k);
      if (k) {
        a.querySelector('i').textContent = act.s ? (act.k == 'st' ? stn(act.s) : nm(act.s)) : act.n;
        a.querySelector('b').textContent = _(act.l);
      }
      if (this.sh && (!act || act.s != this.sh)) {
        clearTimeout(this.sht);
        this.sht = setTimeout(() => {
          $('shop').classList.remove('on');
          this.sh = null;
        }, 700);
      } else clearTimeout(this.sht);
    }
    if (this.pq && G.alley) {
      const o = G.alley.quest.judge();
      [...$('ck').children].forEach((c, i) => c.classList.toggle('on', !!o[i]));
    }
    const e = $('en'),
      gl = G.P.st == 'glide' || G.P.en < 0.98;
    e.classList.toggle('on', gl && !G.alley);
    if (gl) e.querySelector('i').style.width = G.P.en * 100 + '%';
    this.helped(dt);
    this.meter();
    this.labels();
    this.mini();
    if ((this.tT += dt) < 0.25) return;
    this.tT = 0;
    const p = G.P.p,
      pl = $('plate'),
      g = G.alley ? gu(G.alley.D.gu) : this.gn(p),
      pn = this.place();
    // 골목 안에서는 골목 이름을, 밖에서는 구 이름을 크게
    pl.firstElementChild.textContent = G.alley ? pn : g;
    pl.lastElementChild.textContent = G.alley
      ? g
      : pn == g
        ? _(g == _('부산 바깥') ? '경남과 울산 쪽' : '부산광역시')
        : _('{s} 근처', { s: pn });
    const h = G.alley ? 19 : G.tod | 0,
      mi = G.alley ? 0 : (((G.tod % 1) * 6) | 0) * 10;
    $('clk').textContent = _(h < 12 ? '오전 {t}' : '오후 {t}', { t: `${h % 12 || 12}:${String(mi).padStart(2, '0')}` });
    const t = G.tgt(),
      n = $('nav');
    n.classList.toggle('on', !!t);
    if (t) {
      n.querySelector('b').textContent = nm(t);
      n.querySelector('i').textContent = this.dist(t);
      const q = G.alley && $('slip').querySelector('.nw>i,.jb>i');
      if (q) q.textContent = this.dist(t);
      const q0 = G.alley?.quest?.q,
        r = G.alley && $('slip').querySelector('.nr');
      if (r) r.textContent = _('{s} 근처', { s: q0?.near || '' });
      if (G.alley) {
        const N = G.alley.folk.nav,
          L = N.path(p.x, p.z, t.fx, t.fz);
        this.len = L ? L.len : 0;
        this.aim = L ? N.aim(L, p.x, p.z, t.fx, t.fz) : null;
      } else this.aim = null;
    }
  }
  dist(t) {
    const G = this.G,
      p = G.P.p,
      a = G.alley;
    if (a && this.len && t == G.tgt() && Math.hypot(t.fx - p.x, t.fz - p.z) > 9) return Math.round(this.len) + 'm';
    const d = Math.hypot((a ? t.fx : t.x) - p.x, (a ? t.fz : t.z) - p.z);
    return a ? Math.round(d) + 'm' : km(d);
  }

  // 세계 위에 뜨는 이름표. 목적지가 먼저, 겹치면 뒤엣것을 숨긴다
  labels() {
    const G = this.G,
      L = [],
      p = G.P.p,
      tg = G.tgt(),
      push = (x, y, z, t, c, d, s = '', col = '') => L.push([x, y, z, t, c, d, s, col]);
    if (!this.open) {
      if (G.alley) {
        const A = G.alley,
          q = A.quest?.q,
          w = A.folk.say;
        if (tg && !tg.ar && q?.k != 'gull')
          push(tg.x + Math.sin(tg.a) * 0.6, tg.y + 3.9, tg.z + Math.cos(tg.a) * 0.6, nm(tg), 'tg', 0, this.dist(tg));
        if (w) {
          const o = w.p.c.g.position;
          push(o.x, o.y + 2.15, o.z, _(w.t), 'say', 0);
        }
        const m = A.cats?.say;
        if (m && !w) push(m.c.x, m.c.c.g.position.y + 1.05, m.c.z, _(m.t), 'say', 0);
        const E = A.ev;
        if (E?.on && !q && !G.sw())
          for (const o of E.outs || []) {
            const d = Math.hypot(o[0] - p.x, o[1] - p.z);
            if (d > 3 && d < 75) push(o[0], A.ground(o[0], o[1]) + 3.1, o[1], _(E.N.n), 'al', d / 75);
          }
        if (q?.k == 'gull') for (const c of q.cr) if (c.w) push(c.x, c.y + 1.5, c.z, '!', 'wn', 0);
      } else {
        if (tg) {
          const d = Math.hypot(tg.x - p.x, tg.z - p.z);
          push(
            tg.x,
            (tg.y ?? 0) + (G.D.alleys.includes(tg) ? 3.9 : 1.75) + Math.min(22, Math.max(0, d - 14) * 0.16),
            tg.z,
            nm(tg),
            'tg',
            0,
            km(d),
          );
        }
        const add = (A, r, n, h, c) =>
          A.filter(s => s != tg)
            .map(s => [Math.hypot(s.x - p.x, s.z - p.z), s])
            .filter(q => q[0] < r)
            .sort((a, b) => a[0] - b[0])
            .slice(0, n)
            .forEach(([d, s]) =>
              push(
                s.x,
                (s.y ?? 0) + h,
                s.z,
                nm(s),
                c + (c == 'sp' && G.save.stamps[s.id] ? ' dn' : c == 'al' && G.save.done[s.id] ? ' dn' : ''),
                d / r,
                '',
                c == 'st' ? s.l[0].c : '',
              ),
            );
        add(G.D.alleys, 120, 3, 3.9, 'al');
        add(G.city.st, 34, 3, 3.5, 'st');
        add(G.D.spots, 62, 6, 1.75, 'sp');
      }
    }
    const w = innerWidth,
      h = innerHeight,
      v = this.v3 || (this.v3 = G.cam.position.clone()),
      box = $('labs'),
      put = [];
    if (!this.zT || this.zT++ > 30) {
      this.zT = 1;
      /* 가게 카드가 떠 있으면 그 자리도 비운다 */ this.zone = [
        'tl',
        'tr',
        ...($('shop').classList.contains('on') ? ['shop'] : []),
      ]
        .map(i => $(i).getBoundingClientRect())
        .map(r => [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]);
    }
    while (this.lab.length < L.length) {
      const e = el('span');
      e.innerHTML = '<b></b><i></i>';
      box.appendChild(e);
      this.lab.push(e);
    }
    this.lab.forEach((e, i) => {
      const q = L[i];
      if (!q) {
        e.style.opacity = 0;
        e.off = 1;
        return;
      }
      v.set(q[0], q[1], q[2]).project(G.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) {
        e.style.opacity = 0;
        e.off = 1;
        return;
      }
      let sz = e.k != q[4];
      if (sz) {
        e.k = q[4];
        e.className = q[4];
      }
      if (e.t != q[3]) {
        e.t = q[3];
        e.firstChild.textContent = q[3];
        sz = 1;
      }
      if (e.s != q[6]) {
        sz = sz || (e.s || '').length != q[6].length;
        e.s = q[6];
        e.lastChild.textContent = q[6];
      }
      if (e.c != q[7]) {
        e.c = q[7];
        e.style.setProperty('--c', q[7] || '');
      }
      if (sz || !e.w) {
        e.w = e.offsetWidth;
        e.h = e.offsetHeight;
      }
      /* 이름표가 화면 끝에 걸려 잘리지 않게 안쪽으로 민다 */ let y = Math.max(((1 - v.y) / 2) * h, e.h + 12),
        x = clamp(((v.x + 1) / 2) * w, e.w / 2 + 10, w - e.w / 2 - 10);
      if (q[4] == 'tg') {
        const x0 = x,
          [a, b] = this.zone,
          o = z => x + e.w / 2 > z[0] && x - e.w / 2 < z[2] && y - e.h < z[3] && y > z[1];
        if (o(a)) x = a[2] + e.w / 2;
        if (o(b)) x = b[0] - e.w / 2;
        /* 좁은 화면에서 두 칸 사이에 못 들어가면 안내 칸 아래로 내린다 */ if (o(a)) {
          x = x0;
          y = a[3] + e.h + 2;
          if (o(b)) x = b[0] - e.w / 2;
        }
      }
      const r = [x - e.w / 2, y - e.h, x + e.w / 2, y],
        hit = [...put, ...(q[4] == 'tg' ? this.zone.slice(2) : this.zone)].some(
          o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1],
        );
      if (!hit) put.push(r);
      if (e.off && !hit) e.off = 0;
      e.style.opacity = hit ? 0 : clamp((1 - q[5]) * 4, 0, 1);
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    });
    if (tg) {
      const x = G.alley ? tg.fx : tg.x,
        z = G.alley ? tg.fz : tg.z,
        m = G.alley && this.aim,
        a = Math.atan2((m ? m[0] : x) - p.x, (m ? m[1] : z) - p.z) - (G.V.yaw + Math.PI);
      const q = (G.alley ? $('slip') : $('nav')).querySelector('.cmp:not(.st) svg');
      if (q) q.style.transform = `rotate(${-a}rad)`;
    }
  }

  mini() {
    const G = this.G,
      x = this.mc,
      S = 340,
      p = G.P.p;
    x.save();
    x.clearRect(0, 0, S, S);
    if (G.alley) {
      const A = G.alley,
        D = A.D,
        k = 4;
      if (!this.am) {
        const c = (this.am = el('canvas'));
        c.width = c.height = D.R * 2 * k;
        const q = c.getContext('2d');
        q.translate(D.R * k, D.R * k);
        q.scale(k, k);
        q.fillStyle = '#dfe4e6';
        q.fillRect(-D.R, -D.R, D.R * 2, D.R * 2);
        q.lineCap = q.lineJoin = 'round';
        for (const w of D.ways) {
          q.strokeStyle = w[0] == 'steps' ? '#f3e3bd' : '#fff';
          q.lineWidth = w[1];
          q.beginPath();
          for (let i = 0; i < w[3].length; i += 2) q.lineTo(w[3][i], w[3][i + 1]);
          q.stroke();
        }
        q.fillStyle = '#bfc8cc';
        for (const b of D.b) {
          q.beginPath();
          for (let i = 0; i < b[1].length; i += 2) q.lineTo(b[1][i], b[1][i + 1]);
          q.fill();
        }
      }
      const z = 1.35;
      x.fillStyle = '#dfe4e6';
      x.fillRect(0, 0, S, S);
      x.translate(S / 2, S / 2);
      x.scale(z, z);
      x.drawImage(this.am, -(p.x + D.R) * k, -(p.z + D.R) * k);
      const dot = (s, c, r, e) => {
        x.fillStyle = c;
        x.beginPath();
        x.arc((s.x - p.x) * k, (s.z - p.z) * k, r / z, 0, 7);
        x.fill();
        if (e) {
          x.strokeStyle = '#fff';
          x.lineWidth = 3 / z;
          x.stroke();
        }
      };
      for (const s of A.slots) dot(s, s.on ? '#f5a623' : '#8b979d', s.on ? 6.5 : 3.2);
      if (A.ev?.on) for (const o of A.ev.outs || []) dot({ x: o[0], z: o[1] }, '#2c6fb0', 7.5, 1);
      const T = G.tgt(),
        q = A.quest?.q;
      if (!q && !G.tour) for (const s of A.err) if (!s.on) dot(s, '#e0402a', s == T ? 9 : 6.5, s == T);
      if (q && T) {
        if (T.ar) {
          x.fillStyle = 'rgba(224,64,42,.2)';
          x.beginPath();
          x.arc((T.x - p.x) * k, (T.z - p.z) * k, 15 * k, 0, 7);
          x.fill();
        } else dot(T, '#e0402a', 9, 1);
      }
      for (const o of A.folk.P)
        if (o.c.g.visible) {
          const g = o.c.g.position;
          dot(g, o == q?.p && q.got ? '#e0402a' : '#4b6272', 3);
        }
    } else {
      const k = this.bk,
        z = (1.75 * 3) / this.bs,
        R = 182 / z;
      x.translate(S / 2, S / 2);
      x.scale(z, z);
      x.fillStyle = '#76b2cf';
      x.fillRect(-S, -S, S * 2, S * 2);
      x.drawImage(this.bm, -(p.x - this.b0[0]) * k, -(p.z - this.b0[1]) * k);
      const dot = (s, c, r, q) => {
        const a = (s.x - p.x) * k,
          b = (s.z - p.z) * k;
        if (Math.abs(a) > R || Math.abs(b) > R) return;
        x.fillStyle = c;
        x.strokeStyle = '#fff';
        x.lineWidth = 2 / z;
        x.beginPath();
        q ? x.roundRect(a - r / z, b - r / z, (r * 2) / z, (r * 2) / z, 3 / z) : x.arc(a, b, r / z, 0, 7);
        x.fill();
        x.stroke();
      };
      for (const s of G.city.st) dot(s, s.l[0].c, 4.5);
      for (const s of G.D.spots) dot(s, G.save.stamps[s.id] ? '#93a4ab' : '#e0402a', 5.5);
      for (const s of G.D.alleys) dot(s, '#13212c', 7, 1);
      const t = G.target;
      if (t) {
        let a = (t.x - p.x) * k,
          b = (t.z - p.z) * k;
        const l = Math.hypot(a, b),
          m = 146 / z;
        if (l > m) {
          a *= m / l;
          b *= m / l;
        }
        x.fillStyle = '#e0402a';
        x.strokeStyle = '#fff';
        x.lineWidth = 4 / z;
        x.beginPath();
        x.arc(a, b, 10 / z, 0, 7);
        x.fill();
        x.stroke();
      }
    }
    x.restore();
    x.save();
    x.translate(S / 2, S / 2);
    x.rotate(Math.PI - G.P.yaw);
    x.fillStyle = '#13212c';
    x.strokeStyle = '#fff';
    x.lineWidth = 5;
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(0, -16);
    x.lineTo(12, 13);
    x.lineTo(0, 6);
    x.lineTo(-12, 13);
    x.closePath();
    x.stroke();
    x.fill();
    x.restore();
  }
}
