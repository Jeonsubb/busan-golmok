// 자동 실행 시험. vt.js, film.js 다음에 넣는다 (게임 빌드에는 들어가지 않음)
// bot(골목 목록): 조이스틱으로 걷고 E를 눌러 부탁 셋과 불 켜기를 끝까지 해 본다. 기록은 __runs, 진행은 __bot
(() => {
  const W = window,
    G = __g,
    real = () =>
      new Promise(r => {
        const c = new MessageChannel();
        c.port1.onmessage = () => r();
        c.port2.postMessage(0);
      });
  const until = async (f, max = 1500) => {
    for (let i = 0; i < max; i++) {
      if (f()) return true;
      tick(1 / 30);
      await real();
    }
    return false;
  };
  const spin = async n => {
    for (let i = 0; i < n; i++) {
      tick(1 / 30);
      if (i % 10 == 0) await real();
    }
  };
  const talk = async () => {
    for (let k = 0; k < 6; k++) {
      quiet();
      await spin(4);
      if (!G.ui.tk && G.ui.open != 'talk') return;
    }
  };
  const goTo = async (x, z, { run = 1, r = 1.1, max = 2400, stop } = {}) => {
    nav(x, z, { run, r });
    for (let i = 0; i < max && !W.arrived; i++) {
      tick(1 / 30);
      if (i % 12 == 0) await real();
      if (stop && stop()) break;
    }
    halt();
    return W.arrived || !!(stop && stop());
  };
  const press = async (k, n = 40) => {
    for (let i = 0; i < n; i++) {
      const a = G.act();
      if (a && k(a)) {
        G.doAct();
        await spin(3);
        return true;
      }
      tick(1 / 30);
    }
    return false;
  };
  const quest = async (s, R) => {
    const Q = G.alley.quest,
      t0 = W.VT;
    let tp = 0;
    if (G.ui.open || G.lock || G.sw() || G.job) {
      R.push([
        '막힘',
        s.n,
        String(G.ui.open),
        '잠금 ' + G.lock,
        '밤 ' + !!G.sw(),
        '일 ' + !!G.job,
        document.querySelector('#talk')?.textContent.slice(0, 60),
      ]);
      await talk();
      if (G.ui.open) G.ui.close();
      await until(() => !G.lock, 120);
    }
    if (!(await goTo(s.fx, s.fz, { r: 1 }))) {
      tp = 1;
      front(s);
    }
    if (!(await press(a => a.k == 'shop' && a.s == s))) {
      front(s);
      tp = 1;
      if (!(await press(a => a.k == 'shop' && a.s == s))) return R.push([s.n, '문 앞에서 안 눌림']);
    }
    const save0 = G.save.cust[G.alley.D.id] || 0;
    await talk();
    if (!(await until(() => Q.q, 60))) return R.push([s.n, s.qt, '부탁이 시작되지 않음']);
    const q = Q.q,
      k = q.k;
    if (k == 'job') {
      let n = 0;
      while (Q.q == q && n < 4500) {
        const J = G.job;
        if (J && !J.over && !G.lock) {
          const w = J.want?.() || {};
          for (const c of 'alr') w[c] ? J.down(c) : J.free(c);
        }
        tick(1 / 30);
        if (++n % 12 == 0) await real();
      }
      if (n >= 4500) R.push([s.n, '일이 끝나지 않음']);
    }
    if (k == 'carry') {
      if (!(await goTo(q.to.fx, q.to.fz, { run: 0, r: 1.1 }))) {
        tp = 1;
        front(q.to);
      }
      if (!(await press(a => a.k == 'q'))) {
        front(q.to);
        await press(a => a.k == 'q');
      }
    }
    if (k == 'find') {
      for (let i = 0; i < 60 && Q.q && !q.got; i++) {
        const o = q.p.c.g.position;
        await goTo(o.x, o.z, { r: 0.9, max: 240, stop: () => G.act()?.p == q.p });
        if (G.act()?.p == q.p) {
          G.doAct();
          await talk();
        }
      }
      if (!q.got) R.push([s.n, '손님을 못 찾음']);
      if (!(await goTo(s.fx, s.fz, { r: 1 }))) {
        tp = 1;
        front(s);
      }
      if (!(await press(a => a.k == 'q'))) {
        front(s);
        await press(a => a.k == 'q');
      }
    }
    if (k == 'photo') {
      if (!(await press(a => a.k == 'q'))) {
        front(s);
        await press(a => a.k == 'q');
      }
      let ok = 0;
      for (const lv of [2, 1]) {
        for (const d of [3.1, 4.4, 5.4, 6.4]) {
          for (const o of [0.5, 0.25, 0, -0.25, -0.5, 0.8, -0.8]) {
            G.V.yaw = s.a + o;
            G.V.d = d;
            G.V.free = 9;
            await spin(10);
            const j = Q.judge();
            if (j[0] && (lv < 2 || j[1])) {
              ok = 1;
              break;
            }
          }
          if (ok) break;
        }
        if (ok) break;
      }
      if (!ok) R.push([s.n, '간판이 한 장에 안 담김']);
      G.ui.snap();
      await spin(40);
    }
    if (k == 'gull') {
      chase();
      for (let i = 0; i < 1500 && Q.q; i++) {
        tick(1 / 30);
        if (i % 12 == 0) await real();
      }
      W.auto = null;
      halt();
    }
    if (!(await until(() => !Q.q, 300))) R.push([s.n, k, '끝나지 않음']);
    await spin(6);
    const star = document.querySelectorAll('#talk .on,#talk [data-on]').length;
    await talk();
    R.push([
      s.n,
      k,
      (G.save.cust[G.alley.D.id] || 0) - save0 + '명',
      Math.round(W.VT - t0) + '초' + (tp ? ' 자리옮김' : ''),
    ]);
  };
  // here를 켜면 이미 들어와 있는 골목에서 시작하고, 완성 카드가 뜬 채로 멈춘다 (이어 밝히기 점검용)
  W.botOne = async (id, here) => {
    const R = [],
      e0 = (W.__err || []).length,
      t0 = W.VT;
    W.__bot = id;
    if (!here) {
      await until(() => !G.lock);
      if (G.alley) {
        G.leave();
        await until(() => !G.alley && !G.lock);
      }
      G.save.lit[id] = [];
      delete G.save.done[id];
      delete G.save.cust[id];
      delete G.nite?.[id];
      if (G.save.job) delete G.save.job[id];
      G.enter(id);
    }
    if (!(await until(() => G.alley && !G.lock))) return { id, R: ['들어가지 못함'] };
    if (!here && !(await until(() => G.ui.open == 'talk', 400))) R.push(['골목지기가 말을 안 검']);
    await talk();
    const A = G.alley,
      L = [...A.err];
    for (const s of L) {
      W.__bot = id + ' ' + s.n;
      await quest(s, R);
    }
    for (let i = 0; i < 14 && !G.save.done[id]; i++) {
      const s = A.slots
        .filter(s => !s.on && s.nd >= 0 && !s.bad)
        .sort((a, b) => Math.hypot(a.fx - G.P.p.x, a.fz - G.P.p.z) - Math.hypot(b.fx - G.P.p.x, b.fz - G.P.p.z))[0];
      if (!s) break;
      W.__bot = id + ' 불 ' + s.n;
      if (!(await goTo(s.fx, s.fz, { r: 0.9, max: 900 }))) front(s);
      if (!(await press(a => a.k == 'shop' && a.s == s))) {
        front(s);
        if (!(await press(a => a.k == 'shop' && a.s == s))) {
          s.bad = 1;
          continue;
        }
      }
      await spin(4);
      if (G.ui.open) G.ui.close();
      await spin(2);
    }
    const lit = A.slots.filter(s => s.on).length,
      fin = !!G.save.done[id],
      w = await until(() => G.sw(), 400),
      t1 = W.VT;
    W.__bot = id + ' 밤';
    const last = Object.keys(G.save.done).length == G.D.alleys.length && !G.save.fin;
    let card = 0;
    await until(() => {
      if (G.ui.open && G.ui.open != 'talk') card = 1;
      return card;
    }, 900);
    await spin(30);
    const post = (G.nite?.[id] || '').length;
    const o = {
      id,
      ok: fin && w && card && post > 9e3,
      lit,
      need: A.need,
      post,
      sec: Math.round(t1 - t0),
      err: (W.__err || []).length - e0,
      R,
    };
    if (here) return o;
    if (G.ui.open) G.ui.close();
    if (G.sw()) G.nightOut();
    await until(() => !G.sw() && !G.lock, 300);
    if (last) {
      o.grand = await until(() => G.gr(), 600);
      W.__bot = '마지막 장면';
    }
    W.__runs.push(o);
    return o;
  };
  W.bot = async ids => {
    W.__runs = [];
    try {
      for (const id of ids) await W.botOne(id);
      W.__bot = '끝';
    } catch (e) {
      W.__bot = '실패 ' + (e.stack || e);
    }
  };
})();
