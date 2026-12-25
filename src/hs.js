// 골목 행사. 함께하는 가게와 행사 이름, 날짜를 주소 안에 담는다. 서버가 없어도 그 행사만의 주소와 QR이 나온다
// 주소 모양: #골목/가게마다 세 글자/이름, 시간, 첫날, 마지막 날
import * as THREE from 'three';
import { Geo, patch, cut } from './util.js';
import { CLR } from './night.js';
import { _, lang } from './i18n.js';
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const MAX = 80,
  LEN = 20;
// 가게 하나를 세 글자로 줄인다. 이름과 주소로 셈해서, 목록에 다른 가게가 늘거나 빠져도 같은 집을 가리킨다.
// 이미 찍어 둔 QR이 엉뚱한 집을 가리키게 되니 셈법을 바꾸면 안 된다
export const code = (n, ad) => {
  let h = 2166136262;
  for (const c of n + '|' + ad) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 1540483477);
  h ^= h >>> 15;
  return A64[h & 63] + A64[(h >>> 6) & 63] + A64[(h >>> 12) & 63];
};
const enc = t =>
  btoa(String.fromCharCode(...new TextEncoder().encode(t)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const dec = t =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
  );
// 이름과 시간은 남이 만든 주소로도 들어오니 보이는 글자만, 정한 길이까지만 받는다
export const tidy = (t, m) =>
  [
    ...String(t || '')
      .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, m)
    .join('')
    .trim();
export const dt = s => {
  if (!/^\d{6}$/.test(s || '')) return null;
  const y = 2000 + +s.slice(0, 2),
    m = +s.slice(2, 4) - 1,
    d = +s.slice(4),
    q = new Date(y, m, d);
  return q.getMonth() == m && q.getDate() == d ? q : null;
};
export const pack = (id, e) =>
  `${id}/${e.c.slice(0, MAX).join('')}/${enc([tidy(e.n, LEN), tidy(e.t, LEN), e.a || '', e.b || ''].join('\n').replace(/\n+$/, ''))}`;
export const unpack = h => {
  const m = /^#?([a-z]+)\/((?:[\w-]{3})+)\/([\w-]+)$/.exec(h || '');
  if (!m) return null;
  let q;
  try {
    q = dec(m[3]).split('\n');
  } catch {
    return null;
  }
  const n = tidy(q[0], LEN);
  if (!n) return null;
  const a = dt(q[2]) ? q[2] : '',
    b = a && dt(q[3]) && q[3] > a ? q[3] : '';
  return { id: m[1], c: new Set(m[2].match(/.{3}/g).slice(0, MAX)), n, t: tidy(q[1], LEN), a, b };
};
// 10월 17일(토) 17:00~21:00. 해가 다르면 해도 적는다
const WK = ['일', '월', '화', '수', '목', '금', '토'];
const LO = { en: 'en-US', ja: 'ja-JP', zht: 'zh-TW', zhs: 'zh-CN' };
export const when = (e, v = lang.v, now = new Date()) => {
  const K = v == 'ko',
    f = (d, y, m) =>
      K
        ? `${y ? d.getFullYear() + '년 ' : ''}${m ? d.getMonth() + 1 + '월 ' : ''}${d.getDate()}일(${WK[d.getDay()]})`
        : d.toLocaleDateString(LO[v], {
            weekday: 'short',
            month: v == 'en' ? 'short' : 'long',
            day: 'numeric',
            ...(y ? { year: 'numeric' } : {}),
          }),
    a = dt(e.a),
    b = dt(e.b);
  if (!a) return e.t || '';
  const y = a.getFullYear() != now.getFullYear();
  return [
    f(a, y, 1) +
      (b
        ? ({ en: ' to ', ko: '~', ja: '〜' }[v] || '～') +
          f(b, b.getFullYear() != a.getFullYear(), b.getMonth() != a.getMonth() || b.getFullYear() != a.getFullYear())
        : ''),
    e.t,
  ]
    .filter(Boolean)
    .join(' ');
};
// 마지막 날이 지나고 다음 날 새벽 네 시가 되면 끝난 행사로 본다
export const over = (e, now = Date.now()) => {
  const d = dt(e.b) || dt(e.a);
  return !!d && now > new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 4).getTime();
};
// 폰에서는 간판을 가까운 순서로 줄인다. 함께하는 집이 거기서 빠지지 않게 가장 먼 집과 자리를 바꾼다
export const front = (S, e, m) => {
  const has = s => s[4] && e.c.has(code(s[4], s[7]));
  let k = Math.min(m, S.length) - 1;
  for (let i = m; i < S.length; i++)
    if (has(S[i])) {
      while (k >= 0 && has(S[k])) k--;
      if (k < 0) return;
      [S[i], S[k]] = [S[k], S[i]];
      k--;
    }
};

// 청사초롱. 함께하는 집 간판 양 끝에 하나씩 건다. 매단 자리가 0이고 아래로 늘어진다
const lampGeo = () => {
  const g = new Geo();
  g.box(0.035, 0.035, 0.34, 0, -0.02, -0.17, '#39393a')
    .cyl(0.009, 0.1, 0, -0.1, 0, '#3a2a22', 5)
    .cyl(0.115, 0.04, 0, -0.14, 0, '#e0ad3c', 16, 0.09)
    .cyl(0.2, 0.2, 0, -0.34, 0, '#dc3f2c', 16, 0.135)
    .cyl(0.206, 0.026, 0, -0.353, 0, '#f0c352', 16)
    .cyl(0.135, 0.2, 0, -0.553, 0, '#2f6cb8', 16, 0.2)
    .cyl(0.09, 0.04, 0, -0.593, 0, '#e0ad3c', 16, 0.115)
    .cyl(0.034, 0.15, 0, -0.743, 0, '#d03a2a', 7, 0.016);
  return g.geo();
};
export function lamps(A) {
  const L = A.slots.filter(s => s.hs);
  if (!L.length) return;
  const n = L.length * 2,
    M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    u = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    o1 = new THREE.Vector3(1.18, 1.18, 1.18),
    m = cut(
      patch(new THREE.MeshLambertMaterial({ vertexColors: true }), {
        key: 'hl',
        vb: '{float hy=min(transformed.y,0.),hp=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3;transformed.x+=hy*.07*sin(uT*1.5+hp);transformed.z+=hy*.05*sin(uT*1.1+hp*1.3);}',
        fe: 'totalEmissiveRadiance+=diffuseColor.rgb*.82;',
      }),
      'hl',
    ),
    o = new THREE.InstancedMesh(lampGeo(), m, n),
    // 등 둘레에 번지는 빛. 늘 카메라를 본다
    hm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec2 vQ;varying float vD;void main(){vQ=position.xy;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,-.35,0.,1.);vD=-p.z;p.xy+=position.xy*.95;p.z-=.14;gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'varying vec2 vQ;varying float vD;void main(){float a=max(0.,1.-length(vQ));gl_FragColor=vec4(1.,.52,.26,a*a*.42*smoothstep(1.2,3.5,vD)*(1.-smoothstep(45.,75.,vD)));}',
    }),
    h = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), hm, n);
  L.forEach((s, i) => {
    const nx = Math.sin(s.a),
      nz = Math.cos(s.a);
    q.setFromAxisAngle(u, s.a);
    for (const k of [0, 1]) {
      const d = (s.w / 2 - 0.05) * (k ? 1 : -1);
      M.compose(v.set(s.x + nz * d + nx * 0.4, s.y + 3.2, s.z - nx * d + nz * 0.4), q, o1);
      o.setMatrixAt(i * 2 + k, M);
      h.setMatrixAt(i * 2 + k, M);
    }
  });
  o.frustumCulled = h.frustumCulled = false;
  o.castShadow = true;
  h.renderOrder = 4;
  A.scene.add(o, h);
  return o;
}

// 그림판에 그리는 등. x, y는 매단 자리, s는 키
export const drawLamp = (x, X, Y, s) => {
  const u = s / 74,
    R = (a, b, y, h, c) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(X - a * u, Y + y * u);
      x.lineTo(X + a * u, Y + y * u);
      x.lineTo(X + b * u, Y + (y + h) * u);
      x.lineTo(X - b * u, Y + (y + h) * u);
      x.fill();
    };
  R(0.9, 0.9, 0, 10, '#3a2a22');
  R(9, 11.5, 10, 4, '#d59f2c');
  R(13.5, 20, 14, 20, '#d5341f');
  R(20, 13.5, 34, 20, '#2c62a5');
  R(20.4, 20.4, 33, 2.6, '#efc14e');
  R(11.5, 9, 54, 4, '#d59f2c');
  R(1.6, 3.4, 58, 15, '#d5341f');
};
// 이름을 두세 줄로 나눈다. 짧은 낱말은 붙인다
export const rows = (t, m = 4) => {
  const o = [],
    W = t.split(' '),
    k = Math.max(m, ...W.map(w => [...w].length));
  for (const w of W) {
    const l = o[o.length - 1];
    if (l != null && [...(l + ' ' + w)].length <= k) o[o.length - 1] += ' ' + w;
    else o.push(w);
  }
  return o;
};
// 골목 들머리에 세우는 배너
function bannerTex(A) {
  const e = A.hs,
    n = A.slots.filter(s => s.hs).length,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    W = (c.width = 480),
    H = (c.height = 1200);
  x.fillStyle = '#fbf6e8';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#16283a';
  x.fillRect(0, 0, W, 210);
  x.fillStyle = '#c8372d';
  x.fillRect(0, H - 250, W, 250);
  x.fillStyle = '#e0ad3c';
  x.fillRect(0, 206, W, 8);
  x.fillRect(0, H - 254, W, 8);
  for (const [a, s] of [
    [92, 150],
    [240, 172],
    [388, 150],
  ]) {
    const r = x.createRadialGradient(a, s * 0.52, 6, a, s * 0.52, 96);
    r.addColorStop(0, 'rgba(255,160,90,.55)');
    r.addColorStop(1, 'rgba(255,160,90,0)');
    x.fillStyle = r;
    x.fillRect(a - 96, 0, 192, 206);
    drawLamp(x, a, 10, s);
  }
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  const L = rows(e.n),
    fit = (t, w, s, f) => {
      do x.font = f.replace('$', s);
      while (x.measureText(t).width > w && --s > 18);
      return s;
    };
  let s = 132;
  for (const t of L) s = Math.min(s, fit(t, W - 64, s, '$px Dandi'));
  s = Math.min(s, 560 / L.length / 1.16);
  x.font = `${s}px Dandi`;
  x.fillStyle = '#13212c';
  const y0 = 214 + (H - 254 - 214 - L.length * s * 1.16) / 2;
  L.forEach((t, i) => x.fillText(t, W / 2, y0 + (i + 0.86) * s * 1.16));
  x.fillStyle = '#fff';
  const w = when(e),
    q =
      w.length > 13 && w.includes(' ')
        ? [w.slice(0, w.lastIndexOf(' ')), w.slice(w.lastIndexOf(' ') + 1)]
        : [w].filter(Boolean);
  let y = H - (q.length > 1 ? 176 : q.length ? 150 : 104);
  for (const t of q) {
    fit(t, W - 60, 46, '600 $px Pretendard');
    x.fillText(t, W / 2, y);
    y += 54;
  }
  x.fillStyle = '#ffe9b8';
  fit(_('청사초롱 단 집 {n}곳', { n }), W - 60, 38, '$px Dandi');
  x.fillText(_('청사초롱 단 집 {n}곳', { n }), W / 2, y + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// 배너 자리. 들머리에서 앞을 볼 때 왼쪽 길가부터 찾는다. 가게 앞과 골목지기 자리는 피한다
export function banner(A) {
  const sp = A.D.spawn,
    d = A.dir,
    h = A.host.g.position,
    Z = CLR[A.D.id],
    near = (L, x, z, r) => L.some(q => Math.hypot(q[0] - x, q[1] - z) < r),
    J = A.slots.find(s => A.hs.jb?.includes(s.n)),
    sd = (h.x - sp[0]) * d[1] - (h.z - sp[1]) * d[0] > 0 ? -1 : 1;
  let b = null;
  go: for (const k of [sd, -sd])
    for (const f of [7.5, 8.5, 6.5, 9.5, 10.5, 5.5, 12, 13.5])
      for (const o of k == sd ? [1.9, 2.3, 1.5, 2.8, 3.3, 1.1] : [3.3, 2.8, 2.3, 1.9]) {
        const x = sp[0] + d[0] * f + d[1] * o * k,
          z = sp[1] + d[1] * f - d[0] * o * k;
        if (
          [-1, 0, 1].some(i =>
            [-1, 1].some(j => A.hit(x + d[1] * 0.62 * i + d[0] * 0.4 * j, z - d[0] * 0.62 * i + d[1] * 0.4 * j)),
          )
        )
          continue;
        if (
          (Z && Math.hypot(x - Z[0], z - Z[1]) < Z[2] + 1) ||
          near(A.cir, x, z, 1) ||
          near(A.poles, x, z, 1.1) ||
          near(A.cols, x, z, 0.9) ||
          A.props.some(p => Math.hypot(p.x - x, p.z - z) < 1.3) ||
          Math.hypot(h.x - x, h.z - z) < 2.4 ||
          (J && Math.hypot(J.fx - x, J.fz - z) < 4.4) ||
          A.slots.some(s => Math.hypot(s.fx - x, s.fz - z) < 1.5)
        )
          continue;
        const y = A.ground(x, z);
        if (
          Math.abs(y - A.ground(sp[0] + d[0] * f, sp[1] + d[1] * f)) > 0.45 ||
          A.E.cross(sp[0] + d[0] * (f - 2), sp[1] + d[1] * (f - 2), x, z) ||
          [
            [-0.5, 0],
            [0.5, 0],
            [0, 0.4],
            [0, -0.4],
          ].some(([i, j]) => Math.abs(A.T(x + d[1] * i + d[0] * j, z - d[0] * i + d[1] * j) - y + 0.05) > 0.22)
        )
          continue;
        b = [x, y, z, k];
        break go;
      }
  if (!b) return null;
  const [x, y, z, k] = b,
    a = Math.atan2(sp[0] - x, sp[1] - z) + 0.12 * k,
    g = new Geo(),
    W = 0.98,
    H = 2.45;
  g.box(W + 0.06, 0.05, 0.05, 0, 0.1, 0, '#3b4146')
    .box(W + 0.04, 0.035, 0.04, 0, H + 0.13, 0, '#3b4146')
    .cyl(0.02, H + 0.05, 0, 0.1, -0.05, '#5b6266', 7)
    .box(0.06, 0.05, 0.62, -0.34, 0, 0.02, '#3b4146')
    .box(0.06, 0.05, 0.62, 0.34, 0, 0.02, '#3b4146');
  const G = new THREE.Group(),
    m = cut(
      new THREE.MeshLambertMaterial({
        map: bannerTex(A),
        emissive: '#ffffff',
        emissiveIntensity: 0.1,
        side: THREE.DoubleSide,
      }),
      'hb',
    ),
    p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
  m.emissiveMap = m.map;
  p.position.set(0, 0.14 + H / 2, 0.01);
  p.castShadow = p.receiveShadow = true;
  G.add(p, g.mesh(cut(new THREE.MeshLambertMaterial({ vertexColors: true }), 'hb')));
  G.position.set(x, y, z);
  G.rotation.y = a;
  A.scene.add(G);
  A.cir.push([x, z, 0.42]);
  A.bn = [x, z, a];
  return G;
}
