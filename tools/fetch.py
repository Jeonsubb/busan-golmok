import urllib.request
import urllib.parse
import sys
import time
import os
import json
import concurrent.futures as cf
import math

B = '34.97,128.76,35.40,129.32'
Q = {
    'coast': f'(way["natural"="coastline"]({B}););out geom;',
    'water': f'(way["natural"="water"]({B});relation["natural"="water"]({B});way["waterway"="riverbank"]({B});relation["waterway"="riverbank"]({B}););out geom;',
    'green': f'(way["landuse"="forest"]({B});relation["landuse"="forest"]({B});way["natural"="wood"]({B});relation["natural"="wood"]({B});way["leisure"="park"]({B});way["landuse"~"farmland|grass"]({B});way["natural"="beach"]({B});way["landuse"="industrial"]({B}););out geom;',
    'roads': f'(way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]({B}););out geom tags;',
    'metro': f'(way["railway"~"^(subway|light_rail)$"]({B});relation["route"~"^(subway|light_rail)$"]({B}););out geom tags;',
    'stations': f'(node["railway"~"^(station|halt)$"]({B});node["station"~"subway|light_rail"]({B}););out tags center;',
    'admin': f'(relation["boundary"="administrative"]["admin_level"="6"]({B}););out geom;',
    'bld': f'[maxsize:900000000];(way["building"]({B}););out tags center qt;',
}
EP = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
]


def get(k):
    p = f'data/osm/{k}.json'
    if os.path.exists(p) and os.path.getsize(p) > 2000:
        return k, 'cached'
    q = Q[k]
    head = '[out:json][timeout:170]'
    if q.startswith('['):
        i = q.index(']') + 1
        head += q[:i] + ';'
        q = q[i + 1 :]
    else:
        head += ';'
    for a in range(5):
        try:
            r = urllib.request.Request(
                EP[a % 3],
                data=urllib.parse.urlencode({'data': head + q}).encode(),
                headers={'User-Agent': 'busan-contest-prototype/0.1'},
            )
            d = urllib.request.urlopen(r, timeout=200).read()
            (print(k, d[:300]) if d[:1] != b'{' else None)
            j = json.loads(d)
            open(p, 'wb').write(d)
            return k, len(j['elements']), len(d)
        except Exception as e:
            err = str(e)[:120]
            time.sleep(6)
    return k, 'FAIL', err


def tile(z, x, y):
    p = f'data/dem/{z}_{x}_{y}.png'
    if not os.path.exists(p):
        r = urllib.request.urlopen(
            f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', timeout=40
        ).read()
        open(p, 'wb').write(r)


z = 13
n = 2**z
fx = lambda lo: int((lo + 180) / 360 * n)
fy = lambda la: int(
    (1 - math.log(math.tan(math.radians(la)) + 1 / math.cos(math.radians(la))) / math.pi) / 2 * n
)
T = [(z, x, y) for x in range(fx(128.76), fx(129.32) + 1) for y in range(fy(35.41), fy(34.96) + 1)]
print('tiles', len(T), (fx(128.76), fx(129.32), fy(35.41), fy(34.96)))
with cf.ThreadPoolExecutor(12) as ex:
    list(ex.map(lambda t: tile(*t), T))
with cf.ThreadPoolExecutor(1) as ex:
    for r in ex.map(get, Q):
        print(r, flush=True)
