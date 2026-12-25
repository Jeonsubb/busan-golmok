// 시연 영상 연출용. vt.js 다음에 넣는다 (게임 빌드에는 들어가지 않음)
(() => {
  const W = window,
    cap = document.getElementById('vcap');
  cap.style.cssText =
    'position:fixed;z-index:9999;display:flex;align-items:center;gap:13px;background:#fff;color:#13212c;font:700 27px/1.25 Dandi,sans-serif;letter-spacing:-.02em;padding:13px 24px 14px;border-radius:18px;box-shadow:0 10px 30px rgba(10,22,32,.28);white-space:nowrap;opacity:0;pointer-events:none';
  W.caption = (s, d, tag, x) => {
    const b = x != null;
    Object.assign(
      cap.style,
      b
        ? { left: x + 'px', bottom: '32px', top: 'auto', transform: 'none' }
        : { left: '50%', top: '24px', bottom: 'auto', transform: 'translateX(-50%)' },
    );
    cap.innerHTML = (tag ? `<em style="font-style:normal;color:#e0402a">${tag}</em>` : '') + `<span>${s}</span>`;
    W.capt = { t0: W.VT, t1: W.VT + d };
  };
  const st = document.createElement('style');
  st.textContent = '#help{display:none!important}';
  document.head.append(st);
  // 같은 장면은 늘 같게 나오도록 난수를 고정한다
  W.seed = n => {
    let a = n >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  // 몇 초 뒤에 할 일을 적어 두는 대본
  W.cues = [];
  const T = W.tick;
  W.tick = dt => {
    for (const c of W.cues)
      if (!c.d && W.VT >= c.t) {
        c.d = 1;
        try {
          c.f();
        } catch (e) {
          console.error('cue', e);
        }
      }
    T(dt);
  };
  W.at = (s, f) => W.cues.push({ t: W.VT + s, f });
  W.clearCues = () => {
    W.cues = [];
  };
  W.quiet = () => {
    const u = __g.ui;
    let i = 0;
    while (u.tk && i++ < 20) u.tk();
  };
  // 갈매기를 쫓아다니는 손
  W.chase = () => {
    const G = __g,
      Q = G.alley.quest;
    W.auto = () => {
      const q = Q.q;
      if (!q) {
        W.halt();
        return;
      }
      const p = G.P.p,
        b = q.L.filter(b => b.st == 'in' || b.st == 'eat').sort(
          (a, c) => Math.hypot(a.f.x - p.x, a.f.z - p.z) - Math.hypot(c.f.x - p.x, c.f.z - p.z),
        )[0];
      let tx = p.x,
        tz = p.z;
      if (b) {
        tx = b.f.x;
        tz = b.f.z;
      }
      const d = Math.hypot(tx - p.x, tz - p.z),
        a = Math.atan2(tx - p.x, tz - p.z) - (G.V.yaw + Math.PI);
      G.joy.x = d > 1.1 ? -Math.sin(a) : 0;
      G.joy.y = d > 1.1 ? Math.cos(a) : 0;
      G.key.ShiftLeft = d > 2;
    };
  };
  W.spotOf = n => __g.D.spots.find(s => s.n == n) || __g.D.spots.find(s => s.n.includes(n));
})();

(() => {
  const W = window;
  // 가게 앞에 세우고 간판이 보이는 쪽으로 카메라를 둔다
  // 가게 앞에서 주인과 마주 선다. a는 문에서 옆으로, d는 앞으로 나온 거리, o는 카메라가 도는 각도
  W.meet = (s, a, d, o) => {
    const G = __g,
      F = G.alley.folk,
      [x, z] = F.at(s, a, d),
      k = F.at(s, 0.45, 0.85);
    G.spawn(x, z, Math.atan2(k[0] - x, k[1] - z));
    G.V.yaw = s.a + o;
    G.V.pitch = 0.13;
    G.V.d = 5.3;
    G.V.t.copy(G.P.p);
    G.V.free = 9;
    halt();
    run(4);
    return G.act()?.l;
  };
  W.front = (s, { w = 1.5, d = 5.3, pt = 0.13, o = null } = {}) => {
    const G = __g,
      q = o ?? (openS(s)[1] || 0.24);
    G.spawn(s.fx + Math.sin(s.a) * w * 0.4, s.fz + Math.cos(s.a) * w * 0.4, s.a + Math.PI);
    G.V.yaw = s.a + q;
    G.V.pitch = pt;
    G.V.d = d;
    G.V.t.copy(G.P.p);
    G.V.free = 9;
    halt();
    run(4);
    return G.act()?.l;
  };
  W.nextT = () => __g.ui.tk && __g.ui.tk();
})();
(() => {
  const W = window;
  // 영상 끝 장면처럼 카메라를 직접 놓을 때
  W.shotCam = null;
  W.camPatch = () => {
    const R = __g.R;
    if (R._p) return;
    R._p = R.render;
    R.render = function (s, c) {
      if (W.shotCam && c === __g.cam) {
        const o = W.shotCam(W.VT);
        c.position.set(...o.p);
        c.lookAt(...o.l);
        c.updateMatrixWorld();
      }
      return R._p.call(R, s, c);
    };
  };
  W.hud = v => {
    for (const i of ['hud', 'labs', 'tl', 'tr'])
      if (document.getElementById(i)) document.getElementById(i).style.visibility = v ? '' : 'hidden';
  };
})();
