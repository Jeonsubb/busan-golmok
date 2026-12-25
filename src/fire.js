// 광안리 불꽃. 불티마다 태어난 때와 처음 속도만 적어 두고 움직임은 셰이더가 계산한다. 꼬리는 같은 불티를 조금씩 늦게 겹쳐 그린다
import * as THREE from 'three';
import { U, NOISE } from './util.js';
const { random: R, sin, cos, PI, acos } = Math,
  col = (...a) =>
    a.map(c => {
      const q = new THREE.Color(c);
      return [q.r, q.g, q.b];
    });
export const KC = col('#ffcf6b', '#ff6a4a', '#7cc8ff', '#a6f08e', '#ff86c4', '#fff2d8', '#b89bff');
export class Fire {
  constructor(C, hi = true) {
    this.C = C;
    this.K = hi ? 7 : 4;
    this.f = hi ? 1 : 0.55;
    const N = (this.N = hi ? 64000 : 15000),
      g = (this.g = new THREE.BufferGeometry()),
      A = (n, s) => {
        const a = new THREE.BufferAttribute(new Float32Array(N * s), s);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(n, a);
        return a;
      };
    this.a = [A('position', 3), A('aV', 3), A('aC', 3), A('aK', 4), A('aM', 4)];
    this.h = 0;
    this.lo = 1e9;
    this.hi = -1;
    this.until = -1;
    this.a[3].array.fill(-99);
    // aK: 태어난 때, 사는 시간, 크기, 늦춤 / aM: 저항, 중력, 반짝임, 씨앗
    this.m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uP: { value: 900 } },
      vertexShader: `attribute vec3 aV,aC;attribute vec4 aK,aM;uniform float uT,uP;varying vec4 c;float hh(float a){return fract(sin(a*91.345)*47453.5453);}
      void main(){float t0=uT-aK.x,t=t0-aK.w,L=aK.y,k=aM.x;if(t<0.||t0>L){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;c=vec4(0.);return;}float e=(1.-exp(-k*t))/k;vec3 p=position+aV*e;p.y-=aM.y*(t-e)/k;
      vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float a=t0/L,b=pow(1.-a,.95)*exp(-aK.w*3.6);b*=mix(1.,step(.42,hh(floor(uT*22.)+aM.w*57.))*1.9,aM.z*smoothstep(.35,.8,a));float s=aK.z*uP/-m.z*(1.-aK.w*1.4)*(.6+.4*(1.-a))*(.35+.65*smoothstep(0.,.16,t0));gl_PointSize=max(s,1.4);b*=min(1.,s*s/1.9+.25);
      c=vec4(mix(aC,vec3(1.,.96,.88),exp(-t0*7.))*b*2.1*smoothstep(.0,.03,p.y+.05),1.);}`,
      fragmentShader:
        'varying vec4 c;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float a=(1.-d);gl_FragColor=vec4(c.rgb*(a*a*.75+pow(a,8.)*.9),1.);}',
    });
    this.o = new THREE.Points(g, this.m);
    this.o.frustumCulled = false;
    this.o.renderOrder = 5;
    this.o.visible = false;
    C.scene.add(this.o);
    this.flash = 0;
    this.fc = new THREE.Color();
    this.q = [];
  }
  put(x, y, z, vx, vy, vz, c, t0, L, sz, k, gr, tw, K = this.K, lag = 0.04) {
    const [a, b, d, e, f] = this.a.map(q => q.array),
      s = R();
    for (let i = 0; i < K; i++) {
      const h = this.h;
      a[h * 3] = x;
      a[h * 3 + 1] = y;
      a[h * 3 + 2] = z;
      b[h * 3] = vx;
      b[h * 3 + 1] = vy;
      b[h * 3 + 2] = vz;
      d[h * 3] = c[0];
      d[h * 3 + 1] = c[1];
      d[h * 3 + 2] = c[2];
      e[h * 4] = t0;
      e[h * 4 + 1] = L + i * lag;
      e[h * 4 + 2] = sz;
      e[h * 4 + 3] = i * lag;
      f[h * 4] = k;
      f[h * 4 + 1] = gr;
      f[h * 4 + 2] = tw;
      f[h * 4 + 3] = s;
      if (h < this.lo) this.lo = h;
      if (h > this.hi) this.hi = h;
      this.h = (h + 1) % this.N;
    }
  }
  // 둥글게 터지는 불꽃. k: 'peony' 국화, 'ring' 고리, 'willow' 금빛 버들, 'big' 가장 큰 한 발
  burst(x, y, z, { r = 6, c = KC[0], c2, k = 'peony', at = 0 } = {}) {
    const t = this.m.uniforms.uT.value + at,
      big = k == 'big',
      wi = k == 'willow' || big,
      n = ((big ? 1150 : wi ? 380 : k == 'ring' ? 120 : 360) * this.f) | 0,
      L = big ? 5 : wi ? 3.8 : 2.5,
      D = wi ? 1.15 : 1.75,
      G = wi ? 1.5 : 1.7,
      v = (r * D) / (1 - Math.exp(-D * L * 0.6)),
      tx = R() * PI,
      tz = R() * PI;
    for (let i = 0; i < n; i++) {
      let a = R() * 2 * PI,
        b = acos(2 * R() - 1),
        q = v * (k == 'ring' ? 1 : i % 4 == 0 ? 0.5 + R() * 0.2 : 0.88 + R() * 0.14),
        X = sin(b) * cos(a),
        Y = cos(b),
        Z = sin(b) * sin(a);
      if (k == 'ring') {
        a = (i / n) * 2 * PI;
        const cx = cos(a),
          cy = sin(a);
        X = cx * cos(tx);
        Y = cy * cos(tz) + cx * sin(tx) * 0.5;
        Z = cy * sin(tz);
      }
      if (big && i % 3 == 0) q *= 0.55;
      this.put(
        x,
        y,
        z,
        X * q,
        Y * q,
        Z * q,
        c2 && i % 2 ? c2 : c,
        t,
        L * (0.8 + R() * 0.32),
        wi ? 0.27 : 0.36,
        D,
        G,
        wi ? 0.9 : 0.6,
        this.K,
        wi ? 0.075 : 0.05,
      );
    }
    this.until = Math.max(this.until, t + L * 1.2 + 0.6);
    this.q.push([t, big ? 1.5 : 0.7, c]);
  }
  // 바다 위 바지선에서 올라가 터진다
  shell(x, z, y, o = {}) {
    const t = this.m.uniforms.uT.value + (o.at || 0),
      up = o.k == 'big' ? 1.35 : 0.95;
    for (let i = 0; i < 26 * this.f; i++) {
      const s = (i / 26) * up,
        v = 1 - Math.pow(1 - s / up, 2);
      this.put(
        x + (R() - 0.5) * 0.12,
        0.3 + (y - 0.3) * v,
        z + (R() - 0.5) * 0.12,
        (R() - 0.5) * 0.3,
        -0.4,
        (R() - 0.5) * 0.3,
        KC[5],
        t + s,
        0.42,
        0.13,
        2,
        1,
        0.6,
        2,
      );
    }
    this.burst(x, y, z, { ...o, at: (o.at || 0) + up });
    this.C.onLaunch?.(x, z, up + (o.at || 0), o.k);
  }
  update(dt) {
    const u = this.m.uniforms;
    u.uT.value += dt;
    const T = u.uT.value;
    u.uP.value = this.px || 900;
    this.o.visible = T < this.until;
    for (let i = this.q.length; i--;)
      if (T >= this.q[i][0]) {
        const [, k, c] = this.q.splice(i, 1)[0];
        this.flash = Math.max(this.flash, k);
        this.fc.setRGB(...c);
      }
    this.flash *= Math.exp(-dt * 4.5);
    if (this.hi >= 0) {
      for (const a of this.a) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
        a.needsUpdate = true;
      }
      this.lo = 1e9;
      this.hi = -1;
    }
  }
}
// 광안대교 나이아가라. 상판에서 은빛 불꽃이 바다로 쏟아진다
export class Niagara {
  constructor(C, b, hi = true) {
    this.C = C;
    const w = b.S * 2,
      N = hi ? 5200 : 1600,
      p = new Float32Array(N * 3),
      k = new Float32Array(N * 4);
    this.k = 0;
    for (let i = 0; i < N; i++) {
      const s = R() * 2 - 1,
        e = i % 2 ? 1 : -1;
      p.set([b.x + b.ux * s * b.S + b.nx * e * b.W, b.y - 0.12, b.z + b.uz * s * b.S + b.nz * e * b.W], i * 3);
      k.set([s, R(), 0.75 + R() * 0.55, e * (0.15 + R() * 0.5)], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 4));
    const u = (this.u = {
      uT: U.time,
      uO: { value: 0 },
      uP: { value: 900 },
      uD: { value: new THREE.Vector4(b.ux, b.uz, b.nx, b.nz) },
    });
    this.o = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: u,
        vertexShader: `attribute vec4 aK;uniform float uT,uO,uP;uniform vec4 uD;varying float a;void main(){float T=aK.z,t=mod(uT+aK.y*T*7.,T),on=smoothstep(0.,.12,uO*1.15-abs(aK.x));vec3 p=position;p.xz+=uD.zw*aK.w*t+uD.xy*sin(aK.y*63.)*.18*t;p.y-=.35*t+2.1*t*t;float w=step(p.y,.06);p.y=max(p.y,.06);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float s=(.10+.05*fract(aK.y*17.))*uP/-m.z;gl_PointSize=max(s,1.3);a=on*(1.-smoothstep(.55,1.,t/T))*(1.-w*.6)*(.55+.45*step(.35,fract(aK.y*31.+uT*9.)))*min(1.,s*s/1.6+.3);}`,
        fragmentShader:
          'varying float a;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(vec3(1.,.93,.8)*a*(1.-d)*1.7,1.);}',
      }),
    );
    // 불티 사이를 메우는 빛 장막
    const q = new THREE.BufferGeometry(),
      P = [],
      Q = [],
      I = [];
    let v = 0;
    for (const e of [-1, 1])
      for (let i = 0; i <= 40; i++) {
        const s = i / 20 - 1,
          x = b.x + b.ux * s * b.S + b.nx * e * (b.W + 0.06),
          z = b.z + b.uz * s * b.S + b.nz * e * (b.W + 0.06);
        P.push(x, b.y - 0.1, z, x + b.nx * e * 0.35, 0.02, z + b.nz * e * 0.35);
        Q.push(s * b.S, 1, s * b.S, 0);
        if (i) I.push(v - 2, v - 1, v, v - 1, v + 1, v);
        v += 2;
      }
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
    q.setIndex(I);
    this.c = new THREE.Mesh(
      q,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...u, uS: { value: b.S } },
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;uniform float uT,uO,uS;${NOISE}void main(){float on=smoothstep(0.,.12,uO*1.15-abs(v.x/uS));float y=clamp(1.-v.y,0.,1.),f=sqrt(y)*2.2;float a=pow(vn(vec2(v.x*9.,f*2.-uT*5.5)),2.)*.9+pow(vn(vec2(v.x*26.,f*3.-uT*8.)),3.)*1.3;a*=smoothstep(1.,.72,y)*(.35+.65*(1.-y));a+=exp(-y*16.)*1.4;gl_FragColor=vec4(vec3(1.,.9,.74)*a*on*.85,1.);}`,
      }),
    );
    for (const o of [this.o, this.c]) {
      o.frustumCulled = false;
      o.renderOrder = 4;
      o.visible = false;
      C.scene.add(o);
    }
    this.v = 0;
  }
  // v: 0이면 꺼지고 1이면 가운데서 양끝으로 번진다
  update(dt, px) {
    const u = this.u,
      d = this.v - u.uO.value;
    u.uO.value += Math.sign(d) * Math.min(Math.abs(d), dt * (d > 0 ? 0.75 : 0.9));
    u.uP.value = px || 900;
    this.o.visible = this.c.visible = u.uO.value > 0.002;
  }
}
