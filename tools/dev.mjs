// 작업대: 파일을 저장하면 게임에 바로 반영된다.  npm run dev → http://127.0.0.1:5199
//  - style.css 저장: 새로고침 없이 모양만 바뀐다
//  - src/*.js 저장: 다시 묶어서 새로고침하고, 보던 자리와 창으로 돌아온다
//  - ` 키: 화면 고르기 + 색·둥글기 조절(바꾸면 style.css에 그대로 저장)
import http from 'http';
import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';
const R = path.resolve('public'),
  CSS = path.join(R, 'style.css'),
  PORT = +process.env.PORT || 5199,
  cl = new Set();
let js = '',
  err = '';
const T = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};
const say = (k, d = '') => {
  for (const c of cl) c.write(`event: ${k}\ndata: ${JSON.stringify(d)}\n\n`);
};
const cx = await esbuild.context({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  sourcemap: 'inline',
  write: false,
  logLevel: 'silent',
  plugins: [
    {
      name: '알림',
      setup(b) {
        let n = 0;
        b.onEnd(r => {
          const t = new Date().toLocaleTimeString('ko');
          if (r.errors.length) {
            err = r.errors.map(e => `${e.location?.file}:${e.location?.line} ${e.text}`).join('\n');
            console.log(t, '오류', err);
            return say('bad', err);
          }
          err = '';
          js = r.outputFiles[0].text;
          console.log(t, n++ ? '코드 반영' : '준비 끝');
          if (n > 1) say('js');
        });
      },
    },
  ],
});
await cx.watch();
let ct = 0;
fs.watch(R, (e, f) => {
  if (f == 'style.css') {
    clearTimeout(ct);
    ct = setTimeout(() => {
      console.log(new Date().toLocaleTimeString('ko'), '모양 반영');
      say('css');
    }, 60);
  }
});

const client = () => {
  const $ = q => document.querySelector(q),
    wait = () =>
      new Promise(r => {
        const t = setInterval(() => {
          if (window.__g?.ui && !$('#load')) {
            clearInterval(t);
            r(__g);
          }
        }, 80);
      }),
    nap = ms => new Promise(r => setTimeout(r, ms));
  const es = new EventSource('/_dev');
  es.addEventListener('css', () => {
    const l = $('link[rel=stylesheet]'),
      n = l.cloneNode();
    n.href = 'style.css?t=' + Date.now();
    n.onload = () => l.remove();
    l.after(n);
  });
  es.addEventListener('js', () => {
    const G = window.__g;
    if (G?.ui && G.mode == 'play')
      sessionStorage.dev = JSON.stringify({
        p: [G.P.p.x, G.P.p.z],
        yaw: G.P.yaw,
        v: [G.V.yaw, G.V.pitch, G.V.d],
        al: G.alley?.D.id,
        tod: G.tod,
        flow: G.flow,
        open: G.ui.open,
        tab: $('.bk [data-tab].on')?.dataset.tab,
      });
    location.reload();
  });
  es.addEventListener('bad', e => {
    let b = $('#dvE');
    if (!b) {
      b = document.createElement('pre');
      b.id = 'dvE';
      b.style.cssText =
        'position:fixed;left:0;right:0;bottom:0;z-index:999;padding:16px;background:#7d1d12;color:#fff;font:13px/1.5 monospace;white-space:pre-wrap';
      document.body.append(b);
    }
    b.textContent = JSON.parse(e.data);
  });
  const play = async () => {
    const G = await wait();
    if (G.mode != 'play') {
      G.save.seen = 1;
      if ($('#go')) {
        $('#title')?.remove();
        $('#src')?.remove();
      }
      document.body.classList.remove('editing');
      $('#edit').innerHTML = '';
      G.start();
    }
    if (G.ui.tk) while (G.ui.tk) G.ui.tk();
    if (G.ui.open == 'photo') G.ui.photoOff();
    else if (G.ui.open) G.ui.close();
    return G;
  };
  const alley = async id => {
    const G = await play();
    if (G.alley?.D.id != id) {
      if (G.alley) await G.leave();
      await G.enter(id);
      while (G.ui.tk) G.ui.tk();
    }
    return G;
  };
  const S = {
    걷기: play,
    '할 일 펼치기': async () => {
      const G = await play();
      G.ui.exp = true;
      G.ui.course();
    },
    말풍선: async () => (await play()).ui.hello(true),
    '명소 카드': async () => {
      const G = await play();
      G.ui.spot(G.D.spots[0], true);
    },
    지도: async () => (await play()).ui.map(),
    지하철: async () => {
      const G = await play();
      G.ui.map(
        'metro',
        G.city.st.find(s => s.n == '부산'),
      );
    },
    '지하철 이동': async () => {
      const G = await play(),
        f = n => G.city.st.find(s => s.n == n);
      G.goStation(f('서면'), f('부산'));
    },
    ...Object.fromEntries(
      ['도장', '골목', '길', '담은 가게', '사진'].map(t => ['수첩 ' + t, async () => (await play()).ui.book(t)]),
    ),
    '골목 안': () => alley('pnu'),
    '가게 카드': async () => {
      const G = await alley('pnu'),
        s = G.alley.err[0];
      G.spawn(s.fx, s.fz, s.a + Math.PI);
      G.ui.shop(s);
    },
    '골목 완성': async () => {
      const G = await alley('pnu');
      G.ui.golmokDone(G.alley);
    },
    설정: async () => (await play()).ui.setting(),
    꾸미기: async () => {
      const G = await play();
      if (G.alley) await G.leave();
      G.P.yaw = 0;
      G.ui.edit();
    },
    '사진 찍기': async () => (await play()).ui.photo(),
  };
  const V = [
    ['--red', '강조색'],
    ['--ink', '글자·어두운 면'],
    ['--lamp', '전구'],
    ['--soft', '옅은 면'],
    ['--r1', '둥글기 작게', 24],
    ['--r2', '둥글기 버튼', 28],
    ['--r3', '둥글기 창', 40],
  ];
  let box;
  const panel = () => {
    if (box) {
      box.remove();
      box = null;
      return;
    }
    box = document.createElement('div');
    box.id = 'dv';
    box.innerHTML =
      '<style>#dv{position:fixed;left:12px;bottom:12px;z-index:998;width:250px;max-height:calc(100vh - 24px);overflow:auto;padding:14px;border-radius:12px;background:#0d151c;color:#dfe7ec;font:13px/1.5 Pretendard;box-shadow:0 8px 30px #0008}#dv b{display:block;margin:0 0 8px;font-weight:600;color:#8fa1ad}#dv .s{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:14px}#dv button{padding:5px 9px;border-radius:7px;background:#1f2d38;color:#fff;font:600 12px Pretendard}#dv button:hover{background:#31444f}#dv label{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:32px}#dv input[type=range]{width:110px}#dv input[type=color]{width:44px;height:26px;border:0;background:none;padding:0}</style><b>화면 바로 가기</b><div class="s"></div><b>바꾸면 style.css에 저장돼요</b><div class="v"></div>';
    for (const k in S) {
      const b = document.createElement('button');
      b.textContent = k;
      b.onclick = () => {
        b.blur();
        S[k]();
      };
      box.children[2].append(b);
    }
    const st = getComputedStyle(document.documentElement);
    for (const [n, t, mx] of V) {
      const l = document.createElement('label'),
        i = document.createElement('input'),
        c = st.getPropertyValue(n).trim();
      l.textContent = t;
      if (mx) {
        i.type = 'range';
        i.min = 0;
        i.max = mx;
        i.value = parseInt(c);
      } else {
        i.type = 'color';
        i.value = c.length == 4 ? '#' + [...c.slice(1)].map(q => q + q).join('') : c;
      }
      const val = () => (mx ? i.value + 'px' : i.value);
      i.oninput = () => document.documentElement.style.setProperty(n, val());
      i.onchange = async () => {
        await fetch('/_token', { method: 'POST', body: JSON.stringify({ n, v: val() }) });
        document.documentElement.style.removeProperty(n);
        i.blur();
      };
      l.append(i);
      box.lastChild.append(l);
    }
    document.body.append(box);
  };
  addEventListener(
    'keydown',
    e => {
      if (e.code == 'Backquote') {
        e.preventDefault();
        panel();
      }
    },
    true,
  );
  (async () => {
    const d = sessionStorage.dev && JSON.parse(sessionStorage.dev);
    delete sessionStorage.dev;
    if (!d) return;
    const G = await play();
    if (d.al) {
      await G.enter(d.al);
      while (G.ui.tk) G.ui.tk();
    }
    G.spawn(d.p[0], d.p[1], d.yaw);
    [G.V.yaw, G.V.pitch, G.V.d] = d.v;
    G.tod = d.tod;
    G.flow = d.flow;
    await nap(60);
    if (d.open == 'map') G.ui.map();
    if (d.open == 'book') G.ui.book(d.tab);
    if (d.open == 'set') G.ui.setting();
  })();
};
http
  .createServer((q, s) => {
    const u = q.url.split('?')[0],
      send = (t, b) => {
        s.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' });
        s.end(b);
      };
    if (u == '/_dev') {
      s.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      s.write('\n');
      cl.add(s);
      if (err) s.write(`event: bad\ndata: ${JSON.stringify(err)}\n\n`);
      return q.on('close', () => cl.delete(s));
    }
    if (u == '/_token' && q.method == 'POST') {
      // 같은 페이지에서 온 요청만, 정해 둔 값 모양만 받는다
      if (q.headers.origin != `http://127.0.0.1:${PORT}` && q.headers.origin != `http://localhost:${PORT}`) {
        s.writeHead(403);
        return s.end();
      }
      let b = '';
      q.on('data', d => b.length < 500 && (b += d));
      q.on('end', () => {
        try {
          const { n, v } = JSON.parse(b);
          if (!/^--[a-z0-9]+$/.test(n) || !/^(#[0-9a-f]{6}|\d{1,2}px)$/i.test(v)) throw 0;
          const c = fs.readFileSync(CSS, 'utf8'),
            r = new RegExp(`(:root\\s*\\{[^}]*?${n}:\\s*)[^;]+`);
          if (!r.test(c)) throw 0;
          fs.writeFileSync(CSS, c.replace(r, '$1' + v));
          send('text/plain', 'ok');
        } catch {
          s.writeHead(400);
          s.end();
        }
      });
      return;
    }
    if (u == '/game.js') return send(T['.js'], js);
    let p = path.join(R, decodeURIComponent(u));
    if (p.endsWith(path.sep)) p += 'index.html';
    if (!p.startsWith(R + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
      s.writeHead(404);
      return s.end();
    }
    if (p.endsWith('index.html'))
      return send(T['.html'], fs.readFileSync(p, 'utf8').replace('</body>', `<script>(${client})()</script></body>`));
    s.writeHead(200, {
      'content-type': T[path.extname(p)] || 'application/octet-stream',
      'cache-control': 'no-store',
      'content-length': fs.statSync(p).size,
    });
    fs.createReadStream(p).pipe(s);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`작업대 http://127.0.0.1:${PORT}  (화면 고르기는 \` 키)`));
