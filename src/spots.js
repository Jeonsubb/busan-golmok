// 명소 모형을 도시에 놓는다. 가까이 가면 하나씩 짓고 멀어지면 감춘다. 자리는 tools/place.mjs가 미리 정해 둔다
import * as THREE from 'three';
import { U, lerp, sstep, cut, cover, OCC } from './util.js';
import { Atlas, SG } from './spot.js';
import A from './spotA.js';
import B from './spotB.js';
import C from './spotC.js';
export const MOD = { ...A, ...B, ...C };
// 모형 하나를 조립한다. 정면은 +z, 바닥은 y=0
export function make(id, at) {
  const M = MOD[id];
  if (!M) return null;
  const g = new SG(at),
    gl = new SG(at),
    S = [],
    K = [],
    X = [];
  M[2](g, gl, {
    solid: (x, z, w, d, h, r = 0) => S.push([x, z, w, d, h, r]),
    tick: f => K.push(f),
    add: (m, x, y, z) => {
      m.position.set(x, y, z);
      X.push(m);
    },
  });
  return { g, gl, S, K, X, w: M[0], d: M[1], o: M[3] || {} };
}
export class Spots {
  constructor(C) {
    this.C = C;
    const hi = C.opt.hi;
    this.at = new Atlas(hi);
    this.tex = this.at.tex();
    this.R = hi ? 200 : 96;
    this.gr = new THREE.Group();
    C.scene.add(this.gr);
    this.L = C.D.spots.filter(s => s.m).map(s => ({ s, x: s.m[0], z: s.m[1], rot: s.m[2], y: s.m[3], b: s.m[4] }));
    this.by = new Map(this.L.map(e => [e.s.id, e]));
  }
  // 모형마다 재질을 따로 둔다. 카메라와 주인공 사이에 끼면 주인공이 딛고 선 높이 위로만 비쳐 보인다
  mk(e) {
    const m = cut(new THREE.MeshLambertMaterial({ vertexColors: true, map: this.tex, side: THREE.DoubleSide })),
      f = m.onBeforeCompile;
    e.gh = { value: 0 };
    e.lt = { value: 0 };
    m.onBeforeCompile = s => {
      f.call(m, s);
      s.uniforms.uGh = e.gh;
      s.uniforms.uLt = e.lt;
      s.uniforms.uPp = OCC.uPp;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vGy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGy=(modelMatrix*vec4(position,1.)).y;');
      cover(
        s,
        'uniform float uGh,uLt;uniform vec3 uPp;varying float vGy;',
        'if(uGh>.01)vis(1.-uGh*smoothstep(-.78,-.5,vGy-uPp.y));',
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.83,.6)*uLt;',
      );
    };
    m.customProgramCacheKey = () => 'cutspot';
    return m;
  }
  // a(카메라)에서 b(주인공)로 이은 선이 모형의 덩어리를 지나나
  cross(e, a, b) {
    for (const q of e.S || [])
      for (let i = 0; i <= 12; i++) {
        const t = i / 12,
          g = lerp(0.45, 0.02, t),
          x = lerp(a.x, b.x, t) - q[0],
          z = lerp(a.z, b.z, t) - q[1];
        if (
          lerp(a.y, b.y, t) < q[6] + g &&
          Math.abs(x * q[4] - z * q[5]) < q[2] + g &&
          Math.abs(x * q[5] + z * q[4]) < q[3] + g
        )
          return 1;
      }
    return 0;
  }
  // 도장을 찍은 곳은 밤에 불이 다 들어온다
  glow(e) {
    const m = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: this.tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    e.gm = m;
    return m;
  }
  build(e) {
    const C = this.C,
      t = make(e.s.id, this.at),
      c = Math.cos(e.rot),
      s = Math.sin(e.rot),
      o = (e.o = new THREE.Group()),
      bb = (e.bb = [9, 9, 9, -9, -9, -9]);
    for (let i = 0; i < t.g.p.length; i++) {
      const k = i % 3,
        v = t.g.p[i];
      if (v < bb[k]) bb[k] = v;
      if (v > bb[k + 3]) bb[k + 3] = v;
    }
    // 비탈이면 돌 축대 위에 올린다
    if (!t.o.sea && t.o.pad !== 0) {
      const h = e.y - e.b + 0.3;
      t.g.box(t.w + 0.24, h, t.d + 0.24, 0, -h, 0, h > 0.55 ? '#a29a8b' : '#c4bcab');
      if (h > 0.75)
        for (let k = 1; k < h / 0.34; k++) t.g.box(t.w + 0.26, 0.025, t.d + 0.26, 0, -k * 0.34, 0, '#8b8375');
    }
    const m = (e.m = new THREE.Mesh(t.g.geo(), this.mk(e)));
    m.castShadow = m.receiveShadow = true;
    o.add(m);
    for (const x of t.X) o.add(x);
    if (t.gl.p.length) {
      const q = (e.gl = new THREE.Mesh(t.gl.geo(), this.glow(e)));
      q.visible = false;
      q.renderOrder = 2;
      o.add(q);
    }
    o.position.set(e.x, e.y, e.z);
    o.rotation.y = e.rot;
    e.S = t.S.map(([x, z, w, d, h, r]) => [
      e.x + x * c + z * s,
      e.z - x * s + z * c,
      w / 2,
      d / 2,
      Math.cos(e.rot + r),
      Math.sin(e.rot + r),
      e.y + h,
    ]);
    for (const [x, z, w, d, h, r] of t.S)
      C.addBox(e.x + x * c + z * s, e.z - x * s + z * c, w / 2, d / 2, e.rot + r, e.y + h, 2);
    e.K = t.K;
    e.k = 0;
    this.gr.add(o);
    this.tex.needsUpdate = true;
  }
  // 조명이 땅에 번진 자리. 땅 높이를 따라 깔아서 비탈에서도 뜨지 않는다
  pool(e) {
    const C = this.C,
      B = e.bb,
      R = 3.4,
      c = Math.cos(e.rot),
      s = Math.sin(e.rot),
      x0 = B[0] - R,
      z0 = B[2] - R,
      W = B[3] - B[0] + R * 2,
      D = B[5] - B[2] + R * 2,
      nx = Math.ceil(W / 0.7),
      nz = Math.ceil(D / 0.7),
      P = [],
      K = [],
      I = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const u = x0 + (W * i) / nx,
          v = z0 + (D * j) / nz,
          x = e.x + u * c + v * s,
          z = e.z - u * s + v * c,
          y = C.T(x, z),
          q = Math.hypot(Math.max(B[0] - u, u - B[3], 0), Math.max(B[2] - v, v - B[5], 0)),
          a = y < 0.12 ? 0 : (1 - sstep(0, R, q)) ** 1.6;
        P.push(x, y + 0.1, z);
        K.push(0.62 * a, 0.43 * a, 0.23 * a);
        if (i < nx && j < nz) {
          const k = j * (nx + 1) + i;
          I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    g.setIndex(I);
    g.computeBoundingSphere();
    const o = (e.pl = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }),
    ));
    o.renderOrder = 1;
    this.gr.add(o);
  }
  // 도장을 찍으면 모형이 통통 튄다
  hop(id) {
    const e = this.by.get(id);
    if (e?.o) e.h = 1e-3;
  }
  update(dt, f) {
    let b = null,
      bd = this.R;
    const n = U.night.value,
      L = this.C.uL,
      on = this.C.stamps || {};
    for (const e of this.L) {
      const d = Math.hypot(e.x - f.x, e.z - f.z);
      if (!e.o) {
        if (d < bd) {
          bd = d;
          b = e;
        }
        continue;
      }
      const v = d < this.R * 1.12;
      if (v != e.o.visible) {
        e.o.visible = v;
        if (v) e.k = 0;
      }
      if (!v) {
        if (e.pl) e.pl.visible = false;
        continue;
      }
      if (e.k < 1) {
        e.k = Math.min(1, e.k + dt * 2.2);
        const q = e.k,
          s = 1 - (1 - q) ** 3;
        e.o.scale.set(1, s, 1);
      }
      if (e.h) {
        e.h += dt;
        const q = e.h,
          a = Math.exp(-q * 3.1),
          w = Math.sin(q * 15) * a * 0.17;
        e.o.scale.set(1 - w * 0.55, 1 + w, 1 - w * 0.55);
        e.o.position.y = e.y + Math.abs(Math.sin(q * 7.5)) * a * 0.5;
        if (q > 1.9) {
          e.h = 0;
          e.o.scale.set(1, 1, 1);
          e.o.position.y = e.y;
        }
      }
      if (OCC.uOk.value > 0.5 && d < 16 && this.cross(e, OCC.uCp.value, OCC.uPp.value))
        e.gh.value = Math.min(1, e.gh.value + dt * 5);
      else if (e.gh.value) e.gh.value = Math.max(0, e.gh.value - dt * 4);
      e.m.castShadow = e.gh.value < 0.5;
      for (const q of e.K) q(dt);
      // 밤에는 창에 불이 들어오고, 도장을 찍은 곳은 아래에서 조명까지 비춘다
      {
        const st = on[e.s.id];
        let l = st ? 1 : L.uLB.value * 0.62;
        if (l < 1)
          for (const q of L.uLA.value)
            l = Math.max(l, 1 - sstep(q.z * 0.7, q.z + 0.01, Math.hypot(e.x - q.x, e.z - q.y)));
        const w = 1 - Math.exp(-dt * 2.6),
          k = (e.kn = lerp(e.kn || 0, sstep(0.12, 0.7, n) * l, w));
        e.ls = lerp(e.ls || 0, st ? 1 : 0, w);
        e.lt.value = k * lerp(0.16, 0.6, e.ls);
        if (st && k > 0.02 && !e.pl) this.pool(e);
        if (e.pl) {
          e.pl.visible = k * e.ls > 0.02;
          e.pl.material.opacity = k * e.ls;
        }
        if (e.gl) {
          e.gl.visible = k > 0.02;
          e.gm.opacity = k * (1 - e.gh.value);
        }
      }
    }
    if (b) this.build(b);
  }
}
