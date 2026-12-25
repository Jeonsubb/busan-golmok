import json
import math
import numpy as np
import collections
import base64
import random
import re
import pickle
import heapq
from PIL import Image, ImageDraw

random.seed(7)
rng = np.random.default_rng(7)
LAT0, LON0 = 35.175, 129.045
M = 25.0
KX = 111320 * math.cos(math.radians(LAT0)) / M
KZ = 110940 / M
P = lambda lon, lat: ((lon - LON0) * KX, -(lat - LAT0) * KZ)
D = np.load('data/world.npz')
Hh, lc, gid, out, sd = [D[k] for k in ('Hh', 'lc', 'gid', 'out', 'sd')]
x0, z0, C, W, H = D['meta']
W = int(W)
H = int(H)
L = lambda k: json.load(open(f'data/osm/{k}.json'))['elements']


def samp(A, x, z):
    fx = min(max((x - x0) / C, 0), W - 1.001)
    fz = min(max((z - z0) / C, 0), H - 1.001)
    i = int(fx)
    j = int(fz)
    a = fx - i
    b = fz - j
    return float(
        (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
    )


near = lambda A, x, z: A[
    int(min(max(round((z - z0) / C), 0), H - 1)), int(min(max(round((x - x0) / C), 0), W - 1))
]
roads = json.load(open('data/roads_w.json'))['roads']
WID = {'motorway': 2.2, 'trunk': 2.0, 'primary': 1.8, 'secondary': 1.4, 'tertiary': 1.1}
CLS = ['tertiary', 'secondary', 'primary', 'trunk', 'motorway']


# ---------- 명소
def clean(n):
    n = re.sub(r'\s*\(\s*한[^)]*\)', '', n)
    n = (
        n.replace('부산바다의 과거와 현재, ', '')
        .replace('청량미 끝판왕 오션뷰 송도해상케이블카!', '송도해상케이블카')
        .replace('/트릭아이뮤지엄부산', '')
        .replace('유엔기념공원, 유엔평화기념관', '유엔기념공원')
        .replace('송정해수욕장, 죽도공원', '송정해수욕장')
        .replace('장림포구 (부네치아)', '장림포구')
        .replace('해운대', '해운대')
    )
    return n.strip()


DROP = {'543', '838', '876', '1014', '1016', '809', '271', '757'}
sp = []
seen = []
for d in json.load(open('data/spots_raw.json')):
    if str(int(d['uc_seq'])) in DROP:
        continue
    n = clean(d['name'])
    x, z = P(d['lng'], d['lat'])
    if n == '해운대':
        n = '해운대해수욕장'
    if any(abs(x - a) + abs(z - b) < 0.6 and n == c for a, b, c in seen):
        continue
    seen.append((x, z, n))
    if samp(sd, x, z) < 1.5:
        best = None
        for r in np.arange(1, 14, 1.0):
            for k in range(16):
                a = k * math.pi / 8
                if samp(sd, x + r * math.cos(a), z + r * math.sin(a)) > 1.5:
                    best = (x + r * math.cos(a), z + r * math.sin(a))
                    break
            if best:
                break
        if best:
            x, z = best
    k = 'etc'
    for kk, ww in dict(
        temple='사 |용궁사|범어사|삼광사|장안사|석불사|선암사|운수사|향교|충렬사',
        beach='해수욕장|해운대해|바다|포구|청사포',
        mount='산 |금정산|봉래산|백양산|장산|승학산|연대봉|황령산|전망',
        park='공원|수목원|숲|평원|수원지|단지|을숙도|신선대|광장|스포원',
        museum='관|미술|박물|전당|벡스코|F1963|한성|생가|초량1941|병원|극장',
        village='마을|거리|골목|시장|40계단',
    ).items():
        if re.search(ww, n + ' '):
            k = kk
            break
    for kk in ('usage_time', 'hldy_info', 'usage_amou', 'trfc_info'):
        d[kk] = (d[kk] or '').replace('?', '·').replace('\ufffd', '')
    t = re.sub(r'\s+', ' ', (d['itemcntnts'] or '')).strip()
    cut = '\ufffd' in t or t[-1:] not in '.!?…”’)'
    t = t.replace('\ufffd', '').strip()
    for q in ('한? 일', '수집? 전시', '대형? 소형', '부산? 영남', '비대면? 비접촉'):
        t = t.replace(q, q.replace('? ', '·'))
    t = t.replace('설?어요', '설렜어요')
    t = re.sub(r'(?<=[까다])\?(?=[가-힣])', '? ', t)
    t = re.sub(r'(?<=[까다])\?(?=[가-힣])|\?(?=[A-Z])', '? ', re.sub(r'(?<=[가-힣])\?(?=[가-힣])', '·', t))
    ss = [q.strip() for q in re.findall(r'.+?[.!?…]+[”’"\')]*(?=\s|[가-힣“‘"(]|$)|.+$', t) if q.strip()]
    t = ''
    if cut and len(ss) > 1 and ss[-1][-1:] not in '.!?…':
        ss = ss[:-1]
    for q in ss:
        if t and len(t) + len(q) > 165:
            break
        t = (t + ' ' + q).strip()
    if t and t[-1] not in '.!?…”’)':
        t = t.rsplit(' ', 1)[0].rstrip(' ,') + '…'
    if len(t) > 210:
        t = t[:200].rsplit(' ', 1)[0] + '…'
    f = lambda s, a: (
        ''
        if s in (None, '-', 'None', '')
        else (lambda v: v if len(v) <= a else v[:a].rsplit(' ', 1)[0] + '…')(re.sub(r'\s+', ' ', s).strip())
    )

    def ftr(s):
        if not s or s == '-':
            return ''
        s = re.sub(r'\s+', ' ', s).strip()
        p = [
            q.strip(' /')
            for q in re.split(
                r'(?<=[분차구)])\s*(?=도시철도 |버스 |마을버스|동해선 |주차|부산시티|부산김해|\d호선 )', s
            )
            if q.strip(' /')
        ]
        o = p[0] if p else ''
        for q in p[1:]:
            if len(o) >= 12:
                break
            o += ', ' + q
        return o

    sp.append(
        dict(
            id=int(d['uc_seq']),
            n=n,
            gu=d['gugun'],
            x=round(x, 2),
            z=round(z, 2),
            k=k,
            t=t,
            open=f(d['usage_time'], 60),
            off=f(d['hldy_info'], 40),
            fee=f(d['usage_amou'], 40),
            tr=f(ftr(d['trfc_info']), 110),
            lat=round(d['lat'], 5),
            lng=round(d['lng'], 5),
        )
    )
print('spots', len(sp), collections.Counter(s['k'] for s in sp))
print(collections.Counter(s['gu'] for s in sp))
# ---------- 랜드마크 비움 구역 (반경 u)
CL = json.load(open('tools/landmarks.json'))
lm = [
    dict(id=k, x=round(P(v[1], v[0])[0], 2), z=round(P(v[1], v[0])[1], 2), r=v[2], rot=v[3])
    for k, v in CL.items()
]
# ---------- 도로 마스크
S = 2
mw, mh = int(W * C * S), int(H * C * S)


def tr(l):
    return [((x - x0) * S, (z - z0) * S) for x, z in l]


def rmask(ex):
    im = Image.new('L', (mw, mh), 0)
    d = ImageDraw.Draw(im)
    for k, b, n, l in roads:
        w = int(round((WID[k] + ex) * S))
        d.line(tr(l), fill=255, width=w, joint='curve')
    return np.asarray(im) > 0


RM = rmask(2.3)
RT = rmask(1.0)
ang = Image.new('L', (mw, mh), 0)
d = ImageDraw.Draw(ang)
for k in reversed(CLS):
    for kk, b, n, l in roads:
        if kk != k:
            continue
        t = tr(l)
        for a, b2 in zip(t, t[1:]):
            th = math.atan2(b2[1] - a[1], b2[0] - a[0]) % math.pi
            d.line(
                [a, b2], fill=1 + int(th / math.pi * 253), width=26 if k in ('tertiary', 'secondary') else 34
            )
AN = np.asarray(ang)
at = lambda A, x, z: A[min(max(int((z - z0) * S), 0), mh - 1), min(max(int((x - x0) * S), 0), mw - 1)]
# ---------- 건물
G = 3.0
cell = collections.defaultdict(lambda: [0, [], 0, 0, 0])  # n, levels, apt, ind, store


def lev(t):
    v = [int(q) for q in re.findall(r'\d+', t.get('building:levels', ''))]
    h = re.findall(r'[\d.]+', t.get('height', ''))
    hh = float(h[0]) if h else 0
    q = hh / 3.6 if 2 < hh < 420 else (max(v) if v else 0)
    return min(q, 115)


for e in L('bld'):
    c = e.get('center')
    t = e.get('tags', {})
    if not c:
        continue
    x, z = P(c['lon'], c['lat'])
    q = cell[(int((x - x0) // G), int((z - z0) // G))]
    q[0] += 1
    v = lev(t)
    if v:
        q[1].append(v)
    b = t.get('building')
    q[2] += b == 'apartments'
    q[3] += b in ('industrial', 'warehouse', 'factory')
sg = json.load(open('data/sangga_busan.json'))
u = {}
for s in sg:
    k = (round(s['x'], 5), round(s['y'], 5))
    f = int(s['f']) if s['f'].isdigit() else 1
    a = u.setdefault(k, [0, 1])
    a[0] += 1
    a[1] = max(a[1], f)
for (lo, la), (n, f) in u.items():
    x, z = P(lo, la)
    q = cell[(int((x - x0) // G), int((z - z0) // G))]
    q[0] += 1
    q[4] += n
    if f > 1:
        q[1].append(f)
# 광안대교 등 랜드마크/골목 입구/명소 자리
AL = json.load(open('tools/alleys.json'))
al = [
    dict(
        id=k, n=v['n'], gu=v['gu'], x=round(P(v['lon'], v['lat'])[0], 2), z=round(P(v['lon'], v['lat'])[1], 2)
    )
    for k, v in AL.items()
]
clear = (
    [(l['x'], l['z'], l['r']) for l in lm]
    + [(s['x'], s['z'], 9 if s['k'] == 'beach' else 3.4) for s in sp]
    + [(a['x'], a['z'], 5.5) for a in al]
    + [(-16.4, 255.3, 8.2)]
)  # 부산역 광장
cg = collections.defaultdict(list)
for c in clear:
    r = int(c[2] // 10) + 1
    for i in range(int(c[0] // 10) - r, int(c[0] // 10) + r + 1):
        for j in range(int(c[1] // 10) - r, int(c[1] // 10) + r + 1):
            cg[(i, j)].append(c)


def blocked(x, z, m=1.4):
    return any(
        (x - a) ** 2 + (z - b) ** 2 < (r + m) ** 2 for a, b, r in cg.get((int(x // 10), int(z // 10)), ())
    )


B = []
for (i, j), (n, lv, ap, ind, st) in cell.items():
    x = x0 + (i + 0.5) * G
    z = z0 + (j + 0.5) * G
    if not (0 <= i * G < W * C - 8 and 0 <= j * G < H * C - 8):
        continue
    if samp(sd, x, z) < 1.7:
        continue
    o = near(out, x, z)
    if o and rng.random() > 0.35:
        continue
    if at(RM, x, z) or blocked(x, z):
        ok = False
        for r in (0.8, 1.4):
            for k in range(8):
                a = x + r * math.cos(k * 0.785)
                b = z + r * math.sin(k * 0.785)
                if not at(RM, a, b) and not blocked(a, b) and samp(sd, a, b) > 1.7:
                    x, z, ok = a, b, True
                    break
            if ok:
                break
        if not ok:
            continue
    l = min(float(np.percentile(lv, 85)), 115) if lv else (3 if st > 3 else rng.integers(1, 4))
    a = at(AN, x, z)
    rot = (a - 1) / 253 * math.pi if a else rng.random() * math.pi
    if ap and l >= 5 or l >= 12 and not ind and l < 38:
        t = 2
    elif l >= 38:
        t = 3
    elif ind > n * 0.5 or (near(lc, x, z) == 5 and st < 3 and l < 6):
        t = 4
    elif st >= 5 or l >= 5:
        t = 1
    else:
        t = 0
    h = 1.5 + l * 0.27 if t != 4 else 1.7 + rng.random() * 0.8
    w, dd = {
        0: (2.0 + rng.random() * 0.5, 1.9 + rng.random() * 0.5),
        1: (2.3 + rng.random() * 0.4, 2.2 + rng.random() * 0.4),
        2: (3.0, 1.35),
        3: (2.5, 2.5),
        4: (2.9, 2.4),
    }[t]
    if t == 2 and l < 9:
        w = 2.5
    B.append((x, z, rot, t, h, w, dd, int(rng.integers(0, 256))))
# 도로변 빈 도시 셀 채우기 (자료가 빈 곳)
occ = {(int((b[0] - x0) // G), int((b[1] - z0) // G)) for b in B}
for j in range(int(H * C // G)):
    for i in range(int(W * C // G)):
        if (i, j) in occ:
            continue
        x = x0 + (i + 0.5) * G
        z = z0 + (j + 0.5) * G
        if (
            near(lc, x, z) not in (0,)
            or near(out, x, z)
            or samp(sd, x, z) < 2
            or at(RM, x, z)
            or blocked(x, z)
            or not at(AN, x, z)
        ):
            continue
        nb = sum((i + a, j + b) in occ for a in (-1, 0, 1) for b in (-1, 0, 1))
        if nb < 2 or rng.random() > 0.62:
            continue
        l = int(rng.integers(1, 4))
        B.append(
            (
                x,
                z,
                (at(AN, x, z) - 1) / 253 * math.pi,
                0,
                1.5 + l * 0.27,
                2.1 + rng.random() * 0.4,
                2.0 + rng.random() * 0.4,
                int(rng.integers(0, 256)),
            )
        )
print('buildings', len(B), collections.Counter(b[3] for b in B), 'max h', max(b[4] for b in B))
# ---------- 나무
T = []


def tree(st, ok, kind, keep=1):
    for z in np.arange(z0 + 4, z0 + H * C - 6, st):
        for x in np.arange(x0 + 4, x0 + W * C - 6, st):
            a = x + rng.uniform(-0.45, 0.45) * st
            b = z + rng.uniform(-0.45, 0.45) * st
            if near(lc, a, b) != ok or samp(sd, a, b) < 1.6 or at(RT, a, b) or blocked(a, b, 0.4):
                continue
            if near(out, a, b) and rng.random() > 0.3:
                continue
            if rng.random() > keep:
                continue
            T.append((a, b, kind if rng.random() > 0.25 else kind + 1, int(rng.integers(0, 256))))


tree(5.4, 1, 0)
tree(8, 2, 2)
print('trees', len(T))
# ---------- 교량 상판
key = lambda p: (round(p[0], 1), round(p[1], 1))
land_nodes = {key(p) for k, b, n, l in roads if not b for p in l}
nodes = {}
adj = collections.defaultdict(dict)
chains = []


def nid(p):
    k = key(p)
    if k not in nodes:
        nodes[k] = len(nodes)
    return nodes[k]


for ri, (k, b, n, l) in enumerate(roads):
    if not b:
        continue
    pts = [l[0]]
    for a, c in zip(l, l[1:]):
        d_ = math.dist(a, c)
        m = max(1, int(d_ // 2.5))
        pts += [(a[0] + (c[0] - a[0]) * i / m, a[1] + (c[1] - a[1]) * i / m) for i in range(1, m + 1)]
    ids = [nid(p) for p in pts]
    chains.append((ri, pts, ids))
    for a, c, pa, pc in zip(ids, ids[1:], pts, pts[1:]):
        w = max(math.dist(pa, pc), 0.01)
        adj[a][c] = w
        adj[c][a] = w
XY = {v: k for k, v in nodes.items()}
ter = {i: max(samp(Hh, *p), 0.35) for i, p in XY.items()}
wet = {i: samp(sd, *p) < 0 for i, p in XY.items()}
fix = {
    i for i, p in XY.items() if (p in land_nodes or len(adj[i]) == 1) and not (wet[i] and samp(sd, *p) < -6)
}
dist = {i: 0.0 for i in fix}
hq = [(0.0, i) for i in fix]
heapq.heapify(hq)
while hq:
    d_, i = heapq.heappop(hq)
    if d_ > dist.get(i, 1e9):
        continue
    for j, w in adj[i].items():
        if d_ + w < dist.get(j, 1e9):
            dist[j] = d_ + w
            heapq.heappush(hq, (d_ + w, j))
low = {
    i: (
        ter[i] + 0.12
        if i in fix
        else (
            min(4.4, 0.35 + 0.22 * dist.get(i, 40))
            if wet[i]
            else ter[i] + min(1.5, 0.12 + 0.16 * dist.get(i, 40))
        )
    )
    for i in ter
}
h = {i: low[i] for i in low}
for it in range(500):
    for i in h:
        if i in fix:
            continue
        a = [h[j] for j in adj[i]]
        h[i] = max(low[i], sum(a) / len(a))
Rj = []
ch = {ri: (pts, ids) for ri, pts, ids in chains}
for ri, (k, b, n, l) in enumerate(roads):
    if near(out, *l[0]) and near(out, *l[-1]) and k in ('tertiary', 'secondary'):
        continue
    if b:
        pts, ids = ch[ri]
        Rj.append([CLS.index(k), 1, n, [round(v * 10) for p, i in zip(pts, ids) for v in (p[0], h[i], p[1])]])
    else:
        Rj.append([CLS.index(k), 0, n, [round(v * 10) for p in l for v in p]])
print('roads out', len(Rj), 'decks', sum(r[1] for r in Rj))
# ---------- 지하철
stn = [
    (
        e['tags'].get('name', '').replace('역', ''),
        e['tags'].get('name:en', ''),
        *P(e.get('lon') or e['center']['lon'], e.get('lat') or e['center']['lat']),
    )
    for e in L('stations')
    if e['tags'].get('name')
]
rel = {}
for e in L('metro2'):
    if e['type'] == 'relation' and e['tags'].get('ref') not in rel:
        rel[e['tags']['ref']] = e
NM = {
    '1': ('1호선', '#F06A00'),
    '2': ('2호선', '#6FB43F'),
    '3': ('3호선', '#B98B00'),
    '4': ('4호선', '#2F7FC6'),
    'BGL': ('부산김해경전철', '#7E57A0'),
}
lines = []
for ref, (nm, co) in NM.items():
    e = rel[ref]
    st = []
    path = []
    for m in e['members']:
        if m['type'] == 'node' and ('stop' in (m.get('role') or '') or m.get('role') == ''):
            x, z = P(m['lon'], m['lat'])
            b = min(stn, key=lambda s: (s[2] - x) ** 2 + (s[3] - z) ** 2)
            if (
                math.dist((x, z), b[2:4]) < 14
                and (not st or st[-1]['n'] != b[0])
                and all(s['n'] != b[0] for s in st)
            ):
                st.append(dict(n=b[0], en=b[1], x=round(b[2], 1), z=round(b[3], 1)))
        elif m['type'] == 'way' and m.get('geometry') and not (m.get('role') or '').startswith('platform'):
            path.append(
                [
                    round(v, 1)
                    for g in m['geometry'][::3] + [m['geometry'][-1]]
                    if g
                    for v in P(g['lon'], g['lat'])
                ]
            )
    lines.append(dict(id=ref, n=nm, c=co, st=st, path=path))
    print(nm, len(st), [s['n'] for s in st][:5], '...', st[-1]['n'] if st else '')
dh = '부전 거제해맞이 거제 교대 동래 안락 부산원동 재송 센텀 벡스코 신해운대 송정 오시리아 기장 일광 좌천 월내'.split()
st = []
for n in dh:
    c = [s for s in stn if s[0] == n]
    if not c:
        print('없음', n)
        continue
    prev = st[-1] if st else None
    b = min(c, key=lambda s: (s[2] - prev['x']) ** 2 + (s[3] - prev['z']) ** 2) if prev else c[0]
    if n == '좌천' and prev:
        b = max(c, key=lambda s: s[2])
    st.append(dict(n=n, en=b[1], x=round(b[2], 1), z=round(b[3], 1)))
lines.append(dict(id='DH', n='동해선', c='#2A5CAA', st=st, path=[[v for s in st for v in (s['x'], s['z'])]]))
print('동해선', len(st))
# ---------- 구 경계 (미니맵)
geo = pickle.load(open('data/geo.pkl', 'rb'))
gu = []
for k, g in geo['adm'].items():
    gl = g.intersection(geo['land']).simplify(2.5)
    ps = [p for p in (gl.geoms if hasattr(gl, 'geoms') else [gl]) if p.geom_type == 'Polygon' and p.area > 12]
    c = max(ps, key=lambda p: p.area).representative_point()
    gu.append(
        dict(
            n=k,
            x=round(c.x, 1),
            z=round(c.y, 1),
            p=[[round(v, 1) for q in p.exterior.coords for v in q] for p in ps],
        )
    )
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
B = np.array(B)
T = np.array(T)
B = B[np.lexsort((B[:, 0] // 120, B[:, 1] // 120))]
json.dump(
    dict(
        meta=dict(x0=float(x0), z0=float(z0), C=float(C), W=W, H=H, lat0=LAT0, lon0=LON0, kx=KX, kz=KZ),
        h=b64(np.round(Hh * 100).astype(np.int16)),
        lc=b64(np.where(out, 6 if False else lc, lc).astype(np.uint8)),
        gid=b64(gid.astype(np.uint8)),
        bxz=b64(np.round(B[:, :2] * 20).astype(np.int16)),
        bmeta=b64(
            np.stack(
                [
                    B[:, 2] / math.pi * 255,
                    B[:, 3],
                    np.clip(B[:, 4] * 6, 0, 255),
                    B[:, 5] * 50,
                    B[:, 6] * 50,
                    B[:, 7],
                ],
                1,
            ).astype(np.uint8)
        ),
        txz=b64(np.round(T[:, :2] * 20).astype(np.int16)),
        tk=b64(T[:, 2:].astype(np.uint8)),
        roads=Rj,
        lines=lines,
        spots=sp,
        alleys=al,
        lm=lm,
        gu=gu,
    ),
    open('public/data/city.json', 'w'),
    ensure_ascii=False,
    separators=(',', ':'),
)
import os

print('city.json MB', os.path.getsize('public/data/city.json') / 1e6)
