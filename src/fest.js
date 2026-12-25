// 행사 안내판 만들기. 이름과 날짜를 적고 함께하는 집을 고르면 A4 안내판과 그 행사만의 주소가 나온다. 서버 없이 이 화면 안에서 끝난다
import { el, esc, lines } from './util.js';
import { qr, drawQR } from './qr.js';
import { code, pack, when, tidy, drawLamp, MAX, LEN } from './hs.js';
import { ic } from './icons.js';
import { snd } from './audio.js';
import { KIND } from './alley.js';
import { JOBS } from './job.js';
import { _, nm, adr, fo, SIGN } from './i18n.js';
import { NAME, GU } from './en.js';
import { far, copy } from './app.js';
const ymd = v => (v ? v.slice(2).replace(/-/g, '') : ''),
  iso = s => (s ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4)}` : ''),
  key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// 거리에 붙는 것이라 늘 여러 말을 같이 적는다. L은 함께하는 가게 이름, u는 QR에 넣을 주소
export function board(a, e, L, im, u) {
  const c = el('canvas'),
    x = c.getContext('2d'),
    W = (c.width = 1654),
    H = (c.height = 2339),
    m = 112,
    n = L.length,
    T = (t, X, Y, f, k) => {
      x.font = f;
      x.fillStyle = k;
      x.fillText(t, X, Y);
    },
    fit = (t, w, s, f) => {
      do x.font = f.replace('$', s);
      while (x.measureText(t).width > w && --s > 18);
      return s;
    },
    ink = '#13212c',
    red = '#d5341f',
    sub = '#6d695c';
  // 먼저 자리를 잡는다. 함께하는 집이 많으면 사진을 낮추고 글자를 줄여 되도록 다 적는다
  const N = e.n || _('행사 이름'),
    s1 = fit(N, W - m * 2, 182, '$px Dandi'),
    d = when(e, 'ko'),
    de = [when(e, 'en'), `${NAME[a.id]}, ${GU[a.gu]}, Busan`].filter(Boolean).join(' · '),
    Q = u && n ? qr(u) : null,
    A = '폰으로 먼저 걸어 보세요',
    P = [
      ['QR을 찍으면 게임 속 이 골목이 열려요. 청사초롱을 단 집이 행사에 함께하는 집이에요.', '설치 없이 5분이면 돼요.'],
      'Scan to walk this alley in the game. Shops with a red and blue lantern are taking part. Free, no install.',
    ];
  const set = (ph, M) => {
    const y = ph + 58 + s1 * 0.82,
      Y = y + (d ? 334 : 270) - 50,
      z0 = Math.min(500, 1752 - Y),
      k = Q ? Math.floor(z0 / Q.n) : 0,
      z = Q ? Q.n * k : z0,
      X = W - m - z,
      w = X - m - 72;
    x.font = '500 40px Pretendard';
    const K = P[0].flatMap(t => lines(x, t, w));
    x.font = '500 31px Pretendard';
    const F = lines(x, P[1], w),
      y1 = Math.max(Y + z, Y + 144 + K.length * 58 + F.length * 45 + M * (8 + SIGN.length * 39)) + 44;
    return { ph, M, y, Y, k, z, X, w, K, F, y1, y2: y1 + 118 };
  };
  let B = null;
  /* 집이 많아 자리가 모자라면 일본어와 중국어 줄을 뺀다 */ go: for (const M of [1, 0])
    for (const ph of [800, 760, 720, 680, 640]) {
      B = set(ph, M);
      for (const [co, fs] of n <= 8 ? [[2, 42]] : n <= 18 ? [[3, 36]] : [[4, 30]]) {
        B.co = co;
        B.fs = fs;
        B.ro = Math.max(1, Math.floor((H - 172 - B.y2) / (fs * 1.5)));
        if (n <= co * B.ro) break go;
      }
    }
  const { ph, M, Y, k, z, X, w, K, F, y1, y2, co, fs, ro } = B;
  x.fillStyle = '#fbf8ef';
  x.fillRect(0, 0, W, H);
  x.imageSmoothingQuality = 'high';
  const k0 = Math.max(W / im.width, ph / im.height);
  x.save();
  x.beginPath();
  x.rect(0, 0, W, ph);
  x.clip();
  x.drawImage(im, (W - im.width * k0) / 2, 0, im.width * k0, im.height * k0);
  // 처마 밑에 건 등 줄. 골목 문에 적힌 이름을 가리지 않게 하늘 쪽에 작게 건다
  const g = x.createLinearGradient(0, 0, 0, 190);
  g.addColorStop(0, 'rgba(10,20,29,.6)');
  g.addColorStop(1, 'rgba(10,20,29,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, 190);
  const wy = t => 14 + 100 * t * (1 - t),
    k1 = 13;
  x.strokeStyle = 'rgba(20,16,12,.9)';
  x.lineWidth = 3;
  x.beginPath();
  for (let i = 0; i <= 40; i++) x[i ? 'lineTo' : 'moveTo']((W * i) / 40, wy(i / 40));
  x.stroke();
  for (let i = 0; i < k1; i++) {
    const t = (i + 0.5) / k1,
      X = W * t,
      Y = wy(t),
      r = x.createRadialGradient(X, Y + 44, 5, X, Y + 44, 74);
    r.addColorStop(0, 'rgba(255,150,80,.5)');
    r.addColorStop(1, 'rgba(255,150,80,0)');
    x.fillStyle = r;
    x.fillRect(X - 74, Y - 30, 148, 148);
    drawLamp(x, X, Y, 92);
  }
  x.restore();
  // 행사 이름과 날짜
  let y = B.y;
  T(N, m - 6, y, `${s1}px Dandi`, e.n ? ink : '#c9c3b2');
  y += 106;
  if (d) {
    fit(d, W - m * 2, 54, '600 $px Pretendard');
    x.fillStyle = red;
    x.fillText(d, m, y);
    y += 64;
  }
  T(`부산 ${a.gu} ${a.n}`, m, y, '600 42px Pretendard', ink);
  y += 50;
  fit(de, W - m * 2, 31, '500 $px Pretendard');
  x.fillStyle = sub;
  x.fillText(de, m, y);
  // QR과 안내
  if (Q) drawQR(x, Q, X, Y, k);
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
  fit(A, w, 74, '$px Dandi');
  x.fillStyle = ink;
  x.fillText(A, m, Y + 60);
  let q = Y + 138;
  for (const l of K) {
    T(l, m, q, '500 40px Pretendard', '#24313a');
    q += 58;
  }
  q += 26;
  for (const l of F) {
    T(l, m, q, '500 31px Pretendard', sub);
    q += 45;
  }
  if (M)
    for (const [t, f] of SIGN) {
      let s = 27;
      do x.font = `500 ${s}px Pretendard,${f}`;
      while (x.measureText(t).width > w && --s > 18);
      x.fillStyle = sub;
      x.fillText(t, m, q + 4);
      q += 39;
    }
  // 함께하는 집
  x.fillStyle = '#ded8c6';
  x.fillRect(m, y1, W - m * 2, 3);
  drawLamp(x, m + 20, y1 + 24, 66);
  T(n ? `청사초롱 단 집 ${n}곳` : '청사초롱 단 집', m + 56, y1 + 80, '50px Dandi', ink);
  const mx = co * ro,
    V = n > mx ? L.slice(0, mx - 1) : L,
    cw = (W - m * 2) / co,
    at = i => [m + cw * (i % co), y2 + ((i / co) | 0) * fs * 1.5 + fs];
  V.forEach((t, i) => {
    fit(t, cw - 26, fs, '600 $px Pretendard');
    x.fillStyle = '#24313a';
    x.fillText(t, ...at(i));
  });
  if (n > mx) T(`그리고 ${n - mx + 1}곳 더`, ...at(mx - 1), `500 ${fs}px Pretendard`, sub);
  x.fillStyle = '#ded8c6';
  x.fillRect(m, H - 152, W - m * 2, 3);
  T('부산 골목 한 바퀴', m, H - 74, '54px Dandi', ink);
  x.textAlign = 'right';
  T('가게 이름은 모두 실제 상호예요', W - m, H - 94, '500 30px Pretendard', '#24313a');
  T('Shop names in the game are all real', W - m, H - 52, '500 26px Pretendard', sub);
  x.textAlign = 'left';
  return c;
}

export async function fest(ui, id, pk) {
  const G = ui.G,
    a = G.byId[id],
    D = await G.load(`data/alley/${id}.json`),
    im = await ui.nite(id),
    S = D.s
      .filter(s => s[4])
      .map(s => ({ n: s[4], ad: s[7], k: s[5], s: s[6], c: code(s[4], s[7]) }))
      .sort((p, q) => p.n.localeCompare(q.n, 'ko')),
    V = (G.save.hs || (G.save.hs = {}))[id] || {},
    E = {
      n: V.n || '',
      t: V.t || '',
      a: V.a || '',
      b: V.b || '',
      c: new Set((V.c || []).filter(c => S.some(s => s.c == c))),
    },
    job = JOBS[id].shop.find(n => S.some(s => s.n == n));
  const p = ui.panel(
      'fest',
      `<article class="cd sn hse" role="dialog" aria-label="${_('행사 안내판')}"><button class="x" aria-label="${_('닫기')}">${ic('close', 20)}</button><div class="sl"><span></span></div><div class="sr"><small>${esc(nm(a))}</small><h2>${_('행사 안내판')}</h2><p>${_('이름과 날짜를 적고 함께하는 집을 고르면 QR과 안내판이 바로 나와요.')}</p>
    <div class="hsf"><label class="w"><span>${_('행사 이름')}</span><input data-k="n" maxlength="${LEN}" value="${esc(E.n)}" placeholder="${_('예: 저녁 마실 가는 날')}"></label><label><span>${_('첫날')}</span><input data-k="a" type="date" value="${iso(E.a)}"></label><label><span>${_('마지막 날')}</span><input data-k="b" type="date" value="${iso(E.b)}"></label><label><span>${_('시간')}</span><input data-k="t" maxlength="${LEN}" value="${esc(E.t)}" placeholder="17:00~21:00"></label></div>
    <div class="hsh"><h3>${_('함께하는 집')}</h3><b></b></div><input class="hsq" type="search" placeholder="${_('가게 이름으로 찾기. 쉼표로 여러 곳도 돼요')}" aria-label="${_('가게 찾기')}"><div class="hsm"></div><ul class="hsl"></ul>
    <div class="row"><button class="b pri" data-v>${ic('camera', 18)}${_('그림으로 저장')}</button><button class="b" data-u>${ic('qr', 18)}${_('주소 복사')}</button><a class="b" data-o target="_blank" rel="noopener">${_('들어가 보기')}</a><button class="b" data-b>${_('돌아가기')}</button></div></div></article>`,
    ),
    $ = q => p.querySelector(q),
    ul = $('.hsl'),
    fm = $('.hsm'),
    q = $('.hsq');
  const on = () => S.filter(s => E.c.has(s.c)),
    out = () => ({
      n: tidy(E.n, LEN),
      t: tidy(E.t, LEN),
      a: E.a,
      b: E.a && E.b > E.a ? E.b : '',
      c: on().map(s => s.c),
    }),
    url = () => location.href.split('#')[0] + '#' + pack(id, out()),
    ok = () => {
      const e = out();
      return !!e.n && e.c.length > 0;
    };
  let tm = 0,
    cv = null;
  const draw = () => {
      const web = /^http/.test(location.protocol);
      cv = board(
        a,
        out(),
        on().map(s => s.n),
        im,
        web && url(),
      );
      $('.hse .sl span')?.replaceChildren(cv);
    },
    soon = () => {
      clearTimeout(tm);
      tm = setTimeout(draw, 260);
      G.save.hs[id] = out();
      G.store();
      st();
    };
  const st = () => {
    $('.hsh b').textContent = _('{n}곳', { n: E.c.size });
    const k = ok();
    $('[data-v]').disabled = $('[data-u]').disabled = !k;
    const o = $('[data-o]');
    o.classList.toggle('off', !k);
    k ? (o.href = url()) : o.removeAttribute('href');
  };
  // 쉼표나 줄바꿈으로 여러 이름을 한꺼번에 찾는다. 상인회 명단을 그대로 붙여 넣을 수 있다
  const find = () => {
    const W = q.value
        .split(/[,\n\t/·;]+/)
        .map(t => t.trim())
        .filter(t => key(t)),
      hit = (s, w) => {
        const a = key(s.n),
          b = key(w);
        return a.includes(b) || (a.length > 2 && b.includes(a)) || (W.length < 2 && key(s.ad).includes(b));
      },
      L = W.length ? S.filter(s => W.some(w => hit(s, w))) : S,
      no = W.length > 1 ? W.filter(w => !S.some(s => hit(s, w))) : [];
    fm.innerHTML =
      (W.length > 1 && L.length
        ? `<button class="b sm" data-all>${_('보이는 {n}곳 모두 고르기', { n: L.length })}</button>`
        : '') +
      (no.length
        ? `<p>${_('목록에 없는 이름')}: ${esc(no.join(', '))}</p>`
        : W.length && !L.length
          ? `<p>${_('찾는 가게가 없어요')}</p>`
          : '');
    const al = fm.querySelector('[data-all]');
    if (al)
      al.onclick = () => {
        for (const s of L) if (E.c.size < MAX) E.c.add(s.c);
        snd.click();
        find();
        soon();
      };
    ul.innerHTML = L.map(
      s =>
        `<li><button role="checkbox" aria-checked="${E.c.has(s.c)}" data-c="${s.c}"><i>${ic('check', 14)}</i><span><b>${esc(nm(s))}</b><small>${s.n == job ? `<em>${_(JOBS[id].n)}</em>` : ''}${fo() ? esc(s.n) : _(KIND[s.k])} · ${esc(adr(s.ad))}</small></span></button></li>`,
    ).join('');
  };
  ul.onclick = e => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const c = b.dataset.c;
    if (E.c.has(c)) E.c.delete(c);
    else {
      if (E.c.size >= MAX) return ui.toast(_('{n}곳까지 고를 수 있어요', { n: MAX }));
      E.c.add(c);
    }
    b.setAttribute('aria-checked', E.c.has(c));
    snd.click();
    soon();
  };
  q.oninput = find;
  q.onpaste = e => {
    const t = e.clipboardData?.getData('text');
    if (t && /\n/.test(t)) {
      e.preventDefault();
      q.value = t.trim().replace(/\s*\n+\s*/g, ', ');
      find();
    }
  };
  p.querySelectorAll('[data-k]').forEach(
    f =>
      (f.oninput = () => {
        const k = f.dataset.k;
        E[k] = f.type == 'date' ? ymd(f.value) : f.value;
        if (E.b && (!E.a || E.b <= E.a) && k != 'n' && k != 't')
          $('[data-k=b]').classList.toggle('no', !!E.a && E.b < E.a);
        else $('[data-k=b]').classList.remove('no');
        soon();
      }),
  );
  $('[data-v]').onclick = () => {
    draw();
    ui.save(cv, `${_('부산골목')}-${nm(a)}-${tidy(E.n, LEN)}.png`);
  };
  $('[data-u]').onclick = async () => {
    await copy(far(url()), p);
    snd.click();
    ui.toast(_('행사 주소를 복사했어요'));
  };
  $('[data-b]').onclick = () => {
    snd.click();
    ui.sign(id, pk);
  };
  p.onkeydown = e => {
    if (e.key == 'Escape' && e.target.tagName == 'INPUT') {
      e.stopPropagation();
      e.target.blur();
    }
  };
  find();
  st();
  draw();
  return p;
}
