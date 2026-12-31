<p align="center">
  <img src="public/icon-192.png" width="84" alt="부산 골목 한 바퀴 아이콘. 불 켜진 골목 입구">
</p>

<h1 align="center">부산 골목 한 바퀴</h1>

<p align="center">
  부산을 걷고 날아다니며 명소 127곳에서 도장을 찍고,<br>
  실제 가게 간판이 걸린 골목 12곳에 불을 켜는 3D 웹 게임
</p>

<p align="center">
  <img src="https://img.shields.io/badge/%EC%A0%9C2%ED%9A%8C_BUSAN_CONTENTS-%EA%B2%8C%EC%9E%84_%EB%B6%80%EB%AC%B8-1f3a5f?style=flat-square" alt="제2회 BUSAN CONTENTS 경진대회 게임 부문">
  <img src="https://img.shields.io/badge/three.js-0.188-2b2b2b?style=flat-square&logo=threedotjs&logoColor=white" alt="three.js 0.188">
  <img src="https://img.shields.io/badge/%ED%94%8C%EB%9E%AB%ED%8F%BC-PC_%C2%B7_%EB%AA%A8%EB%B0%94%EC%9D%BC_%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80-4a5568?style=flat-square" alt="플랫폼: PC, 모바일 브라우저">
  <img src="https://img.shields.io/badge/%EC%96%B8%EC%96%B4-%ED%95%9C%EA%B5%AD%EC%96%B4_%C2%B7_%EC%98%81%EC%96%B4_%C2%B7_%EC%9D%BC%EB%B3%B8%EC%96%B4_%C2%B7_%EC%A4%91%EA%B5%AD%EC%96%B4-4a5568?style=flat-square" alt="언어: 한국어, 영어, 일본어, 중국어">
  <img src="https://img.shields.io/badge/%EC%A7%80%EB%8F%84-OpenStreetMap_%28ODbL%29-6b7c8c?style=flat-square" alt="지도: OpenStreetMap, ODbL">
</p>

<p align="center">
  <sub>제2회 BUSAN CONTENTS 경진대회 게임 부문 출품작 · 팀 동백 (부산대학교 정보컴퓨터공학부)</sub>
</p>

<p align="center">
  <a href="#화면">화면</a> ·
  <a href="#어떤-게임인가">어떤 게임인가</a> ·
  <a href="#골목-열두-곳">골목 열두 곳</a> ·
  <a href="#실행하기">실행하기</a> ·
  <a href="#어떻게-만들었나">어떻게 만들었나</a> ·
  <a href="#자료와-권리">자료와 권리</a>
</p>

<p align="center">
  <img src="docs/readme/hero.jpg" width="100%" alt="게임 첫 화면. 갈매기 다리를 잡은 아이가 노을 진 광안대교 위를 날고 있다">
</p>

부산에 와 본 사람도 해운대와 광안리 뒤에 어떤 골목이 있는지는 잘 모릅니다. 지도 앱에서 골목을 찾아보면 점과 별점만 나옵니다. 그래서 오기 전에 골목을 먼저 걸어 보고, 와서는 그 가게를 찾아가게 하는 게임을 만들었습니다.

PC와 스마트폰 브라우저에서 설치 없이 돌아가고, 한국어, 영어, 일본어, 중국어(번체, 간체)로 할 수 있습니다.

## 화면

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/readme/night-market.jpg" alt="불을 다 켠 부평깡통시장. 꼬치와 어묵 매대 앞에 사람들이 모여 있다"><br><sub>불을 다 켠 부평깡통시장. 골목에 깡통야시장 매대가 섭니다</sub></td>
    <td width="50%" valign="top"><img src="docs/readme/alleys.jpg" alt="골목 열두 곳의 밤 풍경을 고르는 창"><br><sub>열두 골목의 밤. 고르면 그 골목의 밤 풍경으로 바로 갑니다</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/readme/twelve-nights.jpg" alt="바다 위에서 내려다본 부산. 골목마다 불이 켜지고 있다"><br><sub>마지막 장면. 밝힌 순서대로 골목마다 불이 켜집니다</sub></td>
    <td width="50%" valign="top"><img src="docs/readme/fireworks.jpg" alt="광안대교 위로 불꽃이 터지는 밤"><br><sub>부산에 불이 다 들어오면 광안대교에서 불꽃이 터집니다</sub></td>
  </tr>
</table>

<sub>데스크톱(1440×900)에서 첫 화면 아래 ‘다 밝힌 부산 둘러보기’로 들어가 찍은 화면입니다.</sub>

## 어떤 게임인가

1. 캐릭터를 꾸미고 부산역에서 출발합니다. 걷고 뛰고 헤엄치며, 먼 길은 갈매기를 잡고 날거나 도시철도를 탑니다.
2. 명소마다 그곳을 본뜬 모형이 서 있습니다. 앞에서 도장을 찍으면 여는 시간과 가는 길을 적은 카드가 나옵니다.
3. 골목에 들어서면 가게 불이 모두 꺼져 있습니다. 배달, 손님 찾기, 홍보 사진, 갈매기 쫓기를 거들면 한 집씩 불이 켜집니다.
4. 여덟 집에 불이 들어오면(가게가 적은 이바구길은 네 집) 골목 전체가 밝아지고, 그 동네만의 밤 풍경이 열립니다. 한 골목에 5분쯤 걸립니다.
5. 열두 골목을 다 밝히면 바다 위에서 내려다본 부산에 불이 차례로 켜지고 광안대교에서 불꽃이 터집니다.

<table>
  <tr>
    <td width="50%" valign="top"><img src="readme/fly.webp" alt="갈매기를 잡고 수영구에서 해운대까지 날아가는 장면"><br><sub>갈매기를 잡고 수영구에서 해운대까지</sub></td>
    <td width="50%" valign="top"><img src="readme/job.webp" alt="전포에서 커피를 내리고 기장시장에서 멸치를 터는 장면"><br><sub>전포에서 커피 내리기, 기장시장에서 멸치 털기</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="readme/light.webp" alt="부평깡통시장 골목에 불이 켜지고 야시장이 열리는 장면"><br><sub>부평깡통시장에 불이 켜지고 야시장이 열리는 순간</sub></td>
    <td width="50%" valign="top"><img src="readme/fire.webp" alt="열두 골목을 다 밝힌 뒤 광안대교에서 불꽃이 터지는 장면"><br><sub>열두 골목을 다 밝힌 뒤의 광안대교</sub></td>
  </tr>
</table>

<p align="center">
  <img src="readme/spots.webp" width="100%" alt="명소 모형 여덟 곳">
  <br><sub>명소 모형. 사직야구장, 송도해상케이블카, 감천문화마을, 영화의전당 / 범어사, 롯데월드 어드벤처 부산, 청사포, 부산신발이야기</sub>
</p>

## 골목 열두 곳

골목마다 그 동네 손일이 하나 있고, 불을 다 켜면 서로 다른 밤이 열립니다. 이름 아래 첫 줄이 거드는 일, 둘째 줄이 밤 풍경입니다.

<table>
  <tr>
    <td width="25%" valign="top"><img src="public/night/c_bupyeong.webp" alt="부평깡통시장의 밤"><br><b>부평깡통시장</b><br><sub>매대 보기<br>깡통야시장</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_dongnae.webp" alt="동래시장의 밤"><br><b>동래시장</b><br><sub>파전 뒤집기<br>동래학춤</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_gijang.webp" alt="기장시장의 밤"><br><b>기장시장</b><br><sub>멸치 털기<br>대게 찜통</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_gamcheon.webp" alt="감천문화마을의 밤"><br><b>감천문화마을</b><br><sub>벽화 칠하기<br>비탈을 오르는 마을버스</sub></td>
  </tr>
  <tr>
    <td width="25%" valign="top"><img src="public/night/c_huinnyeoul.webp" alt="흰여울문화마을의 밤"><br><b>흰여울문화마을</b><br><sub>배 찾기<br>배들이 쉬어 가는 바다</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_haeridan.webp" alt="해리단길의 밤"><br><b>해리단길</b><br><sub>철길 걷기<br>옛 동해남부선</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_ibagu.webp" alt="초량 이바구길의 밤"><br><b>초량 이바구길</b><br><sub>물지게 지기<br>168계단 하늘길</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_pnu.webp" alt="부산대 앞 골목의 밤"><br><b>부산대 앞 골목</b><br><sub>거리 공연<br>골목 버스킹</sub></td>
  </tr>
  <tr>
    <td width="25%" valign="top"><img src="public/night/c_gupo.webp" alt="구포시장의 밤"><br><b>구포시장</b><br><sub>뻥튀기 튀기기<br>국수 말리던 시장</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_mangmi.webp" alt="망미골목의 밤"><br><b>망미골목</b><br><sub>실감개 굴리기<br>와이어 공장의 실감개</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_sasipgyedan.webp" alt="40계단길의 밤"><br><b>40계단길</b><br><sub>아코디언 주고받기<br>아코디언 켜는 사람</sub></td>
    <td width="25%" valign="top"><img src="public/night/c_jeonpo.webp" alt="전포카페거리의 밤"><br><b>전포카페거리</b><br><sub>커피 내리기<br>공구 골목의 불꽃</sub></td>
  </tr>
</table>

골목에 걸린 간판 1,166개는 소상공인시장진흥공단 상가정보에 있는 실제 가게 이름입니다. 별점이나 순위는 매기지 않습니다.

## 게임에서 진짜 골목으로

불을 켠 가게를 수첩에 담으면 영수증이 한 장 나옵니다. 폰으로 QR코드를 찍으면 카카오맵이 열려 담은 순서대로 걷는 길을 안내합니다. 골목에 도착하면 폰의 위치로 거리를 재서 발도장을 찍어 줍니다. 위치는 그 폰에서 거리를 잴 때만 쓰고 저장하거나 보내지 않습니다.

<p align="center">
  <img src="readme/receipt.webp" width="90%" alt="담은 가게 세 곳이 적힌 영수증과 깡통야시장 밤 엽서">
  <br><sub>발도장이 찍힌 영수증 윗부분과 밤 엽서. 발도장은 시험용 위치로 찍은 것입니다</sub>
</p>

폰에서도 똑같이 할 수 있습니다. 골목 입구에 붙일 QR 안내판도 게임 안에서 A4 한 장으로 만들어집니다.

<p align="center">
  <img src="readme/phone.webp" width="90%" alt="스마트폰 화면 네 장">
  <br><sub>스마트폰 화면. 활공, 명소 도장, 파전 뒤집기, 기장시장의 밤</sub>
</p>

## 실행하기

Node.js 18 이상이 필요합니다.

```
git clone https://github.com/Jeonsubb/busan-golmok.git
cd busan-golmok
npm install
npm run build
npm run serve
```

브라우저로 http://127.0.0.1:5188 을 엽니다. 시간이 없으면 첫 화면 아래 ‘다 밝힌 부산 둘러보기’를 누르세요. 열두 골목의 밤과 마지막 장면을 바로 볼 수 있습니다.

| | 키보드 | 스마트폰 | 게임패드 |
|---|---|---|---|
| 걷기 | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>, 달리기 <kbd>Shift</kbd> | 왼쪽 원 | 왼쪽 스틱 |
| 둘러보기 | 마우스 끌기 | 화면 밀기 | 오른쪽 스틱 |
| 불 켜기, 말 걸기 | <kbd>E</kbd> | 화면에 뜨는 단추 | <kbd>A</kbd> |
| 점프, 공중에서 한 번 더 누르면 갈매기 | <kbd>Space</kbd> | 위쪽 화살표 단추 | <kbd>B</kbd> |
| 지도, 수첩, 사진 | <kbd>M</kbd> <kbd>B</kbd> <kbd>P</kbd> | 오른쪽 위 단추 | 시작, 선택, <kbd>Y</kbd> |

<details>
<summary>다른 방법으로 열기</summary>

<br>

- 포트가 쓰이고 있으면 `npm run serve -- 8080`
- 고치면서 보기: `npm run dev` 다음 http://127.0.0.1:5199 (저장하면 바로 반영)
- 주소 뒤에 `#bupyeong`처럼 골목 이름을 붙이면 그 골목 첫 화면이, `#all`을 붙이면 열두 골목에 불이 다 켜진 상태로 열립니다.
- 서버 없이 파일 하나로 열거나 인터넷에 올리는 법은 [DEVELOP.md](DEVELOP.md)에 있습니다.

</details>

## 어떻게 만들었나

```mermaid
flowchart LR
  A["공개 자료<br>OSM, 땅 높이, 상가정보, 명소"] --> B["tools/ 자료 스크립트<br>땅, 길, 골목, 명소 짓기"]
  B --> C["public/data<br>city.json, alley/*.json"]
  C --> D["src/main.js<br>three.js로 그리기"]
  D --> E["기록은 브라우저에만<br>localStorage"]
  D --> F["영수증 QR<br>카카오맵 길 안내"]
```

<img src="readme/map.webp" width="400" align="right" alt="게임 속 부산 지도. 빨간 점은 명소, 남색 이름표는 골목">

- 3D는 [three.js](https://threejs.org) 하나로 그립니다. 캐릭터, 건물, 명소 모형은 코드로 세웠고 불러오는 3D 모델 파일이 없습니다.
- 음악과 효과음도 음원 파일 없이 브라우저에서 바로 만듭니다. 불 켠 집이 늘수록 악기가 하나씩 더해집니다.
- 부산 16개 구·군의 길, 건물 2만 6천여 채, 해안선은 OpenStreetMap에서, 산과 비탈은 고도 자료에서 가져왔습니다.
- 골목은 자료로 짓습니다. 중심 좌표를 정하면 길, 건물, 경사, 간판이 공개 자료에서 만들어집니다.
- 서버가 없습니다. 기록은 브라우저에만 저장하고, 행사 정보는 QR 주소 안에 담습니다.

<br clear="right">

| 영역 | 사용 기술 |
|---|---|
| 3D | three.js 0.188 |
| 소리 | Web Audio API (음원 파일 없음) |
| 묶기 | esbuild (`src/main.js` → `public/game.js`), 파일 하나로 묶기는 `tools/single.py` |
| 자료 만들기 | Python (numpy, Pillow, shapely, fontTools), Node.js 스크립트 |
| 저장 | 브라우저 localStorage |
| 길 안내 | 카카오맵 링크 |

```
src/          게임 코드. main.js에서 시작합니다
public/       그대로 올라가는 파일. 지도와 골목 자료, 글꼴, 그림
tools/        자료 만들기, 점검, 시연 영상 찍는 도구
readme/       이 문서에 쓴 그림. 모두 실제 게임 화면입니다
docs/readme/  이 문서 위쪽의 화면 캡처
```

파일마다 무엇이 들었는지, 자료를 다시 만드는 법, 인터넷에 올리는 법은 [DEVELOP.md](DEVELOP.md)에 적었습니다.

## 점검

- `npm run check`: 간판을 바꾸면 브라우저 없이 골목 열두 곳을 지어 보고, 갈 수 없는 가게나 문 앞이 막힌 가게, 영어가 빠진 문장을 찾아냅니다. 7초쯤 걸립니다.
- `tools/layout.js`: 첫 화면부터 밤 엽서까지 창을 하나씩 열어 보고 글자가 겹치거나 잘리거나 화면 밖으로 나간 곳을 돌려줍니다. 화면 크기와 언어를 바꿔 가며 돌립니다.
- `tools/play.js`: 골목을 처음부터 끝까지 혼자 플레이합니다.
- `tools/ear/`: 게임 소리 76가지를 맥의 소리 분류기에 들려주고, 파도가 파도로 들리는지 표로 적습니다(맥에서만).

## 자료와 권리

| 자료 | 출처 |
|---|---|
| 명소 127곳 | 부산광역시 명소 정보 (2026년 9월) |
| 가게 이름, 업종, 주소 | 소상공인시장진흥공단 상가(상권)정보 (2026년 9월 30일) |
| 길, 건물, 해안선, 역 | © OpenStreetMap 기여자, ODbL. `public/data`의 지도 자료도 같은 조건을 따릅니다 |
| 땅 높이 | AWS Terrain Tiles |
| 글꼴 | 부산단디고딕(부산광역시), Pretendard와 간판 글꼴(OFL). 자세한 조건은 [public/fonts/OFL.txt](public/fonts/OFL.txt) |
| 3D 라이브러리 | three.js (MIT) |

- 간판 이름은 실제 자료이고, 사장님의 부탁과 대사는 지어낸 이야기입니다. 2026년 9월 뒤에 문을 닫거나 옮긴 가게가 있을 수 있습니다.
- 명소 모형과 골목 입구는 사진을 보고 특징만 살려 만들어 실제와 다른 곳이 있습니다.
- 코드와 대사를 쓰고 외국어로 옮길 때 AI 도구를 썼습니다. 번역은 아직 그 나라 사람에게 보이지 못했습니다.
