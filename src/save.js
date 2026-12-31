// 저장 (브라우저 localStorage). 안드로이드 앱은 같은 글을 앱 저장소(Preferences)에도 한 벌 더 쓴다 (platform/android.js).
import eco from '../data/economy.json';

export const KEY = 'blockpuzzle.save.v1';

function defaults() {
  return {
    cleared: 0,
    classicBest: 0,
    sound: true,
    music: true,
    vibrate: true,
    lang: '', // 고른 말 (비어 있으면 폰 언어를 따름, i18n/lang.js)
    notify: null, // 폰 알림: null = 아직 안 물어봄, true/false
    levelBest: {},
    bombHint: 0, // 폭탄 블록 쓰는 법을 보여 준 횟수
    sameHint: 0, // '다시 해도 같은 블록이 나와요'를 보여 준 횟수
    coins: eco.startCoins,
    hearts: eco.hearts.max,
    heartAt: 0, // 하트가 줄어든 뒤 다음 하트를 세기 시작한 시각
    boosters: {}, // { hammer: 3, ... }
    granted: {}, // 처음 열릴 때 선물을 이미 받은 부스터
    winStreak: 0,
    adDay: '',
    adCounts: {}, // 오늘 본 광고 수 { shop, heart, double, item_hammer … }
    infiniteUntil: 0, // 무한 하트가 끝나는 시각
    theme: 'sky',
    themesOwned: [], // 코인으로 산 테마
    dailyDone: '', // 오늘의 퍼즐을 깬 날 (YYYY-MM-DD)
    dailyPick: null, // 오늘 고른 오늘의 퍼즐 { day, id }
    attendCount: 0, // 출석 보상을 받은 날 수
    attendLast: '', // 마지막으로 받은 날
  };
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // 예전 저장(코인을 0부터 모으던 시험판)에는 시작 코인을 한 번 넣어 준다
    if (raw.cleared !== undefined && raw.hearts === undefined) raw.coins = (raw.coins || 0) + eco.startCoins;
    delete raw.run; // 잠깐 있었던 '하던 판 저장'의 흔적
    delete raw.noAds; // 없앤 상품 '광고 없애기'
    delete raw.adCount;
    delete raw.starterBought; // 유료 결제를 뺐음 (2026-12-30)
    delete raw.paid;
    return { ...defaults(), ...raw };
  } catch {
    return defaults();
  }
}

export const Save = {
  data: load(),
  onWritten: null, // 앱: 앱 저장소에도 쓰기
  write() {
    try {
      const txt = JSON.stringify(this.data);
      localStorage.setItem(KEY, txt);
      this.onWritten?.(txt);
    } catch {
      /* 저장 못 해도 게임은 계속 */
    }
  },
  reset() {
    const { lang } = this.data; // 고른 말은 그대로 둔다
    this.data = { ...defaults(), lang };
    this.write();
  },
};
