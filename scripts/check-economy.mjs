// 코인 흐름 재기: 보통 플레이어가 1레벨부터 차례로 깰 때 코인이 얼마나 모이고, 하트를 몇 번 잃는지.
//   실행: npm run economy
// 레벨마다 자동 플레이를 여러 판 돌려서 "평균 몇 번 만에 깨는지"와 "깰 때 남은 블록 수"를 잰다.
import fs from 'node:fs';
import { loadPieces, PuzzleGame, Rng } from '../src/game/engine.js';
import { playOut } from '../src/game/bot.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const pieces = loadPieces(read('../data/pieces.json'));
const { levels } = read('../data/levels.json');
const eco = read('../data/economy.json');
const RUNS = 60;

let coins = eco.startCoins, earned = 0, heartsLost = 0, minutes = 0;
const rows = [];
for (const lv of levels) {
  let wins = 0, leftSum = 0;
  for (let i = 0; i < RUNS; i++) {
    const g = new PuzzleGame({ level: lv, pieces });
    if (playOut(g, new Rng(5000 + i * 7919), 2 + (i % 7) * 2)) {
      wins++;
      leftSum += g.movesLeft;
    }
  }
  const p = Math.max(0.05, wins / RUNS);
  const tries = 1 / p; // 평균 도전 횟수
  const left = wins ? leftSum / wins : 0;
  let got = eco.levelReward[lv.difficulty] + Math.round(left) * eco.perMoveLeft;
  if (lv.id % eco.chest.every === 0) got += lv.id % eco.chest.chapterEvery === 0 ? eco.chest.chapterCoins : eco.chest.coins;
  coins += got;
  earned += got;
  heartsLost += tries - 1;
  minutes += tries * 2; // 한 판 약 2분
  if (lv.id % 10 === 0) rows.push({ 레벨: lv.id, '모은 코인(안 쓰면)': coins, '이번 10레벨에 잃은 하트': Math.round(heartsLost), '걸린 시간(분)': Math.round(minutes) }), (heartsLost = 0);
}
console.table(rows);
const avg = earned / levels.length;
console.log(`레벨 하나 깰 때 평균 ${avg.toFixed(0)}코인`);
const B = eco.boosters;
console.log('값을 레벨 수로 바꾸면 (몇 레벨 깨야 살 수 있나):');
for (const [id, b] of Object.entries(B)) console.log(`  ${b.name} ${b.price}코인 → ${(b.price / avg).toFixed(1)}레벨`);
console.log(`  하트 가득 ${eco.hearts.refillCost}코인 → ${(eco.hearts.refillCost / avg).toFixed(1)}레벨`);
console.log(`  이어하기 ${eco.continue.coinCosts.join('/')}코인 → ${eco.continue.coinCosts.map((c) => (c / avg).toFixed(1)).join('/')}레벨`);
