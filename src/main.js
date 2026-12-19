import Phaser from 'phaser';
import { W, H, ZOOM } from './view.js';
import { MapScene } from './scenes/MapScene.js';
import { GameScene } from './scenes/GameScene.js';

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

// 글꼴을 먼저 읽어 둔다 (안 그러면 처음 글자가 기본 글꼴로 그려짐). 3초 넘으면 그냥 시작.
await Promise.race([document.fonts.load('32px Jua'), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});

// 화면 순서: 지도(홈) → 게임 판
game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(W * ZOOM),
  height: Math.round(H * ZOOM),
  backgroundColor: '#3a8cf0',
  antialias: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  scene: [MapScene, GameScene],
});

// 개발 중 확인용 (출시판에는 안 들어감)
if (import.meta.env.DEV) window.__game = game;
setTimeout(fitViewport, 300);
