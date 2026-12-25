# 명소 둘레 손보기. build_city.py 다음에 한 번 돌린다: python3 tools/fix_city.py
# 찻길이 뚫고 지나가던 명소를 실제 자리 쪽으로 옮기고, 그 자리에 있던 집·나무·길 토막을 비우고 땅을 고른다
import json
import math
import base64
import sys
import numpy as np

F = 'public/data/city.json'
D = json.load(open(F))
m = D['meta']
b = lambda k, t: np.frombuffer(base64.b64decode(D[k]), dtype=t).copy()
e = lambda a: base64.b64encode(a.tobytes()).decode()
# 자리 [x, z, 정면 방향, 반지름]. 정면은 +z를 rot만큼 돌린 쪽
LM = {
    'busanstation': (-10.46, 265.84, 1.16 + math.pi, 8),
    'cinema': (299.9, 16.4, -1.0, 5),
    'dadaepo': (-290.4, 566.4, 0, 5),
}
# 비울 네모 [명소, 왼쪽, 오른쪽, 뒤, 앞]
CL = [
    ('busanstation', -8.6, 8.6, -4.6, 7.2),
    ('cinema', -6.4, 7.4, -3.6, 3.4),
    ('dadaepo', -3.6, 3.6, -3.6, 3.6),
]
# 땅을 고를 네모와 높이(cm)
FL = [('busanstation', -12, 12, -6, 14.5, 135)]
for l in D['lm']:
    if l['id'] in LM:
        l['x'], l['z'], l['rot'], l['r'] = (round(v, 4) for v in LM[l['id']])


def loc(id, x, z):
    X, Z, r, _ = LM[id]
    dx, dz = x - X, z - Z
    c, s = math.cos(r), math.sin(r)
    return dx * c - dz * s, dx * s + dz * c


def hit(x, z, pad=0):
    for id, a, c, d, f in CL:
        u, w = loc(id, x, z)
        if a - pad < u < c + pad and d - pad < w < f + pad:
            return True
    return False


xz = b('bxz', '<i2').reshape(-1, 2)
mt = b('bmeta', 'u1').reshape(-1, 6)
k = np.array([not hit(p[0] / 20, p[1] / 20, 0.7) for p in xz])
print('집', len(xz), '→', k.sum())
D['bxz'] = e(xz[k])
D['bmeta'] = e(mt[k])
tx = b('txz', '<i2').reshape(-1, 2)
tk = b('tk', 'u1').reshape(-1, 2)
k = np.array([not hit(p[0] / 20, p[1] / 20, 0.3) for p in tx])
print('나무', len(tx), '→', k.sum())
D['txz'] = e(tx[k])
D['tk'] = e(tk[k])


def drop(r):
    c, br, n, f = r
    s = 3 if br else 2
    return c == 0 and not br and any(hit(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), s))


R = [r for r in D['roads'] if not drop(r)]
print('길', len(D['roads']), '→', len(R), [r[2] for r in D['roads'] if drop(r)])
D['roads'] = R
h = b('h', '<i2').reshape(m['H'], m['W'])
n = 0
for id, a, c, d, f, v in FL:
    X, Z = LM[id][:2]
    for j in range(int((Z - 20 - m['z0']) / m['C']), int((Z + 20 - m['z0']) / m['C']) + 1):
        for i in range(int((X - 20 - m['x0']) / m['C']), int((X + 20 - m['x0']) / m['C']) + 1):
            u, w = loc(id, m['x0'] + i * m['C'], m['z0'] + j * m['C'])
            if a < u < c and d < w < f:
                h[j, i] = v
                n += 1
D['h'] = e(h)
print('고른 땅', n, '칸')


# 역 광장 자리를 옮기면서 비어 버린 큰길 건너편에 집을 채운다. 큰길을 따라 줄을 맞추고, 산이 보이게 높이는 낮게 둔다
def T(x, z):
    fx = (x - m['x0']) / m['C']
    fz = (z - m['z0']) / m['C']
    i = int(fx)
    j = int(fz)
    a = fx - i
    c = fz - j
    return (
        float(
            (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - c)
            + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * c
        )
        / 100
    )


SEG = []
X0, Z0 = LM['busanstation'][:2]
for c, br, nm, f in D['roads']:
    s = 3 if br else 2
    P = [(f[i] / 10, f[i + s - 1] / 10) for i in range(0, len(f), s)]
    for a, q in zip(P, P[1:]):
        if min(abs(a[0] - X0), abs(q[0] - X0)) < 70 and min(abs(a[1] - Z0), abs(q[1] - Z0)) < 70:
            SEG.append((a, q, [0.55, 0.7, 0.9, 1, 1.1][c]))


def dseg(x, z, a, q):
    dx = q[0] - a[0]
    dz = q[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)


bx = b('bxz', '<i2').reshape(-1, 2) / 20.0
bm = b('bmeta', 'u1').reshape(-1, 6)
nb = [
    (x, z, math.hypot(w, d) / 100)
    for (x, z), (r, t, hh, w, d, c) in zip(bx, bm)
    if abs(x - X0) < 60 and abs(z - Z0) < 60
]
keep = [(s['x'], s['z'], 2.6) for s in D['spots']] + [(a['x'], a['z'], 5) for a in D['alleys']]
rot = LM['busanstation'][2]
cs, sn = math.cos(rot), math.sin(rot)
rng = np.random.default_rng(26)
add = []
for row in range(44):
    u = -30.0
    while u < 30:
        w, d = rng.uniform(1.6, 2.7), rng.uniform(1.5, 2.1)
        v = 12.9 + row * 0.5
        cx = u + w / 2
        x = X0 + cx * cs + v * sn
        z = Z0 - cx * sn + v * cs
        r = math.hypot(w, d) / 2
        ok = (
            T(x, z) > 0.6
            and all(dseg(x, z, a, q) > hw + (d + w) / 4 + 0.5 for a, q, hw in SEG)
            and all(
                dseg(x + i * w / 2 * cs + j * d / 2 * sn, z - i * w / 2 * sn + j * d / 2 * cs, a, q)
                > hw + 0.4
                for i in (-1, 1)
                for j in (-1, 1)
                for a, q, hw in SEG
            )
            and all(math.hypot(x - a, z - c) > r * 0.9 + q for a, c, q in nb)
            and all(math.hypot(x - a, z - c) > r + q for a, c, q in keep)
        )
        if ok:
            t = 1 if rng.random() < 0.72 else 0
            hh = rng.uniform(2.1, 3.6) if t else rng.uniform(1.3, 2.1)
            hh *= 1 + min(1.1, max(0, abs(cx) - 9) / 16)
            nb.append((x, z, r * 0.86))
            add.append((x, z, rot % math.pi, t, min(hh, 8), w, d, rng.integers(0, 255)))
            u += w + 0.35
        else:
            u += 0.5
print('채운 집', len(add))
# 큰길 건너편 가로수
tr = []
for i in range(-13, 14):
    cx = i * 2.1
    x = X0 + cx * cs + 12.4 * sn
    z = Z0 - cx * sn + 12.4 * cs
    if (
        abs(cx) > 2.6
        and T(x, z) > 0.6
        and all(dseg(x, z, a, q) > hw + 0.25 for a, q, hw in SEG)
        and all(math.hypot(x - a, z - c) > q + 0.25 for a, c, q in nb)
        and all(math.hypot(x - a, z - c) > 1.3 for a, c, q in keep)
    ):
        tr.append((x, z, 2, int(rng.integers(0, 255))))
print('가로수', len(tr))
if tr:
    Q = np.array(tr, float)
    D['txz'] = e(np.concatenate([b('txz', '<i2').reshape(-1, 2), np.round(Q[:, :2] * 20).astype('<i2')]))
    D['tk'] = e(np.concatenate([b('tk', 'u1').reshape(-1, 2), Q[:, 2:].astype('u1')]))
if add:
    B = np.array(add, float)
    D['bxz'] = e(np.concatenate([b('bxz', '<i2').reshape(-1, 2), np.round(B[:, :2] * 20).astype('<i2')]))
    D['bmeta'] = e(
        np.concatenate(
            [
                bm,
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
                ).astype('u1'),
            ]
        )
    )
# 골목마다 걸린 간판 수
for a in D['alleys']:
    a['m'] = len(json.load(open(F.replace('city.json', 'alley/%s.json' % a['id'])))['s'])
json.dump(D, open(F, 'w'), ensure_ascii=False, separators=(',', ':'))
