// 기록을 적어 두는 곳. 브라우저가 저장을 막아 두면(쿠키 전체 차단, 다른 사이트 안에 끼운 창, 일부 앱 안 브라우저) 저장소를 건드리는 것만으로 오류가 난다.
// 그럴 때도 게임은 열려야 하므로 이 탭에서만 기억한다. 새로고침해도 남게 window.name에 적고, 아주 큰 것(밤 엽서)은 메모리에만 둔다
const real = n => {
  try {
    const s = window[n];
    s.getItem('');
    return s;
  } catch {
    return null;
  }
};
const tab = () => {
  const K = 'busan-golmok:';
  let m = {};
  try {
    if (window.name.startsWith(K)) m = JSON.parse(window.name.slice(K.length));
  } catch {}
  const put = () => {
    try {
      window.name = K + JSON.stringify(Object.fromEntries(Object.entries(m).filter(e => e[1].length < 4e5)));
    } catch {}
  };
  return {
    getItem: k => (k in m ? m[k] : null),
    setItem(k, v) {
      m[k] = String(v);
      put();
    },
    removeItem(k) {
      delete m[k];
      put();
    },
  };
};
const a = real('localStorage'),
  b = real('sessionStorage'),
  t = a && b ? null : tab();
export const LS = a || t,
  SS = b || t,
  kept = !!a;
