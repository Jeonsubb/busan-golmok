import * as THREE from 'three';
import { Geo, matV, lerp, clamp, angd } from './util.js';
import { GIFTS } from './gift.js';
export const OPT = {
  skin: ['#f6d3b3', '#eebd95', '#d99f73', '#b27a50', '#7d5236'],
  hair: ['짧은 머리', '단발', '긴 머리', '묶은 머리', '양갈래', '곱슬', '까까머리'],
  hairC: ['#2a2320', '#5b3a26', '#9a6236', '#d9a441', '#b9b4ad', '#b5483a', '#3e5f86'],
  top: ['반팔', '후드', '줄무늬', '점퍼', '셔츠'],
  topC: ['#d6493a', '#f2efe6', '#2c5d8a', '#e9b43a', '#3f8a63', '#2f363c', '#e58fa0', '#7fb7cf'],
  bot: ['바지', '반바지', '치마'],
  botC: ['#39506b', '#2f363c', '#c9b48e', '#7c5a45', '#5f7d5a', '#e8e3d6'],
  item: ['없음', '야구모자', '밀짚모자', '동백꽃 핀', '배낭', '카메라'],
};
export const DEF = { skin: 0, hair: 0, hairC: 0, top: 3, topC: 0, bot: 0, botC: 0, item: 4 };
// 기념품은 골목을 밝힌 사람만 쓴다. 지나가는 사람은 기본 소품에서만 고른다
export const randLook = (r = Math.random) => {
  const o = {};
  for (const k in OPT) o[k] = (r() * OPT[k].length) | 0;
  return o;
};
// 밤 장면에 쓰는 팔 동작. sit이 앞에 붙으면 앉아서 한다. [들썩임, 앞으로 숙임]을 돌려준다
const arms = (R, c, l, r, h = [0, 0, 0]) => {
    R(c.aL, l[0], 0, l[1]);
    R(c.aR, r[0], 0, r[1]);
    R(c.head, ...h);
  },
  sn = Math.sin,
  up0 = x => Math.max(0, x);
const POSE = {
  '': (R, c, t) => {
    arms(R, c, [-0.6, -0.06], [-0.6, 0.06], [0.05 + 0.04 * sn(t * 1.3), 0.16 * sn(t * 0.7), 0]);
    return [0, 0];
  },
  eat: (R, c, t) => {
    const k = 0.5 + 0.5 * sn(t * 1.5);
    arms(R, c, [-0.85, -0.3], [-1.25 - 0.75 * k, 0.3 + 0.25 * k], [0.05 * k, 0, 0]);
    return [0, 0];
  },
  cook: (R, c, t) => {
    arms(R, c, [-0.78, -0.22], [-1 + 0.2 * sn(t * 5), 0.22 + 0.18 * Math.cos(t * 5)], [0.2, 0.08 * sn(t * 0.9), 0]);
    return [0, 0.07];
  },
  clap: (R, c, t) => {
    const k = up0(sn(t * 7.4));
    arms(R, c, [-1.3, -0.34 - 0.4 * k], [-1.3, 0.34 + 0.4 * k], [0.02, 0, 0.06 * sn(t * 3.7)]);
    return [Math.abs(sn(t * 3.7)) * 0.018, 0];
  },
  photo: (R, c, t) => {
    arms(R, c, [-1.72, -0.5], [-1.72, 0.5], [0, 0, 0.04 * sn(t)]);
    return [0, 0];
  },
  up: (R, c, t) => {
    const s = sn(t * 2.6);
    arms(R, c, [-0.2, 0.08], [-2.9, 0.1 + 0.26 * s], [-0.08, 0, 0.08 * s]);
    return [Math.abs(sn(t * 2.6)) * 0.02, 0];
  },
  drum: (R, c, t) => {
    const s = sn(t * 6.2);
    arms(R, c, [-1.05 - 0.35 * up0(s), -0.2], [-1.05 - 0.35 * up0(-s), 0.2], [0.1, 0, 0.05 * s]);
    return [0, 0.05];
  },
  acc: (R, c, t) => {
    const s = 0.16 * sn(t * 1.9);
    arms(R, c, [-1, 0.02 + s], [-1, -0.02 - s], [0.12, 0, 0.1 * sn(t * 0.95)]);
    return [0, 0.04];
  },
  drink: (R, c, t) => {
    const k = sn(t * 0.9) > 0.2 ? 1 : 0;
    arms(R, c, [-0.3, 0.05], [-1 - 1 * k, 0.2 + 0.35 * k], [-0.1 * k, 0, 0]);
    return [0, 0];
  },
  read: (R, c, t) => {
    arms(R, c, [-1.05, -0.42], [-1.05, 0.42], [0.3, 0.05 * sn(t * 0.5), 0]);
    return [0, 0.03];
  },
  grind: (R, c, t) => {
    const s = 0.02 * sn(t * 50);
    arms(R, c, [-0.95 + s, -0.5], [-0.95 - s, 0.5], [0.22, 0.1, 0]);
    return [0, 0.2];
  },
  guitar: (R, c, t) => {
    const s = sn(t * 7);
    arms(R, c, [-0.75, 0.92], [-0.78 + 0.16 * s, 0.72], [0.02, 0.18 * sn(t * 0.6), 0.07 * sn(t * 3.5)]);
    return [Math.abs(sn(t * 1.75)) * 0.014, 0];
  },
  keys: (R, c, t) => {
    const s = sn(t * 7);
    arms(
      R,
      c,
      [-1.02 + 0.09 * up0(s), -0.06 + 0.1 * sn(t * 0.8)],
      [-1.02 + 0.09 * up0(-s), 0.06 + 0.1 * sn(t * 0.8)],
      [0.14, 0, 0.06 * sn(t * 3.5)],
    );
    return [0, 0.05];
  },
  job: (R, c) => {
    const j = c.J || { l: [-0.1, 0.1], r: [-0.1, -0.1], h: [0, 0, 0] };
    arms(R, c, j.l, j.r, j.h);
    return [j.y || 0, j.k || 0];
  },
  hug: (R, c, t) => {
    arms(R, c, [-1.4, -0.32], [-1.4, 0.32], [0.06, 0, 0.12]);
    return [Math.abs(sn(t * 3)) * 0.012, 0.05];
  },
  // 학춤. 두 팔을 날개처럼 너울거리며 한 발씩 든다
  crane: (R, c, t) => {
    const f = sn(t * 1.9),
      q = sn(t * 0.95),
      w = up0(q - 0.35) * 1.35,
      v = up0(-q - 0.35) * 1.35;
    R(c.aL, -0.12, 0, 1.42 + f * 0.42 - q * 0.14);
    R(c.aR, -0.12, 0, -1.42 - f * 0.42 - q * 0.14);
    R(c.lL, -w * 1.15);
    R(c.lR, -v * 1.15);
    R(c.head, 0.06 * f, 0.25 * q, 0);
    return [Math.abs(f) * 0.045, 0.05];
  },
};
const APRON = ['', '#2f5d50', '#a93a2c', '#2b3f58', '#c8963c'];
const dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
export class Chara {
  constructor(look = DEF, scale = 1) {
    this.g = new THREE.Group();
    this.body = new THREE.Group();
    this.g.add(this.body);
    this.s = scale;
    this.t = Math.random() * 9;
    this.blink = 2;
    this.set(look);
  }
  set(look) {
    this.look = { ...DEF, ...look };
    const L = this.look;
    this.body.traverse(o => o.geometry?.dispose());
    this.body.clear();
    const sk = OPT.skin[L.skin],
      hc = OPT.hairC[L.hairC],
      tc = OPT.topC[L.topC],
      bc = OPT.botC[L.botC],
      long = L.top == 1 || L.top == 3 || L.top == 4,
      tr = new Geo(),
      hd = new Geo(),
      gf = GIFTS[L.item - 6],
      ga = new Geo(),
      m = (g, x, y) => {
        const o = g.mesh(matV);
        o.position.set(x, y, 0);
        this.body.add(o);
        return o;
      };
    tr.rb(0.35, 0.34, 0.21, 0.06, 0, 0.17, 0, tc)
      .rb(0.33, 0.1, 0.2, 0.05, 0, 0.02, 0, bc)
      .rb(0.13, 0.07, 0.13, 0.03, 0, 0.35, 0, sk);
    if (L.top == 1)
      tr.rb(0.3, 0.13, 0.13, 0.06, 0, 0.32, -0.1, dark(tc, 0.88))
        .rb(0.22, 0.1, 0.03, 0.015, 0, 0.1, 0.105, dark(tc, 0.88))
        .box(0.012, 0.09, 0.012, -0.04, 0.22, 0.106, '#fff')
        .box(0.012, 0.09, 0.012, 0.04, 0.22, 0.106, '#fff');
    if (L.top == 2)
      for (const y of [0.08, 0.16, 0.24]) tr.box(0.356, 0.032, 0.216, 0, y, 0, L.topC == 1 ? '#2c5d8a' : '#f2efe6');
    if (L.top == 3)
      tr.rb(0.12, 0.3, 0.02, 0.008, 0, 0.18, 0.1, '#f2efe6')
        .box(0.352, 0.03, 0.212, 0, 0.03, 0, '#f2efe6')
        .box(0.05, 0.05, 0.01, 0.115, 0.22, 0.105, '#f0c95a');
    if (L.top == 4) {
      tr.box(0.012, 0.3, 0.012, 0, 0.03, 0.104, dark(tc, 0.75));
      for (let i = 0; i < 4; i++) tr.box(0.018, 0.018, 0.012, 0.02, 0.07 + i * 0.07, 0.105, '#fff');
      tr.rb(0.17, 0.05, 0.05, 0.02, 0, 0.34, 0.07, dark(tc, 1.08));
    }
    if (L.robe)
      tr.cyl(0.262, 0.36, 0, -0.25, 0, '#f1ede1', 18, 0.178)
        .rb(0.374, 0.3, 0.234, 0.06, 0, 0.2, 0, '#f8f5ec')
        .rb(0.384, 0.03, 0.246, 0.012, 0, 0.245, 0, '#e2dccb')
        .box(0.02, 0.3, 0.012, 0.045, -0.05, 0.2, '#fffdf6', 0, 0.2)
        .box(0.02, 0.24, 0.012, -0.005, 0.01, 0.19, '#fffdf6', 0, 0.2);
    if (L.bot == 2) tr.cyl(0.23, 0.17, 0, -0.12, 0, bc, 14, 0.165);
    if (L.item == 4) {
      tr.rb(0.27, 0.29, 0.13, 0.05, 0, 0.18, -0.16, '#c8743a').rb(0.2, 0.12, 0.05, 0.02, 0, 0.11, -0.235, '#a85c2b');
      for (const s of [-1, 1]) tr.box(0.045, 0.27, 0.02, s * 0.11, 0.06, 0.105, '#8f4d24');
    }
    if (L.item == 5) {
      tr.rb(0.13, 0.09, 0.06, 0.02, 0, 0.13, 0.14, '#2b2f33')
        .cyl(0.032, 0.04, 0, 0.13, 0.17, '#5d6a72', 10, 0.032, 0, Math.PI / 2)
        .box(0.012, 0.2, 0.012, -0.07, 0.16, 0.108, '#2b2f33', 0, 0, -0.25)
        .box(0.012, 0.2, 0.012, 0.07, 0.16, 0.108, '#2b2f33', 0, 0, 0.25);
    }
    if (L.apron) {
      const c = APRON[L.apron];
      tr.rb(0.27, 0.36, 0.016, 0.006, 0, 0.1, 0.108, c)
        .rb(0.12, 0.07, 0.012, 0.006, 0, 0.06, 0.118, dark(c, 0.82))
        .box(0.36, 0.028, 0.218, 0, 0.1, 0, dark(c, 0.82));
      for (const s of [-1, 1]) tr.box(0.022, 0.1, 0.014, s * 0.1, 0.27, 0.106, dark(c, 0.82));
    }
    if (gf) gf.b(tr, hd, ga);
    this.torso = m(tr, 0, 0.34);
    // 머리
    hd.rb(0.36, 0.33, 0.33, 0.1, 0, 0.165, 0, sk);
    for (const s of [-1, 1])
      hd.rb(0.04, 0.07, 0.05, 0.018, s * 0.185, 0.15, 0, sk).ball(
        0.032,
        s * 0.105,
        0.095,
        0.155,
        '#ef9a86',
        0.62,
        1,
        0.35,
      );
    hd.tor(0.04, 0.0085, 0, 0.105, 0.164, '#8a3b33', 0, 0, Math.PI, Math.PI).ball(
      0.012,
      0,
      0.135,
      0.167,
      dark(sk, 0.88),
    );
    const cap = L.item == 1 || L.item == 2 || gf?.hat,
      H = L.hair;
    if (H < 6) {
      hd.rb(0.385, cap ? 0.12 : 0.18, 0.355, 0.09, 0, cap ? 0.25 : 0.275, -0.012, hc).rb(
        0.38,
        0.2,
        0.1,
        0.05,
        0,
        0.19,
        -0.14,
        hc,
      );
      if (!cap)
        hd.rb(0.17, 0.075, 0.06, 0.028, -0.085, 0.275, 0.155, hc, 0, 0, 0.12).rb(
          0.2,
          0.07,
          0.06,
          0.028,
          0.08,
          0.283,
          0.155,
          hc,
          0,
          0,
          -0.1,
        );
      else hd.rb(0.36, 0.05, 0.05, 0.02, 0, 0.24, 0.15, hc);
      if (H == 1) for (const s of [-1, 1]) hd.rb(0.06, 0.25, 0.25, 0.03, s * 0.18, 0.15, -0.03, hc);
      if (H == 2) {
        hd.rb(0.37, 0.5, 0.09, 0.045, 0, 0.03, -0.155, hc);
        for (const s of [-1, 1]) hd.rb(0.055, 0.32, 0.12, 0.026, s * 0.183, 0.12, -0.06, hc);
      }
      if (H == 3) hd.ball(0.055, 0, 0.27, -0.2, '#d6493a').rb(0.13, 0.3, 0.11, 0.05, 0, 0.13, -0.245, hc, 0, -0.25);
      if (H == 4)
        for (const s of [-1, 1])
          hd.ball(0.05, s * 0.2, 0.2, -0.05, '#e9b43a').rb(
            0.1,
            0.24,
            0.1,
            0.045,
            s * 0.245,
            0.08,
            -0.05,
            hc,
            0,
            0,
            s * 0.25,
          );
      if (H == 5) {
        const p = [
          [0, 0.36, 0],
          [0.12, 0.33, 0.08],
          [-0.12, 0.33, 0.08],
          [0.14, 0.32, -0.07],
          [-0.14, 0.32, -0.07],
          [0, 0.34, 0.13],
          [0, 0.32, -0.15],
          [0.18, 0.24, -0.02],
          [-0.18, 0.24, -0.02],
          [0.13, 0.21, -0.16],
          [-0.13, 0.21, -0.16],
        ];
        for (const q of p) if (!cap || q[1] < 0.3) hd.ico(0.085, ...q, hc, 1, 1);
      }
    } else hd.rb(0.368, 0.12, 0.338, 0.07, 0, 0.285, -0.006, dark(hc, 1.2));
    if (L.item == 1)
      hd.rb(0.4, 0.13, 0.38, 0.07, 0, 0.335, -0.01, '#24476b')
        .rb(0.3, 0.025, 0.17, 0.012, 0, 0.29, 0.23, '#1b3652')
        .ball(0.022, 0, 0.405, -0.01, '#d6493a')
        .rb(0.09, 0.06, 0.02, 0.008, 0, 0.345, 0.18, '#f2efe6');
    if (L.item == 2)
      hd.cyl(0.34, 0.025, 0, 0.29, 0, '#e3c47a', 22)
        .cyl(0.19, 0.13, 0, 0.3, 0, '#e8cd89', 18, 0.165)
        .cyl(0.195, 0.035, 0, 0.31, 0, '#b8443a', 18, 0.19);
    if (L.item == 3) {
      for (let i = 0; i < 5; i++)
        hd.ball(
          0.036,
          0.13 + Math.cos(i * 1.257) * 0.036,
          0.31 + Math.sin(i * 1.257) * 0.036,
          0.165,
          '#d8343a',
          1,
          1,
          0.6,
          8,
        );
      hd.ball(0.024, 0.13, 0.31, 0.185, '#f0c24b').ball(0.035, 0.19, 0.26, 0.155, '#3b7a4a', 0.5, 1, 0.4);
    }
    this.head = m(hd, 0, 0.7);
    const ey = new Geo();
    for (const s of [-1, 1])
      ey.ball(0.026, s * 0.075, 0, 0.163, '#26201e', 1.35, 1, 0.4).ball(0.008, s * 0.075 + 0.008, 0.014, 0.175, '#fff');
    this.eyes = ey.mesh(matV, false);
    this.eyes.position.y = 0.165;
    this.head.add(this.eyes);
    const arm = s => {
      const a = new Geo();
      a.rb(0.115, 0.17, 0.135, 0.045, 0, -0.07, 0, tc)
        .rb(0.1, 0.2, 0.115, 0.045, 0, -0.2, 0, long ? tc : sk)
        .rb(0.095, 0.09, 0.11, 0.04, 0, -0.305, 0, sk);
      if (L.robe)
        a.rb(0.33, 0.27, 0.055, 0.022, -s * 0.125, -0.2, 0, '#f8f5ec')
          .rb(0.135, 0.3, 0.15, 0.05, 0, -0.14, 0, '#f8f5ec')
          .box(0.33, 0.02, 0.058, -s * 0.125, -0.335, 0, '#ddd6c4');
      if (L.top == 2) a.box(0.12, 0.03, 0.14, 0, -0.1, 0, L.topC == 1 ? '#2c5d8a' : '#f2efe6');
      if (L.top == 3) a.rb(0.118, 0.2, 0.138, 0.045, 0, -0.17, 0, '#f2efe6').box(0.12, 0.025, 0.14, 0, -0.27, 0, tc);
      if (s < 0) {
        a.p.push(...ga.p);
        a.n.push(...ga.n);
        a.c.push(...ga.c);
      }
      return m(a, s * 0.232, 0.655);
    };
    const leg = s => {
      const a = new Geo();
      a.rb(0.15, 0.3, 0.17, 0.045, 0, -0.14, 0, L.bot == 0 ? bc : sk);
      if (L.bot == 1) a.rb(0.162, 0.17, 0.182, 0.045, 0, -0.07, 0, bc);
      a.rb(0.16, 0.085, 0.225, 0.035, 0, -0.3, 0.022, '#f4f2ec')
        .box(0.155, 0.022, 0.22, 0, -0.343, 0.022, '#b84a3c')
        .box(0.128, 0.004, 0.192, 0, -0.3455, 0.022, '#e6dfd0')
        .box(0.1, 0.005, 0.05, 0, -0.3462, 0.07, '#cfc6b4')
        .box(0.1, 0.005, 0.05, 0, -0.3462, -0.03, '#cfc6b4');
      if (L.bot != 0) a.rb(0.153, 0.06, 0.173, 0.03, 0, -0.24, 0, '#ffffff');
      return m(a, s * 0.088, 0.34);
    };
    this.aL = arm(1);
    this.aR = arm(-1);
    this.lL = leg(1);
    this.lR = leg(-1);
    this.g.scale.setScalar(this.s);
  }
  anim(dt, st, v = 0) {
    this.t += dt * (st == 'move' ? 5 + v * 7 : 1);
    const t = this.t,
      k = Math.min(1, dt * 12),
      R = (o, x, y = 0, z = 0) => {
        o.rotation.x = lerp(o.rotation.x, x, k);
        o.rotation.y = lerp(o.rotation.y, y, k);
        o.rotation.z = lerp(o.rotation.z, z, k);
      };
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    this.eyes.scale.y = this.blink < 0.12 ? 0.12 : 1;
    let by = 0,
      tilt = 0;
    const hx = this.aL.rotation.x,
      hz = this.aL.rotation.z,
      gx = this.aR.rotation.x,
      gz = this.aR.rotation.z;
    if (st == 'jobwalk') {
      const a = 0.5 + v * 0.5,
        s = Math.sin(t * 1),
        [y, l] = POSE.job(R, this, t);
      this.t += dt * (5 + v * 8);
      R(this.lL, s * a);
      R(this.lR, -s * a);
      by = y + Math.abs(Math.cos(t)) * 0.03;
      tilt = l;
    } else if (st == 'move') {
      const a = 0.55 + v * 0.5,
        s = Math.sin(t);
      R(this.lL, s * a);
      R(this.lR, -s * a);
      R(this.aL, -s * a * 1.05, 0, 0.08);
      R(this.aR, s * a * 1.05, 0, -0.08);
      by = Math.abs(Math.cos(t)) * 0.035;
      tilt = 0.05 + v * 0.12;
      R(this.head, -tilt * 0.6);
    } else if (st == 'air') {
      R(this.lL, 0.5);
      R(this.lR, -0.35);
      R(this.aL, -0.4, 0, 1.1);
      R(this.aR, -0.4, 0, -1.1);
      R(this.head, -0.1);
    } else if (st == 'glide') {
      const s = Math.sin(t * 2.2) * 0.1;
      R(this.aL, -3.05, 0, 0.13);
      R(this.aR, -3.05, 0, -0.13);
      R(this.lL, 0.35 + s);
      R(this.lR, 0.5 - s);
      tilt = 0.35;
      R(this.head, -0.35);
    } else if (st == 'swim') {
      const s = Math.sin(t * 4);
      R(this.aL, -2.4 + s * 0.7, 0, 0.3);
      R(this.aR, -2.4 - s * 0.7, 0, -0.3);
      R(this.lL, s * 0.35);
      R(this.lR, -s * 0.35);
      tilt = 1.15;
      R(this.head, -0.95);
    } else if (st == 'pose') {
      R(this.aL, -0.1, 0, 0.12);
      R(this.aR, -2.7, 0, -0.28);
      R(this.lL, 0, 0, 0.06);
      R(this.lR, 0, 0, -0.06);
      R(this.head, 0, 0, 0.12);
    } else if (st == 'pet') {
      const s = Math.sin(t * 5) * 0.14;
      R(this.lL, -1.02);
      R(this.lR, 0.86);
      R(this.aL, -0.98 - s, 0, -0.1);
      R(this.aR, -1.12 + s, 0, 0.12);
      tilt = 0.34;
      by = -0.125;
      R(this.head, 0.08);
    } else if (st == 'wave') {
      R(this.aL, 0, 0, 0.1);
      R(this.aR, -2.8, 0, Math.sin(t * 9) * 0.35 - 0.25);
      R(this.lL, 0);
      R(this.lR, 0);
      R(this.head, 0, 0, 0.08);
    } else if (st == 'talk') {
      const s = Math.sin(t * 5.4),
        c = Math.sin(t * 5.4 + 1.5);
      R(this.aL, -0.5 - s * 0.24, 0, -0.1);
      R(this.aR, -0.86 + c * 0.34, 0, 0.12);
      R(this.lL, 0);
      R(this.lR, 0);
      R(this.head, 0.05 + Math.sin(t * 6.3) * 0.06, Math.sin(t * 1.7) * 0.07, Math.sin(t * 2.6) * 0.05);
    } else if (st == 'dance') {
      const s = Math.sin(t * 7);
      R(this.aL, -2.2 + s * 0.5, 0, 0.5);
      R(this.aR, -2.2 - s * 0.5, 0, -0.5);
      R(this.lL, s * 0.3);
      R(this.lR, -s * 0.3);
      by = Math.abs(s) * 0.06;
      R(this.head, 0, 0, s * 0.15);
    } else if (POSE[st] || st.startsWith('sit')) {
      const sit = st.startsWith('sit'),
        [y, l] = (POSE[sit ? st.slice(3) : st] || POSE[''])(R, this, t);
      by = y;
      tilt = l;
      if (sit) {
        const q = (st == 'sitjob' && this.J?.leg) || [-1.5, 0.07];
        R(this.lL, q[0], 0, q[1]);
        R(this.lR, q[0], 0, -q[1]);
      } else if (st != 'crane') {
        R(this.lL, 0);
        R(this.lR, 0);
      }
    } else {
      const s = Math.sin(t * 1.8);
      R(this.lL, 0);
      R(this.lR, 0);
      R(this.aL, 0.03 * s, 0, 0.07 + 0.02 * s);
      R(this.aR, -0.03 * s, 0, -0.07 - 0.02 * s);
      R(this.head, 0.02 * s);
      by = s * 0.004;
    }
    if (this.hold) {
      this.aL.rotation.x = hx;
      this.aL.rotation.z = hz;
      this.aR.rotation.x = gx;
      this.aR.rotation.z = gz;
      R(this.aL, -2.86, 0, 0.1);
      R(this.aR, -2.86, 0, -0.1);
    }
    this.body.position.y = lerp(this.body.position.y, by, k);
    this.body.rotation.x = lerp(this.body.rotation.x, tilt, k);
  }
  dispose() {
    this.body.traverse(o => o.geometry?.dispose());
  }
}
// 부산의 새 갈매기. 등은 잿빛이고 꽁지에 검은 띠, 부리 끝이 붉다(괭이갈매기). 날개는 어깨에서 솟았다가 손목에서 꺾여 앞뒤에서 봐도 M자로 보인다
// 날개 자락: [어깨에서 거리, 앞선, 뒷선, 두께, 높이, 윗면, 뒷단, 아랫면]
const GW = [
    [
      [0, 0.13, -0.17, 0.07, 0],
      [0.15, 0.165, -0.17, 0.06, 0.022],
      [0.3, 0.185, -0.145, 0.046, 0.034],
      [0.43, 0.18, -0.12, 0.036, 0.034],
    ],
    [
      [0, 0.18, -0.12, 0.036, 0],
      [0.14, 0.145, -0.115, 0.028, 0.014],
      [0.27, 0.085, -0.105, 0.02, 0.016],
      [0.39, 0.01, -0.1, 0.014, 0.008],
      [0.51, -0.075, -0.112, 0.004, -0.012],
    ],
  ],
  GC = [
    ['#9fabb2', '#f4f6f5', '#fbfbf8'],
    ['#9fabb2', '#f4f6f5', '#fbfbf8'],
    ['#9fabb2', '#f4f6f5', '#fbfbf8'],
    ['#97a4ac', '#eef1f0', '#f6f7f5'],
    ['#5d6970', '#c9d0d2', '#dfe4e4'],
    ['#2a2f34', '#2a2f34', '#3c4348'],
    ['#23282c', '#23282c', '#31373b'],
  ];
const wingG = (S, s, c0) => {
  const g = new Geo(),
    R = S.map(([x, a, b, t, y]) => {
      const c = a - b,
        V = (h, z) => new THREE.Vector3(x * s, y + h * t, z);
      return [V(0, a), V(0.62, a - c * 0.3), V(0.4, a - c * 0.74), V(0, b), V(-0.38, a - c * 0.42)];
    });
  for (let i = 0; i < S.length - 1; i++)
    for (let k = 0; k < 5; k++) {
      const A = R[i],
        B = R[i + 1],
        q = (k + 1) % 5,
        C = GC[c0 + i],
        l = C[k < 2 ? 0 : k < 3 ? 1 : 2],
        F = s > 0 ? [A[k], B[k], B[q], A[q]] : [A[k], A[q], B[q], B[k]];
      g.tri(F[0], F[1], F[2], l).tri(F[0], F[2], F[3], l);
    }
  return g;
};
export class Gull {
  constructor() {
    this.g = new THREE.Group();
    const b = new Geo(),
      W = '#fbfbf8',
      Y = '#f0ae34',
      V = (x, y, z) => new THREE.Vector3(x, y, z);
    b.ball(0.17, 0, 0, 0, W, 0.84, 0.86, 1.75, 18)
      .ball(0.15, 0, 0.047, -0.055, '#9fabb2', 0.72, 0.9, 1.62, 16)
      .ball(0.118, 0, 0.118, 0.255, W, 0.98, 0.98, 1.06, 16)
      .ball(0.1, 0, 0.06, 0.17, W, 1, 0.98, 1.1, 12);
    b.cyl(0.037, 0.085, 0, 0.0655, 0.365, Y, 9, 0.021, 0, Math.PI / 2)
      .cyl(0.021, 0.018, 0, 0.099, 0.4165, '#23282c', 9, 0.018, 0, Math.PI / 2)
      .cone(0.018, 0.03, 0, 0.093, 0.44, '#d8402c', 9, 0, Math.PI / 2);
    for (const q of [1, -1]) b.ball(0.019, q * 0.078, 0.138, 0.325, '#1c2024', 1.15, 0.6, 1, 8);
    // 꽁지
    const T = (z0, z1, w0, w1, y0, y1, c) => {
      const e = [V(-w0, y0, z0), V(w0, y0, z0), V(w1, y1, z1), V(-w1, y1, z1)];
      b.tri(e[0], e[1], e[2], c).tri(e[0], e[2], e[3], c);
    };
    T(-0.2, -0.385, 0.05, 0.105, 0.035, 0.022, W);
    T(-0.385, -0.45, 0.105, 0.12, 0.022, 0.017, '#23282c');
    T(-0.45, -0.47, 0.12, 0.122, 0.017, 0.015, W);
    this.g.add(b.mesh(matV));
    const wing = s => {
      const p = new THREE.Group(),
        q = new THREE.Group();
      p.add(wingG(GW[0], s, 0).mesh(matV));
      q.add(wingG(GW[1], s, 3).mesh(matV));
      q.position.set(s * 0.428, 0.034, 0);
      p.add(q);
      p.position.set(s * 0.085, 0.055, 0.02);
      this.g.add(p);
      return [p, q, s];
    };
    this.w = [wing(1), wing(-1)];
    this.t = 0;
    this.gr = 0;
    // 다리는 엉덩이에서 따로 돌린다. 평소에는 살짝 뒤로 늘어뜨리고, 태울 때는 매달린 사람의 두 손까지 뻗는다
    this.L = [1, -1].map(q => {
      const o = new THREE.Group(),
        a = new Geo();
      a.cyl(0.0125, 0.15, 0, -0.15, 0, Y, 7).box(0.05, 0.012, 0.03, 0, -0.156, 0.02, Y);
      a.tri(V(0, -0.146, -0.012), V(-0.036, -0.15, 0.056), V(0.036, -0.15, 0.056), Y);
      o.add(a.mesh(matV));
      o.position.set(q * 0.056, -0.1, -0.03);
      o.rotation.x = 0.3;
      o.q = new THREE.Quaternion();
      o.l = 1;
      this.g.add(o);
      return o;
    });
    this.anim(0, 0.2);
  }
  // c가 있으면 그 손을 붙들게 하고, 없으면 천천히 푼다
  legs(dt, c) {
    const D =
      Gull.d ||
      (Gull.d = [
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0, 0)),
      ]);
    this.gr = lerp(this.gr, c ? 1 : 0, 1 - Math.exp(-dt * 8));
    if (c) {
      c.g.updateMatrixWorld(true);
      this.g.updateMatrixWorld(true);
    }
    this.L.forEach((o, i) => {
      if (c) {
        const v = (i ? c.aR : c.aL).localToWorld(D[1].set(0, -0.3, 0.01));
        this.g.worldToLocal(v).sub(o.position);
        const l = v.length();
        o.l = l / 0.15;
        o.q.setFromUnitVectors(D[0], v.divideScalar(l));
      }
      o.quaternion.copy(D[2]).slerp(o.q, this.gr);
      o.scale.y = lerp(1, o.l, this.gr);
    });
  }
  anim(dt, flap) {
    this.t += dt * (3 + flap * 13);
    const a = Math.sin(this.t),
      b = Math.sin(this.t - 0.8),
      c = Math.cos(this.t);
    for (const [p, q, s] of this.w) {
      p.rotation.set(-0.13 + c * flap * 0.16, 0, s * (0.36 + a * (0.07 + flap * 0.5)), 'ZXY');
      q.rotation.set(c * flap * 0.12, s * 0.08, s * (-0.52 + b * (0.07 + flap * 0.42)), 'ZXY');
    }
  }
}
