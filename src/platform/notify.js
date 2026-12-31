// 폰 알림 (마총사 src/meta/notify.js를 줄여서 가져옴). 폰 안에서 예약하는 알림이라 서버로 보내는 것은 없다. 안드로이드 앱에서만.
//  - 하트가 가득 찰 때 · 오늘의 퍼즐과 출석 보상(마지막으로 논 다음 날과 3일째, 그 뒤로는 안 보냄)
//  - 앱이 뒤로 갈 때 예약하고, 돌아오면 지운다. 밤에는 안 보내고 아침으로 미룬다. 숫자는 data/app.json notify
import app from '../../data/app.json';
import { Save } from '../save.js';
import { tr } from '../i18n/index.js';
import * as E from '../game/economy.js';

export const CAN_NOTIFY = import.meta.env.VITE_PLATFORM === 'android';
const CFG = app.notify;
const CH = 'game';
const IDS = [1, ...CFG.dailyAfterDays.map((_, k) => 10 + k)];

// Capacitor 부품은 async에서 그대로 돌려주면 await가 .then을 찾다 오류가 나서 { p }로 감싼다
let LN = null;
async function load() {
  if (import.meta.env.VITE_PLATFORM === 'android' && !LN) {
    LN = (await import('@capacitor/local-notifications')).LocalNotifications;
    LN.createChannel({ id: CH, name: tr('게임 알림'), importance: 3 }).catch(() => {});
  }
  return { p: LN };
}

// 폰에 알림 허락을 받는다 (안드로이드 13부터는 폰이 창을 띄움). 허락되면 true
export async function askPermission() {
  try {
    const { p } = await load();
    if (!p) return false;
    let r = await p.checkPermissions();
    if (r.display !== 'granted' && r.display !== 'denied') r = await p.requestPermissions();
    return r.display === 'granted';
  } catch {
    return false;
  }
}

function awake(d) {
  const h = d.getHours();
  if (h >= CFG.quietFrom) d.setDate(d.getDate() + 1);
  if (h >= CFG.quietFrom || h < CFG.quietTo) d.setHours(CFG.quietTo, 0, 0, 0);
  return d;
}

// 예약할 알림 (지금부터)
export function plannedNotices(now = Date.now()) {
  const out = [];
  const h = E.hearts();
  if (h.n < h.max && !h.inf) {
    const at = now + h.msToNext + (h.max - h.n - 1) * E.ECO.hearts.regenMinutes * 60000;
    out.push({ id: 1, at: awake(new Date(at)), body: tr('하트가 가득 찼어요! 이어서 해 볼까요?') });
  }
  if ((Save.data.cleared || 0) > 0)
    CFG.dailyAfterDays.forEach((days, k) => {
      const d = new Date(now);
      d.setDate(d.getDate() + days);
      d.setHours(CFG.dailyHour, 0, 0, 0);
      out.push({ id: 10 + k, at: d, body: tr('오늘의 퍼즐과 출석 보상이 기다리고 있어요!') });
    });
  return out;
}

export async function scheduleNotices() {
  try {
    if (!Save.data.notify) return;
    const { p } = await load();
    if (!p || (await p.checkPermissions()).display !== 'granted') return;
    await p.cancel({ notifications: IDS.map((id) => ({ id })) }).catch(() => {});
    await p.schedule({
      // isExactNotification false: '정확한 시각 알람' 권한을 안 쓴다 (AndroidManifest에서도 뺌)
      notifications: plannedNotices().map((n) => ({ id: n.id, title: tr('블록 퍼즐'), body: n.body, channelId: CH, isExactNotification: false, schedule: { at: n.at, allowWhileIdle: true } })),
    });
  } catch {
    /* 알림을 못 해도 게임은 그대로 */
  }
}

export async function clearNotices() {
  try {
    if (Save.data.notify === null) return;
    const { p } = await load();
    if (!p) return;
    await p.cancel({ notifications: IDS.map((id) => ({ id })) }).catch(() => {});
    await p.removeAllDeliveredNotifications().catch(() => {});
  } catch {
    /* 그냥 넘어감 */
  }
}
