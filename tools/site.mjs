// 인터넷에 올릴 폴더를 만든다: npm run site -- https://올릴.주소/
// 카카오톡에 링크를 붙이면 뜨는 그림은 온전한 주소로 적혀 있어야 나온다. 그래서 올릴 주소를 여기서 한 번 적어 넣는다
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { build } from 'esbuild';
let u;
try {
  u = new URL(process.argv[2]);
} catch {}
if (!u || !/^https?:$/.test(u.protocol)) {
  console.log('올릴 주소를 적어 주세요. 예: npm run site -- https://이름.github.io/busan-golmok/');
  process.exit(1);
}
const B = (u.origin + u.pathname).replace(/index\.html$/, '').replace(/\/?$/, '/'),
  O = 'dist/site/',
  esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'public/game.js',
  logLevel: 'error',
});
fs.rmSync(O, { recursive: true, force: true });
fs.cpSync('public', O, { recursive: true, filter: f => !/(^|[\\/])(single\.html|_[^\\/]*|\.DS_Store|[^\\/]*\.map)$/.test(f) });
// 고쳐서 다시 올렸을 때 옛 파일이 남아 섞이지 않게 내용으로 이름표를 단다
const v = f =>
    f +
    '?v=' +
    createHash('sha256')
      .update(fs.readFileSync(O + f))
      .digest('hex')
      .slice(0, 8),
  put = (s, a, b) => {
    if (s.split(a).length != 2) throw Error('자리를 못 찾음: ' + a);
    return s.replace(a, b);
  };
let h = fs.readFileSync(O + 'index.html', 'utf8');
h = put(h, 'content="og.jpg"', `content="${B}og.jpg"`);
h = put(h, 'href="style.css"', `href="${v('style.css')}"`);
h = put(h, 'src="game.js"', `src="${v('game.js')}"`);
h = put(
  h,
  '<!--/웹-->',
  `<meta property="og:url" content="${B}"><link rel="canonical" href="${B}"><meta name="golmok-a" content="a/"><!--/웹-->`,
);
fs.writeFileSync(O + 'index.html', h);
// 골목마다 그 골목 그림이 미리보기로 뜨는 주소. 열면 바로 게임 속 그 골목으로 넘어간다
const D = JSON.parse(fs.readFileSync('public/data/city.json')).alleys,
  T = '부산 골목 한 바퀴';
fs.mkdirSync(O + 'a');
for (const a of D) {
  fs.copyFileSync(`data/og/${a.id}.jpg`, `${O}a/${a.id}.jpg`);
  const t = esc(`${a.n} | ${T}`),
    d = esc(
      `부산 ${a.gu} ${a.n}을 게임 속에서 먼저 걸어 보세요. 실제 가게 간판 ${a.m}개가 걸려 있어요. 설치 없이 바로 열려요.`.replace(
        /(.)을 게임/,
        (m, c) => ((c.charCodeAt(0) - 44032) % 28 ? c + '을' : c + '를') + ' 게임',
      ),
    ),
    l = `${B}a/${a.id}`;
  fs.writeFileSync(
    `${O}a/${a.id}.html`,
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title><meta name="description" content="${d}"><link rel="canonical" href="${l}.html"><meta property="og:type" content="website"><meta property="og:site_name" content="${T}"><meta property="og:title" content="${esc(a.n)}"><meta property="og:description" content="${d}"><meta property="og:url" content="${l}.html"><meta property="og:image" content="${l}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="ko_KR"><meta name="twitter:card" content="summary_large_image"><script>location.replace('../#${a.id}'+(location.hash?'/'+location.hash.slice(1):''))</script></head><body><p><a href="../#${a.id}">${esc(a.n)} 들어가기</a></p></body></html>\n`,
  );
}
let n = 0,
  z = 0;
const walk = p => {
  for (const f of fs.readdirSync(p, { withFileTypes: true })) {
    const q = path.join(p, f.name);
    f.isDirectory() ? walk(q) : (n++, (z += fs.statSync(q).size));
  }
};
walk(O);
console.log(
  `${O} 파일 ${n}개, ${(z / 1e6).toFixed(1)}MB\n이 폴더 안의 것을 ${B} 에 그대로 올리면 됩니다.\n골목 주소 보기: ${B}#${D[0].id} (바로 열기), ${B}a/${D[0].id}.html (카카오톡에 붙일 때)`,
);
if (u.protocol == 'http:' && !/^(localhost|127\.)/.test(u.hostname))
  console.log('https 주소가 아니면 발도장이 나오지 않습니다.');
