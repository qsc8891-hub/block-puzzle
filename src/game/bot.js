// 자동 플레이 (레벨 난이도 재기용). 손에 든 블록 3개를 놓는 순서와 자리를 함께 따져 본다(빔 탐색).
// 사람처럼 가끔 덜 좋은 수를 두도록 noise(흔들림)를 준다: 0 = 늘 가장 좋은 수, 클수록 서툰 사람.
import { N, EMPTY, simulate, canPlace, fitsAnywhere } from './engine.js';

const BEAM = 8;

// 판이 얼마나 좋은지 (클수록 좋음)
function boardValue(k) {
  let empty = 0, holes = 0, edges = 0;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      if (k[i] !== EMPTY) continue;
      empty++;
      let closed = 0;
      if (r === 0 || k[i - N]) closed++;
      if (r === N - 1 || k[i + N]) closed++;
      if (c === 0 || k[i - 1]) closed++;
      if (c === N - 1 || k[i + 1]) closed++;
      if (closed >= 4) holes += 3; // 혼자 갇힌 빈칸
      else if (closed === 3) holes += 1;
    }
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      // 빈칸과 찬 칸이 맞닿은 길이 (짧을수록 정돈된 판)
      if (c < N - 1 && !k[i] !== !k[i + 1]) edges++;
      if (r < N - 1 && !k[i] !== !k[i + N]) edges++;
    }
  return empty * 2 - holes * 5 - edges * 0.8;
}

function gauss(rng) {
  const u = Math.max(1e-9, rng.next()), v = rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function expand(node, tray, wantGem, wantWood) {
  const out = [];
  for (const slot of node.left) {
    const p = tray[slot];
    for (let r = 0; r <= N - p.h; r++)
      for (let c = 0; c <= N - p.w; c++) {
        if (!canPlace(node.k, p, r, c)) continue;
        const s = simulate(node.k, node.gem, p, r, c);
        let gem = node.gem;
        if (s.cleared.length) {
          gem = node.gem.slice();
          for (const i of s.cleared) gem[i] = 0;
        }
        const reward = s.lines * s.lines * 14 + (wantGem ? s.gems * 45 : 0) + (wantWood ? s.woods * 45 : 0) + (p.bomb ? s.cleared.length * 3 : 0);
        out.push({
          k: s.k, gem, left: node.left.filter((x) => x !== slot),
          acc: node.acc + reward, first: node.first || { slot, r, c },
          v: node.acc + reward + boardValue(s.k),
        });
      }
  }
  return out;
}

// 지금 놓을 수 하나 고르기: { slot, r, c } 또는 null
export function chooseMove(game, rng, noise = 0) {
  const tray = game.tray;
  const left = [0, 1, 2].filter((s) => tray[s]);
  if (!left.length) return null;
  const wantGem = !!(game.goals.gem && game.goals.gem.got < game.goals.gem.need);
  const wantWood = !!(game.goals.wood && game.goals.wood.got < game.goals.wood.need);
  let level = [{ k: game.kind, gem: game.gem, left, acc: 0, first: null, v: 0 }];
  let finished = [];
  for (let depth = 0; depth < left.length; depth++) {
    let next = [];
    for (const node of level) next.push(...expand(node, tray, wantGem, wantWood));
    if (!next.length) break;
    if (noise > 0) for (const n of next) n.v += gauss(rng) * noise;
    next.sort((a, b) => b.v - a.v);
    level = next.slice(0, BEAM);
    finished = level;
  }
  if (!finished.length) return null;
  // 다 못 놓고 끝난 줄(남은 블록이 들어갈 데가 없음)은 크게 깎는다
  for (const n of finished) {
    for (const s of n.left) if (!fitsAnywhere(n.k, tray[s])) n.v -= 400;
  }
  finished.sort((a, b) => b.v - a.v);
  return finished[0].first;
}

// 한 판 끝까지 (이어하기 없이). 이겼는지 돌려준다.
export function playOut(game, rng, noise) {
  let guard = 0;
  while (game.status === 'play' && guard++ < 500) {
    const m = chooseMove(game, rng, noise);
    if (!m) break;
    game.place(m.slot, m.r, m.c);
  }
  return game.status === 'won';
}
