# 폰 화면을 한 장면으로 붙인다. python3 tools/phones.py <프레임 폴더> <단디체 ttf> [안내판 그림]
# 안내판 그림을 주면 안내판과 폰 한 대(s1 → sg), 안 주면 폰 세 대(세로 m1 m2, 가로 m3 → ph)
import sys
import os
import glob
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter

D, F = sys.argv[1:3]
W, H = 1920, 1080
PW, PH = 396, 857
GAP = 64
R = 44
B = 9
CAP = '설치 없이 폰 브라우저에서. 세로로도, 가로로도'
X0 = (W - PW * 2 - PH - GAP * 2) // 2
Y = 152
SL = [(X0, Y, PW, PH), (X0 + PW + GAP, Y, PW, PH), (X0 + (PW + GAP) * 2, Y + (PH - PW) // 2, PH, PW)]


def rr(w, h, r, s=4):
    m = Image.new('L', (w * s, h * s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * s - 1, h * s - 1), r * s, fill=255)
    return m.resize((w, h), Image.LANCZOS)


SM = rr(PW, PH, R)
BM = rr(PW + B * 2, PH + B * 2, R + B)
MK = lambda w, h: SM if w < h else SM.transpose(Image.ROTATE_90)
BK = lambda w, h: BM if w < h else BM.transpose(Image.ROTATE_90)


def base():
    im = Image.new('RGB', (W, H), (236, 229, 214))
    sh = Image.new('L', (W, H), 0)
    for x, y, w, h in SL:
        sh.paste(BK(w, h).point(lambda v: v * 70 // 255), (x - B, y - B + 16))
    im.paste((60, 52, 44), (0, 0), sh.filter(ImageFilter.GaussianBlur(26)))
    for x, y, w, h in SL:
        im.paste((19, 33, 44), (x - B, y - B), BK(w, h))
    return im


def pill(CAP=CAP):
    f = ImageFont.truetype(F, 38)
    x = ImageDraw.Draw(Image.new('L', (9, 9)))
    l, t, r, b = x.textbbox((0, 0), CAP, font=f)
    w = int(r - l + 78)
    h = 85
    im = Image.new('RGBA', (w + 120, h + 120), (0, 0, 0, 0))
    m = rr(w, h, h // 2)
    s = Image.new('L', im.size, 0)
    s.paste(m.point(lambda v: v * 56 // 255), (60, 72))
    im.paste((10, 22, 32), (0, 0), s.filter(ImageFilter.GaussianBlur(20)))
    im2 = Image.new('RGBA', im.size, (0, 0, 0, 0))
    im2.paste((255, 255, 255, 255), (60, 60), m)
    im = Image.alpha_composite(im, im2)
    ImageDraw.Draw(im).text((60 + w / 2, 60 + h / 2), CAP, font=f, fill=(19, 33, 44, 255), anchor='mm')
    return im


def one(i, N=88):
    im = BASE.copy()
    for k, (x, y, w, h) in enumerate(SL):
        im.paste(
            Image.open(f'{D}/m{k+1}_{i:04d}.jpg').convert('RGB').resize((w, h), Image.LANCZOS),
            (x, y),
            MK(w, h),
        )
    a = max(0, min(1, i / 8, (N - 1 - i) / 8))
    c = PILL.copy()
    c.putalpha(c.getchannel('A').point(lambda v: int(v * a)))
    im.paste(c, ((W - c.width) // 2, 36 - 60), c)
    im.save(f'{D}/ph_{i:04d}.jpg', quality=93, subsampling=0)
    return i


def two(P):
    pw = round(PH * P.width / P.height)
    x0 = (W - pw - 150 - PW) // 2
    xp = x0 + pw + 150
    P = P.convert('RGB').resize((pw, PH), Image.LANCZOS)
    im = Image.new('RGB', (W, H), (236, 229, 214))
    sh = Image.new('L', (W, H), 0)
    sh.paste(70, (x0, Y + 14, x0 + pw, Y + PH + 14))
    sh.paste(BM.point(lambda v: v * 70 // 255), (xp - B, Y - B + 16))
    im.paste((60, 52, 44), (0, 0), sh.filter(ImageFilter.GaussianBlur(26)))
    im.paste(P, (x0, Y))
    im.paste((19, 33, 44), (xp - B, Y - B), BM)
    C = [
        (0, 64, pill('골목 입구 QR을 찍으면 그 골목이 바로 열려요')),
        (64, 999, pill('진짜 그 골목에 서야 찍히는 발도장')),
    ]

    def f(i):
        o = im.copy()
        o.paste(Image.open(f'{D}/s1_{i:04d}.jpg').convert('RGB').resize((PW, PH), Image.LANCZOS), (xp, Y), SM)
        for u, v, c in C:
            a = max(0, min(1, (i - u) / 6, (v - i) / 5))
            if a > 0:
                q = c.copy()
                q.putalpha(q.getchannel('A').point(lambda v: int(v * a)))
                o.paste(q, ((W - q.width) // 2, 36 - 60), q)
        o.save(f'{D}/sg_{i:04d}.jpg', quality=93, subsampling=0)
        return i

    return f


if __name__ == '__main__':
    if len(sys.argv) > 3:
        F2 = two(Image.open(sys.argv[3]))
    else:
        BASE = base()
        PILL = pill()
        F2 = one
    with ThreadPoolExecutor(4) as e:
        print(
            len(
                list(
                    e.map(F2, range(len(glob.glob(D + ('/s1_*.jpg' if len(sys.argv) > 3 else '/m1_*.jpg')))))
                )
            )
        )
