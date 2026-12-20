// 안드로이드 앱의 진짜 광고 = 구글 애드몹 보상형 광고 (마총사 src/platform/admob.js를 가져옴, 부품 @capacitor-community/admob)
//  android.js가 안드로이드 빌드에서만 불러옴 → 웹 빌드에는 안 들어감.
//  순서(구글 권장): 광고 동의 정보 받기 → 동의가 필요한 나라(유럽 등)면 구글 동의 창 → 초기화 → 첫 광고 미리 불러오기.
//  한 번 보여 준 광고는 다시 못 써서, 보여 준 뒤 다음 광고를 미리 불러 둔다.
//  번호는 data/app.json admob (지금은 구글 시험 광고).
import { AdMob, AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob';
import APP from '../../data/app.json';
import { setAdProvider } from './index.js';
import { holdSound } from '../game/sound.js';

const C = APP.admob;

let started = null;
let ready = false;
let loading = null;
let current = null;

function loadAd() {
  if (ready) return Promise.resolve(true);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      loading = null;
      ready = ok;
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), (C.loadTimeoutSec ?? 12) * 1000);
    AdMob.prepareRewardVideoAd({ adId: C.rewardedAndroid, isTesting: !!C.testing, immersiveMode: true }).then(() => finish(true), () => finish(false));
  });
  return loading;
}

// 끝까지 본 순간(Rewarded)이 닫힘(Dismissed)보다 먼저 온다
function listen() {
  let earned = false;
  AdMob.addListener(RewardAdPluginEvents.Showed, () => (earned = false));
  AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (earned = true));
  AdMob.addListener(RewardAdPluginEvents.Dismissed, () => current?.(earned ? 'rewarded' : 'closed'));
  AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => current?.('error'));
}

async function start() {
  let canAds = true;
  try {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) info = await AdMob.showConsentForm();
    canAds = !!info.canRequestAds;
  } catch (e) {
    canAds = true; // 동의 정보를 못 받으면 애드몹이 알아서 맞춤형 아닌 광고로
  }
  if (!canAds) return false;
  await AdMob.initialize({ initializeForTesting: !!C.testing });
  listen();
  setTimeout(() => loadAd(), 1500);
  return true;
}

const ensureStarted = () => (started ||= start().catch(() => false));

export function setupAdmob() {
  setAdProvider({
    async show() {
      if (!(await ensureStarted())) return 'error';
      if (!(await loadAd())) return 'error';
      ready = false;
      holdSound(true); // 광고 소리와 겹치지 않게
      const result = await new Promise((resolve) => {
        current = (r) => {
          current = null;
          resolve(r);
        };
        AdMob.showRewardVideoAd().catch(() => current?.('error'));
      });
      holdSound(false);
      setTimeout(() => loadAd(), 1000);
      return result;
    },
  });
  setTimeout(() => ensureStarted(), 2500); // 첫 화면이 뜬 뒤 (유럽 등은 여기서 구글 동의 창)
}
