// 터지는 효과: 젤리 조각, 빛 번짐, 고리, 반짝 별, 줄 빛줄기, 햇살, 색종이, 연기.
// 그림은 전부 캔버스 붓으로 칠한다. 색칠(tint)이 안 되는 기기도 같게 보이도록 색마다 그림을 따로 만든다.
import Phaser from 'phaser';
import { ZOOM } from '../view.js';
import { canvasTex, lit, dim, rgba, circle, ellipse, rrect, lin, rad, fill, stroke, clipped } from './paint.js';
import { BLOCK_HEX } from './icons.js';

const CONF = ['#ff5d72', '#ffd23a', '#4cdc6e', '#36c8f8', '#b46cff', '#ff9f3a', '#ffffff'];
const WOOD_HEX = ['#f0a050', '#d88038'];

function chunk(ctx, s, col, seed) {
  // 조금 삐뚤한 젤리 조각
  const pts = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    const r = s * (0.36 + 0.1 * Math.sin(seed * 7 + i * 2.3));
    pts.push([s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r]);
  }
  const path = () => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
  };
  path();
  stroke(ctx, dim(col, 0.45), s * 0.12);
  path();
  fill(ctx, lin(ctx, 0, 0, 0, s, [lit(col, 0.5), col, dim(col, 0.12)]));
  clipped(ctx, path, () => {
    ellipse(ctx, s * 0.45, s * 0.3, s * 0.3, s * 0.16, -0.3);
    fill(ctx, 'rgba(255,255,255,0.75)');
  });
}

export function makeFxArt(scene) {
  if (scene.textures.exists('fx_glow')) return;
  for (let c = 1; c < BLOCK_HEX.length; c++) {
    const col = BLOCK_HEX[c];
    canvasTex(scene, 'fx_shard' + c, 24, 24, (ctx) => chunk(ctx, 24, col, c * 1.7));
    canvasTex(scene, 'fx_glow' + c, 96, 96, (ctx) => {
      circle(ctx, 48, 48, 48);
      fill(ctx, rad(ctx, 48, 48, 0, 48, ['rgba(255,255,255,0.95)', rgba(lit(col, 0.3), 0.7), rgba(col, 0.25), rgba(col, 0)]));
    });
  }
  canvasTex(scene, 'fx_glow', 96, 96, (ctx) => {
    circle(ctx, 48, 48, 48);
    fill(ctx, rad(ctx, 48, 48, 0, 48, ['rgba(255,255,255,1)', 'rgba(255,248,210,0.6)', 'rgba(255,230,150,0.2)', 'rgba(255,220,120,0)']));
  });
  canvasTex(scene, 'fx_ring', 128, 128, (ctx) => {
    circle(ctx, 64, 64, 60);
    fill(ctx, rad(ctx, 64, 64, 34, 62, ['rgba(255,255,255,0)', 'rgba(255,250,220,0.95)', 'rgba(255,240,180,0.6)', 'rgba(255,230,150,0)']));
  });
  canvasTex(scene, 'fx_twinkle', 48, 48, (ctx) => {
    circle(ctx, 24, 24, 22);
    fill(ctx, rad(ctx, 24, 24, 0, 22, ['rgba(255,255,255,0.7)', 'rgba(255,240,180,0)']));
    const k = 22, w = 3.2;
    ctx.beginPath();
    ctx.moveTo(24, 24 - k);
    ctx.quadraticCurveTo(24 + w, 24 - w, 24 + k, 24);
    ctx.quadraticCurveTo(24 + w, 24 + w, 24, 24 + k);
    ctx.quadraticCurveTo(24 - w, 24 + w, 24 - k, 24);
    ctx.quadraticCurveTo(24 - w, 24 - w, 24, 24 - k);
    fill(ctx, '#ffffff');
  });
  canvasTex(scene, 'fx_flash', 64, 64, (ctx) => {
    rrect(ctx, 4, 4, 56, 56, 16);
    fill(ctx, rad(ctx, 32, 32, 6, 40, ['rgba(255,255,255,1)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']));
  });
  // 가로 빛줄기: 가운데가 하얗고 위아래로 금빛이 번지며 양 끝이 사라진다
  canvasTex(scene, 'fx_beam', 256, 64, (ctx) => {
    ctx.fillStyle = lin(ctx, 0, 0, 0, 64, ['rgba(255,220,90,0)', 'rgba(255,225,110,0.55)', 'rgba(255,255,255,1)', 'rgba(255,225,110,0.55)', 'rgba(255,220,90,0)']);
    ctx.fillRect(0, 0, 256, 64);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = lin(ctx, 0, 0, 256, 0, ['rgba(0,0,0,0)', 'rgba(0,0,0,1)', 'rgba(0,0,0,1)', 'rgba(0,0,0,0)']);
    ctx.fillRect(0, 0, 256, 64);
    ctx.globalCompositeOperation = 'source-over';
  });
  // 햇살 (칭찬 글자 뒤에서 돈다)
  canvasTex(scene, 'fx_rays', 320, 320, (ctx) => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI / n) * 0.9;
      ctx.beginPath();
      ctx.moveTo(160, 160);
      ctx.arc(160, 160, 160, a0, a1);
      ctx.closePath();
      fill(ctx, rad(ctx, 160, 160, 10, 160, [i % 2 ? 'rgba(255,240,160,0.9)' : 'rgba(255,255,255,0.9)', 'rgba(255,220,100,0.35)', 'rgba(255,210,80,0)']));
    }
    circle(ctx, 160, 160, 70);
    fill(ctx, rad(ctx, 160, 160, 0, 70, ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0)']));
  });
  CONF.forEach((col, i) =>
    canvasTex(scene, 'fx_conf' + i, 12, 18, (ctx) => {
      rrect(ctx, 1, 1, 10, 16, 3);
      fill(ctx, lin(ctx, 0, 0, 12, 0, [lit(col, 0.4), col, dim(col, 0.2)]));
      rrect(ctx, 1, 1, 10, 16, 3);
      stroke(ctx, dim(col, 0.35), 1);
    }),
  );
  WOOD_HEX.forEach((col, i) =>
    canvasTex(scene, 'fx_wood' + i, 28, 12, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(2, 3);
      ctx.lineTo(24, 1);
      ctx.lineTo(27, 6);
      ctx.lineTo(22, 11);
      ctx.lineTo(3, 9);
      ctx.closePath();
      stroke(ctx, '#6a3410', 2);
      ctx.beginPath();
      ctx.moveTo(2, 3);
      ctx.lineTo(24, 1);
      ctx.lineTo(27, 6);
      ctx.lineTo(22, 11);
      ctx.lineTo(3, 9);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, 0, 0, 12, [lit(col, 0.35), col, dim(col, 0.2)]));
    }),
  );
  canvasTex(scene, 'fx_smoke', 64, 64, (ctx) => {
    circle(ctx, 32, 32, 30);
    fill(ctx, rad(ctx, 30, 28, 0, 32, ['rgba(255,255,255,0.85)', 'rgba(220,235,255,0.5)', 'rgba(200,220,255,0)']));
  });
  // 얼음 조각 (뾰족한 삼각 유리)
  canvasTex(scene, 'fx_ice', 22, 22, (ctx) => {
    const p = () => {
      ctx.beginPath();
      ctx.moveTo(11, 1);
      ctx.lineTo(20, 17);
      ctx.lineTo(5, 21);
      ctx.closePath();
    };
    p();
    stroke(ctx, '#3a8ec8', 2);
    p();
    fill(ctx, lin(ctx, 0, 0, 0, 22, ['#ffffff', '#bfeeff', '#7cc8f0']));
  });
  // 잎사귀 조각
  canvasTex(scene, 'fx_leaf', 22, 22, (ctx) => {
    const p = () => {
      ctx.beginPath();
      ctx.moveTo(11, 1);
      ctx.quadraticCurveTo(21, 11, 11, 21);
      ctx.quadraticCurveTo(1, 11, 11, 1);
    };
    p();
    stroke(ctx, '#1a5a12', 2);
    p();
    fill(ctx, lin(ctx, 0, 0, 0, 22, ['#c8ff7a', '#5ccf3a', '#2f9a24']));
  });
}

export class Fx {
  constructor(scene, depth = 20) {
    makeFxArt(scene);
    this.s = scene;
    this.D = depth;
    const Z = ZOOM;
    this.shards = {};
    this.twinkle = scene.add.particles(0, 0, 'fx_twinkle', {
      speed: { min: 40, max: 220 }, angle: { min: 0, max: 360 }, lifespan: { min: 350, max: 800 },
      scale: { start: 0.75 / Z, end: 0 }, rotate: { min: 0, max: 90 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false,
    }).setDepth(depth + 3);
    this.woodChips = [0, 1].map((i) => scene.add.particles(0, 0, 'fx_wood' + i, {
      speed: { min: 140, max: 380 }, angle: { min: 190, max: 350 }, lifespan: { min: 500, max: 850 },
      scale: { start: 1 / Z, end: 0.5 / Z }, rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + 9 },
      alpha: { start: 1, end: 0, ease: 'Quad.In' }, gravityY: 1100, emitting: false,
    }).setDepth(depth + 1));
    this.iceChips = scene.add.particles(0, 0, 'fx_ice', {
      speed: { min: 160, max: 420 }, angle: { min: 0, max: 360 }, lifespan: { min: 450, max: 800 },
      scale: { start: 1 / Z, end: 0.4 / Z }, rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + 8 },
      alpha: { start: 1, end: 0, ease: 'Quad.In' }, gravityY: 1000, emitting: false,
    }).setDepth(depth + 1);
    this.leaves = scene.add.particles(0, 0, 'fx_leaf', {
      speed: { min: 80, max: 260 }, angle: { min: 0, max: 360 }, lifespan: { min: 600, max: 1000 },
      scale: { start: 1 / Z, end: 0.5 / Z }, rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + 4 },
      alpha: { start: 1, end: 0, ease: 'Quad.In' }, gravityY: 500, emitting: false,
    }).setDepth(depth + 1);
    this.smoke = scene.add.particles(0, 0, 'fx_smoke', {
      speed: { min: 20, max: 90 }, angle: { min: 0, max: 360 }, lifespan: { min: 500, max: 900 },
      scale: { start: 0.4 / Z, end: 1.3 / Z }, alpha: { start: 0.75, end: 0 }, gravityY: -40, emitting: false,
    }).setDepth(depth);
    this.confetti = CONF.map((_, i) => scene.add.particles(0, 0, 'fx_conf' + i, {
      lifespan: { min: 1500, max: 2400 }, speed: { min: 320, max: 720 }, angle: { min: 238, max: 302 },
      gravityY: 560,
      rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + 6 },
      scaleX: { onEmit: () => 1 / Z, onUpdate: (p, k, t) => (Math.cos(t * 26 + p.x * 0.05) / Z) },
      scaleY: 1 / Z, alpha: { start: 1, end: 0, ease: 'Expo.In' }, emitting: false,
    }).setDepth(depth + 30));
  }

  shardEmitter(color) {
    if (!this.shards[color]) {
      const Z = ZOOM;
      this.shards[color] = this.s.add.particles(0, 0, 'fx_shard' + color, {
        speed: { min: 150, max: 420 }, angle: { min: 0, max: 360 }, lifespan: { min: 450, max: 850 },
        scale: { start: 1.05 / Z, end: 0.35 / Z }, rotate: { onEmit: () => Phaser.Math.Between(0, 360), onUpdate: (p, k, t, v) => v + 7 },
        alpha: { start: 1, end: 0, ease: 'Quad.In' }, gravityY: 1000, emitting: false,
      }).setDepth(this.D + 1);
    }
    return this.shards[color];
  }

  // 화면에 잠깐 뜨는 그림 하나 (커지면서 사라짐)
  puff(key, x, y, size0, size1, dur, { alpha = 1, add = true, depth = 0, angle = 0, ease = 'Cubic.Out' } = {}) {
    const im = this.s.add.image(x, y, key).setDepth(this.D + depth).setAlpha(alpha).setAngle(angle);
    if (add) im.setBlendMode(Phaser.BlendModes.ADD);
    im.setDisplaySize(size0, size0);
    const k = size1 / size0;
    this.s.tweens.add({ targets: im, scaleX: im.scaleX * k, scaleY: im.scaleY * k, alpha: 0, duration: dur, ease, onComplete: () => im.destroy() });
    return im;
  }

  // 블록 하나 터짐: 하얀 번쩍 + 색 빛 + 고리 + 젤리 조각 + 반짝 별
  pop(x, y, color, cell, big = false) {
    this.puff('fx_flash', x, y, cell * 0.95, cell * 1.3, 180, { alpha: 0.8, depth: 2 });
    this.puff('fx_glow' + color, x, y, cell * 0.6, cell * (big ? 2 : 1.7), 340, { alpha: 0.5 });
    this.puff('fx_ring', x, y, cell * 0.3, cell * 1.6, 320, { alpha: 0.9, depth: 1 });
    this.shardEmitter(color).explode(big ? 8 : 5, x, y);
    this.twinkle.explode(big ? 4 : 2, x, y);
  }

  // 얼음: 금 갈 때(crack)는 조금, 깨질 때는 와르르
  ice(x, y, cell, crack = false) {
    this.puff('fx_flash', x, y, cell * 0.95, cell * (crack ? 1.1 : 1.4), 200, { alpha: crack ? 0.6 : 0.9, depth: 2 });
    this.iceChips.explode(crack ? 4 : 10, x, y);
    this.twinkle.explode(crack ? 1 : 4, x, y);
  }

  // 덩굴: 잎이 흩날림. grow = 번질 때 (잎이 조금 튐)
  leaf(x, y, cell, grow = false) {
    if (!grow) this.puff('fx_flash', x, y, cell * 0.95, cell * 1.3, 180, { alpha: 0.7, depth: 2 });
    this.leaves.explode(grow ? 3 : 7, x, y);
  }

  wood(x, y, cell) {
    this.puff('fx_flash', x, y, cell * 0.95, cell * 1.3, 180, { alpha: 0.8, depth: 2 });
    this.woodChips[0].explode(4, x, y);
    this.woodChips[1].explode(4, x, y);
    this.smoke.explode(3, x, y);
  }

  // 지워지는 줄을 따라 빛줄기가 펴졌다가 가늘어진다
  beam(x, y, len, thick, vertical = false) {
    const im = this.s.add.image(x, y, 'fx_beam').setBlendMode(Phaser.BlendModes.ADD).setDepth(this.D + 4);
    im.setDisplaySize(len * 1.15, thick * 1.8);
    if (vertical) im.setAngle(90);
    const sx = im.scaleX, sy = im.scaleY;
    im.scaleX = sx * 0.1;
    this.s.tweens.add({ targets: im, scaleX: sx, duration: 150, ease: 'Cubic.Out' });
    this.s.tweens.add({ targets: im, scaleY: sy * 0.15, alpha: 0, delay: 120, duration: 380, ease: 'Quad.In', onComplete: () => im.destroy() });
    for (let k = 0; k < 7; k++) {
      const t = (k + 0.5) / 7 - 0.5;
      this.twinkle.explode(1, vertical ? x : x + t * len, vertical ? y + t * len : y);
    }
  }

  // 큰 폭발 (폭탄·망치·로켓)
  shock(x, y, cell, big = true) {
    this.puff('fx_glow', x, y, cell, cell * (big ? 5 : 3), 420, { alpha: 1, depth: 2 });
    this.puff('fx_ring', x, y, cell * 0.5, cell * (big ? 5.5 : 3.5), 450, { depth: 3 });
    if (big) this.puff('fx_ring', x, y, cell * 0.3, cell * 3.5, 600, { alpha: 0.6, depth: 3 });
    this.smoke.explode(big ? 8 : 4, x, y);
    this.twinkle.explode(big ? 12 : 6, x, y);
    for (let c = 1; c < BLOCK_HEX.length; c++) this.shardEmitter(c).explode(big ? 3 : 1, x, y);
  }

  // 칭찬 글자 뒤에서 도는 햇살
  rays(x, y, size = 360) {
    const im = this.s.add.image(x, y, 'fx_rays').setBlendMode(Phaser.BlendModes.ADD).setDepth(this.D + 18).setAlpha(0);
    im.setDisplaySize(size * 0.4, size * 0.4);
    const k = im.scaleX;
    this.s.tweens.add({ targets: im, scale: k * 2.5, angle: 50, duration: 1100, ease: 'Sine.Out' });
    this.s.tweens.add({ targets: im, alpha: 0.85, duration: 180, yoyo: true, hold: 520, onComplete: () => im.destroy() });
  }

  // 색종이 팡! (x, y에서 위로 터져서 팔랑팔랑 떨어짐)
  burstConfetti(x, y, n = 40) {
    for (let i = 0; i < n; i++) this.confetti[i % this.confetti.length].explode(1, x + Phaser.Math.Between(-30, 30), y);
  }

  // 여러 군데서 차례로 색종이 팡팡 (이겼을 때)
  rainConfetti(xs = [90, 450, 270, 160, 380], y = 900, each = 22) {
    xs.forEach((x, k) => this.s.time.delayedCall(k * 160, () => this.burstConfetti(x, y, each)));
  }

  sparkle(x, y, n = 1) {
    this.twinkle.explode(n, x, y);
  }
}
