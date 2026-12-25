// 열두 골목을 다 밝히면 나오는 마지막 장면. 부산 앞바다 위에서 내려다보며, 밝힌 순서대로 골목에 불을 켠다
import * as THREE from 'three';
import { clamp, lerp, sstep, el, esc } from './util.js';
import { spark, swell, cascade } from './nsnd.js';
import { KC } from './fire.js';
import { _, nm } from './i18n.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  ease = t => t * t * t * (t * (6 * t - 15) + 10);
const FS = 'uniform float o;varying vec2 v;void main(){';
// 이름표를 띄울 높이. 불빛 바로 위부터 조금씩 올려 보고, 위가 꽉 찼으면 아래로 내린다
const DY = [...Array(17)]
  .map((_, i) => 42 + i * 13)
  .concat([-60, -73, -86, -112])
  .sort((a, b) => (a < 0 ? 30 - a : a - 42) - (b < 0 ? 30 - b : b - 42));
export class Grand {
  constructor(G, cam) {
    this.G = G;
    this.cm = cam;
    const C = (this.C = G.city);
    this.t = 0;
    this.n = 0;
    this.S = 2.8;
    this.D = 0.66;
    this.T1 = this.S + 12 * this.D + 1.9;
    this.T = this.T1 + 16.2;
    this.L = G.D.alleys.map((a, i) => ({ a, i, k: 0, at: +G.save.done[a.id] || 0 })).sort((a, b) => a.at - b.at);
    this.g = new THREE.Group();
    C.scene.add(this.g);
    const mk = (vs, fs) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { o: { value: 0 } },
        vertexShader: 'varying vec2 v;void main(){v=uv;' + vs + '}',
        fragmentShader: FS + fs + '}',
      });
    // 골목마다 빛기둥 하나와 둘레로 번지는 빛 하나
    const cy = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0),
      pl = new THREE.PlaneGeometry(2, 2);
    for (const q of this.L) {
      const y = C.T(q.a.x, q.a.z);
      q.b = new THREE.Mesh(
        cy,
        mk(
          'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
          'float e=pow(max(1.-v.y,0.),1.7);gl_FragColor=vec4(vec3(1.,.74,.38)*1.7,e*o);',
        ),
      );
      q.b.position.set(q.a.x, y - 1, q.a.z);
      q.h = new THREE.Mesh(
        pl,
        mk(
          'vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);q.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*q;',
          'float d=1.-min(length(v*2.-1.),1.);gl_FragColor=vec4(vec3(1.,.66,.3)*1.3,d*d*d*o);',
        ),
      );
      q.h.material.depthTest = false;
      q.h.position.set(q.a.x, y + 3, q.a.z);
      q.b.frustumCulled = q.h.frustumCulled = false;
      q.b.renderOrder = q.h.renderOrder = 6;
      q.b.visible = q.h.visible = false;
      this.g.add(q.b, q.h);
      {
        const f = G.relay?.done[q.a.id]?.f;
        q.e = el('span', '', (f ? `<img src="${f}" alt="">` : '') + esc(nm(q.a)));
      }
      q.p = V(q.a.x, y, q.a.z);
    }
    const nm0 = (this.w = el('div'));
    nm0.id = 'gnm';
    nm0.append(...this.L.map(q => q.e));
    document.getElementById('ui').append(nm0);
    const f = C.scene.fog;
    this.f0 = [f.near, f.far, cam.far, C.vd, cam.fov, cam.near, C.seaMat.uniforms.uDk.value];
    C.vd = 4;
    C.lb = 0.06;
    C.uL.uLB.value = 0.06;
    C.uL.uLA.value.forEach(v => (v.z = 0));
    C.lt = null;
    C.hold = true;
    C.show = true;
    swell(0);
    // 다리 앞에서 볼 불꽃. [언제, 다리를 따라 어디쯤, 얼마나 뒤, 높이, 모양]
    const t = this.T1,
      w = C.gwangan,
      tall = innerWidth / innerHeight < 0.8,
      Q = (a, s, e, y, o) => [
        t + a,
        () =>
          w &&
          C.fire.shell(
            w.x + w.ux * s * (tall ? 0.8 : 1) + w.nx * e * this.sd,
            w.z + w.uz * s * (tall ? 0.8 : 1) + w.nz * e * this.sd,
            tall ? y * 1.55 : y,
            tall ? { ...o, r: o.r * 1.3 } : o,
          ),
      ];
    this.sd = 1;
    if (w) {
      const p = this.p1(0);
      this.sd = (p.x - w.x) * w.nx + (p.z - w.z) * w.nz > 0 ? -1 : 1;
    }
    this.Q = [
      [
        t + 3.9,
        () => {
          if (C.niag) C.niag.v = 1;
          cascade(5.6);
        },
      ],
      Q(4.7, -13, 6, 19, { r: 6.4, c: KC[2], c2: KC[5] }),
      Q(4.95, 13, 6, 19, { r: 6.4, c: KC[2], c2: KC[5] }),
      Q(6, -6, 9, 25, { r: 8, c: KC[4] }),
      Q(6.5, 8, 9, 23.5, { r: 7.6, c: KC[0], k: 'ring' }),
      Q(6.6, 8, 9, 23.5, { r: 4.2, c: KC[1] }),
      Q(7.2, -17, 6, 20.5, { r: 6.8, c: KC[3], c2: KC[0] }),
      Q(7.6, 17, 6, 21, { r: 6.8, c: KC[1], c2: KC[5] }),
      [
        t + 8.8,
        () => {
          if (C.niag) C.niag.v = 0;
        },
      ],
      Q(8.2, 0, 10, 27, { r: 8.6, c: KC[6], c2: KC[4] }),
      Q(8.9, -10, 8, 23, { r: 7.6, k: 'willow' }),
      Q(9.1, 10, 8, 23, { r: 7.6, k: 'willow' }),
      Q(10.4, 0, 14, 27, { r: 17, k: 'big', c: KC[0], c2: KC[5] }),
    ].sort((a, b) => a[0] - b[0]);
  }
  // 다리 앞 카메라 자리. 바다 쪽에서 도시를 등진 다리를 본다
  p1(s) {
    const w = this.C.gwangan || { x: 240, z: 120 };
    return V(w.x + lerp(46, 40, s), lerp(3.6, 3, s), w.z + lerp(46, 41, s));
  }
  // 바다 위 높은 곳에서 망원으로 내려다보다가 광안대교 앞바다로 내려간다
  view(asp) {
    const t = this.t,
      T1 = this.T1,
      w = this.C.gwangan || { x: 240, z: 120 },
      a = clamp(t / T1, 0, 1),
      e = ease(clamp((t - T1 + 0.4) / 5.4, 0, 1)),
      n = clamp((asp - 0.45) / 1.15, 0, 1),
      z = lerp(1.98, 1, n),
      fa = lerp(46, 28, n),
      fb = lerp(60, 46, n),
      hy = lerp(2.55, 1, n),
      hz = lerp(0.8, 1, n);
    const l0 = V(lerp(182, 160, a) + (1 - n) * 52, 0, lerp(44, 36, a) + (1 - n) * 30),
      p0 = V(lerp(520, 370, a), lerp(455, 405, a) * hy, lerp(1215, 1150, a) * hz)
        .sub(l0)
        .multiplyScalar(z)
        .add(l0),
      s = sstep(0, 1, (t - T1 - 3) / 11),
      l1 = V(w.x, lerp(9.2, 14.2, s), w.z),
      p1 = this.p1(s);
    if (asp < 1) {
      p1.sub(l1)
        .multiplyScalar(lerp(1.55, 1, clamp((asp - 0.45) / 0.55, 0, 1)))
        .add(l1);
      p1.y = Math.max(p1.y, 3);
    }
    const f = this.C.scene.fog,
      c = this.cm;
    f.near = lerp(900 * z, 150, e);
    f.far = lerp(5200 * z, this.f0[1], e);
    c.far = lerp(9000, 2600, e);
    c.near = lerp(20, 0.1, Math.min(1, e * 1.6));
    c.fov = lerp(fa, fb, e);
    c.updateProjectionMatrix();
    this.C.seaMat.uniforms.uDk.value = lerp(0.5, 0.72, e);
    this.C.vd = lerp(4, 1.15, e);
    this.e = e;
    // 내려가는 길은 바다 쪽으로 살짝 휘게 해서 산에 부딪히지 않는다
    const p = p0.lerp(p1, e);
    p.x += Math.sin(e * Math.PI) * 46;
    return [p, l0.lerp(l1, e)];
  }
  // 빛 반짝이가 사는 중심. 뒤쪽에서는 다리 위에서 불꽃이 터지게 한다
  get focus() {
    const w = this.C.gwangan;
    return this.e > 0.25 && w ? V(w.x, 0, w.z) : V(140, 0, 110);
  }
  update(dt) {
    this.t += dt;
    while (this.Q.length && this.t >= this.Q[0][0]) {
      const q = this.Q.shift();
      if (this.t - q[0] < 1) q[1]();
    }
    if (!this.sn && this.t > this.S + 12 * this.D + 2.2) this.sn = 1;
    const C = this.C,
      A = C.uL.uLA.value,
      W = innerWidth,
      H = innerHeight,
      p = V(0, 0, 0);
    while (this.n < 12 && this.t > this.S + this.n * this.D) {
      spark(this.n);
      this.n++;
      if (this.n == 12) setTimeout(() => swell(1), 700);
    }
    this.L.forEach((q, j) => {
      const s = this.t - this.S - j * this.D,
        on = s > 0;
      q.b.visible = q.h.visible = on && this.e < 0.98;
      const v = A[q.i];
      v.set(q.a.x, q.a.z, on ? 70 * (1 - Math.exp(-s * 1.5)) + Math.max(0, this.t - this.S - 12 * this.D) * 46 : 0);
      if (!on) return;
      const k = 1 - Math.exp(-s * 5),
        fl = Math.exp(-s * 1.7);
      q.b.scale.set(lerp(1.5, 0.8, 1 - fl), lerp(64, 24, 1 - fl) * k, lerp(1.5, 0.8, 1 - fl));
      q.b.material.uniforms.o.value = (0.34 + 0.66 * fl) * k * (1 - this.e);
      q.h.scale.setScalar(lerp(16, 44, fl) * k);
      q.h.material.uniforms.o.value = (0.3 + 0.7 * fl) * k * (1 - this.e);
      const n = s > 0.05 && s < 1.5 && this.e < 0.1;
      q.e.classList.toggle('on', n);
      if (s < 2.2) {
        p.copy(q.p);
        p.y += 6;
        p.project(this.cm);
        const hw = (q.hw || (q.hw = q.e.offsetWidth / 2)) + 14;
        q.s = s;
        q.x = clamp(((p.x + 1) / 2) * W, hw, W - hw);
        q.y = ((1 - p.y) / 2) * H;
        // 아직 사라지는 중인 이름과 겹치지 않는 높이에 띄운다. 아래쪽 제목 가까이로는 내리지 않는다
        q.dy ??=
          DY.find(
            d =>
              q.y - d > 54 &&
              (d > 0 || q.y - d < H * 0.76) &&
              !this.L.some(
                (o, i) =>
                  i < j &&
                  j - i < 4 &&
                  o.dy != null &&
                  s - o.s > -2 &&
                  Math.abs(o.x - q.x) < o.hw + q.hw + 10 &&
                  Math.abs(o.y - o.dy - q.y + d) < 50,
              ),
          ) ?? 42;
        q.e.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - q.dy).toFixed(1)}px) translate(-50%,-100%)`;
      }
    });
    const all = this.t - this.S - 12 * this.D;
    C.uL.uLB.value = lerp(0.06, 1, sstep(0.2, 3, all)) * (1 + 0.5 * sstep(0.4, 1.8, all) * (1 - sstep(3.2, 6.5, all)));
  }
  end() {
    const C = this.C;
    C.hold = C.show = false;
    if (C.niag) C.niag.v = 0;
    const f = this.C.scene.fog;
    [f.near, f.far, this.cm.far, this.C.vd, this.cm.fov, this.cm.near, this.C.seaMat.uniforms.uDk.value] = this.f0;
    this.cm.updateProjectionMatrix();
    this.w.remove();
    this.g.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.C.scene.remove(this.g);
  }
}
