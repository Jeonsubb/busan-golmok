// 폰에서 게임을 둘러싼 일. 뒤로 가기, 다른 앱에 다녀올 때의 소리, 그래픽 장치가 끊겼을 때, 그림 저장
import { el } from './util.js';
import { _, lang, guess, tag, B0 } from './i18n.js';
import { hush } from './audio.js';
const $ = i => document.getElementById(i);
// 뒤로 가기를 누르면 열린 창부터 닫는다. 걷는 중이면 한 번 알리고, 잇따라 누르면 나간다
// 화면을 누를 때 빈 기록을 두 칸까지 채워 둔다. 손대지 않고 채운 칸은 크롬이 건너뛴다
export function back(G, ui) {
  const dep = () => history.state?.g || 0;
  let d0 = dep(),
    arm = 0;
  addEventListener(
    'click',
    () => {
      try {
        while (d0 < 2) history.pushState({ g: ++d0 }, '');
      } catch {}
    },
    true,
  );
  addEventListener('popstate', () => {
    const d = dep(),
      fw = d >= d0;
    d0 = d;
    if (fw) return;
    const h = $('hold');
    if (h) return h.remove();
    if (ui.key('Escape') || ui.workKey('Escape', 1) || G.lock || G.sw() || G.gr()) return;
    if (G.mode != 'title' && Date.now() - arm > 2600) {
      arm = Date.now();
      return ui.toast(_('한 번 더 누르면 게임에서 나가요'));
    }
    history.go(-d - 1);
  });
}
// 다른 앱으로 가거나 화면을 끄면 소리를 멈추고 기록을 남긴다. 전화를 받고 오면 소리가 꺼져 있을 수 있어 화면을 누를 때 다시 켠다
export function rest(G) {
  const f = () => {
    hush(document.hidden);
    if (document.hidden && G.mode == 'play') G.store();
  };
  document.addEventListener('visibilitychange', f);
  addEventListener('pagehide', () => hush(true));
  addEventListener('pageshow', f);
  addEventListener('pointerup', () => document.hidden || hush(false), true);
}
// 그래픽 장치가 끊기면 잠깐 기다려 보고, 돌아오지 않으면 다시 열게 한다
export function lost(cv, G) {
  let t = 0;
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    clearTimeout(t);
    t = setTimeout(() => {
      if ($('lost')) return;
      try {
        G.store();
      } catch {}
      const d = el('div');
      d.id = 'lost';
      d.innerHTML = `<p>${_('화면이 끊겼어요. 다시 열면 이어서 할 수 있어요.')}</p><button class="b pri lg">${_('다시 열기')}</button>`;
      d.querySelector('button').onclick = () => location.reload();
      document.body.append(d);
    }, 3500);
  });
  cv.addEventListener('webglcontextrestored', () => {
    clearTimeout(t);
    $('lost')?.remove();
  });
}
// 3D를 못 여는 브라우저. 말 표를 받기 전이라 미리 적어 둔 글을 쓴다
export function nogl() {
  lang.v = guess(navigator.languages?.length ? navigator.languages : [navigator.language || 'ko']);
  document.documentElement.lang = tag();
  const b = B0[lang.v] || [
    _('부산 골목 한 바퀴'),
    '',
    _(
      '이 브라우저는 3D 화면을 열지 못해요. 크롬이나 사파리 최신 버전으로 열어 주세요. 컴퓨터라면 브라우저 설정에서 그래픽 가속이 켜져 있는지도 봐 주세요.',
    ),
  ];
  document.title = document.querySelector('#load b').textContent = b[0];
  document.querySelector('#load u')?.remove();
  $('ldt').textContent = b[2];
}
// 그림 저장. 아이폰은 내려받은 그림이 사진첩에 들어가지 않아서 보내기 창을 연다. 카카오톡이나 위챗 안쪽 브라우저는 내려받기가 막혀 있어서 그림을 띄우고 길게 눌러 저장하게 한다
export async function keep(c, n) {
  const b = await new Promise(r => c.toBlob(r, 'image/png'));
  if (!b) return;
  const U = navigator.userAgent,
    ios = /iP(hone|ad|od)/.test(U) || (/Macintosh/.test(U) && navigator.maxTouchPoints > 1),
    inn =
      /KAKAOTALK|MicroMessenger|NAVER\(|Instagram|FBA[NV]|\bLine\/|DaumApps|; wv\)/.test(U) ||
      (ios && !/Safari\//.test(U));
  if (ios || inn) {
    const f = new File([b], n, { type: 'image/png' });
    let ok = false;
    try {
      ok = !!navigator.canShare?.({ files: [f] });
    } catch {}
    if (ok)
      try {
        return await navigator.share({ files: [f] });
      } catch (e) {
        if (e?.name == 'AbortError') return;
      }
  }
  if (inn) {
    $('hold')?.remove();
    const d = el('div');
    d.id = 'hold';
    d.innerHTML = `<img alt="" src="${c.toDataURL('image/jpeg', 0.92)}"><p>${_('그림을 길게 누르면 저장할 수 있어요')}</p><button class="b lg">${_('닫기')}</button>`;
    d.onclick = e => {
      if (e.target.tagName != 'IMG') d.remove();
    };
    return document.body.append(d);
  }
  const a = el('a');
  a.href = URL.createObjectURL(b);
  a.download = n;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4e3);
}
// 남에게 보낼 주소. 올릴 때 골목별 미리보기를 만들어 두었으면 그쪽을 준다. 카카오톡에 붙이면 그 골목 그림이 뜬다
export const far = u => {
  const a = document.querySelector('meta[name="golmok-a"]')?.content,
    m = /^(.*?)#(\w+)(?:\/(.+))?$/.exec(u);
  return a && m ? new URL(a + m[2] + '.html', m[1]).href + (m[3] ? '#' + m[3] : '') : u;
};
export async function copy(t, box) {
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    const e = el('textarea');
    e.value = t;
    box.append(e);
    e.select();
    document.execCommand('copy');
    e.remove();
  }
}
