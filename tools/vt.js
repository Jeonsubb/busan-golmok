// 시연 영상·그림 촬영용: 게임 시간을 한 프레임씩 직접 넘긴다 (게임 빌드에는 들어가지 않음)
(() => {
  const W = window;
  W.VT = 0;
  const Q = [];
  let id = 1e6;
  W.setTimeout = (f, ms = 0, ...a) => {
    const i = ++id;
    Q.push([W.VT + ms / 1000, f, a, i, 0]);
    return i;
  };
  W.setInterval = (f, ms = 0, ...a) => {
    const i = ++id;
    if (ms == 110 && W.NOBGM) return i;
    Q.push([W.VT + ms / 1000, f, a, i, Math.max(ms, 1) / 1000]);
    return i;
  };
  W.clearTimeout = W.clearInterval = i => {
    const k = Q.findIndex(q => q[3] == i);
    if (k >= 0) Q.splice(k, 1);
  };
  const OA = W.OfflineAudioContext;
  W.OAC = null;
  W.AudioContext = function () {
    const c = new OA(2, 48000 * (W.OACLEN || 420), 48000);
    Object.defineProperty(c, 'currentTime', { get: () => W.VT });
    c.resume = () => Promise.resolve();
    W.OAC = c;
    return c;
  };
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    return st.apply(this, a.length ? a : [this.loop ? 0 : W.VT]);
  };
  // 소리는 촬영이 끝난 뒤 한꺼번에 뽑는다. 그때까지 줄이 이어져 있어야 앞 장면 소리가 남는다 (크기는 게임이 이미 0으로 낮춘다)
  AudioNode.prototype.disconnect = function () {};
  {
    const sp = AudioScheduledSourceNode.prototype.stop;
    AudioScheduledSourceNode.prototype.stop = function (t) {
      return sp.call(this, t == null ? W.VT : t);
    };
  }
  const cap = document.createElement('div');
  cap.id = 'vcap';
  document.body.append(cap);
  cap.style.cssText =
    'position:fixed;left:50%;transform:translateX(-50%);z-index:9999;background:#fff;color:#13212c;font:700 25px/1.3 Dandi,sans-serif;letter-spacing:-.02em;padding:12px 26px;border-radius:99px;box-shadow:0 8px 26px rgba(10,22,32,.22);white-space:nowrap;opacity:0;pointer-events:none';
  W.capt = { t0: -9, t1: -9 };
  W.caption = (s, d, low) => {
    cap.textContent = s;
    cap.style.top = low ? 'auto' : '24px';
    cap.style.bottom = low ? '26px' : 'auto';
    W.capt = { t0: W.VT, t1: W.VT + d };
  };
  W.auto = null;
  const seen = new WeakSet();
  W.tick = dt => {
    W.VT += dt;
    for (let g = 0; g < 400; g++) {
      const k = Q.findIndex(q => q[0] <= W.VT);
      if (k < 0) break;
      const q = Q[k];
      if (q[4]) q[0] += q[4];
      else Q.splice(k, 1);
      try {
        q[1](...q[2]);
      } catch (e) {
        console.error(e);
      }
    }
    if (W.auto) W.auto(dt);
    __g.step(dt);
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        seen.add(a);
        a.pause();
      }
      const e = a.effect.getComputedTiming().endTime,
        t = (a.currentTime || 0) + dt * 1000;
      if (t >= e && isFinite(e)) a.finish();
      else a.currentTime = t;
    }
    const c = W.capt,
      o = Math.min((W.VT - c.t0) / 0.25, (c.t1 - W.VT) / 0.25, 1);
    cap.style.opacity = Math.max(0, o);
  };
  W.run = n => {
    for (let i = 0; i < n; i++) tick(1 / 30);
  };
  W.turn = (a, b, k) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  };
  W.walk = (x, z, { run = 0, r = 1.2, k = 3 } = {}) => {
    W.arrived = false;
    const G = __g;
    W.auto = dt => {
      const dx = x - G.P.p.x,
        dz = z - G.P.p.z,
        d = Math.hypot(dx, dz);
      if (d < r) {
        G.key.KeyW = false;
        G.key.ShiftLeft = false;
        W.auto = null;
        W.arrived = true;
        return;
      }
      G.V.yaw = turn(G.V.yaw, Math.atan2(dx, dz) + Math.PI, Math.min(1, dt * k));
      G.key.KeyW = true;
      G.key.ShiftLeft = !!run;
    };
  };
  W.halt = () => {
    W.auto = null;
    const G = __g;
    G.key.KeyW = G.key.ShiftLeft = false;
    G.joy.x = G.joy.y = 0;
  };
  W.shut = () => {
    const u = __g.ui;
    while (u.tk) u.tk();
  };
  // 가게 앞이 얼마나 트였나
  W.openS = (s, G = __g) => {
    const V3 = G.P.p.constructor,
      y = s.y + 1.55;
    let best = [0, 0];
    for (const o of [0, 0.3, -0.3, 0.55, -0.55]) {
      const yaw = s.a + o,
        c0 = new V3(s.fx + Math.sin(s.a) * 0.6, y, s.fz + Math.cos(s.a) * 0.6);
      let k = 1;
      for (const q of [-0.32, 0, 0.32]) {
        const c1 = new V3(c0.x + Math.sin(yaw + q) * 6.6, y + 0.9, c0.z + Math.cos(yaw + q) * 6.6);
        k = Math.min(k, G.alley.clear(c0, c1));
      }
      k -= Math.abs(o) * 0.06;
      if (k > best[0]) best = [k, o];
    }
    return best;
  };
  W.shopOf = n => __g.alley.slots.find(s => s.n == n);
  W.errs = L => {
    const a = __g.alley;
    a.err = L.map(shopOf);
    a.sel = a.err[0];
    __g.ui.errand();
  };
  W.go = (sel, w = 3.2) => {
    const G = __g,
      a = G.alley;
    if (G.ui.open) G.ui.close();
    const s =
      typeof sel == 'string'
        ? shopOf(sel)
        : sel < 3
          ? a.err[sel]
          : a.slots
              .filter(q => !q.on && !a.err.includes(q) && q.op[0] > 0.9)
              .sort((p, q) => Math.hypot(p.x - G.P.p.x, p.z - G.P.p.z) - Math.hypot(q.x - G.P.p.x, q.z - G.P.p.z))[0];
    W.S0 = s;
    const o = s.op[1];
    G.spawn(s.fx + Math.sin(s.a) * w, s.fz + Math.cos(s.a) * w, s.a + Math.PI);
    G.V.yaw = s.a + o + (o ? 0 : 0.22);
    G.V.pitch = 0.13;
    G.V.d = 5.4;
    G.V.t.copy(G.P.p);
    W.arrived = false;
    const yy = G.V.yaw;
    W.auto = () => {
      const dx = s.fx - G.P.p.x,
        dz = s.fz - G.P.p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.8) {
        halt();
        W.arrived = true;
        return;
      }
      const rel = Math.atan2(dx, dz) - (yy + Math.PI);
      G.V.yaw = yy;
      G.joy.x = -Math.sin(rel) * 0.85;
      G.joy.y = Math.cos(rel) * 0.85;
    };
  };
  // 골목 길을 따라 걷기. 실제 조작처럼 키만 누른다
  W.nav = (x, z, { run = 0, r = 1, k = 5, cam = 1 } = {}) => {
    const G = __g;
    W.arrived = false;
    let L = null,
      t = 0,
      st = 0,
      px = 0,
      pz = 0;
    W.auto = dt => {
      const p = G.P.p,
        d = Math.hypot(x - p.x, z - p.z);
      if (d < r) {
        halt();
        W.arrived = true;
        return;
      }
      if ((t -= dt) < 0) {
        t = 0.25;
        const N = G.alley.folk.nav;
        L = N.path(p.x, p.z, x, z);
        W.aimP = L ? N.aim(L, p.x, p.z, x, z) : [x, z];
      }
      const a = Math.atan2(W.aimP[0] - p.x, W.aimP[1] - p.z) + Math.PI;
      if (cam) G.V.yaw = turn(G.V.yaw, a, Math.min(1, dt * k));
      const rel = a - Math.PI - (G.V.yaw + Math.PI);
      G.joy.x = -Math.sin(rel);
      G.joy.y = Math.cos(rel);
      G.key.ShiftLeft = !!run;
      G.joy.x *= 0.9;
      G.joy.y *= 0.9;
      st = Math.hypot(p.x - px, p.z - pz) < 0.02 ? st + dt : 0;
      px = p.x;
      pz = p.z;
      if (st > 1.5) {
        G.jump();
        st = 0.8;
      }
      W.stuck = st;
    };
  };
  W.untilA = (n = 2400) => {
    let i = 0;
    while (!W.arrived && i++ < n) tick(1 / 30);
    return W.arrived ? i / 30 : -1;
  };
  W.toShop = (s, o) => {
    nav(s.fx, s.fz, o);
    return untilA();
  };
  __g.pause = true;
})();
