import urllib.request
import urllib.parse
import json
import time
import math
import os

A = {
    'sasipgyedan': ('40계단길', 35.1036, 129.0347),
    'jeonpo': ('전포카페거리', 35.1553, 129.0640),
    'haeridan': ('해리단길', 35.1660, 129.1585),
    'gamcheon': ('감천문화마을', 35.0975, 129.0106),
    'huinnyeoul': ('흰여울문화마을', 35.0788, 129.0444),
    'bupyeong': ('부평깡통시장', 35.1022, 129.0258),
    'bosu': ('보수동책방골목', 35.1034, 129.0268),
    'biff': ('BIFF광장', 35.0985, 129.0290),
    'ibagu': ('초량이바구길', 35.1165, 129.0350),
    'mangmi': ('망미골목', 35.1715, 129.1080),
    'millak': ('광안리 민락', 35.1545, 129.1190),
    'oncheon': ('온천천카페거리', 35.1975, 129.0950),
    'gupo': ('구포시장', 35.2090, 129.0035),
    'dongnae': ('동래시장', 35.2045, 129.0850),
    'gijang': ('기장시장', 35.2440, 129.2140),
    'hocheon': ('호천마을', 35.1480, 129.0480),
}
for k, (n, la, lo) in A.items():
    p = f'data/alley/{k}.json'
    if not os.path.exists(p):
        q = f'[out:json][timeout:60];(way["building"](around:230,{la},{lo});way["highway"](around:230,{la},{lo});node["amenity"](around:200,{la},{lo});node["shop"](around:200,{la},{lo});node["tourism"](around:200,{la},{lo}););out geom tags;'
        for a in range(5):
            try:
                r = urllib.request.Request(
                    'https://overpass-api.de/api/interpreter',
                    data=urllib.parse.urlencode({'data': q}).encode(),
                    headers={'User-Agent': 'busan-contest-prototype/0.1'},
                )
                d = urllib.request.urlopen(r, timeout=60).read()
                json.loads(d)
                open(p, 'wb').write(d)
                break
            except Exception as e:
                time.sleep(12)
        time.sleep(3)
    if os.path.exists(p):
        e = json.load(open(p))['elements']
        print(
            k,
            n,
            '건물',
            sum('building' in x.get('tags', {}) for x in e),
            '길',
            sum('highway' in x.get('tags', {}) for x in e),
            '계단',
            sum(x.get('tags', {}).get('highway') == 'steps' for x in e),
            'POI',
            [x['tags'].get('name') for x in e if x['type'] == 'node'][:6],
            flush=True,
        )
    else:
        print(k, 'FAIL')
