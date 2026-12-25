// 마지막 손질: 불빛 번짐, 색 보정, 가장자리. 느린 기기에서는 끄고 바로 그린다
import * as THREE from 'three';
import { NOISE } from './util.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mk = (u, f) =>
  new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: VS,
    fragmentShader: 'varying vec2 v;' + f,
    depthTest: false,
    depthWrite: false,
  });
const rt = (o = {}) =>
  new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o });
export class Post {
  constructor(R, on) {
    this.R = R;
    this.on = on;
    this.k = { bloom: 0.5, sat: 1, exp: 1, con: 0.12, vig: 0.2, warm: 0.3 };
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.q.frustumCulled = false;
    if (on) this.make();
  }
  make() {
    this.t = rt({ samples: 4, depthBuffer: true });
    this.L = [0, 1, 2].map(() => [rt(), rt()]);
    const V = () => ({ value: new THREE.Vector2() }),
      T = () => ({ value: null });
    // 밝은 곳만 골라 1/4로 줄인다
    this.mB = mk(
      { t: T(), p: V(), h: { value: 1.02 } },
      'uniform sampler2D t;uniform vec2 p;uniform float h;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+p*o).rgb,vec3(6.));float m=max(c.r,max(c.g,c.b));return c*smoothstep(h-.12,h+.5,m)/(1.+m*.35);}void main(){gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.25,1.);}',
    );
    this.mD = mk(
      { t: T(), p: V() },
      'uniform sampler2D t;uniform vec2 p;void main(){gl_FragColor=(texture2D(t,v+p*vec2(-.5,-.5))+texture2D(t,v+p*vec2(.5,-.5))+texture2D(t,v+p*vec2(-.5,.5))+texture2D(t,v+p*vec2(.5,.5)))*.25;}',
    );
    this.mG = mk(
      { t: T(), p: V() },
      'uniform sampler2D t;uniform vec2 p;void main(){vec4 c=texture2D(t,v)*.227;c+=(texture2D(t,v+p*1.385)+texture2D(t,v-p*1.385))*.316;c+=(texture2D(t,v+p*3.231)+texture2D(t,v-p*3.231))*.0703;gl_FragColor=c;}',
    );
    this.mC = mk(
      {
        t: T(),
        a: T(),
        b: T(),
        c: T(),
        uB: { value: 0 },
        uS: { value: 1 },
        uE: { value: 1 },
        uK: { value: 0 },
        uV: { value: 0 },
        uW: { value: 0 },
        uT: { value: 0 },
      },
      `uniform sampler2D t,a,b,c;uniform float uB,uS,uE,uK,uV,uW,uT;${NOISE}void main(){vec3 x=max(texture2D(t,v).rgb,0.)*uE;x+=(texture2D(a,v).rgb*.5+texture2D(b,v).rgb*.45+texture2D(c,v).rgb*.5)*uB;
      float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,uS);x*=mix(mix(vec3(1.),vec3(.90,.97,1.12),uW),mix(vec3(1.),vec3(1.05,1.,.94),uW),smoothstep(.02,.55,l));
      vec2 q=(v-.5)*vec2(1.,.9);x*=1.-uV*smoothstep(.16,.62,dot(q,q)*1.5);float m=max(x.r,max(x.g,x.b)),e=.68;if(m>e){float n=e+(1.-e)*(1.-exp(-(m-e)/(1.-e)*.72));x*=n/m;x=mix(x,vec3(n),clamp((m-1.)*.22,0.,.45));}gl_FragColor=vec4(x,1.);
      #include <colorspace_fragment>
      vec3 y=clamp(gl_FragColor.rgb,0.,1.);y=mix(y,y*y*(3.-2.*y),uK);y+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.;gl_FragColor.rgb=y;}`,
    );
  }
  size() {
    if (!this.on) return;
    const s = this.R.getDrawingBufferSize(new THREE.Vector2());
    this.t.setSize(s.x, s.y);
    this.L.forEach((p, i) => p.forEach(r => r.setSize(Math.max(2, s.x >> (2 + i)), Math.max(2, s.y >> (2 + i)))));
    this.s = s;
  }
  off() {
    if (!this.on) return;
    this.on = false;
    this.t.dispose();
    this.L.flat().forEach(r => r.dispose());
  }
  pass(m, to) {
    this.q.material = m;
    this.R.setRenderTarget(to);
    this.R.render(this.q, this.cam);
  }
  render(scene, cam, time = 0) {
    const R = this.R,
      k = this.k;
    if (!this.on) return R.render(scene, cam);
    if (!this.s) this.size();
    R.setRenderTarget(this.t);
    R.render(scene, cam);
    const sh = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    const px = r => [1 / r.width, 1 / r.height];
    this.mB.uniforms.t.value = this.t.texture;
    this.mB.uniforms.p.value.set(...px(this.t));
    this.pass(this.mB, this.L[0][0]);
    this.L.forEach(([a, b], i) => {
      if (i) {
        const s = this.L[i - 1][0];
        this.mD.uniforms.t.value = s.texture;
        this.mD.uniforms.p.value.set(...px(s));
        this.pass(this.mD, a);
      }
      const u = this.mG.uniforms,
        [x, y] = px(a);
      for (let n = 0; n < (i == 2 ? 2 : 1); n++) {
        u.t.value = a.texture;
        u.p.value.set(x * (1 + n), 0);
        this.pass(this.mG, b);
        u.t.value = b.texture;
        u.p.value.set(0, y * (1 + n));
        this.pass(this.mG, a);
      }
    });
    const u = this.mC.uniforms;
    u.t.value = this.t.texture;
    [u.a.value, u.b.value, u.c.value] = this.L.map(p => p[0].texture);
    u.uB.value = k.bloom;
    u.uS.value = k.sat;
    u.uE.value = k.exp;
    u.uK.value = k.con;
    u.uV.value = k.vig;
    u.uW.value = k.warm;
    u.uT.value = time;
    this.pass(this.mC, null);
    R.shadowMap.autoUpdate = sh;
  }
}
