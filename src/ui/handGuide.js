// 처음 하는 사람용 손가락 안내: 손이 아래 블록을 집어 놓을 곳까지 끌고 가는 모습을 되풀이해서 보여 준다.
// 블록을 집으면 사라지고, 줄이 안 지워지는 곳에 놓았거나 가만히 있으면 다시 나온다. (data/guide.json)
import cfg from '../../data/guide.json';
import { Save } from '../save.js';
import { N } from '../game/engine.js';
import { CELL, text, card } from './kit.js';
import { icon } from './icons.js';

export const guideOn = (scene) => scene.mode === 'level' && cfg.levels.includes(scene.level?.id) && (Save.data.cleared || 0) < scene.level.id;

// 지금 놓으면 가장 많이 지워지는 곳. 지워지는 곳이 없으면 null
export function bestMove(pg) {
  let best = null;
  pg.tray.forEach((p, slot) => {
    if (!p) return;
    for (let r = 0; r <= N - p.h; r++) for (let c = 0; c <= N - p.w; c++) {
      if (!pg.canPlace(p, r, c)) continue;
      const n = pg.preview(p, r, c).cleared.length;
      if (n > (best?.n || 0)) best = { slot, r, c, n, piece: p };
    }
  });
  return best;
}

export class HandGuide {
  // geo: { bx, by, trayPos(slot, piece), trayScale(piece) }
  constructor(scene, geo) {
    this.scene = scene;
    this.geo = geo;
    this.parts = [];
    this.tweens = [];
  }

  // delay초 뒤에 보여 준다
  later(sec = cfg.idleSec) {
    this.hide();
    this.timer = this.scene.time.delayedCall(sec * 1000, () => this.show());
  }

  show() {
    this.hide();
    const s = this.scene;
    if (s.busy || s.drag || s.target || s._pops?.length || s.pg.status !== 'play') return this.later();
    const m = bestMove(s.pg);
    if (!m) return;
    const { bx, by } = this.geo;
    const tx = bx + m.c * CELL, ty = by + m.r * CELL;
    // 놓을 곳: 은은하게 깜빡이는 블록
    const spot = s.makePieceView(m.piece, 1).setDepth(4).setPosition(tx, ty).setAlpha(0.2);
    this.tweens.push(s.tweens.add({ targets: spot, alpha: 0.5, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
    // 안내 글 (놓을 곳 위)
    const msg = cfg.text[s.level.id];
    if (msg) {
      const t = text(s, 0, 0, msg, 23, '#ffffff', { wrap: 440 });
      const y = Math.max(by + 50, ty - 62);
      const b = s.add.container(270, y).setDepth(38);
      b.add(card(s, 0, 0, Math.round(t.width + 50), Math.round(t.height + 26), 0x2f86ea, { border: 0xffc93c, radius: 24 }));
      b.add(t);
      this.parts.push(b);
      this.tweens.push(s.tweens.add({ targets: b, y: y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
    }
    // 손과 블록이 같이 움직인다
    const sc = this.geo.trayScale(m.piece);
    const from = this.geo.trayPos(m.slot, m.piece);
    const pw = m.piece.w * CELL, ph = m.piece.h * CELL;
    const ghost = s.makePieceView(m.piece, sc).setDepth(39).setPosition(from.x, from.y);
    const hand = icon(s, 0, 0, 'hand', 92).setOrigin(0.36, 0.06).setDepth(40);
    this.parts.push(spot, ghost, hand);
    const st = { k: 0, a: 0, press: 0 };
    const draw = () => {
      const scl = sc + (1 - sc) * st.k;
      const x = from.x + (tx - from.x) * st.k, y = from.y + (ty - from.y) * st.k;
      ghost.setPosition(x, y).setScale(scl).setAlpha(st.a * 0.85);
      hand.setPosition(x + (pw * scl) / 2, y + (ph * scl) * 0.6).setAlpha(st.a);
      const hs = (92 / hand.width) * (1.12 - 0.12 * st.press);
      hand.setScale(hs);
    };
    draw();
    this.tweens.push(s.tweens.chain({
      targets: st, loop: -1, loopDelay: 350,
      tweens: [
        { a: 1, duration: 220, onUpdate: draw },
        { press: 1, duration: 180, onUpdate: draw },
        { k: 1, duration: 900, ease: 'Sine.InOut', onUpdate: draw },
        { press: 0, duration: 180, onUpdate: draw },
        { a: 0, duration: 260, delay: 250, onUpdate: draw },
        { k: 0, duration: 10, onUpdate: draw },
      ],
    }));
  }

  hide() {
    this.timer?.remove();
    this.timer = null;
    this.tweens.forEach((t) => t.stop());
    this.tweens = [];
    this.parts.forEach((p) => p.destroy());
    this.parts = [];
  }
}
