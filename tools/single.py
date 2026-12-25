import base64
import re
import glob
import json
import sys
import os

b = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
css = re.sub(
    r'url\((fonts/[^)]+)\)',
    lambda m: f'url(data:font/woff2;base64,{b("public/"+m[1])})',
    open('public/style.css', encoding='utf8').read(),
)
css = re.sub(r'url\((\w+\.webp)\)', lambda m: f'url(data:image/webp;base64,{b("public/"+m[1])})', css)
D = {'data/city.json': json.load(open('public/data/city.json'))}
for f in glob.glob('public/data/alley/*.json'):
    D['data/alley/' + os.path.basename(f)] = json.load(open(f))
for f in glob.glob('public/night/*.webp'):
    D['night/' + os.path.basename(f)] = 'data:image/webp;base64,' + b(f)
for f in glob.glob('public/data/lang/*.json'):
    D['data/lang/' + os.path.basename(f)] = json.load(open(f, encoding='utf8'))
for f in glob.glob('public/fonts/[dh]*.woff2'):
    if re.search(r'/[dh](ja|zht|zhs)\.woff2$', f):
        D['fonts/' + os.path.basename(f)] = 'data:font/woff2;base64,' + b(f)
js = open('public/game.js', encoding='utf8').read().replace('</script', '<\\/script')
h = open('public/index.html', encoding='utf8').read()
h = h.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>').replace(
    '<script type="module" src="game.js"></script>',
    '<script>window.__D='
    + json.dumps(D, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    + '</script><script type="module">'
    + js
    + '</script>',
)
# 파일 하나로 열 때는 옆에 없는 파일(미리보기 그림, 아이콘)을 가리키지 않게 한다
h = re.sub('<!--웹-->.*?<!--/웹-->', '', h, flags=re.S)
# 글꼴 저작권 표시와 라이선스 전문은 글꼴과 늘 함께 다녀야 한다
h = h.replace(
    '</head>',
    '<script type="text/plain" id="font-license">\n'
    + open('public/fonts/OFL.txt', encoding='utf8').read().replace('</', '<\\/')
    + '</script></head>',
    1,
)
os.makedirs(os.path.dirname(os.path.abspath(sys.argv[1])), exist_ok=True)
open(sys.argv[1], 'w', encoding='utf8').write(h)
print(sys.argv[1], round(os.path.getsize(sys.argv[1]) / 1e6, 1), 'MB')
