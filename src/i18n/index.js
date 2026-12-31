// 다른 나라 말 (마총사 src/i18n을 줄여서 가져옴).
//  코드와 data/는 한국어 그대로 쓰고, 화면에 글을 쓰는 순간(Phaser 글 setText) 사전대로 바꾼다.
//  사전 src/i18n/<말>.json = { "한국어 원문": "번역" }. 숫자·이름이 들어가는 자리는 {0} {1}.
//  새 화면 글을 넣으면: npm run i18n (사전에 없는 글 찾기) → 7개 사전에 다 넣기 (용어 docs/번역_기준/<말>.md)
//  Phaser 글이 아닌 곳(폰 알림·메일·글자 폭 재기)만 tr()을 직접 부른다.
import { LANG, LANGS, LANG_NAMES, isKo, LOCALE } from './lang.js';
import { DICT } from './dictLoad.js';

export { LANG, LANGS, LANG_NAMES, isKo, LOCALE };
export const NO_TR = '\u2063'; // 이 글자로 시작하는 글은 번역하지 않음 (언어 이름)
const HAN = /[가-힣]/;
const NUM = /^[\d.,\u00a0\u202f+\-×%~/: ]+$/;

// {0}이 든 원문 → 정규식. 글자가 많은 것(더 자세한 것)부터 맞춰 본다
const TPL = [];
for (const [ko, out] of Object.entries(DICT || {})) {
  if (!/\{\d+\}/.test(ko)) continue;
  const parts = ko.split(/\{(\d+)\}/);
  const order = [];
  let re = '^';
  parts.forEach((p, i) => {
    if (i % 2 === 0) re += p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    else {
      re += '([\\s\\S]+?)';
      order.push(Number(p));
    }
  });
  TPL.push({ re: new RegExp(re + '$'), order, out, lit: parts.filter((_, i) => i % 2 === 0).join('').length });
}
TPL.sort((a, b) => b.lit - a.lit);

const cache = new Map();
const missing = new Set();

export function tr(s) {
  if (typeof s !== 'string') return s;
  if (s[0] === NO_TR) return s.slice(1);
  if (!DICT || !HAN.test(s)) return s;
  let out = cache.get(s);
  if (out !== undefined) return out;
  out = find(s, 0);
  if (out === undefined) {
    missing.add(s);
    out = s;
  }
  if (cache.size > 3000) cache.clear();
  cache.set(s, out);
  return out;
}

function find(s, depth) {
  if (!HAN.test(s)) return s;
  if (DICT[s] !== undefined) return DICT[s];
  if (depth > 3) return undefined;
  for (const t of TPL) {
    const m = t.re.exec(s);
    if (!m) continue;
    const vals = {};
    const ok = t.order.every((n, i) => (vals[n] = find(m[i + 1], depth + 1)) !== undefined);
    if (ok) return one(t.out.replace(/\{(\d+)\}/g, (_, n) => vals[n] ?? ''), Object.values(vals));
  }
  // 여러 줄, '·'로 이은 글은 조각마다
  for (const sep of ['\n', ' · ']) {
    if (!s.includes(sep)) continue;
    const bits = s.split(sep).map((b) => find(b, depth + 1));
    if (bits.every((b) => b !== undefined)) return bits.join(sep);
  }
  return undefined;
}

// 수에 따라 바뀌는 말: 번역에 [[1일 때|여러 개일 때]]로 적으면 첫 숫자를 보고 고른다 (프랑스어·브라질어는 0도 하나 꼴)
function one(out, vals) {
  if (!out.includes('[[')) return out;
  const num = vals.map(String).find((v) => NUM.test(v));
  const n = Number(String(num ?? '').replace(/[^\d]/g, ''));
  const single = n === 1 || (n === 0 && (LANG === 'fr' || LANG === 'pt'));
  return out.replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (_, a, b) => (single ? a : b));
}

export function installI18n(Phaser) {
  globalThis.__i18nMissing = () => [...missing];
  if (!DICT) return;
  const P = Phaser.GameObjects.Text.prototype;
  const orig = P.setText;
  P.setText = function (value) {
    return orig.call(this, Array.isArray(value) ? value.map((v) => tr(String(v))) : tr(value));
  };
}

// 화면 숫자 (1,000)
export const num = (n) => n.toLocaleString(LOCALE);
