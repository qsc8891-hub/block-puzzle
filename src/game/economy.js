// 코인·하트·부스터 주고받기. 숫자는 data/economy.json.
import eco from '../../data/economy.json';
import { Save } from '../save.js';

export const ECO = eco;
export const BOOSTERS = eco.boosters;
export const PRE_IDS = Object.keys(eco.boosters).filter((id) => eco.boosters[id].when === 'pre');
export const IN_IDS = Object.keys(eco.boosters).filter((id) => eco.boosters[id].when === 'in');

const S = () => Save.data;
const REGEN = eco.hearts.regenMinutes * 60 * 1000;

// ---------- 하트 ----------

// 시간이 지난 만큼 하트를 채우고 { n, max, msToNext } 를 돌려준다
export function hearts(now = Date.now()) {
  const d = S();
  const max = eco.hearts.max;
  if (d.hearts >= max) {
    d.hearts = max;
    return { n: max, max, msToNext: 0 };
  }
  if (!d.heartAt) d.heartAt = now;
  const gained = Math.floor((now - d.heartAt) / REGEN);
  if (gained > 0) {
    d.hearts = Math.min(max, d.hearts + gained);
    d.heartAt = d.hearts >= max ? 0 : d.heartAt + gained * REGEN;
    Save.write();
  }
  if (d.hearts >= max) return { n: max, max, msToNext: 0 };
  return { n: d.hearts, max, msToNext: REGEN - (now - d.heartAt) };
}

export function loseHeart() {
  const h = hearts();
  const d = S();
  if (h.n >= h.max) d.heartAt = Date.now();
  d.hearts = Math.max(0, h.n - 1);
  d.winStreak = 0;
  Save.write();
}

export function refillHearts() {
  const d = S();
  d.hearts = eco.hearts.max;
  d.heartAt = 0;
  Save.write();
}

export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- 코인 ----------

export function coins() {
  return S().coins || 0;
}

export function addCoins(n) {
  S().coins = coins() + n;
  Save.write();
}

export function spendCoins(n) {
  if (coins() < n) return false;
  S().coins = coins() - n;
  Save.write();
  return true;
}

// ---------- 부스터 ----------

// 지금 깰 차례인 레벨이 부스터의 '열리는 레벨' 이상이면 열림
export function isUnlocked(id) {
  return S().cleared + 1 >= BOOSTERS[id].unlock;
}

export function count(id) {
  return S().boosters[id] || 0;
}

export function addBooster(id, n = 1) {
  S().boosters[id] = count(id) + n;
  Save.write();
}

export function useBooster(id) {
  if (count(id) <= 0) return false;
  S().boosters[id] = count(id) - 1;
  Save.write();
  return true;
}

export function buyBooster(id) {
  if (!spendCoins(BOOSTERS[id].price)) return false;
  addBooster(id, 1);
  return true;
}

// 새로 열린 부스터에 선물(3개)을 준다. 새로 열린 것들의 id 목록.
export function grantUnlocks() {
  const out = [];
  for (const id of Object.keys(BOOSTERS)) {
    if (!isUnlocked(id) || S().granted[id]) continue;
    S().granted[id] = true;
    S().boosters[id] = count(id) + eco.freeOnUnlock;
    out.push(id);
  }
  if (out.length) Save.write();
  return out.sort((a, b) => BOOSTERS[a].unlock - BOOSTERS[b].unlock);
}

export function unlockedIds() {
  return Object.keys(BOOSTERS).filter(isUnlocked);
}

// 상자 보상: 열린 부스터 중에서 무작위
export function randomBoosters(n) {
  const ids = unlockedIds();
  const got = {};
  for (let k = 0; k < n && ids.length; k++) {
    const id = ids[Math.floor(Math.random() * ids.length)];
    got[id] = (got[id] || 0) + 1;
  }
  for (const [id, m] of Object.entries(got)) addBooster(id, m);
  return got;
}

// ---------- 연승 보상 ----------

export const STREAK_OPEN = BOOSTERS.rocket.unlock; // 로켓이 열리는 레벨부터 연승 보상 시작

export function streakOpen() {
  return S().cleared + 1 >= STREAK_OPEN;
}

// 지금 연승 수로 다음 판에 받는 공짜 부스터
export function streakGift(streak = S().winStreak) {
  if (!streakOpen() || streak <= 0) return {};
  const steps = eco.winStreak;
  return { ...steps[Math.min(streak, steps.length - 1)] };
}

export function addWin() {
  S().winStreak = (S().winStreak || 0) + 1;
  Save.write();
}

// ---------- 광고 (하루 횟수) ----------

const today = () => new Date().toISOString().slice(0, 10);

export function adsLeft() {
  const d = S();
  if (d.adDay !== today()) {
    d.adDay = today();
    d.adCount = 0;
  }
  return Math.max(0, eco.ads.perDay - d.adCount);
}

export function useAd() {
  if (adsLeft() <= 0) return false;
  S().adCount++;
  Save.write();
  return true;
}

// ---------- 결제 (구글 플레이) ----------
// 산 상품을 준다. 같은 영수증(token)은 한 번만 (앱이 결제 중에 꺼졌다 켜져서 다시 물어봐도 두 번 안 줌).
// 돌려주는 값: { coins } 또는 { noAds: true }, 이미 준 것이면 null
export function grantPurchase(id, token) {
  const d = S();
  d.paid ||= [];
  if (token && d.paid.includes(token)) return null;
  let got = null;
  const pack = eco.shop.coinPacks.find((p) => p.id === id);
  if (pack) {
    d.coins = coins() + pack.coins;
    got = { coins: pack.coins };
  } else if (id === eco.shop.noAds.id) {
    if (d.noAds) return null;
    d.noAds = true;
    got = { noAds: true };
  }
  if (!got) return null;
  if (token) d.paid = [...d.paid, token].slice(-50);
  Save.write();
  return got;
}

// 광고 없애기를 환불받았으면 다시 광고를 켠다
export function revokeNoAds() {
  if (!S().noAds) return;
  S().noAds = false;
  Save.write();
}
