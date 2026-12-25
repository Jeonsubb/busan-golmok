# 부산 전역 지형/토지피복/도로/철도/건물 -> 게임 월드 좌표(1u=25m, 높이 1u=11m)
import json
import math
import numpy as np
import collections
import base64
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box, shape
from shapely.ops import unary_union, polygonize, linemerge

LAT0, LON0 = 35.175, 129.045
M = 25.0
VS = 11.0
KX = 111320 * math.cos(math.radians(LAT0)) / M
KZ = 110940 / M


def P(lon, lat):
    return ((lon - LON0) * KX, -(lat - LAT0) * KZ)


B = (34.985, 128.785, 35.395, 129.305)
x0, z1 = P(B[1], B[0])
x1, z0 = P(B[3], B[2])
C = 4.0
W = int((x1 - x0) / C) + 1
H = int((z1 - z0) / C) + 1
print('world', round(x1 - x0), round(z1 - z0), 'grid', W, H)
L = lambda k: json.load(open(f'data/osm/{k}.json'))['elements']
# ---- DEM
z = 13
n = 2**z
xs = range(7026, 7039)
ys = range(3233, 3246)
dem = np.zeros((len(ys) * 256, len(xs) * 256), np.float32)
for i, ty in enumerate(ys):
    for j, tx in enumerate(xs):
        a = np.asarray(Image.open(f'data/dem/{z}_{tx}_{ty}.png').convert('RGB')).astype(np.float32)
        dem[i * 256 : i * 256 + 256, j * 256 : j * 256 + 256] = (
            a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        )


def elev(lon, lat):
    px = ((lon + 180) / 360 * n - xs[0]) * 256 - 0.5
    la = np.radians(lat)
    py = ((1 - np.log(np.tan(la) + 1 / np.cos(la)) / np.pi) / 2 * n - ys[0]) * 256 - 0.5
    px = np.clip(px, 0, dem.shape[1] - 2)
    py = np.clip(py, 0, dem.shape[0] - 2)
    ix = px.astype(int)
    iy = py.astype(int)
    fx = px - ix
    fy = py - iy
    return (dem[iy, ix] * (1 - fx) + dem[iy, ix + 1] * fx) * (1 - fy) + (
        dem[iy + 1, ix] * (1 - fx) + dem[iy + 1, ix + 1] * fx
    ) * fy


np.save('data/dem.npy', dem)
# ---- land polygon from coastline (land on the left)
bb = box(x0 - 40, z0 - 40, x1 + 40, z1 + 40)
ways = [
    LineString([P(g['lon'], g['lat']) for g in e['geometry']]) for e in L('coast') if len(e['geometry']) > 1
]
mer = linemerge(unary_union(ways))
lines = list(mer.geoms) if mer.geom_type != 'LineString' else [mer]
net = unary_union([l.intersection(bb) for l in lines] + [bb.exterior])
polys = list(polygonize(net))
print('coast polys', len(polys))
votes = [0] * len(polys)
from shapely.strtree import STRtree

tr = STRtree(polys)
for w in ways:
    c = list(w.coords)
    for (ax, az), (bx, bz) in zip(c, c[1:]):
        d = math.hypot(bx - ax, bz - az)
        if d < 0.05:
            continue
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        e = min(0.3, d * 0.2)
        # z축이 남쪽(+)이므로 화면좌표에서 왼쪽 = (dz,-dx)
        nx, nz = (bz - az) / d, -(bx - ax) / d
        for s in (1, -1):
            for i in tr.query(Point(mx + nx * e * s, mz + nz * e * s), predicate='within'):
                votes[i] += s * d
land = unary_union([p for p, v in zip(polys, votes) if v > 0])
print('land area km2', land.area * M * M / 1e6)


def ring(e):
    out = []
    if e['type'] == 'way':
        g = [P(p['lon'], p['lat']) for p in e.get('geometry', []) if p]
        if len(g) > 3:
            out.append(Polygon(g).buffer(0))
    else:
        for role, sg in (('outer', 1), ('inner', -1)):
            ls = [
                LineString([P(p['lon'], p['lat']) for p in m['geometry'] if p])
                for m in e.get('members', [])
                if m.get('geometry') and (m.get('role') or 'outer') == role and len(m['geometry']) > 1
            ]
            if ls:
                ps = list(polygonize(unary_union(ls)))
                if ps:
                    out.append((sg, unary_union(ps)))
        if out:
            o = [g for s, g in out if s > 0]
            i = [g for s, g in out if s < 0]
            r = o[0] if o else None
            if r is not None and i:
                r = r.difference(i[0])
            out = [r] if r is not None else []
    return [g for g in out if g is not None and not g.is_empty]


water = [g for e in L('water') for g in ring(e) if g.area > 1.2]
wat = unary_union(water)
landw = land.difference(wat)
# ---- rasters
SS = 4


def rast(g, ss=SS):
    im = Image.new('L', (W * ss, H * ss), 0)
    d = ImageDraw.Draw(im)
    gs = [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
    for q in gs:
        f = lambda r: [((x - x0) / C * ss + ss / 2, (y - z0) / C * ss + ss / 2) for x, y in r.coords]
        d.polygon(f(q.exterior), fill=255)
        for i in q.interiors:
            d.polygon(f(i), fill=0)
    return im


def cov(g):
    return np.asarray(rast(g).resize((W, H), Image.BOX)).astype(np.float32) / 255


lm = np.asarray(rast(landw)) > 127


def edt(m):  # 근사 거리(3-4 chamfer)
    INF = 1e6
    d = np.where(m, INF, 0).astype(np.float32)
    h, w = d.shape
    for y in range(h):
        if y:
            r = d[y - 1]
            d[y] = np.minimum(d[y], r + 1)
            d[y, 1:] = np.minimum(d[y, 1:], r[:-1] + 1.414)
            d[y, :-1] = np.minimum(d[y, :-1], r[1:] + 1.414)
        a = np.arange(w)
        d[y] = np.minimum.accumulate(d[y] - a) + a
    for y in range(h - 1, -1, -1):
        if y < h - 1:
            r = d[y + 1]
            d[y] = np.minimum(d[y], r + 1)
            d[y, 1:] = np.minimum(d[y, 1:], r[:-1] + 1.414)
            d[y, :-1] = np.minimum(d[y, :-1], r[1:] + 1.414)
        a = np.arange(w)
        d[y] = (np.minimum.accumulate(d[y][::-1] - a) + a)[::-1]
    return d


sd = (edt(lm) - edt(~lm)) * C / SS
sdc = np.asarray(Image.fromarray(sd).resize((W, H), Image.BOX))
gx = x0 + np.arange(W) * C
gz = z0 + np.arange(H) * C
GX, GZ = np.meshgrid(gx, gz)
E = elev(LON0 + GX / KX, LAT0 - GZ / KZ)
Hh = np.where(
    sdc > 0,
    np.minimum(
        np.maximum(E, 2.0) / VS + 0.55, 0.25 + sdc * 0.75 + np.maximum(E, 0) / VS * np.clip(sdc / 3, 0, 1)
    ),
    np.maximum(sdc * 0.45, -6),
)
Hh = np.where(sdc > 0, np.maximum(Hh, np.minimum(sdc * 0.4, 0.6)), Hh)
print('max h', Hh.max(), 'u')
# ---- land cover : 0 도시 1 숲 2 공원/풀 3 농지 4 모래 5 공업 6 부산 밖
G = collections.defaultdict(list)
for e in L('green'):
    t = e.get('tags', {})
    k = {'forest': 1, 'wood': 1, 'park': 2, 'grass': 2, 'farmland': 3, 'beach': 4, 'industrial': 5}.get(
        t.get('landuse')
        if t.get('landuse') in ('forest', 'grass', 'farmland', 'industrial')
        else t.get('natural') if t.get('natural') in ('wood', 'beach') else t.get('leisure')
    )
    if k is not None:
        for g in ring(e):
            G[k].append(g)
lc = np.zeros((H, W), np.uint8)
for k in (5, 3, 2, 1, 4):
    g = unary_union(G[k]).buffer(1.2 if k == 4 else 0)
    lc[cov(g) > (0.25 if k == 4 else 0.5)] = k
slope = np.hypot(*np.gradient(E, C * M))
lc[(lc == 0) & ((slope > 0.27) | (E > 150))] = 1
adm = {}
for e in L('admin'):
    for g in ring(e):
        adm[e['tags']['name']] = g
GU = [
    '중구',
    '서구',
    '동구',
    '영도구',
    '부산진구',
    '동래구',
    '남구',
    '북구',
    '해운대구',
    '사하구',
    '금정구',
    '강서구',
    '연제구',
    '수영구',
    '사상구',
    '기장군',
]
bus = unary_union([adm[k] for k in GU if k in adm])
print('gu', [k for k in GU if k in adm])
ins = cov(bus.buffer(3))
gid = np.zeros((H, W), np.uint8)
for i, k in enumerate(GU):
    if k in adm:
        gid[cov(adm[k]) > 0.5] = i + 1
out = ins < 0.5


# ---- roads
def simp(l, t):
    return LineString(l).simplify(t)


def hs(x, z):
    fx = np.clip((x - x0) / C, 0, W - 1.001)
    fz = np.clip((z - z0) / C, 0, H - 1.001)
    i = int(fx)
    j = int(fz)
    a = fx - i
    b = fz - j
    return (Hh[j, i] * (1 - a) + Hh[j, i + 1] * a) * (1 - b) + (
        Hh[j + 1, i] * (1 - a) + Hh[j + 1, i + 1] * a
    ) * b


R = []
WID = {'motorway': 2.0, 'trunk': 1.9, 'primary': 1.7, 'secondary': 1.35, 'tertiary': 1.0}
bbi = box(x0, z0, x1, z1)
for e in L('roads'):
    t = e['tags']
    if len(e.get('geometry', [])) < 2 or t.get('tunnel') in ('yes', 'building_passage'):
        continue
    l = simp([P(p['lon'], p['lat']) for p in e['geometry']], 0.18).intersection(bbi)
    for q in (
        [l]
        if l.geom_type == 'LineString'
        else [g for g in getattr(l, 'geoms', []) if g.geom_type == 'LineString']
    ):
        if q.is_empty or q.length < 0.4:
            continue
        R.append(
            (
                t['highway'],
                1 if t.get('bridge') and t.get('bridge') != 'no' else 0,
                t.get('name', ''),
                [(round(a, 2), round(b, 2)) for a, b in q.coords],
            )
        )
print('roads', len(R), 'pts', sum(len(r[3]) for r in R))
np.savez('data/world.npz', Hh=Hh, lc=lc, gid=gid, out=out, sd=sdc, meta=np.array([x0, z0, C, W, H]))
json.dump(dict(roads=R), open('data/roads_w.json', 'w'), ensure_ascii=False)
import pickle

pickle.dump(
    dict(adm={k: adm[k] for k in GU if k in adm}, land=land, wat=wat, bus=bus), open('data/geo.pkl', 'wb')
)
# 미리보기
pal = np.array(
    [
        [214, 208, 196],
        [86, 128, 84],
        [150, 184, 120],
        [196, 190, 120],
        [238, 220, 170],
        [190, 190, 196],
        [120, 150, 110],
    ],
    np.uint8,
)
img = pal[lc]
img[out & (sdc > 0)] = (img[out & (sdc > 0)] * 0.6 + 60).astype(np.uint8)
img[sdc <= 0] = [92, 150, 190]
sh = np.clip(1 + (np.gradient(Hh)[1] + np.gradient(Hh)[0]) * 0.09, 0.6, 1.35)[..., None]
img = np.clip(img * sh, 0, 255).astype(np.uint8)
im = Image.fromarray(img).resize((W * 2, H * 2))
d = ImageDraw.Draw(im)
for k, b, nm, l in R:
    if k in ('motorway', 'trunk', 'primary'):
        d.line(
            [((x - x0) / C * 2, (y - z0) / C * 2) for x, y in l],
            fill=(250, 250, 250) if not b else (240, 120, 60),
            width=1,
        )
im.save('data/preview.png')
print(im.size)
