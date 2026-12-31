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
// 아직 안 배운 장애물이 든 판(needs = 그 장애물을 처음 배우는 레벨)은 빼고 고른다.
// 고른 판은 그날 하루 고정 (중간에 레벨을 깨도 바뀌지 않게).
export function puzzle() {
  const today = todayKey();
  let lv = Save.data.dailyPick?.day === today && data.levels.find((l) => l.id === Save.data.dailyPick.id);
  if (!lv) {
    const cleared = Save.data.cleared || 0;
    const list = data.levels.filter((l) => (l.needs || 0) <= cleared);
    lv = list[dayNumber() % list.length];
    Save.data.dailyPick = { day: today, id: lv.id };
    Save.write();
  }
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
  const boosters = E.randomBoosters(r.boosters);
  // 아직 열린 부스터가 없으면 부스터 대신 코인
  const coins = r.coins + (Object.keys(boosters).length ? 0 : r.boosters * E.ECO.boosterAsCoins);
  E.addCoins(coins);
  const rewards = { coins, boosters };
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
  if (r.boosters && !Object.keys(boosters).length) coins += r.boosters * E.ECO.boosterAsCoins;
  if (coins) E.addCoins(coins);
  Save.data.attendCount = (Save.data.attendCount || 0) + 1;
  Save.data.attendLast = todayKey();
  Save.write();
  return { coins, boosters };
}
