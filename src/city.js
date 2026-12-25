import * as THREE from 'three';
import { gates } from './gate.js';
import {
  clamp,
  lerp,
  rng,
  b64,
  Geo,
  patch,
  U,
  NOISE,
  matV,
  sstep,
  DK,
  duckAt,
  cut,
  ghost,
  hole,
  matC,
  part,
} from './util.js';
import { buildLandmarks } from './landmarks.js';
import { Crowd } from './crowd.js';
import { Spots } from './spots.js';
// 모형으로 새로 지어서 도시 자료에는 자리만 남은 곳
const GONE = new Set([
  'bexco',
  'cinema',
  'yonggungsa',
  'stadium',
  'beomeosa',
  'jukseong',
  'maritime',
  'sanseong',
  'dongnae',
  'un',
  'lotteworld',
  'eulsukdo',
  'yeongdo',
  'songdocable',
  'gimhae',
]);
const LC = ['#d9d2c3', '#5f9159', '#93ba6d', '#cbbf72', '#f1dfb0', '#c4c5c6'],
  HW = [0.55, 0.7, 0.9, 1, 1.1];
export class City {
  constructor(D, opt) {
    this.D = D;
    this.opt = opt;
    const m = D.meta;
    this.m = m;
    this.h = b64(D.h, Int16Array);
    this.lc = b64(D.lc, Uint8Array);
    this.gid = b64(D.gid, Uint8Array);
    this.scene = new THREE.Scene();
    this.kind = 'city';
    this.water = 0;
    this.scale = 1;
    {
      const w = (129.1289 - m.lon0) * m.kx,
        v = -(35.1478 - m.lat0) * m.kz;
      for (let j = 0; j < m.H; j++)
        for (let i = 0; i < m.W; i++) {
          const x = m.x0 + i * m.C - w,
            z = m.z0 + j * m.C - v;
          if (Math.hypot(x, z) < 25 && Math.abs(x * -0.784 + z * -0.621) < 8)
            this.h[j * m.W + i] = Math.min(this.h[j * m.W + i], -120);
        }
    }
    for (let i = 0; i < (D.hs || []).length; i += 2) this.h[D.hs[i]] = D.hs[i + 1];
    this.plots();
    this.vd = 1;
    this.lb = 1;
    this.lt = null;
    this.uL = { uLA: { value: D.alleys.map(a => new THREE.Vector3(a.x, a.z, 0)) }, uLB: { value: 1 } };
    this.tick = [];
    this.hash = new Map();
    this.decks = new Map();
    this.chunks = [];
    this.terrain();
    this.sea();
    this.buildings();
    this.trees();
    this.roads();
    this.cars();
    this.stations();
    buildLandmarks(this);
    this.posts();
    this.lamps();
    const Q = (this.sp3 = new Spots(this));
    this.tick.push((dt, f) => Q.update(dt, f));
    const W = (this.crowd = new Crowd(this, opt));
    this.tick.push((dt, f, cam) => W.update(dt, f, cam));
  }
  // 명소 모형이 차지하는 땅
  plots() {
    const M = (this.fpM = new Map());
    for (const s of this.D.spots)
      if (s.m) {
        const [x, z, r, , , w, d] = s.m,
          R = Math.hypot(w, d) / 2 + 1,
          q = [x, z, Math.cos(r), Math.sin(r), w / 2, d / 2];
        for (let i = Math.floor((x - R) / 6); i <= Math.floor((x + R) / 6); i++)
          for (let j = Math.floor((z - R) / 6); j <= Math.floor((z + R) / 6); j++) {
            const k = i * 4096 + j;
            let a = M.get(k);
            a || M.set(k, (a = []));
            a.push(q);
          }
      }
  }
  plot(x, z, g = 0) {
    const a = this.fpM.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    if (a)
      for (const q of a) {
        const dx = x - q[0],
          dz = z - q[1];
        if (Math.abs(dx * q[2] - dz * q[3]) < q[4] + g && Math.abs(dx * q[3] + dz * q[2]) < q[5] + g) return true;
      }
    return false;
  }
  T(x, z) {
    const m = this.m,
      fx = clamp((x - m.x0) / m.C, 0, m.W - 1.001),
      fz = clamp((z - m.z0) / m.C, 0, m.H - 1.001),
      i = fx | 0,
      j = fz | 0,
      a = fx - i,
      b = fz - j,
      h = this.h,
      k = j * m.W + i,
      A = h[k],
      B = h[k + m.W],
      C = h[k + 1],
      E = h[k + m.W + 1];
    return (a + b <= 1 ? A + a * (C - A) + b * (B - A) : E + (1 - a) * (B - E) + (1 - b) * (C - E)) / 100;
  }
  cell(A, x, z) {
    const m = this.m;
    return A[clamp(Math.round((z - m.z0) / m.C), 0, m.H - 1) * m.W + clamp(Math.round((x - m.x0) / m.C), 0, m.W - 1)];
  }
  gu(x, z) {
    return this.D.gu[this.cell(this.gid, x, z) - 1]?.n || '';
  }
  terrain() {
    const m = this.m,
      { W, H, C } = m,
      h = this.h,
      r = rng(5),
      S = 48,
      cols = LC.map(c => new THREE.Color(c)),
      rock = new THREE.Color('#98927f'),
      bed = new THREE.Color('#cfc39a'),
      deep = new THREE.Color('#2d6a86'),
      c = new THREE.Color(),
      far = new THREE.Color('#a3ad96');
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      key: 'ter',
      vh: 'attribute float aU;varying float vU;varying vec3 vW;',
      vb: 'vU=aU;vW=position;',
      fh: 'varying float vU;varying vec3 vW;',
      fc: `float dd=length(fwidth(vW.xz));float nz=vn(vW.xz*.9)*.5+vn(vW.xz*3.7)*.5;diffuseColor.rgb*=mix(1.,.9+.2*nz,clamp(1.-dd*.6,0.,1.));
      vec2 g=abs(fract(vW.xz*.8)-.5);float ln=smoothstep(.47,.495,max(g.x,g.y));diffuseColor.rgb*=1.-ln*.1*smoothstep(.6,1.,vU)*clamp(1.-dd*4.,0.,1.);
      float tuft=step(.8,vn(vW.xz*7.))*(1.-vU)*clamp(1.-dd*5.,0.,1.);diffuseColor.rgb*=1.+tuft*.12;`,
    });
    for (let cj = 0; cj < H - 1; cj += S)
      for (let ci = 0; ci < W - 1; ci += S) {
        const w = Math.min(S, W - 1 - ci),
          d = Math.min(S, H - 1 - cj),
          n = (w + 1) * (d + 1),
          P = new Float32Array(n * 3),
          N = new Float32Array(n * 3),
          K = new Float32Array(n * 3),
          A = new Float32Array(n),
          I = [];
        let q = 0;
        for (let j = 0; j <= d; j++)
          for (let i = 0; i <= w; i++, q++) {
            const x = ci + i,
              z = cj + j,
              k = z * W + x,
              y = h[k] / 100;
            P.set([m.x0 + x * C, y, m.z0 + z * C], q * 3);
            const gx = (h[z * W + Math.min(x + 1, W - 1)] - h[z * W + Math.max(x - 1, 0)]) / 100 / (2 * C),
              gz = (h[Math.min(z + 1, H - 1) * W + x] - h[Math.max(z - 1, 0) * W + x]) / 100 / (2 * C),
              l = Math.hypot(gx, 1, gz);
            N.set([-gx / l, 1 / l, -gz / l], q * 3);
            const L = this.lc[k];
            if (y <= 0) c.copy(bed).lerp(deep, clamp(-y / 2.2, 0, 1));
            else {
              c.copy(cols[L] || cols[0]);
              const s = Math.hypot(gx, gz);
              if (L == 1) c.lerp(rock, sstep(1.1, 1.9, s) * 0.8);
              if (!this.gid[k]) c.lerp(far, 0.45);
              if (y < 0.7 && L != 5) c.lerp(cols[4], 0.35);
              c.multiplyScalar(0.95 + r() * 0.09);
            }
            K.set([c.r, c.g, c.b], q * 3);
            A[q] = y > 0 && (L == 0 || L == 5) ? 1 : 0;
            if (i < w && j < d) {
              const a = q,
                b = q + w + 1;
              I.push(a, b, a + 1, b, b + 1, a + 1);
            }
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        g.setAttribute('color', new THREE.BufferAttribute(K, 3));
        g.setAttribute('aU', new THREE.BufferAttribute(A, 1));
        g.setIndex(I);
        g.computeBoundingSphere();
        const o = new THREE.Mesh(g, mat);
        o.receiveShadow = true;
        o.matrixAutoUpdate = false;
        this.scene.add(o);
      }
  }
  sea() {
    const m = this.m,
      t = new Uint8Array(m.W * m.H * 4);
    for (let i = 0; i < m.W * m.H; i++) {
      t[i * 4] = clamp(((this.h[i] / 100 + 6) / 7) * 255, 0, 255);
      t[i * 4 + 3] = 255;
    }
    const tx = new THREE.DataTexture(t, m.W, m.H);
    tx.magFilter = tx.minFilter = THREE.LinearFilter;
    tx.needsUpdate = true;
    this.seaMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uH: { value: tx },
        uT: U.time,
        uN: U.night,
        uB: { value: new THREE.Vector4(m.x0, m.z0, 1 / (m.W * m.C), 1 / (m.H * m.C)) },
        uSun: { value: new THREE.Vector3(0, 1, 0) },
        uSunC: { value: new THREE.Color() },
        uFog: { value: new THREE.Color() },
        uFF: { value: new THREE.Vector2(200, 900) },
        uHalf: { value: m.C / 2 },
        uDk: { value: 1 },
        uRf: { value: null },
        uRk: { value: 0 },
        uRm: { value: new THREE.Matrix4() },
        uFl: { value: new THREE.Color(0, 0, 0) },
        ...this.uL,
      },
      vertexShader:
        'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D uH,uRf;uniform mat4 uRm;uniform vec3 uFl;uniform float uT,uN,uHalf,uDk,uRk;uniform vec4 uB;uniform vec3 uSun,uSunC,uFog,uLA[12];uniform float uLB;uniform vec2 uFF;varying vec3 vW;${NOISE}
      void main(){vec2 uv=(vW.xz-uB.xy+uHalf)*uB.zw;float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);float h=mix(-6.,texture2D(uH,clamp(uv,0.,1.)).r*7.-6.,inb);float d=clamp(-h,0.,6.);float dist=distance(vW,cameraPosition);
      vec3 V=normalize(cameraPosition-vW);vec2 p=vW.xz;float f=clamp(1.-dist/260.,0.,1.);vec2 q=p*.35+uT*vec2(.25,.17),r=p*1.3-uT*vec2(.3,.42);float e=.3;
      float a=vn(q)+.4*vn(r),bx=vn(q+vec2(e,0.))+.4*vn(r+vec2(e,0.)),bz=vn(q+vec2(0.,e))+.4*vn(r+vec2(0.,e));vec3 n=normalize(vec3((a-bx)*(.15+.5*f),1.,(a-bz)*(.15+.5*f)));
      vec3 sh=mix(vec3(.30,.70,.70),vec3(.13,.45,.60),smoothstep(.1,1.6,d));sh=mix(sh,vec3(.07,.28,.45),smoothstep(1.5,5.8,d));sh*=mix(1.,.28,uN)*uDk;
      float fr=pow(1.-max(dot(n,V),0.),3.);vec3 c=mix(sh,mix(uFog,vec3(1.),.05),fr*.55);float sp=pow(max(dot(reflect(-V,n),uSun),0.),90.);c+=uSunC*sp*1.1;
      // 비친 모습. 잔물결 때문에 불빛이 위아래로 길게 늘어진다
      if(uRk>.001){vec4 g=uRm*vec4(vW.x,0.,vW.z,1.);vec2 ru=g.xy/g.w;float wa=vn(p*vec2(1.1,3.4)+uT*vec2(.35,.9))-.5,wb=vn(p*vec2(3.1,7.)-uT*vec2(.6,1.3))-.5,ne=clamp(40./dist,0.,1.);wa*=ne;wb*=ne;ru.x+=(wa*.012+wb*.006)*1.5;vec3 rs=vec3(0.);float rw=0.;for(int i=0;i<7;i++){float o=(float(i)-2.)*.019*(1.+wb*.9)+wa*.035;float k=exp(-abs(float(i)-2.)*.42);vec3 tx=texture2D(uRf,clamp(ru+vec2(0.,o),.002,.998),1.2).rgb;float tm=max(tx.r,max(tx.g,tx.b));rs+=tx*(1./(1.+max(0.,tm-.5)*.55))*k;rw+=k;}
        float fk=uRk*(.16+.84*pow(1.-max(V.y,0.),4.))*smoothstep(0.,.35,d);c=mix(c,rs/rw*vec3(.86,.93,1.)+sh*.32,clamp(fk*.86,0.,.92));}
      // 불 켜진 물가의 빛이 바다로 번진다
      if(uN>.3){float lt=uLB;if(uLB<.999)for(int i=0;i<12;i++)lt=max(lt,1.-smoothstep(uLA[i].z*.7,uLA[i].z+.01,distance(vW.xz,uLA[i].xy)));float gs=.55+.9*vn(p*vec2(.9,2.6)+uT*vec2(.2,.6));c+=vec3(1.,.64,.32)*(exp(-d*1.5)*.20+exp(-d*.55)*.07)*gs*lt*(uN-.3)*1.4*inb*step(.02,d)*(1.-.75*uRk);}
      c+=uFl*(.05+.5*fr)*smoothstep(.1,.8,d);
      float w=sin(d*9.-uT*1.4+vn(p*.5)*5.)*.5+.5;float fo=smoothstep(.55,.0,d)*smoothstep(.45,.75,w*.6+vn(p*2.+uT*.3)*.6)+smoothstep(.12,0.,d)*.7;c=mix(c,vec3(.97)*mix(1.,.45,uN),clamp(fo,0.,.85)*inb);
      float crest=smoothstep(.86,.93,vn(p*vec2(.8,2.6)+uT*vec2(.2,.5)))*smoothstep(1.5,3.,d)*f;c+=crest*.09*(1.-uN);
      c=mix(c,uFog,smoothstep(uFF.x,uFF.y,dist));gl_FragColor=vec4(c,mix(.72,.97,smoothstep(0.,1.2,d)));gl_FragColor=linearToOutputTexel(gl_FragColor);}`,
    });
    const g = new THREE.PlaneGeometry(9000, 9000);
    g.rotateX(-Math.PI / 2);
    const o = (this.seaO = new THREE.Mesh(g, this.seaMat));
    o.renderOrder = 1;
    this.scene.add(o);
  }
  addBox(cx, cz, hw, hd, rot, top, b) {
    const id = [cx, cz, hw, hd, Math.cos(rot), Math.sin(rot), top, b],
      r = Math.hypot(hw, hd);
    for (let i = Math.floor((cx - r) / 6); i <= Math.floor((cx + r) / 6); i++)
      for (let j = Math.floor((cz - r) / 6); j <= Math.floor((cz + r) / 6); j++) {
        const k = i * 4096 + j;
        let a = this.hash.get(k);
        a || this.hash.set(k, (a = []));
        a.push(id);
      }
  }
  // 이 자리를 막은 것. 0 없음, 1 보통 건물, 2 비켜 줄 수 없는 것
  view(x, z, hw, hd, y0, y1) {
    (this.vw || (this.vw = [])).push([x, z, hw, hd, y0, y1]);
  }
  hit(x, z, y) {
    let h = 0;
    for (const b of this.vw || [])
      if (y > b[4] && y < b[5] && Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]) return 2;
    const a = this.hash.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    if (a)
      for (const b of a) {
        if (y > b[6]) continue;
        const dx = x - b[0],
          dz = z - b[1];
        if (Math.abs(dx * b[4] - dz * b[5]) < b[2] && Math.abs(dx * b[5] + dz * b[4]) < b[3]) {
          if (b[7] != 1) return 2;
          h = 1;
        }
      }
    return h;
  }
  chunk(map, x, z, S) {
    const k = Math.floor(x / S) + ',' + Math.floor(z / S);
    let a = map.get(k);
    a || map.set(k, (a = []));
    return a;
  }
  buildings() {
    const D = this.D,
      xz = b64(D.bxz, Int16Array),
      mt = b64(D.bmeta, Uint8Array),
      n = xz.length / 2,
      map = new Map(),
      off = new Set(D.rb),
      P = [
        ['#ece4d4', '#ddcbb1', '#c48a67', '#b0644b', '#f1ece1', '#cfd8d2', '#e2c9b2', '#d8b48f'],
        ['#d9d6cf', '#c9beab', '#efebe2', '#b9c3c9', '#a97a5f', '#d7c49f'],
        ['#f3f0e9', '#ece6da', '#e4e9ea', '#f0e7d9'],
        ['#7fa3b8', '#8fb0ba', '#6f93ac'],
        ['#b9c6cc', '#cfcabd', '#9fb4c4', '#d6d6d2'],
      ].map(a => a.map(c => new THREE.Color(c)));
    for (let i = 0; i < n; i++) {
      if (off.has(i)) continue;
      const x = xz[i * 2] / 20,
        z = xz[i * 2 + 1] / 20;
      this.chunk(map, x, z, 160).push(i);
    }
    // 주인공 가까이 있는 것은 카메라를 가리면 비쳐 보이는 재질로 바꿔 그린다
    const mb = () => {
        const mat = patch(new THREE.MeshLambertMaterial(), {
          key: 'bld',
          vh: DK + 'attribute vec4 aI;attribute vec3 aD;varying vec4 vI;varying vec3 vL,vD,vO;varying vec2 vWp;',
          vb: 'vWp=(instanceMatrix*vec4(position,1.)).xz;vI=aI;vD=aD;vL=vec3(position.x*aD.x,(position.y+.5)*aD.y,position.z*aD.z);vO=normal;transformed.y-=1.03*duck((instanceMatrix*vec4(0.,0.,0.,1.)).xz);',
          fh: 'varying vec4 vI;varying vec3 vL,vD,vO;varying vec2 vWp;uniform vec3 uLA[12];uniform float uLB;float bx(float a,float b,float v,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}',
          fc: `vec3 bc=diffuseColor.rgb;float gl=0.;vec3 gc=vec3(1.,.82,.52);vec3 an=abs(vO);float sd=vI.z,ty=vI.x;
      if(an.y>.5){vec3 rc=ty<.5?(sd<.45?vec3(.20,.42,.28):sd<.6?vec3(.55,.26,.16):sd<.7?vec3(.16,.33,.48):vec3(.50,.50,.48)):ty<3.5?vec3(.47,.49,.48):vec3(.33,.45,.55);vec2 e=vD.xz*.5-abs(vL.xz);float b=step(min(e.x,e.y),.11);bc=mix(rc*(.9+.2*vn(vL.xz*3.+sd*40.)),bc*.96,b);}
      else{float L=an.x>.5?vD.z:vD.x,u=(an.x>.5?vL.z:vL.x)+L*.5,v=vL.y-vI.w,Ht=vD.y-vI.w;float wd=max(fwidth(u),fwidth(v));float vis=clamp(1.3-wd*3.,0.,1.);float gf=ty<3.5?1.12:0.;float aw=.02+wd*.7;
        if(v<0.){bc*=.8;}
        else if(ty>3.5){bc*=.93+.07*step(.5,fract(u*4.));float w=bx(Ht*.62,Ht*.8,v,aw)*bx(.12,.88,fract(u*1.3),.08);bc=mix(bc,vec3(.25,.33,.38),w*vis);gl=w*step(.6,h21(vec2(floor(u*1.3),sd*9.)));}
        else if(v<gf){float k=floor(u/.95),c=h21(vec2(k,sd*31.));float f=fract(u/.95);if(ty<.5){float w=bx(.3,.7,f,.05)*bx(.0,.72,v,aw);bc=mix(bc,k<.5?vec3(.35,.24,.18):vec3(.42,.5,.54),w*vis*step(.35,c));gl=w*step(.75,c)*.7;}
          else{float w=bx(.06,.94,f,.03)*bx(.02,.72,v,aw);bc=mix(bc,vec3(.22,.28,.31),w*vis);gl=w*step(.3,c)*.9;float s=bx(.78,1.04,v,aw)*bx(.03,.97,f,.02);vec3 sc=c<.17?vec3(.72,.10,.08):c<.34?vec3(.05,.29,.47):c<.5?vec3(.88,.66,.13):c<.64?vec3(.08,.36,.24):c<.8?vec3(.93,.92,.88):vec3(.75,.32,.08);if(ty<1.5||c<.6)bc=mix(bc,sc,s*vis);gl=max(gl,s*.55);gc=mix(gc,sc*1.6+.1,s);}}
        else{float fh=ty>2.5?.42:ty>1.5?.40:.56,cw=ty>2.5?.4:ty>1.5?.46:ty>.5?.5:.72;float n=max(1.,floor((Ht-gf-.12)/fh)),m=max(1.,floor(L/cw));float fv=(v-gf)/(Ht-gf-.12)*n,fu=u/L*m;vec2 c=vec2(floor(fu),floor(fv));float r=h21(c+sd*77.);
          if(fv<n){float w;if(ty>2.5)w=bx(.06,.94,fract(fu),.04)*bx(.1,.92,fract(fv),.06);else if(ty>1.5){bool side=L<1.8;w=side?bx(.42,.58,u/L,.02)*bx(.25,.7,fract(fv),.06):bx(.08,.92,fract(fu),.04)*bx(.3,.88,fract(fv),.06);if(!side)bc*=1.-.13*bx(.0,.24,fract(fv),.04)*vis;else if(sd>.35)bc=mix(bc,sd<.6?vec3(.25,.45,.6):sd<.8?vec3(.75,.42,.22):vec3(.35,.5,.36),bx(.12,.3,u/L,.02)*.8);}
            else w=bx(.22,.8,fract(fu),.05)*bx(.25,.78,fract(fv),.06);
            bc=mix(bc,ty>2.5?vec3(.20,.36,.48)+.1*r:vec3(.27,.36,.42)+.08*r,w*mix(.35,1.,vis));gl=w*step(ty>2.5?.5:.55,r)*(.6+.4*r);}
          if(ty>.5&&ty<1.5&&sd>.55&&an.z>.5){float s=bx(.8,.95,u/L,.02)*bx(gf+.1,Ht-.25,v,aw);vec3 sc=sd<.7?vec3(.7,.12,.1):sd<.85?vec3(.06,.3,.45):vec3(.88,.7,.2);bc=mix(bc,sc,s);gl=max(gl*(1.-s),s*.7);gc=mix(gc,sc*1.6+.1,s);}}
        gl=mix(gl,(.13+.62*pow(h21(vec2(sd*913.7,ty+3.)),1.8))*step(0.,v),1.-vis);gc=mix(gc,mix(vec3(1.,.70,.38),vec3(1.,.90,.74),step(.62,h21(vec2(sd*371.,7.)))),1.-vis);
        bc*=.86+.14*smoothstep(0.,1.6,v);}
      diffuseColor.rgb=bc;`,
          fe: 'float lt=uLB;if(uLB<.999&&uN>.01)for(int i=0;i<12;i++)lt=max(lt,1.-smoothstep(uLA[i].z*.7,uLA[i].z+.01,distance(vWp,uLA[i].xy)));totalEmissiveRadiance+=gc*gl*uN*1.05*lt;',
        });
        {
          const f = mat.onBeforeCompile;
          mat.onBeforeCompile = s => {
            f(s);
            Object.assign(s.uniforms, this.uL);
          };
        }
        return mat;
      },
      mat = mb(),
      mats = [
        mat,
        ghost(
          cut(mb(), 'bld'),
          '.5*vec2(length(instanceMatrix[0].xz),length(instanceMatrix[2].xz)),instanceMatrix[3].y+.5*instanceMatrix[1].y,0.',
        ),
      ];
    const unit = new THREE.BoxGeometry(1, 1, 1),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      v = new THREE.Vector3(),
      s = new THREE.Vector3(),
      c = new THREE.Color();
    const tk = new Geo();
    tk.cyl(0.27, 0.42, 0, 0.14, 0, '#2f77b8', 8, 0.24).cyl(0.12, 0.06, 0, 0.56, 0, '#2a68a2', 8);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      tk.box(0.05, 0.16, 0.05, a * 0.16, 0, b * 0.16, '#777');
    const hut = new Geo();
    hut
      .box(0.8, 0.62, 0.7, 0, 0, 0, '#d9d2c4')
      .box(0.9, 0.07, 0.8, 0, 0.62, 0, '#6f8b74')
      .box(0.26, 0.44, 0.04, 0, 0, 0.36, '#5d6a70');
    const tg = tk.geo(),
      hg = hut.geo(),
      pn = () =>
        patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
          key: 'prop',
          vh: DK,
          vb: '{vec3 io=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed*=1.-smoothstep(uR*.45,uR*.6,distance(io.xz,uF.xz));transformed.y-=16.*duck(io.xz);}',
        }),
      pm = pn(),
      pms = [pm, ghost(cut(pn(), 'prop'), 'vec2(.4),instanceMatrix[3].y+1.,1.1')];
    for (const ids of map.values()) {
      const N = ids.length,
        o = new THREE.InstancedMesh(unit.clone(), mat, N),
        aI = new Float32Array(N * 4),
        aD = new Float32Array(N * 3),
        pt = [],
        ph = [];
      ids.forEach((i, k) => {
        const x = xz[i * 2] / 20,
          z = xz[i * 2 + 1] / 20,
          j = i * 6,
          rot = (-mt[j] / 255) * Math.PI,
          t = mt[j + 1],
          h0 = mt[j + 2] / 6,
          h = h0 > 11 ? 11 + (h0 - 11) * 0.42 : h0,
          w = mt[j + 3] / 50,
          d = mt[j + 4] / 50,
          sd = mt[j + 5] / 255;
        let lo = 1e9,
          hi = -1e9;
        for (const [a, b] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
          [0, 0],
        ]) {
          const px = x + (Math.cos(rot) * a * w) / 2 + (Math.sin(rot) * b * d) / 2,
            pz = z - (Math.sin(rot) * a * w) / 2 + (Math.cos(rot) * b * d) / 2,
            y = this.T(px, pz);
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
        const H = hi - lo + h + 0.15;
        q.setFromAxisAngle(up, rot);
        M.compose(v.set(x, lo - 0.15 + H / 2, z), q, s.set(w, H, d));
        o.setMatrixAt(k, M);
        const pl = P[t];
        c.copy(pl[Math.floor(sd * 7919) % pl.length]);
        c.multiplyScalar(0.94 + sd * 0.1);
        o.setColorAt(k, c);
        aI.set([t, h, sd, hi - lo + 0.15], k * 4);
        aD.set([w, H, d], k * 3);
        const top = lo - 0.15 + H;
        this.addBox(x, z, w / 2, d / 2, rot, top, 1);
        if (t < 2) {
          const off = (a, b) => [x + Math.cos(rot) * a + Math.sin(rot) * b, z - Math.sin(rot) * a + Math.cos(rot) * b];
          if (sd > 0.5) {
            const [a, b] = off(w * 0.24, -d * 0.24);
            pt.push([a, top, b, rot, 0.48 + sd * 0.3, sd]);
          }
          if (mt[j + 5] % 3) {
            const [a, b] = off(-w * 0.2, d * 0.1);
            ph.push([a, top, b, rot, 0.8 + sd * 0.3, sd]);
          }
        }
      });
      o.geometry.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 4));
      o.geometry.setAttribute('aD', new THREE.InstancedBufferAttribute(aD, 3));
      o.castShadow = o.receiveShadow = true;
      o.customDepthMaterial = this.dkD('bldD', 'transformed.y-=1.03*duck((instanceMatrix*vec4(0.,0.,0.,1.)).xz);');
      o.computeBoundingSphere();
      o.mk = mats;
      this.scene.add(o);
      this.chunks.push([o, 820]);
      for (const [A, g] of [
        [pt, tg],
        [ph, hg],
      ])
        if (A.length) {
          const e = new THREE.InstancedMesh(g, pm, A.length);
          A.forEach((p, k) => {
            q.setFromAxisAngle(up, p[3]);
            M.compose(v.set(p[0], p[1], p[2]), q, s.setScalar(p[4]));
            e.setMatrixAt(k, M);
            e.setColorAt(k, c.set(g == tg && p[5] > 0.75 ? '#ffd76a' : '#ffffff'));
          });
          e.computeBoundingSphere();
          e.castShadow = true;
          e.customDepthMaterial = this.dkD('propD', 'transformed*=1.-duck((instanceMatrix*vec4(0.,0.,0.,1.)).xz);');
          e.mk = pms;
          this.scene.add(e);
          this.chunks.push([e, U.far.value * 0.62]);
        }
    }
  }
  dkD(key, vb) {
    const m = this.dkM || (this.dkM = {});
    return (
      m[key] ||
      (m[key] = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { key, vh: DK, vb }))
    );
  }
  trees() {
    const D = this.D,
      xz = b64(D.txz, Int16Array),
      tk = b64(D.tk, Uint8Array),
      n = xz.length / 2;
    const pine = new Geo();
    pine
      .cyl(0.13, 0.7, 0, 0, 0, '#6b4e38', 5)
      .cone(0.95, 1.5, 0, 0.5, 0, '#3f7a48', 7)
      .cone(0.72, 1.3, 0, 1.25, 0, '#4a8a50', 7)
      .cone(0.45, 1, 0, 2, 0, '#579a58', 7);
    const leaf = new Geo();
    leaf
      .cyl(0.13, 0.9, 0, 0, 0, '#74553d', 5, 0.1)
      .ico(0.92, 0, 1.5, 0, '#5c9a4b', 0.95)
      .ico(0.62, 0.45, 1.15, 0.25, '#6cab55', 0.9)
      .ico(0.55, -0.4, 1.2, -0.3, '#528c45', 0.9);
    const park = new Geo();
    park.cyl(0.12, 1, 0, 0, 0, '#7a5a42', 5, 0.09).ico(1.05, 0, 1.75, 0, '#7fb85c', 0.85, 1);
    const cam = new Geo();
    cam.cyl(0.1, 0.4, 0, 0, 0, '#6b4e38', 5).ico(0.78, 0, 0.95, 0, '#2f6b41', 0.95, 1);
    const r = rng(9);
    for (let i = 0; i < 15; i++) {
      const a = r() * 6.28,
        b = r() * 1.9 - 0.4,
        k = 0.8;
      cam.ico(
        0.1,
        Math.cos(a) * Math.cos(b) * k,
        0.95 + Math.sin(b) * k * 0.95,
        Math.sin(a) * Math.cos(b) * k,
        '#d23b3f',
      );
    }
    const gs = [pine, leaf, park, cam].map(g => g.geo()),
      mt = () =>
        patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
          key: 'tree',
          vh: DK,
          vb: '{vec3 io=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float ds=distance(io.xz,uF.xz);transformed*=(1.-smoothstep(uR*.8,uR,ds))*(1.-duck(io.xz));transformed.x+=sin(uT*1.3+io.x*.3+io.z*.2)*.035*position.y;}',
        }),
      mat = mt(),
      mats = [mat, ghost(cut(mt(), 'tree'), 'vec2(.5),instanceMatrix[3].y+2.6,0.', 1.9)],
      map = new Map();
    this.treeAt = new Map();
    {
      const off = new Set(D.rt);
      for (let i = 0; i < n; i++) if (!off.has(i)) this.chunk(map, xz[i * 2] / 20, xz[i * 2 + 1] / 20, 120).push(i);
    }
    const M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      v = new THREE.Vector3(),
      s = new THREE.Vector3(),
      c = new THREE.Color();
    for (const ids of map.values())
      for (let k = 0; k < 4; k++) {
        const L = ids.filter(
          i =>
            tk[i * 2] == k &&
            !this.D.lm.some(l => !GONE.has(l.id) && Math.hypot(l.x - xz[i * 2] / 20, l.z - xz[i * 2 + 1] / 20) < 3.6),
        );
        if (!L.length) continue;
        const o = new THREE.InstancedMesh(gs[k], mat, L.length);
        L.forEach((i, j) => {
          const x = xz[i * 2] / 20,
            z = xz[i * 2 + 1] / 20,
            sd = tk[i * 2 + 1] / 255,
            f = k < 2 ? 1 + sd * 0.55 : 0.85 + sd * 0.4;
          q.setFromAxisAngle(up, sd * 20);
          M.compose(v.set(x, this.T(x, z) - 0.08, z), q, s.set(f, f * (0.9 + sd * 0.25), f));
          o.setMatrixAt(j, M);
          o.setColorAt(j, c.setScalar(0.85 + sd * 0.27));
        });
        o.castShadow = this.opt.hi;
        o.customDepthMaterial = this.dkD('treeD', 'transformed*=1.-duck((instanceMatrix*vec4(0.,0.,0.,1.)).xz);');
        o.computeBoundingSphere();
        o.mk = mats;
        this.scene.add(o);
        this.chunks.push([o, U.far.value, 1]);
      }
  }
  roads() {
    this.lf = [];
    this.lfH = new Map();
    const rec = (ax, az, bx, bz, hw, ya, yb) => {
      const F = this.lf,
        k = F.length,
        w = hw + 0.1;
      F.push(ax, az, bx, bz, hw, ya, yb);
      for (let u = Math.floor((Math.min(ax, bx) - w) / 6); u <= Math.floor((Math.max(ax, bx) + w) / 6); u++)
        for (let v = Math.floor((Math.min(az, bz) - w) / 6); v <= Math.floor((Math.max(az, bz) + w) / 6); v++) {
          const c = u * 4096 + v;
          let L = this.lfH.get(c);
          L || this.lfH.set(c, (L = []));
          L.push(k);
        }
    };
    const R = this.D.roads,
      map = new Map(),
      dm = new Map(),
      solid = new Geo(),
      cat = [];
    this.lane = [];
    this.named = {};
    const seg = (A, a, b, la, lb, hw, cls, yo, deck) => {
      const dx = b[0] - a[0],
        dz = b[2] - a[2],
        l = Math.hypot(dx, dz) || 1,
        nx = (-dz / l) * hw,
        nz = (dx / l) * hw,
        ax = a[0],
        az = a[2],
        bx = b[0],
        bz = b[2],
        ah = deck ? a[1] + 0.02 : a[1] + yo,
        bh = deck ? b[1] + 0.02 : b[1] + yo,
        y = (x, z, h) => (deck ? h : this.T(x, z) + h);
      let x0 = ax - nx,
        z0 = az - nz,
        x1 = bx - nx,
        z1 = bz - nz,
        y0 = y(x0, z0, ah),
        y1 = y(x1, z1, bh);
      for (let s = -1; s < 1; s++) {
        const t = s + 1,
          x2 = ax + nx * t,
          z2 = az + nz * t,
          x3 = bx + nx * t,
          z3 = bz + nz * t,
          y2 = y(x2, z2, ah),
          y3 = y(x3, z3, bh);
        A.push(
          x0,
          y0,
          z0,
          s,
          la,
          cls,
          x2,
          y2,
          z2,
          t,
          la,
          cls,
          x1,
          y1,
          z1,
          s,
          lb,
          cls,
          x2,
          y2,
          z2,
          t,
          la,
          cls,
          x3,
          y3,
          z3,
          t,
          lb,
          cls,
          x1,
          y1,
          z1,
          s,
          lb,
          cls,
        );
        x0 = x2;
        z0 = z2;
        y0 = y2;
        x1 = x3;
        z1 = z3;
        y1 = y3;
      }
    };
    // 꺾이는 곳 바깥쪽에 벌어진 틈을 세모로 메운다
    const join = (A, o, p, q, L, hw, cls, yo, deck) => {
      const u = [p[0] - o[0], p[2] - o[2]],
        v = [q[0] - p[0], q[2] - p[2]],
        lu = Math.hypot(...u) || 1,
        lv = Math.hypot(...v) || 1,
        cr = (u[0] * v[1] - u[1] * v[0]) / lu / lv;
      if (Math.abs(cr) < 0.02) return;
      const s = cr > 0 ? -1 : 1,
        pt = (d, l) => {
          const x = p[0] - (d[1] / l) * hw * s,
            z = p[2] + (d[0] / l) * hw * s;
          return [x, deck ? p[1] + 0.02 : this.T(x, z) + yo + p[1], z, s, L, cls];
        },
        c = [p[0], deck ? p[1] + 0.02 : this.T(p[0], p[2]) + yo + p[1], p[2], 0, L, cls];
      A.push(...c, ...(cr > 0 ? [...pt(v, lv), ...pt(u, lu)] : [...pt(u, lu), ...pt(v, lv)]));
    };
    const ph = (this.rh = new Map()),
      pk = (x, z) => Math.floor(x / 2.5) * 8192 + Math.floor(z / 2.5);
    R.forEach(([c, br, n, f], ri) => {
      const s = br ? 3 : 2;
      for (let i = s; i < f.length; i += s) {
        const ax = f[i - s] / 10,
          az = f[i - 1] / 10,
          bx = f[i] / 10,
          bz = f[i + s - 1] / 10,
          l = Math.hypot(bx - ax, bz - az) || 1,
          m = Math.ceil(l / 1.5);
        for (let k = 0; k <= m; k++) {
          const x = lerp(ax, bx, k / m),
            z = lerp(az, bz, k / m),
            q = pk(x, z);
          let a = ph.get(q);
          a || ph.set(q, (a = []));
          a.push(ri, x, z, (bx - ax) / l, (bz - az) / l);
        }
      }
    });
    const twin = (ri, x, z, ux, uz, w) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const a = ph.get(pk(x + i * 2.5, z + j * 2.5));
          if (a)
            for (let k = 0; k < a.length; k += 5) {
              if (a[k] == ri) continue;
              const dx = a[k + 1] - x,
                dz = a[k + 2] - z;
              if (Math.abs(dx * ux + dz * uz) > 1.2 || Math.abs(a[k + 3] * ux + a[k + 4] * uz) < 0.9) continue;
              const p = Math.abs(-dx * uz + dz * ux);
              if (p > 0.12 && p < w) return true;
            }
        }
      return false;
    };
    const RC = [],
      RS = [],
      rg = [],
      UV = [0.5, 0, 0.8, 0, 0.5, 0.5, 0.35, 0.35, 0.25, 0.75, 0.75, 0.25];
    for (let i = 0; i <= 10; i++) {
      RC.push(Math.cos(i * 0.62832));
      RS.push(Math.sin(i * 0.62832));
    }
    let ri = -1;
    for (const [cls, br, name, f] of R) {
      ri++;
      let P = [];
      if (br) for (let i = 0; i < f.length; i += 3) P.push([f[i] / 10, f[i + 1] / 10, f[i + 2] / 10]);
      else
        for (let i = 0; i < f.length; i += 2) {
          const p = [f[i] / 10, 0, f[i + 1] / 10];
          if (i) {
            const o = P[P.length - 1],
              d = Math.hypot(p[0] - o[0], p[2] - o[2]),
              m = Math.ceil(d / 1.5);
            for (let k = 1; k < m; k++) P.push([lerp(o[0], p[0], k / m), 0, lerp(o[2], p[2], k / m)]);
          }
          P.push(p);
        }
      const hw = HW[cls],
        yo = 0.04 + cls * 0.01;
      let L = 0;
      const lane = [];
      if (br && name) (this.named[name] || (this.named[name] = [])).push(P);
      // 두 점 사이에서 땅이 더 볼록하면 그만큼 길을 띄운다. 그러지 않으면 땅이 길 위로 비어져 나온다
      if (!br)
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1],
            b = P[i],
            l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
            nx = (-(b[2] - a[2]) / l) * hw,
            nz = ((b[0] - a[0]) / l) * hw;
          let e = 0,
            w = 0;
          const Q = [-1, 0, 1].map(s => [this.T(a[0] + nx * s, a[2] + nz * s), this.T(b[0] + nx * s, b[2] + nz * s)]);
          for (let s = -1; s < 1.01; s += 0.5) {
            const q = s < 0 ? 0 : 1,
              u = s - (q - 1),
              x0 = a[0] + nx * s,
              z0 = a[2] + nz * s,
              x1 = b[0] + nx * s,
              z1 = b[2] + nz * s,
              g = Q[q],
              h = Q[Math.min(q + 1, 2)];
            for (let t = 0; t < 1.01; t += 0.25) {
              const y =
                u + t <= 1
                  ? g[0] + u * (h[0] - g[0]) + t * (g[1] - g[0])
                  : h[1] + (1 - u) * (g[1] - h[1]) + (1 - t) * (h[0] - h[1]);
              const c = this.T(lerp(x0, x1, t), lerp(z0, z1, t)) - y;
              if (c > e) e = c;
              if (c < w) w = c;
            }
          }
          e = e > 0.012 ? e + 0.012 : 0;
          a[1] = Math.max(a[1], e);
          b[1] = e;
          b[3] = w;
        }
      if (!br)
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1],
            b = P[i];
          if (Math.max(a[1], b[1]) - b[3] < 0.06) continue;
          rec(a[0], a[2], b[0], b[2], hw, a[1] + yo + 0.004, b[1] + yo + 0.004);
          if (P[i + 1] && b[1] > 0.06) rec(b[0], b[2], b[0], b[2], hw, b[1] + yo + 0.004, 0);
        }
      P.forEach((p, i) => {
        const y = br ? p[1] : this.T(p[0], p[2]) + yo + p[1];
        lane.push([p[0], y, p[2]]);
        if (!i) return;
        const o = P[i - 1],
          d = Math.hypot(p[0] - o[0], p[2] - o[2]),
          A = this.chunk(br ? dm : map, p[0], p[2], 200);
        const tw =
          cls > 0 &&
          d > 0 &&
          twin(ri, (o[0] + p[0]) / 2, (o[2] + p[2]) / 2, (p[0] - o[0]) / d, (p[2] - o[2]) / d, hw * 1.9);
        seg(A, o, p, L, L + d, hw, tw ? -1 : cls, yo + (tw ? 0 : 0.004), br);
        L += d;
        if (P[i + 1]) join(A, o, p, P[i + 1], L, hw, tw ? -1 : cls, yo + (tw ? 0 : 0.004), br);
        if (br) {
          const mx = (p[0] + o[0]) / 2,
            mz = (p[2] + o[2]) / 2,
            my = (p[1] + o[1]) / 2,
            ry = Math.atan2(p[0] - o[0], p[2] - o[2]),
            rx = -Math.atan2(p[1] - o[1], d),
            g = this.T(mx, mz);
          if (my - g > 0.35) {
            solid.box(hw * 2 + 0.16, 0.24, d + 0.06, mx, my - 0.27, mz, '#b9bcbc', ry, rx);
            for (const s of [-1, 1])
              solid.box(
                0.06,
                0.2,
                d + 0.06,
                mx + Math.cos(ry) * hw * s,
                my,
                mz - Math.sin(ry) * hw * s,
                '#dfe2e0',
                ry,
                rx,
              );
            if (i % 3 == 1 && my - g > 0.9 && !(name == '광안대로' && this.span(mx, mz)))
              solid.box(hw * 1.1, my - g, 0.3, mx, g - 0.2, mz, '#a5a9a8', ry);
          }
          const e = [o[0], o[1], o[2], p[0], p[1], p[2], hw + 0.1];
          for (
            let i = Math.floor((Math.min(o[0], p[0]) - 1.3) / 6);
            i <= Math.floor((Math.max(o[0], p[0]) + 1.3) / 6);
            i++
          )
            for (
              let j = Math.floor((Math.min(o[2], p[2]) - 1.3) / 6);
              j <= Math.floor((Math.max(o[2], p[2]) + 1.3) / 6);
              j++
            ) {
              const k = i * 4096 + j;
              let a = this.decks.get(k);
              a || this.decks.set(k, (a = []));
              a.push(e);
            }
        }
      });
      if (!br)
        for (const p of [P[0], P[P.length - 1]]) {
          const A = this.chunk(map, p[0], p[2], 200),
            r = hw * 0.98,
            c0 = this.T(p[0], p[2]);
          let e = 0;
          for (let i = 0; i <= 10; i++) rg[i] = this.T(p[0] + RC[i] * r, p[2] + RS[i] * r);
          for (let i = 0; i < 10; i++) {
            const ax = RC[i] * r,
              az = RS[i] * r,
              bx = RC[i + 1] * r,
              bz = RS[i + 1] * r,
              ya = rg[i] - c0,
              yb = rg[i + 1] - c0;
            for (let j = 0; j < 12; j += 2) {
              const u = UV[j],
                v = UV[j + 1],
                c = this.T(p[0] + ax * u + bx * v, p[2] + az * u + bz * v) - (c0 + ya * u + yb * v);
              if (c > e) e = c;
            }
          }
          if (e > 0.3) continue;
          const y = yo + 0.006 + Math.max(p[1], e > 0.012 ? e + 0.012 : 0);
          if (y > 0.1) rec(p[0], p[2], p[0], p[2], r, y, 0);
          for (let i = 0; i < 10; i++)
            A.push(
              p[0],
              c0 + y,
              p[2],
              0,
              0,
              -1,
              p[0] + RC[i + 1] * r,
              rg[i + 1] + y,
              p[2] + RS[i + 1] * r,
              0,
              0,
              -1,
              p[0] + RC[i] * r,
              rg[i] + y,
              p[2] + RS[i] * r,
              0,
              0,
              -1,
            );
        }
      if (cls > 0 && L > 7) this.lane.push({ p: lane, L, c: cls, w: hw, b: br });
    }
    this.lf = new Float32Array(this.lf);
    // 큰길이 만나는 곳마다 횡단보도를 놓는다
    {
      const near = (x, z, r, f) => {
        for (let i = -1; i < 2; i++)
          for (let j = -1; j < 2; j++) {
            const a = ph.get(pk(x + i * 2.5, z + j * 2.5));
            if (a)
              for (let k = 0; k < a.length; k += 5) {
                const d = Math.hypot(a[k + 1] - x, a[k + 2] - z);
                if (d < r && !R[a[k]][1]) f(R[a[k]][0], a[k + 1], a[k + 2], a[k + 3], a[k + 4], d, a[k]);
              }
          }
      };
      const once = () => {
          const m = new Map();
          return (x, z, r) => {
            const i = Math.floor(x / 3),
              j = Math.floor(z / 3);
            for (let a = -1; a < 2; a++)
              for (let b = -1; b < 2; b++)
                for (const p of m.get((i + a) * 8192 + j + b) || [])
                  if (Math.hypot(p[0] - x, p[1] - z) < r) return false;
            const k = i * 8192 + j;
            (m.get(k) || m.set(k, []).get(k)).push([x, z]);
            return true;
          };
        },
        nX = once(),
        nZ = once();
      const Z = (this.zeb = []);
      for (const a of ph.values())
        for (let k = 0; k < a.length; k += 5) {
          const [c, br] = R[a[k]],
            x = a[k + 1],
            z = a[k + 2],
            ux = a[k + 3],
            uz = a[k + 4];
          if (br || c < 2) continue;
          let hit = 0;
          near(x, z, 0.8, (cj, sx, sz, vx, vz, d, rj) => {
            if (rj != a[k] && cj > 0 && Math.abs(ux * vx + uz * vz) < 0.8) hit = 1;
          });
          if (!hit || this.T(x, z) < 0.35 || !nX(x, z, 2.6)) continue;
          const arms = [];
          near(x, z, 1, (cj, sx, sz, vx, vz) => {
            if (cj > 0)
              for (const s of [1, -1]) {
                const q = arms.find(q => q.x * vx * s + q.z * vz * s > 0.9);
                if (q) q.c = Math.max(q.c, cj);
                else arms.push({ x: vx * s, z: vz * s, c: cj });
              }
          });
          for (const m of arms) {
            let o = 0;
            for (const q of arms) {
              const sn = Math.abs(q.x * m.z - q.z * m.x);
              if (sn > 0.55) o = Math.max(o, (HW[q.c] + 0.2) / sn + 0.36);
            }
            if (!o) continue;
            const tx = x + m.x * o,
              tz = z + m.z * o;
            let S = null,
              on = 0,
              bad = 0;
            near(tx, tz, 1.1, (cj, sx, sz, vx, vz, d) => {
              if (cj > 0 && Math.abs(vx * m.x + vz * m.z) > 0.85 && (!S || d < S[5])) S = [cj, sx, sz, vx, vz, d];
            });
            if (!S) continue;
            near(x + m.x * (o + 1.1), z + m.z * (o + 1.1), 1, (cj, sx, sz, vx, vz) => {
              if (Math.abs(vx * m.x + vz * m.z) > 0.8) on = 1;
            });
            if (!on) continue;
            const t = (tx - S[1]) * S[3] + (tz - S[2]) * S[4],
              cx = S[1] + S[3] * t,
              cz = S[2] + S[4] * t;
            near(cx, cz, 1.9, (cj, sx, sz, vx, vz) => {
              if (
                Math.abs(vx * m.x + vz * m.z) < 0.85 &&
                Math.abs((cx - sx) * vz - (cz - sz) * vx) < HW[cj] + 0.14 &&
                Math.abs((cx - sx) * vx + (cz - sz) * vz) < 0.9
              )
                bad = 1;
            });
            if (bad || !nZ(cx, cz, 1.3)) continue;
            const w = HW[S[0]],
              y = 0.118,
              f = (w * 0.84) / 0.25;
            let e = 0;
            for (const i of [-1, 0, 1])
              for (const j of [-1, -0.5, 0, 0.5, 1]) {
                const X = cx + S[3] * 0.27 * i - S[4] * w * 0.84 * j,
                  Z = cz + S[4] * 0.27 * i + S[3] * w * 0.84 * j;
                e = Math.max(e, this.roadY(X, Z) - this.T(X, Z) - 0.066);
              }
            seg(
              this.chunk(map, cx, cz, 200),
              [cx - S[3] * 0.27, e, cz - S[4] * 0.27],
              [cx + S[3] * 0.27, e, cz + S[4] * 0.27],
              f,
              f,
              w * 0.84,
              -3,
              y,
              0,
            );
            Z.push([cx, cz, Math.atan2(S[3], S[4])]);
          }
        }
    }
    const mk = () => {
      const mat = patch(
        new THREE.MeshLambertMaterial({
          color: '#5d6265',
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
          side: THREE.DoubleSide,
        }),
        {
          key: 'road',
          vh: 'attribute vec3 aR;varying vec3 vR;varying vec3 vW;',
          vb: 'vR=aR;vW=position;',
          fh: 'varying vec3 vR;varying vec3 vW;uniform vec3 uLA[12];uniform float uLB;',
          fe: `if(uN>.01){float lt=uLB;if(uLB<.999)for(int i=0;i<12;i++)lt=max(lt,1.-smoothstep(uLA[i].z*.7,uLA[i].z+.01,distance(vW.xz,uLA[i].xy)));float lq=vR.y*.18,lw=fwidth(lq),lz=fract(lq)-.5,lx=vR.x*(fract(floor(lq)*.5)>.25?1.:-1.)-.62;float pool=exp(-lz*lz*58.)*exp(-lx*lx*1.5)*.5;float big=step(.5,vR.z);pool=mix(pool,.30+.34*big,smoothstep(.05,.28,lw)*step(-.5,vR.z));if(vR.z<-.5)pool=mix(.36*smoothstep(.42,.86,vn(vW.xz*.42)),.17,smoothstep(.12,.5,fwidth(vW.x)+fwidth(vW.z)))+.035;totalEmissiveRadiance+=mix(vec3(1.,.72,.42),vec3(1.,.58,.24),big)*pool*uN*lt;}`,
          fc: `float w=fwidth(vR.x)*.8+.01,x=abs(vR.x);diffuseColor.rgb*=.93+.12*vn(vW.xz*5.);if(vR.z>-.5){float ce=1.-smoothstep(.05,.05+w,x);float ds=step(.45,fract(vR.y*.55));vec3 yc=vec3(.86,.62,.12),wc=vec3(.9);float f=clamp(1.2-w*3.,0.,1.);if(vR.z>1.5){diffuseColor.rgb=mix(diffuseColor.rgb,yc,ce*f);float q=1.-smoothstep(.03,.03+w,abs(x-.5));diffuseColor.rgb=mix(diffuseColor.rgb,wc,q*ds*f);}else diffuseColor.rgb=mix(diffuseColor.rgb,vR.z>.5?yc:wc,ce*(vR.z>.5?1.:ds)*f);float e=smoothstep(.86-w,.86,x)*(1.-smoothstep(.92,.92+w,x));diffuseColor.rgb=mix(diffuseColor.rgb,wc,e*f*.85);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.61,.57),smoothstep(.95-w,.97,x));}else if(vR.z<-1.5){float zq=vR.x*vR.y,zw=fwidth(zq)*.8+.01;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9),(1.-smoothstep(.27-zw,.27+zw,abs(fract(zq)-.5)))*clamp(1.3-zw*2.2,.35,1.));}`,
        },
      );
      {
        const f = mat.onBeforeCompile;
        mat.onBeforeCompile = s => {
          f(s);
          Object.assign(s.uniforms, this.uL);
        };
      }
      return mat;
    };
    for (const [M, mat] of [
      [map, mk()],
      [dm, hole(mk())],
    ])
      for (const A of M.values()) {
        const n = A.length / 6,
          p = new Float32Array(n * 3),
          r = new Float32Array(n * 3),
          nn = new Float32Array(n * 3);
        for (let i = 0, j = 0, k = 0; i < n; i++, j += 6, k += 3) {
          p[k] = A[j];
          p[k + 1] = A[j + 1];
          p[k + 2] = A[j + 2];
          r[k] = A[j + 3];
          r[k + 1] = A[j + 4];
          r[k + 2] = A[j + 5];
          nn[k + 1] = 1;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
        g.setAttribute('aR', new THREE.BufferAttribute(r, 3));
        g.computeBoundingSphere();
        const o = new THREE.Mesh(g, mat);
        o.receiveShadow = true;
        this.scene.add(o);
        this.chunks.push([o, 700]);
      }
    this.scene.add(solid.mesh(hole(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))));
  }
  cars() {
    const N = this.opt.hi ? 90 : 40,
      g = new Geo();
    g.box(0.42, 0.2, 0.86, 0, 0.1, 0, '#ffffff')
      .box(0.38, 0.18, 0.46, 0, 0.3, -0.04, '#31424d')
      .box(0.39, 0.03, 0.47, 0, 0.48, -0.04, '#ffffff');
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      g.cyl(0.1, 0.06, a * 0.2, 0.07, b * 0.27, '#222', 8, 0.1, 0, 0, Math.PI / 2);
    g.box(0.1, 0.06, 0.02, 0.13, 0.17, 0.43, '#fff6c8').box(0.1, 0.06, 0.02, -0.13, 0.17, 0.43, '#fff6c8');
    const o = new THREE.InstancedMesh(g.geo(), new THREE.MeshLambertMaterial({ vertexColors: true }), N),
      C = ['#f4f4f2', '#2d3236', '#b8bcc0', '#d6a01d', '#365f8c', '#a33a30', '#f4f4f2', '#e8e6df'],
      c = new THREE.Color();
    o.frustumCulled = false;
    o.castShadow = true;
    for (let i = 0; i < N; i++) o.setColorAt(i, c.set(C[i % C.length]));
    this.scene.add(o);
    this.carO = o;
    const L = this.lane,
      cs = [...Array(N)].map(() => ({ l: null })),
      M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      v = new THREE.Vector3(),
      s = new THREE.Vector3(1, 1, 1),
      z0 = new THREE.Matrix4().makeScale(0, 0, 0);
    this.tick.push((dt, f) => {
      cs.forEach((a, i) => {
        const far = a.l && Math.hypot(a.x - f.x, a.z - f.z) > 170;
        if (!a.l || far || a.k >= a.l.p.length - 1) {
          a.l = null;
          for (let t = 0; t < 14; t++) {
            const l = L[(Math.random() * L.length) | 0],
              p = l.p[l.p.length >> 1];
            if (Math.hypot(p[0] - f.x, p[2] - f.z) < 150) {
              a.l = l;
              a.k = a.d = 0;
              a.v = 4 + Math.random() * 3 + l.c;
              a.r = Math.random() < 0.5;
              break;
            }
          }
          if (!a.l) {
            o.setMatrixAt(i, z0);
            return;
          }
        }
        {
          const hx = f.x - a.x,
            hz = f.z - a.z,
            u = hx * Math.sin(a.h || 0) + hz * Math.cos(a.h || 0),
            w = hx * Math.cos(a.h || 0) - hz * Math.sin(a.h || 0),
            st = u > -0.2 && u < 2.7 && Math.abs(w) < 0.95 && Math.abs(f.y - (a.y || 0)) < 1.4;
          a.s = lerp(a.s ?? 1, st ? 0 : 1, 1 - Math.exp(-dt * (st ? 9 : 2)));
          if (st && a.s < 0.04) a.s = 0;
        }
        const P = a.l.p,
          n = P.length;
        let A = P[a.r ? n - 1 - a.k : a.k],
          B = P[a.r ? n - 2 - a.k : a.k + 1],
          d = Math.hypot(B[0] - A[0], B[2] - A[2]) || 0.01;
        a.d += a.v * a.s * dt;
        while (a.d > d && a.k < n - 2) {
          a.d -= d;
          a.k++;
          A = P[a.r ? n - 1 - a.k : a.k];
          B = P[a.r ? n - 2 - a.k : a.k + 1];
          d = Math.hypot(B[0] - A[0], B[2] - A[2]) || 0.01;
        }
        if (a.d > d) {
          a.k = n;
          return;
        }
        const t = a.d / d,
          dx = (B[0] - A[0]) / d,
          dz = (B[2] - A[2]) / d,
          w = a.l.w * 0.48;
        a.x = lerp(A[0], B[0], t) - dz * w;
        a.z = lerp(A[2], B[2], t) + dx * w;
        a.h = Math.atan2(dx, dz);
        a.y = lerp(A[1], B[1], t);
        q.setFromEuler(e.set(-Math.atan2(B[1] - A[1], d), Math.atan2(dx, dz), 0, 'YXZ'));
        {
          const F = this.front;
          s.setScalar(F && Math.hypot(a.x - F.x, a.z - F.z) < 9 ? 0 : 1 - duckAt(a.x, a.z, 1.4));
        }
        M.compose(v.set(a.x, lerp(A[1], B[1], t) + 0.02, a.z), q, s);
        o.setMatrixAt(i, M);
      });
      o.instanceMatrix.needsUpdate = true;
    });
  }
  // 가로등. 밤에 길바닥에 불빛이 번지는 자리마다 양쪽에 번갈아 세운다
  lamps() {
    const g = new Geo(),
      hi = this.opt.hi;
    g.cyl(0.06, 0.09, 0, 0, 0, '#59636a', 6)
      .cyl(0.024, 1.7, 0, 0.05, 0, '#6f7a82', 5, 0.017)
      .box(0.42, 0.022, 0.028, 0.2, 1.73, 0, '#6f7a82')
      .box(0.2, 0.034, 0.085, 0.34, 1.7, 0, '#fff4dc');
    const geo = g.geo();
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      key: 'lamp',
      vh: DK + 'varying vec2 vWp;',
      vb: '{vec3 io=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vWp=io.xz;transformed*=(1.-smoothstep(uR*.3,uR*.38,distance(io.xz,uF.xz)))*(1.-duck(io.xz));}',
      fh: 'varying vec2 vWp;uniform vec3 uLA[12];uniform float uLB;',
      fe: 'if(uN>.01&&vColor.r>.9){float lt=uLB;if(uLB<.999)for(int i=0;i<12;i++)lt=max(lt,1.-smoothstep(uLA[i].z*.7,uLA[i].z+.01,distance(vWp,uLA[i].xy)));totalEmissiveRadiance+=vec3(1.,.72,.42)*uN*lt*2.3;}',
    });
    {
      const f = mat.onBeforeCompile;
      mat.onBeforeCompile = s => {
        f(s);
        Object.assign(s.uniforms, this.uL);
      };
    }
    const map = new Map(),
      near = new Map(),
      D = this.D,
      B = this.L?.busanstation,
      bc = Math.cos(B.rot),
      bs = Math.sin(B.rot);
    // 횡단보도 끝과 부산역 정면은 비워 둔다
    const clr = (x, z) => {
      const dx = x - B.x,
        dz = z - B.z,
        f = dx * bs + dz * bc;
      if (f > 0 && f < 13 && Math.abs(dx * bc - dz * bs) < 3) return true;
      return this.zeb.some(e => {
        const a = x - e[0],
          b = z - e[1];
        return Math.abs(a) < 2.2 && Math.abs(b) < 2.2 && Math.abs(a * Math.sin(e[2]) + b * Math.cos(e[2])) < 0.6;
      });
    };
    for (const l of this.lane) {
      if (l.b || (!hi && l.c < 2)) continue;
      const P = l.p;
      let L = 0,
        k = 0;
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1],
          b = P[i],
          d = Math.hypot(b[0] - a[0], b[2] - a[2]);
        for (let q; (q = (k + 0.5) / 0.18) <= L + d; k++) {
          const t = (q - L) / d,
            s = k % 2 ? 1 : -1,
            ux = (b[0] - a[0]) / d,
            uz = (b[2] - a[2]) / d,
            x = lerp(a[0], b[0], t) - uz * (l.w + 0.14) * s,
            z = lerp(a[2], b[2], t) + ux * (l.w + 0.14) * s;
          if (
            this.T(x, z) < 0.4 ||
            this.inBox(x, z, 0.16) ||
            this.plot(x, z, 0.35) ||
            this.road(x, z, 0.07, 0) ||
            D.spots.some(e => Math.abs(e.x - x) < 0.9 && Math.abs(e.z - z) < 0.9) ||
            D.alleys.some(e => Math.hypot(e.x - x, e.z - z) < 2.5) ||
            clr(x, z)
          )
            continue;
          const n = Math.floor(x / 3) * 8192 + Math.floor(z / 3);
          let no = 0;
          for (const o of [0, 1, -1, 8192, -8192, 8193, -8193, 8191, -8191])
            for (const e of near.get(n + o) || []) if (Math.hypot(e[0] - x, e[1] - z) < 2.7) no = 1;
          if (no) continue;
          (near.get(n) || near.set(n, []).get(n)).push([x, z]);
          this.chunk(map, x, z, 120).push([x, this.T(x, z) - 0.03, z, Math.atan2(ux * s, uz * s)]);
        }
        L += d;
      }
    }
    const M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      u = new THREE.Vector3(0, 1, 0),
      v = new THREE.Vector3(),
      o1 = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const A of map.values()) {
      const o = new THREE.InstancedMesh(geo, mat, A.length);
      A.forEach((p, i) => {
        q.setFromAxisAngle(u, p[3]);
        o.setMatrixAt(i, M.compose(v.set(p[0], p[1], p[2]), q, o1));
      });
      n += A.length;
      o.castShadow = hi;
      o.computeBoundingSphere();
      this.scene.add(o);
      this.chunks.push([o, U.far.value * 0.4, 1]);
    }
    this.lampN = n;
  }
  stations() {
    const st = [];
    for (const l of this.D.lines)
      for (const s of l.st) {
        const o = st.find(q => q.n == s.n && Math.hypot(q.x - s.x, q.z - s.z) < 18);
        if (o) o.l.push(l);
        else st.push({ n: s.n, en: s.en, x: s.x, z: s.z, l: [l] });
      }
    const g = new Geo(),
      pv = [],
      py = [];
    for (const s of st) {
      let b = null;
      if (s.n == '부산') {
        const o = this.D.lm.find(l => l.id == 'busanstation'),
          c = Math.cos(o.rot),
          q = Math.sin(o.rot);
        b = [o.x - 5.4 * c + 5.3 * q, o.z + 5.4 * q + 5.3 * c];
      }
      for (const k of [0, 1, 9])
        for (let r = 0; r < 9 && !b; r += 0.6)
          for (let a = 0; a < 14; a++) {
            const x = s.x + Math.cos(a * 0.449 + r) * r,
              z = s.z + Math.sin(a * 0.449 + r) * r;
            if (
              this.T(x, z) > 0.3 &&
              !this.inBox(x, z, 1) &&
              !this.plot(x, z, 1) &&
              (k > 4 || !this.road(x, z, 1, k))
            ) {
              b = [x, z];
              break;
            }
          }
      if (b) {
        s.x = b[0];
        s.z = b[1];
      }
      this.addBox(s.x, s.z - 0.1, 0.85, 0.6, 0, this.T(s.x, s.z) + 1.5, 1);
      const { x, z } = s,
        y = this.T(x, z),
        c = s.l[0].c;
      s.y = y;
      g.box(1.7, 0.1, 1.3, x, y, z, '#9aa0a0')
        .box(1.5, 0.5, 0.06, x, y + 0.1, z - 0.55, '#dfe5e6')
        .box(0.06, 0.5, 1.1, x - 0.72, y + 0.1, z, '#dfe5e6')
        .box(0.06, 0.5, 1.1, x + 0.72, y + 0.1, z, '#dfe5e6')
        .box(0.07, 1.3, 0.07, x - 0.72, y + 0.1, z + 0.5, '#59636b')
        .box(0.07, 1.3, 0.07, x + 0.72, y + 0.1, z + 0.5, '#59636b')
        .box(0.07, 1.3, 0.07, x - 0.72, y + 0.1, z - 0.55, '#59636b')
        .box(0.07, 1.3, 0.07, x + 0.72, y + 0.1, z - 0.55, '#59636b')
        .box(1.8, 0.1, 1.5, x, y + 1.4, z, '#4b555d')
        .box(1.6, 0.3, 0.07, x, y + 1.5, z + 0.66, c)
        .box(0.12, 2.6, 0.12, x + 1.15, y, z + 0.5, '#59636b')
        .box(0.62, 0.62, 0.14, x + 1.15, y + 2.4, z + 0.5, c)
        .box(0.4, 0.4, 0.16, x + 1.15, y + 2.51, z + 0.5, '#fff');
      for (let i = 0; i < 4; i++) g.box(1.2, 0.02, 0.2, x, y + 0.11, z + 0.4 - i * 0.22, i % 2 ? '#565d61' : '#7c8387');
      while (pv.length * 3 < g.p.length * 2) {
        pv.push(x, z);
        py.push(y);
      }
    }
    this.st = st;
    const e = g.geo(),
      vb = 'transformed.y-=4.*duck(aP);';
    e.setAttribute('aP', new THREE.Float32BufferAttribute(pv, 2));
    e.setAttribute('aY', new THREE.Float32BufferAttribute(py, 1));
    const o = new THREE.Mesh(
      e,
      ghost(
        patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
          key: 'stn',
          vh: DK + 'attribute vec2 aP;attribute float aY;',
          vb,
        }),
        'vec2(.9,.75),aY+1.45,0.',
        0,
        'mat4(1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,1.,0.,aP.x,0.,aP.y,1.)',
      ),
    );
    o.castShadow = o.receiveShadow = true;
    o.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'stnD',
      vh: DK + 'attribute vec2 aP;',
      vb,
    });
    this.scene.add(o);
  }
  posts() {
    const g = new Geo(),
      r = new Geo();
    for (const s of this.D.spots) {
      const near = !s.m && (this.inBox(s.x, s.z, 0.8) || this.plot(s.x, s.z, 0.6) || this.road(s.x, s.z, 0.5));
      if (near)
        for (let k = 0; k < 70; k++) {
          const x = s.x + Math.cos(k * 0.8 + 1.5) * (1 + k * 0.1),
            z = s.z + Math.sin(k * 0.8 + 1.5) * (1 + k * 0.1);
          if (!this.inBox(x, z, 0.7) && !this.plot(x, z, 0.6) && !this.road(x, z, 0.55) && this.T(x, z) > 0.2) {
            s.x = x;
            s.z = z;
            break;
          }
        }
      s.y = this.T(s.x, s.z);
    }
    // 도장 찍는 곳: 우체통처럼 생긴 붉은 함
    g.box(0.9, 0.08, 0.9, 0, 0, 0, '#c9c2b2')
      .cyl(0.27, 0.82, 0, 0.08, 0, '#ffffff', 14)
      .ball(0.27, 0, 0.9, 0, '#ffffff', 0.6)
      .box(0.5, 0.05, 0.36, 0, 0.62, 0.28, '#f3ead6')
      .box(0.18, 0.16, 0.18, 0, 0.67, 0.3, '#7a4a2e')
      .ball(0.08, 0, 0.89, 0.3, '#e9c46a');
    const dv = '{vec2 io=(instanceMatrix*vec4(0.,0.,0.,1.)).xz;transformed*=1.-duck(io)*step(.6,distance(io,uPo));}',
      o = new THREE.InstancedMesh(
        g.geo(),
        ghost(
          patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
            key: 'post',
            vh: DK + 'uniform vec2 uPo;',
            vb: dv,
          }),
          'vec2(.24),instanceMatrix[3].y+1.15,.06',
        ),
        this.D.spots.length,
      ),
      M = new THREE.Matrix4();
    o.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'postD',
      vh: DK + 'uniform vec2 uPo;',
      vb: dv,
    });
    this.D.spots.forEach((s, i) => {
      M.makeTranslation(s.x, s.y, s.z);
      o.setMatrixAt(i, M);
    });
    o.castShadow = true;
    o.frustumCulled = false;
    this.scene.add(o);
    this.postMesh = o;
    // 골목 어귀: 전구 달린 문
    const a = new Geo(),
      ok = (x, z) =>
        [-1.7, 0, 1.7].every(
          k =>
            !this.road(x + k, z, 0.4) &&
            !this.inBox(x + k, z, 0.6) &&
            !this.plot(x + k, z, 0.5) &&
            this.T(x + k, z) > 0.2,
        ) && !this.D.spots.some(s => Math.abs(s.x - x) < 2.7 && Math.abs(s.z - z) < 2.2);
    for (const [i, e] of this.D.alleys.entries()) {
      if (!e.f && !ok(e.x, e.z)) {
        let b = null;
        for (let r = 0.5; r < 6 && !b; r += 0.5)
          for (let k = 0; k < 16; k++) {
            const x = e.x + Math.cos(k * 0.3927) * r,
              z = e.z + Math.sin(k * 0.3927) * r;
            if (ok(x, z)) {
              b = [x, z];
              break;
            }
          }
        if (b) {
          e.x = b[0];
          e.z = b[1];
          this.uL.uLA.value[i].x = e.x;
          this.uL.uLA.value[i].y = e.z;
        }
      }
      e.y = this.T(e.x, e.z);
      const { x, y, z } = e,
        R = e.r || 0,
        c = Math.cos(R),
        s = Math.sin(R);
      let lo = y;
      for (const p of [-1.9, -0.95, 0, 0.95, 1.9])
        for (const q of [-1.3, 0, 1.3]) lo = Math.min(lo, this.T(x + p * c + q * s, z - p * s + q * c));
      if (y - lo > 0.1) {
        const h = y - lo + 0.1;
        a.box(3.8, h, 2.6, x, lo - 0.1, z, '#b3ac9d', R);
        for (let k = 1; k * 0.34 < h - 0.06; k++) a.box(3.82, 0.025, 2.62, x, y - k * 0.34, z, '#979080', R);
      }
      a.box(3.9, 0.08, 2.7, x, y - 0.02, z, '#c7b798', R);
      const g = [Math.abs(c) * 1.75 + Math.abs(s) * 0.55, Math.abs(s) * 1.75 + Math.abs(c) * 0.55];
      this.view(x, z, ...g, y, y + 3.4);
    }
    this.scene.add(a.mesh(matV));
    const G = gates(
      this.D.alleys.map(e => ({
        id: e.id,
        m: new THREE.Matrix4().compose(
          new THREE.Vector3(e.x, e.y, e.z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.r || 0),
          new THREE.Vector3(0.6, 0.6, 0.6),
        ),
      })),
      this.opt.hi ? 72 : 44,
    );
    this.gt = G.map(q => {
      for (const o of q.o) {
        this.scene.add(o);
        this.chunks.push([o, this.opt.hi ? 170 : 110, 0]);
      }
      q.lit(0, 1, 1);
      return q.lit;
    });
  }
  setStamps(set) {
    this.stamps = set;
    const c = new THREE.Color();
    this.D.spots.forEach((s, i) => this.postMesh.setColorAt(i, c.set(set[s.id] ? '#8fa39a' : '#e2513f')));
    if (this.postMesh.instanceColor) this.postMesh.instanceColor.needsUpdate = true;
  }
  sign(t, w, h, x, y, z, ry, bg = '#1f4e7d', fg = '#fff', f = '"Do Hyeon"') {
    const c = document.createElement('canvas');
    c.height = 128;
    c.width = Math.round((128 * w) / h);
    const q = c.getContext('2d');
    q.fillStyle = bg;
    q.fillRect(0, 0, c.width, 128);
    q.fillStyle = fg;
    q.font = `92px ${f}`;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.fillText(t, c.width / 2, 70, c.width * 0.92);
    const T = new THREE.CanvasTexture(c);
    T.colorSpace = THREE.SRGBColorSpace;
    T.anisotropy = 4;
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      part(new THREE.MeshLambertMaterial({ map: T, emissive: '#ffffff', emissiveMap: T, emissiveIntensity: 0.35 })),
    );
    o.position.set(x, y, z);
    o.rotation.y = ry;
    this.scene.add(o);
    return o;
  }
  // 둘레에 건물이 있는 동네인가
  town(x, z) {
    const i = Math.floor(x / 6),
      j = Math.floor(z / 6);
    let n = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) n += this.hash.get((i + a) * 4096 + j + b)?.length || 0;
    return n;
  }
  // 찻길(min 등급 이상) 가장자리에서 m 안인가. 다리는 뺀다
  road(x, z, m = 0, min = 1) {
    const n = m > 1.2 ? 2 : 1,
      a = Math.floor(x / 2.5),
      b = Math.floor(z / 2.5);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const A = this.rh.get((a + i) * 8192 + b + j);
        if (A)
          for (let k = 0; k < A.length; k += 5) {
            const [c, br] = this.D.roads[A[k]];
            if (br || c < min) continue;
            const dx = x - A[k + 1],
              dz = z - A[k + 2],
              w = HW[c] + m,
              u = dx * A[k + 3] + dz * A[k + 4],
              v = dx * A[k + 4] - dz * A[k + 3];
            if (Math.abs(v) < w && (Math.abs(u) < 0.8 || u * u + v * v < w * w)) return true;
          }
      }
    return false;
  }
  inBox(x, z, r = 0, y = -1e9) {
    const a = this.hash.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    if (a)
      for (const b of a) {
        if (b[6] <= y) continue;
        const dx = x - b[0],
          dz = z - b[1],
          u = dx * b[4] - dz * b[5],
          w = dx * b[5] + dz * b[4];
        if (Math.abs(u) < b[2] + r && Math.abs(w) < b[3] + r) return b;
      }
    return null;
  }
  deckAt(x, z, y, up) {
    let best = -1e9;
    const a = this.decks.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    if (a)
      for (const e of a) {
        const dx = e[3] - e[0],
          dz = e[5] - e[2],
          l = dx * dx + dz * dz || 1e-6,
          t = ((x - e[0]) * dx + (z - e[2]) * dz) / l;
        if (t < -0.05 || t > 1.05) continue;
        const px = e[0] + dx * t - x,
          pz = e[2] + dz * t - z;
        if (px * px + pz * pz < e[6] * e[6]) {
          const h = lerp(e[1], e[4], t) + 0.02;
          if (h <= y + up && h > best) best = h;
        }
      }
    return best;
  }
  // 비탈에서 땅보다 떠 있는 길의 겉면 높이. 그런 길이 아니면 아주 낮은 값. 길이가 0인 것은 길 끝과 굽이를 메운 둥근 자리
  roadY(x, z) {
    const L = this.lfH.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6)),
      F = this.lf;
    let m = -1e9,
      r = -1e9;
    if (L)
      for (const k of L) {
        const ax = F[k],
          az = F[k + 1],
          dx = F[k + 2] - ax,
          dz = F[k + 3] - az,
          l = Math.hypot(dx, dz);
        if (!l) {
          if (Math.hypot(x - ax, z - az) < F[k + 4] * 1.01) r = Math.max(r, this.T(x, z) + F[k + 5]);
          continue;
        }
        const ux = dx / l,
          uz = dz / l,
          t = ((x - ax) * ux + (z - az) * uz) / l,
          s = (-(x - ax) * uz + (z - az) * ux) / F[k + 4];
        if (t < -0.02 || t > 1.02 || s < -1.02 || s > 1.02) continue;
        const hw = F[k + 4],
          q = s < 0 ? -1 : 0,
          u = s - q,
          p = (e, o) => this.T((e ? F[k + 2] : ax) - uz * hw * o, (e ? F[k + 3] : az) + ux * hw * o) + F[k + 5 + e],
          a = p(0, q + 1),
          b = p(1, q);
        m = Math.max(
          m,
          u + t <= 1
            ? (c => c + u * (a - c) + t * (b - c))(p(0, q))
            : (c => c + (1 - u) * (b - c) + (1 - t) * (a - c))(p(1, q + 1)),
        );
      }
    return m > -1e8 ? m : r;
  }
  ground(x, z, y = 1e9, up = 0.55) {
    let h = this.T(x, z);
    h = Math.max(h + 0.05, this.deckAt(x, z, y, up), this.roadY(x, z));
    const a = this.hash.get(Math.floor(x / 6) * 4096 + Math.floor(z / 6));
    if (a)
      for (const b of a) {
        if (b[6] > y + up || b[6] < h) continue;
        const dx = x - b[0],
          dz = z - b[1],
          u = dx * b[4] - dz * b[5],
          w = dx * b[5] + dz * b[4];
        if (Math.abs(u) < b[2] + 0.05 && Math.abs(w) < b[3] + 0.05) h = b[6];
      }
    return h;
  }
  collide(p, r, y) {
    for (let n = 0; n < 2; n++) {
      for (const [i, j] of [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        const a = this.hash.get(Math.floor((p.x + i) / 6) * 4096 + Math.floor((p.z + j) / 6));
        if (!a) continue;
        for (const b of a) {
          if (b[6] <= y + 0.4) continue;
          const dx = p.x - b[0],
            dz = p.z - b[1];
          let u = dx * b[4] - dz * b[5],
            w = dx * b[5] + dz * b[4];
          const ox = b[2] + r - Math.abs(u),
            oz = b[3] + r - Math.abs(w);
          if (ox > 0 && oz > 0) {
            if (ox < oz) u += Math.sign(u || 1) * ox;
            else w += Math.sign(w || 1) * oz;
            p.x = b[0] + u * b[4] + w * b[5];
            p.z = b[1] - u * b[5] + w * b[4];
          }
        }
      }
    }
    const m = this.m;
    p.x = clamp(p.x, m.x0 + 30, m.x0 + m.W * m.C - 34);
    p.z = clamp(p.z, m.z0 + 30, m.z0 + m.H * m.C - 34);
  }
  // soft: 비쳐 보이는 건물 앞에서는 카메라를 이만큼까지만 당긴다
  clear(a, b, soft = 0) {
    let t = 1;
    if (soft) this.vh = null;
    const n = 9;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      if ((i - 1) / n >= t) break;
      const x = lerp(a.x, b.x, k),
        y = lerp(a.y, b.y, k),
        z = lerp(a.z, b.z, k);
      if (y < this.T(x, z) + 0.25) {
        t = Math.min(t, (i - 1) / n);
        break;
      }
      if (!soft) {
        const u = lerp(a.y - 0.75, b.y, k),
          h = this.deckAt(x, z, u, 1.1);
        if (h > u - 0.05 && h > a.y - 1.15) {
          t = Math.min(t, (i - 1) / n);
          break;
        }
      }
      const q = this.inBox(x, z, 0.12, y);
      if (q) {
        t = Math.min(t, (i - 1) / n);
        if (!soft || !q[7]) break;
        if (q[7] == 3) this.vh = q;
        t = Math.max(t, soft);
      }
    }
    return Math.max(t, 0.12);
  }
  span(x, z) {
    const m = this.m,
      c = this.sp || (this.sp = [(129.1289 - m.lon0) * m.kx, -(35.1478 - m.lat0) * m.kz]);
    return Math.hypot(x - c[0], z - c[1]) < 25;
  }
  // 불 켠 골목. 둘레의 창이 켜지고, 다 켜면 도시 전체가 환해진다
  setLit(done, play = true) {
    this.D.alleys.forEach((a, i) => this.gt?.[i](done[a.id] ? 0.9 : 0, 1, 1));
    this.lt = this.D.alleys.map(a => (done[a.id] ? 58 : 0));
    this.lb = !play || this.lt.every(v => v) ? 1 : 0.4;
  }
  update(dt, f, cam) {
    if (this.lt) {
      const k = 1 - Math.exp(-dt * 1.1),
        L = this.uL;
      L.uLB.value = lerp(L.uLB.value, this.lb, k);
      this.lt.forEach((v, i) => {
        const q = L.uLA.value[i];
        q.z = lerp(q.z, v, k);
      });
    }
    for (const [o, d, t] of this.chunks) {
      const s = o.boundingSphere || o.geometry.boundingSphere,
        e = Math.hypot(s.center.x - f.x, s.center.z - f.z) - s.radius;
      o.visible =
        Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius < (t ? d : d * this.vd) && (!t || e < d);
      if (o.mk) o.material = o.mk[e < 12 ? 1 : 0];
    }
    for (const q of this.tick) q(dt, f, cam);
  }
}
