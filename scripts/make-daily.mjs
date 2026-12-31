// 오늘의 퍼즐 → data/daily.json. 날짜마다 하나씩 돌아가며 나온다.
//   실행: npm run daily
// 난이도: 자동 플레이 첫 시도 성공률 60% 정도 (보통 레벨 30~40 사이쯤)
// 장애물 판: needs = 그 장애물을 처음 배우는 레벨. 그 레벨을 깬 사람에게만 나온다
//   (아직 안 배운 장애물이 오늘의 퍼즐에 먼저 나오지 않게).
import fs from 'node:fs';
import { build } from './make-levels.mjs';

// [목표, 판 만들기, 처음 배우는 레벨, 시한폭탄 숫자]
const LIST = [
  ['gem', { pattern: 'bottom', gems: 7 }],
  ['wood', { pattern: 'diamond', woods: 8 }],
  ['ice', { pattern: 'bottom', ices: 5 }, 21],
  ['both', { pattern: 'frame2', gems: 4, woods: 6, woodGems: 2 }],
  ['score', { pattern: 'cross', woods: 3 }],
  ['vine', { pattern: 'center', vines: 4 }, 31],
  ['gem', { pattern: 'hourglass', gems: 8 }],
  ['wood', { pattern: 'twin', woods: 9, woodGems: 2 }],
  [['gem', 'ice'], { pattern: 'lower', gems: 4, ices: 4, stones: 2 }, 41],
  ['both', { pattern: 'zigzag', gems: 4, woods: 6, woodGems: 2 }],
  ['timer', { pattern: 'bottom', timers: 2 }, 51, 10],
  ['gem', { pattern: 'stairs', gems: 7 }],
  ['snow', { pattern: 'mountain', snows: 6 }, 61],
  ['wood', { pattern: 'corners', woods: 8 }],
  ['lock', { pattern: 'bottom', locks: 3, keys: 1 }, 71],
  ['score', { pattern: 'ring', woods: 3 }],
  [['wood', 'ice'], { pattern: 'pillars', woods: 5, ices: 4 }, 21],
  ['gem', { pattern: 'arrow', gems: 8 }],
  [['gem', 'vine'], { pattern: 'twin', gems: 4, vines: 3 }, 31],
  ['both', { pattern: 'vstripes', gems: 4, woods: 6, woodGems: 2 }],
  [['wood', 'timer'], { pattern: 'lower', woods: 5, timers: 1, stones: 2 }, 51, 14],
  ['wood', { pattern: 'frame', woods: 9 }],
  [['gem', 'snow'], { pattern: 'flake', gems: 4, snows: 5 }, 61],
  [['snow', 'lock'], { pattern: 'lower', snows: 4, locks: 3, keys: 1 }, 71],
];
const out = [];
LIST.forEach(([goal, g, needs = 0, timer], k) => {
  const gen = { density: 0.5, ...g };
  const spec = { id: 1001 + k, goal, score: 1000 + (k % 3) * 50, pool: 'normal', target: 0.6, difficulty: 'normal', gen, ...(timer ? { timer } : {}) };
  const lv = build(spec);
  if (!lv) {
    console.log(`오늘의 퍼즐 ${k + 1}: 맞는 판을 못 찾음`);
    return;
  }
  // 나무 상자는 레벨 11에서 배운다
  const from = needs || (/[wv]/.test((lv.board || []).join('')) ? 11 : 0);
  if (from) lv.needs = from;
  out.push(lv);
  console.log(`오늘의 퍼즐 ${String(k + 1).padStart(2)}  블록 ${lv.moves}개  목표 ${JSON.stringify(lv.goals)}  ${needs ? needs + '레벨부터  ' : ''}성공률 ${lv._rate}%`);
});
fs.writeFileSync(new URL('../data/daily.json', import.meta.url), JSON.stringify({ _note: '오늘의 퍼즐. 날짜마다 하나씩 차례로 나온다. needs = 이 레벨을 깨야 나오는 판(장애물을 배운 뒤). npm run daily로 다시 만든다.', levels: out }, null, 1));
console.log(`끝: ${out.length}개`);
