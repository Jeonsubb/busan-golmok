# 영상 배경음악을 뽑는다. src/music.js의 가락과 악기 식을 그대로 옮겨 숫자로 계산하고, 마디마다 세기(BARS)와 가락(LAPS)만 장면에 맞춘다
# python3 tools/mus.py <나올 파일.pcm>   48kHz 16비트 스테레오. 마디 하나가 2.727초이고 가락은 여덟 마디마다 처음으로 돌아온다
import re
import sys
import numpy as np

SR = 48000
E8 = 60 / 88 / 2
SW = 0.09
# 2분 31초 판: 첫 화면, 동네 일(16마디), 밤 풍경(40마디)에 맞춰 세기를 바꾼다. 마지막 화음은 END초에 울린다
BARS = (
    [0.95] * 12
    + [0.35, 0.35, 0.5, 0.65]
    + [1] * 7
    + [0.35, 0.35]
    + [0.5] * 5
    + [0.65] * 7
    + [0.7] * 3
    + [1] * 8
)
LAPS = [0] * 8 + [1] * 8 + [0] * 8 + [2] * 8 + [1] * 8 + [0] * 8
STEPS = 381
END = 130.15
DUR = 136.5
R = np.random.default_rng(8)
M = open(__file__.rsplit('/', 2)[0] + '/src/music.js', encoding='utf8').read()


def arr(n):  # music.js에 적힌 가락 표를 그대로 읽는다
    s = re.search(r'const ' + n + r'\s*=\s*(\[\s*\[.*?\],?\s*\])', M, re.S).group(1)
    return eval(s)


CH = [(b, g.split(' ')) for b, g in arr('CH')]
M1, M2, BL = arr('M1'), arr('M2'), arr('BL')
S = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}


def hz(s):
    m = re.match(r'([A-G]b?)(\d)$', s)
    return 440 * 2 ** ((S[m[1]] + (int(m[2]) + 1) * 12 - 69) / 12)


def coef(kind, f, q):
    w = 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w)
    if kind == 'lp':
        a = s / (2 * 10 ** (q / 20))
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    else:
        a = s / (2 * q)
        b = [a, 0, -a]
    return b, [1 + a, -2 * c, 1 - a]


def filt(x, *k):
    b, a = coef(*k)
    n = 1 << int(np.ceil(np.log2(len(x) + 4096)))
    z = np.exp(-2j * np.pi * np.arange(n // 2 + 1) / n)
    return np.fft.irfft(
        np.fft.rfft(x, n) * (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z), n
    )[: len(x)]


N = int(DUR * SR)
O = np.zeros(N + SR * 4)
D = np.zeros(N + SR * 4)


def put(x, t, v, dst=None):
    dst = O if dst is None else dst
    i = int(round(max(0, t) * SR))
    m = min(len(x), len(dst) - i)
    dst[i : i + m] += x[:m] * v if m > 0 else 0


# 튕긴 줄 소리(카플러스-스트롱)
B = {}


def pluck(s):
    if s in B:
        return B[s]
    f = hz(s)
    P = SR / f - 0.5
    n = int(P)
    fr = P - n
    L = int(SR * 2.6)
    c = 0.14 * n
    q = 0
    r = np.zeros(n + 1)
    for i in range(n + 1):
        q += ((R.random() * 2 - 1) - q) * 0.3
        r[i] = (i / c if i < c else (n - i) / (n - c)) + q * 0.6
    r -= r.mean()
    d = np.zeros(L + n + 4)
    o = 2
    d[o : o + n + 1] = r
    k = 0.001 ** (1 / (f * (3.4 if f < 150 else 2.5)))
    i = n + 1
    while i < L:
        j = np.arange(i, min(L, i + n)) + o
        x = (1 - fr) * d[j - n] + fr * d[j - n - 1]
        y = (1 - fr) * d[j - n - 1] + fr * d[j - n - 2]
        d[j] = k * 0.5 * (x + y)
        i += n
    d = d[o : o + L]
    u = np.arange(L)
    B[s] = d * 0.9 / np.abs(d).max() * np.minimum(np.minimum(1, u / 60), (L - u) / 3000)
    return B[s]


def env(d, v, atk, end=4e-4):
    t = np.arange(int((d + 0.05) * SR)) / SR
    return np.where(t < atk, v * t / atk, v * (end / v) ** np.clip((t - atk) / (d - atk), 0, 1))


def sine(f, t, d, v, tri=0, atk=0.004, dst=None, end=4e-4):
    e = env(d, v, atk, end)
    p = 2 * np.pi * f * np.arange(len(e)) / SR
    w = (
        8 / np.pi**2 * sum((-1) ** i * np.sin((2 * i + 1) * p) / (2 * i + 1) ** 2 for i in range(9))
        if tri
        else np.sin(p)
    )
    put(w * e, t, 1, dst)


def bell(s, t, v):
    f = hz(s)
    sine(f, t, 1.5, v)
    sine(f * 3, t, 0.35, v * 0.22)
    sine(f * 5.4, t, 0.12, v * 0.1)


H = [0, 1, 0.42, 0.36, 0.16, 0.13, 0.05, 0.05, 0.02]
_p = np.linspace(0, 2 * np.pi, 4096, endpoint=False)
NR = 1 / np.abs(sum(h * np.sin(k * _p) for k, h in enumerate(H))).max()


def mel(s, t, d, v):
    n = int((d + 0.08) * SR)
    u = np.arange(n) / SR
    lg = np.minimum(5, 5 * u / min(d, 0.45))
    p = 2 * np.pi * np.cumsum(hz(s) * 2 ** (lg * np.sin(2 * np.pi * 5.1 * u) / 1200)) / SR
    w = filt(NR * sum(h * np.sin(k * p) for k, h in enumerate(H) if h), 'lp', 2400, 1)
    h0 = max(0.06, d - 0.09)
    put(w * np.interp(u, [0, 0.05, h0, d + 0.03], [0, v, v, 0]), t, 1)


NZ = R.random(SR * 2) * 2 - 1


def hiss(t, d, f, v, q):
    n = int((d + 0.02) * SR)
    a = int(R.random() * 0.6 * SR)
    u = np.arange(n) / SR
    e = np.where(u < 0.008, v * u / 0.008, v * (4e-4 / v) ** np.clip((u - 0.008) / (d - 0.008), 0, 1))
    put(filt(NZ[a : a + n], 'bp', f, q) * e, t, 1)


# 8분음표 하나씩
for i in range(STEPS):
    k = i % 64
    b, g = CH[k >> 2]
    e = k % 4
    L = BARS[i >> 3]
    lap = LAPS[i >> 3]
    odd = i % 2
    T = 0.15 + i * E8 + (SW * E8 if odd else 0) + R.random() * 0.008
    q = 0.8 + R.random() * 0.2
    G = 0.36 * q
    if k % 8 == 0:
        put(pluck(b.replace('2', '3')), T, G * 0.75)
    if e == 1:
        put(pluck(g[1]), T, G * 0.6)
    if e == 2:
        put(pluck(g[0]), T, G * 0.62)
        put(pluck(g[2]), T + 0.012, G * 0.7)
    if e == 3:
        put(pluck(g[2 if lap % 2 else 1]), T, G * 0.5)
    if k % 8 == 4:
        put(pluck(g[0]), T, G * 0.6)
    if L > 0.12:
        f = hz(b)
        if e == 0:
            sine(f, T, 0.6, 0.17, 0, 0.014)
            sine(f * 2, T, 0.55, 0.1, 1, 0.012)
        if k % 8 == 3:
            sine((f * 3 if f * 1.5 < 60 else f * 1.5) if f * 3 > 150 else f * 3, T, 0.3, 0.075, 1, 0.012)
    if L > 0.3:
        hiss(T, 0.07 if odd else 0.045, 6200, 0.05 if odd else 0.026, 1.2)
    if L > 0.45 and k % 8 == 2:
        hiss(T, 0.16, 1900, 0.05, 0.6)
    if L > 0.6:
        for x in BL:
            if x[0] == k:
                bell(x[1], T, (0.06 if lap == 2 else 0.045) * q)
    if L > 0.8 and lap != 2:
        for x in (M2 if lap == 1 else M1):
            if x[0] == k:
                mel(x[2], T, x[1] * E8 * 0.96, 0.075)
    if L >= 1 and k % 8 in (0, 3):
        sine(82, T, 0.16, 0.17)
# 마지막 화음: 천천히 긁어 올린 기타와 종소리. 울림을 거치지 않고 바로 나간다
for i, n in enumerate(['F2', 'C3', 'F3', 'A3', 'C4', 'E4', 'G4']):
    put(pluck(n), END + i * 0.028, (0.42 - 0.02 * i) * 0.62, D)
for n, d in [('A4', 0), ('C5', 0.08), ('F5', 0.16), ('A5', 0.26), ('C6', 0.4)]:
    for k, v, l in ((1, 0.05, 3.4), (3, 0.011, 0.8), (5.4, 0.005, 0.25)):
        sine(hz(n) * k, END + d, l, v * 0.62, 0, 0.005, D, 3e-4)
O = O[:N]
D = D[:N]
O = filt(O * 0.9 * (1 - np.exp(-np.arange(N) / SR / 0.5)), 'lp', 6200, 1)
# 좁은 골목에서 울리는 만큼만 잔향
L = int(SR * 1.5)
u = (1 - np.arange(L) / L) ** 3.2
IR = []
for c in range(2):
    w = R.random(L) * 2 - 1
    q = np.empty(L)
    a = 0.0
    for i in range(L):
        a += (w[i] - a) * 0.5
        q[i] = a
    IR.append(q * u)
sc = 0.00125 * 44100 / SR / np.sqrt(np.mean([np.mean(x**2) for x in IR]))
n = 1 << int(np.ceil(np.log2(N + L)))
F = np.fft.rfft(O, n)
X = np.stack([O + D + 0.3 * np.fft.irfft(F * np.fft.rfft(x * sc, n), n)[:N] for x in IR], 1) * 0.7 * 0.6
print('길이 %.1f초 최대 %.3f' % (N / SR, np.abs(X).max()))
(np.clip(X, -1, 1) * 32767).astype('<i2').tofile(sys.argv[1])
