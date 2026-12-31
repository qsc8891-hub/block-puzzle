import Phaser from 'phaser';
import { W, H, ZOOM, EXTRA, measure } from './view.js';
import { LANG, installI18n, tr } from './i18n/index.js';

// 다른 나라 말: 화면에 글을 쓰는 순간 사전대로 바꾼다
installI18n(Phaser);
document.documentElement.lang = LANG;
document.title = tr(document.title);

// 실제로 보이는 화면 높이를 재서 게임 틀에 맞춘다 (주소창이 생기고 없어질 때마다 다시)
let game = null;
function fitViewport() {
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty('--app-h', Math.round(h) + 'px');
  window.scrollTo(0, 0);
  if (game) game.scale.refresh();
}
fitViewport();
window.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('resize', fitViewport);
window.addEventListener('orientationchange', () => [100, 400, 900].forEach((ms) => setTimeout(fitViewport, ms)));

// 안드로이드 앱: 저장을 먼저 되살린 뒤에 게임 코드를 읽는다 (웹 빌드에는 이 코드가 아예 안 들어감)
const ANDROID = import.meta.env.VITE_PLATFORM === 'android';
const android = ANDROID ? await import('./platform/android.js') : null;
if (android) await android.restoreSave();
if (android) android.prepareScreen(); // 노치 여백을 먼저 맞춰 둔다

// 게임 틀 크기를 재서 긴 폰이면 위아래를 더 보여 준다 (화면 코드를 읽기 전에)
const box = document.getElementById('game');
measure(box.clientWidth || window.innerWidth, box.clientHeight || window.innerHeight);
const { MapScene } = await import('./scenes/MapScene.js');
const { GameScene } = await import('./scenes/GameScene.js');

// 글꼴을 먼저 읽어 둔다 (안 그러면 처음 글자가 기본 글꼴로 그려짐). 3초 넘으면 그냥 시작.
const fonts = [document.fonts.load('32px Jua')];
if (LANG !== 'ko') {
  // 그 말 글꼴 (public/fonts/<파일>.woff2, scripts/i18n/fonts.py로 만듦)
  const f = new FontFace('PuzzleIntl', `url(./fonts/${{ ja: 'ja', 'zh-Hant': 'zh-Hant' }[LANG] || 'latin'}.woff2) format('woff2')`);
  document.fonts.add(f);
  fonts.push(f.load());
}
await Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});

// 화면 순서: 지도(홈) → 게임 판
game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(W * ZOOM),
  height: Math.round((H + EXTRA) * ZOOM),
  backgroundColor: '#3a8cf0',
  antialias: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  scene: [MapScene, GameScene],
});

if (android) android.setupAndroid(game);

// 개발 중 확인용 (출시판에는 안 들어감)
if (import.meta.env.DEV) window.__game = game;
setTimeout(fitViewport, 300);
