import * as THREE from 'three';
import { lerp, U, NOISE, Geo, clamp } from './util.js';
const K = [
  [0, '#0b1730', '#22395a', '#8fb0e0', 0.5, '#5f7fae', '#2a3142', 1.05, 1],
  [5.2, '#0f1d3a', '#2f4767', '#8fb0e0', 0.5, '#5f7fae', '#2a3142', 1.05, 1],
  [6.5, '#5b86b8', '#f3c39a', '#ffc79a', 1.9, '#b8c9dc', '#8a7f70', 1.35, 0.35],
  [8.2, '#3f8fcf', '#cfe6ee', '#fff1d8', 2.9, '#cfe5f5', '#a39a84', 1.65, 0],
  [16, '#3f8fcf', '#cfe6ee', '#fff1d8', 2.9, '#cfe5f5', '#a39a84', 1.65, 0],
  [18, '#4a78ad', '#f7c794', '#ffb878', 2.5, '#c9cfdc', '#9a8570', 1.45, 0.15],
  [19.1, '#2c3f6c', '#e08a6a', '#ff9a6a', 1.2, '#8b93bd', '#6e5f62', 1.3, 0.75],
  [20.2, '#0f1d3a', '#33486c', '#8fb0e0', 0.55, '#6384b4', '#2d3446', 1.1, 1],
  [24, '#0b1730', '#22395a', '#8fb0e0', 0.5, '#5f7fae', '#2a3142', 1.05, 1],
].map(k => k.map((v, i) => (typeof v == 'string' ? new THREE.Color(v) : v)));
export class Env {
  constructor(scene, opt, alley) {
    this.alley = alley;
    this.scene = scene;
    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    const s = this.sun;
    s.castShadow = opt.shadow;
    s.shadow.mapSize.set(opt.hi ? 2048 : 1024, opt.hi ? 2048 : 1024);
    const c = s.shadow.camera,
      r = alley ? 34 : 46;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 1;
    c.far = 260;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = alley ? 0.05 : 0.07;
    scene.add(this.hemi, s, s.target);
    scene.fog = new THREE.Fog(
      '#fff',
      alley ? (alley == 'sea' || alley == 'hill' ? 160 : 60) : 150,
      alley ? (alley == 'sea' || alley == 'hill' ? 1500 : 330) : opt.hi ? 900 : 560,
    );
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uA: { value: new THREE.Color() },
          uB: { value: new THREE.Color() },
          uS: { value: new THREE.Vector3() },
          uC: { value: new THREE.Color() },
          uN: { value: 0 },
          uT: U.time,
        },
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);}',
        fragmentShader: `varying vec3 v;uniform vec3 uA,uB,uS,uC;uniform float uN,uT;${NOISE}void main(){vec3 d=normalize(v);float h=max(d.y,0.);vec3 c=mix(uB,uA,1.-pow(1.-h,3.2));float s=max(dot(d,uS),0.);c+=uC*(pow(s,900.)*2.+pow(s,24.)*.16)*(1.-uN*.85);c+=vec3(.95,.95,.86)*smoothstep(.9992,.9995,dot(d,normalize(vec3(-.4,.55,-.6))))*uN;
      vec2 q=d.xz/(h+.25);float cl=vn(q*2.2+uT*.006)*.55+vn(q*5.1-uT*.008)*.3+vn(q*11.)*.15;cl=smoothstep(.54,.74,cl)*smoothstep(.02,.22,d.y);c=mix(c,mix(vec3(1.),uB*1.05,.35)*mix(1.,.24,uN),cl*.75);
      vec2 sp=d.xz/(h+.6)*90.,g=floor(sp);float st=step(.985,h21(g))*step(.04,d.y)*smoothstep(.16+.1*h21(g+9.),.02,length(fract(sp)-.5));c+=st*smoothstep(.55,1.,uN)*(.55+.45*sin(uT*2.+h21(g+3.)*40.))*(1.-cl);gl_FragColor=vec4(c,1.);gl_FragColor=linearToOutputTexel(gl_FragColor);}`,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.c = [...Array(9)].map(() => new THREE.Color());
    this.dir = new THREE.Vector3();
  }
  set(h, f, sea, flip) {
    let i = 0;
    while (i < K.length - 2 && K[i + 1][0] <= h) i++;
    const a = K[i],
      b = K[i + 1],
      t = (h - a[0]) / (b[0] - a[0]),
      C = j => this.c[j].lerpColors(a[j], b[j], t),
      n = lerp(a[8], b[8], t);
    U.night.value = n;
    const top = C(1),
      hor = C(2),
      sc = C(3),
      u = this.sky.material.uniforms;
    u.uA.value.copy(top);
    u.uB.value.copy(hor);
    u.uC.value.copy(sc);
    u.uN.value = n;
    this.sun.color.copy(sc);
    this.sun.intensity = lerp(a[4], b[4], t);
    this.hemi.color.copy(C(5));
    this.hemi.groundColor.copy(C(6));
    this.hemi.intensity = lerp(a[7], b[7], t) * (this.alley ? 1.75 : 1);
    if (this.alley) {
      this.hemi.color.lerp(this.w1 || (this.w1 = new THREE.Color('#e6cfc4')), 0.45);
      this.hemi.groundColor.lerp(this.w1, 0.25);
    }
    this.scene.fog.color.copy(hor);
    const day = clamp((h - 5.6) / 13.4, 0, 1),
      A = day * Math.PI,
      nt = h < 5.6 || h > 19.4;
    this.dir
      .set(Math.cos(A) * 0.85, nt ? 0.8 : Math.max(0.2, Math.sin(A) * 0.95), nt || flip ? -0.45 : 0.5)
      .normalize();
    u.uS.value.copy(this.dir);
    const g = (this.alley ? 68 : 92) / 2048;
    this.sun.target.position.set(Math.round(f.x / g / 8) * g * 8, f.y, Math.round(f.z / g / 8) * g * 8);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 120);
    if (sea) {
      sea.uniforms.uSun.value.copy(this.dir);
      sea.uniforms.uSunC.value.copy(sc).multiplyScalar((this.sun.intensity / 2.9) * (1 - n * 0.6));
      sea.uniforms.uFog.value.copy(hor);
      sea.uniforms.uFF.value.set(this.scene.fog.near, this.scene.fog.far);
    }
  }
}
