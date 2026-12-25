# 개발 안내

게임이 어떤 것인지는 [README.md](README.md)에 있습니다.

## 바로 해 보기

- 서버로 열기: `npm run build`, `npm run serve` 다음 http://127.0.0.1:5188. 포트가 쓰이고 있으면 `npm run serve -- 8080`
- 파일 하나로 열기: 아래 ‘다시 묶기’로 `dist/busan-golmok.html`을 만들어 브라우저로 엽니다. 서버가 없어도 됩니다.
- 고치면서 보기: `npm run dev` 다음 http://127.0.0.1:5199 (저장하면 바로 반영)

주소 뒤에 `#bupyeong`처럼 골목 이름을 붙이면 그 골목 첫 화면이 열립니다. 골목 입구 안내판 QR이 이 주소를 씁니다.

주소 뒤에 `#all`을 붙이거나 첫 화면 아래 ‘다 밝힌 부산 둘러보기’를 누르면 열두 골목에 불이 다 켜진 상태로 열립니다. 골목마다 다른 밤 풍경과 마지막 장면을 바로 볼 수 있어서 짧게 보여 줄 때 씁니다. 여기서 한 것은 저장하지 않고, 원래 기록도 건드리지 않습니다.

## 인터넷에 올리기

올릴 주소를 정한 다음 이렇게 묶고, 나온 `dist/site` 안의 것을 그 주소에 그대로 올립니다. 서버 프로그램은 필요 없습니다. 10MB쯤이고, 발도장은 위치를 쓰기 때문에 `http` 주소에서는 나오지 않습니다. `https` 주소에 올려야 합니다.

```
npm run site -- https://올릴.주소/
```

- 링크 미리보기: 카카오톡에 주소를 붙이면 그림이 뜹니다. 골목마다 그 골목 그림이 뜨는 주소(`a/bupyeong.html`)가 따로 만들어지고, 게임 안 ‘주소 복사’가 이 주소를 줍니다. 주소를 옮기면 다시 묶어야 그림이 맞게 나옵니다.
- 홈 화면에 추가하면 앱처럼 전체 화면으로 열립니다.
- 골목 안내판: 첫 화면의 ‘골목 안내판 만들기’에서 A4 그림으로 받습니다. 올린 주소에서 열어야 QR에 맞는 주소가 들어갑니다.
- 행사 안내판: 같은 화면의 ‘행사 안내판’에서 행사 이름과 날짜, 함께하는 가게를 고릅니다. 행사 정보는 QR 주소 안에 담겨서 따로 저장할 곳이 없습니다(`src/hs.js`, `src/fest.js`).
- 이어 밝히기: 설정에서 켜거나 주소 뒤에 `#relay`를 붙입니다.

## 다시 묶기

```
npm install
npm run build                                  # src → public/game.js
python3 tools/single.py dist/busan-golmok.html  # 그림, 글꼴, 자료까지 파일 하나로
```

`tools/single.py`는 파이썬만 있으면 됩니다(윈도우에서는 `python3` 대신 `python`). 나머지 파이썬 도구는 numpy, Pillow, shapely, fontTools를 씁니다. `tools/pylib`에 넣어 두었다면 앞에 `PYTHONPATH=$PWD/tools/pylib`를 붙입니다.

## 코드 어디를 보면 되나

| 하고 싶은 일 | 파일 |
|---|---|
| 조작, 카메라, 저장, 장면 전환 | `src/main.js` |
| 화면 글, 지도, 수첩, 카드 | `src/ui.js`, `public/style.css` |
| 부산 전역 지도, 큰 랜드마크(광안대교, 부산역, 부산타워 등) | `src/city.js`, `src/landmarks.js` |
| 명소 모형 | `src/spotA.js` `spotB.js` `spotC.js`, 배치는 `src/spots.js` |
| 골목 길, 건물, 간판 | `src/alley.js`, 비탈과 담은 `src/edge.js`, 입구 문은 `src/gate.js` |
| 부탁 네 가지와 대사 | `src/quest.js`, `src/say.js` |
| 동네 일 12가지 | `src/job.js` |
| 발도장, 내 둘레 | `src/near.js`. 찍을 수 있는 거리는 맨 위 `RAD`에서 바꿉니다 |
| 행사 안내판과 청사초롱 | `src/fest.js`, `src/hs.js` |
| 골목마다 다른 밤 | `src/night.js`, 마지막 장면은 `src/grand.js` |
| 음악과 소리 | `src/music.js`, `src/audio.js`, `src/ssnd.js` `jsnd.js` `nsnd.js`. 파도, 발굽, 웅성거림처럼 결이 있는 소리는 `src/tex.js` |
| 뒤로 가기, 다른 앱에 다녀올 때, 그림 저장, 화면이 끊겼을 때 | `src/app.js` |
| 기록 저장. 브라우저가 저장을 막아도 게임이 열리게 하는 곳 | `src/keep.js` |
| 다섯 나라 말 | `src/i18n.js`. 한국어 문장이 그대로 열쇠입니다. 영어는 `src/en.js`, 일본어·중국어 번체·간체는 `public/data/lang/`에 있고 고른 사람만 내려받습니다 |

## 말 바꾸기

처음 열면 기기에 맞춰 둔 말로 나옵니다. 한국어, 영어, 일본어, 중국어 번체와 간체가 있고 그 밖의 말은 영어로 엽니다. 첫 화면 오른쪽 위나 설정에서 바꿉니다.

- 화면에 글을 새로 넣으면 `src/en.js`와 `public/data/lang/` 세 파일에 같은 한국어 문장을 열쇠로 옮긴 말을 넣습니다. 빠지면 `npm run check`가 알려 줍니다.
- 번역을 고친 다음에는 `python3 tools/fonts.py`를 돌립니다. 일본어와 중국어 제목 글꼴은 쓰는 글자만 담아서, 새 글자가 들어오면 다시 뽑아야 합니다.
- 명소 이름은 비짓부산(visitbusan.net) 일본어·중국어판 표기를 따랐습니다. 가게 이름과 주소는 로마자로 적습니다(`src/rom.js`).

## 자료 다시 만들기

분기마다 나오는 상가정보로 간판을 갈거나 골목을 더할 때 씁니다. 골목 목록과 중심 좌표는 `tools/alleys.json`에 있습니다.

```
python3 tools/fetch.py          # 지도(OSM)와 땅 높이 내려받기
python3 tools/sangga.py <상가정보 zip>
python3 tools/alley_osm.py      # 골목 둘레 길과 건물
python3 tools/build_world.py    # 부산 전역 땅, 바다, 길
python3 tools/build_alley.py    # 골목 12곳
python3 tools/build_city.py     # 명소, 역, 건물
python3 tools/fix_city.py       # 명소 둘레 손보기
node tools/place.mjs            # 명소 모형 놓을 자리
node tools/info.mjs             # 이용 정보 줄바꿈 정리
node tools/signs.mjs            # 가게가 부탁한 간판 빼기와 고치기
```

원본 자료는 커서 저장소에 넣지 않았습니다(`data/`). 링크 미리보기 그림(`data/og`)만 들어 있습니다.

## 시험과 영상

- `npm run check`: 골목 자료 점검. 상가정보를 새로 넣거나 간판을 고친 다음 돌립니다. 브라우저 없이 골목 12곳을 지어 보고, 갈 수 없는 가게와 카메라가 가리는 비탈, 기둥이나 벽에 겹쳐 선 사람, 겹치거나 넘친 명소 글자판, 영어가 빠진 문장을 찾습니다. 7초쯤 걸립니다.
- `tools/play.js`: 골목을 처음부터 끝까지 혼자 플레이합니다. `vt.js`, `film.js` 다음에 페이지에 넣고 `bot(['bupyeong'])`처럼 부릅니다.
- `tools/layout.js`: 화면 시험. 페이지에 넣고 `WALK('a')`, `WALK('b')`를 부르면 첫 화면부터 밤 엽서까지 창을 하나씩 열어 보고, 글자가 겹치거나 잘리거나 화면 밖으로 나간 곳을 돌려줍니다. 화면 크기와 언어를 바꿔 가며 돌립니다.
- `tools/ear/`: 소리 시험(맥에서만). `node tools/ear/ear.mjs`를 켜고 브라우저로 http://127.0.0.1:5187 을 열면 게임 소리 76가지를 하나씩 뽑아 맥에 들어 있는 소리 분류기에 들려줍니다. 파도가 파도로, 말발굽이 말발굽으로 들리는지와 소리 크기를 표로 적습니다.
- `tools/scenes.js`: 시연 영상 장면 대본. 게임 시간을 한 프레임씩 넘기며 찍습니다.
- `tools/mix.py`: 편집표대로 프레임과 소리를 묶습니다.

## 간판 빼기와 고치기

가게에서 간판을 빼거나 고쳐 달라는 연락이 오면 `tools/signs.json`에 적고 `node tools/signs.mjs`를 돌립니다. `node tools/signs.mjs try`로 바뀔 곳을 먼저 볼 수 있습니다. 뺀 자리는 이름 없는 칸으로 남아서 옆집과 골목 모양은 바뀌지 않습니다.

## 코드 모양

자바스크립트와 스타일은 `.prettierrc.json`대로 정리합니다. 고친 다음 `npx prettier@3 --write src "tools/**/*.{js,mjs}" public/style.css`를 돌립니다. `public/index.html`은 `tools/single.py`와 `tools/site.mjs`가 글자 그대로 찾아 바꾸는 자리가 있어 손대지 않습니다.
