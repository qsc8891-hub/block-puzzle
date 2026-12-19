// 이벤트: 오늘의 퍼즐 (하루 한 판, 날짜마다 다른 판) + 출석 보상 (7일 한 바퀴).
// 보상 숫자는 data/economy.json 의 daily, attendance. 판은 data/daily.json (npm run daily).
import data from '../../data/daily.json';
import { Save } from '../save.js';
import * as E from './economy.js';

// 오늘 날짜 (폰 시계 기준)
export function todayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function dayNumber(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

// ---------- 오늘의 퍼즐 ----------
export function puzzle() {
  const list = data.levels;
  const lv = list[dayNumber() % list.length];
  return { ...lv, id: 0, title: '오늘의 퍼즐', difficulty: 'normal', daily: true };
}
export function puzzleDone() {
  return Save.data.dailyDone === todayKey();
}
// 깼을 때: 오늘 처음이면 보상을 주고 돌려준다 (이미 깼으면 null)
export function finishPuzzle() {
  if (puzzleDone()) return null;
  Save.data.dailyDone = todayKey();
  const r = E.ECO.daily;
  E.addCoins(r.coins);
  const rewards = { coins: r.coins, boosters: E.randomBoosters(r.boosters) };
  Save.write();
  return rewards;
}

// ---------- 출석 보상 ----------
export const ATTEND = E.ECO.attendance;
export function attendDay() {
  return (Save.data.attendCount || 0) % ATTEND.length; // 0 ~ 6 (다음에 받을 칸)
}
export function canAttend() {
  return Save.data.attendLast !== todayKey();
}
export function claimAttend() {
  if (!canAttend()) return null;
  const r = ATTEND[attendDay()];
  let coins = r.coins || 0;
  const boosters = r.boosters ? E.randomBoosters(r.boosters) : {};
  // 아직 열린 부스터가 없으면 부스터 대신 코인
  if (r.boosters && !Object.keys(boosters).length) coins += r.boosters * 50;
  if (coins) E.addCoins(coins);
  Save.data.attendCount = (Save.data.attendCount || 0) + 1;
  Save.data.attendLast = todayKey();
  Save.write();
  return { coins, boosters };
}
