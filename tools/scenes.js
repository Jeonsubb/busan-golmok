// 시연 영상 대본. vt.js, film.js 다음에 넣는다 (게임 빌드에는 들어가지 않음)
// SC[이름]={n:찍을 프레임 수, f:첫 프레임 직전까지 준비}. 찍는 쪽은 f()를 기다린 다음 tick(1/30)과 화면 저장을 n번 되풀이한다
(() => {
  const W = window,
    G = __g,
    SC = (W.SC = {});
  const real = () =>
    new Promise(r => {
      const c = new MessageChannel();
      c.port1.onmessage = () => r();
      c.port2.postMessage(0);
    });
  // 약속이나 조건이 풀릴 때까지 화면 밖에서 시간을 돌린다
  W.until = async (f, max = 1500) => {
    for (let i = 0; i < max; i++) {
      if (f()) return true;
      tick(1 / 30);
      await real();
    }
    console.warn('until 끝까지 안 풀림');
    return false;
  };
  W.wait = async p => {
    let d = 0;
    Promise.resolve(p).then(
      () => (d = 1),
      e => {
        console.error(e);
        d = 1;
      },
    );
    await until(() => d);
  };
  const q = (s, r = document) => r.querySelector(s),
    qa = (s, r = document) => [...r.querySelectorAll(s)],
    btn = (t, r = document) => qa('button', r).find(b => b.textContent.trim().startsWith(t));
  // 이어지는 조각에서는 자막이 깜빡이지 않게 앞뒤 흐림을 끈다
  const cap = (s, sec, tag, x, o = {}) => {
    caption(s, sec, tag, x);
    if (o.on) W.capt.t0 -= 1;
    if (o.off) W.capt.t1 += 9;
    if (o.at) W.at(o.at, () => {});
  };
  const nocap = () => {
    W.capt = { t0: -9, t1: -9 };
  };
  const calm = () => {
    halt();
    clearCues();
    quiet();
    if (G.ui.open) G.ui.close();
    G.ui.cap();
    qa('#toast,#help').forEach(e => e.classList.remove('on'));
  };
  // 밤 장면이 남아 있으면 끝까지 닫고 넘어간다
  const nightOff = async () => {
    for (let i = 0; i < 5 && (G.sw() || G.lock); i++) {
      const w = G.sw();
      if (w && !w.out) {
        if (G.ui.open) G.ui.close();
        G.nightOut();
      }
      await until(() => !G.sw() && !G.lock, 240);
    }
  };
  const out = async () => {
    await nightOff();
    calm();
    if (G.alley) {
      await wait(G.leave());
      await until(() => !G.lock);
    }
  };
  // 골목에 들어가 골목지기 인사를 넘긴 상태로 만든다
  const go = async (id, { talk = 0, lit = 0 } = {}) => {
    await out();
    if (!lit) {
      G.save.lit[id] = [];
      delete G.save.done[id];
    }
    await wait(G.enter(id));
    await until(() => !G.lock && G.alley);
    if (!talk) quiet();
    run(6);
  };
  // 이 골목에서 찍을 부탁 셋을 정한다
  const plan = L => {
    const A = G.alley,
      S = L.map(([n]) => shopOf(n));
    A.quest.drop();
    A.folk.unkeep(S);
    A.err = S;
    L.forEach(([n, k], i) => {
      S[i].qt = k;
      A.folk.keeper(S[i]);
    });
    A.sel = S.find(s => !s.on) || null;
    G.prog();
    return S;
  };
  const lightN = (n, not = []) => {
    const A = G.alley;
    for (const s of A.slots
      .filter(s => !s.on && !A.err.includes(s) && !not.includes(s))
      .sort((a, b) => Math.hypot(a.fx - G.P.p.x, a.fz - G.P.p.z) - Math.hypot(b.fx - G.P.p.x, b.fz - G.P.p.z))
      .slice(0, n)) {
      A.light(s);
      G.keep(s, 1);
      A.folk.guests(s, 1);
    }
    G.prog();
  };
  const say = () => {
    const b = q('#talk [data-n]');
    b && b.click();
  };
  const place = (x, z, a, yaw, d, pt) => {
    G.spawn(x, z, a);
    G.V.yaw = yaw;
    G.V.d = d;
    G.V.pitch = pt;
    G.V.t.copy(G.P.p);
    G.V.free = 9;
    G.V.to = null;
  };

  // 1. 첫 화면
  SC.a1 = {
    n: 88,
    f: async () => {
      nocap();
      run(20);
    },
  };
  // 2. 캐릭터 만들기
  SC.a2 = {
    n: 86,
    f: async () => {
      q('#title button')?.click();
      await until(() => G.mode == 'edit');
      run(8);
      cap('내 캐릭터를 만들고', 2.7);
      const pk = (k, i) => q(`#edit [data-k="${k}"][data-i="${i}"]`)?.click(),
        tb = t => q(`#edit [data-t="${t}"]`)?.click();
      [
        () => pk('skin', 4),
        () => pk('hair', 5),
        () => pk('hairC', 5),
        () => tb('옷'),
        () => pk('top', 2),
        () => pk('topC', 3),
        () => pk('bot', 2),
        () => tb('소품'),
        () => pk('item', 2),
      ].forEach((f, i) => W.at(0.25 + i * 0.27, f));
    },
  };
  // 2-2. 만든 캐릭터 그대로 부산역 광장을 달려 나가 갈매기를 잡는다
  SC.a2b = {
    n: 92,
    f: async () => {
      q('#edit #ok')?.click();
      await until(() => G.mode == 'play');
      quiet();
      qa('#help,#toast').forEach(e => e.classList.remove('on'));
      G.flow = false;
      G.tod = 10.6;
      const s = G.city.L.busanstation,
        at = (a, b) => [
          s.x + a * Math.cos(s.rot) + b * Math.sin(s.rot),
          s.z - a * Math.sin(s.rot) + b * Math.cos(s.rot),
        ];
      const p = at(...(W.A2 || [-0.2, 3.6])),
        y = s.rot + (W.A2Y ?? -0.35);
      G.spawn(p[0], p[1], y);
      G.V.yaw = y + Math.PI + (W.A2C ?? 0.35);
      G.V.pitch = 0.17;
      G.V.d = 6.6;
      G.V.t.copy(G.P.p);
      G.V.free = 9;
      run(70);
      G.spawn(p[0], p[1], y);
      G.V.yaw = y + Math.PI + (W.A2C ?? 0.35);
      G.V.pitch = 0.17;
      G.V.d = 6.6;
      G.V.t.copy(G.P.p);
      G.V.free = 9;
      // 달려 나갈 길을 막고 선 사람은 첫 프레임 전에 치운다
      for (let i = 0; i < 3; i++) {
        for (const a of G.city.crowd.P) {
          if (!a.l) continue;
          const dx = a.x - p[0],
            dz = a.z - p[1],
            f = dx * Math.sin(y) + dz * Math.cos(y),
            s = Math.abs(dx * Math.cos(y) - dz * Math.sin(y));
          if (f > -7 && f < 17 && s < 2.9) a.l = null;
        }
        run(1);
      }
      const k = dt => {
        const d = y + Math.PI - G.V.yaw;
        G.joy.x = -Math.sin(d) * 0.98;
        G.joy.y = Math.cos(d) * 0.98;
      };
      W.auto = k;
      cap('부산역에서 출발', 2.7);
      W.at(W.A2J || 0.95, () => G.jump());
      W.at((W.A2J || 0.95) + 0.27, () => {
        G.jump();
        G.key.Space = true;
      });
    },
  };
  // 3. 갈매기를 잡고 광안대교를 넘어 해운대로
  SC.a3 = {
    n: 136,
    f: async () => {
      halt();
      G.key.Space = false;
      q('#edit #ok')?.click();
      await until(() => G.mode == 'play');
      quiet();
      G.flow = false;
      G.tod = 16.9;
      const a = Math.atan2(150, -52);
      G.spawn(214, 146, a);
      const P = G.P;
      P.p.y = 11.5;
      P.st = 'glide';
      P.ground = false;
      P.en = 1;
      P.v.set(Math.sin(a) * 30, 0, Math.cos(a) * 30);
      G.V.t.copy(P.p);
      G.key.ShiftLeft = true;
      G.key.Space = true;
      // 비스듬한 옆에서 갈매기 다리를 쥔 손을 보여 주고 등 뒤로 돌아간다. 카메라가 돌아도 나는 쪽은 그대로 둔다
      let t = -22 / 30;
      const [Y0, Y1, D0, D1, P0, P1] = W.A3 || [1.05, -0.1, 5, 7.2, 0.04, 0.16];
      W.auto = dt => {
        t += dt;
        const k = Math.min(1, Math.max(0, (t - 0.2) / 2.3)),
          e = k * k * (3 - 2 * k);
        G.V.free = 9;
        G.V.yaw = a + Math.PI + Y0 + (Y1 - Y0) * e;
        G.V.pitch = P0 + (P1 - P0) * e;
        G.V.d = D0 + (D1 - D0) * e;
        const d = a + Math.PI - G.V.yaw;
        G.joy.x = -Math.sin(d) * 0.98;
        G.joy.y = Math.cos(d) * 0.98;
      };
      run(22);
      W.at(1.2, () => (G.key.Space = false));
      W.at(2.6, () => (G.key.Space = true));
      W.at(3.6, () => (G.key.Space = false));
      cap('부산 어디든 걷고, 갈매기로 날아요', 4.05);
    },
  };
  // 4. 도장. 카메라가 명소 앞으로 돌아 들어가고 카드가 옆에 뜬다
  const by = (s, k = 0.9) => {
    const m = s.m,
      c = Math.cos(m[2]),
      q = Math.sin(m[2]);
    return [s.x + q * 0.5 + c * 0.35 * k, s.z + c * 0.5 - q * 0.35 * k];
  };
  const stay = () => {
    for (const a of G.city.crowd.P) if (a.l && Math.hypot(a.x - G.P.p.x, a.z - G.P.p.z) < 7) a.l = null;
  };
  SC.a4 = {
    n: 104,
    f: async () => {
      halt();
      G.key.Space = false;
      calm();
      G.tod = 15.6;
      const s = G.byId[261];
      delete G.save.stamps[s.id];
      G.city.setStamps(G.save.stamps);
      const [x, z] = by(s),
        a = s.m[2] + Math.PI;
      G.spawn(x, z, a);
      G.V.yaw = a + Math.PI + 0.5;
      G.V.pitch = 0.24;
      G.V.d = 7.4;
      G.V.t.copy(G.P.p);
      G.V.free = 9;
      run(40);
      stay();
      cap('명소 127곳에서 도장 찍기', 2.7);
      W.at(0.16, () => G.act() && G.doAct());
    },
  };
  // 4-2. 명소마다 다른 모형. 한 박에 한 곳씩, 모형이 박자에 맞춰 튄다. 카드는 감추고 카메라만 쓴다
  const seat = async (s, tod) => {
    halt();
    calm();
    G.tod = tod;
    G.save.stamps[s.id] = 1;
    G.city.setStamps(G.save.stamps);
    const [x, z] = by(s);
    G.spawn(x, z, s.m[2]);
    run(30);
    stay();
    G.ui.spot(s, false, 1);
    const p = q('#pan');
    p.style.visibility = 'hidden';
    G.show.q = null;
    G.show.go(s, { offsetLeft: innerWidth, offsetTop: innerHeight });
    run(46);
    stay();
    hud(0);
    G.P.emote = 'pose';
  };
  const LM = [
    [527, '사직야구장'],
    [1422, '송도해상케이블카'],
    [365, '감천문화마을'],
    [421, '영화의전당'],
    [402, '범어사'],
    [1310, '롯데월드 어드벤처 부산'],
    [348, '청사포 해변열차'],
    [813, '부산신발이야기'],
  ];
  LM.forEach(([id, n], i) => {
    SC['l_' + id] = {
      n: 26,
      f: async () => {
        await seat(G.byId[id], W.LT?.[id] ?? 10.2);
        cap(n, 9, '', null, { on: 1, off: 1 });
        W.auto = dt => G.show.turn((i % 2 ? 1 : -1) * dt * 30, 0);
        W.at(0.04, () => {
          G.city.sp3.hop(id);
          G.snd.stamp();
          G.place(G.byId[id], 0.03);
        });
      },
    };
  });
  const unseat = () => {
    const p = q('#pan');
    p.style.visibility = '';
    hud(1);
    W.auto = null;
    G.P.emote = '';
    if (G.ui.open) G.ui.close();
    G.show.q && ((G.show.q.on = false), (G.show.q.w = 0), G.show.end());
  };
  // 4-3. 밤이 되면 도장 찍은 곳마다 불이 들어온다. 용두산 둘레를 위에서 내려다본다
  SC.l_n = {
    n: 104,
    f: async () => {
      unseat();
      calm();
      G.save.pr = G.save.pr || {};
      G.save.pr.nl = 1;
      q('#act').style.visibility = 'hidden';
      const L = [368, 364, 1444, 367, 267, 302, 268, 272, 418, 273, 274].map(i => G.byId[i]).filter(Boolean),
        t = G.byId[368];
      for (const s of G.D.spots) delete G.save.stamps[s.id];
      G.city.setStamps(G.save.stamps);
      G.tod = 20.7;
      const c = [t.m[0], t.m[3], t.m[1]];
      G.spawn(t.x, t.z, 0);
      run(150);
      G.P.p.y += 60;
      hud(0);
      G.ui.cap?.();
      camPatch();
      const T0 = W.VT,
        [A, R, Y] = W.LN || [2.5, 27, 15];
      W.shotCam = v => {
        const k = v - T0,
          a = A + k * 0.05,
          r = R - k * 1.3;
        return {
          p: [c[0] + Math.sin(a) * r, c[1] + Y - k * 0.35, c[2] + Math.cos(a) * r],
          l: [c[0], c[1] + 1.2, c[2]],
        };
      };
      run(1);
      cap('밤에는 도장 찍은 곳마다 불이 켜져요', 2.75);
      L.sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z)).forEach((s, i) =>
        W.at(0.3 + i * 0.19, () => {
          G.save.stamps[s.id] = 1;
          G.city.setStamps(G.save.stamps);
          G.snd.lamp();
        }),
      );
      G.noFall = 1;
    },
  };
  // 4-4. 수첩 도장판. 가 본 곳만 색이 들어와 있다
  SC.i0 = {
    n: 104,
    f: async () => {
      W.shotCam = null;
      hud(1);
      q('#act').style.visibility = '';
      calm();
      G.tod = 11;
      const S = G.D.spots;
      S.forEach((s, i) => {
        if ((i * 7) % 10 < 6) G.save.stamps[s.id] = Date.now() - i * 36e5;
        else delete G.save.stamps[s.id];
      });
      G.city.setStamps(G.save.stamps);
      const h = S.find(s => s.n.startsWith('구 백제'));
      G.spawn(h.x, h.z, 0);
      run(6);
      G.ui.book('도장');
      for (let i = 0; i < 260; i++) {
        tick(1 / 30);
        if (i % 8 == 0) await real();
      }
      cap('가 본 곳은 수첩에 모형으로 남아요', 2.75, '', 470);
      const g = q('#pan .pg');
      let y = 0;
      W.auto = dt => {
        y = Math.min(1, y + dt / 2.6);
        const e = y * y * (3 - 2 * y);
        g.scrollTop = e * 420;
      };
    },
  };
  // 5. 도시철도
  SC.a5 = {
    n: 104,
    f: async () => {
      W.auto = null;
      calm();
      const st = G.city.st.find(s => s.n == '남포');
      G.spawn(st.x + 2, st.z + 2, 0);
      run(10);
      G.ui.map('metro', st);
      run(8);
      cap('도시철도는 실제 노선 그대로', 2.65, '', 496);
      const i = G.city.st.findIndex(s => s.n == '해운대');
      W.at(0.45, () => {
        const e = q(`#mg [data-t=st][data-i="${i}"]`);
        e && e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      W.at(1.35, () => btn('이 역으로 가기')?.click());
    },
  };
  // 5-2. 골목 입구. 문을 지나 걸어 들어가는 처음 몇 초
  const inn = async (id, k) => {
    await out();
    G.noWalk = 0;
    G.save.lit[id] = [];
    delete G.save.done[id];
    G.enter(id);
    await until(() => !G.lock && G.alley, 900);
    run(k);
  };
  ['gamcheon', 'gijang', 'dongnae', 'gupo'].forEach((id, i) => {
    SC['w_' + id] = {
      n: 44,
      f: async () => {
        await inn(id, id == 'gamcheon' ? 26 : 22);
        cap('골목 입구도 실제 모습을 본떠서', 9, '', 856, { on: i > 0, off: 1 });
      },
    };
  });
  // 6. 불 꺼진 골목
  SC.b1 = {
    n: 132,
    f: async () => {
      await inn('bupyeong', 54);
      cap('불 꺼진 골목 열두 곳. 간판은 실제 가게 이름입니다', 4.05);
    },
  };
  // 6-2. 동네 일. 시키는 대로 손을 놀린다
  const hand = () => {
    W.auto = () => {
      const J = G.job;
      if (!J || J.done) return;
      const w = J.want?.() || {};
      for (const k of ['a', 'l', 'r']) w[k] && !(k == 'a' && W.hold) ? J.down(k) : J.free(k);
    };
  };
  const gig = async (id, sec) => {
    await nightOff();
    calm();
    W.hold = 0;
    W.seed(7);
    G.gig(id);
    await until(() => G.job && !G.lock && !G.job.done, 1500);
    run(12);
    W.seed(7);
    hand();
    run(Math.round(sec * 30));
  };
  // 파전은 익는 때가 판마다 달라서, 뒤집기 s초 전까지 돌려 놓고 찍기 시작한다
  const flip = s =>
    until(() => {
      const g = G.job?.gz;
      return g && g.z && g.p > (g.z[0] + g.z[1]) / 2 - s / 4.4;
    }, 400);
  SC.jg = {
    n: 48,
    f: async () => {
      await out();
      G.save.job = {};
      G.save.jp = {};
      delete G.save.towel;
      run(6);
      G.ui.pick('job');
      run(16);
      cap('골목마다 그 동네 손일이 하나씩', 9, '동네 일', null, { off: 1 });
      W.at(0.85, () => document.querySelector('[data-j=jeonpo]')?.classList.add('go'));
      W.at(1.2, () => G.snd.click());
    },
  };
  // [시작 초, 곳, 할 일]
  const JT = {
    jeonpo: [3.35],
    gijang: [9.1, '기장시장', '그물에서 멸치 털기'],
    dongnae: [1.2, '동래시장', '파전 한 번에 뒤집기'],
    sasipgyedan: [6.75, '40계단', '아코디언 주고받기'],
    bupyeong: [5.9, '부평깡통시장', '비빔당면 팔기'],
    ibagu: [9.6, '초량', '물지게 지고 168계단'],
    haeridan: [0.9, '해리단길', '옛 철길 걷기'],
    mangmi: [4.5, '망미골목', '나무 실감개 굴리기'],
    gamcheon: [12.1, '감천문화마을', '벽화 칠하기'],
    huinnyeoul: [0, '흰여울문화마을', '망원경으로 배 찾기'],
    pnu: [9.4, '부산대 앞', '거리 공연'],
    gupo: [11.3, '구포시장', '뻥튀기 튀기기'],
  };
  for (const id in JT)
    SC['j_' + id] = {
      n: id == 'jeonpo' ? 126 : id == 'gupo' ? 86 : 44,
      f: async () => {
        const [t, at, w] = JT[id];
        G.save.job = G.save.job || {};
        G.save.jp = G.save.jp || {};
        if (id == 'gupo')
          for (const a of G.D.alleys)
            if (a.id != 'gupo') {
              G.save.job[a.id] = 3;
              G.save.jp[a.id] = 90;
            }
        await gig(id, t);
        if (id == 'dongnae') await flip(0.42);
        // 배가 한가운데 올 때까지 기다렸다가 찍기 시작하고, 조금 뒤에 누른다
        if (id == 'huinnyeoul') {
          const J = G.job;
          await until(() => J.sc.length >= 1, 900);
          W.hold = 1;
          await until(() => J.want?.()?.a, 900);
          W.at(0.62, () => {
            W.hold = 0;
          });
        }
        if (!at) cap('골목마다 그 동네 손일이 하나씩', 4, '동네 일', null, { on: 1 });
        else cap(w, 9, at, null, { on: 1, off: 1 });
        if (id == 'huinnyeoul') document.getElementById('vcap').style.top = '12px';
      },
    };
  // 점수표와 일꾼 수건. j_gupo에 이어서 찍는다
  SC.wg = {
    n: 88,
    f: async () => {
      hand();
      await until(() => G.ui.open == 'wage', 300);
      W.auto = null;
      cap('잘할수록 손님이 많이 와요', 2.6);
      W.at(1.45, () => document.querySelector('.wg [data-t]')?.click());
    },
  };
  // 카메라 코앞을 지나가는 손님은 그 순간만 숨긴다
  {
    const P = G.post,
      r0 = P.render.bind(P);
    P.render = (sc, c, t) => {
      const h = [];
      if (G.alley && !G.sw())
        for (const p of G.alley.folk.P) {
          const o = p.c.g.position;
          if (
            p.c.g.visible &&
            !p.keep &&
            Math.hypot(o.x - c.position.x, o.y + 1 - c.position.y, o.z - c.position.z) < (W.nearHide ?? 3.4)
          ) {
            p.c.g.visible = false;
            h.push(p);
          }
        }
      r0(sc, c, t);
      for (const p of h) p.c.g.visible = true;
    };
  }
  // 7. 부탁 하나. 배달 (부평깡통시장 아케이드)
  SC.c1 = {
    n: 74,
    f: async () => {
      if (G.alley?.D.id != 'bupyeong') await go('bupyeong');
      for (const n of ['2대째소문난죽집', '깡통시장바리스타', '깡통원조조방낙지']) {
        const s = shopOf(n);
        if (!G.save.cart.some(c => c.n == s.n)) G.cart(s);
      }
      calm();
      W.seed(11);
      const S = plan([
        ['시장분식', 'carry'],
        ['깡통시장바리스타', 'find'],
        ['깡통원조조방낙지', 'gull'],
      ]);
      lightN(4, [...S, shopOf('아리곳간부산깡통')]);
      front(S[0]);
      const A = G.alley,
        all = A.slots,
        t = shopOf('아리곳간부산깡통');
      A.slots = [S[0], t];
      A.quest.ask(S[0]);
      A.slots = all;
      run(26);
      say();
      run(4);
      cap('배달. 뛰면 쏟고 늦으면 식어요', 9, '부탁 하나', null, { off: 1 });
      W.at(1.8, say);
    },
  };
  SC.c2 = {
    n: 92,
    f: async () => {
      const Q = G.alley.quest;
      if (!Q.q) quiet();
      const t = Q.q.to;
      nav(t.fx, t.fz, { r: 1.1 });
      for (let i = 0; i < 900 && Math.hypot(t.fx - G.P.p.x, t.fz - G.P.p.z) > 19; i++) tick(1 / 30);
      cap('배달. 뛰면 쏟고 늦으면 식어요', 9, '부탁 하나', null, { on: 1, off: 1 });
    },
  };
  SC.c3 = {
    n: 62,
    f: async () => {
      const Q = G.alley.quest,
        t = Q.q.to;
      halt();
      W.nearHide = 5.2;
      front(t, { w: 2.4, o: -0.42 });
      W.at(2.4, () => {
        W.nearHide = 3.4;
      });
      W.at(0.12, () => G.doAct());
      cap('배달. 뛰면 쏟고 늦으면 식어요', 2, '부탁 하나', null, { on: 1 });
    },
  };
  // 8. 부탁 둘. 손님 찾기 (전포카페거리)
  SC.d1 = {
    n: 64,
    f: async () => {
      await go('jeonpo');
      W.seed(23);
      const o = G.alley.slots.filter(s => s.k == 'food').slice(0, 2);
      const S = plan([['하이안', 'find'], ...o.map(s => [s.n, 'carry'])]);
      lightN(9, S);
      front(S[0]);
      run(60);
      G.alley.quest.ask(S[0]);
      run(26);
      say();
      run(16);
      cap('두고 간 물건 주인 찾기', 9, '부탁 둘', null, { off: 1 });
      W.at(1.65, say);
    },
  };
  SC.d2 = {
    n: 88,
    f: async () => {
      const A = G.alley,
        Q = A.quest;
      if (!Q.q) quiet();
      await until(() => Q.q, 60);
      const p = Q.q.p,
        o = p.c.g.position;
      p.keep = 1;
      p.st = 'stay';
      p.path = null;
      p.t = 1e9;
      nav(o.x, o.z, { r: 1.6 });
      for (let i = 0; i < 1500 && Math.hypot(o.x - G.P.p.x, o.z - G.P.p.z) > 7.4; i++) tick(1 / 30);
      cap('두고 간 물건 주인 찾기', 9, '부탁 둘', null, { on: 1, off: 1 });
      let ft = 0;
      const T = W.auto;
      const chk = () => {
        if (ft) return;
        if (Math.hypot(o.x - G.P.p.x, o.z - G.P.p.z) < 1.9) {
          ft = 1;
          halt();
          Q.act({ p });
        } else W.at(0.05, chk);
      };
      W.at(0.05, chk);
    },
  };
  SC.d3 = {
    n: 80,
    f: async () => {
      const A = G.alley,
        Q = A.quest,
        s = Q.q.s,
        p = Q.q.p;
      quiet();
      if (!Q.q.got) {
        Q.act({ p });
        run(4);
        quiet();
      }
      halt();
      G.V.to = null;
      front(s, { w: 2.2 });
      const [x, z] = A.folk.at(s, -1.5, 3.1);
      A.folk.put(p, x, z);
      p.path = null;
      run(6);
      cap('두고 간 물건 주인 찾기', 2.6, '부탁 둘', null, { on: 1 });
      W.at(0.35, () => G.doAct());
    },
  };
  // 9. 부탁 셋. 갈매기 쫓기 (기장시장)
  SC.e1 = {
    n: 160,
    f: async () => {
      await go('gijang');
      W.seed(5);
      const o = G.alley.slots.filter(s => s.k == 'food' && s.n != '천지대게').slice(0, 2);
      const S = plan([['천지대게', 'gull'], ...o.map(s => [s.n, 'find'])]);
      lightN(12, S);
      front(S[0]);
      run(40);
      const A = G.alley,
        Q = A.quest,
        s = S[0];
      Q.begin(s, 'gull', {});
      run(74);
      qa('#toast').forEach(e => e.classList.remove('on'));
      chase();
      const T = W.auto;
      let c = 0;
      W.auto = dt => {
        T(dt);
        c -= dt;
        if (
          Q.q &&
          c < 0 &&
          Q.q.L.some(
            b =>
              (b.st == 'in' || b.st == 'eat') &&
              Math.hypot(b.b.g.position.x - G.P.p.x, b.b.g.position.z - G.P.p.z) < 3.4,
          )
        ) {
          Q.shout();
          c = 1.2;
        }
      };
      cap('생선 노리는 갈매기 쫓기', 9, '부탁 셋', null, { off: 1 });
    },
  };
  SC.e2 = {
    n: 50,
    f: async () => {
      const Q = G.alley.quest;
      if (Q.q) {
        const s = Q.q.s;
        Q.q.T = 0.05;
        meet(s, 1.55, 1.9, -0.55);
        await until(() => !Q.q, 80);
      }
      halt();
      run(2);
      cap('생선 노리는 갈매기 쫓기', 1.6, '부탁 셋', null, { on: 1 });
    },
  };
  // 10. 부탁 넷. 홍보 사진
  SC.f1 = {
    n: 60,
    f: async () => {
      await go('huinnyeoul');
      W.seed(8);
      const S = plan([
        ['바다상점', 'photo'],
        ...G.alley.slots
          .filter(s => s.n != '바다상점' && s.k == 'food')
          .slice(0, 2)
          .map(s => [s.n, 'find']),
      ]);
      front(S[0]);
      const Q = G.alley.quest;
      Q.begin(S[0], 'photo', {});
      const [x, z] = G.alley.folk.at(S[0], -0.75, 1.05);
      G.spawn(x, z, S[0].a);
      G.ui.photo(Q.q);
      G.V.d = 5.3;
      G.V.pitch = 0.1;
      run(20);
      cap('가게 홍보 사진 찍어 주기', 9, '부탁 넷', 40, { off: 1 });
      W.at(1.5, () => G.ui.snap());
    },
  };
  SC.f2 = {
    n: 58,
    f: async () => {
      await until(() => G.ui.open == 'talk', 90);
      run(4);
      q('#toast').classList.remove('on');
      q('#toast').style.visibility = 'hidden';
      W.at(3, () => {
        q('#toast').style.visibility = '';
      });
      cap('가게 홍보 사진 찍어 주기', 1.85, '부탁 넷', null, { on: 1 });
    },
  };
  // 11. 고양이. 사람과 고양이가 다 보이고 카메라 앞이 트인 자리를 고른다
  SC.g1 = {
    n: 98,
    f: async () => {
      const [id, ci] = W.CAT || ['huinnyeoul', 1];
      quiet();
      G.save.done[id] = Date.now();
      await go(id, { lit: 1 });
      run(30);
      const A = G.alley,
        c = A.cats.L[ci];
      G.save.cats[id] = [];
      c.met = false;
      let b = null,
        bs = -99;
      for (let k = 0; k < 32; k++) {
        const t = k * 0.19635;
        for (const r of [1.45, 1.7]) {
          const x = c.x + Math.sin(t) * r,
            z = c.z + Math.cos(t) * r;
          if (A.hit(x, z) || Math.abs(A.T(x, z) - A.T(c.x, c.z)) > 0.45) continue;
          for (const u of [0.9, 1.25, 1.6, -0.9, -1.25, -1.6]) {
            const y = A.T(x, z) + 1.5,
              w = t + Math.PI * 2 + u,
              m = { x: (x + c.x) / 2, y: y - 0.5, z: (z + c.z) / 2 };
            let v = 0;
            for (const d of [2.2, 3.4, 4.6]) {
              const q = { x: m.x + Math.sin(w) * d, y: y + 0.2 + d * 0.2, z: m.z + Math.cos(w) * d };
              v +=
                (A.hit(q.x, q.z) ? -1 : 0) +
                (A.T(q.x, q.z) > q.y - 0.25 ? -2 : 0) +
                A.view(q, { x: c.x, y: A.T(c.x, c.z) + 0.35, z: c.z }) +
                A.view(q, m);
            }
            if (v > bs) {
              bs = v;
              b = [x, z, t + Math.PI, w];
            }
          }
        }
      }
      place(b[0], b[1], b[2], b[3], 4.1, 0.2);
      run(12);
      cap('골목마다 사는 고양이 세 마리', 2.75, '', 40);
      W.at(0.3, () => {
        const q = G.act();
        if (q?.k == 'cat') G.doAct();
        else console.warn('고양이 아님', q?.k);
      });
    },
  };
  // 12. 골목이 다 켜지고 밤 장면이 열린다
  SC.h1 = {
    n: 126,
    f: async () => {
      W.auto = null;
      hud(1);
      q('#act').style.visibility = '';
      await go('bupyeong', { lit: 1 });
      W.seed(3);
      const A = G.alley;
      const S = plan([
        ['2대째소문난죽집', 'carry'],
        ['깡통시장바리스타', 'find'],
        ['깡통원조조방낙지', 'gull'],
      ]);
      for (const s of S)
        if (!s.on) {
          A.light(s);
          G.keep(s, 3);
          A.folk.guests(s, 2);
        }
      delete G.save.done.bupyeong;
      const d = A.dir,
        h1 = W.H1 || [-1.2, 1.5],
        sp = [A.D.spawn[0] + d[1] * h1[0] + d[0] * h1[1], A.D.spawn[1] - d[0] * h1[0] + d[1] * h1[1]],
        y = Math.atan2(d[0], d[1]);
      place(sp[0], sp[1], y, y + Math.PI, 6.2, 0.2);
      run(30);
      const on = A.slots.filter(s => s.on).length;
      if (on < A.need) lightN(A.need - on - 1, []);
      run(20);
      place(sp[0], sp[1], y, y + Math.PI, 6.2, 0.2);
      for (const p of A.folk.P)
        if (!p.keep && Math.hypot(p.c.g.position.x - sp[0], p.c.g.position.z - sp[1]) < 2.6) {
          A.folk.put(
            p,
            sp[0] + d[0] * (9 + Math.random() * 4) + d[1] * (Math.random() - 0.5) * 2,
            sp[1] + d[1] * (9 + Math.random() * 4) - d[0] * (Math.random() - 0.5) * 2,
          );
          p.path = null;
        }
      run(2);
      cap('다 도와주면 골목이 깨어나요', 3.4);
      const l = A.slots.find(s => !s.on);
      W.at(0.1, () => {
        A.light(l);
        G.keep(l, 1);
        G.prog();
      });
    },
  };
  SC.h2 = {
    n: 150,
    f: async () => {
      nocap();
      await until(() => G.sw() && G.sw().t > 0.9, 400);
    },
  };
  SC.h3 = {
    n: 74,
    f: async () => {
      await until(() => G.ui.open == 'done', 500);
      run(6);
      W.at(1.25, () => q('#pan [data-s]')?.click());
    },
  };
  // 13. 골목마다 다른 밤
  for (const [id, t] of [
    ['huinnyeoul', 2.4],
    ['dongnae', 2.2],
    ['gijang', 2.2],
    ['gamcheon', 2.6],
    ['haeridan', 2.6],
    ['ibagu', 3.2],
    ['sasipgyedan', 2.6],
    ['jeonpo', 2.4],
    ['mangmi', 2.4],
    ['gupo', 2.4],
    ['pnu', 2.4],
  ])
    SC['n_' + id] = {
      n: 46,
      f: async () => {
        await go(id, { lit: 1 });
        const A = G.alley;
        G.save.done[id] = G.save.done[id] || Date.now();
        if (!A.fin) {
          A.finale();
          for (const s of A.slots.slice(0, 99))
            if (Math.random() < 0.4) {
              s.on = true;
              s.shown = 1;
              A.setLit(s, 1);
            }
        }
        G.prog();
        run(30);
        G.night();
        await until(() => G.sw() && G.sw().t >= t, 600);
        cap('골목마다 밤 풍경이 달라요', id == 'pnu' ? 1.5 : 9, '', null, { on: id != 'huinnyeoul', off: id != 'pnu' });
      },
    };
  // 14. 밤 엽서 열두 장
  SC.i1 = {
    n: 80,
    f: async () => {
      await out();
      G.D.alleys.forEach((a, i) => {
        G.save.done[a.id] = G.save.done[a.id] || Date.now();
        if (!(G.save.cust[a.id] > 9)) G.save.cust[a.id] = 14 + (i % 5);
      });
      G.tod = 20.4;
      run(10);
      G.ui.book('골목');
      run(14);
      cap('골목을 밝히면 밤 엽서가 한 장씩', 2.15, '', 470);
      const g = q('#pan .pg');
      let y = 0;
      W.auto = dt => {
        y = Math.min(1, y + dt / 2.4);
        const e = y * y * (3 - 2 * y);
        g.scrollTop = e * 330;
      };
    },
  };
  // 15. 영수증
  SC.j1 = {
    n: 112,
    f: async () => {
      W.auto = null;
      await nightOff();
      calm();
      run(4);
      G.ui.book('담은 가게');
      run(14);
      cap('담은 가게는 QR 영수증으로. 폰으로 찍으면 실제 길 안내', 2.7, '', 600);
    },
  };
  // 15-1. 행사 안내판. 이름과 날짜를 적고 명단을 붙여 넣으면 안내판이 채워진다. 지난 10월 사십야계에 나온 집 가운데 게임에 있는 열한 곳을 보기로 쓴다
  const EV = {
      id: 'sasipgyedan',
      n: '사십야계',
      a: '2026-10-23',
      b: '2026-10-24',
      t: '16:00~21:00',
      L: '된장한상, 카페트리, 석기시대, 간절한타로, 국제상인, 강가면옥, 구포밀면, 마뜰리에, 투쉐프, 전주식당, 일레븐',
    },
    put = (e, v) => {
      e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true }));
    },
    hf = (k, v) => put(q(`.hsf [data-k="${k}"]`), v);
  SC.ev1 = {
    n: 112,
    f: async () => {
      W.auto = null;
      await out();
      G.hs = null;
      G.save.hs = {};
      G.tod = 17;
      run(6);
      G.ui.sign(EV.id);
      await until(() => q('.sn [data-h]'), 300);
      q('.sn [data-h]').click();
      await until(() => q('.hse .sl canvas'), 300);
      run(16);
      cap('행사 안내판도 바로. 지난 10월 사십야계를 넣어 보면', 3.3);
      q('#vcap').style.left = '374px';
      [...EV.n].forEach((_, i, L) => W.at(0.3 + i * 0.12, () => hf('n', L.slice(0, i + 1).join(''))));
      W.at(0.86, () => hf('a', EV.a));
      W.at(0.96, () => hf('b', EV.b));
      W.at(1.06, () => hf('t', EV.t));
      W.at(1.42, () => {
        G.snd.click();
        put(q('.hsq'), EV.L);
      });
      W.at(1.8, () => q('.hsm [data-all]')?.click());
    },
  };
  // 15-1-2. 그 주소로 들어온 골목. 함께하는 집마다 등이 걸려 있다. 한 박에 한 집씩 넘긴다. 지난 행사에는 등이 걸리지 않아서 날짜를 빼고 들어간다
  [
    ['ev2', '전주식당', { w: 4.4, d: 5.6, pt: 0.1, o: -0.2 }],
    ['ev2b', '마뜰리에', { w: 4.2, d: 4.6, pt: 0.1 }],
    ['ev2c', '된장한상', { w: 4.2, d: 4.6, pt: 0.1 }],
  ].forEach(([k, n, o], i) => {
    SC[k] = {
      n: 28,
      f: async () => {
        if (!G.alley?.hs) {
          const H = G.save.hs[EV.id];
          G.hs = { id: EV.id, ...H, a: '', b: '', c: new Set(H.c) };
          G.save.done[EV.id] = Date.now();
          await go(EV.id, { lit: 1 });
          G.hs = null;
          W.seed(4);
          run(30);
        }
        hud(0);
        q('#act').style.visibility = 'hidden';
        front(shopOf(n), o);
        const p = G.P.p;
        const s0 = shopOf(n).a + Math.PI / 2;
        for (const f of G.alley.folk.P) {
          const g = f.c.g.position;
          if (!f.keep && Math.hypot(g.x - p.x, g.z - p.z) < 11) {
            G.alley.folk.put(f, p.x + Math.sin(s0) * 17, p.z + Math.cos(s0) * 17);
            f.path = null;
          }
        }
        run(8);
        cap('함께하는 집마다 청사초롱이 걸려요', 9, '', null, { on: i > 0, off: 1 });
        W.auto = dt => {
          G.V.free = 9;
          G.V.yaw += dt * (i % 2 ? -0.16 : 0.16);
        };
      },
    };
  });
  // 15-2. 여럿이 이어 밝히기. 감천만 뺀 열한 곳 기록(relay)으로 화면을 열고, 열두 곳 기록을 window.RD에 넣은 뒤 r1, k1, k2를 이어서 찍는다. 열두 곳 기록으로 열면 첫 단추가 바로 마지막 장면으로 간다. 첫 화면에 얼굴이 차례로 차고, 마지막 골목을 고른다
  const RO = [
    'sasipgyedan',
    'ibagu',
    'bupyeong',
    'huinnyeoul',
    'gupo',
    'jeonpo',
    'pnu',
    'dongnae',
    'mangmi',
    'haeridan',
    'gijang',
    'gamcheon',
  ];
  W.relayN = n => {
    const R = G.relay,
      T = q('#title');
    W.RD = W.RD || { ...R.done };
    R.done = {};
    G.save.done = {};
    RO.slice(0, n).forEach(k => {
      R.done[k] = W.RD[k];
      G.save.done[k] = W.RD[k].t;
      G.save.cust[k] = W.RD[k].c;
    });
    for (const k of RO.slice(n)) delete G.save.cust[k];
    if (!T) return;
    const t = document.createElement('div');
    t.innerHTML = G.ui.board();
    for (const c of ['.fc', '.ct']) q(c, T).replaceWith(q(c, t));
  };
  SC.r1 = {
    n: 142,
    f: async () => {
      nocap();
      W.relayN(1);
      run(24);
      caption('여럿이 모이면 한 사람이 한 골목씩', 9);
      Object.assign(document.getElementById('vcap').style, {
        left: 'auto',
        right: '56px',
        top: 'auto',
        bottom: '32px',
        transform: 'none',
      });
      W.capt.t0 -= 0;
      for (let i = 2; i < 12; i++)
        W.at(0.12 + (i - 2) * 0.125, () => {
          W.relayN(i);
          G.snd.lamp();
        });
      W.at(1.85, () => {
        G.snd.click();
        q('#go').click();
      });
      W.at(2.1, () => {
        const c = document.getElementById('vcap');
        c.style.display = '';
      });
      W.at(2.95, () => q('.pt [data-a=gamcheon]').classList.add('go'));
      W.at(3.6, () => G.snd.click());
    },
  };
  // 16. 열두 골목의 밤
  SC.k1 = {
    n: 318,
    f: async () => {
      calm();
      nocap();
      if (G.relay) {
        W.relayN(12);
        G.ui.begin();
        G.start();
        calm();
        run(4);
        delete G.save.fin;
        G.next = () => {};
        G.grand();
        return until(() => G.gr() && G.gr().t >= 2.2, 400);
      }
      const o = [
          'sasipgyedan',
          'ibagu',
          'bupyeong',
          'gamcheon',
          'huinnyeoul',
          'gupo',
          'jeonpo',
          'pnu',
          'dongnae',
          'mangmi',
          'haeridan',
          'gijang',
        ],
        t = Date.now();
      o.forEach((k, i) => {
        G.save.done[k] = t - (12 - i) * 6e4;
        G.save.cust[k] = G.save.cust[k] > 9 ? G.save.cust[k] : 14 + (i % 5);
      });
      delete G.save.fin;
      G.grand();
      await until(() => G.gr() && G.gr().t >= 2.2, 400);
    },
  };
  SC.k2 = {
    n: 306,
    f: async () => {
      const g = G.gr(),
        T = g.T1;
      await until(() => g.t >= T + 4.1, 900);
      W.endT = 0;
      const e = document.createElement('div');
      e.id = 'vend';
      e.style.cssText =
        'position:fixed;left:56px;bottom:52px;z-index:9998;color:#fff;opacity:0;text-shadow:0 2px 24px rgba(6,12,20,.75);pointer-events:none';
      e.innerHTML =
        '<b style="display:block;font:400 76px/1.05 Dandi,sans-serif;letter-spacing:-.02em">부산 골목 한 바퀴</b><span style="display:block;margin-top:14px;font:600 23px/1.4 Pretendard,sans-serif">명소 127곳, 골목 12곳, 동네 일 12가지, 실제 가게 간판 1,166개</span>';
      document.body.append(e);
      W.at(4.9, () => G.ui.cap());
      W.at(5.4, () => {
        W.endT = W.VT;
      });
      const T0 = W.auto;
      W.auto = dt => {
        if (W.endT) {
          const o = Math.min(1, (W.VT - W.endT) / 0.7);
          e.style.opacity = o;
        }
      };
    },
  };

  // 본 촬영 전에 밤 엽서 열두 장을 새로 찍어 둔다
  W.nites = async () => {
    for (const a of G.D.alleys) {
      await go(a.id, { lit: 1 });
      const A = G.alley;
      G.save.done[a.id] = G.save.done[a.id] || Date.now();
      if (!A.fin) A.finale();
      for (const s of A.slots)
        if (!s.on && Math.random() < 0.45) {
          s.on = true;
          s.shown = 1;
          A.setLit(s, 1);
        }
      G.prog();
      run(24);
      G.night();
      await until(() => G.sw() && G.sw().t > G.sw().T * 0.86, 700);
    }
    await out();
    return Object.keys(G.nite)
      .map(k => k + G.nite[k].length)
      .join(' ');
  };
  // 다른 나라 말. 말마다 새로 연 쪽에서 같은 골목지기의 같은 이야기를 같은 자리에서 찍어 박자에 맞춰 바꿔 끼운다
  SC.la = {
    n: 52,
    f: async () => {
      G.ui.begin();
      G.start();
      quiet();
      run(10);
      W.seed(6);
      await inn(W.LA || 'gamcheon', 54);
      await until(() => G.ui.open == 'talk', 400);
      for (const p of G.alley.folk.P) {
        const o = p.c.g.position,
          c = G.cam.position,
          q = G.P.p;
        if (!p.keep && (Math.hypot(o.x - c.x, o.z - c.z) < 4 || Math.hypot(o.x - q.x, o.z - q.z) < 3)) {
          const d = G.alley.dir;
          G.alley.folk.put(p, q.x + d[0] * 16, q.z + d[1] * 16);
          p.path = null;
        }
      }
      run(W.LR || 44);
      const l = G.save.lang;
      cap({ en: 'English', ja: '日本語', zht: '繁體中文', zhs: '简体中文' }[l], 9, '다섯 나라 말', null, {
        on: l != 'en',
        off: l != 'zhs',
      });
    },
  };
  // 폰 화면에서는 조이스틱 손잡이도 가는 쪽으로 움직여 준다
  if (G.opt.mob) {
    const T = W.tick;
    W.tick = dt => {
      T(dt);
      const k = q('#joy i');
      if (k) {
        let x = G.joy.x,
          y = G.joy.y;
        if (G.key.KeyW) y = 1;
        W.jx = (W.jx || 0) + (x - (W.jx || 0)) * 0.25;
        W.jy = (W.jy || 0) + (y - (W.jy || 0)) * 0.25;
        k.style.transform = `translate(${(W.jx * 34).toFixed(1)}px,${(-W.jy * 34).toFixed(1)}px)`;
      }
    };
  }
  // 폰 화면 셋(세로 둘, 가로 하나). 폰 크기로 새로 연 쪽에서 찍고 phones.py가 한 화면에 나란히 놓는다
  SC.m1 = {
    n: 88,
    f: async () => {
      G.ui.begin();
      G.start();
      quiet();
      run(10);
      qa('#help').forEach(e => e.classList.remove('on'));
      G.flow = false;
      G.tod = 16.9;
      const a = Math.atan2(150, -52);
      G.spawn(268, 127, a);
      const P = G.P;
      P.p.y = 13;
      P.st = 'glide';
      P.ground = false;
      P.en = 1;
      G.V.yaw = a + Math.PI - 0.1;
      G.V.pitch = 0.17;
      G.V.d = 7.6;
      G.V.t.copy(P.p);
      G.key.KeyW = true;
      G.key.Space = true;
      run(14);
      W.at(1.2, () => (G.key.Space = false));
    },
  };
  // 골목 입구 안내판 QR을 찍고 온 폰 화면. #bupyeong으로 새로 연 쪽에서 찍고 phones.py가 안내판 옆에 붙인다. 위치는 그 골목에 서 있는 것으로 꾸민다
  SC.s1 = {
    n: 172,
    f: async () => {
      nocap();
      const al = G.D.alleys.find(a => a.id == 'bupyeong'),
        m = G.D.meta,
        p = { coords: { latitude: m.lat0 - al.o[1] / m.kz, longitude: m.lon0 + al.o[0] / m.kx, accuracy: 12 } };
      Geolocation.prototype.watchPosition = ok => {
        setTimeout(() => ok(p), 300);
        return 1;
      };
      Geolocation.prototype.clearWatch = () => {};
      const t = document.createElement('i');
      t.style.cssText =
        'position:fixed;width:58px;height:58px;margin:-29px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 3px rgba(255,255,255,.8),0 2px 14px rgba(10,22,32,.35);z-index:9999;opacity:0;pointer-events:none';
      document.body.append(t);
      let a = 0,
        t0 = 9;
      const tap = (s, sel, k = 0.62) => {
        W.at(s - 0.14, () => {
          const b = q(sel).getBoundingClientRect();
          t.style.left = b.x + b.width * k + 'px';
          t.style.top = b.y + b.height * 0.55 + 'px';
          t0 = a;
        });
        W.at(s, () => q(sel).click());
      };
      W.auto = dt => {
        a += dt;
        const d = a - t0;
        t.style.opacity = d >= 0 && d < 0.33 ? 1 : 0;
        t.style.transform = `scale(${d < 0.14 ? 1.15 : 0.9})`;
      };
      run(10);
      tap(1.85, '#ft');
      tap(4.3, '.ftc [data-g]', 0.5);
    },
  };
  SC.m2 = {
    n: 88,
    f: async () => {
      halt();
      G.key.Space = false;
      nocap();
      G.save.job = G.save.job || {};
      G.save.jp = G.save.jp || {};
      await gig('dongnae', 0.6);
      await flip(1.15);
    },
  };
  // m3은 가로로 눕힌 쪽에서 찍는다
  SC.m3 = {
    n: 88,
    f: async () => {
      halt();
      G.key.Space = false;
      nocap();
      G.save.job = G.save.job || {};
      G.save.jp = G.save.jp || {};
      await gig('haeridan', 0.7);
    },
  };
})();
