import json
import glob
import re
import os
import sys
from fontTools import subset

t = set(chr(i) for i in range(32, 127)) | set('·→…—–‘’“”×℃㎡±')
for f in (
    ['public/data/city.json', 'public/index.html']
    + glob.glob('public/data/alley/*.json')
    + glob.glob('src/*.js')
):
    t |= set(open(f, encoding='utf8').read())
# 소스에 든 일본어와 중국어는 뺀다. Pretendard에 가나가 있어서, 그대로 두면 한 문장 안에서 가나 몇 자만 다른 글꼴로 나온다
t = {c for c in t if not (0x3000 <= ord(c) <= 0x9FFF or 0xFF00 <= ord(c) <= 0xFFEF)}
# 이름 입력용 상용 한글 2,350자
t2 = set(t)
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF):
        t2.add(bytes([a, b]).decode('euc-kr'))
os.makedirs('public/fonts', exist_ok=True)
for s, d, u in (
    ('BusanDandiGothicB', 'dandi', t2),
    ('DoHyeon-Regular', 'dohyeon', t),
    ('Jua-Regular', 'jua', t),
    ('BlackHanSans-Regular', 'blackhan', t),
    ('NanumPenScript-Regular', 'pen', t2),
    ('SongMyung-Regular', 'song', t),
    ('Pretendard-Regular', 'p4', t2),
    ('Pretendard-SemiBold', 'p6', t2),
    ('Pretendard-ExtraBold', 'p8', set(chr(i) for i in range(32, 127)) | t),
):
    o = subset.Options()
    o.flavor = 'woff2'
    o.layout_features = ['kern', 'liga', 'calt']
    o.hinting = False
    f = subset.load_font(f'data/fonts/{s}.ttf', o)
    q = subset.Subsetter(o)
    q.populate(unicodes=[ord(c) for c in u])
    q.subset(f)
    subset.save_font(f, f'public/fonts/{d}.woff2', o)
    print(d, os.path.getsize(f'public/fonts/{d}.woff2') // 1000, 'KB')
# 일본어와 중국어. 제목은 단디체와 굵기가 비슷한 Noto Sans, 엽서 글씨는 손글씨 글꼴에서 쓰는 글자만 덜어 낸다. 그 말을 고른 사람만 내려받는다
# 원본(모두 SIL OFL 1.1)은 커서 저장소에 넣지 않는다. github.com/google/fonts의 ofl/ 아래에서 받고, Noto Sans는 wght 640으로 굳혀 둔다
night = set(re.findall(r"n:\s*'([^']*)',\s*d:\s*'", open('src/night.js', encoding='utf8').read())) | {'{p}에서'}
kana = set(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FD)]))
for v, h, p in (
    ('ja', 'NotoSansJP-640', 'KleeOne-SemiBold'),
    ('zht', 'NotoSansTC-640', 'Iansui-Regular'),
    ('zhs', 'NotoSansSC-640', 'LongCang-Regular'),
):
    L = json.load(open(f'public/data/lang/{v}.json', encoding='utf8'))
    J = lambda *k: ''.join(''.join(L[q].values()) for q in k)
    for s, d, u in (
        (h, 'd', J('EN', 'GU', 'CAT', 'NAME', 'ST')),
        (p, 'h', J('NAME', 'GU') + ''.join(L['EN'][k] for k in night)),
    ):
        u = {c for c in u if ord(c) > 0x2017} | (kana if v == 'ja' else set())
        if not os.path.exists(f'data/fonts/{s}.ttf'):
            print('원본 없음', s)
            continue
        o = subset.Options()
        o.flavor = 'woff2'
        o.layout_features = ['kern']
        o.hinting = False
        f = subset.load_font(f'data/fonts/{s}.ttf', o)
        no = [c for c in u if ord(c) not in f.getBestCmap()]
        q = subset.Subsetter(o)
        q.populate(unicodes=[ord(c) for c in u])
        q.subset(f)
        subset.save_font(f, f'public/fonts/{d}{v}.woff2', o)
        print(
            d + v,
            len(u),
            '자',
            os.path.getsize(f'public/fonts/{d}{v}.woff2') // 1000,
            'KB',
            '글꼴에 없는 글자',
            ''.join(sorted(no)),
        )
