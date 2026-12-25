// 명소 그림. 모형을 게임 렌더러로 한 장씩 찍어 수첩, 지도, 카드에 쓴다. 그림 파일을 따로 싣지 않는다
import * as THREE from 'three';
import { make, MOD } from './spots.js';
import { buildLandmarks } from './landmarks.js';
// 모형을 따로 만들지 않고 도시에 큼직하게 지어 둔 명소들
export const BIG = { 366: 'dadaepo', 550: 'tower' };
// 찍는 방향. 적지 않은 곳은 오른쪽 앞에서 살짝 내려다본다
const EYE = {
  550: [0.4, 0.12],
  366: [0.4, 0.5],
  527: [0.3, 0.52],
  421: [0.45, 0.16],
  277: [0.4, 0.42],
  278: [0.6, 0.4],
  833: [0.5, 0.36],
  369: [0.6, 0.34],
  1422: [0.5, 0.2],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Thumbs {
  constructor(G, R, cv) {
    this.G = G;
    this.R = R;
    this.cv = cv;
    this.M = new Map();
    this.Q = [];
    const s = (this.sc = new THREE.Scene()),
      h = new THREE.HemisphereLight('#eef6ff', '#bfae92', 1.95),
      d = new THREE.DirectionalLight('#fff0d8', 2.5);
    d.position.set(-6, 11, 9);
    d.castShadow = true;
    d.shadow.mapSize.set(512, 512);
    Object.assign(d.shadow.camera, { left: -9, right: 9, top: 10, bottom: -8, near: 1, far: 44 });
    d.shadow.bias = -0.001;
    d.shadow.normalBias = 0.04;
    d.shadow.radius = 2;
    this.d = d;
    this.fl = new THREE.Mesh(
      new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: '#dccfb4' }),
    );
    this.fl.receiveShadow = true;
    s.add(h, d, d.target, this.fl);
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 300);
    this.mat = null;
    this.flat = new THREE.MeshBasicMaterial({ color: '#c3cdd2' });
    this.sky = new THREE.Color('#d9ebf2');
    this.dim = new THREE.Color('#eef2f3');
  }
  // 모형 하나를 짓는다
  model(id) {
    const C = this.G.city,
      o = new THREE.Group();
    if (MOD[id]) {
      const t = make(id, C.sp3.at),
        m = new THREE.Mesh(
          t.g.geo(),
          this.mat ||
            (this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: C.sp3.tex, side: THREE.DoubleSide })),
        );
      o.add(m);
      for (const x of t.X) o.add(x);
      for (const f of t.K) f(0);
      o.sea = t.o.sea || t.o.edge;
      return o;
    }
    const mt = this.mv || (this.mv = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    // 큰 명소는 도시에 한 덩어리로 합쳐져 있어서, 빈 땅에 그것만 다시 짓는다
    const l = C.D.lm.find(q => q.id == BIG[id]);
    if (!l) return null;
    const f = {
        D: { lm: [{ ...l }] },
        m: C.m,
        T: () => 0.3,
        ground: () => 0.3,
        addBox() {},
        sign: C.sign,
        scene: new THREE.Group(),
        tick: [],
        opt: C.opt,
        named: {},
      },
      { g } = buildLandmarks(f, 1),
      q = f.scene;
    q.add(new THREE.Mesh(g.geo(), mt));
    q.position.set(-l.x, -0.3, -l.z);
    o.add(q);
    o.big = 1;
    return o;
  }
  // 네모 안에 꽉 차게 카메라를 물린다
  aim(o, id, w, h) {
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o),
      c = b.getCenter(V()),
      C = this.cam,
      [az, el] = EYE[id] || [0.5, 0.28],
      P = [],
      d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      v = V();
    b.min.y = Math.max(b.min.y, -0.25);
    c.y = (b.min.y + b.max.y) / 2;
    for (const x of [b.min.x, b.max.x])
      for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) P.push(V(x, y, z));
    C.aspect = w / h;
    C.updateProjectionMatrix();
    const k = w / h > 1.2 ? 0.8 : 0.74;
    for (let L = 4; L < 140; L *= 1.045) {
      C.position.copy(c).addScaledVector(d, L);
      C.lookAt(c);
      C.updateMatrixWorld();
      if (
        P.every(p => {
          v.copy(p).project(C);
          return Math.abs(v.x) < k && Math.abs(v.y) < k;
        })
      )
        break;
    }
    const r = b.getSize(v).length() * 0.55,
      D = this.d,
      s = D.shadow.camera;
    D.position.copy(c).add(V(-0.42, 0.8, 0.6).multiplyScalar(r + 8));
    D.target.position.copy(c);
    s.left = s.bottom = -r - 0.5;
    s.right = s.top = r + 0.5;
    s.far = 2 * r + 20;
    s.updateProjectionMatrix();
    this.fl.position.y = Math.min(0, b.min.y) - 0.02;
  }
  // 한 장 찍는다. 안 가 본 곳은 그림자만 보여 준다. 모형을 지으면서 글자판이 늘었으면 그림을 다시 올린다
  shoot(id, w, h, on) {
    const { R, cv } = this,
      o = this.model(id);
    if (!o) return null;
    const S = this.G.city.sp3;
    if (this.nc != S.at.m.size) {
      this.nc = S.at.m.size;
      S.tex.needsUpdate = true;
    }
    this.aim(o, id, w, h);
    o.traverse(m => {
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true;
      }
    });
    this.sc.add(o);
    this.fl.visible = on;
    this.sc.background = on ? this.sky : this.dim;
    this.sc.overrideMaterial = on ? null : this.flat;
    const pr = R.getPixelRatio(),
      k = Math.min(1, cv.width / pr / w, cv.height / pr / h),
      W = w * k,
      H = h * k;
    R.setViewport(0, 0, W, H);
    R.setScissor(0, 0, W, H);
    R.setScissorTest(true);
    R.render(this.sc, this.cam);
    const c = document.createElement('canvas');
    c.width = (W * pr) | 0;
    c.height = (H * pr) | 0;
    c.getContext('2d').drawImage(cv, 0, cv.height - c.height, c.width, c.height, 0, 0, c.width, c.height);
    R.setScissorTest(false);
    R.setViewport(0, 0, innerWidth, innerHeight);
    this.sc.overrideMaterial = null;
    this.sc.remove(o);
    o.traverse(m => {
      if (m.isMesh) {
        m.geometry.dispose();
        if (o.big && m.material != this.mv) {
          m.material.map?.dispose();
          m.material.dispose();
        }
      }
    });
    return c;
  }
  // 그림이 필요한 자리(el)를 줄 세운다. 다음 프레임부터 조금씩 찍어 채운다
  put(el, id, w, h, on = true) {
    const k = `${id}|${w}|${h}|${on ? 1 : 0}`,
      c = this.M.get(k);
    if (c) {
      el.replaceChildren(this.copy(c));
      el.classList.add('in');
      return;
    }
    this.Q.push({ el, id, w, h, on, k });
  }
  copy(c) {
    if (!c.isConnected) return c;
    const o = document.createElement('canvas');
    o.width = c.width;
    o.height = c.height;
    o.getContext('2d').drawImage(c, 0, 0);
    return o;
  }
  clear() {
    this.Q.length = 0;
  }
  // 도시를 그리기 직전에 부른다. 같은 화면 귀퉁이를 빌려 쓰고 도시가 그 위를 덮는다
  step(ms = 6) {
    if (!this.Q.length) return;
    const t0 = performance.now();
    while (this.Q.length && performance.now() - t0 < ms) {
      const q = this.Q.shift();
      if (!q.el.isConnected) continue;
      let c = this.M.get(q.k);
      if (!c) {
        c = this.shoot(q.id, q.w, q.h, q.on);
        if (!c) continue;
        this.M.set(q.k, c);
      }
      q.el.replaceChildren(this.copy(c));
      q.el.classList.add('in');
    }
  }
}
