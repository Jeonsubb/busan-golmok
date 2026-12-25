// 국어의 로마자 표기법. 소리 나는 대로 적되, 외래어는 원래 말로 돌려준다
const I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'],
  V = [
    'a',
    'ae',
    'ya',
    'yae',
    'eo',
    'e',
    'yeo',
    'ye',
    'o',
    'wa',
    'wae',
    'oe',
    'yo',
    'u',
    'wo',
    'we',
    'wi',
    'yu',
    'eu',
    'ui',
    'i',
  ];
const E = [
  '',
  'k',
  'k',
  'k',
  'n',
  'n',
  'n',
  't',
  'l',
  'k',
  'm',
  'l',
  'l',
  'l',
  'p',
  'l',
  'm',
  'p',
  'p',
  't',
  't',
  'ng',
  't',
  't',
  'k',
  't',
  'p',
  't',
];
const L = [
  '',
  '|g',
  '|kk',
  'k|s',
  '|n',
  'n|j',
  '|n',
  '|d',
  '|r',
  'l|g',
  'l|m',
  'l|b',
  'l|s',
  'l|t',
  'l|p',
  '|r',
  '|m',
  '|b',
  'p|s',
  '|s',
  '|ss',
  'ng|',
  '|j',
  '|ch',
  '|k',
  '|t',
  '|p',
  '|',
];
const N = { k: 'ng', t: 'n', p: 'm' };
// ㄴ이 덧나는 이름
const X = { 흰여울: 'huinnyeoul', 학여울: 'hangnyeoul' };
export const spell = w => {
  for (const k in X) if (w.startsWith(k)) return X[k] + (w.length > k.length ? spell(w.slice(k.length)) : '');
  const S = [...w].map(c => {
    const k = c.charCodeAt(0) - 0xac00;
    return k >= 0 && k < 11172 ? [(k / 588) | 0, ((k % 588) / 28) | 0, k % 28] : null;
  });
  let r = '',
    c = null;
  S.forEach((s, i) => {
    if (!s) {
      r += w[i];
      c = null;
      return;
    }
    const [a, v, f] = s,
      n = S[i + 1];
    r += (c ?? I[a]) + V[v];
    c = null;
    if (!f) return;
    if (!n) {
      r += E[f];
      return;
    }
    const b = n[0];
    if (b == 11) {
      let [p, m] = L[f].split('|');
      if (n[1] == 20) m = f == 7 ? 'j' : f == 25 ? 'ch' : m;
      r += p;
      c = m;
      return;
    }
    let e = E[f];
    if ((f == 6 || f == 15 || f == 27) && (b == 0 || b == 3 || b == 12)) {
      e = f == 27 ? '' : f == 6 ? 'n' : 'l';
      c = b == 0 ? 'k' : b == 3 ? 't' : 'ch';
    } else if (f == 27 && b == 9) {
      e = '';
      c = 'ss';
    } else if (b == 2 || b == 6) {
      if (e == 'l' && b == 2) c = 'l';
      else e = N[e] || e;
    } else if (b == 5) {
      if (e == 'l' || e == 'n') {
        e = 'l';
        c = 'l';
      } else {
        e = N[e] || e;
        c = 'n';
      }
    }
    r += e;
  });
  return r;
};
const cap = s => s.replace(/^./, c => c.toUpperCase());
const W = Object.fromEntries(
  `카페:Cafe,까페:Cafe,커피:Coffee,커피숍:Coffee Shop,커피하우스:Coffee House,갤러리:Gallery,스튜디오:Studio,하우스:House,헤어:Hair,헤어샵:Hair Shop,헤어삽:Hair Shop,미용실:Hair Salon,이용원:Barber,바버샵:Barbershop,약국:Pharmacy,시장:Market,마트:Mart,마켓:Market,수퍼:Super,슈퍼:Super,스토어:Store,샵:Shop,샾:Shop,뷰티:Beauty,뷰티샵:Beauty Shop,패션:Fashion,스포츠:Sports,아케이트:Arcade,컴퍼니:Company,트레이딩:Trading,코퍼레이션:Corporation,파트너스:Partners,글로벌:Global,클럽:Club,박스:Box,랜드:Land,포토:Photo,포토이즘:Photoism,필름:Film,레코드:Records,빈티지:Vintage,살롱:Salon,그레이:Gray,그레이스:Grace,그린:Green,블랙:Black,화이트:White,레드:Red,블루:Blue,블루베리:Blueberry,핑크:Pink,골드:Gold,오렌지:Orange,올리브:Olive,체리:Cherry,로즈:Rose,블러썸:Blossom,블라썸:Blossom,해피:Happy,원더풀:Wonderful,미니:Mini,디자인:Design,아시아:Asia,유니섹스:Unisex,에비뉴:Avenue,테이블:Table,오브젝트:Object,스마일:Smile,퓨어:Pure,플레이리스트:Playlist,아지트:Agit,메이플:Maple,딥다이브:Deep Dive,버터:Butter,로스터리:Roastery,로스터스:Roasters,브루어스:Brewers,베이커스:Bakers,베이커리:Bakery,베이글:Bagel,베이크:Bake,베이킷:Bake It,키친:Kitchen,커튼:Curtain,넘버원:No. 1,베스트:Best,럭키:Lucky,럭셔리:Luxury,프레전트:Present,프로포즈:Propose,데이지:Daisy,데일리:Daily,스마트:Smart,스타킹:Stockings,웰빙:Well-being,트윈:Twin,오아시스:Oasis,스탠드:Stand,스완:Swan,스웨터:Sweater,스케치:Sketch,피자:Pizza,버거:Burger,치킨:Chicken,샌드위치:Sandwich,샐러드:Salad,젤라또:Gelato,디저트:Dessert,마카롱:Macaron,도넛:Donuts,도너츠:Donuts,츄러스:Churros,와플:Waffle,케이크:Cake,케밥:Kebab,카레:Curry,라멘:Ramen,우동:Udon,스시:Sushi,카츠:Katsu,돈까스:Donkatsu,누들:Noodle,푸드:Food,푸드코트:Food Court,아이스크림:Ice Cream,뉴욕:New York,도쿄:Tokyo,이스탄불:Istanbul,뉴질랜드:New Zealand,부산:Busan,구포:Gupo,동래:Dongnae,기장:Gijang,부평:Bupyeong,깡통:Kkangtong,국제:Gukje,흰여울:Huinnyeoul,해리단길:Haeridan-gil,감천:Gamcheon,영도:Yeongdo,망미:Mangmi,전포:Jeonpo,서면:Seomyeon,남포:Nampo,중앙:Jungang,해운대:Haeundae,명동:Myeongdong,서울:Seoul,부산대:PNU,해리단길점:(Haeridan-gil),전포점:(Jeonpo),망미점:(Mangmi),부산대역점:(PNU Station),부산대점:(PNU),서면점:(Seomyeon),보수점:(Bosu),본점:(Main),부평점:(Bupyeong),정육점:Butcher,식육점:Butcher,푸줏간:Butcher,서점:Bookstore,책방:Bookshop,사진관:Photo Studio,공방:Workshop,제과점:Bakery,과자점:Confectionery,안경점:Optical,안경원:Optical,안경:Optical,화장품:Cosmetics,식당:Sikdang,국밥:Gukbap,돼지국밥:Dwaeji Gukbap,국수:Guksu,칼국수:Kalguksu,밀면:Milmyeon,횟집:Hoetjip,통닭:Tongdak,건어물:Geoneomul,수산:Susan,상회:Sanghoe,분식:Bunsik,김밥:Gimbap,떡볶이:Tteokbokki,어묵:Eomuk,족발:Jokbal,보리밥:Boribap,삼계탕:Samgyetang,곰탕:Gomtang,뒷고기:Dwitgogi,대게:Daege,초장집:Chojangjip,떡방앗간:Tteok Mill,방앗간:Mill,골목:Golmok,할매:Halmae,원조:Wonjo,소문난:Somunnan,명품:Myeongpum,꽈배기:Kkwabaegi,닭강정:Dakgangjeong,호떡:Hotteok,만두:Mandu,찌개:Jjigae,계단:Gyedan,마을:Maeul,러블리:Lovely,강정:Gangjeong,해쉬:Hash,점보:Jumbo,피프티:Fifty,가솔린앤로지스:Gasoline & Roses,골드마인드:Gold Mind,구디너프:Good Enough,그랜드마트:Grand Mart,그랜드쇼핑:Grand Shopping,그로우밀:Grow Meal,글라스미렌즈미:Glass Me Lens Me,노모어:No More,노스:North,노아브루어스:Noah Brewers,노아이디어:No Idea,뉴부산:New Busan,뉴욕보틀조선핫도그:New York Bottle Joseon Hot Dog,닉스토어:Nick Store,다운타운프라자:Downtown Plaza,도그룸:Dog Room,드레스:Dress,드림디포:Dream Depot,디센트피어싱:Decent Piercing,레드버켓:Red Bucket,레드존:Red Zone,레드페이스:Red Face,로라스:Lora's,루프트베이스먼트:Luft Basement,리밋바틀샵:Limit Bottle Shop,리본:Ribbon,리치:Rich,리틀어랏:Little A Lot,리틀훅라멘:Little Hook Ramen,마인드브릿지:Mind Bridge,메이로즈:May Rose,모노맨션:Mono Mansion,모닝글로리:Morning Glory,모드하우스:Mode House,몬스터:Monster,미스터:Mister,번아웃:Burnout,블랙스완:Black Swan,블랙티어:Black Tier,빅마더:Big Mother,빅마트:Big Mart,빅사이즈:Big Size,비전:Vision,서브웨이:Subway,솔트:Salt,솔티드웨이브:Salted Wave,쉘박스:Shell Box,스테이프리:Stay Free,스텝커피:Step Coffee,스테레오타입오브부산:Stereotype of Busan,씨사이드주얼리:Seaside Jewelry,아이라이킷:I Like It,아이리스:Iris,아이비:Ivy,아이캔마트:I Can Mart,아임타이:I'm Thai,애프터스쿨폴라로이드클럽:After School Polaroid Club,애프터파티:After Party,앨리스:Alice,어나더문:Another Moon,어바웃라이프:About Life,어바웃러프:About Rough,언네임드아일랜드:Unnamed Island,엉클:Uncle,엔터:Enter,오프온:Off On,올드파파야:Old Papaya,올선데이:All Sunday,온마인:On Mine,온아트:On Art,와우와우:Wow Wow,원바이원:One by One,윙크:Wink,인더문:in the Moon,인디키친:Indie Kitchen,인디펜던트샵:Independent Shop,제로박스:Zero Box,위고:We Go,트리:Tree,칸트:Kant,캔버스다락:Canvas Darak,커널:Kernel,컴어크로스:Come Across,큐트빅:Cute Big,크리미:Creamy,키드마트:Kid Mart,테이블블랑:Table Blanc,텍스쳐:Texture,토이스팟:Toy Spot,트리플에이:Triple A ,트웰브:Twelve,파인드샵:Find Shop,포크밸리미트마켓:Pork Valley Meat Market,시그니처:Signature,시그니쳐:Signature,폰케이스:Phone Case,폴라리스:Polaris,프롬망고:From Mango,프루츠락:Fruits Rock,피클스:Pickles,하이피넛:Hi Peanut,할랄:Halal,헬로우터키:Hello Turkey,힐링하우스:Healing House,히트:Hit,더그레이:The Gray,더그린:The Green,더기네스:The Guinness,더레이지캣:The Lazy Cat,홈패브릭:Home Fabric,패브릭:Fabric,블링크:Blink,레인:Rain,솜사탕:Somsatang,도서관:Library,건재한약품:Herbal Medicine,한약건재:Herbal Medicine,한약품:Herbal Medicine,한방건강원:Herbal Health Shop,건강원:Health Shop,건강녹즙:Green Juice,추출엑기스:Extracts,대패삼겹:Daepae Samgyeop,대패삼겹살:Daepae Samgyeopsal,초벌삼겹:Chobeol Samgyeop,할인매장:Discount Store,수입상가:Import Arcade,수입품코너:Imports,의류:Clothing,숙녀복:Ladieswear,아동복:Kidswear,맞춤속옷:Custom Underwear,어패럴:Apparel,옷집:Clothes,남자옷집:Men's Clothes,신발:Shoes,양말:Socks,이불:Bedding,주방그릇:Kitchenware,지압침대:Acupressure Beds,어린이전문서점:Children's Bookstore,문구화방:Stationery & Art,농약종묘사:Farm Supply,불교사:Buddhist Supplies,혼례음식:Wedding Food,과자가게:Snack Shop,빵집:Bakery,재활용:Recycling,붙임머리:Hair Extensions,남성컷트:Men's Cut,캐리커쳐:Caricature,오디오:Audio,만화카페:Comics Cafe,악세사리:Accessories,타로:Tarot,스파:Spa,탑마트:Top Mart,젤리:Jelly,젤리킹:Jelly King,식품:Foods,건재식품:Geonjae Foods,정육:Butcher,축산:Meats,생선:Fish,야채:Vegetables,과일:Fruit,떡집:Rice Cakes,비빔당면:Bibim Dangmyeon,간장게장:Ganjang Gejang,소머리국밥:Someori Gukbap,충무김밥:Chungmu Gimbap,통통김밥:Tongtong Gimbap,김치국수:Gimchi Guksu,꼬리곰탕:Kkori Gomtang,손칼국수:Son Kalguksu,쌀국수:Pho,투프엉:Tu Phuong,갓반미:Gat Banh Mi,탕후루:Tanghulu,마라탕:Malatang,마라집:Mala House,꿔바로우:Guobaorou,초밥:Sushi,타코야끼:Takoyaki,돼지후라이드:Fried Pork,장어구이:Jangeo-gui,유부전골:Yubu Jeongol,야시장:Night Market,문화마을:Culture Village,기념품숍:Souvenir Shop,상점:Store,엔돌핀:Endorphin,타이드:Tide,솔루션:Solution,코오롱:Kolon,피닉스:Phoenix,제이엔:JN,망미지점:(Mangmi),책방골목점:(Book Alley),샌드월드:Sand World,시스루:See-through,스탠다드번:Standard Bun,스트릿:Street,델리:Deli,보테가:Bottega,누벨르:Nouvelle,패스트뎁트:Past Dept,오컬트:Occult,메종:Maison,바게트:Baguette,제작소:Works,에스에스:SS,스푼:Spoon,마담:Madam,에이지더블유:AGW,엘앤씨:L&C,아방가르드:Avant Garde,이공구에스티:209 ST,입맛대로쿡:Immatdaero Cook,쁘띠룩스:Petit Looks,드래곤:Dragon,카파:Kappa,비즈:Beads,스토리오브라망:Story of Ramang,에프엠:FM,제이엠티:JMT,바우버터아틀리에:Vow Butter Atelier,생선해물:Fish & Seafood,할인마트:Discount Mart,사거리:Four Corners,수산시장:Fish Market`
    .split(',')
    .map(a => a.split(':')),
);
// 붙여 쓴 간판 이름을 읽기 좋게 띄운다. 등호 뒤는 그대로 쓴다
const SP = Object.fromEntries(
  `여행하다 여기서 행복하다|우리밀 발아현미 건강빵|창녕 건재한약품|신토불이 한방건강원|동네방네 땅콩빵|돼지낙원 대패삼겹|재성당 한약건재|현대 의류 할인매장|멸치 삼촌 콩이 언니|금곡도서 어린이전문서점=Geumgok Children's Bookstore|타이드 솔루션 스로쿠미|최가네 대패삼겹살|의령 건재한약품|기능성 맞춤속옷|당그레 양곱창 구이|병과점 아시 해리단|동광동 석기시대 중앙|대성남도 수입상가|인생은 달짝지근|꿔바로우 주는 마라탕|생선 굽는 고양이=Saengseon Gumneun Goyangi|엔돌핀 초벌삼겹|친절한 영희씨|홍씨 생선해물|심봉사 눈뜬 오뎅|물회세상 장어나라|간절한 타로 악세사리|먹고갈래 싸갈래|코오롱 수입상가 피아오|광복 경양식 책방골목점|건강을 파는 가게|빵빵한 빵집|무궁화 수입품코너|진주 건재한약품|멋쟁이 숙녀복|좋은 만남이 있는 곳|제이엔 총각 정육 망미지점|중구 건강녹즙|한양 주방그릇|맑은 건재식품|백세 추출엑기스|대박난 전구점|달려라 청년 커피|어머니 간장게장|진성 재활용|하영이네 튀김집|창녕 떡집|젤리 젤라 젤리킹20|나들가게 서원 탑마트|명품 피닉스 지압침대|충청도 아지매 식당|박영의 보물섬|라미에르 붙임머리|청춘 탕수육|동경 아동복|신세계 수입상가|광성 만물사|금영 양행|광복동 김치국수|금강 스파 구내 이용원|유석이네 과자가게|창작 솜씨방|선운 혼례음식|벤 남성컷트|5번가 할인매장=5th Avenue Discount Store|벙글 벙글|개미 캐리커쳐|초밥 먹고갈래=Chobap Meokgo Gallae|동원 재활용|장수집 추어탕|백년어 서원|삼성 양행|구경하는 집|백돼지 족백 pig 족|해외 할인매장-부평시장|스토리오브라망 동래|백운 건강원|부영 산들초|정가네 한우촌|만수무강 야채|명자 생선|부산바다 샌드월드|사랑의 이름으로|신짜글이 닭발|대단한 탕후루|물레방아 밥상|청금 충무김밥|세규 문구화방|맛뜰안 식품 어묵고|민주 숙녀복|시스루 찐빵|동글 동글|맛있는 고기집|분차카 갓반미|청년 과일|새김 풍경|기장 농약종묘사|의령 불교사|어떨떨 양 분식|이동규 통통김밥|충청 떡 상회|이동규 통통 호떡|대명 소머리국밥|남가네 열정 분식|해동 한약품|해리단길 스탠다드번|타이백 스트릿|송헌집 델리|땡꼬 김빱|통큰 장터|동성 주방|부평동 소문난 일칠 순대집|이화 한우 소머리 곰탕|입구 충전소|뚜꺼비 신발|청도 소머리국밥|보테가 디융스|수정 누벨르|곽민재 가모|라엘 붙임머리|마녀의 마라집|공삼 코스트|타코야끼 코코네|된장 한상|오컬트 소품 옷|국제 상인 짬뽕 족발|보명 필방|희망 양말|삐삐 아동복|깡돼후 깡통시장 돼지후라이드|미친 막창|한아 수입상가|깡통골목 원조 비빔당면|남선 축산|서온 떡방|삶은 향기|태풍 반점 동래|빵 점빵|감천 문화마을 기념품숍|해송 초장|세꼬시 초장|마담 어패럴|동일 금방|낭만 축산|형제 식품|국제 식품 정육|남도 장어구이|너와 사라 해리단길점|영림 맛집|보리네 상점|진심을 담다|메종 랑오르|시간 저장소|바게트 제작소|미아미아 에스에스|별 한 스푼|남자옷집 온도|무국적 신사|어뇽 어뇽|갓 나온 코끼리 닭강정|더 통큰 집|경동 오디오|천일 주방|삼아 양행|금복 용호 통닭|명가 꼬리곰탕|콩쥐 팥쥐|깡돼후 야시장|모녹 엘앤씨|구조방 낙지|밝은 세상 안경원|진성 자원|명천하 커피숍|선비 밥상|기장 읍성 한옥|참 곰장어|화개 장터|들깨 시락국밥집|용원 가덕 횟집|미화당 이불|강대감 손칼국수|가야 어패럴|제일 메리야스|동보 선식|서영 옷집|투프엉 쌀국수|흰여울 맛국수|탱자 만화카페|강가 면옥|화국 반점|주책 공사|카파 드래곤|수줍은 비즈|동래 할매 파전|미소 떡방앗간|명지 떡방앗간|깡통골목 할매 유부전골|깡통 사거리 분식|엘카페동광동40계단점=El Cafe (40 Steps)|라보Labo=Labo`
    .split('|')
    .map(a => {
      const [k, v] = a.split('=');
      return [k.replace(/ /g, ''), v || k];
    }),
);
// 외래어로 지은 이름은 원래 말로 되돌린다. 이름 전체가 같을 때만 바꾼다. 가게가 쓰는 정식 표기와 다를 수 있다
const LO = Object.fromEntries(
  `에떼르넬=Eternel|그랏츠=Gratz|엘리스=Ellis|뷰티포인트=Beauty Point|뷰티포인트넘버원=Beauty Point No. 1|제이스백=Jay's Bag|에스925=S925|브이통닭오부자상회=V Tongdak Obuja Sanghoe|깡통시장바리스타=Kkangtong Market Barista|지오니트=Jio Knit|투파트=Two Part|제이더블유27=JW27|워크=Work|리드=Lead|초이스=Choice|에스케이스마일=SK Smile|컷트클럽=Cut Club|미블레스=Mibless|미다스헤어=Midas Hair|마마세이드=Mama Said|부띠끄M=Boutique M|루나츠커피=Lunatz Coffee|미크무드=Mik Mood|달과6펜스=The Moon and Sixpence|서울프라자=Seoul Plaza|트로브=Trove|부산바다샌드=Busan Bada Sand|프라한=Prahan|앤드=And|에제르헤어=Ezer Hair|스탭인바버샵=Step In Barbershop|보테가디융스=Bottega di Yungs|도핀느=Dauphine|로우앤스윗=Low & Sweet|랏츠=Latz|쿤스트204=Kunst 204|아뜰리에오=Atelier O|리스보아=Lisboa|카페페르멘토=Cafe Fermento|메종랑오르=Maison Langor|제이아트=J Art|네일이쁨=Nail Ippeum|빅스=Bix|칠스=Chills|비바옴므=Viva Homme|후프코퍼레이션=Hoop Corporation|라미에르붙임머리=Lamier Hair Extensions|아레스&마셀=Ares & Marcel|공삼코스트=Gongsam Coast|오블리비아테=Obliviate|헤르츠35=Hertz 35|제이무드=J Mood|브라스웨이서면전포점=Brassway Seomyeon (Jeonpo)|두들리도넛부산전포점=Doodly Donuts Busan (Jeonpo)|키츠=Kitz|디도트=Didot|제이드제이=Jade J|새마을잎플러스=Saemaeul Leaf Plus|프링=Pring|프릭=Frik|웨일즈=Wales|레브제인=Reve Jane|헌트=Hunt|디팍스=Dipax|탑케이스=Top Case|컬리반스=Curlybans|브이=V|위드=With|제이크=Jake|시몬드헤어스튜디오=Simond Hair Studio|피플=People|슈에뜨=Chouette|민트=Mint|스나쿠=Snaku|해피뜨루랜드=Happy True Land|샌드우드=Sandwood|몬트베이글=Mont Bagel|소소플레이=Soso Play|드메르=De Mer|티플레그커피=Tipleg Coffee|마뜰리에=Matelier|바븐=Baben|투쉐프=Two Chef|일레븐=Eleven|어퍼스트리에스=Upper Street S|제일메리야스=Jeil Meriyas|사보이=Savoy|지미=Jimmy|마운티아부산=Mountia Busan|제이클럽=J Club|부평티파니=Bupyeong Tiffany|베티하우스=Betty House|바이오탑=Bio Top|피자1번가=Pizza 1st Street|와이엘글로벌=YL Global|희야home패브릭=Huiya Home Fabric|투윙=Two Wing|인앤빈=In & Bean|살렘=Salem|비엔엘=BNL|비엘=BL|에덴상회신=Eden Sanghoe Sin|데일리팡=Daily Pang|에디커=Ediker|오케이=OK|수미디어=Su Media|비앙카=Bianca|더슈=The Shoe|김쌤뷰티=Kim Ssaem Beauty|알로에=Aloe|샐러드앤펍=Salad & Pub|빅오=Big O|제시뉴욕=Jessi New York|빈티지마리=Vintage Marie|블루페페=Blu Pepe|모리&스톤=Mori & Stone|올팜=All Farm|쿠잉카페=Cooing Cafe|부산스윙=Busan Swing|올림픽슈퍼=Olympic Super|구엘커튼=Guell Curtain|헤어제니=Hair Jenny|이코노=Econo|제이케이=JK|제이케이케이=JKK|뷰티존=Beauty Zone|유니마트한우=Uni Mart Hanu|헤어컷=Haircut|C.D웨어=C.D Wear|카페위고=Cafe Wego|키드마트아동복=Kid Mart Children's Wear|아카식레코드=Akashic Records|바리오=Barrio|디지컴퍼니한다솥=Digi Company Handasot|헤어쥬띠=Hair Jutti|아우어our=Our|로메인=Romaine|리틀어랏=Little a Lot|엉클밥=Uncle Bap|피프티/피프티=Fifty/Fifty|엘라샌드위치타운=Ella Sandwich Town|우미노나미=Umi no Nami|도우=Dough|루비엔리=Ruby n Lee|제이씨엠컴퍼니=JCM Company|밀라나=Milana|유리겔라=Uri Geller|리니모찌=Rini Mochi|씨알알전포점=CRR (Jeonpo)|도라보울=Dora Bowl|바이애비뉴=By Avenue|로제바버샵=Rose Barbershop|케이케이파트너스=KK Partners|트윈에뚜왈=Twin Etoile|고온=Go-on|헤이온=Hey On|쿤엔카츠=Kun n Katsu|유쏘풀전포=You So Full Jeonpo|칸타이=Kan Thai|벨루어케이크=Velour Cake|코코마랑=Coco Marang|진주얼리=Jin Jewelry|쏘쏘사라다부산=Soso Sarada Busan|쏘쏘사라다=Soso Sarada|쿠마노스시=Kuma no Sushi|이젤=Easel|웍헤이=Wok Hei|라벨라=La Bella|20데이=20 Day|웰컴포=Welcome Pho|빅사이즈점이네언니=Big Size Jeomine Eonni|케에키젤라또=Keki Gelato|디데이=D-Day|로이=Roy|제니마켓=Jenny Market|올킬=All Kill|피멜제이=Pimel J|쥬빌라떼=Jubilatte|더미니니=The Minini|폰짝꿍=Phone Jjakkung|스튜디오씨씨알=Studio CCR|코이시=Koishi|젤라마시또=Gela Masitto|카피쿡=Copy Cook|무슈부부커피스탠드부산=Monsieur Bubu Coffee Stand Busan|파파팟=Papa Pot|릿커피=Lit Coffee`
    .split('|')
    .map(q => q.split('=')),
);
const MX = Math.max(...Object.keys(W).map(k => k.length));
export const rom = t =>
  LO[t] ||
  (SP[t] || t)
    .replace(/[가-힣]+/g, w => {
      const o = [];
      let r = '';
      const fl = () => {
        if (!r) return;
        if (r.length == 1 && o.length && !/\)$/.test(o[o.length - 1]))
          o[o.length - 1] += r == '점' ? ' Branch' : spell(r);
        else o.push(cap(spell(r)));
        r = '';
      };
      for (let i = 0; i < w.length;) {
        let k = Math.min(MX, w.length - i);
        while (k > 0 && !W[w.slice(i, i + k)]) k--;
        if (k) {
          fl();
          o.push(W[w.slice(i, i + k)]);
          i += k;
        } else r += w[i++];
      }
      fl();
      return '\u0001' + o.join(' ') + '\u0001';
    })
    .replace(/\u0001+([A-Za-z0-9(])/g, ' $1')
    .replace(/([A-Za-z0-9)])\u0001+/g, '$1 ')
    .replace(/\u0001/g, '')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s+([.,!?;)])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
// 길 이름. 로, 길, 번길은 붙임표로 뗀다
const road = w => {
  if (!/[가-힣]/.test(w)) return w;
  const m = /^(.*?)(\d*)(대로|로|길)?(?:(\d+)(번)(가|나|다|라)?길)?$/.exec(w),
    T = { 대로: 'daero', 로: 'ro', 길: 'gil' },
    K = { 가: 'ga', 나: 'na', 다: 'da', 라: 'ra' };
  if (!m || (!m[1] && !m[2])) return cap(spell(w));
  let r = cap(spell(m[1])) + (m[2] ? (m[1] ? ' ' : '') + m[2] : '');
  if (m[3]) r += '-' + T[m[3]];
  if (m[4]) r += ` ${m[4]}beon${m[6] ? `(${K[m[6]]})` : ''}-gil`;
  return /읍$|면$/.test(w) ? cap(spell(w.slice(0, -1))) + (w.endsWith('읍') ? '-eup' : '-myeon') : r;
};
export const romAd = (s, G) =>
  s
    .split(' ')
    .map(w => G[w] || road(w))
    .reverse()
    .join(', ');
