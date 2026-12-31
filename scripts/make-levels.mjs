// 레벨 만들기 (지금 80개): 판 모양(패턴)과 목표를 정하고, 자동 플레이로 "첫 시도 성공률"이 목표에 맞도록 블록 수를 고른다.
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
  // 61~ 새 모양 (눈꽃 설산)
  mountain: (r, c) => Math.abs(c - 3.5) <= r * 0.6 + 0.5,
  flake: (r, c) => r === c || r + c === 7 || r === 3 || r === 4 || c === 3 || c === 4,
  wave: (r, c) => (r + Math.round(Math.sin(c * 0.9) * 1.5)) % 3 !== 0,
  bowl: (r, c) => r >= 5 || c <= 1 || c >= 6,
};

// 판 만들기 (좌우 대칭). density: 패턴 칸 중 채울 비율
// 장애물: ices 얼음 / vines 덩굴 / stones 돌(좌우 짝으로) / timers 시한폭탄 / snows 눈 더미 / locks 자물쇠 상자 / keys 열쇠 든 블록
function makeBoard(rng, { pattern = 'random', density = 0.4, gems = 0, woods = 0, woodGems = 0, ices = 0, vines = 0, stones = 0, timers = 0, snows = 0, locks = 0, keys = 0, mirror = true }) {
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
  // 돌은 좌우 짝으로 (판 모양이 반듯해 보이게)
  for (let t = 0; t < stones && k < filled.length; k++) {
    const [r, c] = filled[k];
    if (g[r][c] !== 'b') continue;
    g[r][c] = 's';
    t++;
    if (t < stones && g[r][N - 1 - c] === 'b') {
      g[r][N - 1 - c] = 's';
      t++;
    }
  }
  // 장애물·보석은 많이 찬 줄부터 (지울 수 있는 자리에 있어야 공평하다)
  const rowN = g.map((row) => row.filter((x) => x !== '.').length);
  const colN = [...Array(N)].map((_, c) => g.filter((row) => row[c] !== '.').length);
  const rest = filled
    .filter(([r, c]) => g[r][c] === 'b')
    .map(([r, c]) => ({ r, c, v: Math.max(rowN[r], colN[c]) + rng.next() * 3 }))
    .sort((a, b) => b.v - a.v)
    .map(({ r, c }) => [r, c]);
  k = 0;
  const put = (n, ch) => {
    for (let t = 0; t < n && k < rest.length; t++, k++) g[rest[k][0]][rest[k][1]] = ch;
  };
  put(keys, 'k'); // 열쇠는 가장 지우기 쉬운 자리에
  put(timers, 't');
  put(locks, 'l');
  put(ices, 'i');
  put(snows, 'o');
  put(vines, 'n');
  put(woodGems, 'v');
  put(woods, 'w');
  put(gems, 'g');
  return g.map((row) => row.join(''));
}

function countBoard(board) {
  const s = [...board.join('')];
  const n = (...ch) => s.filter((x) => ch.includes(x)).length;
  return { gem: n('g', 'v'), wood: n('w', 'v'), ice: n('i'), vine: n('n'), timer: n('t'), snow: n('o'), lock: n('l') };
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
  { id: 8, goal: 'score', score: 400, pool: 'easy', tip: "지운 뒤 블록 3개 안에 또 지우면\n'연속'이 이어져서 점수가 더 커요!", gen: { pattern: 'corners', density: 0.45 } },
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
  // 21~30: 푸른 바다 — 얼음 등장 (21에서 처음, 다음 몇 판에 자주, 그 뒤로 섞기)
  { id: 21, goal: 'ice', pool: 'normal', isNew: 'ice', tip: '얼음은 줄을 두 번 지워야 깨져요.\n처음엔 금만 가요!', gen: { pattern: 'bottom', density: 0.5, ices: 4 } },
  { id: 22, goal: 'wood', pool: 'normal', gen: { pattern: 'diamond', density: 0.45, woods: 9 } },
  { id: 23, goal: ['gem', 'ice'], pool: 'normal', gen: { pattern: 'bottom', density: 0.55, gems: 4, ices: 4 } },
  { id: 24, goal: 'score', score: 1100, pool: 'normal', gen: { pattern: 'corners', density: 0.6, ices: 4 } },
  { id: 25, goal: 'ice', pool: 'hard', gen: { pattern: 'random', density: 0.55, ices: 7 } },
  { id: 26, goal: 'gem', pool: 'normal', gen: { pattern: 'lower', density: 0.5, gems: 8 } },
  { id: 27, goal: ['wood', 'ice'], pool: 'normal', gen: { pattern: 'lower', density: 0.55, woods: 4, ices: 4 } },
  { id: 28, goal: 'wood', pool: 'normal', gen: { pattern: 'cross', density: 0.55, woods: 8, woodGems: 2 } },
  { id: 29, goal: ['gem', 'ice'], pool: 'normal', gen: { pattern: 'bottom', density: 0.6, gems: 4, ices: 4 } },
  { id: 30, goal: ['gem', 'wood', 'ice'], pool: 'hard', gen: { pattern: 'ring', density: 0.6, gems: 4, woods: 5, woodGems: 2, ices: 4 } },
  // 31~40: 푸른 바다 뒤쪽 — 덩굴 등장
  { id: 31, goal: 'vine', pool: 'normal', isNew: 'vine', tip: '덩굴은 아무것도 못 지우면\n옆 빈칸으로 번져요. 빨리 지워요!', gen: { pattern: 'center', density: 0.45, vines: 3 } },
  { id: 32, goal: 'wood', pool: 'normal', gen: { pattern: 'hourglass', density: 0.5, woods: 8 } },
  { id: 33, goal: 'vine', pool: 'normal', gen: { pattern: 'x', density: 0.45, vines: 5 } },
  { id: 34, goal: ['gem', 'vine'], pool: 'normal', gen: { pattern: 'twin', density: 0.55, gems: 4, vines: 3 } },
  { id: 35, goal: 'ice', pool: 'hard', gen: { pattern: 'frame2', density: 0.6, ices: 9 } },
  { id: 36, goal: 'gem', pool: 'normal', gen: { pattern: 'zigzag', density: 0.5, gems: 7, vines: 2 } },
  { id: 37, goal: ['wood', 'vine'], pool: 'normal', gen: { pattern: 'diamond', density: 0.5, woods: 5, woodGems: 1, vines: 3 } },
  { id: 38, goal: 'score', score: 1050, pool: 'normal', gen: { pattern: 'lower', density: 0.5, vines: 2 } },
  { id: 39, goal: ['ice', 'vine'], pool: 'normal', gen: { pattern: 'pillars', density: 0.55, ices: 5, vines: 3 } },
  { id: 40, goal: ['gem', 'ice', 'vine'], pool: 'hard', gen: { pattern: 'ring', density: 0.6, gems: 4, ices: 5, vines: 3 } },
  // 41~50: 노을 사막 — 돌 등장 (판 모양이 바뀜)
  { id: 41, goal: 'gem', pool: 'normal', isNew: 'stone', tip: '돌은 절대 안 깨져요.\n돌이 있는 줄도 나머지를 채우면 지워져요!', gen: { pattern: 'bottom', density: 0.6, gems: 4, stones: 2 } },
  { id: 42, goal: 'wood', pool: 'normal', gen: { pattern: 'x', density: 0.5, woods: 8, woodGems: 2, stones: 4 } },
  { id: 43, goal: ['gem', 'ice'], pool: 'normal', gen: { pattern: 'center', density: 0.6, gems: 4, ices: 4, stones: 2 } },
  { id: 44, goal: 'score', score: 1100, pool: 'normal', gen: { pattern: 'arrow', density: 0.5, stones: 4 } },
  { id: 45, goal: 'vine', pool: 'hard', gen: { pattern: 'random', density: 0.5, vines: 6, stones: 4 } },
  { id: 46, goal: 'gem', pool: 'normal', gen: { pattern: 'stairs', density: 0.55, gems: 8, stones: 2 } },
  { id: 47, goal: ['gem', 'wood', 'ice'], pool: 'normal', gen: { pattern: 'hourglass', density: 0.55, gems: 4, woods: 4, ices: 3 } },
  { id: 48, goal: 'score', score: 1150, pool: 'normal', gen: { pattern: 'frame', density: 0.7, ices: 4 } },
  { id: 49, goal: ['gem', 'vine'], pool: 'normal', gen: { pattern: 'cross', density: 0.55, gems: 5, vines: 3, stones: 2 } },
  { id: 50, goal: ['gem', 'wood', 'ice'], pool: 'hard', gen: { pattern: 'frame2', density: 0.6, gems: 4, woods: 6, woodGems: 2, ices: 4, stones: 2 } },
  // 51~60: 노을 사막 뒤쪽 — 시한폭탄 등장
  { id: 51, goal: 'timer', pool: 'normal', isNew: 'timer', timer: 8, tip: '시한폭탄 숫자는 블록을 놓을 때마다 줄어요.\n0이 되기 전에 줄과 함께 지워요!', gen: { pattern: 'bottom', density: 0.5, timers: 2 } },
  { id: 52, goal: 'gem', pool: 'normal', timer: 14, gen: { pattern: 'twin', density: 0.55, gems: 7, timers: 1 } },
  { id: 53, goal: ['ice', 'timer'], pool: 'normal', timer: 12, gen: { pattern: 'corners', density: 0.6, ices: 5, timers: 2 } },
  { id: 54, goal: 'score', score: 1200, pool: 'normal', gen: { pattern: 'lower', density: 0.5, stones: 2, vines: 2 } },
  { id: 55, goal: ['wood', 'vine'], pool: 'hard', gen: { pattern: 'lower', density: 0.6, woods: 7, woodGems: 2, vines: 4 } },
  { id: 56, goal: 'gem', pool: 'normal', timer: 12, gen: { pattern: 'vstripes', density: 0.5, gems: 7, timers: 2, stones: 2 } },
  { id: 57, goal: ['gem', 'wood', 'ice'], pool: 'normal', gen: { pattern: 'lower', density: 0.55, gems: 4, woods: 5, woodGems: 2, ices: 4, stones: 2 } },
  { id: 58, goal: 'score', score: 1250, pool: 'normal', timer: 14, gen: { pattern: 'ring', density: 0.55, vines: 3, timers: 1 } },
  { id: 59, goal: ['gem', 'timer'], pool: 'normal', timer: 12, gen: { pattern: 'hourglass', density: 0.55, gems: 7, timers: 2, stones: 2 } },
  { id: 60, goal: ['gem', 'ice', 'vine'], pool: 'hard', timer: 14, gen: { pattern: 'random', density: 0.55, gems: 4, woods: 5, woodGems: 2, ices: 4, vines: 2, timers: 1 } },
  // 61~70: 눈꽃 설산 — 눈 더미 등장 (옆 칸만 지워져도 녹음)
  { id: 61, goal: 'snow', pool: 'normal', isNew: 'snow', tip: '눈 더미는 바로 옆 칸이 지워지기만 해도\n녹아 없어져요!', gen: { pattern: 'bottom', density: 0.5, snows: 5 } },
  { id: 62, goal: ['gem', 'snow'], pool: 'normal', gen: { pattern: 'mountain', density: 0.5, gems: 4, snows: 5 } },
  { id: 63, goal: ['wood', 'snow'], pool: 'normal', gen: { pattern: 'lower', density: 0.55, woods: 5, snows: 6 } },
  { id: 64, goal: 'score', score: 1200, pool: 'normal', gen: { pattern: 'flake', density: 0.45, snows: 6 } },
  { id: 65, goal: ['snow', 'ice'], pool: 'hard', gen: { pattern: 'lower', density: 0.55, ices: 5, snows: 8 } },
  { id: 66, goal: 'gem', pool: 'normal', gen: { pattern: 'bowl', density: 0.55, gems: 7, snows: 4, stones: 2 } },
  { id: 67, goal: ['wood', 'vine'], pool: 'normal', gen: { pattern: 'wave', density: 0.5, woods: 5, woodGems: 1, vines: 3, snows: 3 } },
  { id: 68, goal: 'score', score: 1350, pool: 'normal', timer: 14, gen: { pattern: 'mountain', density: 0.55, snows: 4, timers: 1 } },
  { id: 69, goal: ['gem', 'snow'], pool: 'normal', timer: 12, gen: { pattern: 'hourglass', density: 0.55, gems: 5, snows: 6, timers: 1 } },
  { id: 70, goal: ['gem', 'snow', 'ice'], pool: 'hard', gen: { pattern: 'ring', density: 0.6, gems: 4, snows: 6, ices: 4, stones: 2 } },
  // 71~80: 눈꽃 설산 뒤쪽 — 자물쇠 상자와 열쇠 등장
  { id: 71, goal: 'lock', pool: 'normal', isNew: 'lock', tip: '자물쇠 상자는 열쇠가 든 블록을 지워야 열려요.\n열린 뒤에 줄과 함께 지워요!', gen: { pattern: 'bottom', density: 0.55, locks: 3, keys: 1 } },
  { id: 72, goal: ['gem', 'lock'], pool: 'normal', gen: { pattern: 'mountain', density: 0.55, gems: 4, locks: 3, keys: 1 } },
  { id: 73, goal: ['snow', 'lock'], pool: 'normal', gen: { pattern: 'lower', density: 0.55, snows: 5, locks: 3, keys: 1 } },
  { id: 74, goal: 'score', score: 1400, pool: 'normal', gen: { pattern: 'flake', density: 0.5, locks: 2, keys: 1, snows: 3 } },
  { id: 75, goal: ['lock', 'ice'], pool: 'hard', gen: { pattern: 'lower', density: 0.55, locks: 4, keys: 1, ices: 4 } },
  { id: 76, goal: 'gem', pool: 'normal', gen: { pattern: 'bowl', density: 0.55, gems: 7, snows: 4, stones: 2 } },
  { id: 77, goal: ['wood', 'lock'], pool: 'normal', gen: { pattern: 'wave', density: 0.55, woods: 5, woodGems: 1, locks: 3, keys: 1 } },
  { id: 78, goal: 'score', score: 1300, pool: 'normal', timer: 14, gen: { pattern: 'bottom', density: 0.5, vines: 2, timers: 1, snows: 3 } },
  { id: 79, goal: ['gem', 'lock', 'snow'], pool: 'normal', gen: { pattern: 'hourglass', density: 0.55, gems: 4, locks: 3, keys: 1, snows: 4 } },
  { id: 80, goal: ['gem', 'lock', 'snow'], pool: 'hard', gen: { pattern: 'lower', density: 0.6, gems: 4, locks: 3, keys: 1, snows: 4, ices: 2 } },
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

// goal: 'gem' / 'wood' / 'both'(보석+상자) / 'score' / 또는 목록 ['gem', 'ice'] (ice 얼음, vine 덩굴, timer 시한폭탄)
function goalsFor(spec, board) {
  const cnt = countBoard(board);
  if (spec.goal === 'score') return { score: spec.score };
  const keys = spec.goal === 'both' ? ['gem', 'wood'] : Array.isArray(spec.goal) ? spec.goal : [spec.goal];
  const goals = {};
  for (const k of keys) if (cnt[k]) goals[k] = cnt[k];
  return goals;
}

export function build(spec) {
  const target = spec.target ?? (spec.isNew ? 0.9 : targetRate(spec.id));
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
      ...(spec.timer ? { timer: spec.timer } : {}),
      ...(spec.isNew ? { isNew: spec.isNew } : {}),
      ...(spec.firstPieces ? { firstPieces: spec.firstPieces } : {}),
      ...(spec.tip ? { tip: spec.tip } : {}),
    };
    // 블록을 넉넉히 줘도 못 깨면 다른 판으로
    // 목표로 정한 것이 판에 다 있어야 한다 (너무 성기게 만들어진 판은 버림)
    const want = spec.goal === 'score' ? [] : spec.goal === 'both' ? ['gem', 'wood'] : [spec.goal].flat();
    if (want.some((k) => !level.goals[k])) continue;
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
  out._note = '레벨 목록. board 글자: . 빈칸 / b 블록 / g 보석 든 블록 / w 나무 상자 / v 보석 든 나무 상자 / i 얼음 / n 덩굴 / s 돌 / t 시한폭탄 (timer = 처음 숫자) / o 눈 더미 / l 자물쇠 상자 / k 열쇠 든 블록. isNew = 이 레벨에서 처음 나오는 장애물. moves = 쓸 수 있는 블록 수. _rate = 자동 플레이 첫 시도 성공률(%). npm run levels로 다시 만든다.';
  fs.writeFileSync(new URL('../data/levels.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log(`끝 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}
