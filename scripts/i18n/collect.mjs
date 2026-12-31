// 화면에 나오는 한국어 글을 코드(src)와 data/에서 모두 찾아, 7개 사전에 빠진 것·안 쓰는 것을 알려 준다: npm run i18n
//  --list : 전체 원문을 어디에 쓰는지와 함께 JSON으로 출력 (번역할 때)
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const HAN = /[가-힣]/;
export const LANGS = ['en', 'ja', 'zh-Hant', 'de', 'fr', 'es', 'pt'];
// 코드가 조각을 이어 만드는 글
const EXTRA = { '{0}시간 {1}분': '무한 하트 시간: 2시간 30분', '{0} 켬': '설정 단추: 효과음 켬', '{0} 끔': '설정 단추: 효과음 끔', '로켓 {0}': '연승 선물 목록: 로켓 1', '망치 {0}': '연승 선물 목록: 망치 1', '블록 퍼즐 (가제)': '브라우저 탭 제목 (임시 이름)' };
// 번역하지 않는 글: 시험용 단추, 언어 이름, 음악 이름, 내부에서만 쓰는 조각
const SKIP = new Set(['시험용 (출시판에는 없음)', '레벨 모두 열기', '코인 +1,000', '하트 0개로', '처음부터 다시', '한국어', ' 시작', '켬', '끔', '꽃길 산책', '통통 퍼즐']);

const found = new Map(); // 원문 → 쓰는 곳
const add = (s, where) => {
  if (HAN.test(s) && !SKIP.has(s) && !found.has(s)) found.set(s, where);
};

// 따옴표 글만 뽑는 작은 읽개 (주석은 건너뜀). `…${식}…` 은 {0} {1} 로
function scan(src, file) {
  let i = 0;
  const line = () => src.slice(0, i).split('\n').length;
  const code = (end) => {
    while (i < src.length) {
      const c = src[i];
      if (end && c === end) return;
      if (c === '/' && src[i + 1] === '/') while (i < src.length && src[i] !== '\n') i++;
      else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i) + 2;
      else if (c === '/' && /[=(,:[!&|?{};\n]\s*$/.test(src.slice(Math.max(0, i - 20), i))) {
        i++;
        for (let cls = false; i < src.length && (cls || src[i] !== '/'); i++) {
          if (src[i] === '\\') i++;
          else if (src[i] === '[') cls = true;
          else if (src[i] === ']') cls = false;
        }
        i++;
      } else if (c === "'" || c === '"') {
        const at = line();
        let s = '';
        for (i++; src[i] !== c; i++) s += src[i] === '\\' ? (i++, src[i] === 'n' ? '\n' : src[i]) : src[i];
        i++;
        add(s, `${file}:${at}`);
      } else if (c === '`') {
        const at = line();
        let s = '', n = 0;
        for (i++; src[i] !== '`'; ) {
          if (src[i] === '\\') {
            s += src[i + 1] === 'n' ? '\n' : src[i + 1];
            i += 2;
          } else if (src[i] === '$' && src[i + 1] === '{') {
            i += 2;
            code('}');
            i++;
            s += `{${n++}}`;
          } else s += src[i++];
        }
        i++;
        add(s, `${file}:${at}`);
      } else if (c === '{') {
        i++;
        code('}');
        i++;
      } else i++;
    }
  };
  code();
}
for (const f of fs.readdirSync(path.join(root, 'src'), { recursive: true })) if (f.endsWith('.js') && !f.startsWith('i18n')) scan(fs.readFileSync(path.join(root, 'src', f), 'utf8'), f);
for (const f of fs.readdirSync(path.join(root, 'data'))) {
  const walk = (o, p) => {
    if (typeof o === 'string') add(o, `data/${f} ${p}`);
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k[0] !== '_') walk(v, `${p}.${k}`);
  };
  walk(JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8')), '');
}
for (const [s, w] of Object.entries(EXTRA)) add(s, w);

if (process.argv.includes('--list')) console.log(JSON.stringify(Object.fromEntries(found), null, 1));
else {
  let bad = 0;
  const slots = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join('');
  const chars = JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/font-chars.json'), 'utf8'));
  for (const l of LANGS) {
    const d = JSON.parse(fs.readFileSync(path.join(root, `src/i18n/${l}.json`), 'utf8'));
    const miss = [...found.keys()].filter((k) => !d[k]);
    const old = Object.keys(d).filter((k) => !found.has(k));
    const slot = Object.keys(d).filter((k) => slots(k) !== slots(d[k]));
    const han = Object.keys(d).filter((k) => HAN.test(d[k]));
    const glyph = [...new Set(Object.values(d).join(''))].filter((c) => c >= ' ' && !(chars[l] || chars.latin).includes(c));
    if (glyph.length) console.log(`${l}: 글꼴에 없는 글자 ${glyph.join('')} → scripts/i18n/fonts.py 다시`);
    bad += glyph.length + miss.length + slot.length + han.length;
    console.log(`${l}: ${Object.keys(d).length}개 · 빠진 글 ${miss.length} · 안 쓰는 글 ${old.length} · 자리표 다름 ${slot.length} · 한글 남음 ${han.length}`);
    for (const k of [...miss, ...slot, ...han]) console.log('   ', JSON.stringify(k), found.get(k) || '');
    for (const k of old) console.log('    (안 씀)', JSON.stringify(k));
  }
  process.exitCode = bad ? 1 : 0;
}
