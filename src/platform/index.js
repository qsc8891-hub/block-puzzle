// 광고 창구. 게임 화면은 이것만 부른다. (유료 결제는 없음)
//  - 안드로이드 앱: platform/android.js가 진짜 광고(애드몹)를 꽂아 준다.
//  - 웹(개발 서버·게임 주소): 꽂힌 게 없으면 '광고 자리' 창이 뜨고 바로 받는다.
import { fakeAd } from '../ui/dialogs.js';
import { toast } from '../ui/kit.js';

let ads = null; // { show() → 'rewarded' | 'closed' | 'error' }

export const setAdProvider = (p) => (ads = p);

let busy = false;
let endedAt = 0;

// 광고 때문에 게임이 가려진 것인지 (판 중 '잠깐 멈춤' 창을 띄우지 않게)
export const adOnScreen = () => busy || Date.now() - endedAt < 2000;

// 보상 광고: 끝까지 보면 onReward. 중간에 닫거나 광고가 없으면 안내하고 onFail.
export function rewardAd(scene, onReward, onFail) {
  if (!ads) return fakeAd(scene, onReward);
  if (busy) return;
  busy = true;
  ads.show().then((r) => {
    busy = false;
    endedAt = Date.now();
    if (r === 'rewarded') return onReward();
    toast(scene, r === 'closed' ? '광고를 끝까지 봐야 받을 수 있어요' : '지금은 광고가 없어요. 잠시 뒤에 다시 해 주세요', 830, 3000); // 창(2500)보다 위에
    onFail?.();
  });
}
