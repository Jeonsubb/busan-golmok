// 골목 불이 다 켜지면 열리는 밤 장면. 그 동네에 실제로 있는 이야기를 되도록 실제 자리에 세운다
import * as THREE from 'three';
import { Geo, matV, patch, clamp, lerp, rng, sstep, U } from './util.js';
import { Chara, randLook } from './chara.js';
import { GI } from './gift.js';
import { NSnd } from './nsnd.js';
const PI = Math.PI,
  S2 = [-1, 1],
  V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  v2 = new THREE.Vector2(),
  gi = id => 6 + GI[id];
// 은은하게 스스로 빛나는 천과 간판
export const matL = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'nl',
  fe: 'totalEmissiveRadiance+=diffuseColor.rgb*.5;',
});
// 위는 매달려 있고 아래로 갈수록 바람에 흔들린다
const matW = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
  key: 'nw',
  vh: 'attribute float aH;',
  vb: '{float k=aH*aH;transformed.x+=sin(uT*1.7+position.x*.8+position.z*1.1)*.17*k;transformed.z+=cos(uT*1.3+position.x*1.3)*.11*k;}',
  fe: 'totalEmissiveRadiance+=diffuseColor.rgb*.34;',
});
export const into = (M, g, x, y, z, ry = 0, s = 1) => {
  const c = Math.cos(ry),
    n = Math.sin(ry);
  for (let i = 0; i < g.p.length; i += 3) {
    const a = g.p[i] * s,
      b = g.p[i + 2] * s,
      u = g.n[i],
      w = g.n[i + 2];
    M.p.push(x + a * c + b * n, y + g.p[i + 1] * s, z - a * n + b * c);
    M.n.push(u * c + w * n, g.n[i + 1], -u * n + w * c);
  }
  for (const v of g.c) M.c.push(v);
};
const glass = (c, o) =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: o,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
// 김·연기·음표처럼 떠오르는 알갱이. 움직임은 셰이더가 맡는다. L: [x,y,z,오르는 높이,퍼짐,크기,빠르기]
export const puff = (L, { c = '#fff1dc', o = 0.3, add = false, map = null } = {}) => {
  const n = L.length,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 3),
    a = new Float32Array(n * 4),
    b = new Float32Array(n * 2);
  L.forEach((q, i) => {
    p.set(q.slice(0, 3), i * 3);
    a.set(q.slice(3, 7), i * 4);
    b.set([(i * 0.618) % 1, (i * 2.4) % 6.283], i * 2);
  });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aV', new THREE.BufferAttribute(a, 4));
  g.setAttribute('aP', new THREE.BufferAttribute(b, 2));
  const uS = { value: 800 },
    m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uT: U.time, uS, uC: { value: new THREE.Color(c) }, uO: { value: o }, uM: { value: map } },
      vertexShader:
        'attribute vec4 aV;attribute vec2 aP;uniform float uT,uS;varying float vA;void main(){float t=fract(uT*aV.w+aP.x),w=aP.y+t*2.6;vec3 p=position;p.y+=aV.x*(1.-(1.-t)*(1.-t));p.xz+=vec2(sin(w),cos(w*1.3))*aV.y*t;vA=smoothstep(0.,.14,t)*(1.-t);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=min(uS*aV.z*' +
        (map ? '1.' : '(.35+t)') +
        '/-q.z,460.);gl_Position=projectionMatrix*q;}',
      fragmentShader:
        'uniform vec3 uC;uniform float uO;uniform sampler2D uM;varying float vA;void main(){' +
        (map
          ? 'float a=texture2D(uM,gl_PointCoord).a*sqrt(vA);'
          : 'float d=length(gl_PointCoord-.5)*2.,a=1.-smoothstep(.0,1.,d);a*=vA;') +
        'gl_FragColor=vec4(uC,a*uO);\n#include <colorspace_fragment>\n}',
    });
  const P = new THREE.Points(g, m);
  P.frustumCulled = false;
  P.renderOrder = 4;
  P.onBeforeRender = (R, S, C) => {
    R.getDrawingBufferSize(v2);
    uS.value = (v2.y * 0.5) / Math.tan((C.fov * PI) / 360);
  };
  return P;
};
// 튀는 불꽃. 짧은 선으로 그린다. L: [x,y,z,vx,vy,vz,수명]
const sparks = (L, gy) => {
  const n = L.length * 2,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(n * 3),
    a = new Float32Array(n * 4),
    b = new Float32Array(n * 2);
  L.forEach((q, i) => {
    for (const e of [0, 1]) {
      const k = i * 2 + e;
      p.set(q.slice(0, 3), k * 3);
      a.set(q.slice(3, 7), k * 4);
      b.set([(i * 0.618) % 1, e], k * 2);
    }
  });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aV', new THREE.BufferAttribute(a, 4));
  g.setAttribute('aP', new THREE.BufferAttribute(b, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: U.time, uG: { value: gy }, uK: { value: 1 } },
    vertexShader:
      'attribute vec4 aV;attribute vec2 aP;uniform float uT,uG;varying float vA;void main(){float t=fract(uT*.9/aV.w+aP.x),T=max(0.,t*aV.w-aP.y*.07);vec3 p=position+aV.xyz*T+vec3(0.,-4.9,0.)*T*T;p.y=max(p.y,uG+.03);vA=1.-t;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:
      'uniform float uK;varying float vA;void main(){gl_FragColor=vec4(mix(vec3(1.,.28,.05),vec3(1.,.86,.5),vA)*3.4*uK,vA);\n#include <colorspace_fragment>\n}',
  });
  const o = new THREE.LineSegments(g, m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  const uS = { value: 800 },
    pm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uT: U.time, uG: { value: gy }, uS },
      vertexShader:
        'attribute vec4 aV;attribute vec2 aP;uniform float uT,uG,uS;varying float vA;void main(){float t=fract(uT*.9/aV.w+aP.x),T=t*aV.w;vec3 p=position+aV.xyz*T+vec3(0.,-4.9,0.)*T*T;p.y=max(p.y,uG+.03);vA=(1.-t)*(1.-aP.y);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.5,uS*.055/-q.z)*step(aP.y,.5);gl_Position=projectionMatrix*q;}',
      fragmentShader:
        'varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.36,.08),vec3(1.,.9,.6),vA)*3.,(1.-smoothstep(.2,1.,d))*vA);\n#include <colorspace_fragment>\n}',
    }),
    q = new THREE.Points(g, pm);
  q.frustumCulled = false;
  q.renderOrder = 4;
  q.onBeforeRender = (R, S, C) => {
    R.getDrawingBufferSize(v2);
    uS.value = (v2.y * 0.5) / Math.tan((C.fov * PI) / 360);
  };
  o.add(q);
  return o;
};
// 정한 길을 따라가는 것(버스, 기차)
const rail = (P, y) => {
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = L[P.length - 1],
    xz = s => {
      s = clamp(s, 0, n);
      let i = 0;
      while (i < P.length - 2 && L[i + 1] < s) i++;
      const t = (s - L[i]) / (L[i + 1] - L[i]);
      return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t)];
    },
    m = Math.ceil(n / 3),
    H = [];
  for (let i = 0; i <= m; i++) {
    const a = xz((i / m) * n);
    H.push(y(a[0], a[1]));
  }
  for (let k = 0; k < 3; k++) for (let i = 1; i < m; i++) H[i] = Math.max(H[i], (H[i - 1] + H[i + 1]) / 2);
  const at = s => {
    const a = xz(s),
      f = clamp(s / n, 0, 1) * m,
      i = Math.min(m - 1, f | 0);
    return [a[0], lerp(H[i], H[i + 1], f - i), a[1]];
  };
  return {
    n,
    at,
    set(o, s, w = 1.6) {
      const a = at(s - w),
        b = at(s + w),
        d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      o.rotation.set(-Math.atan2(b[1] - a[1], d), Math.atan2(b[0] - a[0], b[2] - a[2]), 0, 'YXZ');
    },
  };
};
export const VEND = r => ({ item: 0, top: [0, 4][(r() * 2) | 0], apron: 1 + ((r() * 4) | 0) });
const JH = '"Jua"',
  BH = '"Black Han Sans"',
  DH = '"Do Hyeon"';
// 매대에 올라가는 먹거리
export const FOOD = {
  어묵(s, l, b) {
    s.box(1.5, 0.15, 0.58, 0, 0.95, 0, '#9da6a8').box(1.42, 0.02, 0.5, 0, 1.07, 0, '#c98f45');
    for (let i = 0; i < 13; i++) {
      const x = -0.6 + i * 0.1,
        z = -0.14 + (i % 3) * 0.13;
      s.cyl(0.009, 0.36, x, 1.08, z, '#e0c08c', 4, 0.009, 0, 0.1, i % 2 ? 0.12 : -0.1).rb(
        0.055,
        0.1,
        0.05,
        0.012,
        x,
        1.13,
        z,
        '#e9b96e',
      );
    }
  },
  꼬치(s, l, b) {
    s.box(1.5, 0.13, 0.42, 0, 0.95, 0.05, '#25282a').box(1.4, 0.02, 0.3, 0, 1.07, 0.05, '#1b1d1e');
    for (let i = 0; i < 9; i++) b.box(0.1, 0.012, 0.24, -0.62 + i * 0.155, 1.083, 0.05, i % 2 ? '#d8451a' : '#8c2410');
    for (let i = 0; i < 11; i++) {
      const x = -0.65 + i * 0.13;
      s.box(0.012, 0.012, 0.56, x, 1.12, 0.12, '#dcbb87');
      for (let k = 0; k < 4; k++)
        s.rb(0.06, 0.045, 0.075, 0.012, x, 1.135, -0.06 + k * 0.085, k % 2 ? '#a9552b' : '#c77a35');
    }
  },
  호떡(s, l, b) {
    s.cyl(0.46, 0.07, -0.3, 0.95, 0, '#26292b', 20).cyl(0.42, 0.01, -0.3, 1.02, 0, '#3a2a18', 20);
    for (let i = 0; i < 7; i++) {
      const a = i * 1.047,
        r = i == 6 ? 0 : 0.27;
      s.cyl(0.105, 0.035, -0.3 + Math.cos(a) * r, 1.03, Math.sin(a) * r, i % 3 ? '#d9973f' : '#c07a2c', 12);
    }
    s.box(0.5, 0.16, 0.4, 0.55, 0.95, 0, '#cfd4d3');
    for (let i = 0; i < 8; i++)
      s.cyl(0.09, 0.03, 0.42 + (i % 3) * 0.13, 1.1 + ((i / 3) | 0) * 0.032, -0.06 + (i % 2) * 0.1, '#e3ab55', 10);
  },
  떡볶이(s, l, b) {
    s.box(1, 0.09, 0.62, -0.25, 0.95, 0, '#8d9698').box(0.94, 0.02, 0.56, -0.25, 1.02, 0, '#c2321c');
    for (let i = 0; i < 20; i++)
      s.cyl(
        0.028,
        0.13,
        -0.62 + (i % 7) * 0.12,
        1.0,
        -0.18 + ((i / 7) | 0) * 0.17,
        i % 4 ? '#e4603a' : '#f0c98a',
        7,
        0.028,
        i * 1.3,
        PI / 2,
      );
    s.box(0.45, 0.12, 0.5, 0.6, 0.95, 0, '#c9cfce');
    for (let i = 0; i < 9; i++) s.ico(0.07, 0.47 + (i % 3) * 0.13, 1.1, -0.13 + ((i / 3) | 0) * 0.13, '#d99a3c', 0.8);
  },
  튀김(s, l, b) {
    for (const q of [-0.55, 0, 0.55]) s.box(0.5, 0.06, 0.6, q, 0.95, 0, '#d8d3c4');
    for (let i = 0; i < 26; i++) {
      const q = [-0.55, 0, 0.55][i % 3];
      s.rb(
        0.07,
        0.05,
        0.19,
        0.02,
        q - 0.15 + (i % 4) * 0.1,
        1.03 + (i > 14 ? 0.05 : 0),
        -0.2 + (i % 5) * 0.1,
        ['#d9973f', '#e3b04f', '#c98432'][i % 3],
        i * 0.7,
      );
    }
  },
  주스(s, l, b) {
    for (let i = 0; i < 12; i++) {
      const x = -0.72 + (i % 6) * 0.29,
        z = i < 6 ? -0.12 : 0.16,
        c = ['#f0872e', '#d9374a', '#8fc24a', '#f3c53a', '#b75a9c', '#f7f1e2'][i % 6];
      s.cyl(0.05, 0.17, x, 0.95, z, c, 10, 0.062);
      l.cyl(0.052, 0.02, x, 1.12, z, '#f3f7f7', 10).cyl(0.006, 0.14, x + 0.02, 1.12, z, '#fff', 4, 0.006, 0, 0, 0.2);
    }
  },
};
// 무대를 짜는 도구. 밤 장면과 동네 일(job.js)이 같이 쓴다
export class Stage {
  constructor(A, opt, seed) {
    this.A = A;
    this.opt = opt;
    this.g = new THREE.Group();
    A.scene.add(this.g);
    this.C = [];
    this.T = [];
    this.lp = [];
    this.w = [];
    this.X = [];
    this.F = {};
    this.cir = [];
    this.r = rng(seed);
    this.t = 0;
    this.s = new Geo();
    this.l = new Geo();
    this.b = new Geo();
    this.B = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      color: new THREE.Color().setScalar(opt.hi ? 2.1 : 1.05),
    });
  }
  // 모아 둔 조각을 한 덩어리로 굳힌다
  bake() {
    const add = (k, m, c) => {
      if (this[k].p.length) this.g.add(this[k].mesh(m, c));
    };
    add('s', matV, true);
    add('l', matL, false);
    add('b', this.B, false);
    if (this.w.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.w, 3));
      this.g.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#24272b' })));
    }
    this.fx = {};
    for (const k in this.F) this.g.add((this.fx[k] = puff(this.F[k], PF[k]?.() || {})));
    this.words();
  }
  // 기준점과 앞 방향. 그 안에서는 오른쪽 u, 앞 v로 자리를 잡는다
  at(x, z, a = 0) {
    this.o = [x, z, a, Math.sin(a), Math.cos(a)];
    this.o0 ??= [x, z, a];
    return this;
  }
  p(u, v) {
    const [x, z, , s, c] = this.o;
    return [x + u * c + v * s, z - u * s + v * c];
  }
  y(x, z) {
    return this.A.ground(x, z) - 0.03;
  }
  sub(u, v, r, f) {
    const o = this.o,
      [x, z] = this.p(u, v);
    this.at(x, z, o[2] + r);
    f();
    this.o = o;
  }
  put(f, u = 0, v = 0, r = 0, dy = 0, sc = 1) {
    const [x, z] = this.p(u, v),
      L = [new Geo(), new Geo(), new Geo()],
      y = this.y(x, z) + dy;
    f(...L);
    [this.s, this.l, this.b].forEach((M, i) => into(M, L[i], x, y, z, this.o[2] + r, sc));
    return [x, y, z];
  }
  // 움직이는 덩어리 하나
  part(f, par = this.g) {
    const L = [new Geo(), new Geo(), new Geo()],
      o = new THREE.Group();
    f(...L);
    L.forEach((g, i) => g.p.length && o.add(g.mesh([matV, matL, this.B][i], !i)));
    par.add(o);
    return o;
  }
  man(u, v, r, st, L = {}, dy = 0, sc = 1.62) {
    const [x, z] = this.p(u, v),
      c = new Chara({ ...randLook(this.r), ...L }, sc * (0.96 + this.r() * 0.08));
    c.g.position.set(x, this.A.ground(x, z) + dy, z);
    c.g.rotation.y = this.o[2] + r;
    c.t = this.r() * 9;
    this.g.add(c.g);
    const m = { c, st, a: this.o[2] + r };
    this.C.push(m);
    return m;
  }
  solid(u, v, r) {
    const [x, z] = this.p(u, v);
    this.cir.push([x, z, r]);
  }
  up(k, u, v, h, n, q, j = 0.12) {
    const L = this.F[k] || (this.F[k] = []),
      [x, z] = this.p(u, v),
      y = this.y(x, z) + h;
    if (!this.opt.hi) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) L.push([x + (this.r() - 0.5) * j * 2, y, z + (this.r() - 0.5) * j * 2, ...q]);
  }
  // 내 캐릭터가 들어갈 자리. 장면이 끝나면 (u2,v2)에 서 있다
  you(u, v, r, st, dy = 0, u2 = u, v2 = v) {
    const [x, z] = this.p(u, v),
      q = this.p(u2, v2);
    this.me = { x, z, y: this.A.ground(x, z) + dy, a: this.o[2] + r, st };
    this.outs = [[q[0], q[1], this.o[2] + r]];
  }
  lamp(u, v, h, i = 6, c = '#ffc983', k) {
    const [x, z] = this.p(u, v);
    this.lp.push([x, this.y(x, z) + h, z, i, c, k]);
  }
  // 전구 줄. a, b는 [u,v,높이]
  str(a, b, n, sag = 0.5, c) {
    const W = q => {
      const [x, z] = this.p(q[0], q[1]);
      return [x, this.y(x, z) + q[2], z];
    };
    this.line(W(a), W(b), n, sag, c);
  }
  line(a, b, n, sag = 0.5, c) {
    let P = null;
    const m = n * 2;
    for (let i = 0; i <= m; i++) {
      const t = i / m,
        q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * PI) * sag, lerp(a[2], b[2], t)];
      if (P) this.w.push(...P, ...q);
      P = q;
      if (i % 2)
        this.b.ball(0.078, q[0], q[1] - 0.1, q[2], c || ['#f2b860', '#ffd890', '#eda544'][(i >> 1) % 3], 1, 1, 1, 7);
    }
  }
  word(t, u, v, h, r, w, hh, bg = '#f7f1df', fg = '#1f2a30', f = DH) {
    const [x, z] = this.p(u, v);
    this.X.push({ t, x, y: this.y(x, z) + h, z, r: this.o[2] + r, w, h: hh, bg, fg, f });
  }
  words() {
    const L = this.X;
    if (!L.length) return;
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 128 * Math.ceil(L.length / 2);
    const x = cv.getContext('2d'),
      p = [],
      uv = [];
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    L.forEach((q, i) => {
      const X = (i % 2) * 512,
        Y = (i >> 1) * 128,
        W = Math.min(508, (128 * q.w) / q.h);
      x.fillStyle = q.bg;
      x.fillRect(X, Y, W, 128);
      x.fillStyle = q.fg;
      let fs = 92;
      x.font = `${fs}px ${q.f}`;
      const tw = x.measureText(q.t).width;
      if (tw > W * 0.86) {
        fs *= (W * 0.86) / tw;
        x.font = `${fs}px ${q.f}`;
      }
      x.fillText(q.t, X + W / 2, Y + 68);
      const c = Math.cos(q.r),
        s = Math.sin(q.r);
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        p.push(q.x + ((a * q.w) / 2) * c, q.y + b * q.h, q.z - ((a * q.w) / 2) * s);
        uv.push((X + 2 + ((a + 1) / 2) * (W - 4)) / 1024, 1 - (Y + 2 + (1 - b) * 124) / cv.height);
      }
    });
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.g.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })));
  }
}
export class Night extends Stage {
  constructor(A, opt) {
    super(A, opt, A.D.id.length * 131 + A.D.s.length);
    this.g.visible = false;
    this.g0 = new THREE.Group();
    A.scene.add(this.g0);
    this.on = false;
    this.show = 0;
    this.au = new NSnd(this);
    const N = (this.N = NIGHT[A.D.id]);
    N.b(this);
    this.c = this.o0;
    if (opt.hi) {
      this.at(...this.o0);
      for (const [u, v, h, i, f] of POOL[A.D.id] || []) {
        this.lamp(u, v, h, i, '#ffbd74');
        if (f) this.lp.unshift(this.lp.pop());
      }
    }
    this.bake();
    if (N.fix) A.cir.push(...this.cir);
  }
  open() {
    if (this.on) return;
    this.on = true;
    if (!this.N.fix) this.A.cir.push(...this.cir);
  }
  // 장면 카메라. [처음 자리, 끝 자리, 처음 보는 곳, 끝 보는 곳], 저마다 [u,높이,v]
  cam(t, asp) {
    if (this.N.cf) {
      const [p, l] = this.N.cf(this, t, this.N.T);
      if (asp < 1) p.lerpVectors(l, p.clone().lerp(l, -0.3), 1);
      return [p, l];
    }
    const [a, b, c, d] = this.N.c,
      T = this.N.T || 6,
      e = sstep(0, 1, clamp(t / T, 0, 1)) * 0.5 + clamp(t / T, 0, 1) * 0.5,
      y0 = this.y(this.o0[0], this.o0[1]),
      W = (p, q) => {
        const u = lerp(p[0], q[0], e),
          v = lerp(p[2], q[2], e),
          [x, , z] = this.w0(u, v);
        return V3(x, y0 + lerp(p[1], q[1], e), z);
      };
    const l = W(c, d),
      p = W(a, b);
    if (asp < 1) {
      const k = V3().subVectors(p, l),
        s = lerp(1.45, 1, clamp((asp - 0.45) / 0.55, 0, 1)),
        q = l.clone().addScaledVector(k, s);
      p.lerpVectors(l, q, this.A.clear(l, q));
    }
    return [p, l];
  }
  w0(u, v) {
    const [x, z, a] = this.o0,
      s = Math.sin(a),
      c = Math.cos(a);
    return [x + u * c + v * s, 0, z - u * s + v * c];
  }
  update(dt, f) {
    if (!this.on && !this.N.fix) return;
    if (this.opt.hi) this.B.color.setScalar(this.opt.fx === false ? 1.05 : 2.1);
    const d = Math.hypot(f.x - this.c[0], f.z - this.c[1]),
      n = this.show || d < (this.N.far || 85);
    this.d = d;
    this.lis = [f.x, 0, f.z];
    this.g.visible = !!n;
    // 동네 일을 하는 동안에는 여기 사람들도 무대를 비켜 준다
    {
      const F = this.A.folk,
        j = F.far && !this.show;
      for (const m of this.C) {
        const o = m.c.g.position;
        m.c.g.visible = !(j && (F.mid(o, f) || Math.hypot(o.x - F.sg[0], o.z - F.sg[1]) < F.sr));
      }
    }
    // 소리는 내 자리에 가까울수록 크게
    if (this.on) {
      const L = this.outs || [this.c],
        q = this.show ? 0 : Math.min(...L.map(o => Math.hypot(f.x - o[0], f.z - o[1])));
      this.au.tick(dt, this.show ? 1 : this.mute ? 0 : clamp(1 - (q - 2) / (this.N.hr || 26), 0, 1) ** 1.6);
    }
    if (!n) return;
    this.t += dt;
    if (this.show) this.show += dt;
    for (const m of this.C) m.c.anim(dt, m.st, m.v || 0);
    for (const q of this.T) q(dt, this.t, this.show);
  }
}
let nt;
const note = () => {
  if (nt) return nt;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.beginPath();
  x.ellipse(22, 48, 11, 8, -0.4, 0, 7);
  x.ellipse(47, 42, 11, 8, -0.4, 0, 7);
  x.fill();
  x.fillRect(28, 12, 5, 36);
  x.fillRect(53, 6, 5, 36);
  x.beginPath();
  x.moveTo(28, 12);
  x.lineTo(58, 6);
  x.lineTo(58, 16);
  x.lineTo(28, 22);
  x.fill();
  return (nt = new THREE.CanvasTexture(c));
};
const PF = {
  steam: () => ({ c: '#ffe9cf', o: 0.34 }),
  smoke: () => ({ c: '#e8dccb', o: 0.2 }),
  note: () => ({ c: '#ffd98a', o: 0.95, map: note() }),
  pop: () => ({ c: '#fff6e4', o: 0.6 }),
};
// 되풀이해서 쓰는 물건들
const pole = (E, u, v, h, c = '#4a4d50') => {
  E.put(s => s.cyl(0.045, h, 0, 0, 0, c, 8).cyl(0.16, 0.06, 0, 0, 0, '#2f3336', 10), u, v);
};
const cart = (E, u, v, r, k, c = '#c8352b', N = 2) =>
  E.sub(u, v, r, () => {
    const w = 2;
    E.put((s, l, b) => {
      s.rb(w, 0.72, 0.86, 0.04, 0, 0.54, 0, '#efebe1')
        .box(w + 0.02, 0.09, 0.88, 0, 0.72, 0, c)
        .box(w + 0.12, 0.05, 1, 0, 0.9, 0, '#c9cfce')
        .box(w - 0.1, 0.08, 0.8, 0, 0.1, 0, '#8b9397');
      for (let i = 0; i < 3; i++)
        s.box(0.57, 0.38, 0.014, -0.64 + i * 0.64, 0.25, 0.434, '#e0dbcd').box(
          0.12,
          0.025,
          0.02,
          -0.64 + i * 0.64,
          0.56,
          0.446,
          '#8b9397',
        );
      for (const q of S2)
        for (const d of S2)
          s.cyl(0.09, 0.07, q * 0.8, 0.055, d * 0.32, '#2b2d2f', 10, 0.09, 0, PI / 2).box(
            0.05,
            1.28,
            0.05,
            q * (w / 2 - 0.04),
            0.94,
            d * 0.4,
            '#e4e7e4',
          );
      l.box(w + 0.16, 0.46, 1.1, 0, 2.2, 0, c)
        .box(w + 0.22, 0.05, 1.16, 0, 2.66, 0, '#f6eeda')
        .box(w + 0.22, 0.045, 1.16, 0, 2.165, 0, '#f6eeda');
      b.box(w - 0.3, 0.03, 0.12, 0, 2.13, 0.28, '#ffe6b4').box(w - 0.3, 0.03, 0.12, 0, 2.13, -0.2, '#ffe6b4');
      FOOD[k](s, l, b);
    });
    E.word(k, 0, 0.556, 2.24, 0, 1.7, 0.38, c, '#fff6dd', JH);
    E.word(k, 0, -0.556, 2.24, PI, 1.7, 0.38, c, '#fff6dd', JH);
    E.man(-0.1, -0.9, 0, 'cook', VEND(E.r));
    if (k != '주스') E.up('steam', -0.1, 0, 1.1, 9, [1.1, 0.4, 0.55, 0.34], 0.3);
    const st = ['idle', 'eat', 'wave', 'idle'];
    for (let i = 0; i < N; i++)
      E.man(
        (i - (N - 1) / 2) * 0.95 + (E.r() - 0.5) * 0.3,
        1.35 + E.r() * 0.35,
        PI + (E.r() - 0.5) * 0.6,
        st[(E.C.length + i) % 4],
      );
    E.solid(-0.5, 0, 0.72);
    E.solid(0.5, 0, 0.72);
  });
const slamp = (E, u, v, r, h = 4.3) =>
  E.sub(u, v, r, () => {
    E.put((s, l, b) => {
      s.cyl(0.07, h, 0, 0, 0, '#5d666b', 8, 0.05)
        .cyl(0.15, 0.12, 0, 0, 0, '#4a5257', 10)
        .bar(V3(0, h - 0.12, 0), V3(0, h + 0.12, 1.05), 0.06, '#5d666b')
        .cyl(0.3, 0.16, 0, h + 0.02, 1.1, '#3f474c', 14, 0.12);
      b.ball(0.17, 0, h - 0.02, 1.1, '#ffdf9e', 1.25, 0.6, 1.25, 12);
    });
  });
const crowd = (E, n, R, a0, a1, sts) => {
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, (i + 0.5) / n) + (E.r() - 0.5) * 0.1,
      d = R + (i % 2) * 0.75 + E.r() * 0.3;
    E.man(Math.sin(a) * d, Math.cos(a) * d, a + PI + (E.r() - 0.5) * 0.3, sts[i % sts.length]);
  }
};
const lantern = (E, p) => {
  E.l
    .cyl(0.13, 0.05, p[0], p[1] - 0.1, p[2], '#2c2622', 10)
    .cyl(0.15, 0.19, p[0], p[1] - 0.29, p[2], '#d23a2e', 12)
    .cyl(0.15, 0.15, p[0], p[1] - 0.44, p[2], '#2b57a5', 12)
    .cyl(0.11, 0.04, p[0], p[1] - 0.48, p[2], '#2c2622', 10);
  E.b.ball(0.085, p[0], p[1] - 0.51, p[2], '#e9a24c', 0.6, 1, 1, 7);
  E.w.push(p[0], p[1] + 0.02, p[2], p[0], p[1] - 0.06, p[2]);
};
const parasol = (l, s, x, z, h, r, c, d) => {
  s.cyl(0.03, h + 0.1, x, 0, z, '#d8d3c6', 7).cyl(0.22, 0.09, x, 0, z, '#6d7175', 12);
  const T = V3(x, h + 0.42, z);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283,
      b = a + 0.6283,
      A = V3(x + Math.cos(a) * r, h, z + Math.sin(a) * r),
      B = V3(x + Math.cos(b) * r, h, z + Math.sin(b) * r),
      q = i % 2 ? c : d;
    l.tri(T, A, B, q);
    const A1 = A.clone(),
      B1 = B.clone();
    A1.y -= 0.15;
    B1.y -= 0.15;
    l.tri(A, A1, B, q).tri(A1, B1, B, q);
  }
};
// 대게. 다리는 따로 움직인다
const crab = (s, k = 1, c = '#d9482b', d = '#b8361d') => {
  s.ball(0.62 * k, 0, 0, 0, c, 0.42, 1.15, 0.86, 16).ball(
    0.5 * k,
    0,
    0.1 * k,
    -0.06 * k,
    '#e96a45',
    0.32,
    1.1,
    0.9,
    14,
  );
  for (const q of S2)
    s.cyl(0.03 * k, 0.16 * k, q * 0.2 * k, 0.16 * k, 0.44 * k, d, 6)
      .ball(0.07 * k, q * 0.2 * k, 0.36 * k, 0.44 * k, '#1c1a19', 1, 1, 1, 8)
      .ball(0.022 * k, q * 0.22 * k, 0.39 * k, 0.5 * k, '#fff', 1, 1, 1, 6);
};
const leg = (s, k, c = '#d9482b', d = '#b8361d') => {
  const a = V3(0, 0, 0),
    b = V3(0.62 * k, 0.34 * k, 0),
    e = V3(1.02 * k, -0.42 * k, 0.05 * k);
  s.bar(a, b, 0.105 * k, c)
    .bar(b, e, 0.075 * k, d)
    .ball(0.075 * k, b.x, b.y, b.z, c, 1, 1, 1, 7);
};
const claw = (s, k, c = '#d9482b') => {
  const a = V3(0, 0, 0),
    b = V3(0.5 * k, 0.12 * k, 0.42 * k);
  s.bar(a, b, 0.13 * k, c)
    .ball(0.24 * k, b.x + 0.16 * k, b.y + 0.1 * k, b.z + 0.2 * k, c, 0.8, 1.1, 1, 10)
    .cone(0.1 * k, 0.42 * k, b.x + 0.06 * k, b.y + 0.16 * k, b.z + 0.36 * k, '#ea6c46', 8, 0, 1)
    .cone(0.075 * k, 0.34 * k, b.x + 0.3 * k, b.y + 0.1 * k, b.z + 0.34 * k, '#ea6c46', 8, 0, 1.1);
};
const drum = (s, b, r, w, lit) => {
  for (const q of S2) {
    s.cyl(r, 0.09, 0, -0.045, (q * w) / 2, '#9b8462', 30, r, 0, PI / 2).cyl(
      r * 0.95,
      0.012,
      0,
      -0.006,
      q * (w / 2 + 0.047),
      '#b09a76',
      30,
      r * 0.95,
      0,
      PI / 2,
    );
    for (let i = -3; i < 4; i++) {
      const y = i * r * 0.27,
        l = Math.sqrt(Math.max(0.05, 0.86 * r * r - y * y)) * 2;
      s.box(l, 0.018, 0.012, 0, y, q * (w / 2 + 0.055), '#6f5334');
    }
    for (let i = 0; i < 6; i++)
      s.cyl(
        0.045,
        0.02,
        Math.cos(i * 1.047) * r * 0.66,
        Math.sin(i * 1.047) * r * 0.66 - 0.01,
        q * (w / 2 + 0.06),
        '#4a4f52',
        8,
        0.045,
        0,
        PI / 2,
      );
    s.cyl(r * 0.15, 0.03, 0, -0.015, q * (w / 2 + 0.06), '#2a2d30', 14, r * 0.15, 0, PI / 2);
  }
  s.cyl(r * 0.5, w, 0, -w / 2, 0, '#5a4128', 18, r * 0.5, 0, PI / 2);
  const n = Math.round(w / 0.075);
  for (let i = 0; i < n; i++)
    (lit ? b : s).tor(
      r * (0.62 + 0.05 * (i % 2)),
      0.03,
      0,
      0,
      -w / 2 + ((i + 0.5) * w) / n,
      lit ? ['#f0a63c', '#ffcb70', '#e98f2c'][i % 3] : '#9aa3a8',
    );
};
const seat = (s, x, z, c = '#c8452f') => {
  s.cyl(0.2, 0.05, x, 0.38, z, c, 14, 0.19);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.785;
    s.cyl(0.018, 0.4, x + Math.cos(a) * 0.14, 0, z + Math.sin(a) * 0.14, '#3a3f43', 5, 0.018);
  }
};
// 뱃머리
export const bow = (g, w, h0, h1, z0, z1, c) => {
  const A = V3(-w / 2, h0, z0),
    B = V3(w / 2, h0, z0),
    C = V3(w / 2, h1, z0),
    D = V3(-w / 2, h1, z0),
    E = V3(0, h0, lerp(z0, z1, 0.72)),
    F = V3(0, h1 + (h1 - h0) * 0.22, z1);
  g.tri(A, D, F, c).tri(A, F, E, c).tri(B, F, C, c).tri(B, E, F, c).tri(D, C, F, c);
};
const sign2 = (E, t, u, v, h, r, w, hh, bg, fg, f) => {
  E.word(t, u, v, h, r, w, hh, bg, fg, f);
  E.word(t, u, v, h, r + PI, w, hh, bg, fg, f);
};
// 장면이 설 자리. 이 안에는 전봇대와 유리 지붕 기둥을 세우지 않는다 [x,z,반지름,지붕: 0 그대로, 1 걷는다, 2 기둥만 뺀다]
export const CLR = {
  gupo: [-14, 42, 8.2, 2],
  dongnae: [-34.5, -45, 9.8, 1],
  jeonpo: [13, 37, 8, 0],
  pnu: [-77, -1, 7, 0],
  bupyeong: [0.2, 79, 16, 0],
  sasipgyedan: [1, -34.9, 7, 0],
  gamcheon: [40, 86, 20, 0],
};
// 지도에는 엘리베이터가 들어서기 전 집 모양이 남아 있어서, 레일이 지나는 만큼 뒤로 물린다. 그 벽에 있던 가게는 계단 건너편으로 옮긴다
export const FIX = {
  ibagu(D) {
    D.spawn = [51, -74.15];
    D.sd = [-1, 0];
    for (const [, p] of D.b) {
      let z = 0;
      for (let i = 1; i < p.length; i += 2) z += (p[i] * 2) / p.length;
      if (z > -76 || z < -90) continue;
      for (let i = 0; i < p.length; i += 2) if (p[i] > -14 && p[i] < 48 && p[i + 1] > -78.7) p[i + 1] = -78.7;
    }
    for (const s of D.s)
      if (s[1] < -75 && s[1] > -78 && s[0] > 0 && s[0] < 40) {
        s[0] = 27.7;
        s[1] = -72.02;
        s[2] = PI;
      }
  },
};
// 장면 앞쪽 바닥에 고이는 따뜻한 불빛 [u,v,높이,세기]
const POOL = {
  jeonpo: [
    [-1.4, 3, 2.4, 9],
    [2.3, 3.4, 2.3, 9],
  ],
  gamcheon: [
    [-3.2, -9.4, 2.8, 17],
    [-4.3, -17.2, 2.8, 19],
    [-1.6, -4.6, 2.6, 11],
  ],
  gupo: [
    [-1.2, 4.4, 2.2, 12, 1],
    [1.5, 1.4, 2.2, 11, 1],
    [0.2, -3.2, 2.3, 9, 1],
  ],
  dongnae: [
    [0, 3.8, 3, 9],
    [4, -2, 3, 7],
    [-4, -2, 3, 7],
  ],
  pnu: [
    [0.2, 3.9, 2.3, 14],
    [-3.4, 2.6, 2.3, 10],
    [3.5, 2.6, 2.3, 10],
  ],
  gijang: [
    [-0.4, 4.2, 2.4, 9],
    [3.4, 3.6, 2.4, 7],
  ],
  sasipgyedan: [
    [0.9, 6.2, 2.3, 8],
    [-0.6, 2.6, 2.2, 8],
  ],
  huinnyeoul: [
    [-0.6, -1.6, 2.4, 8],
    [2.2, -2.8, 2.4, 7],
  ],
  haeridan: [
    [0.6, 3.6, 2.6, 9],
    [-3.4, 4.4, 2.4, 7],
  ],
};
// 골목마다 하나씩. b는 짓는 일, c는 카메라, n·d는 자막, l은 가까이 갔을 때 할 수 있는 일
export const NIGHT = {
  bupyeong: {
    n: '깡통야시장',
    d: '2013년 10월에 문을 연 국내 첫 상설 야시장이에요. 해가 지면 시장 길에 매대가 줄을 서요.',
    l: '야시장 둘러보기',
    e: 'eat',
    s: 'sizzle',
    T: 6.4,
    c: [
      [2.8, 2.9, -19.8],
      [2.5, 2.3, -12.7],
      [-0.5, 1.25, -7.3],
      [-0.4, 1.35, -1.3],
    ],
    // 유리 지붕 기둥은 왼쪽 u=-1.07, 오른쪽 5.03에 v=-3.73부터 4씩 선다. 매대는 기둥 사이에 놓고, 행인이 다니는 가운데(1.2~2.8)는 비운다
    b(E) {
      E.at(0.2, 88, Math.atan2(-13.3, 263.3));
      const K = ['어묵', '꼬치', '호떡', '떡볶이', '튀김', '주스', '꼬치', '어묵'],
        C = ['#c8352b', '#e0961f', '#c8352b', '#d4502a', '#c8352b', '#2f8a63', '#e0961f', '#c8352b'];
      [-13.73, -9.73, -5.73, 6.27, 10.27, 14.27, 18.27, 22.27].forEach((v, i) => {
        const w = i > 3 && i < 7,
          q = i % 2 && !w;
        /* v 9~19는 벽이 가까워서 손님이 모두 길 쪽에 선다 */ cart(
          E,
          w ? 0.08 : q ? 0.35 : -0.35,
          v,
          q ? -PI / 2 : PI / 2,
          K[i],
          C[i],
          i < 2 ? 0 : E.opt.hi ? 2 : 1,
        );
      });
      E.man(-0.45, -15.4, 0.12, 'eat');
      for (const v of [-11.73, -7.73, 8.27, 12.27]) E.str([-1.07, v, 4.95], [5.03, v, 4.95], 7, 0.32);
      for (const q of [
        [-1.07, 5.03],
        [5.03, -1.07],
      ])
        E.str([q[0], -3.73, 4.6], [q[1], 4.27, 4.6], 10, 0.5);
      E.lamp(1.7, -13.5, 2.1, 11, '#ffbd74');
      E.lamp(1.6, -8.7, 2.1, 12, '#ffbd74');
      E.lamp(-1.5, -9.9, 2, 8);
      E.lamp(1.2, -2.9, 2.4, 10, '#ffbd74');
      E.lamp(0, 8.3, 2, 8);
      E.lamp(0, 13, 2, 7);
      // 매대 옆을 오가는 사람들. 끝까지 가면 돌아온다
      if (E.opt.hi)
        for (const [u, a, b, sp, ph] of [
          [2.3, -6.9, 15, 0.92, 0],
          [3, -7.2, 15, 0.92, 0],
          [3.65, 13, -5, 0.8, 4],
          [4.35, 12.6, -3.4, 0.98, 7],
          [-2.4, -6, 7.6, 0.86, 3],
        ]) {
          const m = E.man(u, a, 0, 'move'),
            L = Math.abs(b - a),
            q = Math.sign(b - a);
          m.v = sp * 0.3;
          E.T.push((dt, t) => {
            const k = ((t + ph) * sp) % (2 * L),
              f = k < L,
              v = f ? a + q * k : b - q * (k - L),
              [x, z] = E.p(u, v);
            m.c.g.position.set(x, E.A.ground(x, z), z);
            m.c.g.rotation.y = E.o0[2] + (q * (f ? 1 : -1) > 0 ? 0 : PI);
          });
        }
      sign2(E, '깡통야시장', 1.98, -3.73, 3.3, PI, 3.8, 0.8, '#b5382c', '#fff2d0', BH);
      E.put(
        s => s.box(6.1, 0.06, 0.08, 0, 4.12, 0, '#2f3336').box(6.1, 0.06, 0.08, 0, 3.24, 0, '#2f3336'),
        1.98,
        -3.73,
      );
      E.you(-1.04, -9.95, PI / 2 - 0.2, 'eat');
      E.man(-1.15, -8.9, PI / 2 + 0.15, 'wave');
    },
  },
  gupo: {
    n: '국수 말리던 시장',
    d: '1960년대와 70년대에는 이 둘레에 국수 공장이 스무 곳 남짓 있었어요. 골목마다 국수를 널어 말렸대요.',
    l: '국수 구경하기',
    e: 'wave',
    s: 'pop',
    T: 6.6,
    c: [
      [2.6, 1.95, 9.4],
      [0.7, 1.75, 5.6],
      [0.5, 1.35, -2],
      [0.2, 1.3, -4.6],
    ],
    b(E) {
      E.at(-14, 42, -0.35);
      const H = [],
        g = new Geo(),
        rib = (x, z, y, dx, dz, len, c) => {
          const n = 5,
            w = 0.019;
          for (let i = 0; i < n; i++) {
            const a = i / n,
              b = (i + 1) / n;
            for (const [s, t] of [
              [-1, a],
              [1, a],
              [-1, b],
              [1, a],
              [1, b],
              [-1, b],
            ]) {
              g.p.push(x + dx * w * s, y - t * len, z + dz * w * s);
              g.n.push(-dz, 0, dx);
              g.c.push(c.r, c.g, c.b);
              H.push(t);
            }
          }
        },
        cs = ['#f7eed8', '#eadcb8', '#fdf8ea'].map(c => new THREE.Color(c));
      // 국수 건조대. 길 한쪽에 나란히 세운다
      for (const [u, v, r] of [
        [4.5, 3.7, PI / 2 + 0.1],
        [4.75, -0.1, PI / 2],
        [4.5, -3.9, PI / 2 - 0.12],
      ])
        E.sub(u, v, r, () => {
          const [x0, y0, z0] = E.put(s => {
              for (const q of S2)
                s.cyl(0.045, 2.42, q * 1.62, 0, -0.3, '#8b6a43', 7, 0.04, 0, 0.12).cyl(
                  0.045,
                  2.42,
                  q * 1.62,
                  0,
                  0.3,
                  '#8b6a43',
                  7,
                  0.04,
                  0,
                  -0.12,
                );
              s.box(3.4, 0.05, 0.05, 0, 0.35, 0, '#8b6a43');
              for (const o of [-0.17, 0.17]) s.cyl(0.03, 3.5, 0, 0.55, o, '#a5814f', 7, 0.03, 0, 0, PI / 2);
            }),
            dx = Math.cos(E.o[2]),
            dz = -Math.sin(E.o[2]);
          for (let k = 0; k < 3; k++)
            for (let i = 0; i < 40; i++) {
              const f = -1.52 + (i * 3.04) / 39,
                o = (k - 1) * 0.15,
                x = x0 + dx * f - dz * o,
                z = z0 + dz * f + dx * o;
              rib(x, z, y0 + 2.28, dx, dz, 1.55 + 0.1 * Math.sin(i * 1.7 + k), cs[(i + k) % 3]);
            }
          E.solid(-1, 0, 0.45);
          E.solid(0, 0, 0.45);
          E.solid(1, 0, 0.45);
          E.lamp(0, -0.9, 1.7, 4.4);
        });
      const G = g.geo();
      G.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1));
      const m = new THREE.Mesh(G, matW);
      m.castShadow = true;
      E.g.add(m);
      E.man(3.4, 1.9, PI / 2, 'cook', { ...VEND(E.r), hair: 1, hairC: 4 });
      E.you(3.1, -0.75, PI / 2 - 0.25, 'cook');
      sign2(E, '구포국수', 3.6, -5.9, 2.7, 0.25, 2.1, 0.5, '#f6efdc', '#27323a', BH);
      E.put(
        s => {
          for (const q of S2) s.box(0.07, 3.2, 0.07, q * 1.02, 0, -0.04, '#6b4d2d');
          s.box(2.2, 0.06, 0.06, 0, 3.2, -0.04, '#6b4d2d');
        },
        3.6,
        -5.9,
        0.25,
      );
      // 장날 파라솔
      const P = [
        [-4.1, 3.9, '#c8392d', '#f4ead2', 1.45],
        [-4.7, -0.2, '#2b62a0', '#f4ead2', 1.5],
        [-3.9, -4.3, '#e0a02c', '#c8392d', 1.2],
        [0.5, -7.4, '#3f8a57', '#f4ead2', 0.1],
      ];
      P.forEach(([u, v, c, d, r], i) =>
        E.sub(u, v, r, () => {
          E.put((s, l, b) => {
            parasol(l, s, 0, 0, 2.3, 1.75, c, d);
            b.ball(0.07, 0.12, 1.98, 0.1, '#f7c878', 1, 1, 1, 8);
            for (let k = 0; k < 8; k++) {
              const x = -0.9 + (k % 4) * 0.56,
                z = 0.42 + ((k / 4) | 0) * 0.52,
                q = ['#d8412f', '#e8a02e', '#6ea04a', '#efe6cf', '#7a4f8a', '#e6c14a'][(k + i * 2) % 6];
              s.cyl(0.24, 0.12, x, 0, z, '#b9603c', 14, 0.27);
              for (let j = 0; j < 6; j++)
                s.ball(
                  0.078,
                  x + Math.cos(j * 1.05) * 0.115,
                  0.17 + (j == 5 ? 0.07 : 0),
                  z + Math.sin(j * 1.05) * 0.115,
                  q,
                  1,
                  1,
                  1,
                  6,
                );
            }
            for (let k = 0; k < 5; k++)
              s.cyl(0.02, 0.62, 1.2 + k * 0.05, 0.06, 0.5, '#f4f6ea', 5, 0.02, 0, 1.35).cyl(
                0.028,
                0.4,
                1.2 + k * 0.05,
                0.12,
                0.98,
                '#4c9350',
                5,
                0.01,
                0,
                1.35,
              );
            seat(s, -0.1, -0.45, '#4d6f9a');
          });
          E.man(-0.1, -0.42, 0, 'sit', { ...VEND(E.r), hair: [1, 3, 5][i % 3], hairC: i % 2 ? 4 : 1 }, -0.12);
          if (i != 0 && (E.opt.hi || i == 1)) E.man(0.35 - 0.5 * (i % 2), 1.9, PI + 0.2, i % 2 ? 'idle' : 'wave');
          if (i < 3) E.lamp(0, 0.5, 1.8, 5);
          E.solid(0, 0.1, 1);
        }),
      );
      // 뻥튀기
      E.sub(-1.1, -2, 0.55, () => {
        const o = E.put((s, l, b) => {
          s.cyl(0.3, 0.75, 0, 0.5, 0, '#2b2d30', 18, 0.3, 0, 0, PI / 2)
            .cyl(0.31, 0.05, -0.38, 0.85, 0, '#6b7175', 18, 0.31, 0, 0, PI / 2)
            .cyl(0.05, 0.5, 0.5, 0.63, 0, '#6b7175', 8, 0.05, 0, 0, PI / 2);
          for (const q of S2)
            s.box(0.05, 0.95, 0.05, q * 0.4, 0, 0.2, '#7a5f40', 0, 0.2).box(
              0.05,
              0.95,
              0.05,
              q * 0.4,
              0,
              -0.2,
              '#7a5f40',
              0,
              -0.2,
            );
          for (let i = 0; i < 5; i++)
            b.cone(0.06, 0.2 + (i % 2) * 0.08, -0.2 + i * 0.1, 0.2, 0, i % 2 ? '#e2701c' : '#f0a83a', 6);
          s.rb(0.7, 0.05, 0.5, 0.02, 0, 0.13, 0, '#3a3d40');
        });
        E.man(1, 0.1, -1.45, 'cook', VEND(E.r));
        for (let i = 0; i < 30; i++)
          (E.F.pop || (E.F.pop = [])).push([o[0], o[1] + 0.95, o[2], 1.7 + E.r() * 1.5, 1.6 + E.r() * 1.5, 0.1, 0.5]);
        E.solid(0, 0, 0.7);
        let n = 3.1;
        E.T.push((dt, t, sh) => {
          const m = E.fx.pop;
          if (!m) return;
          if (sh && !E.sh0) {
            n = t + 3.1;
          }
          E.sh0 = sh;
          if (t > n) {
            E.pop = n;
            n = t + 15;
          }
          const q = t - (E.pop ?? -9);
          m.visible = q < 2;
          m.material.uniforms.uO.value = 0.95 * Math.max(0, 1 - q / 2);
        });
      });
      const Q = [
        [-6.4, 6.4],
        [-6.8, -6.6],
        [5.6, 6.2],
        [5.5, -7],
      ];
      for (const q of Q) pole(E, ...q, 3.8);
      for (const [a, b] of [
        [0, 2],
        [1, 3],
        [0, 3],
        [1, 2],
      ])
        E.str([...Q[a], 3.7], [...Q[b], 3.7], 10, 0.6);
    },
  },
  gijang: {
    n: '대게 찜통',
    d: '대게를 팔던 좌판이 하나둘 식당이 되면서 골목이 생겼대요. 겨울밤이면 찜통마다 하얀 김이 올라요.',
    l: '찜통 앞에 서 보기',
    e: 'eat',
    s: 'steam',
    T: 6.2,
    c: [
      [-5.8, 1.9, 8.6],
      [-1.9, 1.75, 6.4],
      [-0.2, 2.35, -0.6],
      [0.3, 2.25, -0.8],
    ],
    b(E) {
      E.at(58, -17.4, -0.12);
      const Q = (s, b, x, n) => {
        for (let k = 0; k < n; k++) {
          s.cyl(0.5, 0.3, x, 0.98 + k * 0.31, 0, '#c5cccd', 22).cyl(0.515, 0.03, x, 1.26 + k * 0.31, 0, '#8f999c', 22);
          for (const q of S2) s.box(0.08, 0.05, 0.05, x + q * 0.54, 1.1 + k * 0.31, 0, '#6b7376');
        }
        s.cyl(0.52, 0.05, x, 0.98 + n * 0.31, 0, '#dfe4e3', 22, 0.4).ball(
          0.07,
          x,
          1.08 + n * 0.31,
          0,
          '#2b2d2f',
          1,
          1,
          1,
          8,
        );
      };
      E.put(
        (s, l, b) => {
          for (const u of [-3.1, 0, 3.1]) {
            s.rb(2.5, 0.1, 1.15, 0.02, u, 0.93, 0, '#b3bbbc').rb(2.4, 0.86, 1, 0.02, u, 0.44, 0, '#7f898c');
            for (const q of S2)
              for (let i = 0; i < 5; i++)
                b.cone(
                  0.045,
                  0.13,
                  u + q * 0.58 + Math.cos(i * 1.26) * 0.2,
                  0.8,
                  0.53 + Math.sin(i * 1.26) * 0.02,
                  '#3f7fe0',
                  5,
                );
          }
          [
            [-3.68, 3],
            [-2.52, 4],
            [-0.58, 4],
            [0.58, 3],
            [2.52, 3],
            [3.68, 4],
          ].forEach(q => Q(s, b, ...q));
        },
        0,
        0,
      );
      for (const u of [-3.68, -2.52, -0.58, 0.58, 2.52, 3.68]) {
        const m = Math.abs(u) < 1;
        E.up('steam', u, 0, 2.1, m ? 9 : 15, [m ? 1.15 : 3.1, m ? 0.5 : 0.8, m ? 0.8 : 1.3, 0.27], 0.34);
      }
      // 움직이는 대게 간판
      const [x, z] = E.p(0, -1.7),
        y = E.y(x, z);
      E.put(
        (s, l, b) => {
          for (const q of S2) s.box(0.2, 4.3, 0.2, q * 4.7, 0, 0, '#7b3b2a');
          s.box(9.7, 0.2, 0.26, 0, 4.16, 0, '#7b3b2a').box(9.7, 0.16, 0.22, 0, 2.95, 0, '#7b3b2a');
          l.box(9.1, 1.05, 0.1, 0, 3.11, 0, '#a92f25');
          for (let i = 0; i < 19; i++)
            b.ball(0.055, -4.5 + i * 0.5, 4.3, 0.16, '#f3bd62', 1, 1, 1, 6).ball(
              0.055,
              -4.5 + i * 0.5,
              2.9,
              0.16,
              '#f3bd62',
              1,
              1,
              1,
              6,
            );
        },
        0,
        -1.7,
      );
      E.word('기장 대게 찜', 0, -1.64, 3.14, 0, 5.4, 0.98, '#a92f25', '#fff0c8', BH);
      const K = E.part((s, l) => crab(l, 1.5));
      K.position.set(x, y + 5.45, z);
      K.rotation.set(0.62, E.o[2], 0, 'YXZ');
      K.children.forEach(o => (o.castShadow = true));
      const J = [];
      for (const q of S2) {
        for (let i = 0; i < 4; i++) {
          const h = new THREE.Group();
          h.position.set(q * 0.56 * 1.5, -0.02, (0.2 - i * 0.26) * 1.5);
          h.scale.x = q;
          K.add(h);
          const p = E.part((s, l) => leg(l, 1.45), h);
          J.push([h, i, q]);
        }
        const h = new THREE.Group();
        h.position.set(q * 0.5 * 1.5, 0.02, 0.38 * 1.5);
        h.scale.x = q;
        K.add(h);
        E.part((s, l) => claw(l, 1.5), h);
        J.push([h, 9, q]);
      }
      E.T.push((dt, t) => {
        for (const [h, i, q] of J) {
          if (i == 9) {
            h.rotation.set(Math.sin(t * 1.5 + q) * 0.14 - 0.1, q * Math.sin(t * 1.5 + q) * 0.22, 0);
            continue;
          }
          h.rotation.z = q * Math.sin(t * 2.4 + i * 1.1 + (q > 0 ? 0 : 1.6)) * 0.19;
          h.rotation.y = q * ((i - 1.5) * 0.22 + Math.sin(t * 2.4 + i * 1.1) * 0.07);
        }
        K.position.y = y + 5.45 + Math.sin(t * 1.2) * 0.05;
      });
      // 수족관과 찐 대게 상
      for (const q of S2)
        E.sub(q * 5.9, 0.5, -q * 0.45, () => {
          E.put((s, l, b) => {
            s.box(1.7, 0.5, 0.9, 0, 0, 0, '#5c666a').box(1.76, 0.05, 0.96, 0, 1.32, 0, '#3b4347');
            for (const a of S2) for (const c of S2) s.box(0.05, 0.85, 0.05, a * 0.85, 0.5, c * 0.45, '#3b4347');
            l.box(1.66, 0.76, 0.02, 0, 0.52, -0.42, '#1f6f9c').box(1.66, 0.02, 0.86, 0, 0.52, 0, '#2f86ad');
            b.box(1.5, 0.03, 0.05, 0, 1.26, 0.3, '#6cc4e8');
            for (let i = 0; i < 4; i++) {
              const c = new Geo();
              crab(c, 0.24, '#c0502f', '#8f3a22');
              for (const w of S2)
                for (let k = 0; k < 3; k++)
                  c.bar(V3(w * 0.12, 0, 0.05 - k * 0.07), V3(w * 0.32, -0.05, 0.08 - k * 0.1), 0.025, '#a8442a');
              into(s, c, -0.6 + i * 0.4, 0.62 + (i % 2) * 0.08, 0.05 - (i % 2) * 0.2, i * 1.1);
            }
          });
          const w = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.74, 0.86), glass('#2c7fae', 0.28)),
            [a, c] = E.p(0, 0);
          w.position.set(a, E.y(a, c) + 0.9, c);
          w.rotation.y = E.o[2];
          E.g.add(w);
          E.solid(0, 0, 0.95);
        });
      E.sub(1.2, 3, -0.72, () => {
        E.put((s, l, b) => {
          s.cyl(0.62, 0.05, 0, 0.7, 0, '#d9dcd9', 20).cyl(0.05, 0.7, 0, 0, 0, '#7a8285', 8);
          for (const [a, c] of [
            [-0.95, 0.1],
            [0.95, 0.1],
            [0, -0.98],
          ])
            seat(s, a, c);
          const c = new Geo();
          crab(c, 0.34);
          for (const w of S2)
            for (let k = 0; k < 4; k++)
              c.bar(V3(w * 0.18, 0.02, 0.08 - k * 0.09), V3(w * 0.52, -0.02, 0.16 - k * 0.16), 0.035, '#d9482b');
          into(s, c, 0, 0.86, 0, 0.4);
        });
        E.man(-0.93, 0.1, PI / 2, 'sit', {}, -0.06);
        E.man(0.93, 0.1, -PI / 2, 'sit', {}, -0.06);
        E.you(0, -0.96, 0, 'siteat', -0.06, 0, -1.75);
        E.solid(0, 0, 0.7);
      });
      E.man(-3, -0.95, 0, 'cook', VEND(E.r));
      E.man(0, -0.95, 0, 'wave', VEND(E.r));
      E.man(3.1, -0.95, 0, 'cook', VEND(E.r));
      for (const [u, v, s] of [
        [-3.6, 1.7, 'wave'],
        [-2.6, 1.8, 'idle'],
        [-0.6, 1.6, 'photo'],
        [3.4, 1.9, 'idle'],
      ])
        E.man(u, v, PI + (E.r() - 0.5) * 0.4, s);
      for (const u of [-3.1, 0, 3.1]) {
        E.solid(u - 0.7, 0, 0.6);
        E.solid(u + 0.7, 0, 0.6);
      }
      E.lamp(-3, 0.9, 2.5, 7, '#ffb984');
      E.lamp(3, 0.9, 2.5, 7, '#ffb984');
      E.lamp(0, 1.4, 3, 6, '#ff9a72');
      E.lamp(5.9, 1.2, 1.3, 3, '#69c3ff');
    },
  },
  dongnae: {
    n: '동래학춤',
    d: '검은 갓은 학의 머리, 흰 도포는 학의 날개예요. 1972년에 부산시 무형유산이 됐어요.',
    l: '같이 춤추기',
    e: 'crane',
    s: 'janggu',
    T: 7,
    c: [
      [4.6, 2.3, 7.6],
      [-1.7, 1.55, 6.5],
      [0.1, 1.3, 0],
      [0, 1.4, -0.5],
    ],
    b(E) {
      E.at(-34.5, -45, 0.75);
      {
        const n = 46,
          m = 14,
          P = (i, j) => {
            const a = (j / n) * PI * 2,
              d = (i / m) * 4.75,
              [x, z] = E.p(Math.sin(a) * d, Math.cos(a) * d);
            return V3(x, E.A.T(x, z) + 0.085, z);
          };
        for (let i = 0; i < m; i++)
          for (let j = 0; j < n; j++) {
            const c = i == m - 1 ? '#6e5a3c' : i % 2 ? '#94805c' : '#857250',
              a = P(i, j),
              b = P(i + 1, j),
              d = P(i + 1, j + 1),
              e = P(i, j + 1);
            E.s.tri(a, b, d, c);
            if (i) E.s.tri(a, d, e, c);
          }
      }
      const D = [];
      for (let i = 0; i < 5; i++)
        D.push(
          E.man(
            0,
            0,
            0,
            'crane',
            {
              skin: i % 3,
              hair: 0,
              hairC: i == 1 ? 4 : 0,
              top: 4,
              topC: 1,
              bot: 0,
              botC: 5,
              item: gi('dongnae'),
              robe: 1,
            },
            0,
            1.7,
          ),
        );
      E.T.push((dt, t) => {
        D.forEach((m, i) => {
          const a = t * 0.2 + i * 1.2566,
            r = 2.85 + Math.sin(t * 0.42) * 0.45,
            [x, z] = E.p(Math.sin(a) * r, Math.cos(a) * r),
            g = m.c.g;
          g.position.set(x, E.A.ground(x, z) + 0.05, z);
          g.rotation.y = E.o0[2] + a + PI / 2 + Math.sin(t * 0.42 + 0.4) * 1.1;
          m.c.t = t * 1.02 + i * 0.22;
        });
      });
      // 굿거리장단을 치는 사람들
      const W = { robe: 0, top: 4, topC: 1, bot: 0, botC: 5, item: 0, hair: 0, hairC: 0 };
      E.sub(0, -5.9, 0, () => {
        E.put((s, l) => {
          s.rb(5.4, 0.12, 1.5, 0.04, 0, 0.06, 0, '#8a5a34');
          for (const x of [-1.5]) {
            for (const q of S2)
              s.cyl(
                0.09,
                0.3,
                x + (q > 0 ? 0.02 : -0.32),
                0.46,
                0.5,
                '#a63a26',
                14,
                0.25,
                0,
                0,
                q > 0 ? -PI / 2 : PI / 2,
              );
            for (const q of S2) s.cyl(0.27, 0.025, x - 0.02 + q * 0.33, 0.6, 0.5, '#f3ead6', 18, 0.27, 0, 0, PI / 2);
          }
          s.cyl(0.3, 0.34, 1.5, 0.42, 0.5, '#a63a26', 18)
            .cyl(0.31, 0.02, 1.5, 0.76, 0.5, '#f3ead6', 18)
            .cyl(0.31, 0.02, 1.5, 0.41, 0.5, '#f3ead6', 18);
          s.cyl(0.2, 0.05, 0.22, 1.13, 0.5, '#c89b3a', 18, 0.17, 0, PI / 2);
        });
        E.man(-1.5, 0, 0, 'sitdrum', W, -0.12);
        E.man(0, 0, 0, 'drum', W, 0.1);
        E.man(1.5, 0, 0, 'sitdrum', { ...W, hairC: 4 }, -0.12);
      });
      const q = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4 + 0.39;
        q.push([Math.sin(a) * 7.7, Math.cos(a) * 7.7]);
        if (i && i != 7) pole(E, ...q[i], 3.7, '#6a4025');
      }
      for (let i = 1; i < 6; i++) {
        const a = q[i],
          b = q[(i + 1) % 8];
        const W2 = p => {
            const [x, z] = E.p(...p);
            return [x, E.y(x, z) + 3.6, z];
          },
          A = W2(a),
          B = W2(b);
        let P = null;
        for (let k = 0; k <= 8; k++) {
          const t = k / 8,
            c = [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - Math.sin(t * PI) * 0.4, lerp(A[2], B[2], t)];
          if (P) E.w.push(...P, ...c);
          P = c;
          if (k % 2) lantern(E, c);
        }
      }
      E.you(0, 0, 0, 'crane', 0.05);
      crowd(E, E.opt.hi ? 9 : 5, 5.9, -2.15, -1, ['clap', 'idle', 'wave', 'clap', 'photo']);
      crowd(E, E.opt.hi ? 8 : 4, 5.9, 1.1, 2.15, ['clap', 'wave', 'idle']);
      E.lamp(2.4, 1.5, 3, 7);
      E.lamp(-2.4, 1, 3, 7);
      E.lamp(0, -4.2, 2.8, 6);
      E.solid(0, -5.6, 1.6);
      E.solid(-1.8, -5.6, 1.2);
      E.solid(1.8, -5.6, 1.2);
    },
  },
  haeridan: {
    n: '옛 동해남부선',
    d: '2013년까지 기차가 다니던 자리예요. 철길은 걷어 냈지만, 불을 다 켠 밤에는 빛으로 된 기차가 지나가요.',
    l: '기차 기다리기',
    e: 'wave',
    s: 'rail',
    far: 150,
    T: 7,
    c: [
      [-3.4, 1.95, 0.6],
      [0.4, 1.75, 2.2],
      [-9, 2.5, 15],
      [5.5, 2.3, 16],
    ],
    b(E) {
      E.at(104, 106, 0.63);
      const P = [
          [178, 68],
          [161, 81],
          [105, 124],
          [70, 148],
          [20, 186],
        ],
        y = (x, z) => E.A.T(x, z) + 0.24,
        R = (E.R = rail(P, y));
      for (let s = 0; s < R.n; s += 1.05) {
        const a = R.at(s),
          b = R.at(s + 0.6),
          r = Math.atan2(b[0] - a[0], b[2] - a[2]),
          c = Math.cos(r),
          n = Math.sin(r);
        E.s
          .box(3.4, 0.3, 1.08, a[0], a[1] - 0.42, a[2], '#6d675e', r)
          .box(2.4, 0.12, 0.26, a[0], a[1] - 0.14, a[2], '#4a3626', r);
        for (const q of S2)
          E.l.box(0.075, 0.13, 1.1, a[0] + c * 0.74 * q, a[1] - 0.02, a[2] - n * 0.74 * q, '#b98d5c', r);
      }
      // 빛으로 그린 객차와 기관차. 앞은 +z
      const line = (b, w, h, l, y0, c) => {
          const p = (x, y, z) => V3((x * w) / 2, y0 + y * h, (z * l) / 2),
            B = (a, d, t = 0.06) => b.bar(a, d, t, c);
          for (const q of S2) {
            B(p(q, 0, -1), p(q, 0, 1));
            B(p(q, 0.78, -1), p(q, 0.78, 1));
            B(p(q * 0.72, 1, -1), p(q * 0.72, 1, 1), 0.05);
            for (const z of S2) {
              B(p(q, 0, z), p(q, 0.78, z));
              B(p(q, 0.78, z), p(q * 0.72, 1, z));
            }
          }
          for (const z of S2) {
            B(p(-1, 0, z), p(1, 0, z));
            B(p(-0.72, 1, z), p(0.72, 1, z));
          }
        },
        wheel = (b, l, c) => {
          for (const z of [-l / 2 + 1.4, -l / 2 + 2.6, l / 2 - 2.6, l / 2 - 1.4])
            for (const q of S2) b.tor(0.4, 0.045, q * 0.8, 0.42, z, c, PI / 2);
        };
      const mk = k => {
        const L = k ? 10.6 : 9.4,
          o = new THREE.Group();
        E.g.add(o);
        const p = E.part((s, l, b) => {
            line(b, 2.8, 2.75, L, 0.78, '#c98f42');
            wheel(b, L, '#a06c2c');
            for (const q of S2) {
              for (let i = 0; i < (k ? 8 : 3); i++) {
                const z = k ? -L / 2 + 1.25 + i * 1.16 : L / 2 - 1.5 - i * 1.5;
                b.box(0.02, 0.8, 0.84, q * 1.41, 2, z, k ? '#a8803c' : '#b98d48');
                if (k && (i * 7 + q + k) % 3)
                  s.ball(0.17, q * 1.43, 2.42, z + 0.05, '#3a2412', 1.1, 0.25, 1, 9).rb(
                    0.09,
                    0.36,
                    0.46,
                    0.05,
                    q * 1.43,
                    2.12,
                    z + 0.05,
                    '#3a2412',
                  );
              }
              b.box(0.02, 0.09, L - 0.4, q * 1.41, 1.5, 0, '#d5603a');
            }
            if (!k) {
              b.ball(0.24, 0, 1.55, L / 2 + 0.06, '#ffe9b8', 1, 1, 0.5, 14);
              for (const q of S2) b.ball(0.12, q * 0.95, 1.2, L / 2 + 0.05, '#ffe0a0', 1, 1, 0.5, 10);
              b.box(2, 0.62, 0.02, 0, 2.35, L / 2 + 0.03, '#a8803c');
            }
          }, o),
          g = new THREE.Mesh(new THREE.BoxGeometry(2.76, 2.7, L - 0.04), glass('#6b4418', 0.32));
        g.position.y = 2.12;
        o.add(g);
        if (!k) {
          const c = new THREE.Mesh(
            new THREE.ConeGeometry(3.2, 17, 20, 1, true),
            new THREE.ShaderMaterial({
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              vertexShader:
                'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
              fragmentShader:
                'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.8,.5),h*h*.16);\n#include <colorspace_fragment>\n}',
            }),
          );
          c.rotation.x = -PI / 2;
          c.position.set(0, 1.5, L / 2 + 8.5);
          o.add(c);
        }
        return { o, L };
      };
      const K = [0, 1, 2, 3, 4].map(mk);
      let s = -1,
        go = 0,
        wait = 6;
      // 건널목
      const lp = [];
      E.sub(-1.7, 8.6, PI, () => {
        E.put((s, l, b) => {
          for (let i = 0; i < 9; i++) s.cyl(0.06, 0.32, 0, i * 0.32, 0, i % 2 ? '#1f2326' : '#e8b63a', 10);
          s.box(1.3, 0.17, 0.04, 0, 2.66, 0.05, '#e8b63a', 0, 0, 0.72)
            .box(1.3, 0.17, 0.04, 0, 2.66, 0.055, '#1f2326', 0, 0, -0.72)
            .box(1.1, 0.34, 0.1, 0, 1.98, 0.05, '#23272a')
            .box(0.26, 0.2, 0.2, 0, 2.95, 0, '#8f3a2a');
        });
        const [x, z] = E.p(0, 0),
          y = E.y(x, z);
        for (const q of S2) {
          const o = E.part((s, l, b) => b.ball(0.12, 0, 0, 0, '#ff2b18', 1, 1, 0.6, 12)),
            [a, c] = E.p(q * 0.34, 0.13);
          o.position.set(a, y + 2.15, c);
          lp.push(o);
        }
      });
      E.T.push((dt, t, sh) => {
        if (sh && !E.sh0) {
          go = 1;
          s = 50;
        }
        E.sh0 = sh;
        if (!go && (wait -= dt) < 0) {
          go = 1;
          s = -6;
          E.bell = 2;
        }
        if (go) {
          s += dt * (sh ? 11.5 : 15);
          if (s > R.n + 44) {
            go = 0;
            s = -1;
            wait = 24;
          }
        }
        let d = 0;
        for (const [i, k] of K.entries()) {
          const q = s - d - k.L / 2;
          d += k.L + 0.5;
          k.o.visible = go && q > 2 && q < R.n - 2;
          if (k.o.visible) R.set(k.o, q, k.L * 0.36);
        }
        const on = go && s > -6;
        E.go = on;
        {
          const c = E.show ? E.w0(0, 3) : E.lis || E.w0(0, 6);
          let b = 1e9;
          for (const k of K) if (k.o.visible) b = Math.min(b, Math.hypot(k.o.position.x - c[0], k.o.position.z - c[2]));
          E.nr = clamp(1.25 - b / 70, 0, 1);
        }
        lp.forEach((o, i) => (o.visible = on && ((t * 1.9) | 0) % 2 == i));
      });
      E.man(1.5, 6.3, 0.1, 'wave');
      E.man(2.35, 6.5, -0.05, 'photo');
      E.you(0.35, 6.4, 0.05, 'wave');
      E.man(-3.6, 6.6, 0.25, 'idle', { hairC: 4 });
      pole(E, 5, 4.6, 4);
      pole(E, -5.6, 5.6, 4);
      E.str([5, 4.6, 3.9], [-5.6, 5.6, 3.9], 9, 0.5);
      E.lamp(0, 5.4, 3, 5);
      {
        const w = E.y(...E.p(0, 0)) - 3,
          h = rng(77);
        for (let i = 0; i < 26; i++) {
          const u = -120 + i * 9.6 + h() * 5,
            v = 92 + h() * 70,
            H = (18 + h() * h() * 78) * (i > 7 && i < 19 ? 1 : 0.7),
            W = 7 + h() * 7,
            [x, z] = E.p(u, v),
            R0 = E.o[2] + h() * 0.7;
          E.s.box(W, H, W * 0.8, x, w, z, ['#7d8794', '#8f93a0', '#6f7a88', '#9a94a0'][i % 4], R0);
          const c = Math.cos(R0),
            n = Math.sin(R0),
            cols = Math.floor(W / 1.5);
          for (let y = 3; y < H - 2; y += 3)
            for (let k = 0; k < cols; k++)
              if (h() < 0.42) {
                const a = -W / 2 + ((k + 0.5) * W) / cols,
                  b = -W * 0.4 - 0.06;
                E.b.box(
                  0.8,
                  1.2,
                  0.05,
                  x + a * c + b * n,
                  w + y,
                  z - a * n + b * c,
                  h() < 0.7 ? '#c99a55' : '#9fb2c4',
                  R0,
                );
              }
        }
      }
      E.lamp(-1.7, 7.4, 2.6, 2.5, '#ff8a62');
      E.solid(-1.7, 8.6, 0.35);
    },
  },
  huinnyeoul: {
    n: '배들이 쉬어 가는 바다',
    d: '흰여울 앞바다는 큰 배들이 잠시 닻을 내리는 묘박지예요. 밤에는 저마다 불을 켜고 기다려요.',
    l: '배 구경하기',
    e: 'wave',
    s: 'horn',
    far: 9999,
    T: 7,
    c: [
      [3.6, 4, -6.2],
      [2.5, 3, -4.6],
      [-24, -11, 60],
      [-10, -12, 60],
    ],
    b(E) {
      E.at(10.5, -9.1, -0.79);
      const W = E.A.water + 0.42,
        L = [],
        K = [
          [-26, 150, 74, 0.35, 0],
          [62, 196, 92, -0.5, 1],
          [-108, 214, 84, 0.9, 1],
          [128, 300, 110, 0.25, 0],
          [8, 330, 100, 1.25, 1],
          [-70, 400, 120, -0.2, 0],
          [-190, 330, 86, 0.5, 0],
          [34, 96, 17, 0.8, 2],
          [-58, 104, 15, -0.6, 2],
          [210, 410, 120, 0.8, 1],
          [-10, 560, 130, 0.1, 0],
        ];
      for (const [u, v, l, r, k] of K) {
        const [x, z] = E.p(u, v),
          a = E.o[2] + r,
          q = l / 80,
          g = new Geo(),
          b = new Geo(),
          hc = ['#7d2f28', '#28425c', '#2f4a45'][((u + 500) % 3) | 0];
        if (k < 2) {
          bow(g, 13 * q, -1 * q, 6 * q, 31 * q, 46 * q, hc);
          bow(g, 13.2 * q, 5.6 * q, 6.6 * q, 31.2 * q, 46.6 * q, '#d8d3c6');
          g.box(13 * q, 7 * q, 62 * q, 0, -1 * q, 0, hc)
            .box(13.2 * q, 1 * q, 62.4 * q, 0, 5.6 * q, 0, '#d8d3c6')
            .box(12 * q, 11 * q, 8 * q, 0, 6 * q, -25 * q, '#e6e2d6')
            .box(14 * q, 2.6 * q, 6 * q, 0, 17 * q, -25 * q, '#e6e2d6')
            .cyl(1.5 * q, 6 * q, 0, 17 * q, -30 * q, '#b5552f', 10)
            .cyl(0.25 * q, 9 * q, 0, 19 * q, -24 * q, '#c9c4b8', 5)
            .cyl(0.25 * q, 12 * q, 0, 6 * q, 30 * q, '#c9c4b8', 5);
          if (k)
            for (let i = 0; i < 7; i++)
              for (let j = 0; j < 3; j++) {
                const h = 1 + (((i * 5 + j * 3 + u) & 3) % 3);
                for (let m = 0; m < h; m++)
                  g.box(
                    3.8 * q,
                    2.6 * q,
                    5.6 * q,
                    (j - 1) * 4 * q,
                    (6.4 + m * 2.7) * q,
                    (-14 + i * 6.2) * q,
                    ['#b5523a', '#3d6b8c', '#c79a3c', '#6b7f6a', '#8b8f92'][(i * 3 + j + m * 2) % 5],
                  );
              }
          else
            for (const i of [-10, 4, 18])
              g.box(9 * q, 2.2 * q, 10 * q, 0, 6.2 * q, i * q, '#5f7f6b').cyl(
                0.5 * q,
                12 * q,
                0,
                6 * q,
                (i + 7) * q,
                '#c79a3c',
                6,
              );
          for (let i = 0; i < 5; i++)
            for (let j = 0; j < 3; j++)
              for (const s of S2)
                if ((i * 3 + j * 5 + u) % 4)
                  b.box(0.1, 1 * q, 1.1 * q, s * 6.05 * q, (8 + j * 3) * q, (-28 + i * 1.7) * q, '#e8b765');
          for (let i = 0; i < 7; i++) b.box(1.3 * q, 1.1 * q, 0.1, (-4.4 + i * 1.47) * q, 18 * q, -21.9 * q, '#f2c983');
          for (const [y, zz] of [
            [28.5, -24],
            [18.6, 30],
          ])
            b.ball(0.95 * q, 0, y * q, zz * q, '#fff3d8', 1, 1, 1, 8);
          for (let i = 0; i < 8; i++)
            for (const s of S2) b.ball(0.42 * q, s * 6.3 * q, 7.4 * q, (-19 + i * 6.4) * q, '#ffc873', 1, 1, 1, 6);
        } else {
          const h = l / 16;
          bow(g, 4 * h, -0.3 * h, 1.7 * h, 5.8 * h, 10 * h, '#e8e4d8');
          g.rb(4 * h, 2 * h, 12 * h, 0.6 * h, 0, 0.7 * h, 0, '#e8e4d8')
            .box(4.05 * h, 0.4 * h, 12 * h, 0, 0.9 * h, 0, '#2c5d8a')
            .box(2.6 * h, 2.4 * h, 3 * h, 0, 1.7 * h, -2.4 * h, '#f4f1e6')
            .cyl(0.09 * h, 5 * h, 0, 1.6 * h, 1 * h, '#8a8f92', 5)
            .cyl(0.09 * h, 4.6 * h, 0, 1.6 * h, -4.6 * h, '#8a8f92', 5);
          for (let i = 0; i < 9; i++)
            b.ball(0.3 * h, 0, 5.6 * h, (-4.2 + i * 1.02) * h, i % 2 ? '#fffbe8' : '#eaf6ff', 1, 1, 1, 7);
          b.box(2.65 * h, 0.8 * h, 2 * h, 0, 2.7 * h, -2.4 * h, '#e8b765');
        }
        into(E.s, g, x, W - 0.6 * q, z, a);
        into(E.b, b, x, W - 0.6 * q, z, a);
        const w =
            k < 2
              ? [
                  [0, -24, 1],
                  [0, 30, 0.7],
                  [-5, -6, 0.5],
                  [5, 10, 0.5],
                  [0, 16, 0.5],
                ]
              : [
                  [0, 0, 1.2],
                  [0, -3, 0.8],
                ],
          c = Math.cos(a),
          n = Math.sin(a);
        for (const [i, j, h] of w)
          L.push([x + (i * c + j * n) * q, z + (-i * n + j * c) * q, h * q * (k < 2 ? 1 : 3.4), k == 2]);
      }
      // 물에 비친 불빛. 마을 쪽으로 길게 눕힌다
      const p = [],
        uv = [],
        ph = [];
      L.forEach(([x, z, h, f], i) => {
        const [ex, ez] = E.p(0, 0),
          d = Math.hypot(ex - x, ez - z),
          dx = (ex - x) / d,
          dz = (ez - z) / d,
          len = Math.min(d * 0.42, 95) * (0.6 + h * 0.4),
          w = (1.1 + d * 0.006) * (0.8 + h * 0.7);
        for (const [a, b] of [
          [-1, 0],
          [1, 0],
          [-1, 1],
          [1, 0],
          [1, 1],
          [-1, 1],
        ]) {
          p.push(x + dx * b * len - dz * a * w, W + 0.06, z + dz * b * len + dx * a * w);
          uv.push((a + 1) / 2, b);
          ph.push(i * 1.7, f ? 1 : 0);
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('aP', new THREE.Float32BufferAttribute(ph, 2));
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uT: U.time },
          vertexShader:
            'attribute vec2 aP;varying vec2 v,q;void main(){v=uv;q=aP;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:
            'uniform float uT;varying vec2 v,q;void main(){float r=v.y*34.+q.x,x=v.x*2.-1.+sin(r*1.3-uT*1.6)*.34*v.y;float a=(1.-smoothstep(0.,1.,abs(x)))*(1.-v.y)*(.35+.65*smoothstep(-.2,.8,sin(r-uT*2.3)+.5*sin(r*2.7+uT*1.1)));gl_FragColor=vec4(mix(vec3(1.,.72,.36),vec3(.92,.96,1.),q.y)*1.25,a*.8);\n#include <colorspace_fragment>\n}',
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 3;
      E.g.add(m);
      // 담벼락에 기대 바다를 보는 사람들
      E.man(-2.75, 0.02, 0.1, 'idle');
      E.man(-1.7, -0.1, -0.05, 'wave', { hair: 2 });
      E.man(0.62, -0.3, 0.1, 'photo');
      E.you(-0.35, -0.36, 0.05, 'wave');
      E.lamp(-0.7, -1.2, 2.5, 4);
    },
  },
  gamcheon: {
    n: '비탈을 오르는 마을버스',
    d: '감천문화마을에는 사하1, 사하1-1, 서구2, 서구2-2번 마을버스가 다녀요. 막차까지 비탈을 부지런히 올라요.',
    l: '버스 기다리기',
    e: 'wave',
    s: 'bus',
    far: 260,
    T: 7.4,
    c: [
      [-1.1, 5.1, -1.4],
      [-2.5, 3.7, -6.8],
      [-5, 4.4, -22],
      [-6.4, 4.5, -24],
    ],
    b(E) {
      E.at(47, 112, 0);
      const w = E.A.D.ways.find(w => w[2] == '옥천로')[3],
        P = [];
      for (let i = 0; i < w.length; i += 2) P.push([w[i], w[i + 1]]);
      const R = rail(P, (x, z) => E.A.T(x, z) + 0.03),
        o = E.part((s, l, b) => {
          const c = '#6fc33d',
            d = '#58a92f';
          s.rb(2.25, 2.15, 7, 0.16, 0, 1.72, 0, c)
            .box(2.27, 0.5, 7.02, 0, 0.62, 0, d)
            .box(2.28, 0.05, 7.02, 0, 1.2, 0, '#e9f4dc')
            .box(1.9, 0.16, 5.8, 0, 2.78, 0, '#dfe9d2')
            .box(1.2, 0.24, 1.6, 0, 2.86, -1.4, '#eef2e6');
          for (const q of S2) {
            for (const z of [-2.25, 2.2])
              s.cyl(0.47, 0.3, q * 0.99, 0.32, z, '#1d1f21', 18, 0.47, 0, 0, PI / 2).cyl(
                0.2,
                0.32,
                q * 1,
                0.31,
                z,
                '#b9bfc0',
                12,
                0.2,
                0,
                0,
                PI / 2,
              );
            for (let i = 0; i < 5; i++) b.box(0.02, 0.82, 1.02, q * 1.13, 1.58, -2.75 + i * 1.2, '#b08a4c');
            s.box(0.1, 0.34, 0.05, q * 1.3, 1.9, 3.3, '#1d1f21');
            for (let i = 0; i < 4; i++)
              if ((i + q) % 3)
                s.ball(0.16, q * 1.145, 2.02, -2.6 + i * 1.2, '#4a3018', 1.1, 0.2, 1, 8).rb(
                  0.05,
                  0.3,
                  0.42,
                  0.03,
                  q * 1.145,
                  1.74,
                  -2.6 + i * 1.2,
                  '#4a3018',
                );
          }
          b.box(1.96, 1, 0.02, 0, 1.62, 3.51, '#6f6a5c').box(1.7, 0.62, 0.02, 0, 1.9, -3.51, '#8a6a38');
          l.box(1.86, 0.3, 0.04, 0, 2.48, 3.52, '#1b1f22');
          for (const q of S2)
            b.ball(0.15, q * 0.82, 0.92, 3.5, '#fff2cc', 1, 1, 0.4, 10).box(
              0.2,
              0.32,
              0.03,
              q * 0.92,
              0.98,
              -3.52,
              '#d8230f',
            );
          s.box(1.6, 0.2, 0.08, 0, 0.52, 3.54, '#33383a');
        });
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 80;
      const x = cv.getContext('2d');
      x.fillStyle = '#12161a';
      x.fillRect(0, 0, 512, 80);
      x.fillStyle = '#ffb347';
      x.font = '58px ' + DH;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('1-1 감천문화마을', 256, 43, 490);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      for (const [z, r] of [
        [3.545, 0],
        [-3.545, PI],
      ]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.28), new THREE.MeshBasicMaterial({ map: t }));
        m.position.set(0, 2.63, z);
        m.rotation.y = r;
        o.add(m);
      }
      {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 72;
        const y = c.getContext('2d');
        y.fillStyle = '#58a92f';
        y.fillRect(0, 0, 512, 72);
        y.fillStyle = '#fff';
        y.font = '54px ' + DH;
        y.textAlign = 'center';
        y.textBaseline = 'middle';
        y.fillText('사하 1-1  마을버스', 256, 39);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        for (const q of S2) {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(2.9, 0.41),
            new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 }),
          );
          m.position.set(q * 1.146, 0.9, 0.1);
          m.rotation.y = (q * PI) / 2;
          o.add(m);
        }
      }
      for (const q of S2) {
        const c = new THREE.Mesh(
          new THREE.ConeGeometry(1.9, 11, 18, 1, true),
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            vertexShader:
              'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader:
              'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.9,.68),h*h*.075);\n#include <colorspace_fragment>\n}',
          }),
        );
        c.rotation.x = -PI / 2 - 0.07;
        c.position.set(q * 0.82, 0.6, 9);
        o.add(c);
      }
      let s = 60,
        v = 0;
      const stop = 146;
      E.T.push((dt, t, sh) => {
        if (sh && !E.sh0) {
          s = 34;
          v = 7;
        }
        E.sh0 = sh;
        const d = stop - s,
          w = !sh && d > -1 && d < 16 ? Math.max(0.4, d * 0.7) : sh ? 7 : 8.5;
        if (!sh && Math.abs(d) < 0.6 && (E.hold = (E.hold || 0) + dt) < 5) v = 0;
        else {
          v = lerp(v, w, 1 - Math.exp(-dt * 1.6));
        }
        s += v * dt;
        if (d < -3) E.hold = 0;
        if (s > R.n - 6) s = 6;
        R.set(o, s, 2.3);
        E.bus = o;
        E.bv = v;
        const c = E.show ? E.w0(-2, -4) : E.lis;
        E.nr = c ? clamp(1.2 - Math.hypot(o.position.x - c[0], o.position.z - c[2]) / 46, 0, 1) ** 1.5 : 0;
      });
      // 정류장. 실제 가게 자리와 겹치지 않게 길가에 둔다
      const [bx, , bz] = R.at(stop + 3.2),
        [cx, , cz] = R.at(stop + 5),
        a = Math.atan2(cx - bx, cz - bz);
      E.at(bx, bz, a);
      E.put((s, l, b) => {
        s.cyl(0.04, 2.5, -4.3, 0, 0, '#5b6266', 8);
        l.box(0.5, 0.62, 0.05, -4.3, 1.95, 0, '#4a9a2c').box(2.2, 0.06, 1.1, -4.9, 2.35, -1.6, '#4a9a2c');
        for (const q of [-2.5, -0.7]) s.box(0.07, 2.35, 0.07, -5.3, 0, q, '#5b6266');
        s.box(0.5, 0.06, 1.7, -5, 0.46, -1.6, '#a5774a')
          .box(0.06, 0.46, 0.06, -5, 0, -2.3, '#5b6266')
          .box(0.06, 0.46, 0.06, -5, 0, -0.9, '#5b6266');
      });
      E.word('마을버스', -4.3, 0.03, 2.1, 0, 0.46, 0.17, '#4a9a2c', '#ffffff', DH);
      E.man(-4.2, -1, PI / 2, 'wave');
      E.man(-4.3, -2, PI / 2, 'idle', { hairC: 4, hair: 3 });
      E.at(47, 112, 0);
      E.you(-5.3, -14.2, 0.95, 'wave');
      E.man(-6.3, -14.9, 1.05, 'wave', { hair: 4, item: 0 }, 0, 1.25);
      E.lamp(-4.6, -13.4, 2.6, 5);
      for (const [u, v, r] of [
        [-5.5, -10.2, 1.35],
        [-6.6, -18.6, 1.2],
        [-3.9, -3.2, 1.5],
      ])
        slamp(E, u, v, r);
      E.at(bx, bz, a);
      E.lamp(-4.2, -1.2, 2.4, 4);
    },
  },
  ibagu: {
    n: '168계단 하늘길',
    d: '초량 168계단 옆 모노레일이 있던 자리에 2025년 3월부터 경사형 엘리베이터가 다녀요. 계단이 힘든 어르신도 편히 올라가요.',
    l: '엘리베이터 타기',
    e: 'wave',
    s: 'lift',
    fix: 1,
    far: 190,
    T: 9,
    // 카메라는 칸보다 조금 앞에서 비탈 아래 마을을 내려다보며 함께 움직인다
    cf(E, t, T) {
      const e = sstep(0, 1, clamp(t / T, 0, 1)),
        K = E.K.position,
        x = Math.max(K.x - lerp(4.4, 8.8, e), -9.1),
        y = K.y + lerp(1.7, 4.4, e);
      return [
        V3(x, Math.max(y, E.A.T(x, -73.7) + 2.2), -73.7),
        V3(K.x + lerp(0.2, 5, e), K.y + lerp(1.35, -0.6, e), lerp(-76.5, -75.9, e)),
      ];
    },
    b(E) {
      const X0 = 42.6,
        X1 = -8.6,
        Z = -76.9,
        A = E.A,
        L = X0 - X1,
        RD = '#d3332b',
        GR = '#3c7d56';
      E.at(X0, Z, -PI / 2);
      // 레일은 어디서든 땅보다 위로 지나게 높이를 잡는다
      let y0 = A.T(X0, Z) + 0.8,
        y1 = A.T(X1, Z) + 0.8,
        up = 0;
      for (let i = 0; i <= 52; i++) {
        const x = lerp(X0, X1, i / 52);
        for (const q of [-1, 0, 1]) up = Math.max(up, A.T(x, Z + q) + 0.95 - lerp(y0, y1, i / 52));
      }
      y0 += up;
      y1 += up;
      const pt = k => [lerp(X0, X1, k), lerp(y0, y1, k)],
        P = (k, dy, z) => {
          const [x, y] = pt(k);
          return V3(x, y + dy, Z + z);
        },
        n = 30;
      for (const q of S2) {
        E.s
          .bar(P(-0.01, -0.06, q), P(1.01, -0.06, q), 0.15, GR)
          .bar(P(-0.01, -0.82, q), P(1.01, -0.82, q), 0.15, GR)
          .bar(P(0, 0.02, q * 0.55), P(1, 0.02, q * 0.55), 0.08, '#c4cccd');
        for (let i = 0; i < n; i++) {
          const a = P(i / n, -0.8, q * 0.97),
            b = P((i + 1) / n, -0.8, q * 0.97),
            c = P((i + 1) / n, -0.08, q * 0.97),
            d = P(i / n, -0.08, q * 0.97),
            o = i % 2 ? '#326b49' : '#36724e';
          E.s
            .tri(a, b, c, o)
            .tri(a, c, d, o)
            .bar(P(i / n, -0.82, q * 1.02), P(i / n, -0.06, q * 1.02), 0.07, '#4d9069');
        }
        for (let i = 0; i <= n; i++) {
          const p = P(i / n, 0.06, q * 1.02);
          E.b.ball(0.05, p.x, p.y, p.z, '#f0c480', 1, 1, 1, 6);
        }
      }
      for (let i = 0; i < 8; i++) {
        const [x, y] = pt((i + 0.5) / 8),
          g = A.T(x, Z) - 0.4;
        if (y - 0.9 - g > 0.2) {
          for (const q of S2) E.s.box(0.4, y - 0.9 - g, 0.36, x, g, Z + q * 0.82, '#e6e2d6');
          E.s.box(0.44, 0.26, 2.1, x, y - 1.14, Z, '#e6e2d6');
        }
      }
      // 빨간 칸은 늘 똑바로 선 채 비탈을 오르내린다
      const K = (E.K = E.part((s, l, b) => {
          s.box(2.1, 0.1, 1.84, 0, 0.02, 0, '#4a4f53')
            .rb(2.14, 0.32, 1.88, 0.09, 0, 2.72, 0, RD)
            .box(1.1, 0.12, 1.1, 0, 2.88, 0, '#9c211c')
            .box(1.5, 0.42, 1.1, 0, -0.4, 0, '#2b3135');
          for (const q of S2) {
            s.box(2.1, 0.52, 0.07, 0, 0.06, q * 0.9, RD)
              .box(0.07, 0.52, 1.76, q * 1.02, 0.06, 0, RD)
              .box(0.05, 2, 0.05, 0, 0.58, q * 0.91, '#23282c');
            for (const z of S2) s.box(0.15, 2.6, 0.15, q * 0.98, 0.04, z * 0.86, RD);
            l.box(1.9, 0.04, 0.02, 0, 1.02, q * 0.86, '#c4cccd');
          }
          b.box(1.6, 0.04, 1.3, 0, 2.52, 0, '#ffe9c4');
        })),
        gl = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.98, 1.74), glass('#a9c4cf', 0.09));
      gl.position.y = 1.56;
      K.add(gl);
      for (const [x, z, r, st, L] of [
        [0.42, -0.42, -0.7, 'idle', { hairC: 4, hair: 3, item: 0, bot: 2 }],
        [0.5, 0.42, -0.2, 'wave', { hair: 4, item: 0 }],
      ]) {
        const c = new Chara({ ...randLook(E.r), ...L }, st == 'wave' ? 1.25 : 1.55);
        c.g.position.set(x, 0.12, z);
        c.g.rotation.y = r;
        K.add(c.g);
        E.C.push({ c, st });
      }
      let k = 0.1,
        d = 1,
        w = 0;
      E.me = { x: X0, y: y0, z: Z, a: 0, st: 'wave' };
      E.outs = [
        [X0 + 1.9, Z + 2.75, PI / 2],
        [X1 - 1.3, Z + 2.75, -PI / 2],
      ];
      E.from = p => {
        const u = E.outs.map(o => Math.hypot(o[0] - p.x, o[1] - p.z));
        E.dn = u[1] < u[0] ? 1 : 0;
        E.goal = E.outs[1 - E.dn];
      };
      E.T.push((dt, t, sh) => {
        if (sh) {
          const e = sstep(-0.12, 1.1, clamp((sh - 0.3) / 9, 0, 1));
          k = E.dn ? lerp(0.9, 0.08, e) : lerp(0.03, 0.87, e);
          d = E.dn ? -1 : 1;
          w = 4;
        } else if (w > 0) w -= dt;
        else {
          k += (d * dt * 2.7) / L;
          if (k > 1 || k < 0) {
            k = clamp(k, 0, 1);
            d = -d;
            w = 5;
          }
        }
        const [x, y] = pt(k);
        K.position.set(x, y + 0.44, Z);
        const M = E.me;
        M.x = x - 0.42;
        M.y = y + 0.56;
        M.z = Z + 0.12;
        M.a = -1.12;
        const l = E.lp[0];
        l[0] = x;
        l[1] = y + 2.5;
        l[2] = Z + 0.3;
        E.mv = sh ? 1 : w > 0 ? 0 : 1;
      });
      E.lp.push([X0, y0 + 2, Z, 7, '#ffe3b8']);
      // 아래 정류장은 벽돌과 짙은 철판, 위 정류장은 흰 틀
      const wd = (t, x, y, z, r, W, H, bg, fg) => E.X.push({ t, x, y, z, r, w: W, h: H, bg, fg, f: DH }),
        g0 = A.T(X0 + 2.6, Z) - 0.6,
        h0 = y0 - g0;
      E.s
        .box(3.6, h0 + 0.45, 3.5, X0 + 2.9, g0, Z, '#9b5d47')
        .box(3.6, 3.1, 0.14, X0 + 2.9, g0 + h0 + 0.45, Z - 1.68, '#54302f')
        .box(3.6, 3.1, 0.14, X0 + 2.9, g0 + h0 + 0.45, Z + 1.68, '#54302f')
        .box(4.6, 0.2, 3.9, X0 + 2.5, g0 + h0 + 3.5, Z, '#54302f');
      for (let i = 0; i < 7; i++) E.s.box(3.62, 0.03, 3.52, X0 + 2.9, g0 + 0.35 + i * 0.34, Z, '#86503e');
      E.b.box(3, 0.05, 0.1, X0 + 2.9, g0 + h0 + 3.44, Z + 1.2, '#ffe0a8');
      E.b.box(1.15, 2.05, 0.04, X0 + 2.3, g0 + h0 + 0.45, Z + 1.76, '#b98f56');
      E.s
        .box(1.35, 0.12, 0.12, X0 + 2.3, g0 + h0 + 2.5, Z + 1.79, '#3a2020')
        .box(0.06, 2.05, 0.07, X0 + 2.3, g0 + h0 + 0.45, Z + 1.78, '#3a2020');
      wd('168계단 하늘길', X0 + 2.9, g0 + h0 + 2.75, Z + 1.77, 0, 2.9, 0.5, '#54302f', '#ffe6b8');
      wd('168계단 하늘길', X0 + 4.72, g0 + h0 + 2.7, Z, PI / 2, 2.9, 0.5, '#54302f', '#ffe6b8');
      E.s.box(0.12, 0.75, 3.3, X0 + 4.66, g0 + h0 + 2.6, Z, '#54302f');
      const g1 = A.T(X1 - 1.6, Z) - 1.2,
        h1 = y1 - g1;
      E.s.box(3, h1 + 0.45, 3.2, X1 - 2.6, g1, Z, '#c9c5b8').box(3.4, 0.22, 3.6, X1 - 2.4, g1 + h1 + 3.6, Z, '#efece2');
      for (const q of S2)
        for (const u of [-1, -3.9]) E.s.box(0.22, 3.2, 0.22, X1 + u, g1 + h1 + 0.45, Z + q * 1.6, '#efece2');
      E.b.box(2.6, 0.05, 0.1, X1 - 2.4, g1 + h1 + 3.55, Z + 1.2, '#ffe0a8');
      wd('168계단 하늘길', X1 - 2.4, g1 + h1 + 3.05, Z + 1.74, 0, 2.6, 0.46, '#efece2', '#2c5a45');
      // 계단 난간과 화분, 오르내리는 사람들
      for (const [z, c] of [
        [-72.72, '#8d9698'],
        [-75.32, GR],
      ]) {
        let p = null;
        for (let i = 0; i <= 26; i++) {
          const x = lerp(40.4, -9.8, i / 26),
            y = A.T(x, z);
          E.s.box(0.05, 0.95, 0.05, x, y, z, c);
          const v = V3(x, y + 0.95, z);
          if (p) E.s.bar(p, v, 0.06, c);
          p = v;
          if (i % 3 == 1) E.b.ball(0.07, x, y + 1.04, z, '#ffd08a', 1, 1, 1, 7);
        }
      }
      for (let i = 0; i < 13; i++) {
        const x = 38 - i * 3.7,
          z = -73.08,
          y = A.T(x, z);
        E.s.cyl(0.15, 0.24, x, y, z, i % 3 ? '#b5623f' : '#e4ddcb', 9, 0.19);
        for (let j = 0; j < 4; j++)
          E.s.ico(
            0.11,
            x + Math.cos(j * 1.6) * 0.1,
            y + 0.32 + (j % 2) * 0.07,
            z + Math.sin(j * 1.6) * 0.1,
            j % 2 ? '#5c9150' : ['#d5453a', '#e58fa0', '#f0c24b'][i % 3],
            1,
          );
      }
      const up1 = E.man(0, 0, -PI / 2, 'move', { item: 4 }),
        up2 = E.man(0, 0, PI / 2, 'move', { hair: 2, item: 0 });
      for (const [m, o, q] of [
        [up1, 0.18, 1],
        [up2, 0.55, -1],
      ]) {
        m.v = 0.12;
        E.T.push((dt, t, sh) => {
          const u = (o + t * 0.022) % 1,
            x = sh
              ? Math.min(39, E.K.position.x + (q > 0 ? 5.5 : 11) - q * sh * 0.25)
              : q > 0
                ? lerp(38, -8, u)
                : lerp(-8, 38, u),
            z = q > 0 ? -73.9 : -74.5;
          m.c.g.position.set(x, A.ground(x, z), z);
        });
      }
      E.at(X0 + 6.6, -75.55, 0);
      E.man(0, 0, -PI / 2 + 0.2, 'photo');
      E.lp.push([X0 + 3, y0 + 3, Z + 2.4, 6, '#ffdca8'], [X1 - 2.4, y1 + 3, Z + 2.2, 6, '#ffdca8']);
      E.at(X0, Z, -PI / 2);
    },
  },
  sasipgyedan: {
    n: '아코디언 켜는 사람',
    d: '피란 시절 헤어진 가족을 찾아 모이던 계단이에요. 지금은 계단 가운데에 아코디언 켜는 사람 동상이 앉아 있어요.',
    l: '아코디언 듣기',
    e: 'clap',
    s: 'acc',
    sr: 9.6,
    T: 7.4,
    c: [
      [2.9, 1.7, 9.4],
      [-0.35, 2.5, -0.6],
      [-0.5, 1.3, -0.5],
      [0.2, 2.75, -6.4],
    ],
    b(E) {
      E.at(-1, -34.9, PI / 2);
      const [bx, bz] = E.p(0, -6.4),
        bn = E.part((s, l, b) => {
          s.box(2.3, 0.8, 1.5, 0, -0.62, 0.12, '#8a8880')
            .rb(1.75, 0.1, 0.46, 0.03, 0, 0.68, -0.06, '#7a5128')
            .box(0.12, 0.5, 0.4, -0.7, 0.18, -0.06, '#6b4622')
            .box(0.12, 0.5, 0.4, 0.7, 0.18, -0.06, '#6b4622');
        }, E.g0);
      bn.position.set(bx, E.y(bx, bz), bz);
      bn.rotation.y = PI / 2;
      E.A.cir.push([bx, bz, 0.62]);
      const br = new THREE.MeshPhongMaterial({
        color: '#6e5336',
        emissive: '#20160c',
        specular: '#a8875a',
        shininess: 26,
      });
      const m = E.man(0, -6.36, 0, 'sitacc', { skin: 2, hair: 0, top: 3, bot: 0, item: gi('sasipgyedan') }, 0.16, 1.95);
      {
        const h = new Geo();
        h.cyl(0.29, 0.022, 0, 0.3, 0, '#fff', 24, 0.275, 0, -0.05)
          .cyl(0.185, 0.16, 0, 0.31, 0, '#fff', 18, 0.155)
          .cyl(0.19, 0.04, 0, 0.315, 0, '#fff', 18, 0.188);
        m.c.head.add(h.mesh(br));
      }
      m.c.g.traverse(o => {
        if (o.isMesh) o.material = br;
      });
      E.C.pop();
      for (let i = 0; i < 40; i++) m.c.anim(0.05, 'sitacc');
      E.g0.add(m.c.g);
      E.up('note', 0, -6.1, 1.4, 9, [2.6, 1, 0.34, 0.16], 0.3);
      for (const q of S2)
        for (let i = 0; i < 9; i++) {
          const v = -1.4 - i * 2.2;
          E.put(
            (s, l, b) => {
              s.rb(0.17, 0.1, 0.17, 0.02, 0, 0.05, 0, '#5b4a38');
              b.ball(0.075, 0, 0.17, 0, '#f2b45a', 1.15, 1, 1, 8);
            },
            q * 1.12,
            v,
          );
        }
      for (const q of S2) {
        let P = null;
        for (let i = 0; i < 4; i++) {
          const v = -1.4 - i * 5.4;
          pole(E, q * 1.5, v, 3.3, '#3d4043');
          if (P) E.str(P, [q * 1.5, v, 3.2], 5, 0.35);
          P = [q * 1.5, v, 3.2];
        }
      }
      // 계단에 앉아 듣는 사람들
      E.you(0.86, -4.15, -0.62, 'sitclap', -0.34, 0.3, -2.4);
      for (const [u, v, s] of [
        [0.8, -10.4, 'sit'],
        [-0.82, -11.6, 'sitclap'],
        [0.78, -14, 'sit'],
      ]) {
        const M = E.man(u, v, u > 0 ? -0.5 : 0.5, s, {}, -0.34);
      }
      // 다시 만난 가족
      const a = E.man(-0.75, 3.5, PI, 'wave', { hair: 2, hairC: 0, item: 0, top: 4, topC: 1, bot: 2 }),
        b = E.man(0.2, -1.2, 0, 'move', { hair: 0, item: 4, top: 3, topC: 4 }, 0, 1.66),
        c = E.man(-1.7, 3.6, 2.8, 'wave', { hair: 4, item: 0 }, 0, 1.2);
      E.T.push((dt, t, sh) => {
        if (sh && !E.sh0) E.q = 0;
        E.sh0 = sh;
        E.q = (E.q || 0) + dt;
        const k = sh ? clamp((E.q - 0.8) / 3.4, 0, 1) : 1,
          [x, z] = E.p1(lerp(0.5, -0.55, k), lerp(-4.6, 2.75, k));
        b.c.g.position.set(x, E.A.ground(x, z), z);
        b.st = k < 1 && k > 0 ? 'move' : k ? 'hug' : 'wave';
        b.v = 0.4;
        b.c.g.rotation.y = E.o0[2] - (k == 1 ? 0.5 : 0);
        a.st = k == 1 ? 'hug' : 'wave';
        c.st = k == 1 ? 'dance' : 'wave';
        a.c.g.rotation.y = E.o0[2] + PI + (k == 1 ? 0.75 : 0);
      });
      E.p1 = (u, v) => {
        const [X, Z, A] = E.o0,
          s = Math.sin(A),
          n = Math.cos(A);
        return [X + u * n + v * s, Z - u * s + v * n];
      };
      E.lamp(0, -5.2, 2.6, 7);
      E.lamp(0, 2.6, 2.8, 6);
      E.lamp(0, -11, 2.6, 5);
    },
  },
  jeonpo: {
    n: '공구 골목의 불꽃',
    d: '원래 공구 가게가 모여 있던 골목이에요. 2009년 무렵부터 빈 가게에 카페가 하나둘 들어왔어요.',
    l: '커피 한 잔 하기',
    e: 'drink',
    s: 'grind',
    T: 6.4,
    c: [
      [-4.6, 1.75, 5.6],
      [-0.2, 1.6, 6.6],
      [-1.7, 1.2, -0.6],
      [1.05, 1.2, -1],
    ],
    b(E) {
      E.at(13, 35.6, 0.02);
      // 왼쪽은 공구 가게 작업대
      E.sub(-2.7, -0.9, 0.16, () => {
        const [x, y, z] = E.put((s, l, b) => {
          s.rb(2.5, 0.09, 1, 0.02, 0, 0.86, 0, '#7a5634').box(2.3, 0.06, 0.8, 0, 0.32, 0, '#5d4228');
          for (const a of S2) for (const c of S2) s.box(0.09, 0.84, 0.09, a * 1.13, 0, c * 0.4, '#4c5256');
          s.rb(0.34, 0.2, 0.24, 0.03, -0.82, 1, 0.18, '#3f6b8c')
            .box(0.12, 0.12, 0.4, -0.82, 1.1, 0.2, '#8b9397')
            .cyl(0.06, 1.3, 0.35, 0.98, 0.2, '#aab2b5', 14, 0.06, 0, 0, PI / 2 + 0.05);
          s.box(3, 1.7, 0.07, 0, 1.15, -0.85, '#8b6b46');
          for (const q of S2) s.box(0.09, 2.95, 0.09, q * 1.5, 0, -0.85, '#4c5256');
          for (let i = 0; i < 8; i++) {
            const X = -1.25 + i * 0.36,
              h = 0.34 + (i % 3) * 0.1;
            s.box(0.045, h, 0.03, X, 2.62 - h, -0.79, '#c5ccce')
              .cyl(0.075, 0.03, X, 2.56, -0.79, '#c5ccce', 8, 0.075, 0, PI / 2)
              .box(0.04, 0.07, 0.05, X, 2.66, -0.79, '#c5ccce');
          }
          for (let i = 0; i < 5; i++) {
            const X = -1.15 + i * 0.56;
            s.box(0.05, 0.42, 0.04, X, 1.42, -0.79, ['#c8452f', '#2c5d8a', '#e0a02c'][i % 3]).box(
              0.03,
              0.36,
              0.02,
              X,
              1.8,
              -0.79,
              '#c5ccce',
            );
          }
          for (let i = 0; i < 4; i++)
            s.tor(0.15, 0.03, -1 + i * 0.68, 1.36, -0.77, ['#e0a02c', '#2f3336', '#c8452f'][i % 3]);
          for (let i = 0; i < 5; i++)
            s.cyl(0.045, 1.8 + i * 0.12, 1.75 + i * 0.1, 0, -0.7 + (i % 2) * 0.1, '#9aa3a6', 9, 0.045, 0, 0.08, -0.05);
          b.box(2.2, 0.04, 0.06, 0, 2.96, -0.72, '#ffe2a8');
        });
        E.word('공구', 0, -0.795, 3.02, 0, 1.6, 0.46, '#1c3a52', '#ffd978', BH);
        const m = E.man(-0.05, -0.42, 0.25, 'grind', { item: 0, top: 4, topC: 5, apron: 3, hair: 6 }),
          [sx, sz] = E.p(0.42, 0.2),
          L = [];
        const n = E.opt.hi ? 230 : 80;
        for (let i = 0; i < n; i++) {
          const a = E.o[2] + 0.95 + (E.r() - 0.5) * 1.1,
            v = 2.2 + E.r() * 3.8;
          L.push([sx, y + 1.06, sz, Math.sin(a) * v, 0.4 + E.r() * 2.9, Math.cos(a) * v, 0.35 + E.r() * 0.55]);
        }
        E.sp = sparks(L, y);
        E.g.add(E.sp);
        const gl = E.part((s, l, b) => b.ball(0.075, 0, 0, 0, '#ffe6b0', 1, 1, 1, 8));
        gl.position.set(sx, y + 1.06, sz);
        E.T.push((dt, t) => {
          const on = t % 5.2 < 3.9;
          E.sp.visible = gl.visible = on;
          E.on2 = on;
          const q = E.lp[0];
          if (q) q[3] = on ? 7 + Math.random() * 7 : 1.2;
          gl.scale.setScalar(0.7 + Math.random() * 0.7);
        });
        E.lamp(0.6, 0.7, 1.3, 8, '#ff9c4a');
        E.solid(-0.7, 0, 0.75);
        E.solid(0.7, 0, 0.75);
      });
      // 오른쪽은 커피 수레
      E.sub(2.8, -1.2, -0.16, () => {
        E.put((s, l, b) => {
          s.rb(2.3, 0.95, 0.85, 0.04, 0, 0.52, 0, '#2f5d50').box(2.4, 0.06, 0.98, 0, 1, 0, '#c69a62');
          for (let i = 0; i < 7; i++) s.box(0.03, 0.8, 0.02, -0.96 + i * 0.32, 0.12, 0.43, '#264c42');
          for (const q of S2) {
            s.cyl(0.03, 1.5, q * 1.08, 1, -0.38, '#d5b27a', 7);
            s.cyl(0.3, 0.07, q * 0.72, 0.27, 0.46, '#2b2622', 16, 0.3, 0, PI / 2).cyl(
              0.08,
              0.1,
              q * 0.72,
              0.25,
              0.47,
              '#c69a62',
              8,
              0.08,
              0,
              PI / 2,
            );
          }
          l.box(2.7, 0.05, 1.4, 0, 2.5, 0.12, '#f1e6cd', 0, 0.1).box(2.7, 0.2, 0.03, 0, 2.22, 0.82, '#d98c4a');
          s.rb(0.86, 0.46, 0.5, 0.05, -0.42, 1.29, -0.04, '#c8cfd0')
            .box(0.7, 0.07, 0.34, -0.42, 1.52, -0.04, '#8b9397')
            .cyl(0.03, 0.14, -0.6, 1.12, 0.24, '#2b2d2f', 8)
            .cyl(0.03, 0.14, -0.24, 1.12, 0.24, '#2b2d2f', 8);
          for (let i = 0; i < 10; i++)
            s.cyl(0.045, 0.09, 0.25 + (i % 5) * 0.13, 1.06 + ((i / 5) | 0) * 0.1, -0.12, '#fbfaf6', 10, 0.052);
          s.cyl(0.09, 0.22, 0.62, 1.06, 0.22, '#c8452f', 12, 0.075);
          b.ball(0.07, -0.7, 2.12, 0.3, '#f7c878', 1, 1, 1, 8)
            .ball(0.07, 0, 2.12, 0.3, '#f7c878', 1, 1, 1, 8)
            .ball(0.07, 0.7, 2.12, 0.3, '#f7c878', 1, 1, 1, 8);
        });
        E.word('커피', 0, 0.845, 2.24, 0, 0.7, 0.2, '#d98c4a', '#fffaf0', JH);
        E.man(-0.2, -0.75, 0, 'cook', { item: 0, apron: 1, top: 4, topC: 1, hair: 3 });
        E.up('steam', -0.35, 0.15, 1.35, 6, [0.8, 0.2, 0.34, 0.4], 0.1);
        E.solid(-0.6, 0, 0.75);
        E.solid(0.6, 0, 0.75);
        E.lamp(0, 0.8, 1.9, 6);
      });
      E.sub(3.35, 1.9, 0.2, () => {
        E.put(s => {
          s.cyl(0.42, 0.04, 0, 0.72, 0, '#efe6d4', 18)
            .cyl(0.035, 0.72, 0, 0, 0, '#3a3f43', 7)
            .cyl(0.24, 0.03, 0, 0, 0, '#3a3f43', 14);
          for (const q of S2) {
            s.cyl(0.045, 0.09, q * 0.16, 0.76, 0.05, '#fbfaf6', 10, 0.055).cyl(
              0.05,
              0.008,
              q * 0.16,
              0.845,
              0.05,
              '#8a5a34',
              10,
            );
            seat(s, q * 0.92, 0.05, '#c69a62');
          }
        });
        E.man(-0.9, 0.05, PI / 2, 'sitdrink', {}, -0.06);
        E.you(0.9, 0.05, -PI / 2, 'sitdrink', -0.06, 1.5, 0.05);
        E.solid(0, 0, 0.55);
      });
      E.man(2.2, 0.55, PI + 0.15, 'wave');
      E.man(-5.1, 0.9, 1.9, 'photo');
      const q = [
        [-6.2, 3.4],
        [6.4, 3.6],
        [5.6, -2.9],
        [-5.6, -3],
      ];
      q.forEach(p => pole(E, ...p, 4.7));
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [0, 2],
        [1, 3],
      ])
        E.str([...q[a], 4.6], [...q[b], 4.6], 10, 0.55);
    },
  },
  mangmi: {
    n: '와이어 공장의 실감개',
    d: '가까운 F1963은 1963년부터 2008년까지 와이어를 만들던 공장이었어요. 지금은 책방과 전시장이 됐어요.',
    l: '책 구경하기',
    e: 'read',
    s: 'chime',
    T: 6.6,
    c: [
      [5.4, 1.9, 7.6],
      [1.1, 1.6, 6.6],
      [0.2, 1.5, -0.4],
      [-0.5, 1.6, -1],
    ],
    b(E) {
      E.at(-60.5, 33.2, 0.29);
      const D = (u, v, r, rad, w, lit) =>
        E.sub(u, v, r, () => {
          const g = new Geo(),
            b = new Geo();
          drum(g, b, rad, w, lit);
          const [x, z] = E.p(0, 0),
            y = E.y(x, z) + rad;
          into(E.s, g, x, y, z, E.o[2]);
          into(E.b, b, x, y, z, E.o[2]);
          E.put(s => {
            for (const q of S2) s.box(0.22, 0.16, w * 0.9, q * rad * 0.42, 0, 0, '#6a4a2c', 0, 0, -q * 0.5);
          });
          E.solid(0, 0, rad * 0.8);
        });
      D(-3.2, -1.5, 2.25, 1.55, 1.25, 1);
      D(0.3, -3.1, 1.36, 1.22, 1.05, 1);
      D(3.7, -1.4, 0.98, 1.42, 1.15, 1);
      D(-4.7, 2.2, 0.5, 0.85, 0.75, 0);
      // 눕힌 실감개는 책상이 된다
      const B = (u, v) =>
        E.sub(u, v, 0.3, () => {
          E.put((s, l, b) => {
            s.cyl(0.85, 0.07, 0, 0.68, 0, '#b98b58', 26)
              .cyl(0.72, 0.07, 0, 0.05, 0, '#a97c4c', 26)
              .cyl(0.4, 0.62, 0, 0.07, 0, '#7a5634', 18);
            for (let i = 0; i < 5; i++) s.tor(0.44, 0.05, 0, 0.16 + i * 0.12, 0, '#9aa3a8', 0, PI / 2);
            const c = ['#b9493f', '#e4ddcb', '#3f5a78', '#d9b45a', '#6f8f6a'];
            for (let i = 0; i < 5; i++) s.box(0.34, 0.055, 0.24, -0.32, 0.75 + i * 0.056, -0.18, c[i], i * 0.4);
            s.box(0.36, 0.012, 0.26, 0.3, 0.75, 0.22, '#fbf7ea', 0.3, 0, 0.06)
              .box(0.36, 0.012, 0.26, 0.62, 0.75, 0.12, '#fbf7ea', 0.3, 0, -0.06)
              .cyl(0.05, 0.1, 0.1, 0.75, -0.45, '#fbfaf6', 10, 0.06);
            b.ball(0.09, -0.02, 1.13, 0.02, '#ffdc9c', 1, 1, 1, 9);
            s.cyl(0.014, 0.34, -0.02, 0.75, 0.02, '#3a3f43', 6).cyl(0.1, 0.02, -0.02, 0.75, 0.02, '#3a3f43', 12);
            for (const a of [0.4, 2.5, 4.4]) seat(s, Math.sin(a) * 1.3, Math.cos(a) * 1.3, '#8d6339');
          });
          E.you(Math.sin(4.4) * 1.28, Math.cos(4.4) * 1.28, 4.4 + PI, 'sitread', -0.06, -1.85, -0.6);
          for (const [a, s] of [
            [0.4, 'sitread'],
            [2.5, 'sit'],
          ])
            E.man(Math.sin(a) * 1.28, Math.cos(a) * 1.28, a + PI, s, {}, -0.06);
          E.solid(0, 0, 0.9);
          E.lamp(0, 0, 1.8, 4);
        });
      B(-0.6, 1.5);
      // 감아 둔 줄이 지붕까지 풀려 올라간다
      const A = E.A;
      for (const [u, v, h] of [
        [-3, -1.6, 2.6],
        [0.4, -2.8, 2.1],
        [3.5, -1.5, 2.4],
      ])
        for (let i = 0; i < 3; i++) {
          const a = PI + u * 0.12 + (i - 1) * 0.62,
            [x, z] = E.p(u, v),
            y = E.y(x, z) + h;
          let t = null;
          for (let d = 5; d < 22; d += 0.5) {
            const X = x + Math.sin(E.o[2] + a) * d,
              Z = z + Math.cos(E.o[2] + a) * d,
              b = A.hit(X, Z);
            if (b) {
              t = [X, b.top + 0.1, Z];
              break;
            }
          }
          if (t && t[1] - y < 14) E.line([x, y, z], t, Math.round(Math.hypot(t[0] - x, t[1] - y, t[2] - z) / 1.1), 0.9);
        }
      E.man(2.7, 0.7, 2.5, 'photo');
      E.man(-3.3, 1.2, PI - 0.3, 'idle');
      E.lamp(-3, 0.2, 1.6, 6, '#ffb45c');
      E.lamp(0.4, -1, 1.5, 5, '#ffb45c');
      E.lamp(3.5, 0.2, 1.6, 6, '#ffb45c');
    },
  },
  pnu: {
    n: '골목 버스킹',
    d: '부산대역 둘레에는 거리 공연을 하는 자리가 있어요. 저녁이면 골목 한쪽이 무대가 돼요.',
    l: '노래 듣기',
    e: 'clap',
    s: 'strum',
    T: 6.6,
    c: [
      [-1.9, 2.35, 8.8],
      [-0.7, 1.65, 3.9],
      [0.2, 1.2, -0.6],
      [0, 1.35, -0.9],
    ],
    b(E) {
      E.at(-77, -3, 0.35);
      E.put((s, l, b) => {
        s.rb(5.6, 0.14, 3.2, 0.04, 0, 0.07, -0.9, '#6b4a30')
          .box(4.8, 0.02, 2.4, 0, 0.14, -0.9, '#8c2f2a')
          .box(4.4, 0.022, 2, 0, 0.142, -0.9, '#a9433a');
        for (const q of S2) {
          s.rb(0.7, 0.95, 0.5, 0.03, q * 2.35, 0.62, -1.5, '#1d2023')
            .cyl(0.24, 0.03, q * 2.35, 0.62, -1.24, '#34393d', 18, 0.24, 0, PI / 2)
            .cyl(0.14, 0.03, q * 2.35, 0.96, -1.24, '#34393d', 14, 0.14, 0, PI / 2);
          b.ball(0.03, q * 2.35 - 0.24, 1.03, -1.24, '#ff4a2a', 1, 1, 0.5, 6);
          s.cyl(0.03, 3.3, q * 2.95, 0.1, -2.1, '#3a3f43', 7);
          for (const k of [-0.25, 0.25]) s.cyl(0.13, 0.24, q * 2.95 + k, 3.05, -1.95, '#24282b', 10, 0.1, 0, 1.15);
          b.ball(0.1, q * 2.95 - 0.25, 3.06, -1.78, q > 0 ? '#ff7ab0' : '#6cc4ff', 1, 1, 1, 8).ball(
            0.1,
            q * 2.95 + 0.25,
            3.06,
            -1.78,
            '#ffd98a',
            1,
            1,
            1,
            8,
          );
        }
        s.cyl(0.02, 1.42, 0.05, 0.14, -0.18, '#8b9397', 6)
          .ball(0.055, 0.05, 1.6, -0.2, '#23272a', 1.3, 1, 1, 9)
          .cyl(0.16, 0.03, 0.05, 0.14, -0.18, '#23272a', 12);
        s.rb(0.46, 0.52, 0.42, 0.03, 1.35, 0.42, -1, '#b9793f').cyl(
          0.13,
          0.02,
          1.35,
          0.36,
          -0.78,
          '#23272a',
          14,
          0.13,
          0,
          PI / 2,
        );
        s.rb(1.15, 0.09, 0.32, 0.02, -1.45, 0.98, -0.75, '#1d2023').box(
          1.05,
          0.012,
          0.17,
          -1.45,
          1.025,
          -0.69,
          '#f7f4ea',
        );
        for (const q of S2) s.box(0.04, 0.95, 0.04, -1.45 + q * 0.45, 0.05, -0.75, '#3a3f43', 0, 0, q * 0.12);
        for (let i = 0; i < 9; i++) s.box(0.02, 0.02, 0.1, -1.88 + i * 0.11, 1.033, -0.73, '#1d2023');
        s.rb(1, 0.09, 0.36, 0.03, 0.1, 0.06, 1.35, '#5a2f2a', 0.12).box(
          0.88,
          0.02,
          0.27,
          0.1,
          0.1,
          1.35,
          '#b5382c',
          0.12,
        );
        for (let i = 0; i < 9; i++)
          s.cyl(
            0.03,
            0.012,
            -0.2 + ((i * 0.37) % 1) * 0.6,
            0.12,
            1.28 + ((i * 0.53) % 1) * 0.15,
            i % 2 ? '#d9b45a' : '#c5ccce',
            8,
          );
      });
      const g = E.man(0.05, -0.62, 0, 'guitar', { hair: 2, item: 0, top: 1, topC: 3, bot: 0 }, 0.12, 1.66);
      const G = new Geo();
      G.ball(0.13, 0.0, 0.0, 0, '#c98a3f', 1.1, 1, 0.34, 14)
        .ball(0.1, 0.17, 0.02, 0, '#c98a3f', 1.1, 1, 0.34, 14)
        .cyl(0.04, 0.012, 0.06, 0.0, 0.04, '#3a2412', 12, 0.04, 0, PI / 2)
        .box(0.4, 0.035, 0.03, 0.42, 0.0, 0.0, '#5a3b20')
        .box(0.09, 0.055, 0.03, 0.66, -0.01, 0, '#3a2412');
      const gm = G.mesh(matV);
      gm.position.set(-0.04, 0.47, 0.16);
      gm.rotation.z = 0.24;
      g.c.body.add(gm);
      E.you(1.35, -1.02, 0, 'sitdrum', -0.02, 1, 1.75);
      E.man(-1.45, -1.18, 0, 'keys', { hair: 1, item: 0, top: 4, topC: 1 }, 0.12, 1.62);
      crowd(E, E.opt.hi ? 7 : 4, 4.1, -1.5, -0.5, ['clap', 'up', 'clap', 'dance']);
      crowd(E, E.opt.hi ? 7 : 4, 4.1, 0.42, 1.5, ['up', 'clap', 'idle', 'dance', 'clap']);
      const q = [
        [-4.4, -2.6],
        [4.4, -2.6],
        [5.2, 4.4],
        [-5.2, 4.4],
      ];
      q.forEach(p => pole(E, ...p, 4));
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 3],
        [1, 2],
        [0, 3],
      ])
        E.str([...q[a], 3.9], [...q[b], 3.9], 10, 0.7);
      E.up('note', 0.1, -0.6, 2, 8, [2.2, 1.3, 0.3, 0.18], 0.7);
      E.lamp(-1.6, 0.6, 2.7, 6, '#ffd9a0');
      E.lamp(1.8, 0.5, 2.7, 6, '#ffb0c4');
      E.lamp(0, 3.4, 2.8, 4);
      E.solid(0, -0.9, 1.5);
      E.solid(-1.9, -1, 1.2);
      E.solid(1.9, -1, 1.2);
    },
  },
};
