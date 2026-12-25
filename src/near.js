// 발도장. 진짜 부산의 그 자리에 섰을 때 찍는다. 폰이 알려 준 자리와 골목, 명소 사이의 거리를 이 기기 안에서만 잰다
// 좌표는 저장하지도 보내지도 않는다. 수첩에는 다녀간 곳과 시각만 남는다
import { _ } from './i18n.js';
const U = 25, // 지도 한 칸은 25m
  // 이만큼 안에 들어오면 온 것으로 본다(m). 산과 바닷가는 넓어서 넉넉히 잡는다
  RAD = { al: 250, museum: 200, village: 300, etc: 300, temple: 400, park: 500, beach: 800, mount: 900 },
  ROUGH = 500;
export const able = () => !!(navigator.geolocation && isSecureContext);
// 위치를 묻는다. 처음 오는 값은 거칠 때가 많아서, 오차가 50m 안으로 들어오거나 5초가 지날 때까지 더 나은 값을 기다린다
export const locate = m =>
  new Promise((ok, no) => {
    const g = navigator.geolocation;
    let b = null,
      s = 0,
      w,
      fin = 0;
    const end = e => {
      if (fin) return;
      fin = 1;
      clearTimeout(s);
      if (w != null) g.clearWatch(w);
      b ? ok({ x: (b.longitude - m.lon0) * m.kx, z: (m.lat0 - b.latitude) * m.kz, ac: b.accuracy || 0 }) : no(e);
    };
    w = g.watchPosition(
      p => {
        const c = p.coords;
        if (!b || c.accuracy < b.accuracy) b = c;
        if (b.accuracy <= 50) end();
        else s = s || setTimeout(end, 5e3);
      },
      e => end(e.code == 1 ? 'deny' : 'slow'),
      { enableHighAccuracy: true, timeout: 15e3, maximumAge: 1e4 },
    );
    if (fin) g.clearWatch(w);
  });
// 가까운 차례로 세운다. in은 발도장을 찍을 수 있는 거리
export const around = (D, p) => {
  const m = D.meta,
    L = [],
    add = (s, al, x, z) => {
      const d = Math.hypot(x - p.x, z - p.z) * U,
        r = RAD[al ? 'al' : s.k] || 300;
      L.push({ s, al, d, in: p.ac <= ROUGH && d <= r + Math.min(p.ac, 100) });
    };
  for (const s of D.alleys) add(s, 1, s.o[0], s.o[1]);
  const N = new Set(D.alleys.map(a => a.n));
  /* 감천과 흰여울은 골목과 명소 이름이 같아서 골목 하나로 친다 */ for (const s of D.spots)
    if (!N.has(s.n)) add(s, 0, (s.lng - m.lon0) * m.kx, (m.lat0 - s.lat) * m.kz);
  return L.sort((a, b) => a.d - b.d);
};
export const rough = p => p.ac > ROUGH;
// 골목 가운데의 위도와 경도
export const ll = (m, s) =>
  s.lat ? [s.lat, s.lng] : [+(m.lat0 - s.o[1] / m.kz).toFixed(5), +(m.lon0 + s.o[0] / m.kx).toFixed(5)];
export const today = t => !!t && new Date(t).toDateString() == new Date().toDateString();
export const why = e =>
  _(
    e == 'deny'
      ? '위치를 볼 수 없어요. 브라우저에서 위치를 허용하면 찍을 수 있어요.'
      : e == 'rough'
        ? '지금은 위치가 흐릿해요. 폰 설정에서 정확한 위치를 켜고 다시 눌러 주세요.'
        : '위치를 찾지 못했어요. 하늘이 보이는 곳에서 다시 눌러 주세요.',
  );

// 발자국 그림. 24칸 격자에 그린 왼발
export const SOLE =
    'M11.900 8.300C8.700 8.100 6.500 10.100 6.900 12.800 7.200 14.700 8.300 15.700 8.400 17.500 8.500 20 9.500 21.700 11.300 21.700 13.200 21.700 14.300 20.200 14.100 18.300 13.900 16.400 16 15.200 16.400 12.500 16.700 10.100 14.900 8.500 11.900 8.300z',
  TOE = [
    [16.1, 5.7, 1.95],
    [12.5, 4.5, 1.5],
    [9.6, 4.9, 1.3],
    [7.3, 6.2, 1.15],
    [5.5, 8.2, 1.02],
  ];
const one = `<path d="${SOLE}"/>${TOE.map(t => `<circle cx="${t[0]}" cy="${t[1]}" r="${t[2]}"/>`).join('')}`;
const hm = t => {
    const d = new Date(t);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, 0)}`;
  },
  dy = t => {
    const d = new Date(t);
    return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  };
export const when2 = t => dy(t) + ' ' + hm(t);
// 화면에 찍는 발도장. 게임 도장은 빨갛고 이것은 파랗다
export const foot = (L, t) =>
  `<svg class="stp ft" viewBox="0 0 160 160" style="--r:-7deg"><g fill="none" stroke="currentColor"><circle cx="80" cy="80" r="73" stroke-width="4"/><circle cx="80" cy="80" r="66" stroke-width="1.300"/></g><g fill="currentColor"><g transform="translate(34 21) rotate(-8 12 12) scale(1.950)">${one}</g><g transform="translate(126 16) rotate(8) scale(-1.950 1.950)">${one}</g></g><g fill="currentColor" text-anchor="middle" font-family="Dandi">${L.map((q, i) => `<text x="80" y="${[98, 91, 86][L.length - 1] + i * [0, 18, 14.5][L.length - 1]}" font-size="${Math.min([22, 16.5, 14][L.length - 1], 112 / Math.max(...L.map(a => [...a].reduce((w, c) => w + (/[ -~]/.test(c) ? 0.6 : 0.95), 0))))}">${q}</text>`).join('')}<text x="80" y="${L.length > 2 ? 130 : 127}" font-size="11.500" font-family="Pretendard" font-weight="600">${dy(t)}</text></g></svg>`;
// 영수증과 엽서, 안내판에 찍는 발도장. 날짜(t)가 없으면 발자국만 크게 그린다
export const mark = (x, X, Y, R, t, c, a = -0.12) => {
  x.save();
  x.translate(X, Y);
  x.rotate(a);
  x.strokeStyle = x.fillStyle = c;
  x.lineWidth = R * 0.055;
  x.beginPath();
  x.arc(0, 0, R * 0.96, 0, 7);
  x.stroke();
  x.lineWidth = R * 0.02;
  x.beginPath();
  x.arc(0, 0, R * 0.86, 0, 7);
  x.stroke();
  const p = new Path2D(SOLE);
  for (const f of [1, -1]) {
    x.save();
    x.translate(f * -R * (t ? 0.27 : 0.31), t ? -R * 0.17 : 0);
    x.rotate(f * -0.12);
    const k = R * (t ? 0.042 : 0.05);
    x.scale(f * k, k);
    x.translate(-11.5, -12.5);
    x.fill(p);
    for (const [u, v, r] of TOE) {
      x.beginPath();
      x.arc(u, v, r, 0, 7);
      x.fill();
    }
    x.restore();
  }
  if (t) {
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.font = `800 ${R * 0.2}px Pretendard`;
    x.fillText(dy(t).slice(2), 0, R * 0.56);
  }
  x.restore();
};
