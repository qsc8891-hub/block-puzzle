// 광고·결제 창구. 게임 화면은 이것만 부른다.
//  - 안드로이드 앱: platform/android.js가 진짜 광고(애드몹)·진짜 결제(구글 플레이)를 꽂아 준다.
//  - 웹(개발 서버·게임 주소): 꽂힌 게 없으면 예전처럼 '광고 자리'·'결제 자리' 창이 뜨고 바로 받는다.
import { fakeAd, fakePay } from '../ui/dialogs.js';
import { toast } from '../ui/kit.js';
import { grantPurchase, contentsOf } from '../game/economy.js';

let ads = null; // { show() → 'rewarded' | 'closed' | 'error' }
let store = null; // { price(id), buy(id) → { r: 'ok', got } | 'cancel' | 'pending' | 'error' }

export const setAdProvider = (p) => (ads = p);
export const setStore = (p) => (store = p);

let busy = false;

// 보상 광고: 끝까지 보면 onReward. 중간에 닫거나 광고가 없으면 안내하고 onFail.
export function rewardAd(scene, onReward, onFail) {
  if (!ads) return fakeAd(scene, onReward);
  if (busy) return;
  busy = true;
  ads.show().then((r) => {
    busy = false;
    if (r === 'rewarded') return onReward();
    toast(scene, r === 'closed' ? '광고를 끝까지 봐야 받을 수 있어요' : '지금은 광고가 없어요. 잠시 뒤에 다시 해 주세요');
    onFail?.();
  });
}

// 가격 글자: 앱이면 구글 플레이가 알려 준 값(나라 돈 단위), 아니면 JSON 값
export const priceOf = (id, fallback) => store?.price(id) || fallback;

// 사기: 결제가 끝나면 상품을 주고 onPaid(받은 것 { coins, boosters, infinite }) (보상 창은 부르는 쪽이 띄움).
// 결제 대기(편의점 결제 등)는 끝나면 앱이 알아서 준다 (billing.js).
export function buy(scene, id, price, onPaid) {
  if (!store) return fakePay(scene, price, () => onPaid(grantPurchase(id, null) || contentsOf(id)));
  if (busy) return;
  busy = true;
  store.buy(id).then((res) => {
    busy = false;
    if (res?.r === 'ok') onPaid(res.got || contentsOf(id)); // 알림이 먼저 받아 놨으면 상품 안 내용을 보여 줌
    else if (res === 'pending') toast(scene, '결제가 끝나면 바로 들어와요');
    else if (res === 'error') toast(scene, '결제를 못 했어요. 잠시 뒤에 다시 해 주세요');
  });
}
