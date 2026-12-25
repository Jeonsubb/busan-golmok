# 골목 10곳: OSM 길·건물 + 상가정보(2026-09) 1층 동네 가게 -> 1u=1m 장면 데이터
import json
import math
import os
import sys
import re
import collections
import random
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, nearest_points
from shapely.affinity import rotate, translate
from shapely.strtree import STRtree

random.seed(3)
dem = np.load('data/dem.npy')
n = 2**13
X0, Y0 = 7026, 3233


def elev(lon, lat):
    px = ((lon + 180) / 360 * n - X0) * 256 - 0.5
    la = np.radians(lat)
    py = ((1 - np.log(np.tan(la) + 1 / np.cos(la)) / np.pi) / 2 * n - Y0) * 256 - 0.5
    ix = np.floor(px).astype(int)
    iy = np.floor(py).astype(int)
    fx = px - ix
    fy = py - iy
    return (dem[iy, ix] * (1 - fx) + dem[iy, ix + 1] * fx) * (1 - fy) + (
        dem[iy + 1, ix] * (1 - fx) + dem[iy + 1, ix + 1] * fx
    ) * fy


def blur(a, k):
    for _ in range(k):
        p = np.pad(a, 1, mode='edge')
        a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 4 * p[1:-1, 1:-1]) / 8
    return a


import pickle
from shapely.prepared import prep

LAND = pickle.load(open('data/geo.pkl', 'rb'))['land']
WX = 111320 * math.cos(math.radians(35.175)) / 25
WZ = 110940 / 25
AL = json.load(open('tools/alleys.json'))
S = json.load(open('data/sangga_busan.json'))
TH = {
    'jeonpo': 'cafe',
    'haeridan': 'cafe',
    'gamcheon': 'hill',
    'huinnyeoul': 'sea',
    'bupyeong': 'market',
    'gupo': 'market',
    'mangmi': 'cafe',
    'gijang': 'market',
    'dongnae': 'market',
    'ibagu': 'hill',
    'sasipgyedan': 'cafe',
    'pnu': 'cafe',
}
BAD = re.compile(
    '유흥|주점|생맥주|노래|모텔|여관|장례|요양|담배|의원|병원|부동산|주유|무도|마사지|복권|성인|안마|의료기기|중개|대여업|수리|정비|학원|교습|법무|세무|건설|인테리어|철물|연료|자동차|기계|전기용품|벽지|페인트|구내식당|세탁|고시원|PC방|당구|핸드폰|편의점'
)
FR = re.compile(
    '롯데리아|맥도날드|버거킹|맘스터치|스타벅스|이디야|메가엠지씨|메가커피|메가MGC|컴포즈|빽다방|투썸|파스쿠치|할리스|엔제리너스|커피빈|탐앤탐스|폴바셋|더벤티|하삼동|써브웨이|파리바게|뚜레쥬르|던킨|배스킨|교촌|비비큐|BBQ|BHC|굽네|네네치킨|페리카나|처갓집|도미노|피자헛|미스터피자|파파존스|홍콩반점|새마을식당|한신포차|본죽|한솥|김밥천국|올리브영|다이소|GS25|CU|씨유|세븐일레븐|이마트|홈플러스|롯데|ABC마트|탑텐|스파오|유니클로|공차|설빙|죠스|신전|명륜진사|지에스|무인|KFC|노브랜드|아트박스|토니모리|이니스프리|미샤|더페이스|에뛰드|네이처리퍼블릭|아리따움|정관장|크린|현대옥|역전할|봉구스|이삭토스트|에그드랍|매머드|텐퍼센트|블루샥|바나프레소|커피베이|요거|쥬씨|한국|농협|수협|대리점|직영|총판|유통|상사|주식회사|\\(주\\)|물산|기획|산업|서브웨이|베스킨|7번가피자|국제통닭|민영활어공장|츄러스1500|트리플에이커피|푸라닭|채선당|가마치|고더커피|명동찌개마을|염색이야기|일품양평해장국|히스피|피자나라|펫마트|못난이꽈배기|청년찌개|하이오|서울마님죽|탑플러스마트|킹마트|원더풀|갓잇|쌈마이닭|포토시그니|모노맨션|사과당|오렌즈|정성카츠|틈새라면|제이진옴므|노모어피자|라쿵푸|라화공방|로이드밤|명랑시대|모닝글로리|무봤나|미스터빠삭|싸다김밥|와플대학|16온스|테그42|포토이즘|하루필름|해쉬커피|현풍닭칼국수|글라스미|렌즈미|엔캣|드림디포|삼산회관|아덴블랑제리|육회도연어도|읍천리|세아뜨|지센|크로커다일|보디가드|비너스|와코루|레드페이스|밀레|해피랜드|마인드브릿지|코데즈|투쿨포스쿨|베르사체|SMH|에스엠에이치|라바짜|골프존|아이스크림.*할인|영양탕|매입|온누리약국'
)


def cat(s):
    a, l = s['s'], s['l']
    if BAD.search(a) or FR.search(s['n']):
        return None
    if a == '카페' or re.search('빵|떡|아이스|디저트|음료', a):
        return 'cafe'
    if l == '음식':
        return 'food'
    if l == '소매':
        return 'shop'
    if re.search('사진|공예|예술|갤러리|미용실', a):
        return 'craft'
    return None


WID = dict(
    primary=15,
    secondary=12,
    tertiary=8,
    residential=5,
    unclassified=6,
    living_street=4.5,
    service=4,
    pedestrian=5,
    footway=2.8,
    path=2,
    steps=2.4,
    trunk=16,
    track=3,
)
out = {}
for k, v in AL.items():
    f = f'data/alley/{k}.json'
    if not os.path.exists(f):
        print('OSM 없음', k)
        continue
    la0, lo0 = v['lat'], v['lon']
    kx = 111320 * math.cos(math.radians(la0))
    P = lambda lon, lat: ((lon - lo0) * kx, -(lat - la0) * 110940)
    src = json.load(open('data/osm_alley_src.json'))[k] if os.path.exists('data/osm_alley_src.json') else None
    E = json.load(open(f))['elements']
    R = 150
    circ = Point(0, 0).buffer(R + 12)
    # 길
    ways = []
    for e in E:
        t = e.get('tags', {})
        h = t.get('highway')
        if (
            h not in WID
            or t.get('tunnel') == 'yes'
            or t.get('area') == 'yes'
            or len(e.get('geometry', [])) < 2
            or t.get('footway') in ('sidewalk', 'crossing')
        ):
            continue
        l = LineString([P(g['lon'], g['lat']) for g in e['geometry']]).simplify(0.4).intersection(circ)
        for q in (
            [l]
            if l.geom_type == 'LineString'
            else [g for g in getattr(l, 'geoms', []) if g.geom_type == 'LineString']
        ):
            if q.length > 2:
                ways.append((h, WID[h], t.get('name', ''), q))
    # 연결된 가장 큰 길 묶음
    par = list(range(len(ways)))

    def fd(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a

    for i in range(len(ways)):
        for j in range(i):
            if ways[i][3].distance(ways[j][3]) < 0.6:
                par[fd(i)] = fd(j)
    ln = collections.Counter()
    for i, w in enumerate(ways):
        ln[fd(i)] += w[3].length
    main = {i for i in range(len(ways)) if fd(i) == ln.most_common(1)[0][0]}
    big = [ways[i][3] for i in main]
    allw = unary_union([w[3] for w in ways])
    road = unary_union([w[3].buffer(w[1] / 2 + 0.25, cap_style=2) for w in ways])
    core = unary_union(big)
    # 지형
    st = 5
    N = 2 * (R + 30) // st + 1
    g = np.arange(N) * st - (R + 30)
    gx, gz = np.meshgrid(g, g)
    H = elev(lo0 + gx / kx, la0 - gz / 110940)
    H = blur(H, {'market': 14, 'cafe': 10}.get(TH[k], 2))
    base = float(H[N // 2, N // 2])
    wx = (lo0 + gx / kx - 129.045) * WX
    wz = -(la0 - gz / 110940 - 35.175) * WZ
    loc = LAND.intersection(box(wx.min() - 9, wz.min() - 9, wx.max() + 9, wz.max() + 9))
    pl = prep(loc)
    for j in range(N):
        for i in range(N):
            q = Point(wx[j, i], wz[j, i])
            if not pl.contains(q):
                H[j, i] = -min(6, 1.5 + loc.distance(q) * 25 * 0.12)
            elif TH[k] == 'sea':
                d = loc.boundary.distance(q) * 25
                H[j, i] = max(H[j, i], min(base - 4, d * 0.75)) if d < 60 else H[j, i]
    hs = (
        lambda x, z: float(
            H[
                int(np.clip(round((z + R + 30) / st), 0, N - 1)),
                int(np.clip(round((x + R + 30) / st), 0, N - 1)),
            ]
        )
        - base
    )
    sea = lambda x, z: hs(x, z) + base < 1.0
    # 건물
    B = []

    def add(p, lv, src):
        p = p.difference(road)
        if p.geom_type != 'Polygon':
            gs = [q for q in getattr(p, 'geoms', []) if q.geom_type == 'Polygon']
            if not gs:
                return False
            p = max(gs, key=lambda q: q.area)
        p = p.simplify(0.35)
        if p.area < 11 or p.geom_type != 'Polygon':
            return False
        if p.buffer(-0.9).is_empty:
            return False
        B.append([Polygon(p.exterior), lv, src, []])
        return True

    for e in E:
        t = e.get('tags', {})
        if 'building' not in t or len(e.get('geometry', [])) < 4:
            continue
        p = Polygon([P(q['lon'], q['lat']) for q in e['geometry']]).buffer(0)
        if p.is_empty or p.centroid.distance(Point(0, 0)) > R + 5:
            continue
        lv = re.findall(r'\d+', t.get('building:levels', ''))
        add(
            p if p.geom_type == 'Polygon' else max(p.geoms, key=lambda q: q.area),
            int(lv[0]) if lv else 0,
            'osm',
        )
    nosm = len(B)
    near = [s for s in S if abs(s['y'] - la0) < 0.0015 and abs(s['x'] - lo0) < 0.0018]
    grp = collections.defaultdict(list)
    for s in near:
        x, z = P(s['x'], s['y'])
        if math.hypot(x, z) < R:
            grp[(round(x, 1), round(z, 1))].append(s)
    pts = list(grp)
    for x, z in pts:
        pt = Point(x, z)
        if any(b[0].distance(pt) < 2.5 for b in B if b[2] == 'osm'):
            continue
        nn = min([math.hypot(x - a, z - b) for a, b in pts if (a, b) != (x, z)] or [9])
        s = max(5.2, min(9.5, nn * 0.92))
        if allw.distance(pt) > 28:
            continue
        q = nearest_points(allw, pt)[0]
        ang = math.degrees(math.atan2(z - q.y, x - q.x))
        p = rotate(box(x - s / 2, z - s / 2, x + s / 2, z + s / 2), ang)
        for b in B:
            if p.intersects(b[0]):
                p = p.difference(b[0].buffer(0.12))
        if p.geom_type == 'MultiPolygon':
            p = max(p.geoms, key=lambda q: q.area)
        if p.geom_type == 'Polygon':
            add(p, 0, 'sg')
    nsg = len(B) - nosm
    # 자료가 빈 길가 채움
    fill = 0
    for h, w, nm, l in ways:
        if h in ('primary', 'secondary'):
            continue
        d = 5.0
        while d < l.length - 3:
            a = l.interpolate(d - 0.5)
            b = l.interpolate(d + 0.5)
            tx, tz = b.x - a.x, b.y - a.y
            L = math.hypot(tx, tz) or 1
            tx /= L
            tz /= L
            for sg in (1, -1):
                dep = random.uniform(6, 8.5)
                wd = random.uniform(6.4, 8.6)
                o = w / 2 + 0.7 + dep / 2
                x = a.x - tz * sg * o
                z = a.y + tx * sg * o
                if sea(x, z) or math.hypot(x, z) > R:
                    continue
                if TH[k] == 'sea' and hs(x, z) < hs(0, 0) - 6:
                    continue
                if TH[k] == 'sea' and hs(x - tz * sg * 5, z + tx * sg * 5) < hs(a.x, a.y) - 3.2:
                    continue
                p = rotate(
                    box(x - dep / 2, z - wd / 2, x + dep / 2, z + wd / 2),
                    math.degrees(math.atan2(tx * sg, -tz * sg)),
                )
                if p.intersects(road) or any(p.intersects(q[0]) for q in B):
                    continue
                B.append([p, 0, 'fill', []])
                fill += 1
            d += 8.8
    # 가게 -> 건물 -> 앞면 자리
    tree = STRtree([b[0] for b in B])
    shops = 0
    cand = 0
    for (x, z), ss in grp.items():
        i = int(tree.nearest(Point(x, z)))
        b = B[i]
        if b[0].distance(Point(x, z)) > 9:
            continue
        fl = [int(s['f']) for s in ss if s['f'].isdigit()]
        b[1] = max([b[1]] + [q for q in fl if q < 26])
        b[3] += ss
    slots = []
    for i, b in enumerate(B):
        ss = [(cat(s), s) for s in b[3] if s['f'] in ('1', '')]
        ss = [(c, s) for c, s in ss if c]
        if not b[1]:
            b[1] = (
                2
                if TH[k] in ('hill', 'sea') and random.random() < 0.45
                else (1 if TH[k] in ('hill', 'sea') else random.choice([2, 2, 3, 3, 4]))
            )
        if not ss:
            continue
        cand += len(ss)
        seen = set()
        u = []
        for c, s in sorted(
            ss, key=lambda q: ({'food': 0, 'cafe': 0, 'craft': 1, 'shop': 1}[q[0]], q[1]['f'] != '1')
        ):
            nm = (
                s['n']
                + (' ' + s['b'] if s['b'] and s['b'] not in s['n'] and not s['b'].endswith('점') else '')
            ).strip()
            if nm in seen or not 2 <= len(nm) <= 16:
                continue
            seen.add(nm)
            u.append((c, nm, s))
        co = list(b[0].exterior.coords)
        ccw = b[0].exterior.is_ccw
        ed = []
        for a, c in zip(co, co[1:]):
            L = math.dist(a, c)
            if L < 2.4:
                continue
            tx, tz = (c[0] - a[0]) / L, (c[1] - a[1]) / L
            nx, nz = (tz, -tx) if ccw else (-tz, tx)
            mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
            fr = Point(mx + nx * 1.3, mz + nz * 1.3)
            if any(B[int(j)][0].contains(fr) for j in tree.query(fr)):
                continue
            q = nearest_points(allw, Point(mx, mz))[0]
            dd = q.distance(Point(mx, mz))
            fac = ((q.x - mx) * nx + (q.y - mz) * nz) / (dd + 0.01)
            if fac < 0.35 or dd > 16 or core.distance(fr) > 12:
                continue
            ed.append((dd - fac * 3 - min(L, 8) * 0.25, a, (tx, tz), (nx, nz), L))
        ed.sort(key=lambda q: q[0])
        ui = 0
        for _, a, t, nn, L in ed[:2]:
            m = min(int(L // 2.7), len(u) - ui, 4)
            if m < 1:
                continue
            w = L / m
            ww = min(w - 0.25, 5.2)
            for j in range(m):
                c, nm, s = u[ui]
                ui += 1
                o = (j + 0.5) * w
                slots.append(
                    [
                        round(a[0] + t[0] * o, 2),
                        round(a[1] + t[1] * o, 2),
                        round(math.atan2(nn[0], nn[1]), 3),
                        round(ww, 2),
                        nm,
                        c,
                        s['s'],
                        re.sub('^부산광역시 ', '', s['ad']),
                        i,
                    ]
                )
            if ui >= len(u):
                break
    c = collections.Counter(s[5] for s in slots)
    # 시작점: 중심 가까운 주도로
    best = None
    for i in main:
        h, w, nm, l = ways[i]
        if h in ('primary', 'secondary', 'steps'):
            continue
        for t in np.arange(4, max(4.1, l.length - 4), 4):
            p = l.interpolate(t)
            r = math.hypot(p.x, p.y)
            if r > 100:
                continue
            c1 = sum(math.exp(-((s[0] - p.x) ** 2 + (s[1] - p.y) ** 2) / 1400) for s in slots)
            deg = sum(w2[3].distance(p) < 1 for w2 in ways)
            q = c1 / (3 + c1) * 10 - r / 60 + (0.4 if l.length > 25 else -1.5)
            if best is None or q > best[0]:
                best = (q, p)
    sp = best[1]
    bl = [[round(q, 2) for p in list(b[0].exterior.coords)[:-1] for q in p] for b in B]
    out[k] = dict(
        id=k,
        n=v['n'],
        gu=v['gu'],
        lat=la0,
        lon=lo0,
        th=TH[k],
        R=R,
        base=round(base, 1),
        st=st,
        N=N,
        h=[round(float(q), 1) for q in (H - base).ravel()],
        ways=[
            [h, w, nm, [round(q, 2) for p in l.coords for q in p], 1 if i in main else 0]
            for i, (h, w, nm, l) in enumerate(ways)
        ],
        b=[[b[1], p] for b, p in zip(B, bl)],
        s=slots,
        spawn=v.get('sp') or [round(sp.x, 1), round(sp.y, 1)],
        **{k: v[k] for k in ('sd', 'gt') if k in v},
        stores=sum(len(q) for q in grp.values()),
        src=dict(osm=nosm, sg=nsg, fill=fill),
    )
    print(
        v['n'],
        '건물',
        len(B),
        out[k]['src'],
        '점포',
        out[k]['stores'],
        '간판',
        len(slots),
        dict(c),
        '고도폭',
        round(float(H.max() - H.min())),
        '시작',
        out[k]['spawn'],
        [s[4] for s in slots if s[5] == 'food'][:4],
    )
os.makedirs('public/data/alley', exist_ok=True)
for k, o in out.items():
    json.dump(o, open(f'public/data/alley/{k}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: round(os.path.getsize(f'public/data/alley/{k}.json') / 1e3) for k in out}, 'KB')
