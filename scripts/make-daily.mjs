// 오늘의 퍼즐 21개 만들기 → data/daily.json. 날짜마다 하나씩 돌아가며 나온다 (21일마다 한 바퀴).
//   실행: npm run daily
// 난이도: 자동 플레이 첫 시도 성공률 60% 정도 (보통 레벨 30~40 사이쯤)
import fs from 'node:fs';
import { build } from './make-levels.mjs';

const PATTERNS = ['bottom', 'diamond', 'x', 'frame2', 'cross', 'hourglass', 'center', 'twin', 'lower', 'zigzag', 'stairs', 'corners', 'ring', 'pillars', 'random', 'arrow', 'vstripes', 'hstripes', 'checker', 'frame', 'diamond'];
const GOALS = ['gem', 'wood', 'both', 'score', 'gem', 'both', 'wood'];
const out = [];
for (let k = 0; k < 21; k++) {
  const goal = GOALS[k % GOALS.length];
  const gen = { pattern: PATTERNS[k], density: 0.5 };
  if (goal === 'gem') gen.gems = 7 + (k % 3);
  if (goal === 'wood') Object.assign(gen, { woods: 8 + (k % 3), woodGems: k % 2 ? 2 : 0 });
  if (goal === 'both') Object.assign(gen, { gems: 4, woods: 6, woodGems: 2 });
  if (goal === 'score') gen.woods = 3;
  const spec = { id: 1001 + k, goal, score: 1000 + (k % 3) * 50, pool: 'normal', target: 0.6, difficulty: 'normal', gen };
  const lv = build(spec);
  if (!lv) {
    console.log(`오늘의 퍼즐 ${k + 1}: 맞는 판을 못 찾음`);
    continue;
  }
  out.push(lv);
  console.log(`오늘의 퍼즐 ${String(k + 1).padStart(2)}  블록 ${lv.moves}개  목표 ${JSON.stringify(lv.goals)}  성공률 ${lv._rate}%`);
}
fs.writeFileSync(new URL('../data/daily.json', import.meta.url), JSON.stringify({ _note: '오늘의 퍼즐. 날짜마다 하나씩 차례로 나온다. npm run daily로 다시 만든다.', levels: out }, null, 1));
console.log(`끝: ${out.length}개`);
