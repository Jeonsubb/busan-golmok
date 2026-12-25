import zipfile
import io
import csv
import json
import collections
import math
import sys

z = zipfile.ZipFile(sys.argv[1])
for i in z.infolist():
    n = i.filename
    if not i.flag_bits & 0x800:
        try:
            n = n.encode('cp437').decode('cp949')
        except:
            pass
    if '부산' in n:
        rows = list(csv.DictReader(io.TextIOWrapper(z.open(i), encoding='utf-8-sig', errors='replace')))
        print(n, len(rows))
        print(rows[0])
        out = [
            dict(
                id=q['상가업소번호'],
                n=q['상호명'],
                b=q.get('지점명') or '',
                l=q['상권업종대분류명'],
                m=q['상권업종중분류명'],
                s=q['상권업종소분류명'],
                ad=q['도로명주소'],
                em=q['행정동명'],
                gu=q['시군구명'],
                x=float(q['경도']),
                y=float(q['위도']),
                f=q.get('층정보') or '',
            )
            for q in rows
            if q['경도']
        ]
        json.dump(out, open('data/sangga_busan.json', 'w'), ensure_ascii=False)
        print(collections.Counter(o['l'] for o in out).most_common(12))
