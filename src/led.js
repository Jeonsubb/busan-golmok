// 광안대교 경관조명. 부산시설공단 안내처럼 행어로프, 트러스, 주탑에 빛을 단다. 주탑 색은 철마다 바뀐다(봄 녹색, 여름 청색, 가을 황색, 겨울 적색)
import * as THREE from 'three';
import { U } from './util.js';
const SEA = [
  [0.22, 1, 0.42],
  [0.22, 0.5, 1],
  [1, 0.72, 0.2],
  [1, 0.2, 0.16],
];
// L: [시작, 끝, 굵기, 종류(0 주케이블, 1 행어로프, 2 트러스, 3 주탑)]
export function led(C, L, b) {
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
    bp = box.attributes.position,
    P = [],
    K = [],
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    d = new THREE.Vector3(),
    s = new THREE.Vector3(),
    Y = new THREE.Vector3(0, 1, 0);
  for (const [a, e, w, t] of L) {
    d.subVectors(e, a);
    const l = d.length();
    q.setFromUnitVectors(Y, d.normalize());
    m.compose(v.addVectors(a, e).multiplyScalar(0.5), q, s.set(w, l, w));
    for (let i = 0; i < 36; i++) {
      v.fromBufferAttribute(bp, i).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      const S = ((v.x - b.x) * b.ux + (v.z - b.z) * b.uz) / b.S,
        h = (v.y - b.y) / b.H,
        A = Math.abs(S),
        top =
          A <= 1
            ? (1 + (b.H - 1) * A * A) / b.H
            : (0.3 + (b.H - 0.3) * Math.pow(Math.max(0, 1 - (A - 1) / 0.85), 2)) / b.H;
      K.push(S, h, t, t == 1 ? h / Math.max(0.06, top) : 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4));
  const M = new Date().getMonth(),
    sc = SEA[M > 1 && M < 5 ? 0 : M > 4 && M < 8 ? 1 : M > 7 && M < 11 ? 2 : 3];
  const u = { uT: U.time, uN: U.night, uK: { value: 0 }, uC: { value: new THREE.Color(...sc) } },
    o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
        uniforms: u,
        vertexShader:
          'attribute vec4 aK;varying vec4 k;void main(){k=aK;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec4 k;uniform float uT,uN,uK;uniform vec3 uC;vec3 pal(float t){float a=.5+.5*sin(6.2832*t),b=.5+.5*sin(6.2832*(t*.5+.2));vec3 c=mix(vec3(.24,.66,1.),vec3(.62,.36,1.),a);return mix(c,vec3(1.,.50,.62),smoothstep(.45,1.,b));}
    void main(){float s=k.x,h=k.y;vec3 c;if(k.z<.5){c=mix(vec3(1.,.9,.74),pal(s*.16-uT*.03),.35+.3*uK)*(.62+.28*uK*sin(s*11.-uT*3.4)+.2*uK);}
      else if(k.z<1.5){float w=.56+.40*sin(s*4.6-uT*1.25)*(.4+.6*uK),e=smoothstep(w+.05,w-.16,k.w);c=pal(s*.17+k.w*.22-uT*.045)*(mix(.34,.16,uK)+e*mix(.16,1.05,uK)+1.5*uK*exp(-pow((k.w-w)*9.,2.)));}
      else if(k.z<2.5){c=pal(s*.11+.52-uT*.035)*(.55+.45*uK*(.5+.5*sin(s*7.+uT*2.2)));}
      else c=uC*(.20+.85*exp(-max(h,0.)*1.7)+.35*smoothstep(.55,1.05,h));
      gl_FragColor=vec4(c*uN*(.62+.55*uK),1.);}`,
      }),
    );
  o.frustumCulled = false;
  o.renderOrder = 2;
  C.scene.add(o);
  C.tick.push((dt, f) => {
    o.visible = u.uN.value > 0.06;
    u.uK.value += ((C.show ? 1 : 0) - u.uK.value) * Math.min(1, dt * 1.2);
  });
  return o;
}
