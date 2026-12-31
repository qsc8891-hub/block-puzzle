// 게임 말 고르기 (마총사 방식): 설정에서 고른 말 → 없으면 폰 언어 → 목록에 없으면 영어.
// 켤 때 한 번 정하고, 바꾸면 게임을 다시 켠다. 저장 코드보다 먼저 쓰여서 localStorage를 직접 읽는다.
const KEY = 'blockpuzzle.save.v1';
export const LANGS = ['ko', 'en', 'ja', 'zh-Hant', 'de', 'fr', 'es', 'pt'];
// 고르기 창에 보이는 이름 = 그 말 자기 이름 (번역하지 않음)
export const LANG_NAMES = { ko: '한국어', en: 'English', ja: '日本語', 'zh-Hant': '繁體中文', de: 'Deutsch', fr: 'Français', es: 'Español', pt: 'Português' };

export function fromNavigator(nav) {
  const l = String(nav || '').toLowerCase();
  if (l.startsWith('ko')) return 'ko';
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('zh')) return 'zh-Hant'; // 간체판이 없어서 간체 폰도 번체로
  for (const c of ['de', 'fr', 'es', 'pt']) if (l.startsWith(c)) return c;
  return 'en';
}
function detect() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '').get('lang'); // 주소 ?lang=ja (점검용)
    if (LANGS.includes(q)) return q;
  } catch { /* 주소가 없음 */ }
  try {
    const l = JSON.parse(globalThis.localStorage?.getItem(KEY) || 'null')?.lang;
    if (LANGS.includes(l)) return l;
  } catch { /* 저장이 없음 */ }
  return fromNavigator(globalThis.navigator?.language || 'ko');
}
export const LANG = detect();
export const isKo = LANG === 'ko';
// 숫자 쉼표·날짜 모양은 그 말대로 (1,000 / 1.000)
export const LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', 'zh-Hant': 'zh-TW', de: 'de-DE', fr: 'fr-FR', es: 'es-MX', pt: 'pt-BR' }[LANG];
