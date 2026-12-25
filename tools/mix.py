# 편집표(CUT)대로 프레임 목록과 소리를 묶는다. python3 tools/mix.py <작업 폴더> [재기만 하려면 m]
import sys
import json
import os
import numpy as np

D = sys.argv[1]
SR = 48000
FPS = 30
BAR = 4 * 60 / 88
BEAT = FPS * 60 / 88
VF = 'vf12'
# [장면, 앞에서 버릴 프레임, 길이(박)]. 음악이 88BPM이라 한 박이 20.45프레임이다. 여덟 마디(32박)마다 가락이 처음으로 돌아온다
B = [
    ['a1', 0, 4],
    ['a2', 0, 4],
    ['a2b', 6, 4],
    ['a3', 2, 6],
    ['a4', 0, 4],
    ['l_527', 2, 1],
    ['l_1422', 2, 1],
    ['l_365', 2, 1],
    ['l_421', 2, 1],
    ['l_402', 2, 1],
    ['l_1310', 2, 1],
    ['l_348', 2, 1],
    ['l_813', 2, 1],
    ['l_n', 4, 4],
    ['i0', 4, 4],
    ['a5', 0, 4],
    ['w_gamcheon', 1, 2],
    ['w_gijang', 1, 2],
    ['w_dongnae', 1, 2],
    ['w_gupo', 1, 2],
    ['b1', 0, 6],
    ['jg', 4, 2],
    ['j_jeonpo', 0, 6],
    ['j_gijang', 1, 2],
    ['j_dongnae', 1, 2],
    ['j_sasipgyedan', 1, 2],
    ['j_bupyeong', 1, 2],
    ['j_ibagu', 1, 2],
    ['j_haeridan', 1, 2],
    ['j_mangmi', 1, 2],
    ['j_gamcheon', 1, 2],
    ['j_huinnyeoul', 1, 2],
    ['j_pnu', 1, 2],
    ['j_gupo', 0, 4],
    ['wg', 6, 4],
    ['c1', 12, 3],
    ['c2', 30, 3],
    ['c3', 0, 2],
    ['d1', 2, 3],
    ['d2', 26, 3],
    ['d3', 4, 2],
    ['e1', 36, 4],
    ['e2', 0, 2],
    ['f1', 17, 2],
    ['f2', 0, 2],
    ['g1', 0, 4],
    ['j1', 0, 4],
    ['sg', 2, 8],
    ['ev1', 0, 5],
    ['ev2', 3, 1],
    ['ev2b', 3, 1],
    ['ev2c', 3, 1],
    ['ph', 3, 4],
    ['la_en', 4, 2],
    ['la_ja', 4, 2],
    ['la_zht', 4, 2],
    ['la_zhs', 4, 2],
    ['h1', 0, 6],
    ['h2', 12, 6],
    ['h3', 0, 3],
    ['n_huinnyeoul', 2, 2],
    ['n_dongnae', 2, 2],
    ['n_gijang', 2, 2],
    ['n_gamcheon', 2, 2],
    ['n_ibagu', 2, 2],
    ['n_pnu', 4, 2],
    ['i1', 8, 3],
    ['r1', 0, 6.69],
    ['k1', 0, 318 / BEAT],
    ['k2', 0, 306 / BEAT],
]
CUT = []
p = 0.0
for k, s, b in B:
    CUT.append([k, s, round((p + b) * BEAT) - round(p * BEAT), 1])
    p += b
if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[2] == 'l':
    print(json.dumps(CUT))
    sys.exit()
# 장면마다 어느 녹음의 몇 초에서 시작하는지. {장면:[녹음 파일, 초]}
V = json.load(open(D + '/v12.json'))
PCM = {}


def rd(f):
    return np.fromfile(D + '/' + f, dtype='<i2').reshape(-1, 2).astype(np.float32) / 32768


def src(k):
    f, v = V[{'ph': 'a3', 'sg': 's1'}.get(k, k)]
    if f not in PCM:
        PCM[f] = rd(f)
    return PCM[f], v + (1.2 if k == 'ph' else 0)


def kw(x):  # BS.1770 K 가중
    n = len(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    z = np.exp(-2j * np.pi * f / SR)
    H = (
        (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z * z)
        / (1 - 1.69065929318241 * z + 0.73248077421585 * z * z)
        * (1 - 2 * z + z * z)
        / (1 - 1.99004745483398 * z + 0.99007225036621 * z * z)
    )
    return np.fft.irfft(np.fft.rfft(x, axis=0) * H[:, None], n, axis=0)


def lufs(x):
    p = (kw(x) ** 2).sum(1)
    w = int(0.4 * SR)
    h = int(0.1 * SR)
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(0, max(1, len(p) - w), h)
    b = (c[np.minimum(i + w, len(p))] - c[i]) / w
    b = b[b > 10 ** ((-70 + 0.691) / 10)]
    if not len(b):
        return -99
    g = b[b > b.mean() * 0.1]
    return float(-0.691 + 10 * np.log10(g.mean()))


N = sum(c[2] for c in CUT)
T = N / FPS
n = int(round(T * SR))
at = {}
p = 0
for k, s, c, _ in CUT:
    at[k] = p
    p += c
if len(sys.argv) > 2:
    print('길이', N, T)
    for k, s, c, g in CUT:
        a, v = src(k)
        i = int((v + s / FPS) * SR)
        x = a[i : i + int(c / FPS * SR)]
        print(
            k, at[k], '%.2f마디' % (at[k] / FPS / BAR), 'LUFS %.1f' % lufs(x), '최대 %.3f' % np.abs(x).max()
        )
    for f in ('mA6.pcm', 'mB.pcm'):
        m = rd(f)
        print(
            f,
            '%.1f' % lufs(m),
            [
                round(lufs(m[int(b * BAR * SR) : int((b + 1) * BAR * SR)]), 1)
                for b in range(int(len(m) / SR / BAR))
            ],
        )
if len(sys.argv) > 2:
    sys.exit()
db = lambda v: 10 ** (v / 20)
# 장면마다 효과음을 얼마나 올릴지(dB)
G = dict(
    a2=2,
    a2b=2.5,
    a3=-2,
    a4=1,
    a5=1,
    l_527=-1,
    l_1422=2,
    l_365=1,
    l_421=1.5,
    l_348=3,
    l_402=-3,
    l_813=-1,
    l_n=4.5,
    i0=0,
    w_gamcheon=3,
    w_gijang=3,
    w_dongnae=3,
    w_gupo=3,
    b1=4,
    jg=3,
    j_jeonpo=5,
    j_gijang=1.5,
    j_dongnae=-1.5,
    j_sasipgyedan=0,
    j_bupyeong=5,
    j_ibagu=4,
    j_haeridan=6,
    j_mangmi=6,
    j_gamcheon=6,
    j_huinnyeoul=-2,
    j_pnu=-3.5,
    j_gupo=-1,
    wg=3,
    c1=3,
    c2=3,
    c3=3,
    d1=3,
    d2=3,
    d3=3,
    e1=1,
    e2=2,
    f1=3,
    f2=2,
    g1=2.5,
    j1=-0.5,
    la_en=2,
    la_ja=2,
    la_zht=2,
    la_zhs=2,
    ph=-6,
    sg=3,
    ev1=3,
    ev2=2,
    ev2b=2,
    ev2c=2,
    h1=0.5,
    h2=-4,
    h3=-5,
    n_huinnyeoul=-6,
    n_dongnae=-3,
    n_gijang=-3.5,
    n_gamcheon=-2.5,
    n_ibagu=0,
    n_pnu=-7,
    i1=2,
    r1=2.5,
    k1=3,
    k2=-1.5,
)
S = np.zeros((n + SR, 2), np.float32)


def put(x, t, g, fi, fo):
    x = x.copy()
    a = int(fi * SR)
    b = int(fo * SR)
    x[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None] ** 2
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2
    i = int(round(t * SR))
    m = min(len(x), len(S) - i)
    S[i : i + m] += x[:m] * g


x, v = src('a3')
i = int((v + 0.6) * SR)
put(x[i : i + int(3.2 * SR)], 0, db(-7), 0.8, 0.5)  # 첫 화면에는 바닷소리만 얕게
for k, s, c, _ in CUT:
    if k == 'a1':
        continue
    a, v = src(k)
    mt = k[:2] == 'n_'
    lm = k[:2] == 'l_' and k != 'l_n'
    tail = 0.16 if mt else 0.55 if lm else 0.1
    i = int((v + s / FPS) * SR)
    x = a[i : i + int((c / FPS + tail) * SR)]
    put(x, at[k] / FPS, db(G.get(k, 0)), 0.05 if mt else 0.02, tail + (0.06 if mt else -0.05 if lm else 0.02))
M = np.zeros((n + SR, 2), np.float32)
O = int(0.15 * SR)
a = rd('mA6.pcm')[O:]
M[: min(len(a), len(M))] += a[: len(M)]
b = rd('mB.pcm')[O:]
i = int(at['k2'] / FPS * SR)
m = min(len(b), len(M) - i)
M[i : i + m] += b[:m] * db(0.6)
# 밤 풍경 넘길 때는 음악을 살짝 앞세우고, 소리가 큰 장면에서는 조금 비켜 준다
e = np.ones(len(M), np.float32)


def duck(k0, k1, g, r=0.25):
    i, j = int(at[k0] / FPS * SR), int((at[k1] / FPS) * SR)
    w = int(r * SR)
    e[i:j] *= g
    q = np.linspace(1, g, w)
    e[max(0, i - w) : i] *= q[-min(w, i) :]
    e[j : j + w] *= q[::-1][: len(e[j : j + w])]


duck('e1', 'e2', db(-1.5))
duck('f1', 'f2', db(-1))
duck('j1', 'sg', db(-1))
duck('j_sasipgyedan', 'j_bupyeong', db(-4), 0.12)
duck('j_pnu', 'j_gupo', db(-11), 0.1)
X = (S * db(13.5) + M * e[:, None] * db(12))[:n]
g = db(-15.2 - lufs(X))
X *= g
# 앞을 미리 보는 리미터
B = 48
th = db(-1.3)
pk = np.abs(X).max(1)
k = len(pk) // B + 1
pk = np.pad(pk, (0, k * B - len(pk))).reshape(k, B).max(1)
w = np.minimum(1, th / np.maximum(pk, 1e-9))
L = 8
w = np.array([w[i : i + L + 1].min() for i in range(k)])
r = np.empty(k)
c = 1.0
rel = 1 - np.exp(-B / SR / 0.14)
att = 1 - np.exp(-B / SR / 0.0016)
for i in range(k):
    c += (w[i] - c) * (att if w[i] < c else rel)
    r[i] = c
X *= np.interp(np.arange(n), np.arange(k) * B, r)[:, None]
f = int(20 / FPS * SR)
X[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.4
X = np.clip(X, -0.98, 0.98)
print(
    '전체 LUFS %.1f 최대 %.2f dBFS 리미터 최소 %.1f dB'
    % (lufs(X), 20 * np.log10(np.abs(X).max()), 20 * np.log10(r.min()))
)
for k, s, c, _ in CUT:
    i = int(at[k] / FPS * SR)
    j = i + int(c / FPS * SR)
    q = min(j, n)
    print(
        k,
        '%.1f' % lufs(X[i:q]),
        '효과 %.1f' % lufs(S[i:q] * db(13.5) * g),
        '음악 %.1f' % lufs(M[i:q] * db(12) * g),
        end=' | ',
    )
print()
(X * 32767).astype('<i2').tofile(D + '/enc/a.pcm')
F = []
for k, s, c, _ in CUT:
    for i in range(c):
        q = s + i
        while q > 0 and not os.path.exists(f'{D}/{VF}/{k}_{q:04d}.jpg'):
            q -= 1
        F.append(f'{VF}/{k}_{q:04d}.jpg')
json.dump(F, open(D + '/enc/fl.json', 'w'))
print(len(F), F[0], F[-1], '%.2f초' % T)
