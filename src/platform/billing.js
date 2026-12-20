// 안드로이드 앱의 진짜 결제 = 구글 플레이 결제 (마총사 src/platform/billing.js를 가져와 코인 묶음을 더함, 부품 @capgo/native-purchases)
//  android.js가 안드로이드 빌드에서만 불러옴 → 웹 빌드에는 안 들어감.
//  상품 번호는 data/economy.json shop (플레이 콘솔 › 수익 창출 › 인앱 상품에 같은 번호로 만든다)
//   - 코인 묶음 coins_500 … = 여러 번 사는 상품: 사면 코인을 주고 '다 썼음(consume)' 처리 → 또 살 수 있음
//   - 광고 없애기 remove_ads = 한 번 사는 상품: 사면 '확인(acknowledge)' (안 하면 3일 뒤 구글이 환불)
//  되살리기: 켤 때·돌아올 때 가진 구매를 물어서
//   - 광고 없애기가 있으면 켬 (폰을 바꾸거나 앱을 다시 깐 사람), 목록을 제대로 받았는데 없으면 끔 (환불)
//   - 아직 '다 썼음' 처리가 안 된 코인 묶음(결제 중에 앱이 꺼짐, 편의점 결제가 늦게 끝남)은 코인을 주고 처리
//  같은 영수증은 한 번만 준다 (economy.js grantPurchase).
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { App } from '@capacitor/app';
import eco from '../../data/economy.json';
import { setStore } from './index.js';
import { grantPurchase, revokeNoAds } from '../game/economy.js';

const NO_ADS = eco.shop.noAds.id;
const PACKS = eco.shop.coinPacks.map((p) => p.id);
const PURCHASED = '1'; // 구글 Purchase.PurchaseState.PURCHASED (2 = 결제 대기)
const done = (t) => t && (t.purchaseState == null || String(t.purchaseState) === PURCHASED);
const tokenOf = (t) => t.purchaseToken || t.transactionId;

const prices = {};
let lastCheck = 0;
let onLate = () => {}; // 늦게 들어온 구매를 화면에 알림

async function loadPrices() {
  try {
    const { products } = await NativePurchases.getProducts({ productIdentifiers: [...PACKS, NO_ADS], productType: PURCHASE_TYPE.INAPP });
    for (const p of products || []) if (p?.identifier && p.priceString) prices[p.identifier] = p.priceString;
  } catch (e) {
    /* 상품을 아직 안 만들었거나 인터넷이 없음 → JSON 가격 */
  }
}

// 코인 묶음 하나를 주고 '다 썼음' 처리. 준 것을 돌려줌 (이미 준 영수증이면 null)
async function settle(t) {
  const got = grantPurchase(t.productIdentifier, tokenOf(t));
  if (PACKS.includes(t.productIdentifier) && t.purchaseToken) await NativePurchases.consumePurchase({ purchaseToken: t.purchaseToken }).catch(() => {});
  return got;
}

async function sync() {
  lastCheck = Date.now();
  let list;
  try {
    ({ purchases: list } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP }));
  } catch (e) {
    return; // 못 물어봄 → 아무것도 안 바꿈
  }
  list = (list || []).filter(done);
  if (!list.some((t) => t.productIdentifier === NO_ADS)) revokeNoAds();
  for (const t of list) {
    const got = await settle(t);
    if (got) onLate(got);
  }
}

export function setupBilling(notify) {
  onLate = notify;
  setStore({
    price: (id) => prices[id] || null,
    async buy(id) {
      const pack = PACKS.includes(id);
      try {
        const t = await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, quantity: 1 });
        if (!done(t)) return 'pending';
        await settle(t);
        return 'ok';
      } catch (e) {
        const code = String(e?.code || e?.message || '');
        if (/USER_CANCELED|cancel/i.test(code)) return 'cancel';
        if (/ITEM_ALREADY_OWNED/.test(code)) {
          await sync(); // 코인 묶음이면 못 받은 것을 받고 처리, 광고 없애기면 되살림
          return pack ? 'error' : 'owned';
        }
        if (/PURCHASE_PENDING/.test(code)) return 'pending';
        return 'error';
      }
    },
  });
  NativePurchases.addListener('transactionUpdated', async (t) => {
    if (!done(t)) return;
    const got = await settle(t);
    if (got) onLate(got);
  }).catch(() => {});
  setTimeout(() => {
    loadPrices();
    sync();
  }, 2000);
  App.addListener('resume', () => {
    if (Date.now() - lastCheck > 10 * 60 * 1000) sync();
    if (!Object.keys(prices).length) loadPrices();
  });
}
