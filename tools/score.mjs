// 음악 도구 묶기: node tools/score.mjs <내보낼 폴더>
import { build, transformSync } from 'esbuild';
import fs from 'fs';
const O = process.argv[2],
  rp = (s, a, b) => {
    if (s.split(a).length != 2) throw Error('못 찾음 ' + a);
    return s.replace(a, b);
  };
await build({
  entryPoints: ['tools/mus.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  outfile: O + '/mus.js',
  plugins: [
    {
      name: 'score',
      setup(b) {
        b.onLoad({ filter: /src\/music\.js$/ }, a => {
          // 바꿔 끼울 자리를 글자 그대로 찾으므로 빈칸부터 없앤다
          let s = transformSync(fs.readFileSync(a.path, 'utf8'), { minifyWhitespace: true }).code;
          s = rp(s, 'if(st%8==0&&lv!=want)lv=want;', 'lv=window.BARS[st>>3]??0;');
          s = rp(s, 'lap=(i/64|0)%4', 'lap=window.LAPS[i>>3]??0');
          s = rp(s, 'st=0;return true}', 'st=window.ST0||0;return true}');
          s = rp(s, 'while(next<n+.32)', 'while(next<n+.32&&st<(window.STN||1e9))');
          s = rp(s, 'vol+=((on&&want!=-9?want<0?.6:.72+.36*Math.max(0,want):0)-vol)*.09', 'vol=.9');
          return { contents: s, loader: 'js' };
        });
      },
    },
  ],
});
fs.writeFileSync(
  O + '/mus.html',
  `<!doctype html><meta charset=utf-8><title>mus</title><script>
window.VT=0;const Q=[];let id=1;window.setInterval=(f,ms)=>{Q.push([0,f,ms/1000]);return id++};
const OA=window.OfflineAudioContext;window.AudioContext=function(){const c=new OA(2,48000*(window.DUR||180),48000);Object.defineProperty(c,'currentTime',{get:()=>window.VT});c.resume=()=>Promise.resolve();window.OAC=c;return c};
window.adv=t=>{while(window.VT<t){window.VT+=.02;for(const q of Q)if(window.VT>=q[0]+q[2]){q[0]=window.VT;q[1]()}}};
</script><script src="mus.js"></script>`,
);
