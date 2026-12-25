// 화면 시험. 페이지에 넣고 WALK('a')와 WALK('b')를 부르면 첫 화면부터 밤 엽서까지 창을 하나씩 열어 보고,
// 글자가 겹치거나 잘리거나 화면 밖으로 나간 곳을 [화면 이름, [문제]] 목록으로 돌려준다 (게임 빌드에는 들어가지 않음)
// 폰 크기와 언어를 바꿔 가며 돌린다. 저장 기록을 지우고 시작해야 첫 화면이 나온다
// 폰 흉내(isMobile)를 켠 채 크기만 바꾸면 배율이 남아 엉뚱하게 재진다. 크기마다 새로 열거나, 터치만 켜고 innerWidth가 맞는지 본 다음 잰다
// 실제 브라우저 안에서 화면에 보이는 글자와 상자 자리를 재서 겹침, 잘림, 밖으로 나감을 찾는다
window.RL = () => {
  const W = innerWidth,
    H = innerHeight,
    d = document,
    G = window.__g,
    mob = G?.opt.mob,
    vis = new Map(),
    op = e => {
      if (!e || e.nodeType != 1) return 1;
      if (vis.has(e)) return vis.get(e);
      const s = getComputedStyle(e);
      let v = s.display == 'none' || s.visibility == 'hidden' ? 0 : +s.opacity;
      if (v) v *= op(e.parentElement);
      vis.set(e, v);
      return v;
    };
  const pan = d.getElementById('pan')?.classList.contains('on') ? d.getElementById('pan') : null,
    talk = G?.ui.open == 'talk',
    title = d.getElementById('title');
  const layer = e => {
    if (e.closest('#hold,#lost')) return 9;
    if (d.querySelector('#hold,#lost')) return 0;
    if (e.closest('#toast')) return 1;
    if (e.closest('#pan')) return pan ? 1 : 0;
    if (pan) return 0;
    return 1;
  };
  const clipOf = e => {
    let c = [0, 0, W, H];
    for (let q = e; q && q != d.body; q = q.parentElement) {
      const s = getComputedStyle(q);
      if (/hidden|auto|scroll|clip/.test(s.overflowX + s.overflowY)) {
        const r = q.getBoundingClientRect();
        c = [Math.max(c[0], r.left), Math.max(c[1], r.top), Math.min(c[2], r.right), Math.min(c[3], r.bottom)];
      }
      if (s.position == 'fixed') break;
    }
    return c;
  };
  const nm = e =>
      e.id
        ? '#' + e.id
        : e.tagName.toLowerCase() +
          (typeof e.className == 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') +
          `"${(e.textContent || '').trim().slice(0, 14)}"`,
    out = new Set(),
    T = [];
  const tw = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = tw.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const e = n.parentElement;
    if (
      !e ||
      /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(e.tagName) ||
      op(e) < 0.35 ||
      !layer(e) ||
      e.closest('[aria-hidden=true] svg,#mg')
    )
      continue;
    const R = d.createRange();
    R.selectNodeContents(n);
    const c = clipOf(e),
      fs = parseFloat(getComputedStyle(e).fontSize);
    for (const r of R.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      const k = (r.height - fs) / 2,
        y0 = r.top + k + fs * 0.12,
        y1 = r.bottom - k - fs * 0.05;
      T.push({ t, e, r: [r.left, y0, r.right, y1], c, fs });
    }
  }
  const hit = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])],
    cut = (r, c) => [Math.max(r[0], c[0]), Math.max(r[1], c[1]), Math.min(r[2], c[2]), Math.min(r[3], c[3])],
    live = r => r[2] - r[0] > 1 && r[3] - r[1] > 1;
  const V = T.filter(t => live(cut(t.r, t.c)));
  for (const t of V) {
    if (t.r[2] > t.c[2] + 1 || t.r[0] < t.c[0] - 1) {
      const s = getComputedStyle(t.e);
      out.add(
        `${s.textOverflow == 'ellipsis' ? '말줄임' : '옆으로 잘림'} "${t.t.slice(0, 34)}" ${t.r[0].toFixed(0)}~${t.r[2].toFixed(0)} 칸 ${t.c[0].toFixed(0)}~${t.c[2].toFixed(0)}`,
      );
    }
    const s = getComputedStyle(t.e),
      p = t.e.closest('button,.b,a,li,label,.tg');
    if (p && s.textOverflow != 'ellipsis') {
      const q = p.getBoundingClientRect();
      if (
        q.width > 4 &&
        (t.r[2] > q.right + 1.5 || t.r[0] < q.left - 1.5 || t.r[3] > q.bottom + 1.5 || t.r[1] < q.top - 1.5)
      )
        out.add(`단추 밖 글 "${t.t.slice(0, 30)}" ${nm(p).slice(0, 40)}`);
    }
  }
  for (const e of d.querySelectorAll('*')) {
    const s = getComputedStyle(e);
    if (
      s.textOverflow == 'ellipsis' &&
      e.scrollWidth > e.clientWidth + 1 &&
      op(e) > 0.35 &&
      layer(e) &&
      live(cut([...(r => [r.left, r.top, r.right, r.bottom])(e.getBoundingClientRect())], clipOf(e)))
    )
      out.add(`말줄임 "${e.textContent.trim().slice(0, 40)}" ${e.scrollWidth}>${e.clientWidth}`);
  }
  for (let i = 0; i < V.length; i++)
    for (let j = i + 1; j < V.length; j++) {
      const a = V[i],
        b = V[j];
      if (a.e == b.e) continue;
      const la = a.e.closest('#labs'),
        lb = b.e.closest('#labs');
      if (la && lb) continue;
      const [x, y] = hit(cut(a.r, a.c), cut(b.r, b.c));
      if (x > 2 && y > 2) {
        const A = la || lb ? '이름표 ' : '';
        if (A) continue;
        out.add(`글자 겹침 "${a.t.slice(0, 20)}" "${b.t.slice(0, 20)}" ${x.toFixed(0)}x${y.toFixed(0)}`);
      }
    }
  const SB =
      '#lg,#src,#go,#plate,#task,#mw,#clk,#tr nav,#act,#help,#shop,#joy,#bj,#br,#qm,#toast,#talk .bx,#edit .ops,#cap,#jo header,#jo footer,#jo .qt,#mi,.mp header,.zm,.x,button,.b,.cd,select,input',
    B = [...d.querySelectorAll(SB)]
      .filter(e => op(e) > 0.35 && layer(e) && !e.closest('#labs'))
      .map(e => {
        const r = e.getBoundingClientRect();
        return {
          e,
          r: [r.left, r.top, r.right, r.bottom],
          v: cut([r.left, r.top, r.right, r.bottom], clipOf(e.parentElement || e)),
        };
      })
      .filter(b => live(b.v));
  for (let i = 0; i < B.length; i++)
    for (let j = i + 1; j < B.length; j++) {
      const a = B[i],
        b = B[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      if ([a, b].every(z => z.e.matches('#mw,#clk'))) continue;
      if ([a, b].some(z => z.e.matches('.x')) && W <= 760) continue;
      const [x, y] = hit(a.v, b.v);
      if (x > 2 && y > 2) out.add(`상자 겹침 ${nm(a.e)} ${nm(b.e)} ${x.toFixed(0)}x${y.toFixed(0)}`);
    }
  for (const t of V)
    for (const b of B) {
      if (t.e.contains(b.e) || b.e.contains(t.e) || t.e.closest('#labs') || b.e.matches('.cd,.ops')) continue;
      if ((t.e.closest('#clk') && b.e.id == 'mw') || (b.e.matches('.x') && W <= 760 && t.r[0] < b.v[0] - 60)) continue;
      const q = t.e.closest('button,.b,a');
      if (q && q == b.e) continue;
      const [x, y] = hit(cut(t.r, t.c), b.v);
      if (x > 3 && y > 3) out.add(`글자 위 상자 "${t.t.slice(0, 24)}" ${nm(b.e)} ${x.toFixed(0)}x${y.toFixed(0)}`);
    }
  for (const b of B)
    if (b.e.matches('input,select,button,.b') && b.r[2] - b.r[0] > 4 && (b.v[0] > b.r[0] + 2 || b.v[2] < b.r[2] - 2)) {
      let q = b.e.parentElement,
        sc = 0;
      while (q && q != d.body) {
        const s = getComputedStyle(q);
        if (/auto|scroll/.test(s.overflowX) && q.scrollWidth > q.clientWidth + 2 && q.matches('nav,.hsl')) sc = 1;
        q = q.parentElement;
      }
      if (!sc)
        out.add(
          `상자 잘림 ${nm(b.e)} ${b.r[0].toFixed(0)}~${b.r[2].toFixed(0)} 칸 ${b.v[0].toFixed(0)}~${b.v[2].toFixed(0)}`,
        );
    }
  for (const b of B)
    if (
      b.e.matches('#title button,#shop button,#talk button,#act,#help,#shop,.cd,#task,#toast,#jo button') &&
      (b.r[3] > H + 1 || b.r[2] > W + 1 || b.r[0] < -1 || b.r[1] < -1)
    )
      out.add(`화면 밖 ${nm(b.e)} ${b.r.map(v => v.toFixed(0))}`);
  const z = d.documentElement;
  if (z.scrollWidth > W + 1) out.add(`옆으로 밀림 ${z.scrollWidth}>${W}`);
  return [...out];
};
window.WALK = async (part, opt = {}) => {
  const G = __g,
    q = s => document.querySelector(s),
    sl = ms => new Promise(r => setTimeout(r, ms)),
    out = [];
  if (!q('#nt9')) {
    const s = document.createElement('style');
    s.id = 'nt9';
    s.textContent =
      '*,*:before,*:after{transition:none!important;animation-duration:.001s!important;animation-delay:0s!important}';
    document.head.append(s);
  }
  const ff = async (n, k = 30) => {
      for (let i = 0; i < n; i += k) {
        for (let j = 0; j < k; j++) G.step(1 / 30);
        await sl(0);
      }
    },
    raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const sh = async n => {
    await raf();
    await sl(60);
    const I = RL();
    out.push([n, I]);
  };
  const until = async (f, ms = 15000, step = 1) => {
    const t = Date.now();
    while (Date.now() - t < ms) {
      if (f()) return true;
      if (step) for (let j = 0; j < 6; j++) G.step(1 / 30);
      await sl(16);
    }
    return false;
  };
  const scr = async n => {
    await sh(n);
    const S = [...document.querySelectorAll('#pan *')].filter(
      e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY),
    );
    for (const e of S.slice(0, 2)) {
      e.scrollTop = e.scrollHeight / 2;
      await sl(30);
      const a = RL();
      e.scrollTop = e.scrollHeight;
      await sl(30);
      const b = RL();
      out.push([n + ' 아래', [...new Set([...a, ...b])]]);
      e.scrollTop = 0;
    }
  };
  const op = async (n, f, ms = 120) => {
    try {
      await f();
      await sl(ms);
      await scr(n);
    } catch (e) {
      out.push([n, ['ERR ' + String(e.stack).slice(0, 200)]]);
    }
    try {
      G.ui.close();
    } catch {}
    await sl(40);
  };
  const quiet = async () => {
    for (let i = 0; i < 14 && G.ui.tk; i++) {
      G.ui.tk();
      await sl(30);
    }
  };
  if (part == 'a') {
    await sh('첫 화면');
    q('#go').click();
    await until(() => G.mode == 'edit');
    await ff(30);
    await sh('꾸미기');
    q('#edit #ok').click();
    await until(() => G.mode == 'play', 20000);
    await ff(45);
    await sh('첫 대화');
    await quiet();
    await ff(30);
    await sh('도시');
    const s = G.byId[326];
    G.spawn(s.x + Math.sin(s.m[2]) * 1.6, s.z + Math.cos(s.m[2]) * 1.6, s.m[2] + Math.PI);
    await ff(40);
    await sh('명소 앞');
    G.ui.stamp
      ? await op(
          '도장',
          () => {
            if (G.act && G.act()) return G.doAct?.();
          },
          900,
        )
      : 0;
    await sl(300);
    try {
      G.ui.close();
    } catch {}
    await op('지도', () => G.ui.map());
    await op('지도 명소', () => {
      G.ui.map();
      const i = G.D.spots.indexOf(G.byId[266]);
      q('#mg [data-t=spot][data-i="' + i + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await op('지도 역', () => {
      G.ui.map();
      q('#mg [data-t=st][data-i="20"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await op('지하철', () =>
      G.ui.map(
        'metro',
        G.city.st.find(s => s.n == '부산'),
      ),
    );
    for (const b of ['도장', '골목', '동네 일', '길', '담은 가게', '사진'])
      await op('수첩 ' + b, () => G.ui.book(b), 160);
    await op('설정', () => G.ui.setting());
    for (const k of ['al', 'job', 'sign']) await op('고르기 ' + k, () => G.ui.pick(k));
    await op('안내판', () => G.ui.sign('bupyeong', 1), 500);
  }
  if (part == 'b') {
    if (q('#title')) {
      G.ui.begin();
      G.start();
      await quiet();
    }
    const id = opt.id || 'sasipgyedan';
    G.enter(id);
    await until(() => G.alley && !G.lock, 20000, 0);
    await until(() => !q('.cine') && G.ui.open == 'talk', 9000);
    await sl(80);
    await sh('골목지기 말');
    await quiet();
    await ff(20);
    await sh('골목');
    const al = G.alley,
      L = al.slots.filter(s => s.n && s.ad);
    const e = q('#shop'),
      ln = s => {
        G.ui.shop(s);
        return e.textContent.length;
      };
    for (const s of L) {
      s.on = true;
      s.shown = 1;
    }
    const B = L.map(s => [ln(s), s])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 3)
      .map(a => a[1]);
    for (const s of B) {
      G.ui.shop(s);
      await sh('카드 ' + s.n);
    }
    const h0 = al.hs,
      z = B[0].hs;
    al.hs = {
      n: /^ko/.test(document.documentElement.lang) ? '전포 골목 저녁 마실 가는 날' : 'Busan Night Market Week 2027',
    };
    B[0].hs = 1;
    G.ui.shop(B[0]);
    await sh('카드 행사');
    if (al.jobAt) {
      const y = al.jobAt.hs;
      al.jobAt.hs = 1;
      G.ui.shop(al.jobAt);
      await sh('카드 일');
      al.jobAt.hs = y;
    }
    B[0].hs = z;
    al.hs = h0;
    e.classList.remove('on');
    G.ui.sh = null;
    for (let i = 0; i < Math.min(3, al.err.length); i++) {
      try {
        al.quest.ask(al.err[i]);
      } catch (x) {
        out.push(['부탁 ' + i, ['ERR ' + String(x).slice(0, 120)]]);
      }
      await sl(120);
      await sh('부탁 ' + i);
      await quiet();
      try {
        G.ui.close();
      } catch {}
      await sl(40);
    }
    await op('밤 엽서', () => G.ui.night(id), 500);
  }
  return out.filter(a => a[1].length || opt.all);
};
