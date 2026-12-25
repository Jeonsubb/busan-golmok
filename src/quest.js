// 골목 부탁: 배달, 손님 찾기, 홍보 사진, 갈매기 쫓기. 끝나면 1~3점이고, 점수만큼 손님이 온다
import * as THREE from 'three';
import { Geo, matV, clamp, lerp, angd } from './util.js';
import { Chara, Gull, OPT, randLook } from './chara.js';
import { ASK, YES, END, NO, HIT, ITEMS, jo } from './say.js';
import { snd } from './audio.js';
import { GIFTS } from './gift.js';
import { _, nm, en, cj } from './i18n.js';
import { Job, JOBS } from './job.js';
const R = Math.random,
  pick = a => a[(R() * a.length) | 0];
export const FISH = /횟집|수산|건어물|해산물/,
  TC = ['빨간', '하얀', '파란', '노란', '초록', '까만', '분홍', '하늘색'],
  TN = ['반팔', '후드티', '줄무늬 옷', '점퍼', '셔츠'],
  HN = ['짧은 머리', '단발머리', '긴 머리', '묶은 머리', '양갈래 머리', '곱슬머리', '까까머리'],
  IN = ['', '야구모자', '밀짚모자', '동백꽃 핀', '배낭', '카메라'];
// 생김새를 말로: 옷이 먼저, 모자나 머리가 다음
export const looks = L => [
  _('{c} {t}', { c: _(TC[L.topC]), t: _(TN[L.top]) }),
  _(L.item == 1 || L.item == 2 ? IN[L.item] : HN[L.hair]),
];
export class Quest {
  constructor(G, A) {
    this.G = G;
    this.A = A;
    this.q = null;
    this.gulls = [];
  }
  // 쪽지에 적을 세 집의 부탁 종류를 정한다
  plan(L) {
    const used = new Set(),
      A = this.A;
    for (const s of L) {
      if (s == A.jb) {
        s.qt = 'job';
        A.folk.keeper(s);
        continue;
      }
      let o =
        s.k == 'food' || (s.k == 'cafe' && !used.has('carry'))
          ? ['carry', 'find', 'photo']
          : s.k == 'cafe'
            ? ['find', 'photo', 'carry']
            : ['photo', 'find', 'carry'];
      if (FISH.test(s.s) && !used.has('gull') && this.crates(s).length > 1) o = ['gull', ...o];
      if (s.k != 'food' && s.k != 'cafe') o = o.filter(k => k != 'carry');
      if (!this.wide(s)) o = o.filter(k => k != 'photo');
      s.qt = o.find(k => !used.has(k)) || o[0] || 'find';
      used.add(s.qt);
      A.folk.keeper(s);
    }
  }
  // 간판을 한 장에 담을 만큼 앞이 트였나
  wide(s) {
    const c0 = new THREE.Vector3(s.fx, s.y + 1.55, s.fz),
      c1 = new THREE.Vector3();
    return (
      [0, 0.3, -0.3, 0.6, -0.6].filter(
        o => this.A.clear(c0, c1.set(s.fx + Math.sin(s.a + o) * 6.4, s.y + 2.7, s.fz + Math.cos(s.a + o) * 6.4)) > 0.95,
      ).length > 2
    );
  }
  boss(s) {
    return this.A.folk.keeper(s);
  }
  // 같은 말이 되풀이되지 않게 안 해 본 말부터 고른다. 처음에는 맨 앞의 기본 말, 다음부터는 업종에 맞는 말이 먼저다. 다 했으면 가장 오래전에 한 말
  line(k, L, s) {
    const H = this.G.save.sd || (this.G.save.sd = {}),
      h = H[k] || (H[k] = []),
      X = L.map((e, i) => ({ i, t: Array.isArray(e) ? e[1] : e, f: Array.isArray(e) ? e[0] : null })).filter(
        e => !e.f || e.f.test(s?.s || ''),
      ),
      N = X.filter(e => !h.includes(e.i)),
      F = N.filter(e => e.f);
    const e = !h.length
        ? X[0]
        : F.length
          ? pick(F)
          : N.length
            ? pick(N)
            : X.sort((a, b) => h.indexOf(a.i) - h.indexOf(b.i))[0],
      j = h.indexOf(e.i);
    if (j >= 0) h.splice(j, 1);
    h.push(e.i);
    return e.t;
  }
  ask(s) {
    const G = this.G,
      A = this.A,
      F = A.folk;
    let k = s.qt,
      v = {};
    G.duo(this.boss(s).c.g.position, s);
    if (k == 'job') {
      const K = JOBS[A.D.id];
      return G.ui.talk(
        nm(s),
        K.ask.map(t => _(t)),
        null,
        {
          who: 'keeper',
          yes: K.yes,
          then: ok => {
            if (ok) this.begin(s, k, v);
          },
        },
      );
    }
    if (k == 'carry') {
      const f = F.nav.field(s.nd),
        far = (a, b) =>
          A.slots.filter(
            t =>
              t != s &&
              !t.on &&
              t.k != s.k &&
              !A.err.includes(t) &&
              t.nd >= 0 &&
              f.D[t.nd] > a &&
              f.D[t.nd] < b &&
              t.n.length < 13,
          );
      let L = far(38, 72);
      if (!L.length) L = far(18, 110);
      if (!L.length)
        L = A.slots
          .filter(t => t != s && t.nd >= 0 && f.D[t.nd] < 1e8)
          .sort((a, b) => (A.err.includes(a) && !a.on) - (A.err.includes(b) && !b.on) || f.D[a.nd] - f.D[b.nd])
          .slice(0, 1);
      v.t = pick(L);
      v.len = f.D[v.t.nd];
      v.to = nm(v.t);
      if (s.k == 'cafe') v.c = 1;
    }
    if (k == 'find') {
      const f = F.nav.field(s.nd),
        L = F.ok.filter(i => f.D[i] > 24 && f.D[i] < 46),
        i = pick(L.length ? L : F.ok.filter(i => f.D[i] > 12 && f.D[i] < 80)),
        o = F.nav.n[i],
        look = { ...randLook(), apron: 0 };
      if (look.item > 3) look.item = 0;
      v.look = look;
      {
        const t = pick(ITEMS.filter(t => t != '모자' || (look.item != 1 && look.item != 2)));
        v.을 = jo(t, '을', '를');
        v.이 = jo(t, '이', '가');
        v.은 = jo(t, '은', '는');
        v.it = _(t);
      }
      v.who = looks(look)
        .map((w, i) => (en() && i ? w[0].toLowerCase() + w.slice(1) : w))
        .join(en() ? ', ' : cj() ? '、' : '에 ');
      v.x = o.x;
      v.z = o.z;
      v.near = this.by(o.x, o.z, s);
    }
    const T = k + (v.c ? 'c' : '');
    G.ui.talk(
      nm(s),
      ['a', 'b'].map(e => _(this.line(T + e, ASK[T][e], s), v)),
      null,
      {
        who: 'keeper',
        yes: YES[T],
        then: ok => {
          if (ok) this.begin(s, k, v);
        },
      },
    );
  }
  by(x, z, not) {
    let b = null,
      d = 1e9;
    for (const t of this.A.slots) {
      if (t == not || t.n.length > 11 || nm(t).length > 16) continue;
      const q = Math.hypot(t.fx - x, t.fz - z);
      if (q < d) {
        d = q;
        b = t;
      }
    }
    return b ? nm(b) : '';
  }
  begin(s, k, v) {
    const G = this.G,
      A = this.A,
      F = A.folk,
      q = (this.q = { k, s, t: 0, ...v });
    snd.click();
    if (k == 'carry') {
      q.to = v.t;
      this.boss(q.to);
      q.hot = 1;
      q.soup = 1;
      q.T = (v.len / 4.4) * 1.15 + 3.5;
      const l = G.save.look;
      if (GIFTS[l.item - 6]?.hat || l.item == 1 || l.item == 2) G.me.set({ ...l, item: 0 });
      G.me.hold = 1;
      G.me.body.add((this.tray = tray(v.c)));
      this.go = q.to;
    }
    if (k == 'find') {
      q.miss = 0;
      q.p = F.add({ st: 'roam', look: v.look, hx: v.x, hz: v.z, x: v.x, z: v.z, v: 1.15, on: true, mute: 1 });
      q.it = v.it;
      q.area = { fx: v.x, fz: v.z, x: v.x, z: v.z, y: A.T(v.x, v.z), a: 0, n: v.near, ar: 1 };
      q.near = v.near;
      // 헷갈리게 닮은 사람 둘. 옷이나 머리 하나만 다르다
      let n = 0;
      for (const p of F.P) {
        if (p == q.p || p.idx == null) continue;
        let L = { ...randLook() };
        if (n < 2) {
          L = n
            ? { ...v.look, topC: (v.look.topC + 1 + ((R() * 6) | 0)) % 8 }
            : {
                ...v.look,
                hair: (v.look.hair + 1 + ((R() * 5) | 0)) % 7,
                item: v.look.item == 1 ? 2 : v.look.item == 2 ? 1 : 0,
              };
          n++;
          const N = F.nav.near(v.x, v.z),
            f = F.nav.field(N),
            L2 = F.ok.filter(i => f.D[i] > 5 && f.D[i] < 26);
          if (L2.length) {
            const o = F.nav.n[pick(L2)];
            F.put(p, o.x, o.z);
            p.path = null;
            p.on = true;
          }
        } else if (L.topC == v.look.topC && L.top == v.look.top) L.topC = (L.topC + 3) % 8;
        p.c.set(L);
      }
      this.go = q.area;
    }
    if (k == 'photo') {
      this.go = s;
      q.ok = [0, 0, 0];
      s.pre = 1;
      snd.lamp();
    }
    if (k == 'gull') {
      this.stall(s, q);
      this.go = s;
      G.ui.toast(_('느낌표가 뜬 상자로 뛰어가세요'));
    }
    if (k == 'job') {
      this.go = s;
      G.lock = true;
      G.fade(() => {
        if (this.q != q) return;
        G.job = q.j = new Job(this, q);
        G.ui.work(q.j);
      }, 240).then(() => (G.lock = false));
    }
    G.ui.errand();
  }
  // 동네 일만 하러 왔을 때. 화면이 어두운 동안 부르면 바로 무대가 선다
  gig(s) {
    this.drop();
    const G = this.G,
      q = (this.q = { k: 'job', s, t: 0, gig: 1 });
    this.go = s;
    G.job = q.j = new Job(this, q);
    G.ui.work(q.j);
    G.ui.errand();
  }
  // 동네 일이 끝나면 점수를 적어 두고 가게 앞으로 돌아온다. 일만 하러 왔으면 그 자리에서 점수표를 본다
  jobEnd(n, a) {
    const G = this.G,
      q = this.q,
      A = this.A,
      S = G.save,
      id = A.D.id;
    if (q?.k != 'job') return;
    const J = S.job || (S.job = {}),
      P = S.jp || (S.jp = {});
    q.n = n;
    q.p = Math.round(a * 100);
    q.was = P[id] || 0;
    P[id] = Math.max(q.was, q.p);
    J[id] = Math.max(J[id] || 0, n);
    G.store();
    if (q.gig) {
      const s = q.s;
      q.j.rest(n);
      if (!s.on) {
        A.light(s);
        G.keep(s, n);
        A.folk.guests(s, n);
        snd.lamp();
      }
      setTimeout(() => snd.ok?.(n), 260);
      return G.ui.wage(q);
    }
    G.lock = true;
    G.fade(() => {
      if (this.q != q) return;
      this.jobOut(q);
    }, 300).then(() => {
      G.lock = false;
      if (this.q == q) this.done(n);
    });
  }
  jobOut(q) {
    const G = this.G;
    q.j?.quit();
    if (G.job == q.j) G.job = null;
    G.ui.work(null);
    if (!q.j || q.j.K.stay) return;
    const s = q.s,
      [x, z] = this.A.folk.at(s, -0.6, 2.3);
    G.spawn(x, z, s.a + Math.PI);
    G.V.d = 5.4;
    G.V.pitch = 0.24;
  }
  // 가게 앞에 상자 놓을 자리. 뛰어다닐 만큼 앞이 트여야 한다
  crates(s) {
    const A = this.A,
      o = [];
    for (const a0 of [-4.4, 0, 4.4]) {
      let a = a0,
        p = null;
      for (let k = 0; k < 5 && !p; k++, a *= 0.8) {
        const [x, z] = A.folk.at(s, a, 2);
        if (
          ![
            [0, 0],
            [0.8, 0],
            [-0.8, 0],
            [0, 0.8],
            [0, -0.8],
          ].some(([u, v]) => A.hit(x + u, z + v)) &&
          Math.abs(A.T(x, z) - s.y) < 2.2 &&
          !o.some(c => Math.hypot(c[0] - x, c[1] - z) < 2)
        )
          p = [x, z];
      }
      if (p) o.push(p);
    }
    return o;
  }
  // 가게 앞에 벌여 놓은 생선 상자 셋과 갈매기 떼
  stall(s, q) {
    const A = this.A,
      G = this.G;
    q.cr = [];
    q.fish = [];
    q.st = new THREE.Group();
    A.scene.add(q.st);
    for (const [x, z] of this.crates(s)) {
      const y = A.ground(x, z),
        c = Math.cos(s.a),
        n = Math.sin(s.a),
        g = new Geo(),
        cr = { x, z, y, i: q.cr.length };
      g.box(1.3, 0.44, 0.74, x, y, z, '#7d93a3', s.a)
        .box(1.36, 0.06, 0.8, x, y + 0.44, z, '#d6e2e8', s.a)
        .box(1.22, 0.05, 0.66, x, y + 0.5, z, '#eef5f8', s.a);
      q.st.add(g.mesh(matV));
      q.cr.push(cr);
      for (let i = 0; i < 3; i++) {
        const b = new Geo(),
          d = (i - 1) * 0.4;
        b.ball(0.19, 0, 0, 0, ['#8fa6b5', '#c9d3d8', '#e59b84'][i], 0.4, 0.42, 1, 10)
          .cone(0.08, 0.13, 0, -0.065, -0.25, '#7f95a4', 5, 0, -Math.PI / 2)
          .ball(0.02, 0.05, 0.035, 0.12, '#1d2226', 1, 1, 1, 6);
        const m = b.mesh(matV);
        m.position.set(x + c * d, y + 0.61, z - n * d);
        m.rotation.y = s.a + (i % 2 ? 0.25 : -0.2);
        A.scene.add(m);
        q.fish.push({ m, x: x + c * d, z: z - n * d, cr, on: 1 });
      }
    }
    q.n = q.fish.length;
    q.sx = q.cr.reduce((v, c) => v + c.x, 0) / q.cr.length;
    q.sz = q.cr.reduce((v, c) => v + c.z, 0) / q.cr.length;
    q.sy = s.y;
    q.T = this.TT = G.opt.mob ? 18 : 20;
    q.L = [];
    for (let i = 0; i < (G.opt.mob ? 3 : 4); i++) {
      const b = new Gull(),
        a = i * 1.7;
      b.g.scale.setScalar(1.9);
      b.g.position.set(q.sx + Math.cos(a) * 9, q.sy + 5 + i, q.sz + Math.sin(a) * 9);
      A.scene.add(b.g);
      q.L.push({ b, st: 'wait', w: 1.2 + i * 0.9, f: null });
    }
    // 상자 셋이 한눈에 보이는 쪽으로 물러선다
    const V = G.V,
      B = V.to?.b;
    q.v0 = B ? [B[1], B[0]] : [V.d, V.pitch];
    V.to = null;
    const o = this.seat(q, s);
    V.yaw = o.y;
    V.d = o.d;
    V.pitch = o.p;
    V.free = 2;
    q.ox = q.sx - Math.sin(V.yaw) * 2.6;
    q.oz = q.sz - Math.cos(V.yaw) * 2.6;
    q.L.forEach((b, i) => {
      const a = V.yaw + Math.PI + (i - 1.5) * 0.9;
      b.a = a;
      b.b.g.position.set(q.ox + Math.sin(a) * 8, q.sy + 6 + i * 0.6, q.oz + Math.cos(a) * 8);
    });
  }
  // 상자가 다 보이고 바닥이 가장 넓게 트이는 자리. 상자 사이를 뛰어다닐 때 카메라가 따라 움직이는 것까지 본다
  seat(q, s) {
    const A = this.A,
      C = new THREE.Vector3(),
      H = [
        [q.sx, q.sz],
        [q.cr[0].x, q.cr[0].z],
        [q.cr.at(-1).x, q.cr.at(-1).z],
      ],
      asp = Math.min(1.8, innerWidth / innerHeight) * 0.55;
    let B = null;
    for (let i = 0; i < 32; i++) {
      const y = (i * Math.PI) / 16,
        sx = Math.sin(y),
        sz = Math.cos(y);
      for (const [d, p] of [
        [9.6, 0.47],
        [8.2, 0.42],
        [10.2, 0.64],
        [8.6, 0.8],
        [7.4, 0.56],
      ]) {
        const cp = Math.cos(p) * d,
          sp = Math.sin(p),
          cq = Math.cos(p);
        let v = 0;
        H.forEach(([hx, hz], h) => {
          C.set(hx + sx * cp, q.sy + 1.55 + sp * d, hz + sz * cp);
          let k = 0;
          v += (A.clear({ x: hx, y: q.sy + 1.5, z: hz }, C) == 1 ? 0.3 : -0.2) - (A.hit(C.x, C.z) ? 0.12 : 0);
          // 화면 아래쪽 칸마다 바닥이 보이는지 센다
          for (const u of [-0.8, -0.4, 0, 0.4, 0.8])
            for (const w of [-0.9, -0.5, -0.12]) {
              const f = 0.55 * w,
                dx = -sx * cq - sx * sp * f + sz * u * asp,
                dy = -sp + cq * f,
                dz = -sz * cq - sz * sp * f - sx * u * asp,
                t = (q.sy + 0.2 - C.y) / dy;
              if (dy < -0.05 && t < 30) {
                const x = C.x + dx * t,
                  z = C.z + dz * t;
                if (A.clear({ x, y: q.sy + 0.5, z }, C) == 1) k++;
              }
            }
          v += (k / 15) * (h ? 0.45 : 0.8);
          if (!h) for (const c of q.cr) v += (A.clear({ x: c.x, y: c.y + 0.75, z: c.z }, C) == 1 ? 1 : 0) / q.cr.length;
          if (!h && A.under(C) === false) v -= 0.12;
        });
        v += 0.22 * Math.cos(y - s.a) - Math.abs(d - 9.6) * 0.02 - Math.abs(p - 0.47) * 0.3;
        if (!B || v > B.v) B = { v, y, d, p };
      }
    }
    return B;
  }
  shout() {
    const q = this.q;
    if (!q || q.k != 'gull' || q.cd > 0) return;
    q.cd = 1.4;
    snd.shoo?.();
    this.G.P.emote = 'wave';
    setTimeout(() => (this.G.P.emote = ''), 500);
    const p = this.G.P.p;
    for (const b of q.L)
      if (b.st == 'in' || b.st == 'eat')
        if (Math.hypot(b.b.g.position.x - p.x, b.b.g.position.z - p.z) < 3.6) this.flee(q, b);
  }
  flee(q, b) {
    if (b.st == 'flee') return;
    b.st = 'flee';
    b.t = 0;
    snd.gull();
    if (b.f && !b.got) {
      b.f.by = null;
      b.f = null;
    }
    const p = this.G.P.p,
      o = b.b.g.position,
      a = Math.atan2(o.x - p.x, o.z - p.z) + (R() - 0.5);
    b.dx = Math.sin(a);
    b.dz = Math.cos(a);
  }
  // 할 수 있는 일(E)
  acts(t, p) {
    const q = this.q,
      A = this.A;
    if (!q) return false;
    if (q.k == 'job') return true;
    if (q.k == 'carry') {
      const s = q.to;
      t(Math.hypot(s.fx - p.x, s.fz - p.z) - 0.3, 2.4, { k: 'q', l: q.c ? '커피 건네기' : '저녁 건네기', n: nm(s) });
      return true;
    }
    if (q.k == 'find') {
      if (q.got) {
        t(Math.hypot(q.s.fx - p.x, q.s.fz - p.z) - 0.5, 2.6, { k: 'q', l: '손님 모셔다 드리기', n: nm(q.s) });
        return true;
      }
      for (const c of A.folk.P)
        if (c.c.g.visible && !c.no) {
          const o = c.c.g.position;
          t(Math.hypot(o.x - p.x, o.z - p.z) - 0.4, 1.9, { k: 'q', l: '말 걸기', n: '', p: c });
        }
      return true;
    }
    if (q.k == 'photo') {
      t(Math.hypot(q.s.fx - p.x, q.s.fz - p.z) * 0.5, 4.6, { k: 'q', l: '가게 사진 찍기', n: nm(q.s) });
      return true;
    }
    if (q.k == 'gull') {
      t(0.1, 1, { k: 'q', l: '훠이!', n: '' });
      return true;
    }
    return false;
  }
  act(a) {
    const q = this.q,
      G = this.G;
    if (!q) return;
    if (q.k == 'carry')
      return this.done(q.hot > 0 ? (q.soup > 0.72 ? 3 : q.soup > 0.38 ? 2 : 1) : q.soup > 0.72 ? 2 : 1);
    if (q.k == 'find') {
      if (q.got) return this.done(Math.max(1, 3 - q.miss));
      const c = a.p;
      if (!c) return;
      c.c.g.rotation.y = Math.atan2(G.P.p.x - c.c.g.position.x, G.P.p.z - c.c.g.position.z);
      if (c == q.p) {
        snd.lamp();
        this.hi = this.line(
          'hit',
          HIT.map(h => h[0]),
          q.s,
        );
        G.duo(c.c.g.position);
        c.st = 'stay';
        c.path = null;
        c.t = 1e9;
        c.face = c.c.g.rotation.y;
        c.emo = 'wave';
        G.ui.talk(
          _('{h} 손님', { h: looks(q.look)[1] }),
          HIT.find(h => h[0] == this.hi).map(t => _(t, q)),
          null,
          {
            who: 'guest',
            then: () => {
              q.got = 1;
              q.p.emo = '';
              q.p.face = null;
              q.p.st = 'follow';
              q.p.mute = 1;
              this.A.folk.trail = [];
              this.go = q.s;
              G.ui.errand();
            },
          },
        );
      } else {
        q.miss++;
        c.no = 1;
        c.t = 1.6;
        c.face = null;
        c.emo = 'no';
        setTimeout(() => {
          c.emo = '';
        }, 1500);
        snd.no?.();
        this.A.folk.say = { p: c, t: _(this.line('no', NO, q.s), q) };
        this.A.folk.sayT = 2.4;
        G.ui.errand();
      }
      return;
    }
    if (q.k == 'photo') {
      const [x, z] = this.A.folk.at(q.s, -0.6, 1);
      G.spawn(x, z, q.s.a);
      G.ui.photo(q);
      return;
    }
    if (q.k == 'gull') this.shout();
  }
  // 사진 채점: 간판이 다 들어왔는지, 주인이 보이는지, 내가 간판을 가리지 않는지
  judge() {
    const q = this.q,
      G = this.G,
      s = q.s,
      A = this.A,
      c = G.cam,
      V = this.v || (this.v = new THREE.Vector3()),
      as = c.aspect,
      fx = as > 1.5 ? 1.5 / as : 1,
      fy = as > 1.5 ? 1 : as / 1.5,
      pr = (x, y, z) => {
        V.set(x, y, z).project(c);
        return [V.x / fx, V.y / fy, V.z];
      },
      nx = Math.sin(s.a),
      nz = Math.cos(s.a),
      tx = nz,
      tz = -nx;
    let x0 = 9,
      x1 = -9,
      y0 = 9,
      y1 = -9,
      out = 0;
    for (const a of [-0.5, 0.5])
      for (const h of [2.42, 3.16]) {
        const p = pr(s.x + tx * a * s.w + nx * 0.2, s.y + h, s.z + tz * a * s.w + nz * 0.2);
        if (p[2] > 1 || Math.abs(p[0]) > 0.985 || Math.abs(p[1]) > 0.985) out++;
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, p[1]);
        y1 = Math.max(y1, p[1]);
      }
    const dx = c.position.x - s.x,
      dz = c.position.z - s.z,
      fr = (dx * nx + dz * nz) / (Math.hypot(dx, dz) || 1),
      see = A.clear(c.position, { x: s.x + nx * 0.6, y: s.y + 2.8, z: s.z + nz * 0.6 }) > 0.9;
    const me = G.P.p,
      h = pr(me.x, me.y + 1.9, me.z),
      f = pr(me.x, me.y + 0.5, me.z),
      w = Math.abs(h[1] - f[1]) * 0.34,
      hide = h[0] + w > x0 && h[0] - w < x1 && h[1] > y0 + 0.02 && h[1] < 9,
      ov = Math.max(0, Math.min(h[0] + w, x1) - Math.max(h[0] - w, x0)) / (x1 - x0 || 1);
    const sign = !out && fr > 0.3 && see && x1 - x0 > 0.3 && !(hide && ov > 0.14),
      k = this.boss(s),
      kp = pr(k.x, k.c.g.position.y + 1.5, k.z),
      keep =
        kp[2] < 1 &&
        Math.abs(kp[0]) < 0.95 &&
        Math.abs(kp[1]) < 0.95 &&
        see &&
        !(Math.abs(kp[0] - h[0]) < w * 1.1 && h[1] > kp[1] - 0.1),
      mine = h[2] < 1 && Math.abs(h[0]) < 0.94 && Math.abs(h[1]) < 0.96;
    q.ok = [sign, keep, mine];
    return q.ok;
  }
  shot() {
    const q = this.q;
    if (q?.k != 'photo') return false;
    const o = this.judge();
    if (!o[0]) {
      this.G.ui.toast(_('간판이 잘렸거나 가려졌어요. 한 장 더 찍어요'));
      return true;
    }
    this.G.ui.photoOff();
    setTimeout(() => this.q == q && this.done(1 + (o[1] ? 1 : 0) + (o[2] ? 1 : 0)), 650);
    return true;
  }
  done(n) {
    const q = this.q,
      G = this.G,
      A = this.A;
    if (!q || q.end) return;
    const s = q.s,
      k = this.boss(s);
    q.end = 1;
    this.q = null;
    this.go = null;
    const T = q.k + (q.c ? 'c' : ''),
      g = q.k == 'carry' && n < 3 ? n + (q.hot > 0 ? 'h' : 'c') : n;
    if (q.k == 'carry') {
      this.down();
      A.light(q.to);
      G.keep(q.to, 1);
    }
    if (q.k == 'find') {
      const p = q.p;
      p.s = s;
      p.o = 0;
      const [x, z] = A.folk.at(s, -0.7, 1.9);
      p.v = 2;
      A.folk.walkTo(p, x, z, () => {
        p.st = 'stay';
        p.face = s.a + Math.PI;
        p.t = 1e9;
      });
      s.g = (s.g || 0) + 1;
    }
    if (q.k == 'gull') this.clear(q);
    for (const b of q.k == 'carry' ? [k, this.boss(q.to)] : [k]) {
      b.emo = 'dance';
      setTimeout(() => (b.emo = ''), 3200);
    }
    A.light(s);
    G.keep(s, n);
    snd.lamp();
    setTimeout(() => snd.ok?.(n), 260);
    A.folk.guests(
      s,
      q.k == 'find' ? n - 1 : n,
      q.k == 'carry' ? { x: q.to.fx + Math.sin(q.to.a) * 1.6, z: q.to.fz + Math.cos(q.to.a) * 1.6 } : null,
    );
    {
      const b = q.k == 'carry' ? q.to : s;
      G.duo(this.boss(b).c.g.position, b);
    }
    G.ui.talk(
      nm(q.k == 'carry' ? q.to : s),
      [_(q.k == 'job' ? JOBS[A.D.id].end[n] : this.line(T + g, END[T][g], s))],
      null,
      { who: 'keeper', score: n, then: () => G.prog() },
    );
  }
  // 쟁반 내려놓기
  down() {
    const G = this.G;
    G.me.hold = 0;
    this.tray?.removeFromParent();
    this.tray = null;
    G.me.set(G.save.look);
  }
  clear(q) {
    const S = this.A.scene;
    for (const b of q.L || []) S.remove(b.b.g);
    if (q.st) for (const f of q.fish) if (!f.on) f.m.removeFromParent();
    if (q.v0) {
      this.G.V.d = q.v0[0];
      this.G.V.pitch = q.v0[1];
    }
  }
  drop() {
    if (this.G.ui.pq) this.G.ui.photoOff();
    const q = this.q;
    if (!q) return;
    this.q = null;
    this.go = null;
    if (q.k == 'job' && q.j) this.jobOut(q);
    if (q.k == 'carry') {
      this.down();
      this.A.folk.unkeep(this.A.err);
    }
    if (q.k == 'find' && q.p) this.A.folk.drop(q.p);
    if (q.k == 'photo') A_off(this.A, q.s);
    if (q.k == 'gull') {
      this.clear(q);
      q.st.removeFromParent();
      q.fish.forEach(f => f.m.removeFromParent());
    }
    this.G.ui.errand();
  }
  update(dt) {
    const q = this.q,
      G = this.G,
      A = this.A;
    if (!q) return;
    const p = G.P,
      busy = G.ui.open && G.ui.open != 'photo';
    if (this.tray?.parent && this.tray.st) {
      const t = U_t(this);
      this.tray.st.forEach((m, i) => {
        const k = (t * 0.55 + i / 3) % 1;
        m.position.y = 0.1 + k * 0.42;
        m.scale.setScalar(0.35 + k * 1.1);
        m.material.opacity = (1 - k) * 0.55 * (q.hot > 0 ? 0.3 + q.hot * 0.7 : 0);
      });
      for (const d of this.tray.dr) {
        if (d.t > 0) {
          d.t -= dt;
          d.vy -= dt * 5;
          d.m.position.x += d.vx * dt;
          d.m.position.y += d.vy * dt;
          d.m.position.z += d.vz * dt;
          d.m.visible = d.t > 0;
        } else if (q.sp > 0 && R() < 0.35) {
          d.t = 0.55;
          const a = R() * 6.28;
          d.m.position.set(Math.cos(a) * 0.12 - 0.05, 0.12, Math.sin(a) * 0.1);
          d.vx = Math.cos(a) * 0.7;
          d.vz = Math.sin(a) * 0.7;
          d.vy = 0.9 + R() * 0.5;
        }
      }
    }
    if (q.k == 'job') {
      if (q.j && !G.lock) q.j.update(dt);
      return;
    }
    if (busy) return;
    q.t += dt;
    if (q.k == 'carry') {
      const v = Math.hypot(p.v.x, p.v.z);
      q.hot = Math.max(0, q.hot - dt / q.T);
      let l = 0;
      if (v > 5.2) l += dt * 0.085 * (v / 8);
      if (!p.ground) l += dt * 0.32;
      const ty = Math.abs(angd(q.y0 ?? p.yaw, p.yaw)) / dt;
      q.y0 = p.yaw;
      if (v > 5.2 && ty > 3) l += dt * 0.12;
      for (const c of A.folk.P) {
        const o = c.c.g.position;
        if (!c.bp && c.c.g.visible && Math.hypot(o.x - p.p.x, o.z - p.p.z) < 0.62 && v > 5) {
          c.bp = 1;
          l += 0.16;
          snd.no?.();
          G.ui.toast(_('앗, 부딪쳤어요'));
          setTimeout(() => (c.bp = 0), 1800);
        }
      }
      if (l) {
        q.soup = Math.max(0, q.soup - l);
        q.sp = 0.3;
      }
      q.sp = Math.max(0, (q.sp || 0) - dt);
      const s = this.tray.soup;
      if (s) (s.scale.setScalar(0.72 + 0.28 * q.soup), (s.position.y = 0.052 + 0.03 * q.soup));
      if (q.hot <= 0 && !q.cold) {
        q.cold = 1;
        G.ui.toast(_('다 식었어요. 그래도 갖다 드려요'));
      }
    }
    if (q.k == 'find' && !q.got) {
      q.nt = (q.nt || 0) - dt;
      if (q.nt < 0) {
        q.nt = 6;
        const o = q.p.c.g.position;
        q.near = this.by(o.x, o.z, q.s);
      }
    }
    if (q.k == 'gull') this.flock(q, dt);
  }
  flock(q, dt) {
    const p = this.G.P.p;
    q.cd = Math.max(0, (q.cd || 0) - dt);
    q.T -= dt;
    let left = 0;
    for (const f of q.fish) if (f.on) left++;
    q.n = left;
    for (const c of q.cr) c.w = 0;
    for (const b of q.L) {
      const o = b.b.g.position,
        g = b.b.g,
        pd = Math.hypot(o.x - p.x, o.z - p.z);
      let fl = 1;
      if (b.st == 'wait') {
        b.w -= dt;
        const a = (b.a = (b.a ?? R() * 6) + dt * 0.8),
          tx = q.ox + Math.cos(a) * 4.6,
          tz = q.oz + Math.sin(a) * 4.6;
        o.x = lerp(o.x, tx, dt * 1.4);
        o.z = lerp(o.z, tz, dt * 1.4);
        o.y = lerp(o.y, q.sy + 4.9 + Math.sin(a * 2) * 0.6, dt * 1.6);
        g.rotation.y += angd(g.rotation.y, -a) * dt * 4;
        fl = 0.5;
        if (b.w < 0) {
          const L = q.fish.filter(f => f.on && !f.by),
            far = L.filter(f => Math.hypot(f.x - p.x, f.z - p.z) > 2.6),
            M = far.length && R() < 0.8 ? far : L;
          if (M.length) {
            b.f = pick(M);
            b.f.by = b;
            b.got = 0;
            b.st = 'in';
          } else b.w = 0.8;
        }
      } else if (b.st == 'in' || b.st == 'eat') {
        const f = b.f,
          dx = f.x - o.x,
          dy = f.cr.y + 0.92 - o.y,
          dz = f.z - o.z,
          l = Math.hypot(dx, dy, dz);
        f.cr.w = 1;
        if (pd < 1.75 && o.y < f.cr.y + 3) {
          this.flee(q, b);
          continue;
        }
        if (b.st == 'in') {
          const v = Math.min(4.9, l / dt);
          o.x += (dx / l) * v * dt;
          o.y += (dy / l) * v * dt;
          o.z += (dz / l) * v * dt;
          g.rotation.y += angd(g.rotation.y, Math.atan2(dx, dz)) * dt * 6;
          fl = 0.9;
          if (l < 0.12) {
            b.st = 'eat';
            b.t = 0;
          }
        } else {
          b.t += dt;
          fl = 0.15;
          g.rotation.x = Math.max(0, Math.sin(b.t * 9)) * 0.5;
          if (b.t > 1.35) {
            f.on = 0;
            b.got = 1;
            g.rotation.x = 0;
            f.m.position.set(0, -0.2, 0.34);
            f.m.rotation.set(0, Math.PI / 2, 0);
            f.m.scale.setScalar(0.55);
            g.add(f.m);
            snd.gull();
            b.st = 'flee';
            b.t = 0;
            const a = R() * 6.28;
            b.dx = Math.cos(a);
            b.dz = Math.sin(a);
          }
        }
      } else {
        b.t += dt;
        g.rotation.x = 0;
        o.x += b.dx * 6 * dt;
        o.z += b.dz * 6 * dt;
        o.y += 2.3 * dt;
        g.rotation.y += angd(g.rotation.y, Math.atan2(b.dx, b.dz)) * dt * 8;
        if (b.t > 1.7) {
          if (b.got) b.f.m.removeFromParent();
          b.f = null;
          b.st = 'wait';
          b.w = 0.3 + R() * 0.9;
          b.a = Math.atan2(o.z - q.sz, o.x - q.sx);
        }
      }
      b.b.anim(dt, fl);
      const cp = this.G.cam.position;
      g.visible = Math.hypot(o.x - cp.x, o.y - cp.y, o.z - cp.z) > 3.4;
    }
    if (q.T <= 0 || left == 0) this.done(left >= q.fish.length - 1 ? 3 : left >= q.fish.length * 0.5 ? 2 : 1);
  }
}
// 사진을 안 찍고 그만두면 불을 다시 끈다
const A_off = (A, s) => {
  s.pre = 0;
  if (!s.on && !A.fin) {
    s.shown = 0;
    s.k0 = 0;
    A.setLit(s, 0);
  }
};
const U_t = o => (o.tt = (o.tt || 0) + 1 / 60);
// 쟁반: 그릇 하나와 김
// 머리에 이는 쟁반. 시장 배달은 똬리 얹고 머리에 인다
function tray(cup) {
  const o = new THREE.Group(),
    g = new Geo();
  g.cyl(0.27, 0.022, 0, 0, 0, '#c9ced1', 26, 0.3)
    .tor(0.295, 0.011, 0, 0.025, 0, '#e6eaec', 0, Math.PI / 2)
    .tor(0.1, 0.036, 0, -0.03, 0, '#e9e0cd', 0, Math.PI / 2);
  if (cup) {
    g.cyl(0.044, 0.1, -0.1, 0.01, 0, '#fbfaf6', 14, 0.058).cyl(0.044, 0.1, 0.1, 0.01, 0, '#fbfaf6', 14, 0.058);
  } else
    g.cyl(0.07, 0.022, -0.07, 0.01, 0, '#3a3634', 18, 0.08)
      .cyl(0.08, 0.06, -0.07, 0.022, 0, '#4a4543', 18, 0.12)
      .ball(0.05, 0.16, 0.035, -0.02, '#fbf9f2', 0.6, 1, 1, 12)
      .cyl(0.045, 0.014, 0.16, 0.01, -0.02, '#e9e3d6', 14, 0.056)
      .cyl(0.03, 0.02, 0.16, 0.01, 0.09, '#e9e3d6', 12, 0.036)
      .ball(0.022, 0.16, 0.03, 0.09, '#c8402c', 0.5, 1, 1, 8);
  o.add(g.mesh(matV));
  const s = new Geo();
  if (cup) s.cyl(0.05, 0.004, -0.1, 0, 0, '#5b3a26', 14).cyl(0.05, 0.004, 0.1, 0, 0, '#5b3a26', 14);
  else s.cyl(0.108, 0.004, -0.07, 0, 0, '#e8dcc0', 18);
  const m = s.mesh(matV);
  m.position.y = cup ? 0.1 : 0.075;
  o.soup = cup ? null : m;
  o.add(m);
  o.st = [0, 1, 2].map(i => {
    const q = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.4, depthWrite: false }),
    );
    q.position.set((cup ? [-0.1, 0.1, 0] : [-0.1, -0.05, -0.03])[i], 0.1, 0);
    o.add(q);
    return q;
  });
  const dg = new THREE.SphereGeometry(0.016, 6, 5),
    dm = new THREE.MeshBasicMaterial({ color: cup ? '#7a5236' : '#f3e6c4' });
  o.dr = [...Array(7)].map(() => {
    const m = new THREE.Mesh(dg, dm);
    m.visible = false;
    o.add(m);
    return { m, t: 0 };
  });
  o.position.set(0, 1.1, -0.01);
  return o;
}
