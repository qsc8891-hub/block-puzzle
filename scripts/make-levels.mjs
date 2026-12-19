// 레벨 만들기 (지금 60개): 판 모양(패턴)과 목표를 정하고, 자동 플레이로 "첫 시도 성공률"이 목표에 맞도록 블록 수를 고른다.
//   실행: npm run levels  → data/levels.json
//   레벨을 손으로 고치고 싶으면 data/levels.json을 바로 고쳐도 된다 (npm run check로 성공률 다시 재기)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadPieces, PuzzleGame, Rng, N } from '../src/game/engine.js';
import { playOut } from '../src/game/bot.js';

const pieces = loadPieces(JSON.parse(fs.readFileSync(new URL('../data/pieces.json', import.meta.url))));

// 기획서 난이도 곡선: 레벨별 첫 시도 성공률 목표
function targetRate(id) {
  if (id <= 10) return [0.99, 0.99, 0.98, 0.98, 0.96, 0.96, 0.95, 0.94, 0.93, 0.85][id - 1];
  if (id % 10 === 0) return [0.3, 0.27, 0.25][id / 10 - 2] ?? 0.25;
  if (id % 5 === 0) return [0.45, 0.42, 0.4][(id - 15) / 10] ?? 0.4;
  return Math.round((80 - (id - 11) * 0.4)) / 100;
}
function difficulty(id) {
  if (id > 10 && id % 10 === 0) return 'super';
  if (id > 10 && id % 5 === 0) return 'hard';
  return id <= 10 ? 'easy' : 'normal';
}

// ---------- 판 패턴 (어느 칸에 미리 블록을 깔지) ----------
const PATTERNS = {
  bottom: (r) => r >= 5,
  lower: (r) => r >= 4,
  random: () => true,
  frame: (r, c) => r === 0 || c === 0 || r === 7 || c === 7,
  frame2: (r, c) => r <= 1 || c <= 1 || r >= 6 || c >= 6,
  cross: (r, c) => r === 3 || r === 4 || c === 3 || c === 4,
  diamond: (r, c) => Math.abs(r - 3.5) + Math.abs(c - 3.5) <= 4,
  ring: (r, c) => { const d = Math.abs(r - 3.5) + Math.abs(c - 3.5); return d >= 3 && d <= 5; },
  pillars: (r, c) => c === 0 || c === 2 || c === 5 || c === 7,
  checker: (r, c) => (r + c) % 2 === 0,
  corners: (r, c) => (r < 3 || r > 4) && (c < 3 || c > 4),
  center: (r, c) => r >= 2 && r <= 5 && c >= 2 && c <= 5,
  stairs: (r, c) => c <= r,
  vstripes: (r, c) => c % 3 !== 1,
  hstripes: (r) => r % 3 !== 1,
  // 31~ 새 모양
  x: (r, c) => Math.abs(r - c) <= 1 || Math.abs(r + c - 7) <= 1,
  hourglass: (r, c) => Math.abs(c - 3.5) <= Math.abs(r - 3.5) + 0.5,
  twin: (r, c) => r >= 1 && r <= 6 && (c <= 2 || c >= 5),
  zigzag: (r, c) => (Math.floor(r / 2) % 2 === 0 ? c < 5 : c > 2),
  arrow: (r, c) => Math.abs(c - 3.5) <= r - 1 && r <= 4 || (r > 4 && c >= 2 && c <= 5),
};

// 판 만들기 (좌우 대칭). density: 패턴 칸 중 채울 비율
function makeBoard(rng, { pattern = 'random', density = 0.4, gems = 0, woods = 0, woodGems = 0, mirror = true }) {
  const g = Array.from({ length: N }, () => Array(N).fill('.'));
  const inPat = PATTERNS[pattern];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < (mirror ? N / 2 : N); c++) {
      if (inPat(r, c) && rng.next() < density) {
        g[r][c] = 'b';
        if (mirror) g[r][N - 1 - c] = 'b';
      }
    }
  // 처음부터 꽉 찬 줄이 없게
  const breakLines = () => {
    for (let r = 0; r < N; r++) if (g[r].every((x) => x !== '.')) g[r][rng.int(N)] = '.';
    for (let c = 0; c < N; c++) if (g.every((row) => row[c] !== '.')) g[rng.int(N)][c] = '.';
  };
  breakLines();
  breakLines();
  const filled = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] !== '.') filled.push([r, c]);
  // 섞기
  for (let i = filled.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [filled[i], filled[j]] = [filled[j], filled[i]];
  }
  let k = 0;
  const take = (n, ch) => {
    for (let t = 0; t < n && k < filled.length; t++, k++) g[filled[k][0]][filled[k][1]] = ch;
  };
  take(woodGems, 'v');
  take(woods, 'w');
  take(gems, 'g');
  return g.map((row) => row.join(''));
}

function countBoard(board) {
  const s = board.join('');
  return { gem: [...s].filter((x) => x === 'g' || x === 'v').length, wood: [...s].filter((x) => x === 'w' || x === 'v').length };
}

// ---------- 레벨 목록 ----------
// goal: gem(보석 다 모으기) / wood(나무 상자 다 깨기) / both / score
const SPECS = [
  // 1~5: 규칙 익히기 (손으로 그린 판)
  { id: 1, goal: 'gem', pool: 'easy', firstPieces: ['sq2', '2v', '1'], tip: '블록을 끌어다 빈칸에 놓아\n가로줄을 꽉 채워 보세요!',
    board: ['........', '........', '........', '........', '........', '........', 'bbgb..bg', 'gbbb..bb'] },
  { id: 2, goal: 'gem', pool: 'easy', firstPieces: ['sq2', '3h', '2v'], tip: '세로줄도 꽉 차면 지워져요.',
    board: ['gb......', 'bb......', 'bb......', '........', '........', 'gb......', 'bb......', 'bg......'] },
  { id: 3, goal: 'score', score: 150, pool: 'easy', tip: '줄을 지우면 점수가 올라요.\n여러 줄을 한 번에 지우면 훨씬 커요!', board: null },
  { id: 4, goal: 'gem', pool: 'easy', gen: { pattern: 'bottom', density: 0.6, gems: 4 } },
  { id: 5, goal: 'gem', pool: 'easy', firstPieces: ['1', '3h', '2v'], tip: '가로와 세로를 한 번에 지울 수도 있어요.',
    board: ['...b....', '...g....', '...b....', 'bgb.bbgb', '...b....', '...b....', '...g....', '...b....'] },
  { id: 6, goal: 'gem', pool: 'easy', gen: { pattern: 'pillars', density: 0.55, gems: 5 } },
  { id: 7, goal: 'gem', pool: 'easy', gen: { pattern: 'diamond', density: 0.35, gems: 5 } },
  { id: 8, goal: 'score', score: 400, pool: 'easy', gen: { pattern: 'corners', density: 0.45 } },
  { id: 9, goal: 'gem', pool: 'easy', gen: { pattern: 'lower', density: 0.5, gems: 6 } },
  { id: 10, goal: 'gem', pool: 'normal', gen: { pattern: 'frame2', density: 0.45, gems: 6 } },
  // 11~: 나무 상자 등장
  { id: 11, goal: 'wood', pool: 'normal', tip: '나무 상자는 줄과 함께 지우면 깨져요.\n상자를 모두 깨 보세요!', gen: { pattern: 'cross', density: 0.35, woods: 4 } },
  { id: 12, goal: 'both', pool: 'normal', gen: { pattern: 'bottom', density: 0.55, gems: 3, woods: 4 } },
  { id: 13, goal: 'score', score: 700, pool: 'normal', gen: { pattern: 'center', density: 0.5, woods: 4 } },
  { id: 14, goal: 'wood', pool: 'normal', gen: { pattern: 'frame', density: 0.7, woods: 8 } },
  { id: 15, goal: 'gem', pool: 'normal', gen: { pattern: 'random', density: 0.45, gems: 9 } },
  { id: 16, goal: 'wood', pool: 'normal', gen: { pattern: 'stairs', density: 0.45, woods: 6 } },
  { id: 17, goal: 'both', pool: 'normal', tip: '상자 안에 보석이 숨어 있기도 해요.', gen: { pattern: 'center', density: 0.6, gems: 2, woods: 3, woodGems: 3 } },
  { id: 18, goal: 'score', score: 900, pool: 'normal', gen: { pattern: 'vstripes', density: 0.4 } },
  { id: 19, goal: 'gem', pool: 'normal', gen: { pattern: 'diamond', density: 0.4, gems: 7 } },
  { id: 20, goal: 'both', pool: 'hard', gen: { pattern: 'random', density: 0.5, gems: 5, woods: 6, woodGems: 2 } },
  { id: 21, goal: 'gem', pool: 'normal', gen: { pattern: 'hstripes', density: 0.45, gems: 7 } },
  { id: 22, goal: 'wood', pool: 'normal', gen: { pattern: 'diamond', density: 0.45, woods: 9 } },
  { id: 23, goal: 'both', pool: 'normal', gen: { pattern: 'pillars', density: 0.6, gems: 4, woods: 4, woodGems: 2 } },
  { id: 24, goal: 'score', score: 1100, pool: 'normal', gen: { pattern: 'corners', density: 0.6, woods: 4 } },
  { id: 25, goal: 'wood', pool: 'hard', gen: { pattern: 'frame2', density: 0.55, woods: 10, woodGems: 2 } },
  { id: 26, goal: 'gem', pool: 'normal', gen: { pattern: 'lower', density: 0.5, gems: 8 } },
  { id: 27, goal: 'both', pool: 'normal', gen: { pattern: 'lower', density: 0.55, gems: 4, woods: 5 } },
  { id: 28, goal: 'wood', pool: 'normal', gen: { pattern: 'cross', density: 0.55, woods: 8, woodGems: 2 } },
  { id: 29, goal: 'gem', pool: 'normal', gen: { pattern: 'random', density: 0.38, gems: 8 } },
  { id: 30, goal: 'both', pool: 'hard', gen: { pattern: 'ring', density: 0.6, gems: 5, woods: 8, woodGems: 3 } },
  // 31~40: 푸른 바다 뒤쪽 (새 판 모양, 목표 수 조금 늘림)
  { id: 31, goal: 'gem', pool: 'normal', gen: { pattern: 'x', density: 0.45, gems: 7 } },
  { id: 32, goal: 'wood', pool: 'normal', gen: { pattern: 'hourglass', density: 0.5, woods: 8 } },
  { id: 33, goal: 'score', score: 1000, pool: 'normal', gen: { pattern: 'bottom', density: 0.55, woods: 3 } },
  { id: 34, goal: 'both', pool: 'normal', gen: { pattern: 'twin', density: 0.55, gems: 4, woods: 5 } },
  { id: 35, goal: 'wood', pool: 'hard', gen: { pattern: 'frame2', density: 0.6, woods: 10, woodGems: 3 } },
  { id: 36, goal: 'gem', pool: 'normal', gen: { pattern: 'zigzag', density: 0.5, gems: 8 } },
  { id: 37, goal: 'both', pool: 'normal', gen: { pattern: 'diamond', density: 0.5, gems: 4, woods: 6, woodGems: 2 } },
  { id: 38, goal: 'score', score: 1050, pool: 'normal', gen: { pattern: 'checker', density: 0.6 } },
  { id: 39, goal: 'wood', pool: 'normal', gen: { pattern: 'pillars', density: 0.6, woods: 9 } },
  { id: 40, goal: 'both', pool: 'hard', gen: { pattern: 'ring', density: 0.62, gems: 6, woods: 8, woodGems: 3 } },
  // 41~60: 노을 사막
  { id: 41, goal: 'gem', pool: 'normal', gen: { pattern: 'lower', density: 0.55, gems: 9 } },
  { id: 42, goal: 'wood', pool: 'normal', gen: { pattern: 'x', density: 0.5, woods: 9, woodGems: 2 } },
  { id: 43, goal: 'both', pool: 'normal', gen: { pattern: 'center', density: 0.6, gems: 4, woods: 5, woodGems: 2 } },
  { id: 44, goal: 'score', score: 1100, pool: 'normal', gen: { pattern: 'arrow', density: 0.5, woods: 4 } },
  { id: 45, goal: 'gem', pool: 'hard', gen: { pattern: 'random', density: 0.5, gems: 10 } },
  { id: 46, goal: 'wood', pool: 'normal', gen: { pattern: 'stairs', density: 0.55, woods: 9 } },
  { id: 47, goal: 'both', pool: 'normal', gen: { pattern: 'hourglass', density: 0.55, gems: 5, woods: 5, woodGems: 2 } },
  { id: 48, goal: 'score', score: 1150, pool: 'normal', gen: { pattern: 'frame', density: 0.7, woods: 6 } },
  { id: 49, goal: 'gem', pool: 'normal', gen: { pattern: 'cross', density: 0.55, gems: 8 } },
  { id: 50, goal: 'both', pool: 'hard', gen: { pattern: 'frame2', density: 0.6, gems: 6, woods: 9, woodGems: 3 } },
  { id: 51, goal: 'wood', pool: 'normal', gen: { pattern: 'zigzag', density: 0.55, woods: 10 } },
  { id: 52, goal: 'gem', pool: 'normal', gen: { pattern: 'twin', density: 0.55, gems: 9 } },
  { id: 53, goal: 'both', pool: 'normal', gen: { pattern: 'corners', density: 0.6, gems: 5, woods: 6, woodGems: 2 } },
  { id: 54, goal: 'score', score: 1200, pool: 'normal', gen: { pattern: 'diamond', density: 0.5, woods: 5 } },
  { id: 55, goal: 'wood', pool: 'hard', gen: { pattern: 'lower', density: 0.6, woods: 11, woodGems: 3 } },
  { id: 56, goal: 'gem', pool: 'normal', gen: { pattern: 'vstripes', density: 0.5, gems: 9 } },
  { id: 57, goal: 'both', pool: 'normal', gen: { pattern: 'x', density: 0.55, gems: 5, woods: 6, woodGems: 3 } },
  { id: 58, goal: 'score', score: 1250, pool: 'normal', gen: { pattern: 'ring', density: 0.55, woods: 5 } },
  { id: 59, goal: 'gem', pool: 'normal', gen: { pattern: 'hourglass', density: 0.55, gems: 10 } },
  { id: 60, goal: 'both', pool: 'hard', gen: { pattern: 'random', density: 0.55, gems: 7, woods: 10, woodGems: 4 } },
];

// ---------- 성공률 재기 ----------
// 자동 플레이 RUNS판. 판마다 흔들림(noise)을 다르게 해서 여러 실력의 사람을 흉내 낸다.
const RUNS = Number(process.env.RUNS || 80);
export function winRate(level, runs = RUNS) {
  let wins = 0;
  for (let i = 0; i < runs; i++) {
    const rng = new Rng(1000 + i * 7919);
    const noise = 2 + (i % 7) * 2; // 2 ~ 14
    const g = new PuzzleGame({ level, pieces });
    if (playOut(g, rng, noise)) wins++;
  }
  return wins / runs;
}

function goalsFor(spec, board) {
  const cnt = countBoard(board);
  if (spec.goal === 'gem') return { gem: cnt.gem };
  if (spec.goal === 'wood') return { wood: cnt.wood };
  if (spec.goal === 'both') return { gem: cnt.gem, wood: cnt.wood };
  return { score: spec.score };
}

export function build(spec) {
  const target = spec.target ?? targetRate(spec.id);
  let bestLevel = null;
  // 판 씨앗을 몇 개 바꿔 보며, 블록 수를 이분 탐색으로 맞춘다
  for (let attempt = 0; attempt < 10; attempt++) {
    const seed = spec.id * 1009 + attempt * 31;
    const rng = new Rng(seed * 3 + 7);
    // 못 깨는 판이면 다음 시도는 조금 덜 채운다
    const gen = spec.gen && { ...spec.gen, density: spec.gen.density * (1 - 0.06 * attempt) };
    const board = spec.board || (gen ? makeBoard(rng, gen) : Array(N).fill('........'));
    const level = {
      id: spec.id, difficulty: spec.difficulty ?? difficulty(spec.id), seed, pool: spec.pool, moves: 60,
      goals: goalsFor(spec, board), board,
      ...(spec.firstPieces ? { firstPieces: spec.firstPieces } : {}),
      ...(spec.tip ? { tip: spec.tip } : {}),
    };
    // 블록을 넉넉히 줘도 못 깨면 다른 판으로
    const wide = winRate(level, 40);
    if (process.env.DEBUG) console.log('  시도', attempt, '블록 60개 성공률', wide, JSON.stringify(level.goals), board.join('/'));
    if (wide < Math.min(0.97, target + 0.1)) continue;
    let lo = 4, hi = 60;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      level.moves = mid;
      if (winRate(level) >= target) hi = mid;
      else lo = mid + 1;
    }
    level.moves = lo;
    if (target >= 0.95) level.moves += 2; // 처음 레벨은 조금 더 넉넉히
    const rate = winRate(level, 160);
    level._rate = Math.round(rate * 100);
    level._target = Math.round(target * 100);
    if (!bestLevel || Math.abs(rate - target) < Math.abs(bestLevel._rate / 100 - target)) bestLevel = { ...level };
    if (Math.abs(rate - target) <= 0.06) break;
  }
  return bestLevel;
}

// 다른 스크립트(make-daily)가 build만 빌려 쓸 때는 아래를 돌리지 않는다
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
// 하나만: npm run levels -- 15 / 범위: npm run levels -- 31-60
const arg = process.argv[2] || '';
if (isMain) {
  const [from, to] = arg.includes('-') ? arg.split('-').map(Number) : arg ? [Number(arg), Number(arg)] : [0, 1e9];
  const out = fs.existsSync(new URL('../data/levels.json', import.meta.url))
    ? JSON.parse(fs.readFileSync(new URL('../data/levels.json', import.meta.url)))
    : { levels: [] };
  const t0 = Date.now();
  for (const spec of SPECS) {
    if (spec.id < from || spec.id > to) continue;
    const lv = build(spec);
    if (!lv) {
      console.log(`레벨 ${spec.id}: 맞는 판을 못 찾음`);
      continue;
    }
    out.levels = out.levels.filter((x) => x.id !== lv.id).concat(lv).sort((a, b) => a.id - b.id);
    console.log(`레벨 ${String(lv.id).padStart(2)} ${lv.difficulty.padEnd(6)} 블록 ${String(lv.moves).padStart(2)}개  목표 ${JSON.stringify(lv.goals)}  성공률 ${lv._rate}% (목표 ${lv._target}%)`);
  }
  out._note = '레벨 목록. board 글자: . 빈칸 / b 블록 / g 보석 든 블록 / w 나무 상자 / v 보석 든 나무 상자. moves = 쓸 수 있는 블록 수. _rate = 자동 플레이 첫 시도 성공률(%). npm run levels로 다시 만든다.';
  fs.writeFileSync(new URL('../data/levels.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log(`끝 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}
