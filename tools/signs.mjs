// 가게에서 연락이 오면 간판을 빼거나 고친다. tools/signs.json에 적고 node tools/signs.mjs를 돌린다. 골목 자료를 새로 만든 다음에도 한 번 돌린다
// 빼기: ["가게 이름|도로명 주소"], 고치기: {"가게 이름|도로명 주소": "새 이름"}. 주소는 가게 카드에 나온 그대로 적는다. try를 붙이면 바뀔 곳만 보여 준다
// 빼기에 든 곳은 거의 프랜차이즈다. 공정거래위원회 가맹 브랜드 목록(2026년 12월 24일, 12,207개)에서 전국 매장이 스무 곳 이상인 곳과, 목록에 없어도 부산에 같은 가게가 스무 곳 넘는 곳을 뺐다. 동네에서 시작한 작은 브랜드는 남겼다
// 뺀 가게는 이름과 주소를 지우고 자리만 남긴다. 그래야 옆집 간판과 골목 모양이 바뀌지 않는다
import fs from 'fs';
const F = process.argv[3] || 'tools/signs.json',
  L = JSON.parse(fs.readFileSync(F, 'utf8')),
  D = 'public/data/alley/',
  C = 'public/data/city.json',
  dry = process.argv[2] == 'try',
  out = new Set(Object.entries(L).flatMap(([k, v]) => (k == '고치기' ? [] : v))),
  left = new Set([...out, ...Object.keys(L.고치기)]),
  key = s => s[4] + '|' + s[7],
  num = {};
let n = 0;
for (const f of fs.readdirSync(D)) {
  const d = JSON.parse(fs.readFileSync(D + f, 'utf8'));
  let c = 0;
  for (const s of d.s) {
    const k = key(s);
    if (!s[4]) continue;
    if (out.has(k)) {
      left.delete(k);
      c++;
      console.log(d.n, '뺌', s[4]);
      s[4] = s[7] = '';
      continue;
    }
    const t = L.고치기[k];
    if (t) {
      left.delete(k);
      c++;
      console.log(d.n, '고침', s[4], '→', t);
      s[4] = t;
    }
  }
  num[d.id] = d.s.filter(s => s[4]).length;
  if (c && !dry) fs.writeFileSync(D + f, JSON.stringify(d));
  n += c;
}
// 들어가기 전 카드에 적히는 간판 수
const c = JSON.parse(fs.readFileSync(C, 'utf8'));
let m = 0;
for (const a of c.alleys)
  if (num[a.id] != null && a.m != num[a.id]) {
    a.m = num[a.id];
    m++;
  }
if (m && !dry) fs.writeFileSync(C, JSON.stringify(c));
if (left.size)
  console.log(
    `못 찾음 ${left.size}곳 (이미 바꿨거나 적은 말이 다름):`,
    [...left].slice(0, 5).join(', ') + (left.size > 5 ? ' …' : ''),
  );
console.log(dry ? '미리 보기' : '바꿈', n + '곳, 남은 간판', Object.values(num).reduce((a, b) => a + b, 0) + '개');
