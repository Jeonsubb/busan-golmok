// public 폴더를 그대로 내어 주는 작은 서버: npm run serve  (다른 포트: npm run serve -- 8080)
import http from 'http';
import fs from 'fs';
import path from 'path';
const R = path.resolve('public'),
  port = +process.argv[2] || 5188,
  T = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
if (!fs.existsSync(R + '/game.js')) {
  console.log('게임 파일이 아직 없습니다. npm run build를 먼저 돌려 주세요.');
  process.exit(1);
}
http
  .createServer((q, s) => {
    let u = decodeURIComponent(q.url.split('?')[0]);
    if (u.endsWith('/')) u += 'index.html';
    const p = path.join(R, u);
    if (!p.startsWith(R) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
      s.writeHead(404);
      return s.end();
    }
    s.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(p).pipe(s);
  })
  .on('error', e => {
    console.log(e.code == 'EADDRINUSE' ? `${port} 포트를 다른 프로그램이 쓰고 있습니다. npm run serve -- 8080` : e.message);
    process.exit(1);
  })
  .listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
