// 안드로이드 앱(Capacitor) 전용 (마총사 src/platform/android.js를 가져옴): npm run build:android 빌드(VITE_PLATFORM=android)에서만 불러온다.
//  다른 빌드(개발 서버·게임 주소)에는 이 파일과 Capacitor 코드가 안 들어간다 (main.js에서 상수로 막음).
//  하는 일: ① 저장을 앱 저장소(Preferences)에도 한 벌 더 → 폰이 브라우저 저장을 지워도 되살림
//          ② 안드로이드 뒤로 버튼 ③ 노치 여백(index.html .cap-android) ④ 진짜 광고 꽂기 ⑤ 폰 알림 예약(notify.js)
//  세로 고정·상태 바 숨김은 앱 쪽(AndroidManifest·MainActivity·capacitor.config.json)에서 함.
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { KEY, Save } from '../save.js';
import { toast } from '../ui/kit.js';
import { setupAdmob } from './admob.js';
import { scheduleNotices, clearNotices } from './notify.js';

// ---------- ① 저장 한 벌 더 ----------
//  게임은 지금처럼 localStorage에 바로 저장하고, 같은 글을 Preferences에도 조금 늦게(2초 묶어서) 쓴다. 앱이 뒤로 가면 바로.
let pending = null;
let timer = null;
function flush() {
  clearTimeout(timer);
  timer = null;
  if (pending == null) return;
  const txt = pending;
  pending = null;
  Preferences.set({ key: KEY, value: txt }).catch(() => {});
}

// 게임 코드(Save)를 읽기 전에 부른다: localStorage가 비었으면 앱 저장소에서 되살림
export async function restoreSave() {
  try {
    if (!localStorage.getItem(KEY)) {
      const { value } = await Preferences.get({ key: KEY });
      if (value) {
        localStorage.setItem(KEY, value);
        // 되살린 저장(진행·고른 말)으로 처음부터 다시 켠다 — 이 파일이 저장 코드를 이미 읽은 뒤라서
        if (localStorage.getItem(KEY) === value) {
          location.reload();
          await new Promise(() => {});
        }
      }
    }
  } catch (e) {
    /* 못 읽어도 게임은 켜짐 */
  }
}

// ---------- ② 뒤로 버튼 ----------
//  창이 떠 있으면: 닫기(X)가 있는 창은 닫고, 없는 창(결과·실패 창 등)은 아무 일 없음
//  게임 판: '나갈까요?' (하나라도 놓았으면 하트를 잃는다고 묻는 것과 같음)
//  지도·로비: 다른 탭이면 지도 탭으로, 지도 탭이면 '한 번 더 누르면 게임을 끝내요' → 2초 안에 또 누르면 앱 닫기
let exitAsk = 0;
function onBack(game) {
  const scene = game.scene.getScenes(true).pop();
  if (!scene) return;
  const pops = scene._pops || [];
  if (pops.length) return pops[pops.length - 1].back();
  if (scene.sys.settings.key === 'game') {
    if (!scene.busy && scene.pg?.status === 'play') scene.askQuit();
    return;
  }
  if (scene.tab && scene.tab !== 'map') return scene.showTab('map');
  const now = Date.now();
  if (now - exitAsk < 2000) {
    flush();
    App.exitApp();
    return;
  }
  exitAsk = now;
  toast(scene, '한 번 더 누르면 게임을 끝내요');
}

// ---------- ③ 노치 여백 ----------
function refit(game) {
  game.scale.refresh();
  requestAnimationFrame(() => game.scale.refresh());
  setTimeout(() => game.scale.refresh(), 500);
}

// 게임 틀을 재기 전에: 노치 여백 CSS를 먼저 켠다
export function prepareScreen() {
  document.documentElement.classList.add('cap-android');
}

export function setupAndroid(game) {
  Save.onWritten = (txt) => {
    pending = txt;
    if (!timer) timer = setTimeout(flush, 2000);
  };
  document.documentElement.classList.add('cap-android');
  refit(game);
  window.addEventListener('resize', () => refit(game));
  setTimeout(() => refit(game), 1500);
  App.addListener('backButton', () => onBack(game));
  App.addListener('pause', () => {
    flush();
    scheduleNotices();
  });
  App.addListener('resume', clearNotices);
  clearNotices();
  setupAdmob();
}
