// 레벨 성공률 다시 재기 (levels.json을 손으로 고친 뒤): npm run check  (레벨 하나만: npm run check -- 15)
import fs from 'node:fs';
import { loadPieces, PuzzleGame, Rng } from '../src/game/engine.js';
import { playOut } from '../src/game/bot.js';

const pieces = loadPieces(JSON.parse(fs.readFileSync(new URL('../data/pieces.json', import.meta.url))));
const { levels } = JSON.parse(fs.readFileSync(new URL('../data/levels.json', import.meta.url)));
const only = process.argv[2] ? Number(process.argv[2]) : null;
for (const level of levels) {
  if (only && level.id !== only) continue;
  let wins = 0;
  const runs = 160;
  for (let i = 0; i < runs; i++) {
    const g = new PuzzleGame({ level, pieces });
    if (playOut(g, new Rng(1000 + i * 7919), 2 + (i % 7) * 2)) wins++;
  }
  console.log(`레벨 ${String(level.id).padStart(2)} ${level.difficulty.padEnd(6)} 블록 ${String(level.moves).padStart(2)}개  성공률 ${Math.round((wins / runs) * 100)}% (목표 ${level._target}%)`);
}
