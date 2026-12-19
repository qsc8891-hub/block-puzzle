import Phaser from 'phaser';
import { W, H, ZOOM } from './view.js';
import { MapScene } from './scenes/MapScene.js';
import { GameScene } from './scenes/GameScene.js';

// 글꼴을 먼저 읽어 둔다 (안 그러면 처음 글자가 기본 글꼴로 그려짐). 3초 넘으면 그냥 시작.
await Promise.race([document.fonts.load('32px Jua'), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});

// 화면 순서: 지도(홈) → 게임 판
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(W * ZOOM),
  height: Math.round(H * ZOOM),
  backgroundColor: '#0d1030',
  antialias: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  scene: [MapScene, GameScene],
});

// 개발 중 확인용 (출시판에는 안 들어감)
if (import.meta.env.DEV) window.__game = game;
