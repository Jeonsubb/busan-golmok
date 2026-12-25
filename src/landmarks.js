import * as THREE from 'three';
import { Fire, Niagara, KC } from './fire.js';
import { led } from './led.js';
import { Geo, matV, matP, part, U, lerp, clamp, rng } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// solo면 C.D.lm에 적힌 명소만 짓고 덩어리를 돌려준다 (thumb.js가 수첩 그림을 찍을 때 쓴다)
export function buildLandmarks(C, solo) {
  const g = new Geo(),
    gl = new Geo(),
    L = {};
  C.D.lm.forEach(l => (L[l.id] = l));
  const m = C.m,
    P = (la, lo) => [(lo - m.lon0) * m.kx, -(la - m.lat0) * m.kz];
  C.L = L;
  const at = (id, f) => {
      const l = L[id];
      if (!l) return;
      let y = Math.max(C.T(l.x, l.z), 0.3);
      l.y = y;
      f(l.x, y, l.z, l);
    },
    solid = (x, z, w, d, top, r = 0) => C.addBox(x, z, w / 2, d / 2, r, top, 3);
  const pine = (x, y, z, s = 1) =>
    g
      .cyl(0.1 * s, 0.7 * s, x, y, z, '#6b4e38', 5)
      .cone(0.7 * s, 1.3 * s, x, y + 0.5 * s, z, '#3f7a48', 7)
      .cone(0.5 * s, 1.1 * s, x, y + 1.1 * s, z, '#4a8a50', 7);
  // 방향이 있는 명소. 정면을 +z로 두고 지은 다음 통째로 돌려 놓는다
  const loc = (id, f) =>
    at(id, (x, y, z, l) => {
      const r = l.rot,
        c = Math.cos(r),
        s = Math.sin(r),
        W = (a, b) => [x + a * c + b * s, z - a * s + b * c],
        p = new Geo(),
        q = new Geo();
      f(p, q, {
        W,
        y,
        r,
        solid: (a, b, w, d, t, k = 0) => {
          const [X, Z] = W(a, b);
          solid(X, Z, w, d, y + t, r + k);
        },
        sign: (t, w, h, a, u, b, ...k) => {
          const [X, Z] = W(a, b);
          return C.sign(t, w, h, X, y + u, Z, r, ...k);
        },
      });
      g.put(p, x, y, z, r);
      gl.put(q, x, y, z, r);
    });
  // 부산역. 길 쪽으로 불룩한 유리벽, 얇고 넓은 지붕, 양옆 계단. 앞은 광장이고 중앙대로를 건너면 초량이다
  loc('busanstation', (g, gl, o) => {
    const HW = 6.6,
      N = 20,
      w = (HW * 2) / N,
      B = 1.5,
      f = x => -0.2 + 0.95 * (1 - (x / HW) ** 2),
      ry = x => Math.atan((1.9 * x) / HW / HW),
      hd = '#3d4245';
    g.box(15, 0.5, 6.6, 0, -0.43, 4.05, '#d5cec0').box(15.2, 0.44, 0.16, 0, -0.36, 7.33, '#b3ac9e');
    for (let i = -3; i <= 3; i++) g.box(0.06, 0.012, 6.3, i * 2.1, 0.07, 4.1, '#beb6a7');
    for (let i = 0; i < 3; i++) g.box(14.8, 0.012, 0.06, 0, 0.07, 2.5 + i * 1.9, '#beb6a7');
    g.box(0.26, 0.02, 5.2, -0.6, 0.07, 4.6, '#dcae3c').box(9.6, 0.02, 0.26, -0.6, 0.071, 6.9, '#dcae3c');
    // 아랫단과 드나드는 문, 차양
    g.box(13.6, B - 0.08, 4.7, 0, 0, -0.85, '#666b6d').box(13.9, 0.1, 4.95, 0, B - 0.08, -0.82, '#8b8f90');
    o.solid(0, -0.85, 13.6, 4.7, B);
    g.box(4.5, 1.24, 0.06, 0, 0.06, 1.52, '#1a2124');
    for (let i = 0; i < 6; i++) g.box(0.05, 1.24, 0.1, -1.95 + i * 0.78, 0.06, 1.54, '#a4afb4');
    g.box(4.6, 0.07, 0.12, 0, 1.22, 1.55, '#a4afb4');
    gl.box(4.3, 0.05, 0.05, 0, 1.12, 1.56, '#ffe7bd');
    g.box(5.3, 0.1, 0.95, 0, 1.36, 1.95, hd);
    for (const s of [-1, 1]) g.cyl(0.05, 1.34, s * 2.4, 0.05, 2.3, '#72797c', 8);
    // 계단
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const h = 0.07 + ((i + 1) * (B - 0.07)) / 7,
          z = 3.36 - i * 0.27;
        g.box(2.7, h, 0.27, s * 4.55, 0, z, i % 2 ? '#d8d2c5' : '#cdc6b8');
        o.solid(s * 4.55, z, 2.7, 0.28, h);
      }
      for (const k of [-1.32, 0, 1.32]) {
        const x = s * 4.55 + k;
        g.bar(V(x, 0.72, 3.5), V(x, 2.1, 1.55), 0.045, hd);
        for (const t of [0.05, 0.5, 0.95]) g.box(0.04, 0.6, 0.04, x, lerp(0.1, 1.5, t), lerp(3.45, 1.6, t), hd);
      }
      // 화단
      g.box(1.15, 0.5, 2.7, s * 6.75, 0, 2.7, '#8f8779');
      o.solid(s * 6.75, 2.7, 1.15, 2.7, 0.5);
      for (let i = 0; i < 5; i++)
        g.ico(0.36, s * 6.75 + (i % 2 ? 0.14 : -0.14), 0.66, 1.7 + i * 0.5, ['#4d8a4c', '#5b9a52'][i % 2], 0.8, 1);
      for (let i = 0; i < 12; i++)
        g.ball(
          0.05,
          s * 6.75 + Math.sin(i * 2.4) * 0.36,
          0.9 + 0.05 * Math.sin(i),
          1.6 + i * 0.19,
          ['#d8343a', '#f0a3b3', '#fff1d6'][i % 3],
          1,
          1,
          1,
          5,
        );
    }
    // 유리 엘리베이터
    g.box(1.02, 2.9, 1.07, -3.05, 0.05, 1.7, '#a3c4d1')
      .box(1.26, 0.1, 1.31, -3.05, 2.95, 1.7, '#8b8f90')
      .box(1.2, 0.1, 1.25, -3.05, 0.03, 1.7, '#8b8f90');
    for (const a of [-1, 1])
      for (const b of [-1, 1]) g.box(0.07, 2.9, 0.07, -3.05 + a * 0.51, 0.05, 1.7 + b * 0.535, '#eef2f3');
    for (let i = 1; i < 5; i++) g.box(1.08, 0.04, 1.13, -3.05, 0.05 + i * 0.58, 1.7, '#eef2f3');
    g.box(0.72, 1.24, 0.03, -3.05, 0.12, 2.245, '#5e6b71')
      .box(0.31, 1.18, 0.03, -3.22, 0.12, 2.262, '#d6e0e4')
      .box(0.31, 1.18, 0.03, -2.88, 0.12, 2.262, '#d6e0e4');
    gl.box(0.92, 0.05, 0.02, -3.05, 2.86, 2.25, '#ffe9c6')
      .box(0.02, 0.05, 0.92, -2.51, 2.86, 1.7, '#ffe9c6')
      .box(0.02, 0.05, 0.92, -3.59, 2.86, 1.7, '#ffe9c6');
    o.solid(-3.05, 1.7, 1.1, 1.15, 3.05);
    // 유리벽. 밤에는 안쪽 불빛이 비친다
    const lit = new Geo();
    lit.box(4.4, 1.1, 0.02, 0, 0.08, 1.555, '#ffd592');
    for (let i = 0; i < N; i++) {
      const x = -HW + (i + 0.5) * w,
        z = f(x),
        r = ry(x),
        k = 0.32 * (1 - (x / HW) ** 2),
        c = ['#84a8b8', '#7a9fb0', '#8fb1c0'][(i * 7) % 3];
      lit.box(
        w * 1.08,
        2.1,
        0.02,
        x,
        B + 0.03,
        z + 0.035,
        ['#ffd28a', '#ffc873', '#ffdc9f', '#f7bd66'][(i * 5) % 4],
        r,
      );
      g.box(w * 1.03, 2.2, z + 3, x, B, (z - 3) / 2 - 0.05, c).box(w * 1.08, 2.2, 0.07, x, B, z, c, r);
      for (const t of [0, 0.5]) {
        const a = x - w / 2 + t * w;
        g.box(0.035, 2.2, 0.05, a, B, f(a) + 0.05, '#e2eaed', ry(a));
      }
      for (let j = 0; j < 6; j++) g.box(w * 1.08, 0.03, 0.05, x, B + 0.02 + j * 0.42, z + 0.045, '#e2eaed', r);
      g.box(w * 1.1, 0.13, 0.15, x, B + 2.16, z + 0.05, '#3a83b6', r).box(
        w * 1.05,
        0.62,
        z + 2.75,
        x,
        B + 2.28,
        (z - 3.25) / 2,
        '#46565f',
      );
      for (const s of [-1, 1])
        if (i % 2 == 0) g.bar(V(x, B + 2.28, z + 0.08), V(x + s * w * 0.42, B + 2.92 + k, z + 0.85), 0.05, '#eef1f2');
      g.box(w * 1.08, 0.15, z + 4.75, x, B + 2.86 + k, (z - 2.35) / 2, '#b9b7b2').box(
        w * 1.13,
        0.2,
        0.1,
        x,
        B + 2.84 + k,
        z + 1.2,
        '#8a8883',
        r,
      );
      for (const u of [0.75, 1.5]) gl.box(w * 0.9, 0.04, 0.03, x, B + u, z + 0.06, '#ffe9c6', r);
    }
    o.solid(0, -1, 13, 4.1, B + 3);
    {
      const p = new Geo(),
        m = part(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false })),
        [X, Z] = o.W(0, 0);
      p.put(lit, X, o.y, Z, o.r);
      const q = new THREE.Mesh(p.geo(), m);
      C.scene.add(q);
      C.tick.push(() => {
        q.visible = (m.opacity = U.night.value * 0.36) > 0.01;
      });
    }
    // 역 이름
    {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 224;
      const q = c.getContext('2d');
      q.fillStyle = '#fff';
      q.textAlign = 'center';
      q.font = '800 138px Pretendard';
      q.letterSpacing = '14px';
      q.fillText('부산역', 327, 132);
      q.font = '600 41px Pretendard';
      q.letterSpacing = '1px';
      q.fillText('Busan Station', 320, 196);
      const T = new THREE.CanvasTexture(c);
      T.colorSpace = THREE.SRGBColorSpace;
      T.anisotropy = 8;
      const m = new THREE.Mesh(
          new THREE.PlaneGeometry(3.5, 1.225),
          part(new THREE.MeshBasicMaterial({ map: T, transparent: true, depthWrite: false })),
        ),
        [X, Z] = o.W(-0.4, f(0.4) + 0.17);
      m.position.set(X, o.y + B + 1.36, Z);
      m.rotation.y = o.r;
      C.scene.add(m);
    }
    // 가로등, 벤치, 소나무, 꽃밭
    for (const x of [-6.9, 6.9]) {
      g.cyl(0.05, 2.5, x, 0.05, 6.3, '#4a5257', 8).box(0.5, 0.05, 0.12, x, 2.5, 6.3, '#4a5257');
      gl.box(0.42, 0.04, 0.1, x, 2.47, 6.3, '#ffe9b0');
    }
    for (const x of [2.4, 4.2]) {
      g.box(1.1, 0.06, 0.36, x, 0.36, 5.6, '#a9743f');
      for (const s of [-1, 1]) g.box(0.06, 0.3, 0.32, x + s * 0.42, 0.06, 5.6, '#4a5257');
      o.solid(x, 5.6, 1.1, 0.36, 0.42);
    }
    g.cyl(0.95, 0.3, 6.1, 0.03, 4.9, '#a39b8b', 18).cyl(0.86, 0.05, 6.1, 0.33, 4.9, '#6b5a43', 18);
    o.solid(6.1, 4.9, 1.6, 1.6, 0.35);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        r = 0.13 * Math.sqrt(i);
      g.ball(
        0.08,
        6.1 + Math.cos(a) * r,
        0.42 + 0.05 * Math.sin(i * 3),
        4.9 + Math.sin(a) * r,
        ['#d8343a', '#f0a3b3', '#fff1d6', '#5b9a52', '#5b9a52'][i % 5],
        0.9,
        1,
        1,
        6,
      );
    }
    // 건널목. 길 건너가 첫 도장이다
    for (let i = 0; i < 7; i++) g.box(1.9, 0.012, 0.2, -0.6, 0.082, 7.72 + i * 0.34, '#f3f2ec');
    // 광장을 오가는 사람과 서 있는 사람 (crowd.js)
    const pa = (...L) => {
      const p = [];
      for (let i = 1; i < L.length; i++) {
        const [a, b] = [L[i - 1], L[i]],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let k = i > 1 ? 1 : 0; k <= n; k++) {
          const [x, z] = o.W(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n));
          p.push([x, 0, z]);
        }
      }
      return { p, w: 0, f: 1 };
    };
    C.paths = [
      pa([0.9, 1.9], [1, 3.6], [3, 4.9], [9, 5.6]),
      pa([-1.2, 1.9], [-1.6, 3.4], [-3.4, 4.5], [-4.4, 6.4], [-9, 6.5]),
      pa([1.7, 1.9], [1.4, 3.9], [-1, 4.5], [-3.6, 6], [-9, 6.3]),
      pa([-9, 6.2], [-3.4, 4.9], [2, 4.3], [9, 5.2]),
      pa([4.5, 1.2], [4.5, 3.9], [3.3, 4.7], [-3, 4.8], [-9, 6]),
      pa([-4.6, 1.2], [-4.6, 3.8], [-2.4, 4.4], [4, 4.6], [9, 5.4]),
    ];
    C.stand = [
      [3.3, 3.4, -2.5, 1],
      [2.5, 3, 0.7, 1],
      [-3, 3.2, 1.2, 1],
      [4.9, 1.05, 0.3, 0],
      [5.2, 3.75, 3.1, 2],
      [-2.2, 3.6, -1.9, 0],
      [-5.4, 1, 0.1, 2],
    ].map(([a, b, k, g]) => {
      const [x, z] = o.W(a, b);
      return { x, z, y: C.ground(x, z, o.y + (b < 1.2 ? B + 0.1 : 0.2), 0.6), a: o.r + k, g };
    });
  });
  at('tower', (x, y, z) => {
    g.cyl(1.5, 0.5, x, y, z, '#d9d3c5', 14)
      .cyl(0.42, 7.4, x, y + 0.4, z, '#f2f0ea', 14, 0.34)
      .cyl(0.9, 0.35, x, y + 7.6, z, '#e7e4db', 14, 1.15)
      .cyl(1.15, 0.75, x, y + 7.95, z, '#3d5a6b', 14)
      .cyl(1.25, 0.18, x, y + 8.7, z, '#f2f0ea', 14)
      .giwa(2.5, 2.5, 0.9, x, y + 8.9, z, '#6b7a80', 0.4, 0.1)
      .cyl(0.06, 1.6, x, y + 9.7, z, '#c33b30', 6);
    for (let i = 0; i < 12; i++)
      gl.ball(0.07, x + Math.cos(i * 0.5236) * 1.2, y + 8.55, z + Math.sin(i * 0.5236) * 1.2, '#ffe2a0', 1, 1, 1, 5);
    solid(x, z, 1.5, 1.5, y + 7.5);
  });
  at('lct', (x, y, z) => {
    const T = (a, b, h, w) => {
      g.box(w, h, w * 0.8, x + a, y, z + b, '#8db4c7', 0.35).box(
        w * 1.03,
        0.25,
        w * 0.83,
        x + a,
        y + h,
        z + b,
        '#dfe8ec',
        0.35,
      );
      for (let i = 1; i < h / 1.6; i++) g.box(w * 1.02, 0.09, w * 0.82, x + a, y + i * 1.6, z + b, '#dfe8ec', 0.35);
      solid(x + a, z + b, w, w * 0.8, y + h, 0.35);
      for (let i = 0; i < 18; i++) {
        const k = i / 18;
        gl.box(
          0.1,
          0.12,
          0.05,
          x + a + ((i % 5) - 2) * w * 0.17,
          y + 1 + k * (h - 2),
          z + b - w * 0.47,
          '#ffe3a6',
          0.35,
        );
      }
    };
    T(-3.2, 0.6, 17, 2.5);
    T(0.2, -1.4, 15, 2.3);
    T(3.2, 0.8, 20, 2.6);
    g.box(9, 1.4, 4, x, y, z + 0.3, '#cfd8da');
  });
  at('nurimaru', (x, y, z) => {
    g.cyl(2.2, 0.2, x, y, z, '#d8d2c2', 18)
      .cyl(1.7, 1.1, x, y + 0.2, z, '#9cc0cc', 18)
      .cyl(2.4, 0.5, x, y + 1.3, z, '#dfe4e4', 18, 1.1)
      .cyl(0.9, 0.3, x, y + 1.8, z, '#c9d2d3', 14, 0.4);
    for (let i = 0; i < 12; i++)
      g.cyl(0.07, 1.1, x + Math.cos(i * 0.5236) * 1.95, y + 0.2, z + Math.sin(i * 0.5236) * 1.95, '#8c6b4b', 6);
    solid(x, z, 3, 3, y + 1.8);
    for (let i = 0; i < 4; i++) pine(x + Math.cos(i * 1.6 + 0.5) * 3.3, y, z + Math.sin(i * 1.6 + 0.5) * 3.3);
  });
  at('lighthouse', (x, y, z) => {
    g.cyl(0.75, 0.4, x, y, z, '#d9d3c5', 14)
      .cyl(0.5, 4.4, x, y + 0.3, z, '#f7f6f2', 14, 0.34)
      .cyl(0.52, 0.14, x, y + 4.7, z, '#c43b2f', 14)
      .cyl(0.3, 0.6, x, y + 4.84, z, '#ffe9a8', 10)
      .cone(0.42, 0.5, x, y + 5.44, z, '#c43b2f', 12);
    solid(x, z, 0.9, 0.9, y + 4.6);
    const b = new Geo();
    b.cone(1.6, 16, 0, -16, 0, '#ffeebb', 10);
    const q = b.geo();
    const o = new THREE.Mesh(
      q,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    o.position.set(x, y + 5.1, z);
    C.scene.add(o);
    C.tick.push(() => {
      o.material.opacity = U.night.value * 0.22;
      o.rotation.set(Math.PI / 2 - 0.04, 0, U.time.value * 0.7, 'XYZ');
      o.visible = U.night.value > 0.05;
    });
  });
  at('oryukdo', (x, y, z) => {
    const r = rng(4);
    for (const [a, b, s] of [
      [0, 0, 1.9],
      [3.4, 1.4, 1.5],
      [6, 3.2, 1.7],
      [8.8, 4.2, 1.3],
      [11.6, 5.8, 1.5],
      [-2.4, -1, 1.2],
    ]) {
      g.ico(s, x + a * 1.3, s * 0.25, z + b * 1.3, '#7f7768', 1.25).ico(
        s * 0.72,
        x + a * 1.3 + 0.3,
        s * 0.95,
        z + b * 1.3,
        '#5b8a55',
        0.7,
      );
      C.addBox(x + a * 1.3, z + b * 1.3, s * 0.6, s * 0.6, 0, s * 1.2);
    }
    g.cyl(0.2, 1.2, x + 11.6 * 1.3, 1.9, z + 5.8 * 1.3, '#f6f5f0', 10, 0.14).cone(
      0.2,
      0.25,
      x + 11.6 * 1.3,
      3.1,
      z + 5.8 * 1.3,
      '#c43b2f',
      8,
    );
  });
  at('asiad', (x, y, z) => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      g.box(1.15, 1.7, 0.6, x + Math.cos(a) * 5.4, y, z + Math.sin(a) * 5.4, '#dfe2e1', -a + Math.PI / 2).box(
        1.2,
        0.14,
        2.6,
        x + Math.cos(a) * 4.9,
        y + 1.9,
        z + Math.sin(a) * 4.9,
        '#f7f8f6',
        -a + Math.PI / 2,
        -0.18,
      );
    }
    g.cyl(3.8, 0.06, x, y + 0.02, z, '#6fa552', 28);
  });
  at('jagalchi', (x, y, z) => {
    g.box(5, 1.7, 2.4, x, y, z, '#9db9c4');
    for (let i = 0; i < 3; i++) {
      const a = x - 1.6 + i * 1.6;
      for (const s of [-1, 1])
        g.box(1, 0.12, 2.9, a + s * 0.42, y + 1.95 + (i == 1 ? 0.35 : 0), z, '#f4f5f2', 0, 0, s * 0.42);
    }
    solid(x, z, 5, 2.4, y + 1.8);
    C.sign('자갈치시장', 3.2, 0.62, x, y + 1.25, z - 1.23, Math.PI, '#c0392b');
    for (let i = 0; i < 5; i++) {
      const a = x - 3 + i * 1.5;
      g.box(1.1, 0.5, 0.8, a, y, z - 2.1, '#c9b28a')
        .cone(0.8, 0.4, a, y + 1.1, z - 2.1, ['#d6493a', '#2f77b8', '#e0a52e', '#3f8a5c', '#d6493a'][i], 8)
        .cyl(0.04, 1.1, a, y, z - 2.1, '#888', 5);
    }
  });
  at('bifc', (x, y, z) => {
    g.box(2.6, 16, 2.6, x, y, z, '#6e95ab')
      .box(2.7, 0.3, 2.7, x, y + 16, z, '#e4eaec')
      .box(1.6, 1.2, 1.6, x, y + 16.3, z, '#86a8ba');
    for (let i = 1; i < 14; i++) g.box(2.66, 0.08, 2.66, x, y + i * 1.14, z, '#c9d6dc');
    solid(x, z, 2.6, 2.6, y + 16.3);
    for (let i = 0; i < 26; i++) gl.box(0.24, 0.14, 2.68, x - 1 + ((i * 7) % 9) * 0.25, y + 1 + i * 0.56, z, '#ffe1a0');
  });
  at('dadaepo', (x, y, z) => {
    g.cyl(2.7, 0.14, x, y, z, '#c8c2b3', 26).cyl(2.4, 0.06, x, y + 0.14, z, '#6fb1bf', 26);
    const w = new Geo();
    for (let i = 0; i < 16; i++)
      w.cyl(0.05, 1, Math.cos(i * 0.3927) * 1.8, 0, Math.sin(i * 0.3927) * 1.8, '#dff4f7', 5, 0.015);
    w.cyl(0.1, 2.2, 0, 0, 0, '#dff4f7', 6, 0.02);
    const o = new THREE.Mesh(
      w.geo(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }),
    );
    o.position.set(x, y + 0.2, z);
    C.scene.add(o);
    C.tick.push(() => {
      o.scale.y = 0.6 + Math.abs(Math.sin(U.time.value * 0.9)) * 1.5;
    });
  });
  at('cheongsapo', (x, y, z) => {
    const s = P(35.1592, 129.1928);
    for (const [k, c] of [
      [0, '#f6f5f0'],
      [1, '#c83c30'],
    ]) {
      const a = s[0] + k * 2.2,
        b = s[1] + 3.4;
      g.box(1.6, 0.7, 4.4, a, -0.25, b - 1.6, '#b3b0a7')
        .cyl(0.3, 1.9, a, 0.45, b, c, 10, 0.2)
        .cyl(0.28, 0.1, a, 2.35, b, c, 10)
        .cyl(0.15, 0.3, a, 2.45, b, '#ffe9a8', 8)
        .cone(0.22, 0.24, a, 2.75, b, c, 8);
    }
  });
  at('gimhae', (x, y, z) => {
    const r = 0.14;
    g.box(2.4, 0.05, 46, x, y + 0.03, z, '#6d7274', r);
    for (let i = -10; i <= 10; i++)
      g.box(0.14, 0.06, 1.1, x + Math.sin(r) * i * 2.1, y + 0.04, z + Math.cos(r) * i * 2.1, '#efefec', r);
    g.box(3, 1.6, 10, x + 6, y, z + 3, '#d5dadb', r)
      .box(3.4, 0.2, 10.4, x + 6, y + 1.6, z + 3, '#8ea4ae', r)
      .cyl(0.4, 3.2, x + 6, y, z - 6, '#dfe2e2', 10)
      .cyl(0.8, 0.6, x + 6, y + 3.2, z - 6, '#5a7c8e', 10, 1);
    solid(x + 6, z + 3, 3, 10, y + 1.8, r);
    const p = new Geo();
    p.cyl(0.34, 3.2, 0, -1.6, 0, '#f7f8f7', 12, 0.34, 0, Math.PI / 2)
      .ball(0.34, 0, 0, 1.6, '#f7f8f7', 1, 1, 1.6)
      .cone(0.34, 1, 0, -0.5, -2.1, '#f7f8f7', 12, 0, -Math.PI / 2)
      .box(4.2, 0.07, 0.8, 0, -0.1, 0, '#dde2e4')
      .box(1.5, 0.06, 0.45, 0, 0.1, -2.2, '#dde2e4')
      .box(0.07, 0.95, 0.7, 0, 0.2, -2.2, '#d0503c')
      .cyl(0.17, 0.6, 1, -0.55, 0.3, '#8c979d', 8, 0.17, 0, Math.PI / 2)
      .cyl(0.17, 0.6, -1, -0.55, 0.3, '#8c979d', 8, 0.17, 0, Math.PI / 2);
    const o = p.mesh(matV);
    C.scene.add(o);
    C.tick.push(() => {
      const t = (U.time.value % 48) / 48,
        s = -22 + t * t * 620,
        h = Math.max(0, s - 14);
      o.position.set(x - Math.sin(r) * s, y + 0.5 + h * 0.24 + h * h * 0.0002, z - Math.cos(r) * s);
      o.rotation.set(h > 0 ? -0.2 : 0, r + Math.PI, 0, 'YXZ');
    });
  });
  if (solo) return { g, gl };
  // 광안대교 · 부산항대교
  const deck = (re, la, lo) => {
    const c = P(la, lo);
    let best = null,
      bd = 1e9;
    for (const n in C.named)
      if (re.test(n))
        for (const p of C.named[n])
          for (let i = 0; i < p.length; i++) {
            const d = Math.hypot(p[i][0] - c[0], p[i][2] - c[1]);
            if (d < bd) {
              bd = d;
              best = [n, i, p];
            }
          }
    return best;
  };
  const all = re =>
    Object.keys(C.named)
      .filter(n => re.test(n))
      .flatMap(n => C.named[n].flat());
  const near = (A, x, z) =>
    A.reduce(
      (b, p) => {
        const d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
        return d < b[0] ? [d, p] : b;
      },
      [1e9, null],
    )[1];
  const bulbs = [],
    LD = [];
  const bridge = (re, la, lo, S, H, susp) => {
    const b = deck(re, la, lo);
    if (!b) {
      console.warn('다리 없음', re);
      return null;
    }
    const [, i, p] = b,
      A = all(re),
      a = p[Math.max(0, i - 2)],
      e = p[Math.min(p.length - 1, i + 2)],
      o = p[i],
      dx = e[0] - a[0],
      dz = e[2] - a[2],
      l = Math.hypot(dx, dz) || 1,
      ux = dx / l,
      uz = dz / l,
      nx = -uz,
      nz = ux,
      W = 1.75,
      pt = s => {
        const q = near(A, o[0] + ux * s, o[2] + uz * s);
        return V(o[0] + ux * s, q[1], o[2] + uz * s);
      };
    const y0 = pt(0).y;
    for (const s of [-S, S]) {
      const q = pt(s);
      for (const k of [-1, 1]) {
        g.box(
          0.5,
          q.y + H + 3,
          0.5,
          q.x + nx * W * k,
          -3,
          q.z + nz * W * k,
          susp ? '#dfe6ea' : '#e8e5dc',
          Math.atan2(ux, uz),
        );
        if (!susp)
          g.bar(V(q.x + nx * W * k, q.y + H * 0.55, q.z + nz * W * k), V(q.x, q.y + H + 0.6, q.z), 0.36, '#e8e5dc');
      }
      for (const h of susp ? [1.6, H * 0.55, H - 0.4] : [H * 0.55])
        g.box(W * 2, 0.35, 0.35, q.x, q.y + h, q.z, '#d2dbe0', Math.atan2(ux, uz));
      g.box(W * 2 + 1.6, 0.9, 2, q.x, -0.6, q.z, '#a9adab', Math.atan2(ux, uz));
      if (susp) {
        for (const k of [-1, 1])
          LD.push([
            V(q.x + nx * W * k, q.y - 0.4, q.z + nz * W * k),
            V(q.x + nx * W * k, q.y + H + 0.02, q.z + nz * W * k),
            0.53,
            3,
          ]);
        for (const h of [1.6, H * 0.55, H - 0.4])
          LD.push([
            V(q.x - nx * W, q.y + h + 0.18, q.z - nz * W),
            V(q.x + nx * W, q.y + h + 0.18, q.z + nz * W),
            0.38,
            3,
          ]);
        const e = pt(s * 1.87);
        g.box(W * 2 + 1.1, e.y + 0.5, 2.3, e.x, -0.6, e.z, '#c3c5c0', Math.atan2(ux, uz)).box(
          W * 2 + 1.5,
          0.16,
          2.6,
          e.x,
          e.y - 0.14,
          e.z,
          '#aeb1ad',
          Math.atan2(ux, uz),
        );
      }
    }
    // 복층 상판을 받치는 트러스
    if (susp) {
      const n = 46,
        at = (i, h, k) => {
          const q = pt(((i / n) * 2 - 1) * S * 1.82);
          return V(q.x + nx * W * 0.93 * k, q.y + h, q.z + nz * W * 0.93 * k);
        };
      for (const k of [-1, 1])
        for (let i = 0; i < n; i++) {
          const a = at(i, -0.16, k),
            b = at(i + 1, -0.16, k),
            m = at(i + 0.5, -0.66, k);
          g.bar(a, m, 0.05, '#cdd6da').bar(m, b, 0.05, '#cdd6da');
          LD.push([a, m, 0.065, 2], [m, b, 0.065, 2]);
          if (i) g.bar(at(i - 0.5, -0.66, k), m, 0.09, '#b9c3c8');
        }
      for (let i = 0; i < n; i++) {
        const a = at(i + 0.02, -0.7, 0),
          b = at(i + 0.98, -0.7, 0),
          l = a.distanceTo(b);
        g.box(
          W * 1.86,
          0.05,
          l + 0.03,
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          (a.z + b.z) / 2,
          '#8f979b',
          Math.atan2(ux, uz),
        );
      }
    }
    for (const k of [-1, 1]) {
      const off = (v, h) => V(v.x + nx * W * k, h, v.z + nz * W * k);
      if (susp) {
        const c = s => {
          const a = Math.abs(s);
          const y = pt(s).y;
          return a <= S ? y + 1 + (H - 1) * (s / S) ** 2 : y + 0.3 + (H - 0.3) * (1 - (a - S) / (S * 0.85)) ** 2;
        };
        let pr = null;
        for (let s = -S * 1.85; s <= S * 1.85 + 0.01; s += S / 14) {
          const v = off(pt(s), c(s));
          if (pr) {
            g.bar(pr, v, 0.13, '#e6edf0');
            LD.push([pr, v, 0.15, 0]);
          }
          const lo = off(pt(s), pt(s).y);
          g.bar(lo, v, 0.04, '#dfe6ea');
          if (v.y - lo.y > 0.4) LD.push([lo, v, 0.062, 1]);
          pr = v;
        }
      } else
        for (const s of [-S, S]) {
          const q = pt(s);
          for (let j = 1; j <= 9; j++)
            for (const d of [-1, 1]) {
              const v = pt(s + d * j * S * 0.105);
              g.bar(V(q.x, q.y + H * (0.55 + 0.045 * j), q.z), off(v, v.y), 0.05, '#f1efe8');
              if (j % 2) bulbs.push([v.x + nx * W * k, v.y + 0.2, v.z + nz * W * k, j / 9]);
            }
        }
    }
    return { x: o[0], y: y0, z: o[2], S, H, W, ux, uz, nx, nz };
  };
  C.gwangan = bridge(/광안대로/, 35.1478, 129.1289, 13, 9, true);
  C.harbor = bridge(/부산항대교/, 35.1036, 129.0603, 13, 10, false);
  if (bulbs.length) {
    const o = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(0.15, 0),
        new THREE.MeshBasicMaterial(),
        bulbs.length,
      ),
      M = new THREE.Matrix4(),
      c = new THREE.Color();
    bulbs.forEach((b, i) => {
      M.makeTranslation(b[0], b[1], b[2]);
      o.setMatrixAt(i, M);
      o.setColorAt(i, c.set('#fff'));
    });
    o.frustumCulled = false;
    C.scene.add(o);
    let t = 0;
    C.tick.push(dt => {
      o.visible = U.night.value > 0.15;
      if (!o.visible || (t += dt) < 0.08) return;
      t = 0;
      bulbs.forEach((b, i) => {
        c.setHSL((b[3] * 0.45 + U.time.value * 0.03) % 1, 0.75, 0.62);
        o.setColorAt(i, c);
      });
      o.instanceColor.needsUpdate = true;
    });
  }
  // 송도 케이블카
  {
    const a = P(35.0763, 129.0237),
      b = P(35.061, 129.0195),
      A = V(a[0], C.T(...a) + 5, a[1]),
      B = V(b[0], C.T(...b) + 5, b[1]);
    for (const p of [A, B])
      g.box(1.8, 4.2, 1.8, p.x, p.y - 5, p.z, '#d7dcdc').box(2.2, 0.3, 2.6, p.x, p.y - 0.8, p.z, '#c43b2f');
    const mid = V().lerpVectors(A, B, 0.5);
    mid.y += 3;
    g.box(0.5, mid.y + 2, 0.5, mid.x, -2, mid.z, '#c9cfd0');
    const dir = V().subVectors(B, A).setY(0).normalize(),
      n = V(-dir.z, 0, dir.x);
    for (const s of [-0.6, 0.6])
      for (const [p, q] of [
        [A, mid],
        [mid, B],
      ])
        g.bar(p.clone().addScaledVector(n, s), q.clone().addScaledVector(n, s), 0.045, '#555d62');
    const k = new Geo();
    k.box(0.62, 0.62, 0.62, 0, -1, 0, '#ffffff')
      .box(0.64, 0.3, 0.64, 0, -0.82, 0, '#33505f')
      .box(0.05, 0.45, 0.05, 0, -0.4, 0, '#555');
    const o = new THREE.InstancedMesh(k.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }), 16),
      M = new THREE.Matrix4(),
      v = V(),
      c = new THREE.Color();
    o.frustumCulled = false;
    for (let i = 0; i < 16; i++) o.setColorAt(i, c.set(['#ffffff', '#f2b134', '#e2604a', '#8fc6d8'][i % 4]));
    C.scene.add(o);
    C.tick.push(() => {
      for (let i = 0; i < 16; i++) {
        let t = (i / 16 + U.time.value * 0.008) % 1,
          s = -0.6;
        t *= 2;
        if (t > 1) {
          t = 2 - t;
          s = 0.6;
        }
        t < 0.5 ? v.lerpVectors(A, mid, t * 2) : v.lerpVectors(mid, B, t * 2 - 1);
        v.addScaledVector(n, s);
        M.makeTranslation(v.x, v.y, v.z);
        o.setMatrixAt(i, M);
      }
      o.instanceMatrix.needsUpdate = true;
    });
  }
  // 해운대·광안리 파라솔, 항구의 배와 크레인
  {
    const r = rng(12),
      cs = ['#d6493a', '#2f77b8', '#e9b93c', '#f4f1e8'];
    for (const [la, lo] of [
      [35.1585, 129.1599],
      [35.1532, 129.1189],
      [35.1786, 129.1997],
      [35.0759, 129.0169],
      [35.0465, 128.9628],
    ]) {
      const [x, z] = P(la, lo);
      let n = 0;
      for (let i = 0; i < 500 && n < 22; i++) {
        const a = x + (r() - 0.5) * 44,
          b = z + (r() - 0.5) * 44,
          h = C.T(a, b);
        if (C.cell(C.lc, a, b) == 4 && h > 0.25 && h < 1.2) {
          n++;
          g.cyl(0.03, 0.9, a, h, b, '#eee', 4)
            .cone(0.55, 0.28, a, h + 0.85, b, cs[n % 4], 8)
            .box(0.3, 0.08, 0.75, a + 0.5, h, b, '#f6f2e6', 0.3);
        }
      }
    }
    const S = [
      [35.108, 129.062],
      [35.098, 129.075],
      [35.088, 129.05],
      [35.12, 129.075],
      [35.07, 129.03],
      [35.075, 128.8],
    ];
    S.forEach(([la, lo], i) => {
      const [x, z] = P(la, lo),
        t = new Geo();
      t.box(1.7, 0.9, 7, 0, -0.2, 0, '#2f4d66')
        .box(1.7, 0.12, 7, 0, 0.7, 0, '#a8503c')
        .box(1.3, 1.6, 1, 0, 0.8, -2.6, '#f2f0e8');
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 3; b++)
          t.box(
            0.42,
            0.42 * (1 + ((a + b + i) % 3)),
            1.05,
            -0.5 + b * 0.5,
            0.82,
            -1.2 + a * 1.15,
            ['#c65a3c', '#3b7ea1', '#d9a637', '#5d8f6b'][(a * b + a + i) % 4],
          );
      const o = t.mesh(matV);
      C.scene.add(o);
      C.tick.push(() => {
        const k = U.time.value * 0.02 + i;
        o.position.set(x + Math.cos(k) * 3, Math.sin(U.time.value * 0.8 + i) * 0.05, z + Math.sin(k) * 3);
        o.rotation.y = -k * 0.2 + i;
      });
      if (C.T(x, z) > 0) o.visible = false;
    });
    for (const [la, lo] of [
      [35.1175, 129.0615],
      [35.117, 129.066],
      [35.1105, 129.0835],
      [35.111, 129.088],
      [35.0765, 128.79],
      [35.0765, 128.797],
    ]) {
      const [x, z] = P(la, lo),
        y = Math.max(C.T(x, z), 0.4);
      for (const a of [-1, 1]) for (const b of [-0.8, 0.8]) g.box(0.16, 4, 0.16, x + a, y, z + b, '#cf5a34');
      g.box(2.3, 0.2, 1.8, x, y + 3.9, z, '#cf5a34')
        .box(0.3, 0.26, 7, x, y + 4.2, z + 1.4, '#cf5a34')
        .bar(V(x, y + 6.4, z), V(x, y + 4.4, z + 4.6), 0.09, '#cf5a34')
        .box(0.2, 2.4, 0.2, x, y + 4, z, '#cf5a34');
    }
  }
  C.scene.add(g.mesh(solo ? matV : matP));
  const gm = part(new THREE.MeshBasicMaterial({ vertexColors: true })),
    go = gl.mesh(gm, false);
  C.scene.add(go);
  C.tick.push(() => gm.color.setScalar(lerp(0.62, 1, U.night.value)));
  // 광안리 불꽃과 나이아가라
  if (C.gwangan) {
    const w = C.gwangan,
      hi = C.opt.hi,
      F = (C.fire = new Fire(C, hi)),
      N = (C.niag = new Niagara(C, w, hi));
    if (LD.length) led(C, LD, w);
    let t = 0;
    C.tick.push((dt, f) => {
      F.px = N.px = C.px;
      const on = !C.hold && U.night.value > 0.75 && Math.hypot(f.x - w.x, f.z - w.z) < 190;
      if (on && (t -= dt) < 0) {
        t = 0.8 + Math.random() * 1.7;
        const a = (Math.random() - 0.5) * 44,
          e = 3 + Math.random() * 9,
          r = Math.random();
        F.shell(w.x + w.ux * a + w.nx * e, w.z + w.uz * a + w.nz * e, 14 + Math.random() * 9, {
          r: 4.5 + Math.random() * 3,
          c: KC[(Math.random() * 7) | 0],
          c2: r < 0.4 ? KC[(Math.random() * 7) | 0] : null,
          k: r > 0.86 ? 'willow' : r > 0.72 ? 'ring' : 'peony',
        });
      }
      F.update(dt);
      N.update(dt, C.px);
    });
  }
}
