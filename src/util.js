import * as THREE from 'three';
import { words } from './i18n.js';
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  sstep = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };
export const rng = s => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const b64 = (s, T) => {
  const b = atob(s),
    u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new T(u.buffer);
};
export const angd = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const _c = new THREE.Color(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _v = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _n = new THREE.Matrix3();
const cache = {};
const G = (k, f) => {
  if (!cache[k]) {
    const g = f();
    cache[k] = g.index ? g.toNonIndexed() : g;
  }
  return cache[k];
};
export function rbox(w, h, d, r, s = 3) {
  const g = new THREE.BoxGeometry(w, h, d, s, s, s),
    p = g.attributes.position,
    n = g.attributes.normal,
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    b.set(clamp(a.x, -w / 2 + r, w / 2 - r), clamp(a.y, -h / 2 + r, h / 2 - r), clamp(a.z, -d / 2 + r, d / 2 - r));
    a.sub(b);
    if (a.lengthSq() < 1e-9) a.fromBufferAttribute(n, i);
    a.normalize();
    p.setXYZ(i, b.x + a.x * r, b.y + a.y * r, b.z + a.z * r);
    n.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}
// 색을 정점에 넣어 한 덩어리로 합치는 조립기. y는 바닥 기준
export class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  add(g, x, y, z, sx, sy, sz, c, ry = 0, rx = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    _n.getNormalMatrix(_m);
    _c.set(c);
    const P = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize();
      this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  box(w, h, d, x, y, z, c, ry, rx, rz) {
    return this.add(
      G('box', () => new THREE.BoxGeometry(1, 1, 1)),
      x,
      y + h / 2,
      z,
      w,
      h,
      d,
      c,
      ry,
      rx,
      rz,
    );
  }
  cyl(r, h, x, y, z, c, k = 12, r2 = r, ry, rx, rz) {
    return this.add(
      G('c' + k + '_' + (r2 / r).toFixed(2), () => new THREE.CylinderGeometry(r2 / r, 1, 1, k)),
      x,
      y + h / 2,
      z,
      r,
      h,
      r,
      c,
      ry,
      rx,
      rz,
    );
  }
  cone(r, h, x, y, z, c, k = 8, ry, rx, rz) {
    return this.add(
      G('k' + k, () => new THREE.ConeGeometry(1, 1, k)),
      x,
      y + h / 2,
      z,
      r,
      h,
      r,
      c,
      ry,
      rx,
      rz,
    );
  }
  ball(r, x, y, z, c, sy = 1, sx = 1, sz = 1, k = 10, ry, rx, rz) {
    return this.add(
      G('s' + k, () => new THREE.SphereGeometry(1, k, Math.max(5, (k * 0.7) | 0))),
      x,
      y,
      z,
      r * sx,
      r * sy,
      r * sz,
      c,
      ry,
      rx,
      rz,
    );
  }
  add2(t, [r, h], p, c, rx) {
    return this.add(
      G('c6_1.00', () => new THREE.CylinderGeometry(1, 1, 1, 6)),
      ...p,
      r,
      h,
      r,
      c,
      0,
      rx,
    );
  }
  ico(r, x, y, z, c, sy = 1, k = 0) {
    return this.add(
      G('i' + k, () => new THREE.IcosahedronGeometry(1, k)),
      x,
      y,
      z,
      r,
      r * sy,
      r,
      c,
    );
  }
  tor(r, t, x, y, z, c, ry, rx, rz, arc = Math.PI * 2) {
    return this.add(
      G('t' + (t / r).toFixed(3) + arc.toFixed(2), () => new THREE.TorusGeometry(1, t / r, 6, 28, arc)),
      x,
      y,
      z,
      r,
      r,
      r,
      c,
      ry,
      rx,
      rz,
    );
  }
  bar(a, b, t, c) {
    const d = new THREE.Vector3().subVectors(b, a),
      l = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
      e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return this.add(
      G('box', () => new THREE.BoxGeometry(1, 1, 1)),
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
      t,
      l,
      t,
      c,
      e.y,
      e.x,
      e.z,
    );
  }
  tri(a, b, c, col) {
    _c.set(col);
    const u = new THREE.Vector3().subVectors(b, a),
      v = new THREE.Vector3().subVectors(c, a).cross(u).negate().normalize();
    for (const q of [a, b, c]) {
      this.p.push(q.x, q.y, q.z);
      this.n.push(v.x, v.y, v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  rb(w, h, d, r, x, y, z, c, ry, rx, rz) {
    return this.add(
      G(`r${w},${h},${d},${r}`, () => rbox(w, h, d, r)),
      x,
      y,
      z,
      1,
      1,
      1,
      c,
      ry,
      rx,
      rz,
    );
  }
  // 기와지붕: 처마 끝이 살짝 들린 우진각
  giwa(w, d, h, x, y, z, c = '#3c4650', ry = 0, rl = 0.5) {
    const V = (a, b, e) =>
        new THREE.Vector3(a, b, e).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, y, z)),
      u = h * 0.18,
      A = [
        V(-w / 2, u, -d / 2),
        V(0, 0, -d / 2),
        V(w / 2, u, -d / 2),
        V(w / 2, 0, 0),
        V(w / 2, u, d / 2),
        V(0, 0, d / 2),
        V(-w / 2, u, d / 2),
        V(-w / 2, 0, 0),
      ],
      r1 = V((-w * rl) / 2, h, 0),
      r2 = V((w * rl) / 2, h, 0),
      m = V(0, h * 0.96, 0);
    const T = (a, b, e) => {
      this.tri(a, b, e, c);
    };
    T(A[1], A[0], r1);
    T(A[1], r1, m);
    T(A[1], m, r2);
    T(A[2], A[1], r2);
    T(A[3], A[2], r2);
    T(A[4], A[3], r2);
    T(A[5], A[4], r2);
    T(A[5], r2, m);
    T(A[5], m, r1);
    T(A[6], A[5], r1);
    T(A[7], A[6], r1);
    T(A[0], A[7], r1);
    this.bar(r1, r2, h * 0.12, '#59636c');
    for (let i = 0; i < 8; i++) this.tri(A[i], A[(i + 1) % 8], V(0, h * 0.1, 0), '#7d4a3a');
    return this;
  }
  // 따로 만든 덩어리를 돌려서 붙인다
  put(o, x, y, z, ry = 0) {
    const c = Math.cos(ry),
      s = Math.sin(ry),
      P = o.p,
      N = o.n;
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(x + P[i] * c + P[i + 2] * s, y + P[i + 1], z - P[i] * s + P[i + 2] * c);
      this.n.push(N[i] * c + N[i + 2] * s, N[i + 1], N[i + 2] * c - N[i] * s);
    }
    for (const v of o.c) this.c.push(v);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  mesh(m, cast = true) {
    const o = new THREE.Mesh(this.geo(), m);
    o.castShadow = cast;
    o.receiveShadow = true;
    return o;
  }
}
export const U = {
  time: { value: 0 },
  night: { value: 0 },
  focus: { value: new THREE.Vector3() },
  far: { value: 300 },
};
export const matV = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
// 골목 벽 밑과 좁은 틈을 어둡게
export const AO =
  'uniform sampler2D uAO,uHt;uniform vec4 uAp;float gao(vec2 p){float a=texture2D(uAO,(p+uAp.x)*uAp.y).r;return 1.-.62*smoothstep(.02,.62,a);}float wao(vec3 p){float h=p.y-texture2D(uHt,((p.xz+uAp.x)*uAp.z+.5)*uAp.w).r;return mix(.62,1.,smoothstep(-.1,1.7,h));}';
// 도장을 찍을 때 카메라와 명소 사이에 낀 집과 나무는 땅으로 내려앉는다. uDa: 카메라 자리와 보는 방향, uDb: 명소까지 거리, 벌어지는 정도, 세기, 여유
export const DUCK = {
  uDa: { value: new THREE.Vector4(0, 0, 0, 1) },
  uDb: { value: new THREE.Vector4() },
  uPo: { value: new THREE.Vector2() },
  uDy: { value: 0 },
};
// 비켜 줄 때 옅어지는 정도(1이면 그대로, 0이면 안 보임). 화소를 솎으면 점무늬가 남으니 표본(MSAA)을 덜 채워 매끈하게 지운다. 투명 재질은 표본을 못 쓰니 솎는다
export const COV = `#ifndef CVD
#define CVD
float gCv=1.;float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
void vis(float a){
#ifdef ALPHA_TO_COVERAGE
if(a<.04)discard;if(a<.985)gCv=min(gCv,a+(ign()-.5)*.25);
#else
if(a<.985&&a<=ign())discard;
#endif
}
#endif
`,
  cover = (s, decl, code) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COV + decl)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + code);
    if (!s.fragmentShader.includes('=gCv;'))
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\n#ifdef ALPHA_TO_COVERAGE\n#ifdef USE_ALPHATEST\ngl_FragColor.a=min(gCv,diffuseColor.a);\n#else\ngl_FragColor.a=gCv;\n#endif\n#endif',
      );
  };
// 걸을 때 카메라와 주인공을 잇는 선에 걸린 집은 밑동만 남기고 비운다. uCp: 카메라, uPp: 주인공, uOk: 켜짐
export const OCC = { uCp: { value: new THREE.Vector3() }, uPp: { value: new THREE.Vector3() }, uOk: { value: 0 } };
// near: 주인공이 이 안에 들어오면(나무 아래) 통째로 비운다. M: 한 덩어리로 묶은 모형은 자리(행렬)를 따로 넘긴다
export function ghost(m, g, near, M) {
  m.alphaToCoverage = !m.transparent;
  const f = m.onBeforeCompile,
    k0 = m.customProgramCacheKey();
  m.onBeforeCompile = s => {
    f.call(m, s);
    Object.assign(s.uniforms, OCC);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCp,uPp;uniform float uOk;varying float vOc,vGy;float occ(mat4 M,vec2 h,float top,float g){if(uOk<=0.)return 0.;vec2 X=normalize(M[0].xz),Z=normalize(M[2].xz),c=M[3].xz,a=uCp.xz-c,b=uPp.xz-c;a=vec2(dot(a,X),dot(a,Z));b=vec2(dot(b,X),dot(b,Z));float m=9.,tn=clamp(-dot(a,b-a)/max(dot(b-a,b-a),.01),0.,.9);for(int i=0;i<9;i++){float t=i<8?float(i)/8.:tn;vec2 q=abs(mix(a,b,t))-h;m=min(m,max(max(q.x,q.y)-mix(.45,-.05,t)-g,(mix(uCp.y,uPp.y,t)-top-.55)*1.3));}return uOk*(1.-smoothstep(-.2,.2,m));}`,
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvOc=occ(' +
          (M || 'instanceMatrix') +
          ',' +
          g +
          ');' +
          (near
            ? `vOc=max(vOc,uOk*(1.-smoothstep(${(near * 0.62).toFixed(2)},${near.toFixed(2)},distance(instanceMatrix[3].xz,uPp.xz)))*step(abs(uPp.y-instanceMatrix[3].y-1.2),2.6));`
            : '') +
          (M ? 'vGy=transformed.y-uPp.y;' : 'vGy=(instanceMatrix*vec4(transformed,1.)).y-uPp.y;'),
      );
    cover(s, 'varying float vOc,vGy;', 'if(vOc>.01)vis(1.-vOc*smoothstep(-.78,-.5,vGy));');
  };
  m.customProgramCacheKey = () => 'gh' + (near || '') + k0;
  return m;
}
// 고가도로는 통째로 비우면 허전하니 주인공이 가리는 둘레만 둥글게 뚫는다. 딛고 선 높이보다 낮은 데는 남긴다
export function hole(m) {
  m.alphaToCoverage = !m.transparent;
  const f = m.onBeforeCompile,
    k0 = m.customProgramCacheKey();
  m.onBeforeCompile = s => {
    f.call(m, s);
    Object.assign(s.uniforms, OCC);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPh;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPh=position;');
    cover(
      s,
      'uniform vec3 uCp,uPp;uniform float uOk;varying vec3 vPh;',
      `if(uOk>0.){vec3 ha=uPp-uCp,hq=vPh-uCp;float ht=dot(hq,ha)/dot(ha,ha),hr=mix(1.3,3.,clamp(ht,0.,1.)),hk=uOk*(1.-smoothstep(hr*.6,hr,length(hq-ha*clamp(ht,0.,1.))))*(1.-smoothstep(.9,1.02,ht))*smoothstep(-.85,-.45,vPh.y-uPp.y);if(hk>.01)vis(1.-hk);}`,
    );
  };
  m.customProgramCacheKey = () => 'ho' + k0;
  return m;
}
export const DK =
  'uniform vec4 uDa,uDb;float duck(vec2 p){if(uDb.z<=0.)return 0.;vec2 d=p-uDa.xy;float a=dot(d,uDa.zw),s=abs(d.x*uDa.w-d.y*uDa.z);return uDb.z*smoothstep(-3.2,-2.2,a)*(1.-smoothstep(uDb.x-.5,uDb.x+.3,a))*(1.-smoothstep(0.,.9,s-max(a,0.)*uDb.y-uDb.w));}';
// 위와 같은 셈을 사람과 차에도 쓴다. e만큼 명소 쪽으로 더 나아간 자리까지 비킨다
export const duckAt = (x, z, e = 0) => {
  const a = DUCK.uDa.value,
    b = DUCK.uDb.value;
  if (b.z <= 0) return 0;
  const dx = x - a.x,
    dz = z - a.y,
    u = dx * a.z + dz * a.w,
    s = Math.abs(dx * a.w - dz * a.z);
  return (
    b.z *
    sstep(-3.2, -2.2, u) *
    (1 - sstep(b.x + e - 0.5, b.x + e + 0.3, u)) *
    (1 - sstep(0, 0.9, s - Math.max(u, 0) * b.y - b.w))
  );
};
export function patch(m, { vh = '', vb = '', fh = '', fc = '', fe = '', cv, key }) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.time, uN: U.night, uF: U.focus, uR: U.far }, DUCK);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT,uN,uR;uniform vec3 uF;' + vh)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vb);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uT,uN;' + NOISE + fh)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fc)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + fe);
    if (cv) cover(s, '', cv);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
// 카메라와 주인공 사이에 끼는 기둥·간판·차양은 비운다. 주인공 쪽으로 갈수록 넓어지는 원뿔 모양으로 뚫고, 가장자리만 성기게 이어 준다. 발밑에 깔린 것(uCu: 화면에서 본 위쪽)은 남긴다
export const CUT = {
  uCb: { value: new THREE.Vector3(0, 0, -6) },
  uCu: { value: new THREE.Vector3(0, 1, 0) },
  uCr: { value: 0 },
  uCd: { value: 0.01 },
};
// 골목에서 벽을 바로 등지면 그 벽(uWq를 지나고 uWn 쪽이 길)의 뒤쪽을 비운다. 자리와 방향은 모두 카메라 기준
export const WV = {
  uWq: { value: new THREE.Vector3() },
  uWn: { value: new THREE.Vector3() },
  uWt: { value: new THREE.Vector3() },
  uWk: { value: 0 },
};
const WVF =
  'uniform vec3 uWq,uWn,uWt;uniform float uWk;float wveil(vec3 p,float m){vec3 d=-p-uWq;return uWk*(1.-smoothstep(m-.12,m,dot(d,uWn)))*(1.-smoothstep(4.7,5.,abs(dot(d,uWt))));}';
export function veil(m, g = 0.1) {
  m.alphaToCoverage = !m.transparent;
  const f = m.onBeforeCompile,
    k0 = m.customProgramCacheKey();
  m.onBeforeCompile = s => {
    f.call(m, s);
    Object.assign(s.uniforms, WV);
    cover(s, WVF, `if(uWk>.01){float wv=wveil(vViewPosition,${g.toFixed(2)});if(wv>.01)vis(1.-wv);}`);
  };
  m.customProgramCacheKey = () => 'wv' + k0;
  return m;
}
export function cut(m, key = 'v') {
  m.alphaToCoverage = !m.transparent;
  const f = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    f.call(m, s);
    Object.assign(s.uniforms, CUT, WV);
    cover(
      s,
      'uniform vec3 uCb,uCu;uniform float uCr;' + WVF,
      `if(uWk>.01){float wv=wveil(vViewPosition,1.35);if(wv>.01)vis(1.-wv);}if(uCr>0.){vec3 cq=-vViewPosition;float ct=dot(cq,uCb)/dot(uCb,uCb);if(ct<.92){vec3 cd=(cq-uCb*ct)*vec3(1.,.42,.6);float cr=uCr*max(.3,ct),ca=smoothstep(cr*.72,cr,length(cd));ca=max(ca,smoothstep(.82,.92,ct));ca=max(ca,1.-smoothstep(.06,.3,dot(cq-uCb,uCu)+1.05-.3*(1.-ct)));float cl=min(2.6,length(uCb)*.4);ca=min(ca,smoothstep(cl*.7,cl,length(cq)));vis(ca);}}`,
    );
  };
  m.customProgramCacheKey = () => 'cut' + key;
  return m;
}
export const matC = cut(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
// 부산역 지붕이나 다리처럼 한 덩어리로 지은 큰 명소는 내려앉힐 수 없으니, 도장 장면에서 카메라와 명소 사이에 낀 데만 비운다. 바닥(uDy)은 남긴다
// 걸을 때는 카메라가 들어앉은 명소의 자리(VEIL)를 통째로 비운다
export const VEIL = { uVa: { value: new THREE.Vector4() }, uVb: { value: new THREE.Vector4() } };
export function part(m) {
  m.alphaToCoverage = !m.transparent;
  const f = m.onBeforeCompile,
    k0 = m.customProgramCacheKey();
  m.onBeforeCompile = s => {
    f.call(m, s);
    Object.assign(s.uniforms, DUCK, VEIL);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPd;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPd=(modelMatrix*vec4(transformed,1.)).xyz;');
    cover(
      s,
      'varying vec3 vPd;uniform float uDy;uniform vec4 uVa,uVb;' + DK,
      `if(uDb.z>0.&&vPd.y>uDy+.5){float dk=duck(vPd.xz);if(dk>.01)vis(1.-dk);}if(uVb.w>.01){vec2 vd=vPd.xz-uVa.xy,vq=abs(vec2(vd.x*uVa.z-vd.y*uVa.w,vd.x*uVa.w+vd.y*uVa.z))-uVb.xy;float vm=max(vq.x,vq.y),vk=(1.-smoothstep(1.7,2.,vm))*uVb.w*max(step(vm,.06),smoothstep(uVb.z+.06,uVb.z+.16,vPd.y));if(vk>.01)vis(1.-vk);}`,
    );
  };
  m.customProgramCacheKey = () => 'pt' + k0;
  return m;
}
export const matP = part(cut(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'lm'));
export const el = (t, c, h) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (h != null) e.innerHTML = h;
  return e;
};
// 캔버스 글줄 나누기
// 그림판에 쓸 글을 너비에 맞춰 줄로 나눈다. 한글과 영어는 띄어쓰기에서, 일본어와 중국어는 낱말 사이에서 자른다. 줄 첫머리에 올 수 없는 부호는 앞줄에 붙인다
const NB = /^[、。，．・！？：；）」』】〉》”’ー々ぁぃぅぇぉっゃゅょァィゥェォッャュョ〜～…!?,.:;)\]%]/,
  NE = /[（「『【〈《“‘(\[]$/;
export const lines = (x, t, w) => {
  const o = [''],
    c = /[\u3040-\u30ff\u4e00-\u9fff]/.test(t) && !/[가-힣]/.test(t),
    g = c ? '' : ' ',
    Q = c
      ? words(t).reduce((a, q) => {
          const l = a[a.length - 1];
          if (l != null && (NB.test(q) || NE.test(l))) a[a.length - 1] += q;
          else a.push(q);
          return a;
        }, [])
      : t.split(' ');
  for (const q of Q) {
    const l = o[o.length - 1];
    if (l && x.measureText((l + g + q).trimEnd()).width > w) o.push(q.trimStart());
    else o[o.length - 1] = l ? l + g + q : q;
  }
  return o;
};
export const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
