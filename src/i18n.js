// 한국어 문장이 곧 열쇠다. 영어는 en.js에 들어 있고, 일본어와 중국어는 data/lang에 있는 표를 고른 사람만 내려받는다
import { EN, GU, CAT, NAME, DESC, INF, INFX } from './en.js';
import { rom, romAd, spell } from './rom.js';
// 고를 수 있는 말. [저장하는 이름, 단추에 적는 이름, 문서 언어]
export const LANGS = [
  ['ko', '한국어', 'ko'],
  ['en', 'English', 'en'],
  ['ja', '日本語', 'ja'],
  ['zht', '繁體中文', 'zh-Hant'],
  ['zhs', '简体中文', 'zh-Hans'],
];
export const lang = { v: 'ko', miss: new Set() };
export const tag = () => LANGS.find(l => l[0] == lang.v)?.[2] || 'ko';
// 기기에 맞춰 둔 말 가운데 우리가 아는 첫 말. 없으면 영어
export const guess = L => {
  for (const l of L || []) {
    const q = String(l).toLowerCase();
    if (/^ko/.test(q)) return 'ko';
    if (/^en/.test(q)) return 'en';
    if (/^ja/.test(q)) return 'ja';
    if (/^(zh|yue)/.test(q)) return /hant|tw|hk|mo|^yue/.test(q) ? 'zht' : 'zhs';
  }
  return 'en';
};
// 내려받은 표. 영어와 한국어는 null
let X = null;
const E0 = { EN, GU, CAT, NAME, DESC },
  tb = () => X || E0;
export const table = t => {
  X = t;
};
// 길에 붙는 안내판은 어느 말로 만들든 네 나라 말을 같이 적는다. 우리말과 영어는 크게, 나머지는 한 줄씩. 뒤는 그 글자가 있는 글꼴
export const SIGN = [
  [
    'QRを読み取ると、ゲームの中のこの路地が開きます。無料、インストール不要',
    '"Hiragino Sans","Yu Gothic UI",Meiryo,"Noto Sans JP","Noto Sans CJK JP",sans-serif',
  ],
  [
    '掃描QR碼，就能走進遊戲裡的這條巷弄。免費、免安裝',
    '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif',
  ],
  [
    '扫描二维码，就能走进游戏里的这条小巷。免费、免安装',
    '"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif',
  ],
];
// 표가 오기 전에 첫 화면에 뜨는 두 마디
export const B0 = {
  ja: [
    '釜山路地めぐり',
    '釜山の地図を広げています',
    'このブラウザでは3D画面を表示できません。最新のChromeかSafariで開いてください。パソコンの場合は、ブラウザの設定でグラフィックアクセラレーションがオンになっているかもご確認ください。',
  ],
  zht: [
    '釜山巷弄走一圈',
    '正在攤開釜山地圖',
    '這個瀏覽器無法顯示3D畫面。請改用最新版的Chrome或Safari開啟。如果是電腦，也請確認瀏覽器設定中的圖形加速已開啟。',
  ],
  zhs: [
    '釜山小巷走一圈',
    '正在摊开釜山地图',
    '这个浏览器无法显示3D画面。请改用最新版的Chrome或Safari打开。如果是电脑，也请确认浏览器设置中的图形加速已开启。',
  ],
};
export const en = () => lang.v == 'en',
  fo = () => lang.v != 'ko',
  cj = () => lang.v != 'ko' && lang.v != 'en';
export const _ = (s, a) => {
  let r = s;
  if (fo()) {
    r = tb().EN[s];
    if (r == null) {
      if (/[가-힣]/.test(s)) lang.miss.add(s);
      r = EN[s] ?? s;
    }
  }
  return a ? r.replace(/\{(.+?)\}/g, (m, k) => a[k] ?? m) : r;
};
// 이름, 구, 업종, 주소. 가게 이름과 주소는 어느 말이든 로마자로 적는다. 부산 길 표지판과 도로명판에 적힌 글자가 그것이다
const RM = {};
export const nm = s => (!fo() ? s.n : (!s.ad && (tb().NAME[s.id] || X?.ST[s.n] || s.en)) || (RM[s.n] ??= rom(s.n)));
export const gu = s => (fo() ? tb().GU[s] || s || '' : s);
export const cat = s => (fo() ? tb().CAT[s] || s : s);
export const adr = s => (fo() ? romAd(s, GU) : s);
const SX = { ja: '駅', zht: '站', zhs: '站' };
export const stn = s =>
  cj()
    ? nm(s) + SX[lang.v]
    : en()
      ? s.n == '부산'
        ? 'Busan Station'
        : nm(s) + (/Station$/.test(nm(s)) ? '' : ' Station')
      : s.n + '역';
export const des = (s, m) => {
  const t = fo() ? tb().DESC[s.id] || '' : s.t,
    k = en() ? 2 : 1;
  return m && t.length > m * k ? t.slice(0, m * k - 2) + '…' : t;
};
// 여는 때와 요금. 영어는 자주 나오는 말을 바꿔 적고, 길게 쓴 것은 한 줄씩 옮겨 뒀다. 못 옮긴 말이 남으면 숨긴다. 일본어와 중국어는 문구마다 옮긴 표를 쓴다
export const inf = t => {
  if (!fo() || !t) return t;
  if (X) return X.INF[t] || '';
  if (INFX[t] != null) return INFX[t];
  let r = t;
  for (const [a, b] of INF) r = r.replace(a, b);
  r = r
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/ ([,)])/g, '$1')
    .replace(/(\S)\(/g, '$1 (')
    .trim();
  return /[가-힣]/.test(r) ? '' : r;
};
// 가는 길. 역, 출구, 버스 번호, 걷는 시간만 뽑아서 말마다 다르게 적는다
const uniq = a => [...new Set(a)],
  cap = s => s.replace(/^./, c => c.toUpperCase());
// 역 이름은 지도 자료에 적힌 영어 이름을 쓴다. 로마자 표기법과 어긋난 몇 곳만 바로잡았다
const ST = {},
  SF = {
    낙민: 'Nangmin',
    충렬사: 'Chungnyeolsa',
    금련산: 'Geumnyeonsan',
    강서구청: 'Gangseo-gu Office',
    오시리아: 'Osiria',
    서부산유통지구: 'Seobusan Distribution District',
    교대: "Busan Nat'l Univ. of Education",
    '국제금융센터·부산은행': "Busan Int'l Finance Center",
  };
export const stations = L => {
  for (const l of L)
    for (const s of l.st) {
      s.en = SF[s.n] || s.en;
      ST[s.n] = s.en;
    }
};
const sen = n => {
  const f = m => m[n] || m[n.replace(/동$/, '')],
    e = (X && f(X.ST)) || f(ST);
  return e ? e.replace(/ Station$/, '') : cap(spell(n.replace(/·/g, '-')));
};
// 버스 번호 앞에 붙은 말(급행, 해운대구, 사하 들)
const pre = g => {
  if (!X) return g == '급행' ? 'Express ' : (GU[g] || cap(spell(g))) + ' ';
  if (g == '급행') return lang.v == 'ja' ? '急行' : lang.v == 'zht' ? '急行' : '急行';
  const a = X.GU[g],
    b = X.GU[g + '구'];
  return a || (b ? b.slice(0, -1) : cap(spell(g)) + ' ');
};
const W = {
  en: {
    ln: n => 'Line ' + n.join('/'),
    st: (l, s) => [l, s + ' Stn.'].filter(Boolean).join(', '),
    ex: e => ', Exit ' + e.join(' or '),
    bus: b => 'bus ' + b.map(q => q.join(', ')).join(', then '),
    walk: w => w + ' min walk',
    taxi: w => 'taxi ' + w.replace('~', '-') + ' min',
  },
  ja: {
    ln: n => n.join('・') + '号線',
    st: (l, s) => [l, s + '駅'].filter(Boolean).join(' '),
    ex: e => ' ' + e.join('・') + '番出口',
    bus: b => 'バス ' + b.map(q => q.join('・')).join(' → '),
    walk: w => `徒歩${w}分`,
    taxi: w => `タクシー${w.replace('~', '〜')}分`,
  },
  zht: {
    ln: n => n.join('、') + '號線',
    st: (l, s) => [l, s + '站'].filter(Boolean).join(' '),
    ex: e => ' ' + e.join('、') + '號出口',
    bus: b => '公車 ' + b.map(q => q.join('、')).join(' → '),
    walk: w => `步行${w}分鐘`,
    taxi: w => `計程車${w.replace('~', '～')}分鐘`,
  },
  zhs: {
    ln: n => n.join('、') + '号线',
    st: (l, s) => [l, s + '站'].filter(Boolean).join(' '),
    ex: e => ' ' + e.join('、') + '号出口',
    bus: b => '公交车 ' + b.map(q => q.join('、')).join(' → '),
    walk: w => `步行${w}分钟`,
    taxi: w => `出租车${w.replace('~', '～')}分钟`,
  },
};
export const way = t => {
  if (!fo() || !t) return t;
  const F = W[lang.v];
  // 적은 모양이 유난한 네 곳을 먼저 고른다
  t = t
    .replace(/경성대·부경대 →/, '경성대·부경대역 →')
    .replace(/(사하)1, 사하(1-1)/, '$11, $2')
    .replace(/도보 5분 → (.+?) 도착 → 도보 8분/, '$1 지나 도보 13분')
    .replace(/^.*경전철 승차\(.+?\) → ([가-힣]+역) 하차 (\d)/, '도시철도 부산김해 경전철 $1 $2');
  t = t.replace(/^.{2,14}?(?=도시철도)/, '').split(/주차|시내버스|이동버스| \/ (?=\d호선)/)[0];
  const m =
      /(?:도시철도\s*)?(동해선|부산김해 경전철|[1-4](?:호선)?(?:\s*[,\/]\s*[1-4](?:호선)?)*\s*호선|)\s*([가-힣·]+?)(?:\([가-힣]+\))?(?:역|동역|\s(?=\d+번)|\s(?=6, 8번))/.exec(
        t,
      ),
    o = [];
  let i = 0;
  if (m && /도시철도|동해선|경전철/.test(t) && !/정류장/.test(m[2])) {
    const L = /^[1-4]/.test(m[1]) ? F.ln(uniq(m[1].match(/[1-4]/g))) : m[1] ? _(m[1].replace(/ /g, '')) : '';
    i = m.index + m[0].length;
    const x = /^\s*(?:하차)?[\s\-→]*\(?([\d번,\s]+?)번\s*출구/.exec(t.slice(i));
    o.push(
      F.st(L, sen(m[2])) +
        (x
          ? F.ex(
              x[1]
                .replace(/번/g, '')
                .split(',')
                .map(v => v.trim()),
            )
          : ''),
    );
    if (x) i += x.index + x[0].length;
  }
  // 버스. 사이에 내리는 데가 있으면 갈아타는 것이다
  const r = t.slice(i),
    B = [];
  let p = 0,
    k = 0;
  for (const q of r.matchAll(
    /(?:버스\s*(?:환승\s*)?)((?:[가-힣]{2,4}\s?)?\d[\d,\s\-]*(?:\([A-Z]\))?)|((?:[가-힣]{2,4}\s?)?\d+(?:-\d+)?(?:번)?(?:\s*,\s*(?:[가-힣]{2,4}\s?)?\d+(?:-\d+)?번?)*)\s*(?:번\s*)?(?:마을)?버스/g,
  )) {
    if (!B.length || (p && /하차/.test(r.slice(p, q.index)))) B.push([]);
    p = q.index + q[0].length;
    for (let v of (q[1] || q[2]).split(','))
      if (
        /\d/.test(
          (v = v
            .replace(/번|정류장\s*/g, '')
            .trim()
            .replace(/[가-힣]+\s?/, g => pre(g.trim()))),
        ) &&
        !B.flat().includes(v) &&
        k++ < 5
      )
        B[B.length - 1].push(v);
  }
  const b = B.filter(q => q.length);
  if (b.length) o.push(F.bus(b));
  const c = /택시\s*(\d+(?:~\d+)?)분/.exec(t);
  if (c) o.push(F.taxi(c[1]));
  const w = [...t.matchAll(/도보\s*(?:약\s*)?(\d+)분/g)].pop();
  if (w) o.push(F.walk(w[1]));
  const h = o.join(' · ');
  return /[가-힣]/.test(h) || !h ? '' : cap(h);
};
// 띄어 쓰지 않는 이름을 낱말 사이에서 둘로 가른다. 가운데에 가장 가까운 자리를 고른다
let SG = null;
export const words = n => {
  try {
    SG ??= new Intl.Segmenter(tag(), { granularity: 'word' });
    return [...SG.segment(n)].map(q => q.segment);
  } catch {
    return [...n];
  }
};
export const halve = n => {
  const N = [...n],
    h = N.length / 2,
    g = [];
  let i = 0;
  for (const q of words(n)) {
    if (i > 1 && i < N.length - 1) g.push(i);
    i += [...q].length;
  }
  const d = N.findIndex((c, i) => i > 1 && /[・、·]/.test(c)),
    k = d > 0 ? d : (g.sort((a, b) => Math.abs(a - h) - Math.abs(b - h))[0] ?? Math.ceil(h));
  return [
    N.slice(0, k).join(''),
    N.slice(k)
      .join('')
      .replace(/^[・、·\s]+/, ''),
  ];
};
