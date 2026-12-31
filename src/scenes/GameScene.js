// 게임 판 화면 (레벨 모드 / 클래식 모드). 규칙은 game/engine.js, 여기는 보여주기와 손맛.
import Phaser from 'phaser';
import { W, setupCamera, ZOOM, TOP, EXTRA } from '../view.js';
import { PuzzleGame, N, BLOCK, WOOD, ICE, VINE, STONE, TIMER, SNOW, LOCK, OPEN, GOAL_OF, GOAL_KEYS, loadPieces } from '../game/engine.js';
import piecesJson from '../../data/pieces.json';
import levelsJson from '../../data/levels.json';
import GUIDE from '../../data/guide.json';
import { boxW, fitText, makeTextures, img, text, button, iconButton, popup, roundRect, card, toast, CELL, BLOCK_COLORS, UI_COLORS, paintedAt } from '../ui/kit.js';
import { backdrop } from '../ui/backdrop.js';
import { lin, rrect, fill, stroke, lit, dim, rgba, clipped, softSpot } from '../ui/paint.js';
import { Fx } from '../ui/fx.js';
import { Music } from '../game/music.js';
import { icon, GOAL_TEX } from '../ui/icons.js';
import { showLevelStart, showBuyBooster, showHearts, showNewBoosters, showReward } from '../ui/dialogs.js';
import { HandGuide, guideOn } from '../ui/handGuide.js';
import { rewardAd, adOnScreen } from '../platform/index.js';
import { Sound, buzz } from '../game/sound.js';
import { applyTheme, THEMES } from '../game/theme.js';
import * as Daily from '../game/daily.js';
import { Save } from '../save.js';
import * as E from '../game/economy.js';
import { LOCALE, isKo } from '../i18n/index.js';

const PIECES = loadPieces(piecesJson);
export const LEVELS = levelsJson.levels;

const BX = (W - CELL * N) / 2; // 판 왼쪽 위
const BY = 200;
const BOARD_CX = BX + (CELL * N) / 2;
const BOARD_CY = BY + (CELL * N) / 2;
const TRAY_Y = 800;
const BOOST_Y = 918 + EXTRA / 2; // 판 중 부스터 줄 (긴 폰이면 화면 맨 아래에 붙음)
const TRAY_X = [92, 270, 448];
const TRAY_SCALE = 0.56;
const LIFT = 96; // 끄는 동안 블록을 손가락 위로 띄우는 거리 (손가락에 안 가리게)
const DIFF = { easy: null, normal: null, hard: { label: '어려움', color: 0xff7a45 }, super: { label: '아주 어려움', color: 0xff3d6a } };
const PRAISE = ['', '', '좋아요!', '대단해요!', '엄청나요!', '완벽해요!'];

// 글자 안을 위→아래 그라데이션으로 칠한다 (칭찬·클리어 글자)
function gradText(t, stops) {
  const g = t.context.createLinearGradient(0, 0, 0, t.height);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  t.setFill(g);
  t.setShadow(0, 5, 'rgba(10,30,100,0.45)', 0, true, false);
  return t;
}
const COIN_REWARD = E.ECO.levelReward;

const cx = (c) => BX + c * CELL + CELL / 2;
const cy = (r) => BY + r * CELL + CELL / 2;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  init(data) {
    this.mode = data.mode || 'level';
    this.levelId = data.levelId || 1;
    this.pre = data.pre || {};
    this.giftLeft = { ...(data.gift || {}) };
    this.preUsed = data.used || [];
    this.itemUsed = false; // 판 중 부스터를 썼나
  }

  create() {
    setupCamera(this);
    this.theme = applyTheme(this);
    makeTextures(this);
    Music.play('game');
    // level: 지도 레벨 / daily: 오늘의 퍼즐 (하트를 안 씀) / classic: 끝없이
    this.level = this.mode === 'level' ? LEVELS.find((l) => l.id === this.levelId) : this.mode === 'daily' ? Daily.puzzle() : null;
    this.daily = this.mode === 'daily';
    this.freeLife = E.hearts().inf > 0; // 무한 하트일 때 시작한 판은 져도 하트가 안 줄어듦
    if (this.mode === 'level' && !this.level) this.level = LEVELS[0];
    this.pg = new PuzzleGame({ level: this.level, pieces: PIECES, seed: (Date.now() & 0xffffff) + 1 });
    this.coinContinues = 0;
    this.adUsed = false;
    this.preRes = this.level ? this.pg.applyPre(this.pre, { smallIds: E.ECO.smallPieces, smallCount: E.ECO.smallCount }) : { rockets: [] };
    this.target = null;
    this.guide = guideOn(this) ? new HandGuide(this, { bx: BX, by: BY, trayPos: (sl, p) => this.trayPos(sl, p), trayScale: (p) => this.trayScale(p) }) : null;
    this.busy = true;
    this.sprites = new Array(64).fill(null);
    this.trayViews = [null, null, null];
    this.shown = Object.fromEntries(GOAL_KEYS.map((k) => [k, 0]));
    this.shownScore = 0;
    this.tinted = [];

    this.drawBackground();
    this.drawBoard();
    this.buildHud();
    this.buildFx();
    for (let i = 0; i < 64; i++) if (this.pg.kind[i] && !this.preRes.rockets.includes(i)) this.makeCell(i, false);
    this.buildTrayZones();
    if (this.level) this.buildBoosters();
    this.buildTargetZone();
    this.refreshHud(true);

    this.input.on('pointermove', (p) => this.onDragMove(p));
    this.input.on('pointerup', (p) => this.onDragEnd(p));
    this.input.on('pointerupoutside', (p) => this.onDragEnd(p));

    this.watchBackground();
    if (this.level) this.showIntro();
    else this.startPlay();
  }

  // ---------- 다른 앱으로 나갔다 올 때 ----------
  // 잠깐 나감: 게임·소리가 멈췄다가 그대로 이어짐. 오래 나갔다 오면 '잠깐 멈춤' 창.
  // 폰이 게임을 꺼 버리면: 그 판은 그냥 사라지고 다음에 켜면 지도부터 (사용자 결정 2026-12-20).
  watchBackground() {
    const ev = this.game.events;
    const onHide = () => {
      this.hiddenAt = Date.now();
      if (this.drag) {
        this.drag.ok = false; // 들고 있던 블록은 제자리로
        this.onDragEnd();
      }
    };
    const onShow = () => {
      const away = Date.now() - (this.hiddenAt || Date.now());
      this.hiddenAt = 0;
      if (away >= E.ECO.pauseScreenAfterSec * 1000 && this.pg.status === 'play' && !this.pausePop && !adOnScreen()) this.showPause();
    };
    ev.on('hidden', onHide);
    ev.on('visible', onShow);
    this.events.once('shutdown', () => {
      ev.off('hidden', onHide);
      ev.off('visible', onShow);
    });
  }

  showPause() {
    if (this.target) this.exitTarget();
    const resume = () => pop.close(() => (this.pausePop = null));
    const pop = popup(this, 400, 300, 2500, { title: '잠깐 멈춤', titleColor: 0x3f9cff, onBack: resume });
    this.pausePop = pop;
    const P = pop.panel;
    P.add(text(this, 0, -36, '돌아왔네요!\n판은 그대로 있어요', 24, '#ffffff', { align: 'center', maxW: 350, maxH: 90 }));
    P.add(button(this, 0, 70, 260, 70, '계속하기', UI_COLORS.green, resume, { size: 28 }));
  }

  // ---------- 판 중 부스터 (아래 줄) ----------

  boosterCount(id) {
    return E.count(id) + (this.giftLeft[id] || 0);
  }

  spendBooster(id) {
    this.itemUsed = true;
    if (this.giftLeft[id] > 0) this.giftLeft[id]--;
    else if (!E.useBooster(id)) return false;
    this.refreshBoosters();
    return true;
  }

  buildBoosters() {
    const D = 30;
    this.boostViews = {};
    E.IN_IDS.forEach((id, k) => {
      const x = 270 + (k - 1.5) * 116;
      const b = iconButton(this, x, BOOST_Y, 68, id, () => this.onBooster(id), { color: 0x5ec8ff, iconScale: 0.8 }).setDepth(D);
      const badge = this.add.container(x + 26, BOOST_Y - 26).setDepth(D + 1);
      this.boostViews[id] = { b, badge };
    });
    this.refreshBoosters();
  }

  refreshBoosters() {
    if (!this.boostViews) return;
    for (const [id, v] of Object.entries(this.boostViews)) {
      v.badge.removeAll(true);
      const open = E.isUnlocked(id);
      v.b.icon.setAlpha(open ? 1 : 0.3);
      v.b.plate.setAlpha(open ? 1 : 0.6);
      const g = this.add.graphics();
      v.badge.add(g);
      if (!open) {
        v.badge.add(icon(this, -26, 26, 'lock', 34));
        continue;
      }
      const n = this.boosterCount(id);
      if (n > 0) {
        g.fillStyle(0x8a0f28, 1).fillCircle(0, 1.5, 16);
        g.fillStyle(0xffffff, 1).fillCircle(0, 0, 16);
        g.fillStyle(0xff3d5a, 1).fillCircle(0, 0, 13);
        g.fillStyle(0xffffff, 0.35).fillEllipse(0, -6, 16, 7);
        v.badge.add(text(this, 0, 0, String(n), 17));
      } else v.badge.add(icon(this, 0, 0, 'plus', 30));
    }
  }

  onBooster(id) {
    const b = E.BOOSTERS[id];
    if (!E.isUnlocked(id)) return toast(this, `레벨 ${b.unlock}에서 열려요`, 700);
    if (this.target) return this.exitTarget();
    if (this.busy || this.drag || this.pg.status !== 'play') return;
    if (this.boosterCount(id) <= 0) return showBuyBooster(this, id, () => this.refreshBoosters());
    if (id === 'hammer' || id === 'line') return this.enterTarget(id);
    if (id === 'shuffle') {
      if (!this.pg.shuffle()) return toast(this, '바꿀 블록이 없어요', 700);
      this.spendBooster(id);
      Sound.pick();
      this.busy = true;
      this.showTray(true);
      this.time.delayedCall(380, () => this.afterMove(this.pg.status, this.pg.reason));
      return;
    }
    if (id === 'undo') {
      if (!this.pg.undoState) return toast(this, '되돌릴 수가 없어요', 700);
      this.spendBooster(id);
      this.pg.undo();
      Sound.pick();
      this.rebuildBoard();
      this.showTray(true);
      this.setGlow(this.pg.streak);
      this.refreshHud(true);
    }
  }

  // 되돌리기 뒤: 판 그림을 처음부터 다시
  rebuildBoard() {
    for (const s of this.sprites) if (s) this.dropSprite(s);
    this.sprites = new Array(64).fill(null);
    this.epoch = (this.epoch || 0) + 1; // 날아가던 보석이 되돌린 뒤에 세어지지 않게
    for (let i = 0; i < 64; i++) if (this.pg.kind[i]) this.makeCell(i, true);
    for (const k of GOAL_KEYS) if (this.pg.goals[k]) this.shown[k] = this.pg.goals[k].got;
  }

  dropSprite(s) {
    s.beat?.stop();
    for (const o of [s.base, s.gem, s.rk, s.num]) o?.destroy();
  }

  // 망치 / 한 줄 지우기: 판에서 칸이나 줄을 고른다
  buildTargetZone() {
    const size = CELL * N;
    this.targetZone = this.add.zone(BX + size / 2, BY + size / 2, size, size).setDepth(7);
    this.targetHl = this.add.graphics().setDepth(19);
    const cellAt = (p) => {
      const c = Math.floor((p.worldX - BX) / CELL), r = Math.floor((p.worldY - BY) / CELL);
      return r >= 0 && c >= 0 && r < N && c < N ? { r, c } : null;
    };
    this.targetZone.on('pointerdown', (p) => this.showTargetHl(cellAt(p)));
    this.targetZone.on('pointermove', (p) => p.isDown && this.showTargetHl(cellAt(p)));
    this.targetZone.on('pointerup', (p) => {
      const at = cellAt(p);
      this.targetHl.clear();
      if (at) this.applyTarget(at);
    });
  }

  showTargetHl(at) {
    const g = this.targetHl;
    g.clear();
    if (!at || !this.target) return;
    g.fillStyle(0xffffff, 0.35).lineStyle(4, 0xffe27a, 1);
    if (this.target.id === 'hammer') {
      g.fillRoundedRect(BX + at.c * CELL + 2, BY + at.r * CELL + 2, CELL - 4, CELL - 4, 10);
      g.strokeRoundedRect(BX + at.c * CELL + 2, BY + at.r * CELL + 2, CELL - 4, CELL - 4, 10);
    } else if (this.target.dir === 'row') {
      g.fillRoundedRect(BX + 2, BY + at.r * CELL + 2, CELL * N - 4, CELL - 4, 12);
      g.strokeRoundedRect(BX + 2, BY + at.r * CELL + 2, CELL * N - 4, CELL - 4, 12);
    } else {
      g.fillRoundedRect(BX + at.c * CELL + 2, BY + 2, CELL - 4, CELL * N - 4, 12);
      g.strokeRoundedRect(BX + at.c * CELL + 2, BY + 2, CELL - 4, CELL * N - 4, 12);
    }
  }

  enterTarget(id, dir = 'row') {
    Sound.pick();
    this.target = { id, dir };
    this.targetZone.setInteractive();
    const c = this.add.container(270, TRAY_Y).setDepth(35);
    this.targetUi = c;
    c.add(card(this, 0, 1, 512, 156, 0x2f86ea, { border: 0xffc93c, radius: 24 })); // 받침 테 안쪽에 쏙 들어가는 크기
    c.add(icon(this, -204, -40, id, 60));
    const msg = id === 'hammer' ? '깨뜨릴 칸을 눌러 주세요' : '지울 줄을 눌러 주세요';
    c.add(text(this, 20, -46, msg, 24, '#ffffff', { maxW: 380, maxH: 62 }));
    if (id === 'line') {
      const mk = (x, dir, label) => {
        const on = this.target.dir === dir;
        return button(this, x, 30, 130, 54, label, on ? UI_COLORS.blue : 0x4a5280, () => {
          if (on) return;
          this.exitTarget(true);
          this.enterTarget('line', dir);
        }, { size: 21 });
      };
      this.lineBtns = [mk(-150, 'row', '가로 줄'), mk(-6, 'col', '세로 줄')];
      c.add(this.lineBtns);
    }
    c.add(button(this, id === 'line' ? 160 : 0, 30, 150, 54, '취소', 0x5a628a, () => this.exitTarget(), { size: 22 }));
    for (const v of this.trayViews) v?.setVisible(false);
    // 판이 반짝이며 고르라고 알려 줌
    this.targetPulse = this.tweens.add({ targets: this.boardGlow, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    this.boardGlow.clear();
    this.boardGlow.lineStyle(6, 0xffe27a, 1).strokeRoundedRect(BX - 12, BY - 12, CELL * N + 24, CELL * N + 24, 24);
  }

  exitTarget(keepTray = false) {
    this.target = null;
    this.lineBtns = null;
    this.targetZone.disableInteractive();
    this.targetHl.clear();
    this.targetUi?.destroy();
    this.targetUi = null;
    this.targetPulse?.stop();
    this.boardGlow.setAlpha(1);
    this.setGlow(this.pg.streak);
    if (!keepTray) for (const v of this.trayViews) v?.setVisible(true);
  }

  applyTarget({ r, c }) {
    const t = this.target;
    if (!t) return;
    const res = t.id === 'hammer' ? this.pg.hammer(r * N + c) : this.pg.clearLine(t.dir, t.dir === 'row' ? r : c);
    if (!res) {
      Sound.invalid();
      const k = this.pg.kind[r * N + c];
      const msg = t.id !== 'hammer' ? '지울 게 없는 줄이에요' : k === STONE ? '돌은 안 깨져요' : k === LOCK ? '자물쇠는 열쇠로 먼저 열어야 해요' : '빈칸이에요';
      return toast(this, msg, 700);
    }
    this.spendBooster(t.id);
    this.exitTarget();
    this.busy = true;
    if (t.id === 'hammer') {
      // 망치가 내려찍는 연출
      const h = icon(this, cx(c) + 40, cy(r) - 60, 'hammer', 90).setDepth(45).setAngle(40);
      this.tweens.add({
        targets: h, angle: -30, x: cx(c) + 20, y: cy(r) - 30, duration: 160, ease: 'Quad.In',
        onComplete: () => {
          this.cameras.main.shake(140, 0.008);
          this.fx.shock(cx(c), cy(r), CELL, false);
          Sound.bomb();
          buzz(30);
          this.tweens.add({ targets: h, alpha: 0, y: h.y - 30, duration: 260, onComplete: () => h.destroy() });
          this.popCleared(res);
        },
      });
    } else {
      const g = this.add.graphics().setDepth(21);
      g.fillStyle(0xfff3a0, 0.9);
      if (t.dir === 'row') g.fillRoundedRect(BX - 20, BY + r * CELL + 8, CELL * N + 40, CELL - 16, 16);
      else g.fillRoundedRect(BX + c * CELL + 8, BY - 20, CELL - 16, CELL * N + 40, 16);
      g.setAlpha(0);
      this.tweens.add({ targets: g, alpha: 1, duration: 90, yoyo: true, hold: 60, onComplete: () => g.destroy() });
      Sound.clear(2, 1);
      buzz(30);
      this.cameras.main.shake(180, 0.006);
      this.time.delayedCall(90, () => this.popCleared(res));
    }
  }

  popCleared(res) {
    this.fireRockets(res.fired);
    res.cleared.forEach((info, k) => this.time.delayedCall(k * 22, () => this.popCell(info, k)));
    this.crackIce(res.cracked);
    this.showUnlock(res.unlocked, res.cleared.length * 22 + 150);
    this.refreshHud();
    this.time.delayedCall(res.cleared.length * 22 + 300, () => {
      this.markFit();
      this.afterMove(res.status, res.reason);
    });
  }

  // 로켓이 터지면 가로·세로로 빛줄기 + 로켓이 날아감
  fireRockets(list) {
    if (!list?.length) return;
    list.forEach((i, k) => {
      const r = Math.floor(i / N), c = i % N;
      this.time.delayedCall(k * 120, () => {
        Sound.rocket();
        buzz(25);
        this.fx.shock(cx(c), cy(r), CELL, false);
        this.fx.beam(BOARD_CX, cy(r), CELL * N, CELL);
        this.fx.beam(cx(c), BOARD_CY, CELL * N, CELL, true);
        this.cameras.main.shake(160, 0.007);
        const g = this.add.graphics().setDepth(21);
        g.fillStyle(0xfff3a0, 0.85);
        g.fillRoundedRect(BX - 10, BY + r * CELL + 10, CELL * N + 20, CELL - 20, 14);
        g.fillRoundedRect(BX + c * CELL + 10, BY - 10, CELL - 20, CELL * N + 20, 14);
        this.tweens.add({ targets: g, alpha: 0, duration: 380, ease: 'Quad.Out', onComplete: () => g.destroy() });
        for (const [dx, dy, ang] of [[1, 0, 45], [-1, 0, -135], [0, 1, 135], [0, -1, -45]]) {
          const rk = icon(this, cx(c), cy(r), 'rocket', 46).setDepth(46).setAngle(ang);
          this.tweens.add({ targets: rk, x: cx(c) + dx * 520, y: cy(r) + dy * 520, duration: 420, ease: 'Quad.In', onComplete: () => rk.destroy() });
        }
      });
    });
  }

  // ---------- 그리기 ----------

  drawBackground() {
    backdrop(this, this.theme).setDepth(0);
  }

  drawBoard() {
    const size = CELL * N;
    this.boardGlow = this.add.graphics().setDepth(1);
    const g = this.add.graphics().setDepth(1);
    // 판 테두리: 그림자 → 두꺼운 사탕 테 (위는 밝고 아래는 두께) → 움푹 파인 속판
    const F = size + 24;
    const th = this.theme;
    paintedAt(this, 'board_frame_' + th.id, BX + size / 2, BY + size / 2, F, F, 20, (ctx) => {
      for (const [d, a] of [[12, 0.1], [9, 0.14], [6, 0.18]]) {
        rrect(ctx, -d, 2, F + d * 2, F + d + 4, 28 + d);
        fill(ctx, rgba(th.edge, a));
      }
      rrect(ctx, -10, -10, F + 20, F + 25, 34);
      fill(ctx, th.edge);
      rrect(ctx, -8, -8, F + 16, F + 21, 32);
      fill(ctx, lin(ctx, 0, F - 20, 0, F + 13, [dim(th.frame[2], 0.12), dim(th.frame[2], 0.38)]));
      const ring = () => rrect(ctx, -8, -8, F + 16, F + 16, 32);
      ring();
      fill(ctx, lin(ctx, 0, -8, 0, F + 8, th.frame));
      clipped(ctx, ring, () => {
        ring();
        stroke(ctx, 'rgba(255,255,255,0.9)', 3);
        // 테 위의 반짝임
        for (const [x, w] of [[34, 70], [112, 16], [F - 92, 34]]) {
          rrect(ctx, x, -4.8, w, 3, 1.5);
          fill(ctx, 'rgba(255,255,255,0.7)');
        }
      });
      const well = () => rrect(ctx, 0, 0, F, F, 24);
      rrect(ctx, -1.5, -1.5, F + 3, F + 3, 25.5);
      fill(ctx, dim(th.frame[2], 0.45));
      well();
      fill(ctx, lin(ctx, 0, 0, 0, F, th.board));
      clipped(ctx, well, () => {
        ctx.fillStyle = lin(ctx, 0, 0, 0, 26, [rgba(th.edge, 0.85), rgba(th.edge, 0)]);
        ctx.fillRect(0, 0, F, 26);
        rrect(ctx, -1, -1, F + 2, F + 2, 24);
        stroke(ctx, rgba(lit(th.board[2], 0.4), 0.35), 4);
      });
    }).setDepth(1);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) img(this, cx(c), cy(r), 'slot', CELL).setDepth(1);
    this.hl = this.add.graphics().setDepth(3);
    this.setGlow(0);
    // 블록 세 개가 놓이는 받침: 판과 같은 사탕 테 + 블록마다 움푹한 자리
    paintedAt(this, 'tray4_' + th.id, 270, TRAY_Y + 1, 524, 164, 12, (ctx) => {
      const TW = 524, TH = 164;
      const body = () => rrect(ctx, 0, 0, TW, TH, 28);
      for (const [d, a] of [[7, 0.1], [4, 0.16]]) {
        rrect(ctx, -d, 3, TW + d * 2, TH + d + 3, 30 + d);
        fill(ctx, rgba(th.edge, a));
      }
      // 테: 어두운 바깥 선 → 아래 두께 → 밝은 사탕 테
      rrect(ctx, -6, -6, TW + 12, TH + 13, 34);
      fill(ctx, th.edge);
      rrect(ctx, -4.5, -4.5, TW + 9, TH + 10, 32.5);
      fill(ctx, dim(th.frame[2], 0.34));
      const ring = () => rrect(ctx, -4.5, -4.5, TW + 9, TH + 9, 32.5);
      ring();
      fill(ctx, lin(ctx, 0, -5, 0, TH + 5, th.frame));
      clipped(ctx, ring, () => {
        ring();
        stroke(ctx, 'rgba(255,255,255,0.85)', 2.4);
      });
      rrect(ctx, -1.2, -1.2, TW + 2.4, TH + 2.4, 29.2);
      fill(ctx, dim(th.frame[2], 0.45));
      body();
      fill(ctx, lin(ctx, 0, 0, 0, TH, [th.slot[0], th.slot[1], th.slot[2]]));
      clipped(ctx, body, () => {
        ctx.fillStyle = lin(ctx, 0, 0, 0, 20, [rgba(th.edge, 0.7), rgba(th.edge, 0)]);
        ctx.fillRect(0, 0, TW, 20);
        // 블록 자리 세 개: 은은한 빛 + 사이의 얕은 홈 (세로로 긴 블록도 넘치지 않게 칸막이는 안 그림)
        for (const tx of TRAY_X) softSpot(ctx, tx - 270 + TW / 2, TH * 0.56, 80, TH * 0.44, lit(th.slot[2], 0.55), 0.34);
        for (const x of [(TRAY_X[0] + TRAY_X[1]) / 2, (TRAY_X[1] + TRAY_X[2]) / 2].map((v) => v - 270 + TW / 2)) {
          ctx.fillStyle = lin(ctx, 0, 16, 0, TH - 16, [rgba(th.edge, 0), rgba(th.edge, 0.5), rgba(th.edge, 0.5), rgba(th.edge, 0)]);
          ctx.fillRect(x - 1.5, 16, 3, TH - 32);
          ctx.fillStyle = lin(ctx, 0, 16, 0, TH - 16, [rgba(lit(th.slot[2], 0.5), 0), rgba(lit(th.slot[2], 0.5), 0.5), rgba(lit(th.slot[2], 0.5), 0.5), rgba(lit(th.slot[2], 0.5), 0)]);
          ctx.fillRect(x + 1.5, 16, 1.5, TH - 32);
        }
      });
    }).setDepth(1);
  }

  setGlow(streak) {
    const g = this.boardGlow;
    g.clear();
    const size = CELL * N;
    const a = Math.min(1, streak / 6);
    const col = streak >= 4 ? 0xffd23f : 0x9fe8ff;
    g.lineStyle(4, col, 0.35 + a * 0.65).strokeRoundedRect(BX - 12, BY - 12, size + 24, size + 24, 24);
    if (streak >= 2) g.lineStyle(10, col, 0.12 + a * 0.2).strokeRoundedRect(BX - 16, BY - 16, size + 32, size + 32, 28);
  }

  makeCell(i, pop) {
    const r = Math.floor(i / N), c = i % N;
    const kind = this.pg.kind[i];
    const key = this.cellKey(i);
    const base = img(this, cx(c), cy(r), key, CELL - 2).setDepth(2);
    const g = this.pg.gem[i];
    const gem = g ? img(this, cx(c), cy(r), g === 2 ? 'key' : 'gem', CELL * 0.72).setDepth(2.5) : null;
    const rk = this.pg.rocket[i] ? icon(this, cx(c), cy(r), 'rocket', CELL * 0.82).setDepth(2.6) : null;
    if (rk) this.tweens.add({ targets: rk, angle: { from: -8, to: 8 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // 시한폭탄 숫자
    const num = kind === TIMER ? text(this, cx(c), cy(r) + 3, String(this.pg.timer[i]), 26, '#ffffff', { stroke: '#3a0010', strokeThickness: 5 }).setDepth(2.7) : null;
    this.sprites[i] = { base, gem, key, rk, num };
    if (num) this.paintTimer(i);
    if (pop) {
      for (const o of [base, gem, rk, num].filter(Boolean)) {
        const s = o.scaleX;
        o.setScale(s * 0.7);
        this.tweens.add({ targets: o, scale: s, duration: 220, ease: 'Back.Out' });
      }
    }
  }

  // 칸 그림 이름 (블록 색 / 장애물)
  cellKey(i) {
    const k = this.pg.kind[i];
    if (k === WOOD) return 'wood';
    if (k === ICE) return this.pg.hp[i] > 1 ? 'ice2' : 'ice1';
    if (k === VINE) return 'vine';
    if (k === STONE) return 'stone';
    if (k === TIMER) return 'tbomb';
    if (k === SNOW) return 'snow';
    if (k === LOCK) return 'lock';
    if (k === OPEN) return 'lockopen';
    return 'blk' + (this.pg.color[i] || 1);
  }

  // 시한폭탄 숫자 다시 쓰기. 3 이하면 빨갛게 두근두근
  paintTimer(i) {
    const s = this.sprites[i];
    if (!s?.num) return;
    const t = this.pg.timer[i];
    s.num.setText(String(Math.max(0, t)));
    const low = t <= 3;
    s.num.setColor(low ? '#ffe27a' : '#ffffff');
    if (low && !s.beat) s.beat = this.tweens.add({ targets: [s.base, s.num], scale: '*=1.12', duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  buildHud() {
    const D = 30;
    // 뒤로 (지도)
    const back = button(this, 46, TOP + 56, 62, 58, '‹', UI_COLORS.panel, () => this.askQuit(), { size: 40, radius: 18 });
    back.setDepth(D);
    if (this.level) {
      text(this, 270, TOP + 44, this.level.title || `레벨 ${this.level.id}`, 32, '#ffffff', { maxW: 270 }).setDepth(D);
      const d = DIFF[this.level.difficulty];
      if (d) {
        roundRect(this, 270, TOP + 80, boxW(d.label, 17, 18, 30), 30, d.color, 1, 15).setDepth(D);
        text(this, 270, TOP + 80, d.label, 17).setDepth(D);
      }
      // 남은 블록
      roundRect(this, 478, TOP + 58, 96, 74, UI_COLORS.panel, 1, 18).setDepth(D);
      text(this, 478, TOP + 36, '남은 블록', 14, '#aab3ff', { maxW: 88 }).setDepth(D);
      this.movesText = text(this, 478, TOP + 66, '0', 34).setDepth(D);
      // 목표
      this.buildGoals();
      this.scoreText = text(this, 270, BY + CELL * N + 37, '점수 0', 22, '#c9d0ff').setDepth(D);
    } else {
      text(this, 270, TOP + 44, '클래식', 30).setDepth(D);
      this.scoreText = text(this, 270, 118, '0', 54, '#ffffff', { stroke: '#123a8a', strokeThickness: 7 }).setDepth(D);
      this.bestText = text(this, 270, 164, `최고 ${Save.data.classicBest.toLocaleString(LOCALE)}`, 20, '#ffd76a').setDepth(D);
    }
  }

  buildGoals() {
    const D = 30;
    const goals = Object.keys(this.pg.goals);
    const w = goals.includes('score') ? 300 : 120 * goals.length + 60;
    roundRect(this, 270, 140, w, 66, UI_COLORS.bgDark, 1, 20).setDepth(D);
    this.goalViews = {};
    let x = 270 - ((goals.length - 1) * 120) / 2;
    for (const k of goals) {
      if (k === 'score') {
        text(this, 270, 124, '목표 점수', 15, '#aab3ff', { maxW: 200 }).setDepth(D);
        const bar = this.add.graphics().setDepth(D);
        const label = text(this, 270, 156, '', 20).setDepth(D + 1);
        this.goalViews.score = { bar, label };
      } else {
        const icon = img(this, x - 26, 140, GOAL_TEX[k], 42).setDepth(D);
        const label = text(this, x + 20, 141, '0', 30, '#ffffff', { ox: 0 }).setDepth(D);
        const check = text(this, x + 22, 141, '✓', 34, '#5df29a', { ox: 0 }).setDepth(D).setVisible(false);
        this.goalViews[k] = { icon, label, check, baseScale: icon.scaleX };
      }
      x += 120;
    }
  }

  refreshHud(instant = false) {
    const pg = this.pg;
    if (this.level) {
      this.movesText.setText(String(pg.movesLeft));
      const low = pg.movesLeft <= 3;
      this.movesText.setColor(low ? '#ff7d8a' : '#ffffff');
      if (low && !this.movesPulse && pg.status === 'play') {
        this.movesPulse = this.tweens.add({ targets: this.movesText, scale: 1.18, duration: 380, yoyo: true, repeat: -1 });
      } else if (!low && this.movesPulse) {
        this.movesPulse.stop();
        this.movesPulse = null;
        this.movesText.setScale(1);
      }
      for (const k of GOAL_KEYS) {
        const v = this.goalViews[k];
        if (!v) continue;
        const left = pg.goals[k].need - this.shown[k];
        v.label.setText(String(Math.max(0, left)));
        v.label.setVisible(left > 0);
        v.check.setVisible(left <= 0);
      }
      if (this.goalViews.score) {
        const need = pg.goals.score.need;
        const s = Math.min(need, this.shownScore);
        const { bar, label } = this.goalViews.score;
        bar.clear();
        bar.fillStyle(0x0f2f78, 1).fillRoundedRect(150, 144, 240, 24, 12);
        const f = s / need;
        if (f > 0) bar.fillStyle(f >= 1 ? UI_COLORS.green : UI_COLORS.gold, 1).fillRoundedRect(150, 144, Math.max(24, 240 * f), 24, 12);
        label.setText(`${s.toLocaleString(LOCALE)} / ${need.toLocaleString(LOCALE)}`);
      }
    }
    this.animateScore(instant);
  }

  animateScore(instant) {
    const target = this.pg.score;
    if (instant) this.shownScore = target;
    if (this.scoreTween) this.scoreTween.stop();
    const from = this.shownScore;
    const show = (v) => {
      this.shownScore = Math.round(v);
      if (this.level) {
        this.scoreText.setText(`점수 ${this.shownScore.toLocaleString(LOCALE)}`);
        if (this.goalViews.score) {
          const need = this.pg.goals.score.need;
          const s = Math.min(need, this.shownScore);
          const { bar, label } = this.goalViews.score;
          bar.clear();
          bar.fillStyle(0x0f2f78, 1).fillRoundedRect(150, 144, 240, 24, 12);
          const f = s / need;
          if (f > 0) bar.fillStyle(f >= 1 ? UI_COLORS.green : UI_COLORS.gold, 1).fillRoundedRect(150, 144, Math.max(24, 240 * f), 24, 12);
          label.setText(`${s.toLocaleString(LOCALE)} / ${need.toLocaleString(LOCALE)}`);
        }
      } else {
        this.scoreText.setText(this.shownScore.toLocaleString(LOCALE));
      }
    };
    if (instant || from === target) return show(target);
    this.scoreTween = this.tweens.addCounter({ from, to: target, duration: 420, ease: 'Cubic.Out', onUpdate: (tw) => show(tw.getValue()) });
    if (!this.level) this.tweens.add({ targets: this.scoreText, scale: 1.12, duration: 90, yoyo: true });
  }

  buildFx() {
    this.fx = new Fx(this, 20);
    this.burstTint = 0xffffff;
    this.burst = this.add.particles(0, 0, 'spark', {
      speed: { min: 90, max: 300 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 280, max: 620 },
      scale: { start: 0.55 / ZOOM, end: 0 },
      alpha: { start: 1, end: 0 },
      gravityY: 520,
      tint: { onEmit: () => this.burstTint },
      emitting: false,
      blendMode: 'ADD',
    }).setDepth(20);
    this.stars = this.add.particles(0, 0, 'star', {
      speed: { min: 120, max: 420 },
      angle: { min: 200, max: 340 },
      lifespan: { min: 700, max: 1200 },
      scale: { start: 0.6 / ZOOM, end: 0.1 / ZOOM },
      rotate: { min: 0, max: 360 },
      gravityY: 600,
      tint: [0xffd23f, 0xff9fd0, 0x7fe3ff, 0xb8ff8a],
      emitting: false,
    }).setDepth(25);
  }

  // ---------- 손에 든 블록 (아래 3칸) ----------

  buildTrayZones() {
    for (let s = 0; s < 3; s++) {
      const z = this.add.zone(TRAY_X[s], TRAY_Y, 176, 190).setInteractive().setDepth(6);
      z.on('pointerdown', (p) => this.onDragStart(s, p));
    }
  }

  makePieceView(piece, scale) {
    const c = this.add.container(0, 0).setDepth(5);
    for (const [r, cc] of piece.cells) {
      const key = piece.bomb ? 'bomb' : 'blk' + piece.color;
      c.add(img(this, cc * CELL + CELL / 2, r * CELL + CELL / 2, key, CELL - 2));
    }
    c.setScale(scale);
    c.piece = piece;
    return c;
  }

  // 폭탄은 한 칸짜리라 크게 보여준다
  trayScale(piece) {
    return piece.bomb ? 0.95 : TRAY_SCALE;
  }

  trayPos(slot, piece, scale = this.trayScale(piece)) {
    return { x: TRAY_X[slot] - (piece.w * CELL * scale) / 2, y: TRAY_Y - (piece.h * CELL * scale) / 2 };
  }

  showTray(animate) {
    for (let s = 0; s < 3; s++) this.showTraySlot(s, animate, s * 70);
  }

  showTraySlot(s, animate, delay = 0) {
    const p = this.pg.tray[s];
    if (this.trayViews[s]) this.trayViews[s].destroy();
    this.trayViews[s] = null;
    if (!p) return;
    const sc = this.trayScale(p);
    const v = this.makePieceView(p, sc);
    const pos = this.trayPos(s, p);
    v.setPosition(pos.x, pos.y);
    this.trayViews[s] = v;
    if (animate) {
      v.setScale(0.05);
      v.setPosition(TRAY_X[s], TRAY_Y + 40);
      v.setAlpha(0);
      this.tweens.add({ targets: v, x: pos.x, y: pos.y, scale: sc, alpha: 1, duration: 300, delay, ease: 'Back.Out' });
    }
    if (p.bomb) {
      // 폭탄: 둥실둥실 + 빛 (눈에 띄게)
      const glow = img(this, CELL / 2, CELL / 2, 'spark', CELL * 1.6).setTint(0xffb43c).setBlendMode('ADD').setAlpha(0.6);
      v.addAt(glow, 0);
      this.tweens.add({ targets: glow, alpha: 0.2, scale: glow.scaleX * 0.8, duration: 500, yoyo: true, repeat: -1 });
    }
    this.markFit();
  }

  // 놓을 곳이 없는 블록은 흐리게
  markFit() {
    for (let s = 0; s < 3; s++) {
      const v = this.trayViews[s];
      if (!v || v === this.drag?.view) continue;
      let fits = false;
      const p = this.pg.tray[s];
      for (let r = 0; r <= N - p.h && !fits; r++) for (let c = 0; c <= N - p.w && !fits; c++) fits = this.pg.canPlace(p, r, c);
      v.setAlpha(fits ? 1 : 0.35);
    }
  }

  onDragStart(slot, p) {
    if (this.busy || this.drag || this.target || this.pg.status !== 'play') return;
    const view = this.trayViews[slot];
    const piece = this.pg.tray[slot];
    if (!view || !piece) return;
    this.guide?.hide();
    this.bombTip?.destroy();
    Sound.unlock();
    Sound.pick();
    buzz(6);
    view.setDepth(10).setAlpha(1);
    const ghost = this.makePieceView(piece, 1).setDepth(4).setAlpha(0.32).setVisible(false);
    this.drag = { slot, view, piece, ghost, r: -1, c: -1, ok: false, finger: p.id };
    this.tweens.add({ targets: view, scale: 1, duration: 110, ease: 'Quad.Out' });
    this.onDragMove(p);
  }

  onDragMove(p) {
    const d = this.drag;
    if (!d || p.id !== d.finger) return; // 둘째 손가락은 무시
    const x = p.worldX - (d.piece.w * CELL) / 2;
    const y = p.worldY - LIFT - d.piece.h * CELL;
    d.view.setPosition(x, y);
    const c = Math.round((x - BX) / CELL);
    const r = Math.round((y - BY) / CELL);
    if (r === d.r && c === d.c) return;
    d.r = r;
    d.c = c;
    d.ok = this.pg.canPlace(d.piece, r, c);
    this.clearPreview();
    if (d.ok) {
      d.ghost.setVisible(true).setPosition(BX + c * CELL, BY + r * CELL);
      this.showPreview(d.piece, r, c);
    } else d.ghost.setVisible(false);
  }

  // 지워질 줄 미리 보여주기: 그 줄 블록을 들고 있는 블록 색으로 바꾸고 빛나게
  showPreview(piece, r, c) {
    const sim = this.pg.preview(piece, r, c);
    if (!sim.cleared.length && !sim.cracked.length) return;
    this.hl.fillStyle(0xbfefff, 0.22);
    for (const i of sim.cracked) this.hl.fillRoundedRect(cx(i % N) - CELL / 2 + 2, cy(Math.floor(i / N)) - CELL / 2 + 2, CELL - 4, CELL - 4, 10);
    const key = piece.bomb ? null : 'blk' + piece.color;
    this.hl.fillStyle(0xffffff, 0.16);
    for (const i of sim.cleared) {
      const rr = Math.floor(i / N), cc = i % N;
      this.hl.fillRoundedRect(cx(cc) - CELL / 2 + 2, cy(rr) - CELL / 2 + 2, CELL - 4, CELL - 4, 10);
      const s = this.sprites[i];
      if (s && key && s.key.startsWith('blk')) {
        s.base.setTexture(key);
        this.tinted.push(i);
      }
    }
  }

  clearPreview() {
    this.hl.clear();
    for (const i of this.tinted) {
      const s = this.sprites[i];
      if (s) s.base.setTexture(s.key);
    }
    this.tinted = [];
  }

  onDragEnd(p) {
    const d = this.drag;
    if (!d || (p && p.id !== d.finger)) return;
    this.drag = null;
    this.clearPreview();
    d.ghost.destroy();
    if (d.ok) {
      this.doPlace(d);
    } else {
      // 제자리로
      const overBoard = d.view.y + d.piece.h * CELL > BY && d.view.y < BY + CELL * N;
      if (overBoard) Sound.invalid();
      const pos = this.trayPos(d.slot, d.piece);
      this.tweens.add({ targets: d.view, x: pos.x, y: pos.y, scale: this.trayScale(d.piece), duration: 180, ease: 'Quad.Out', onComplete: () => d.view.setDepth(5) });
      this.guide?.later();
    }
  }

  // ---------- 놓기와 지우기 ----------

  doPlace(d) {
    this.busy = true;
    const { slot, r, c, view, piece } = d;
    const res = this.pg.place(slot, r, c);
    if (!res) {
      this.busy = false;
      return;
    }
    this.trayViews[slot] = null;
    this.tweens.add({
      targets: view, x: BX + c * CELL, y: BY + r * CELL, duration: 60, ease: 'Quad.Out',
      onComplete: () => {
        view.destroy();
        if (piece.bomb) {
          this.explode(r, c);
        } else {
          for (const i of res.placed) {
            if (this.sprites[i]) continue;
            // 판 정보는 이미 지워졌을 수 있으니 놓은 블록 색으로 직접 만든다
            const rr = Math.floor(i / N), cc = i % N;
            const base = img(this, cx(cc), cy(rr), 'blk' + piece.color, CELL - 2).setDepth(2);
            this.sprites[i] = { base, gem: null, key: 'blk' + piece.color };
            const s = base.scaleX;
            base.setScale(s * 1.18);
            this.tweens.add({ targets: base, scale: s, duration: 160, ease: 'Back.Out' });
            this.fx.puff('fx_flash', cx(cc), cy(rr), CELL * 0.9, CELL * 1.15, 180, { alpha: 0.55, depth: 2 });
          }
          Sound.place();
          buzz(10);
        }
        this.resolve(res);
      },
    });
  }

  explode(r, c) {
    Sound.bomb();
    buzz(40);
    this.cameras.main.shake(260, 0.012);
    const ring = this.add.graphics().setDepth(21);
    const st = { rad: 10, a: 1 };
    this.tweens.add({
      targets: st, rad: CELL * 2.2, a: 0, duration: 380, ease: 'Cubic.Out',
      onUpdate: () => {
        ring.clear();
        ring.lineStyle(10, 0xffd23f, st.a).strokeCircle(cx(c), cy(r), st.rad);
        ring.fillStyle(0xffffff, st.a * 0.3).fillCircle(cx(c), cy(r), st.rad * 0.8);
      },
      onComplete: () => ring.destroy(),
    });
    this.fx.shock(cx(c), cy(r), CELL, true);
    this.flashScreen(0.45);
  }

  // 화면 전체가 잠깐 하얗게 번쩍
  flashScreen(a = 0.4) {
    const r = this.add.rectangle(270, 480, 1400, 2200, 0xffffff, a).setDepth(70);
    this.tweens.add({ targets: r, alpha: 0, duration: 260, ease: 'Quad.Out', onComplete: () => r.destroy() });
  }

  resolve(res) {
    const placeR = res.r + (res.piece.h - 1) / 2;
    const placeC = res.c + (res.piece.w - 1) / 2;
    const cleared = [...res.cleared].sort((a, b) => {
      const da = Math.hypot(Math.floor(a.i / N) - placeR, (a.i % N) - placeC);
      const db = Math.hypot(Math.floor(b.i / N) - placeR, (b.i % N) - placeC);
      return da - db;
    });
    const step = 16;
    if (res.lines > 0) {
      this.flashLines(res.rows, res.cols);
      Sound.clear(res.lines, res.streak);
      buzz(18 + res.lines * 8);
      this.cameras.main.shake(110 + res.lines * 45, 0.0025 + res.lines * 0.0016);
      this.comboText(res);
    }
    this.fireRockets(res.fired);
    cleared.forEach((info, k) => this.time.delayedCall(k * step, () => this.popCell(info, k, res.lines >= 2)));
    this.crackIce(res.cracked, step * 2);
    this.showUnlock(res.unlocked, cleared.length * step + 150);
    this.afterObstacles(res, cleared.length * step + 120);
    if (res.points > res.piece.cells.length) {
      const pr = Math.floor(cleared[0]?.i / N) || res.r;
      this.floatText(BOARD_CX, cy(Math.min(7, Math.max(0, pr))) - 10, `+${res.points}`, 30, '#ffe27a');
    }
    this.setGlow(this.pg.streak);
    this.refreshHud();
    let wait = cleared.length ? cleared.length * step + 260 : 90;
    if (res.spread >= 0) wait = Math.max(wait, 520);
    if (res.boom?.length) wait += 700;
    if (res.unlocked?.length) wait = Math.max(wait, cleared.length * step + 650);
    this.time.delayedCall(wait, () => {
      if (res.bomb) {
        this.showTraySlot(res.slot, true);
        this.floatText(TRAY_X[res.slot], TRAY_Y - 70, '폭탄 블록!', 24, '#ffd23f');
        this.showBombTip();
      }
      if (res.dealt) this.showTray(true);
      else this.markFit();
      this.afterMove(res.status, res.reason);
    });
  }

  // 폭탄 블록을 처음 몇 번 받을 때만: 어떻게 쓰는지 (data/guide.json bombTimes)
  showBombTip() {
    if ((Save.data.bombHint || 0) >= GUIDE.bombTimes || this.pg.status !== 'play') return;
    Save.data.bombHint = (Save.data.bombHint || 0) + 1;
    Save.write();
    this.bombTip?.destroy();
    const b = (this.bombTip = this.add.container(270, TRAY_Y - 97).setDepth(38));
    b.add(card(this, 0, 0, 470, 76, 0x2f86ea, { border: 0xffc93c, radius: 24 }));
    b.add(img(this, -196, 0, 'bomb', 52));
    b.add(text(this, 28, 0, '폭탄은 꽉 찬 칸에도 놓을 수 있어요!\n둘레까지 9칸이 한꺼번에 터져요', 19, '#ffffff', { maxW: 370, maxH: 62 }));
    b.setAlpha(0);
    this.tweens.add({ targets: b, alpha: 1, duration: 200 });
    this.tweens.add({ targets: b, alpha: 0, delay: 6000, duration: 300, onComplete: () => b.destroy() });
  }

  afterMove(status, reason) {
    if (status === 'won') return this.onWin();
    if (status === 'lost') return this.time.delayedCall(350, () => this.onLose(reason));
    this.busy = false;
    this.guide?.later(0.4);
  }

  flashLines(rows, cols) {
    const g = this.add.graphics().setDepth(19);
    g.fillStyle(0xfff6c8, 0.6);
    for (const r of rows) g.fillRoundedRect(BX, BY + r * CELL + 4, CELL * N, CELL - 8, 12);
    for (const c of cols) g.fillRoundedRect(BX + c * CELL + 4, BY, CELL - 8, CELL * N, 12);
    this.tweens.add({ targets: g, alpha: 0, duration: 320, ease: 'Quad.Out', onComplete: () => g.destroy() });
    for (const r of rows) this.fx.beam(BOARD_CX, cy(r), CELL * N, CELL);
    for (const c of cols) this.fx.beam(cx(c), BOARD_CY, CELL * N, CELL, true);
  }

  popCell(info, k = 0, big = false) {
    const i = info.i;
    const s = this.sprites[i];
    this.sprites[i] = null;
    const x = cx(i % N), y = cy(Math.floor(i / N));
    const goal = GOAL_OF[info.kind];
    if (goal) {
      if (info.kind === WOOD) {
        Sound.wood();
        this.fx.wood(x, y, CELL);
      } else if (info.kind === ICE) {
        Sound.iceBreak();
        this.fx.ice(x, y, CELL);
      } else if (info.kind === VINE) {
        Sound.vine();
        this.fx.leaf(x, y, CELL);
      } else if (info.kind === SNOW) {
        Sound.iceCrack();
        this.fx.ice(x, y, CELL);
        this.fx.puff('fx_glow5', x, y, CELL * 0.5, CELL * 1.6, 360);
      } else if (info.kind === OPEN) {
        Sound.wood();
        this.fx.wood(x, y, CELL);
        this.fx.sparkle(x, y, 4);
      } else {
        Sound.wood();
        this.fx.shock(x, y, CELL * 0.6, false);
        this.fx.pop(x, y, 1, CELL);
      }
      this.shown[goal]++;
      const v = this.goalViews?.[goal];
      if (v) this.punch(v.icon, v.baseScale);
      this.refreshHud();
    } else {
      this.fx.pop(x, y, info.color || 1, CELL, big);
      Sound.pop(k);
    }
    if (info.gem) this.flyGem(x, y);
    if (!s) return;
    s.beat?.stop();
    if (s.gem) s.gem.destroy();
    if (s.rk) s.rk.destroy();
    if (s.num) s.num.destroy();
    // 통통하게 부풀었다가 빙글 돌며 쏙 사라짐
    const b = s.base.setDepth(18);
    const sc = b.scaleX;
    this.tweens.chain({
      targets: b,
      tweens: [
        { scaleX: sc * 1.28, scaleY: sc * 1.18, duration: 70, ease: 'Quad.Out' },
        { scale: 0, alpha: 0.2, angle: Phaser.Math.Between(-90, 90), duration: 170, ease: 'Back.In' },
      ],
      onComplete: () => b.destroy(),
    });
  }

  // 열쇠를 지움 → 판의 자물쇠 상자가 모두 열림 (열린 상자는 나무 상자처럼 깰 수 있음)
  showUnlock(list, delay = 0) {
    if (!list?.length) return;
    this.time.delayedCall(delay, () => {
      Sound.unlock();
      buzz(25);
      list.forEach((i, k) => this.time.delayedCall(k * 60, () => {
        const s = this.sprites[i];
        const x = cx(i % N), y = cy(Math.floor(i / N));
        this.fx.sparkle(x, y, 6);
        this.fx.puff('fx_glow5', x, y, CELL * 0.4, CELL * 1.8, 420);
        if (!s) return;
        s.key = this.cellKey(i);
        s.base.setTexture(s.key);
        this.punch(s.base, s.base.scaleX);
      }));
      this.floatText(BOARD_CX, BY - 6, '자물쇠가 열렸어요!', 26, '#ffe27a');
    });
  }

  // 얼음에 금이 감 (두꺼운 얼음 → 금 간 얼음)
  crackIce(list, delay = 0) {
    if (!list?.length) return;
    this.time.delayedCall(delay, () => {
      Sound.iceCrack();
      for (const i of list) {
        const s = this.sprites[i];
        const x = cx(i % N), y = cy(Math.floor(i / N));
        this.fx.ice(x, y, CELL, true);
        if (!s) continue;
        s.key = this.cellKey(i);
        s.base.setTexture(s.key);
        this.punch(s.base, s.base.scaleX);
      }
    });
  }

  // 블록을 놓은 뒤: 덩굴이 번지고, 시한폭탄 숫자가 줄고, 0이 되면 펑
  afterObstacles(res, delay) {
    if (res.spread >= 0) {
      this.time.delayedCall(delay + 80, () => {
        const j = res.spread;
        // 옆 덩굴에서 자라 나오듯
        this.makeCell(j, true);
        Sound.grow();
        this.fx.leaf(cx(j % N), cy(Math.floor(j / N)), CELL, true);
        this.floatText(cx(j % N), cy(Math.floor(j / N)) - 30, '덩굴이 번졌어요', 18, '#b8ff8a');
      });
    }
    let low = false;
    for (let i = 0; i < 64; i++) {
      if (this.pg.kind[i] !== TIMER || !this.sprites[i]) continue;
      this.paintTimer(i);
      if (this.pg.timer[i] <= 3) low = true;
      if (!this.sprites[i].beat) this.punch(this.sprites[i].num, this.sprites[i].num.scaleX);
    }
    if (low && !res.boom?.length) Sound.tick();
    if (res.boom?.length) {
      this.time.delayedCall(delay + 200, () => {
        for (const i of res.boom) {
          const x = cx(i % N), y = cy(Math.floor(i / N));
          this.fx.shock(x, y, CELL, true);
          this.fx.puff('fx_glow1', x, y, CELL, CELL * 3, 500);
        }
        Sound.bomb();
        buzz(60);
        this.cameras.main.shake(300, 0.014);
        this.flashScreen(0.5);
      });
    }
  }

  flyGem(x, y) {
    const v = this.goalViews?.gem;
    const gem = img(this, x, y, 'gem', CELL * 0.8).setDepth(26);
    const tx = v ? v.icon.x : 270, ty = v ? v.icon.y : 100;
    const mx = (x + tx) / 2 + Phaser.Math.Between(-80, 80), my = Math.min(y, ty) - 120;
    const base = gem.scaleX, epoch = this.epoch;
    let tick = 0;
    this.tweens.addCounter({
      from: 0, to: 1, duration: 520, ease: 'Sine.InOut',
      onUpdate: (tw) => {
        const t = tw.getValue();
        const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
        gem.setPosition(a * x + b * mx + c * tx, a * y + b * my + c * ty);
        gem.setScale(base * (1 + Math.sin(t * Math.PI) * 0.4) * (1 - t * 0.35));
        if ((tick = (tick + 1) % 3) === 0) this.fx.sparkle(gem.x, gem.y);
      },
      onComplete: () => {
        gem.destroy();
        if (epoch !== this.epoch) return;
        Sound.gem();
        this.shown.gem++;
        if (v) this.punch(v.icon, v.baseScale);
        this.fx.puff('fx_glow5', tx, ty, 30, 110, 380);
        this.fx.sparkle(tx, ty, 6);
        this.refreshHud();
      },
    });
  }

  punch(o, base) {
    this.tweens.add({ targets: o, scale: base * 1.35, duration: 90, yoyo: true, ease: 'Quad.Out', onComplete: () => o.setScale(base) });
  }

  comboText(res) {
    const lines = [];
    if (res.lines >= 2) lines.push({ t: PRAISE[Math.min(5, res.lines)], size: 46, color: '#ffffff' });
    if (res.lines >= 2) lines.push({ t: `멀티 ×${res.lines}`, size: 30, color: '#ffd23f' });
    if (res.streak >= 2) lines.push({ t: `연속 ${res.streak}`, size: 30, color: '#7fe3ff' });
    let y = BOARD_CY - 30 * (lines.length - 1);
    if (res.lines >= 2) {
      this.fx.rays(BOARD_CX, y, 300 + res.lines * 60);
      this.time.delayedCall(80, () => Sound.praise(Math.min(5, res.lines)));
    }
    for (const l of lines) {
      const t = this.floatText(BOARD_CX, y, l.t, l.size, l.color, true);
      if (l.size >= 46) gradText(t, ['#ffffff', '#fff3a0', '#ffc93c', '#ff9a1a']);
      y += l.size + 10;
    }
    if (res.lines >= 3) {
      this.stars.explode(18 + res.lines * 6, BOARD_CX, BOARD_CY);
      this.fx.burstConfetti(BOARD_CX, BOARD_CY + 40, 30 + res.lines * 8);
    }
  }

  floatText(x, y, str, size, color, big = false) {
    const t = text(this, x, y, str, size, color, { stroke: '#123a8a', strokeThickness: big ? 9 : 7, maxW: Math.max(170, 2 * Math.min(x, 540 - x) - 12) }).setDepth(40);
    t.setScale(big ? 0.3 : 0.6);
    this.tweens.add({ targets: t, scale: 1, duration: big ? 260 : 160, ease: 'Back.Out' });
    this.tweens.add({ targets: t, y: y - (big ? 50 : 40), alpha: 0, delay: big ? 520 : 300, duration: 420, ease: 'Quad.In', onComplete: () => t.destroy() });
    return t;
  }

  // ---------- 시작 / 이김 / 짐 ----------

  startPlay() {
    this.showTray(true);
    this.time.delayedCall(320, () => {
      this.busy = false;
      // 처음 시작했는데 놓을 곳이 없으면 (드묾)
      this.pg.checkEnd();
      if (this.pg.status === 'lost') this.onLose(this.pg.reason);
      else this.guide?.later(0.2);
    });
  }

  // 레벨 시작: 목표를 잠깐 크게 보여 주고, 시작 부스터(로켓)를 판에 떨어뜨린다
  showIntro() {
    const lv = this.level;
    const c = this.add.container(270, BOARD_CY).setDepth(60);
    c.add(card(this, 0, 0, 420, 150, 0x2f86ea, { border: 0xffc93c, radius: 28 }));
    c.add(text(this, 0, -40, lv.title || `레벨 ${lv.id}`, 34, '#ffe28a', { stroke: '#3b1f00', strokeThickness: 6, maxW: 380 }));
    const goals = Object.entries(lv.goals);
    let x = -((goals.length - 1) * 130) / 2;
    for (const [k, n] of goals) {
      if (k === 'score') c.add(text(this, 0, 24, `점수 ${n.toLocaleString(LOCALE)}`, 30, '#ffffff', { maxW: 380 }));
      else {
        c.add(img(this, x - 26, 26, GOAL_TEX[k], 50));
        c.add(text(this, x + 14, 27, `×${n}`, 30, '#ffffff', { ox: 0 }));
      }
      x += 130;
    }
    c.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.Out' });
    this.tweens.add({ targets: c, scale: 0.8, alpha: 0, delay: 1100, duration: 220, onComplete: () => c.destroy() });
    const extras = [];
    if (this.pre.plus3) extras.push('블록 +3');
    if (this.pre.small) extras.push('작은 조각');
    if (extras.length) this.time.delayedCall(500, () => this.floatText(478, 120, extras.join(' · '), 20, '#5df29a'));
    let t = 1300;
    this.preRes.rockets.forEach((i, k) => {
      this.time.delayedCall(t + k * 260, () => {
        const r = Math.floor(i / N), cc = i % N;
        const rk = icon(this, cx(cc), -60, 'rocket', 70).setDepth(46);
        this.tweens.add({
          targets: rk, y: cy(r), duration: 380, ease: 'Bounce.Out',
          onComplete: () => {
            rk.destroy();
            this.makeCell(i, true);
            Sound.place();
            buzz(10);
          },
        });
      });
    });
    this.time.delayedCall(t + this.preRes.rockets.length * 260 + (this.preRes.rockets.length ? 300 : 0), () => this.startPlay());
  }

  onWin() {
    this.busy = true;
    if (this.movesPulse) this.movesPulse.stop();
    Music.stop(0.4);
    Sound.win();
    buzz(60);
    const banner = text(this, 270, BOARD_CY, '레벨 클리어!', 58, '#ffe27a', { stroke: '#8a3a00', strokeThickness: 10, maxW: 510 }).setDepth(50).setScale(0.2);
    gradText(banner, ['#ffffff', '#fff3a0', '#ffc93c', '#ff8a1a']);
    this.tweens.add({ targets: banner, scale: 1, duration: 420, ease: 'Back.Out' });
    this.fx.rays(270, BOARD_CY, 560);
    this.flashScreen(0.35);
    this.stars.explode(50, 270, BOARD_CY);
    this.fx.rainConfetti([90, 450, 270, 160, 380], BY + CELL * N + 40, 22);
    if (this.daily) {
      fitText(banner.setText('오늘의 퍼즐 성공!'), 510);
      return this.time.delayedCall(1100, () => {
        banner.destroy();
        this.winDaily();
      });
    }
    // 남은 블록 → 코인 보너스 (최대 10개까지 연출)
    const left = this.pg.movesLeft;
    const shownLeft = Save.data.cleared < this.level.id ? Math.min(left, 10) : 0; // 다시 깬 레벨은 코인 연출 없음
    for (let k = 0; k < shownLeft; k++) {
      this.time.delayedCall(700 + k * 120, () => {
        const x = this.movesText.x, y = this.movesText.y;
        const coin = icon(this, x, y, 'coin', 34).setDepth(45);
        const tx = Phaser.Math.Between(BX + 30, BX + CELL * N - 30), ty = Phaser.Math.Between(BY + 30, BY + CELL * N - 30);
        this.tweens.add({ targets: coin, x: tx, y: ty, duration: 260, ease: 'Quad.Out', onComplete: () => {
          this.fx.puff('fx_glow3', tx, ty, 20, 90, 320);
          this.fx.sparkle(tx, ty, 3);
          coin.destroy();
          Sound.coin(k);
        } });
        this.movesText.setText(String(Math.max(0, left - k - 1)));
      });
    }
    const firstClear = Save.data.cleared < this.level.id;
    // 코인은 처음 깰 때만 (이미 깬 레벨을 다시 하면 replayCoins만)
    const coins = firstClear ? COIN_REWARD[this.level.difficulty] + left * E.ECO.perMoveLeft : E.ECO.replayCoins;
    Save.data.cleared = Math.max(Save.data.cleared, this.level.id);
    const best = Save.data.levelBest[this.level.id] || 0;
    Save.data.levelBest[this.level.id] = Math.max(best, this.pg.score);
    E.addCoins(coins);
    if (firstClear) E.addWin(); // 연승은 처음 깨는 레벨만 센다 (쉬운 레벨을 되풀이해서 쌓지 못하게)
    // 상자 (5레벨마다, 20레벨마다 큰 상자). 처음 깼을 때만.
    const ch = E.ECO.chest;
    let chest = null;
    if (firstClear && this.level.id % ch.every === 0) {
      const big = this.level.id % ch.chapterEvery === 0;
      const c = big ? ch.chapterCoins : ch.coins;
      E.addCoins(c);
      chest = { big, rewards: { coins: c, boosters: E.randomBoosters(big ? ch.chapterBoosters : ch.boosters) } };
    }
    // 이 레벨을 처음 깨서 새로 열린 것 (클래식·테마), 마지막 레벨이면 알려 주기
    const news = [];
    if (firstClear) {
      if (this.level.id === E.ECO.classicUnlock) news.push('클래식이 열렸어요!');
      for (const t of THEMES) if (t.unlock.level === this.level.id) news.push(`새 테마가 열렸어요: ${t.name}`);
      if (this.level.id === LEVELS.length) news.push('모든 레벨을 깼어요! 새 레벨을 준비하고 있어요');
    }
    const showResult = () => {
      const u = news.length * 26;
      const pop = popup(this, 450, 500 + u * 2, 1000, { title: '레벨 클리어!', titleColor: 0x3fb05a });
      const P = pop.panel;
      P.add(text(this, 0, -160 - u, `레벨 ${this.level.id}`, 22, '#aab3ff'));
      P.add(text(this, 0, -112 - u, `점수 ${this.pg.score.toLocaleString(LOCALE)}`, 30));
      P.add(card(this, 0, -36 - u, 240, 80, 0x1b2150));
      P.add(icon(this, -60, -38 - u, 'coin', 60));
      P.add(text(this, -20, -36 - u, `+${coins}`, 40, '#ffe28a', { ox: 0, stroke: '#3b1f00', strokeThickness: 6 }));
      if (!firstClear) P.add(text(this, 0, 22 - u, '코인과 연승은 처음 깰 때만 쌓여요', 16, '#c9d0ff', { weight: 'normal', maxW: 400, maxH: 44 }));
      else if (left > 0) P.add(text(this, 0, 22 - u, `남은 블록 ${left}개 보너스 포함`, 17, '#c9d0ff', { weight: 'normal', maxW: 400 }));
      if (firstClear && E.streakOpen()) P.add(text(this, 0, 52 - u, `${Save.data.winStreak}연승 중!  다음 판에 공짜 부스터`, 17, '#5df29a', { maxW: 400, maxH: 40 }));
      news.forEach((n, k) => {
        const y = 96 - u + k * 52;
        P.add(card(this, 0, y, 400, 46, 0x3a2a7a, { radius: 23 }));
        P.add(text(this, 0, y, n, 19, '#ffe28a', { maxW: 370, maxH: 42 }));
      });
      const next = LEVELS.find((l) => l.id === this.level.id + 1);
      if (next) P.add(button(this, 0, 112 + u, 300, 72, '다음 레벨', UI_COLORS.green, () => pop.close(() => this.openLevel(next)), { size: 30 }));
      P.add(button(this, 0, (next ? 192 : 150) + u, 240, 56, '지도로', UI_COLORS.blue, () => this.goMap(), { size: 24 }));
    };
    this.time.delayedCall(900 + shownLeft * 120, () => {
      banner.destroy();
      if (chest) this.showChest(chest, showResult);
      else showResult();
    });
  }

  // 보물 상자 보상 + '광고 보고 2배' (끝까지 보면 같은 것을 한 번 더)
  showChest(chest, onDone) {
    const title = chest.big ? '큰 보물 상자!' : '보물 상자!';
    const r = chest.rewards;
    showReward(this, title, r, onDone, 'chest', {
      double: {
        left: E.adsLeft('double'),
        onAd: (onFail) => rewardAd(this, () => {
          E.useAd('double');
          E.addCoins(r.coins || 0);
          for (const [id, n] of Object.entries(r.boosters || {})) E.addBooster(id, n);
          const twice = { coins: (r.coins || 0) * 2, boosters: Object.fromEntries(Object.entries(r.boosters || {}).map(([id, n]) => [id, n * 2])) };
          showReward(this, '두 배!', twice, onDone, 'chest');
        }, onFail),
      },
    });
  }

  // 오늘의 퍼즐을 깸: 오늘 처음이면 보상
  winDaily() {
    const rewards = Daily.finishPuzzle();
    const done = () => {
      const pop = popup(this, 430, 360, 1000, { title: '오늘의 퍼즐', titleColor: 0x3fb05a });
      const P = pop.panel;
      P.add(text(this, 0, -80, `점수 ${this.pg.score.toLocaleString(LOCALE)}`, 32));
      P.add(text(this, 0, -24, rewards ? '내일 새 퍼즐이 나와요!' : '오늘 보상은 이미 받았어요', 21, '#c9d0ff', { weight: 'normal', maxW: 390 }));
      P.add(button(this, 0, 70, 260, 70, '이벤트로', UI_COLORS.green, () => this.goMap(), { size: 28 }));
    };
    if (rewards) showReward(this, '오늘의 퍼즐 보상', rewards, done);
    else done();
  }

  // 레벨 시작 창 (다음 레벨, 다시 하기). 닫으면 지도로.
  openLevel(lv) {
    // 새로 열린 부스터가 있으면 선물 창부터
    showNewBoosters(this, E.grantUnlocks(), () =>
      showLevelStart(this, lv, ({ pre, gift, used }) => this.scene.restart({ mode: 'level', levelId: lv.id, pre, gift, used }), {
        onCancel: () => this.goMap(),
      }),
    );
  }

  onLose(reason, again = false) {
    this.busy = true;
    if (!again) {
      // again: 광고를 못 봐서 창을 다시 띄울 때는 소리 없이
      Music.stop(0.6);
      Sound.lose();
      buzz(30);
    }
    const classic = !this.level;
    if (classic && this.pg.score > Save.data.classicBest) {
      Save.data.classicBest = this.pg.score;
      Save.write();
    }
    const costs = E.ECO.continue.coinCosts;
    const cost = costs[this.coinContinues];
    const pop = popup(this, 470, 600, 1000, { title: classic ? '게임 끝' : '아쉬워요!', titleColor: 0xff5a6a });
    const P = pop.panel;
    if (classic) {
      P.add(text(this, 0, -200, this.pg.score.toLocaleString(LOCALE), 56, '#ffe27a', { stroke: '#3b1f00', strokeThickness: 8 }));
      P.add(text(this, 0, -146, this.pg.score >= Save.data.classicBest ? '최고 점수!' : `최고 ${Save.data.classicBest.toLocaleString(LOCALE)}`, 22, '#ffd76a', { maxW: 420 }));
    } else {
      P.add(text(this, 0, -214, reason === 'moves' ? '블록을 다 썼어요' : reason === 'timer' ? '시한폭탄이 터졌어요' : '놓을 곳이 없어요', 30, '#ffffff', { maxW: 420 }));
      const left = Object.entries(this.pg.goals).filter(([k, v]) => (k === 'score' ? this.pg.score < v.need : v.got < v.need));
      P.add(card(this, 0, -146, 360, 80, 0x1b2150));
      let x = -((left.length - 1) * 140) / 2;
      for (const [k, v] of left) {
        if (k === 'score') P.add(text(this, 0, -146, `점수 ${(v.need - this.pg.score).toLocaleString(LOCALE)} 남음`, 26, '#ffd76a', { maxW: 420 }));
        else {
          P.add(img(this, x - 34, -146, GOAL_TEX[k], 50));
          P.add(text(this, x - 4, -145, `${v.need - v.got}개 남음`, 22, '#ffffff', { ox: 0, maxW: 86 }));
        }
        x += 140;
      }
    }
    const what = classic || reason === 'space' ? '판 일부를 비워 줘요' : reason === 'timer' ? `폭탄 숫자 +${E.ECO.continue.addMoves}` : `블록 +${E.ECO.continue.addMoves}개`;
    P.add(text(this, 0, -76, `이어하면 ${what}`, 19, '#c9d0ff', { weight: 'normal', maxW: 420, maxH: 48 }));
    let y = -10;
    if (cost) {
      P.add(button(this, 0, y, 330, 78, String(cost), UI_COLORS.green, () => {
        if (!E.spendCoins(cost)) {
          Sound.invalid();
          return toast(this, `코인이 모자라요 (${E.coins()}개 있음)`, 820, 3000);
        }
        this.coinContinues++;
        Sound.coin(2);
        pop.close(() => this.doContinue());
      }, { icon: 'coin', size: 30, sub: `이어하기 · 가진 코인 ${E.coins().toLocaleString(LOCALE)}` }));
      y += 96;
    }
    if (!this.adUsed) {
      P.add(button(this, 0, y, 330, 70, '광고 보고 이어하기', 0x8a5cff, () => {
        pop.close(() => rewardAd(this, () => {
          this.adUsed = true;
          this.doContinue();
        }, () => this.onLose(reason, true)));
      }, { icon: 'ad', size: 24 }));
      y += 88;
    }
    P.add(button(this, 0, Math.max(y, 170), 220, 58, '포기하기', 0x5a628a, () => pop.close(() => this.giveUp()), { size: 23 }));
    if (this.streakAtRisk()) this.addStreakWarn(P, 246, 400, '포기하면 연승 선물이 사라져요');
  }

  // 포기: 레벨이면 하트 1개를 잃는다
  giveUp() {
    if (this.daily) {
      // 오늘의 퍼즐: 하트를 안 잃고 몇 번이든 다시
      const hint = this.takeSameHint(), d = hint ? 40 : 0;
      const pop = popup(this, 420, 330 + d * 2, 1000, { title: '오늘의 퍼즐', titleColor: 0x3f9cff });
      pop.panel.add(text(this, 0, -60 - d, '몇 번이든 다시 해도 돼요', 22, '#ffffff', { maxW: 380 }));
      if (hint) this.addSameHint(pop.panel, -19, 370);
      pop.panel.add(button(this, 0, 30 + d, 260, 64, '다시 하기', UI_COLORS.green, () => this.scene.restart({ mode: 'daily' }), { size: 26 }));
      pop.panel.add(button(this, 0, 110 + d, 260, 54, '이벤트로', UI_COLORS.blue, () => this.goMap(), { size: 22 }));
      return;
    }
    if (!this.level) {
      const pop = popup(this, 420, 330, 1000, { title: '게임 끝', titleColor: 0x3f9cff });
      pop.panel.add(text(this, 0, -60, this.pg.score.toLocaleString(LOCALE), 50, '#ffe27a'));
      pop.panel.add(button(this, 0, 30, 260, 64, '다시 하기', UI_COLORS.green, () => this.scene.restart({ mode: 'classic' }), { size: 26 }));
      pop.panel.add(button(this, 0, 110, 200, 54, '지도로', UI_COLORS.blue, () => this.goMap(), { size: 22 }));
      return;
    }
    const lost = E.loseHeart(this.freeLife, this.firstTry());
    const hint = this.takeSameHint(), d = hint ? 42 : 0;
    const pop = popup(this, 430, 420 + d * 2, 1000, { title: '레벨 실패', titleColor: 0x3f9cff });
    const P = pop.panel;
    const hi = icon(this, 0, -90 - d, lost ? 'heart' : 'heartInf', 120);
    P.add(hi);
    if (lost) P.add(text(this, 0, -90 - d, String(E.hearts().n), 44, '#ffffff', { stroke: '#8a1530', strokeThickness: 8 }));
    P.add(text(this, 0, -10 - d, lost ? '하트 1개를 잃었어요' : '무한 하트라 하트를 안 잃어요', 22, lost ? '#ff9aa6' : '#5df29a', { maxW: 390 }));
    this.tweens.add({ targets: hi, scale: hi.scaleX * 0.85, duration: 120, yoyo: true, repeat: 1 });
    if (hint) this.addSameHint(P, 29, 380);
    P.add(button(this, 0, 74 + d, 280, 70, '다시 하기', UI_COLORS.green, () => {
      if (E.hearts().n <= 0) return showHearts(this);
      pop.close(() => this.openLevel(this.level));
    }, { size: 28 }));
    P.add(button(this, 0, 156 + d, 220, 56, '지도로', UI_COLORS.blue, () => this.goMap(), { size: 22 }));
  }

  // 레벨과 오늘의 퍼즐은 블록 순서가 정해져 있다 → 처음 몇 번 졌을 때만 알려 준다 (data/guide.json sameBlocksTimes)
  takeSameHint() {
    if ((Save.data.sameHint || 0) >= GUIDE.sameBlocksTimes) return false;
    Save.data.sameHint = (Save.data.sameHint || 0) + 1;
    Save.write();
    return true;
  }

  addSameHint(P, y, w) {
    P.add(card(this, 0, y, w, 66, 0x1b2150));
    P.add(text(this, 0, y, '다시 해도 같은 블록이 나와요!\n순서를 떠올리며 놓아 보세요', 20, '#ffe27a', { maxW: w - 28, maxH: 56 }));
  }

  // 클래식·오늘의 퍼즐: 하트는 안 잃지만 하던 판이 사라진다
  askLeaveRun() {
    const pop = popup(this, 430, 330, 1500, { title: '나갈까요?', titleColor: 0x3f9cff, onClose: () => {} });
    const P = pop.panel;
    P.add(text(this, 0, -74, `점수 ${this.pg.score.toLocaleString(LOCALE)}`, 32, '#ffe27a', { maxW: 380 }));
    P.add(text(this, 0, -22, '지금 나가면 하던 판이 사라져요', 21, '#ffffff', { maxW: 390, maxH: 54 }));
    P.add(button(this, 0, 48, 260, 66, '계속하기', UI_COLORS.green, () => pop.close(), { size: 26 }));
    P.add(button(this, 0, 122, 200, 52, '나가기', 0x5a628a, () => this.goMap(), { size: 22 }));
  }

  // 아직 안 깬 레벨인가 (연승은 이런 판에서만 쌓이고 끊긴다)
  firstTry() {
    return this.mode === 'level' && Save.data.cleared < this.level.id;
  }

  // 지금 지면 잃을 연승 선물이 있나 (오늘의 퍼즐·클래식·다시 하는 레벨은 연승과 상관없음)
  streakAtRisk() {
    return this.firstTry() && Object.keys(E.streakGift()).length > 0;
  }

  // '연승 선물이 사라져요' + 잃게 될 선물 그림
  addStreakWarn(P, y, w, msg) {
    const gifts = Object.entries(E.streakGift());
    const each = 58, gw = gifts.length * each;
    P.add(card(this, 0, y, w, 62, 0x1b2150));
    P.add(text(this, -gw / 2 + 2, y, msg, 20, '#ffe27a', { maxW: w - gw - 34, maxH: 56 }));
    gifts.forEach(([id, n], k) => {
      const x = w / 2 - 12 - gw + each * (k + 0.5);
      P.add(icon(this, x, y - 2, id, 42));
      if (n > 1) P.add(text(this, x + 15, y + 15, `x${n}`, 17));
    });
  }

  // 판 중에 나가기: 하나라도 놓았으면 하트를 잃는다고 묻는다
  askQuit() {
    if (this.pg.status !== 'play') return; // 이기거나 진 순간: 곧 결과 창이 뜬다 (여기서 나가면 깬 기록이 사라짐)
    if (this.pg.placedCount === 0) {
      // 하나도 안 놓았으면 하트도 안 잃고, 시작할 때 쓴 부스터도 돌려준다
      if (!this.itemUsed) for (const id of this.preUsed) E.addBooster(id, 1);
      this.preUsed = [];
      return this.goMap();
    }
    if (this.target) this.exitTarget();
    if (!this.level || this.daily) return this.askLeaveRun();
    const warn = this.streakAtRisk(), d = warn ? 34 : 0;
    const pop = popup(this, 430, 410 + d * 2, 1500, { title: '나갈까요?', titleColor: 0x3f9cff, onClose: () => {} });
    const P = pop.panel;
    const free = this.freeLife || E.hearts().inf > 0;
    P.add(icon(this, 0, -70 - d, free ? 'heartInf' : 'heart', 100));
    P.add(text(this, 0, 10 - d, free ? '무한 하트라 하트는 안 잃어요' : '지금 나가면 하트 1개를 잃어요', 21, free ? '#5df29a' : '#ff9aa6', { maxW: 390, maxH: 54 }));
    if (warn) this.addStreakWarn(P, 40, 390, '연승 선물도 사라져요');
    P.add(button(this, 0, 90 + d, 260, 66, '계속하기', UI_COLORS.green, () => pop.close(), { size: 26 }));
    P.add(button(this, 0, 166 + d, 200, 52, '나가기', 0x5a628a, () => {
      E.loseHeart(this.freeLife, this.firstTry());
      this.goMap();
    }, { size: 22 }));
  }

  doContinue() {
    const res = this.pg.continueRun(E.ECO.continue.addMoves);
    if (!res) return;
    Music.play('game');
    if (this.movesPulse) {
      this.movesPulse.stop();
      this.movesPulse = null;
      this.movesText.setScale(1);
    }
    Sound.bomb();
    this.cameras.main.shake(200, 0.008);
    res.cleared.forEach((info, k) => this.time.delayedCall(k * 30, () => this.popCell(info)));
    this.crackIce(res.cracked);
    this.showUnlock(res.unlocked, res.cleared.length * 30 + 150);
    for (let i = 0; i < 64; i++) if (this.pg.kind[i] === TIMER) this.paintTimer(i);
    this.refreshHud();
    this.time.delayedCall(res.cleared.length * 30 + 300, () => {
      if (res.dealt) this.showTray(true);
      else this.markFit();
      this.afterMove(res.status, res.reason);
    });
  }

  goMap() {
    if (!this.level && this.pg.score > Save.data.classicBest) {
      Save.data.classicBest = this.pg.score;
      Save.write();
    }
    this.scene.start('map', { tab: this.daily ? 'event' : this.level ? 'map' : 'classic' });
  }
}
