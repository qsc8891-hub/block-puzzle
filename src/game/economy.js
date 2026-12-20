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

// 무한 하트: 남은 시간(ms). 이 동안은 져도 하트가 안 줄어든다.
export function infiniteLeft(now = Date.now()) {
  return Math.max(0, (S().infiniteUntil || 0) - now);
}

// 무한 하트를 더한다 (이미 있으면 남은 시간 뒤에 이어 붙임)
export function addInfinite(min) {
  if (!min) return;
  const now = Date.now();
  S().infiniteUntil = Math.max(now, S().infiniteUntil || 0) + min * 60 * 1000;
  Save.write();
}

// "1시간", "30분", "2시간 30분"
export function fmtMinutes(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return [h ? `${h}시간` : '', m ? `${m}분` : ''].filter(Boolean).join(' ');
}

// 시간이 지난 만큼 하트를 채우고 { n, max, msToNext, inf } 를 돌려준다 (inf = 무한 하트 남은 ms)
export function hearts(now = Date.now()) {
  const d = S();
  const max = eco.hearts.max;
  const real = countHearts(d, max, now); // 무한 하트 동안에도 진짜 하트는 계속 찬다
  const inf = infiniteLeft(now);
  if (inf > 0) return { ...real, n: max, msToNext: 0, inf };
  return { ...real, inf: 0 };
}

function countHearts(d, max, now) {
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

// 졌을 때. free = 판을 시작할 때 무한 하트였음 → 안 줄어듦. 줄었으면 true.
export function loseHeart(free = false) {
  const h = hearts();
  const d = S();
  if (free || h.inf > 0) {
    d.winStreak = 0;
    Save.write();
    return false;
  }
  if (h.n >= h.max) d.heartAt = Date.now();
  d.hearts = Math.max(0, h.n - 1);
  d.winStreak = 0;
  Save.write();
  return true;
}

export function addHearts(n) {
  const d = S();
  const h = countHearts(d, eco.hearts.max, Date.now());
  d.hearts = Math.min(h.max, h.n + n);
  if (d.hearts >= h.max) d.heartAt = 0;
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
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${m}:${String(s % 60).padStart(2, '0')}`;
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
// kind: 'shop' = 상점 코인·부스터, 'heart' = 하트 받기, 'double' = 상자 두 배

// 폰 시간 기준 날짜 (예전엔 세계 표준 시간이라 한국에선 아침 9시에 바뀌었음)
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const adLimit = (kind) => (kind === 'shop' ? eco.ads.perDay : eco.ads[kind].perDay);

export function adsLeft(kind = 'shop') {
  const d = S();
  if (d.adDay !== today()) {
    d.adDay = today();
    d.adCounts = {};
  }
  d.adCounts ||= {};
  return Math.max(0, adLimit(kind) - (d.adCounts[kind] || 0));
}

export function useAd(kind = 'shop') {
  if (adsLeft(kind) <= 0) return false;
  S().adCounts[kind] = (S().adCounts[kind] || 0) + 1;
  Save.write();
  return true;
}

// ---------- 결제 (구글 플레이) ----------
// 상품: 시작 묶음(한 번만) · 묶음 상품 · 코인 묶음. 모두 data/economy.json shop.
export const PRODUCTS = [eco.shop.starter, ...eco.shop.bundles, ...eco.shop.coinPacks];
export const productOf = (id) => PRODUCTS.find((p) => p.id === id);

// 상품 안에 든 것 (보상 창 모양)
export function contentsOf(id) {
  const p = productOf(id) || {};
  const out = {};
  if (p.coins) out.coins = p.coins;
  if (p.boosters) out.boosters = { ...p.boosters };
  if (p.infiniteMin) out.infinite = p.infiniteMin;
  return out;
}

export function starterBought() {
  return !!S().starterBought;
}

// 상품 안에 든 것을 준다 → 보상 창에 그대로 넘기는 { coins, boosters, infinite(분) }
export function giveBundle(p) {
  const got = {};
  if (p.coins) {
    S().coins = coins() + p.coins;
    got.coins = p.coins;
  }
  if (p.boosters) {
    for (const [id, n] of Object.entries(p.boosters)) S().boosters[id] = count(id) + n;
    got.boosters = { ...p.boosters };
  }
  if (p.infiniteMin) {
    addInfinite(p.infiniteMin);
    got.infinite = p.infiniteMin;
  }
  return got;
}

// 산 상품을 준다. 같은 영수증(token)은 한 번만 (앱이 결제 중에 꺼졌다 켜져서 다시 물어봐도 두 번 안 줌).
// 돌려주는 값: 받은 것 { coins, boosters, infinite }, 이미 준 것이면 null
export function grantPurchase(id, token) {
  const d = S();
  d.paid ||= [];
  if (token && d.paid.includes(token)) return null;
  const p = productOf(id);
  if (!p) return null;
  const got = giveBundle(p);
  if (p === eco.shop.starter) d.starterBought = true;
  if (token) d.paid = [...d.paid, token].slice(-50);
  Save.write();
  return got;
}
