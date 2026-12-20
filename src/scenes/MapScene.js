// 로비 (홈): 위에 하트·코인, 아래에 탭 5개 (클래식 / 이벤트 / 지도 / 상점 / 테마).
// 지도 탭은 레벨 버튼이 아래에서 위로 길처럼 이어지고, 위아래로 끌어서 움직인다.
import Phaser from 'phaser';
import { setupCamera, ZOOM, TOP, BOT, EXTRA } from '../view.js';
import { makeTextures, img, text, button, iconButton, pill, card, ribbon, popup, toast, vGradient, shade, UI_COLORS, skyBackground, paintedAt } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { makeMapArt, sprite, makeNodeTex, SPRITES, MAP_ART } from '../ui/mapArt.js';
import { MapWorld, CH, X0, X1 } from '../ui/mapWorld.js';
import { canvasTex, rad, lin, rrect, fill, stroke, ellipse } from '../ui/paint.js';
import { showLevelStart, showBuyBooster, showHearts, showNewBoosters, showReward, streakLabel } from '../ui/dialogs.js';
import { rewardAd, buy, priceOf } from '../platform/index.js';
import { LEVELS } from './GameScene.js';
import { Save } from '../save.js';
import * as Theme from '../game/theme.js';
import * as Daily from '../game/daily.js';
import { applyTheme } from '../game/theme.js';
import { Sound } from '../game/sound.js';
import { Music } from '../game/music.js';
import * as E from '../game/economy.js';

const GAP = 108;
const BASE_Y = 760;
const CLASSIC_UNLOCK = 10;
const TOP_H = TOP + 100; // 위 띠 아래 끝 (긴 폰이면 화면 맨 위에 붙음)
// 지도 그림 크기 배율 (움직임에 쓰는 크기도 여기에 맞춘다)
const SK = MAP_ART / ZOOM;
const TAB_Y = BOT - 52; // 아래 메뉴 (긴 폰이면 화면 맨 아래에 붙음)
const TABS = [
  { id: 'classic', label: '클래식', icon: 'classic' },
  { id: 'event', label: '이벤트', icon: 'trophy' },
  { id: 'map', label: '지도', icon: 'map' },
  { id: 'shop', label: '상점', icon: 'shop' },
  { id: 'theme', label: '테마', icon: 'palette' },
];
// 챕터(20레벨)마다 지역 색 (그림 대신 색으로 테마)
const CHAPTERS = [
  { name: '초록 숲', kind: 'forest' },
  { name: '푸른 바다', kind: 'sea' },
  { name: '노을 사막', kind: 'desert' },
  { name: '눈꽃 설산', kind: 'snow' },
];
const nodeY = (id) => BASE_Y - (id - 1) * GAP;
const nodeX = (id) => 270 + Math.sin(id * 0.85) * 150;

export class MapScene extends Phaser.Scene {
  constructor() {
    super('map');
  }

  init(data) {
    this.startTab = data?.tab || 'map';
  }

  create() {
    setupCamera(this);
    applyTheme(this);
    makeTextures(this);
    makeMapArt(this);
    Music.play('lobby');
    E.hearts();
    const cleared = Save.data.cleared;
    const current = Math.min(LEVELS.length, cleared + 1);

    // 지도
    this.content = this.add.container(0, 0).setDepth(1);
    this.drawWorld(cleared);
    for (const lv of LEVELS) this.drawNode(lv, cleared, current);
    this.drawSky();
    this.drawFog();
    this.minY = Math.min(0, TAB_Y - 54 - (BASE_Y + 200));
    this.maxY = -(nodeY(LEVELS.length) - 420 - TOP_H);
    this.setScroll(520 - nodeY(current));
    this.buildScroll();

    // 다른 탭 화면은 지도를 덮고 그린다
    this.page = this.add.container(0, 0).setDepth(10);
    this.buildTop();
    this.buildTabs();
    this.refreshEventDot();
    this.showTab(this.startTab);

    const ev = this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshTop() });
    this.events.once('shutdown', () => ev.remove());

    // 새로 열린 부스터 선물
    const fresh = E.grantUnlocks();
    if (fresh.length) this.time.delayedCall(350, () => showNewBoosters(this, fresh, () => this.refresh()));
  }

  refresh() {
    this.refreshTop();
    this.refreshEventDot();
    if (this.tab !== 'map') this.showTab(this.tab);
  }

  // ---------- 위: 하트·코인·설정 ----------

  buildTop() {
    const D = 30;
    // 위 띠: 어두운 띠 대신 지도 위로 은은하게 퍼지는 파란 빛 (글자가 잘 읽히게)
    canvasTex(this, 'top_band', 1140, 420, (ctx) => {
      ctx.fillStyle = lin(ctx, 0, 0, 0, 420, ['rgba(30,110,220,0.85)', 'rgba(30,110,220,0.85)', 'rgba(40,130,235,0.5)', 'rgba(40,130,235,0)']);
      ctx.fillRect(0, 0, 1140, 420);
    }, 1);
    this.add.image(270, TOP - 300 + 210, 'top_band').setDisplaySize(1140, 420).setDepth(D);

    this.heartPill = pill(this, 100, TOP + 50, 160, 'heart', '5', { sub: true }).setDepth(D);
    this.heartPill.setSize(160, 44).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      const h = E.hearts();
      if (h.inf > 0) toast(this, `무한 하트 ${E.fmtTime(h.inf)} 남았어요`);
      else if (h.n < h.max) showHearts(this, () => this.refresh());
      else toast(this, '하트가 가득 찼어요');
    });
    this.coinPill = pill(this, 300, TOP + 50, 170, 'coin', '0', { color: '#ffe28a' }).setDepth(D);
    iconButton(this, 372, TOP + 50, 34, 'plus', () => this.showTab('shop'), { plate: false, iconScale: 1 }).setDepth(D);
    iconButton(this, 490, TOP + 50, 58, 'gear', () => this.showSettings()).setDepth(D);
    this.refreshTop();
  }

  refreshTop() {
    const h = E.hearts();
    this.heartPill.value.setText(h.inf > 0 ? '∞' : String(h.n));
    this.heartPill.icon.setTexture(h.inf > 0 ? 'ic_heartInf' : 'ic_heart');
    this.heartPill.sub.setText(h.inf > 0 ? E.fmtTime(h.inf) : h.n >= h.max ? '가득' : E.fmtTime(h.msToNext));
    this.coinPill.value.setText(E.coins().toLocaleString());
  }

  // ---------- 아래: 탭 ----------

  buildTabs() {
    const D = 30;
    // 아래 메뉴 바: 하얀 테 + 밝은 파랑 + 위쪽 빛, 칸 사이 가는 줄
    canvasTex(this, 'tab_bar', 1140, 460, (ctx) => {
      ctx.fillStyle = 'rgba(10,40,120,0.35)';
      ctx.fillRect(0, 0, 1140, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 8, 1140, 5);
      ctx.fillStyle = lin(ctx, 0, 13, 0, 130, ['#5cc2ff', '#3a92f2', '#2a6ad8']);
      ctx.fillRect(0, 13, 1140, 447);
      ctx.fillStyle = lin(ctx, 0, 13, 0, 50, ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']);
      ctx.fillRect(0, 13, 1140, 37);
      for (let k = 1; k < 5; k++) {
        ctx.fillStyle = 'rgba(15,60,150,0.35)';
        ctx.fillRect(300 + k * 108 - 1, 26, 2, 84);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(300 + k * 108 + 1, 26, 1.5, 84);
      }
    }, Math.min(ZOOM, 1.5));
    this.add.image(270, TAB_Y - 62 + 230, 'tab_bar').setDisplaySize(1140, 460).setDepth(D);
    this.tabViews = {};
    TABS.forEach((t, k) => {
      const x = 54 + k * 108;
      const c = this.add.container(x, TAB_Y).setDepth(D + 1);
      // 고른 칸: 노란 사탕 판이 솟아오름
      const plate = paintedAt(this, 'tab_on', 0, -4, 104, 120, 8, (ctx) => {
        rrect(ctx, -2, 2, 108, 124, 24);
        fill(ctx, 'rgba(10,40,120,0.35)');
        rrect(ctx, -2.5, -2.5, 109, 125, 24);
        fill(ctx, '#b8600a');
        rrect(ctx, 0, 0, 104, 120, 22);
        fill(ctx, lin(ctx, 0, 0, 0, 120, ['#fff2a0', '#ffcf3a', '#ffa21f']));
        rrect(ctx, 2, 2, 100, 116, 20);
        stroke(ctx, 'rgba(255,255,230,0.85)', 2.4);
        ellipse(ctx, 52, 24, 40, 16);
        fill(ctx, lin(ctx, 0, 8, 0, 40, ['rgba(255,255,255,0.7)', 'rgba(255,255,255,0.05)']));
      }).setVisible(false);
      const ic = icon(this, 0, -6, t.icon, 54);
      const label = text(this, 0, 30, t.label, 16, '#ffffff');
      const z = this.add.zone(0, 0, 108, 104).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (this.tab === t.id) return;
        Sound.button();
        this.showTab(t.id);
      });
      c.add([plate, ic, label, z]);
      this.tabViews[t.id] = { c, plate, ic, label, base: ic.scaleX };
    });
  }

  showTab(id) {
    if (this.tab !== id) this.shopY = 0; // 다른 탭에서 오면 맨 위부터
    this.tab = id;
    for (const [tid, v] of Object.entries(this.tabViews)) {
      const on = tid === id;
      v.plate.setVisible(on);
      v.label.setStroke(on ? '#a8520a' : '#1a4596', 4);
      this.tweens.add({ targets: v.ic, y: on ? -18 : -6, scale: v.base * (on ? 1.25 : 1), duration: 160, ease: 'Back.Out' });
      v.label.setY(on ? 34 : 30);
    }
    this.page.removeAll(true);
    this.pageScroll = null;
    this.content.setVisible(id === 'map');
    if (this.vig) this.vig.setVisible(id === 'map');
    if (id !== 'map') {
      this.page.add(skyBackground(this, 'lobby'));
      this[`page_${id}`]();
    }
  }

  decoBlocks(g, seed) {
    const rng = new Phaser.Math.RandomDataGenerator([seed]);
    for (let i = 0; i < 12; i++) {
      g.fillStyle(0xffffff, 0.025 + rng.frac() * 0.03);
      const s = rng.between(30, 90);
      g.fillRoundedRect(rng.between(-20, 540), rng.between(100, 860), s, s, s * 0.22);
    }
  }

  // ---------- 클래식 탭 ----------

  page_classic() {
    const P = this.page;
    const open = Save.data.cleared >= CLASSIC_UNLOCK;
    P.add(ribbon(this, 270, 160, 300, '클래식', 0x7a5cff));
    // 작은 판 그림
    P.add(card(this, 270, 400, 330, 330, 0x10142e, { radius: 26 }));
    const pattern = ['....3...', '..1133..', '..11....', '5.....66', '55..7.66', '.4447...', '.2..7..2', '22222.22'];
    const S = 36;
    pattern.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        const x = 270 - 4 * S + c * S + S / 2, y = 400 - 4 * S + r * S + S / 2;
        P.add(img(this, x, y, ch === '.' ? 'slot' : 'blk' + ch, S - 1).setAlpha(open ? 1 : 0.5));
      }),
    );
    P.add(text(this, 270, 610, '끝없이 놓고 지우면서\n최고 점수에 도전하세요!', 21, '#ffffff', { weight: 'normal', lineSpacing: 6 }));
    if (open) {
      P.add(card(this, 270, 682, 260, 50, 0x1b2150, { radius: 25 }));
      P.add(icon(this, 170, 682, 'trophy', 40));
      P.add(text(this, 290, 683, `최고 ${Save.data.classicBest.toLocaleString()}`, 24, '#ffe28a'));
      P.add(button(this, 270, 772, 280, 80, '시작', UI_COLORS.green, () => {
        Sound.unlock();
        this.scene.start('game', { mode: 'classic' });
      }, { size: 34 }));
    } else {
      P.add(icon(this, 270, 400, 'lock', 110));
      P.add(button(this, 270, 740, 330, 76, '잠겨 있어요', 0x4a5280, () => {}, { size: 26, sub: `레벨 ${CLASSIC_UNLOCK}을 깨면 열려요` }));
    }
  }

  // ---------- 이벤트 탭 ----------

  page_event() {
    const P = this.page;
    P.add(ribbon(this, 270, 160, 300, '이벤트', 0xff7a45));
    const open = E.streakOpen();
    const ws = Save.data.winStreak || 0;
    P.add(card(this, 270, 380, 470, 330, 0x2a2470, { radius: 26, border: 0xffc93c }));
    P.add(icon(this, 92, 262, 'trophy', 70));
    P.add(text(this, 140, 250, '연승 보상', 30, '#ffe28a', { ox: 0, stroke: '#3b1f00', strokeThickness: 6 }));
    P.add(text(this, 140, 284, '연달아 깨면 다음 판에 공짜 부스터!', 17, '#c9d0ff', { ox: 0, weight: 'normal' }));
    const steps = E.ECO.winStreak;
    for (let k = 1; k < steps.length; k++) {
      const x = 270 + (k - 2) * 150, y = 400;
      const on = open && Math.min(ws, steps.length - 1) === k;
      const done = open && ws >= k;
      P.add(card(this, x, y, 132, 150, on ? 0x5a3aa0 : 0x1b2150, { border: on ? 0xffe28a : null }));
      P.add(text(this, x, y - 52, k === steps.length - 1 ? `${k}연승+` : `${k}연승`, 20, done ? '#ffe28a' : '#8d96d0'));
      const gifts = Object.entries(steps[k]);
      gifts.forEach(([id, n], j) => {
        const gx = x + (j - (gifts.length - 1) / 2) * 56;
        P.add(icon(this, gx, y + 6, id, 50));
        P.add(text(this, gx + 16, y + 30, `×${n}`, 16, '#ffffff', { stroke: '#070920', strokeThickness: 4 }));
      });
      if (k < steps.length - 1) P.add(text(this, x + 75, y, '›', 34, '#5a66c8'));
    }
    let msg;
    if (!open) msg = `레벨 ${E.STREAK_OPEN}부터 시작해요`;
    else if (ws <= 0) msg = '다음 레벨을 깨면 1연승!';
    else msg = `지금 ${streakLabel(ws)} 중! 지면 처음부터예요`;
    if (!open) {
      const lockShade = this.add.graphics();
      lockShade.fillStyle(0x0a2a78, 0.45).fillRoundedRect(35, 215, 470, 330, 26);
      P.add(lockShade);
      P.add(icon(this, 270, 400, 'lock', 90));
    }
    P.add(text(this, 270, 512, msg, 20, open && ws > 0 ? '#5df29a' : '#ffffff'));
    // 오늘의 퍼즐
    {
      const y = 612, done = Daily.puzzleDone();
      P.add(card(this, 270, y, 470, 92, 0x2a2470, { radius: 22, border: done ? 0x5df29a : 0xffc93c }));
      P.add(icon(this, 76, y, 'star', 60));
      P.add(text(this, 118, y - 16, '오늘의 퍼즐', 24, '#ffe28a', { ox: 0, stroke: '#3b1f00', strokeThickness: 5 }));
      P.add(text(this, 118, y + 16, done ? '오늘은 깼어요! 내일 새 퍼즐' : `하루 한 판 · 깨면 코인 ${E.ECO.daily.coins} + 부스터`, 15, '#c9d0ff', { ox: 0, weight: 'normal' }));
      P.add(button(this, 436, y, 116, 56, done ? '또 하기' : '도전', done ? UI_COLORS.blue : UI_COLORS.green, () => this.scene.start('game', { mode: 'daily' }), { size: 23 }));
    }
    // 출석 보상: 7칸, 오늘 받을 칸이 반짝
    {
      const y = 746, day = Daily.attendDay(), can = Daily.canAttend();
      P.add(card(this, 270, y, 470, 150, 0x2a2470, { radius: 22, border: can ? 0xffc93c : null }));
      P.add(text(this, 56, y - 50, '출석 보상', 22, '#ffe28a', { ox: 0, stroke: '#3b1f00', strokeThickness: 5 }));
      P.add(text(this, 180, y - 50, can ? '오늘 선물을 받아 가세요!' : '내일 또 와 주세요', 15, '#c9d0ff', { ox: 0, weight: 'normal' }));
      Daily.ATTEND.forEach((r, k) => {
        const x = 70 + k * 50, yy = y + 4;
        const got = k < day || (k === day && !can);
        const now = k === day && can;
        P.add(card(this, x, yy, 44, 56, now ? 0x5a3aa0 : 0x1b2150, { radius: 12, border: now ? 0xffe28a : null }));
        const ic = k === 6 ? 'chest' : r.boosters ? 'hammer' : 'coin';
        P.add(icon(this, x, yy - 6, ic, k === 6 ? 34 : 28).setAlpha(got ? 0.4 : 1));
        P.add(text(this, x, yy + 18, got ? '✓' : `${k + 1}일`, 12, got ? '#5df29a' : '#ffffff'));
      });
      P.add(button(this, 436, y + 4, 96, 56, '받기', can ? UI_COLORS.green : 0x5a628a, () => {
        const got = Daily.claimAttend();
        if (!got) return toast(this, '오늘 선물은 이미 받았어요');
        showReward(this, `출석 ${day + 1}일째`, got, () => this.refresh(), day === 6 ? 'chest' : 'coin');
        this.refreshTop();
        this.refreshEventDot();
      }, { size: 22 }));
    }
  }

  // 이벤트 탭에 받을 것이 있으면 빨간 점
  refreshEventDot() {
    const v = this.tabViews?.event;
    if (!v) return;
    if (!v.dot) {
      v.dot = this.add.circle(30, -34, 9, 0xff3d5a).setStrokeStyle(3, 0xffffff);
      v.c.add(v.dot);
    }
    v.dot.setVisible(Daily.canAttend() || !Daily.puzzleDone());
  }

  // ---------- 상점 탭 ----------

  page_shop() {
    // 상점은 길어서 위아래로 민다: 내용은 box에 그리고, 위 띠~아래 메뉴 사이만 보이게 가린다
    const box = this.add.container(0, 0);
    this.page.add(box);
    const P = box;
    const VIEW_TOP = TOP + 86, VIEW_BOT = TAB_Y - 62;
    const mg = this.make.graphics();
    mg.fillStyle(0xffffff).fillRect(-400, VIEW_TOP, 1340, VIEW_BOT - VIEW_TOP);
    box.setMask(mg.createGeometryMask());
    box.once('destroy', () => mg.destroy());

    const label = (y, t) => {
      P.add(text(this, 28, y, t, 21, '#ffe28a', { ox: 0, stroke: '#070920', strokeThickness: 4 }));
      const g = this.add.graphics();
      g.fillStyle(0xffc93c, 0.3).fillRect(28 + t.length * 21 + 12, y, 480 - t.length * 21, 2);
      P.add(g);
    };
    const tap = (x, y, w, h, fn) => {
      const z = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
      z.on('pointerup', (p) => {
        if (this.dragMoved || p.worldY < VIEW_TOP || p.worldY > VIEW_BOT) return; // 밀다가 뗀 것, 가려진 곳
        Sound.button();
        fn();
      });
      P.add(z);
    };
    const priceTag = (x, y, w, id, price) => {
      P.add(card(this, x, y, w, 34, 0x3fd07a, { radius: 17 }));
      P.add(text(this, x, y, priceOf(id, price), 16, '#ffffff', { stroke: '#1d5a33', strokeThickness: 3 }));
    };
    const tag = (x, y, t) => {
      P.add(card(this, x, y, t.length * 15 + 22, 26, 0xff5a6a, { radius: 13 }));
      P.add(text(this, x, y, t, 14));
    };
    const sale = (p) => buy(this, p.id, p.price, (got) => showReward(this, '구매 완료', got, () => this.refresh(), 'chest'));
    let y = TOP + 120;

    // 시작 묶음 (한 번만)
    const st = E.ECO.shop.starter;
    if (!E.starterBought()) {
      const cy = y + 84;
      P.add(card(this, 270, cy, 496, 176, 0x4a2a7a, { border: 0xffc93c }));
      P.add(text(this, 270, cy - 60, st.name, 28, '#ffe28a', { stroke: '#3b1f00', strokeThickness: 6 }));
      tag(84, cy - 74, '한 번만!');
      const items = [['coin', st.coins.toLocaleString()], ...Object.entries(st.boosters).map(([id, n]) => [id, `×${n}`]), ['heartInf', E.fmtMinutes(st.infiniteMin)]];
      items.forEach(([ic, t], k) => {
        const x = 270 + (k - (items.length - 1) / 2) * 88;
        P.add(icon(this, x, cy - 6, ic, 52));
        P.add(text(this, x, cy + 30, t, 17, '#ffffff', { stroke: '#070920', strokeThickness: 4 }));
      });
      priceTag(270, cy + 64, 170, st.id, st.price);
      tap(270, cy, 496, 176, () => sale(st));
      y += 196;
    }

    // 묶음 상품
    label(y, '묶음');
    E.ECO.shop.bundles.forEach((b, k) => {
      const x = 270 + (k - 1) * 164, cy = y + 160;
      P.add(card(this, x, cy, 156, 264, k === 2 ? 0x4a2a7a : 0x232a66, { border: b.tag ? 0xffc93c : null }));
      if (b.tag) tag(x, cy - 132, b.tag);
      P.add(text(this, x, cy - 106, b.name, 19, '#ffffff', { stroke: '#070920', strokeThickness: 4 }));
      const piles = k + 1;
      for (let j = 0; j < piles; j++) P.add(icon(this, x + (j - (piles - 1) / 2) * 16, cy - 68 - (j % 2) * 6, 'coin', 42));
      P.add(text(this, x, cy - 36, b.coins.toLocaleString(), 22, '#ffe28a', { stroke: '#070920', strokeThickness: 4 }));
      Object.entries(b.boosters).forEach(([id, n], m) => {
        const bx = x + (m % 2 ? 36 : -36), by = cy + 2 + Math.floor(m / 2) * 36;
        P.add(icon(this, bx - 12, by, id, 34));
        P.add(text(this, bx + 14, by + 2, `×${n}`, 16, '#ffffff', { stroke: '#070920', strokeThickness: 3 }));
      });
      P.add(icon(this, x - 40, cy + 74, 'heartInf', 32));
      P.add(text(this, x - 20, cy + 75, E.fmtMinutes(b.infiniteMin), 16, '#ffb3c2', { ox: 0, stroke: '#070920', strokeThickness: 3 }));
      priceTag(x, cy + 110, 128, b.id, b.price);
      tap(x, cy, 156, 264, () => sale(b));
    });
    y += 318;

    // 무료 · 하트
    label(y, '무료 · 하트');
    const adLeft = E.adsLeft();
    const free = [
      { ic: 'coin', title: `코인 ${E.ECO.ads.coins}`, sub: `광고 ${adLeft}/${E.ECO.ads.perDay}`, run: () => this.adReward('coins') },
      { ic: 'chest', title: '부스터 1개', sub: `광고 ${adLeft}/${E.ECO.ads.perDay}`, run: () => this.adReward('booster') },
      { ic: 'heart', title: '하트 가득', sub: `코인 ${E.ECO.hearts.refillCost}`, run: () => this.buyHearts() },
    ];
    free.forEach((f, k) => {
      const x = 96 + k * 174, fy = y + 80;
      P.add(card(this, x, fy, 160, 120, 0x232a66));
      P.add(icon(this, x - 40, fy - 12, f.ic, 60));
      P.add(text(this, x + 26, fy - 12, f.title.replace(' ', '\n'), 18, '#ffffff', { lineSpacing: 2 }));
      const ad = f.ic !== 'heart';
      P.add(card(this, x, fy + 38, 136, 30, ad ? (adLeft ? 0x8a5cff : 0x4a5280) : 0x3fd07a, { radius: 15 }));
      if (ad) P.add(icon(this, x - 44, fy + 38, 'ad', 26));
      else P.add(icon(this, x - 50, fy + 38, 'coin', 24));
      P.add(text(this, x + 10, fy + 38, f.sub, 15));
      tap(x, fy, 160, 120, f.run);
    });
    y += 170;

    // 부스터
    label(y, '부스터');
    const ids = Object.keys(E.BOOSTERS).sort((a, b) => E.BOOSTERS[a].unlock - E.BOOSTERS[b].unlock);
    ids.forEach((id, k) => {
      const b = E.BOOSTERS[id];
      const row = Math.floor(k / 4), col = k % 4;
      const perRow = row === 0 ? 4 : 3;
      const x = 270 + (col - (perRow - 1) / 2) * 126, by = y + 76 + row * 136;
      const open = E.isUnlocked(id);
      P.add(card(this, x, by, 116, 124, 0x232a66));
      const ic = icon(this, x, by - 20, id, 62);
      P.add(ic);
      P.add(text(this, x, by + 20, b.name, 14, '#c9d0ff'));
      const n = E.count(id);
      if (n > 0) {
        // 묶음으로 받은 것은 아직 안 열렸어도 숫자를 보여 준다
        const g = this.add.graphics();
        g.fillStyle(0x070920, 1).fillCircle(x + 42, by - 46, 16);
        g.fillStyle(0xff5a6a, 1).fillCircle(x + 42, by - 46, 14);
        P.add([g, text(this, x + 42, by - 46, String(n), 16)]);
      }
      if (open) {
        P.add(icon(this, x - 24, by + 45, 'coin', 22));
        P.add(text(this, x - 10, by + 46, String(b.price), 17, '#ffe28a', { ox: 0 }));
        tap(x, by, 116, 124, () => showBuyBooster(this, id, () => this.refresh()));
      } else {
        ic.setAlpha(0.3);
        P.add(icon(this, x, by - 20, 'lock', 36));
        P.add(text(this, x, by + 45, `레벨 ${b.unlock}`, 15, '#8d96d0'));
        tap(x, by, 116, 124, () => toast(this, `레벨 ${b.unlock}에서 열려요`));
      }
    });
    y += 300;

    // 코인 묶음
    label(y, '코인');
    E.ECO.shop.coinPacks.forEach((pk, k) => {
      const x = 270 + (k - 1.5) * 126, cy = y + 100;
      P.add(card(this, x, cy, 116, 150, k === 3 ? 0x4a2a7a : 0x232a66, { border: pk.tag ? 0xffc93c : null }));
      const piles = k + 1;
      for (let j = 0; j < piles; j++) {
        const a = j - (piles - 1) / 2;
        P.add(icon(this, x + a * 16, cy - 30 - (j % 2) * 8, 'coin', 44));
      }
      P.add(text(this, x, cy + 12, pk.coins.toLocaleString(), 22, '#ffe28a', { stroke: '#070920', strokeThickness: 4 }));
      priceTag(x, cy + 50, 100, pk.id, pk.price);
      if (pk.tag) tag(x, cy - 74, pk.tag);
      tap(x, cy, 116, 150, () => sale(pk));
    });
    y += 200;

    // 밀기: 내용이 화면보다 길면 그만큼만
    const min = Math.min(0, VIEW_BOT - 10 - y);
    this.pageScroll = { box, min };
    box.y = Phaser.Math.Clamp(this.shopY || 0, min, 0);
  }

  setPageScroll(y) {
    const ps = this.pageScroll;
    if (!ps) return;
    ps.box.y = Phaser.Math.Clamp(y, ps.min, 0);
    this.shopY = ps.box.y;
  }

  adReward(kind) {
    if (E.adsLeft() <= 0) return toast(this, '오늘 광고 보상을 다 받았어요');
    if (kind === 'booster' && !E.unlockedIds().length) return toast(this, `부스터는 레벨 ${E.BOOSTERS.hammer.unlock}에서 열려요`);
    rewardAd(this, () => {
      E.useAd();
      if (kind === 'coins') {
        E.addCoins(E.ECO.ads.coins);
        showReward(this, '광고 보상', { coins: E.ECO.ads.coins }, () => this.refresh(), 'coin');
      } else {
        const got = E.randomBoosters(1);
        showReward(this, '광고 보상', { boosters: got }, () => this.refresh());
      }
    });
  }

  buyHearts() {
    const h = E.hearts();
    if (h.n >= h.max) return toast(this, '하트가 가득 찼어요');
    showHearts(this, () => this.refresh());
  }

  // ---------- 테마 탭 ----------

  page_theme() {
    const P = this.page;
    P.add(ribbon(this, 270, 160, 300, '테마', 0x29c5f6));
    P.add(text(this, 270, 214, '블록 색과 게임 판이 바뀌어요', 17, '#ffffff', { weight: 'normal' }));
    const cur = Theme.current();
    Theme.THEMES.forEach((t, k) => {
      const y = 300 + k * 122;
      const on = t.id === cur.id, have = Theme.owned(t);
      P.add(card(this, 270, y, 480, 110, 0x2f7ae8, { border: on ? 0x5df29a : null, radius: 22 }));
      // 미리보기: 판 색 위에 블록 몇 개
      const g = this.add.graphics();
      const S = 19, ox = 50, oy = y - 38;
      const hx = (c) => parseInt(c.slice(1), 16);
      g.fillStyle(hx(t.edge), 1).fillRoundedRect(ox - 8, oy - 8, S * 4 + 16, S * 4 + 16, 12);
      g.fillStyle(hx(t.frame[1]), 1).fillRoundedRect(ox - 6, oy - 6, S * 4 + 12, S * 4 + 12, 11);
      g.fillStyle(hx(t.board[1]), 1).fillRoundedRect(ox - 3, oy - 3, S * 4 + 6, S * 4 + 6, 9);
      const rng = new Phaser.Math.RandomDataGenerator([t.id]);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++) {
          const filled = rng.frac() < 0.55;
          const col = filled ? hx(t.blocks[rng.between(0, 6)]) : hx(t.slot[1]);
          g.fillStyle(filled ? shade(col, -0.35) : col, 1).fillRoundedRect(ox + c * S + 1, oy + r * S + 1, S - 2, S - 2, 4);
          if (filled) {
            g.fillStyle(col, 1).fillRoundedRect(ox + c * S + 1.5, oy + r * S + 1, S - 3, S - 4.5, 3.5);
            g.fillStyle(0xffffff, 0.4).fillRoundedRect(ox + c * S + 4, oy + r * S + 3, S - 9, 3, 1.5);
          }
        }
      P.add(g);
      P.add(text(this, 160, y - 18, t.name, 26, '#ffffff', { ox: 0 }));
      const u = t.unlock;
      let sub;
      if (on) sub = '사용 중';
      else if (have) sub = '가지고 있어요';
      else if (u.level) sub = `레벨 ${u.level}을 깨면 열려요`;
      else sub = '코인으로 살 수 있어요';
      P.add(text(this, 160, y + 18, sub, 17, on ? '#5df29a' : '#ffffff', { ox: 0, weight: 'normal' }));
      const bx = 438;
      if (on) {
        P.add(icon(this, bx, y, 'star', 56));
      } else if (have) {
        P.add(button(this, bx, y, 110, 54, '쓰기', UI_COLORS.green, () => {
          Theme.use(t);
          applyTheme(this);
          this.scene.restart({ tab: 'theme' });
        }, { size: 24 }));
      } else if (u.coins) {
        P.add(button(this, bx, y, 124, 54, String(u.coins), 0xff9f3a, () => this.buyTheme(t), { icon: 'coin', size: 22 }));
      } else {
        P.add(icon(this, bx, y, 'lock', 50));
      }
    });
  }

  buyTheme(t) {
    const pop = popup(this, 420, 330, 1500, { title: t.name, titleColor: 0x3f9cff, onClose: () => {} });
    const P = pop.panel;
    P.add(text(this, 0, -60, `'${t.name}' 테마를\n코인 ${t.unlock.coins.toLocaleString()}개로 살까요?`, 23, '#ffffff', { align: 'center', lineSpacing: 6 }));
    P.add(text(this, 0, 4, `지금 코인 ${E.coins().toLocaleString()}개`, 18, '#ffe28a', { weight: 'normal' }));
    P.add(button(this, 0, 86, 240, 70, '살게요', UI_COLORS.green, () => {
      if (!Theme.buy(t)) {
        Sound.invalid();
        return toast(this, '코인이 모자라요', 820, 3000);
      }
      Sound.coin(2);
      Theme.use(t);
      pop.close(() => this.scene.restart({ tab: 'theme' }));
    }, { size: 28 }));
  }

  // ---------- 설정 ----------

  showSettings() {
    const pop = popup(this, 420, 540, 1500, { title: '설정', titleColor: 0x3f9cff, onClose: () => {} });
    const P = pop.panel;
    const toggle = (y, label, key) => {
      P.add(button(this, 0, y, 300, 56, `${label} ${Save.data[key] ? '켬' : '끔'}`, Save.data[key] ? UI_COLORS.green : 0x5a628a, () => {
        Save.data[key] = !Save.data[key];
        Save.write();
        if (key === 'music') Music.refresh('lobby');
        pop.close(() => this.showSettings());
      }, { size: 24 }));
    };
    toggle(-196, '효과음', 'sound');
    toggle(-128, '배경음악', 'music');
    toggle(-60, '진동', 'vibrate');
    P.add(text(this, 0, -4, '시험용 (출시판에는 없음)', 16, '#8d96d0'));
    const test = [
      ['레벨 모두 열기', () => { Save.data.cleared = Math.max(Save.data.cleared, LEVELS.length - 1); }],
      ['코인 +1,000', () => { Save.data.coins += 1000; }],
      ['하트 0개로', () => { Save.data.hearts = 0; Save.data.heartAt = Date.now(); Save.data.infiniteUntil = 0; }],
      ['처음부터 다시', () => Save.reset()],
    ];
    test.forEach(([label, fn], k) => {
      const x = k % 2 ? 90 : -90, y = 60 + Math.floor(k / 2) * 76;
      P.add(button(this, x, y, 170, 56, label, 0x5a4a80, () => {
        fn();
        Save.write();
        this.scene.restart({ tab: this.tab });
      }, { size: 17 }));
    });
  }

  // ---------- 지도 ----------

  // ---------- 지도 그리기: 땅 → 길 → 장식 → (레벨 버튼) → 안개 ----------

  drawWorld(cleared) {
    const w = (this.world = new MapWorld({ count: LEVELS.length, nodeX, nodeY, baseY: BASE_Y, cleared, chestEvery: E.ECO.chest.every }));
    const R = (lo, hi) => Phaser.Math.FloatBetween(lo, hi);

    // 바닥: 화면 근처 조각만 칠한다
    this.groundLayer = this.add.container(0, 0);
    this.content.add(this.groundLayer);
    this.chunkRes = Math.min(ZOOM, 2);
    this.chunkPool = [];
    for (let k = 0; k < 6; k++) {
      const key = 'mapch' + k;
      const tex = this.textures.exists(key)
        ? this.textures.get(key)
        : this.textures.createCanvas(key, Math.ceil((X1 - X0) * this.chunkRes), Math.ceil((CH + 2) * this.chunkRes));
      const im = this.add.image(X0, 0, key).setOrigin(0, 0).setDisplaySize(X1 - X0, CH + 2).setVisible(false);
      this.groundLayer.add(im);
      this.chunkPool.push({ tex, im, idx: null });
    }

    // 장식과 건물 (아래쪽이 앞에 보이게 y 순서)
    const items = [...w.decor, ...w.landmarks].sort((a, b) => a.y - b.y);
    for (const o of items) {
      const im = sprite(this, o.key, o.x, o.y, o.s);
      if (o.flip) im.setFlipX(true);
      this.content.add(im);
      if (o.sway) this.tweens.add({ targets: im, angle: { from: -1.5, to: 1.5 }, duration: R(1800, 2800), yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: R(0, 2000) });
      if (o.bob) this.tweens.add({ targets: im, y: o.y + 4, angle: { from: -3, to: 3 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (o.key === 'mill') {
        const bl = sprite(this, 'millBlades', o.x, o.y - 120 * o.s, o.s * 0.95);
        this.content.add(bl);
        this.tweens.add({ targets: bl, angle: 360, duration: 12000, repeat: -1 });
      }
      if (o.key === 'house') this.chimney = { x: o.x + 35 * o.s, y: o.y - 142 * o.s };
      if (o.glow) {
        const gl = sprite(this, 'glow', o.x + o.glow[0] * o.s, o.y + o.glow[1] * o.s, 0.9).setBlendMode(Phaser.BlendModes.ADD);
        this.content.add(gl);
        this.tweens.add({ targets: gl, alpha: { from: 0.4, to: 1 }, scale: { from: 0.8 * 0.9 * SK, to: 1.05 * 0.9 * SK }, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    }
    for (const sg of w.signs) {
      this.content.add(sprite(this, 'sign', sg.x, sg.y, 0.82));
      // 글자가 팻말 판 안에 들어가도록, 넓으면 줄인다
      const t = text(this, sg.x, sg.y - 62, `${sg.label}. ${CHAPTERS[sg.label - 1].name}`, 21, '#ffffff', { stroke: '#5a3418', strokeThickness: 7 });
      const maxW = SPRITES.sign.w * 0.82 * MAP_ART * 0.74;
      if (t.width > maxW) t.setScale(maxW / t.width);
      this.content.add(t);
    }

    // 굴뚝 연기
    if (this.chimney) {
      const puff = () => {
        const sm = sprite(this, 'smoke', this.chimney.x, this.chimney.y, 0.35).setAlpha(0.9);
        this.content.add(sm);
        this.tweens.add({ targets: sm, x: sm.x + R(8, 22), y: sm.y - R(50, 70), scale: R(0.9, 1.2) * SK, alpha: 0, duration: 2400, ease: 'Sine.Out', onComplete: () => sm.destroy() });
      };
      const ev = this.time.addEvent({ delay: 650, loop: true, callback: puff });
      this.events.once('shutdown', () => ev.remove());
    }
  }

  // 바다 반짝임·파도·갈매기·나비·구름
  drawSky() {
    const w = this.world;
    const R = (lo, hi) => Phaser.Math.FloatBetween(lo, hi);
    const spot = (test, tries = 300) => {
      for (let t = 0; t < tries; t++) {
        const x = R(0, 540), y = R(w.fogY, BASE_Y + 200);
        if (test(x, y)) return { x, y };
      }
      return null;
    };
    for (let k = 0; k < 26; k++) {
      const p = spot((x, y) => w.isOpenSea(x, y));
      if (!p) break;
      const wv = sprite(this, 'wave', p.x, p.y, R(0.7, 1)).setAlpha(0);
      this.content.add(wv);
      this.tweens.add({ targets: wv, alpha: { from: 0, to: 0.9 }, x: p.x + 14, duration: R(1400, 2200), yoyo: true, repeat: -1, delay: R(0, 3000), ease: 'Sine.InOut' });
    }
    for (let k = 0; k < 18; k++) {
      const p = spot((x, y) => w.isOpenSea(x, y) || w.ponds.some((q) => Math.hypot(q.x - x, (q.y - y) * 1.6) < q.rx * 0.7));
      if (!p) break;
      const sp = sprite(this, 'sparkle', p.x, p.y, 0).setBlendMode(Phaser.BlendModes.ADD);
      this.content.add(sp);
      this.tweens.add({ targets: sp, scale: { from: 0, to: R(0.6, 1) * SK }, duration: 500, yoyo: true, repeat: -1, repeatDelay: R(1200, 3600), delay: R(0, 3000), ease: 'Sine.InOut' });
    }
    for (let k = 0; k < 7; k++) {
      const p = spot((x, y) => w.isMeadow(x, y) && w.roadDist(x, y) > 40);
      if (!p) break;
      const bf = sprite(this, k % 2 ? 'bflyO' : 'bflyB', p.x, p.y, 0.9);
      this.content.add(bf);
      this.tweens.add({ targets: bf, scaleX: 0.25 * SK, duration: R(110, 150), yoyo: true, repeat: -1 });
      this.tweens.add({ targets: bf, x: p.x + R(-70, 70), duration: R(2600, 4200), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.tweens.add({ targets: bf, y: p.y + R(-50, 50), duration: R(1700, 2900), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    if (w.hasSea) {
      for (let k = 0; k < 3; k++) {
        const y = R(w.fogY + 100, w.seaLine - 60), x = R(40, 500), dx = R(-1, 1) < 0 ? -1 : 1;
        const sh = sprite(this, 'gullShadow', x + 10, y + 56, 0.9).setAlpha(0.16);
        const gu = sprite(this, 'gull', x, y, 0.9);
        this.content.add([sh, gu]);
        const dist = R(160, 260) * dx;
        this.tweens.add({ targets: [gu, sh], x: `+=${dist}`, duration: R(9000, 14000), yoyo: true, repeat: -1, ease: 'Sine.InOut', onYoyo: () => { gu.toggleFlipX(); sh.toggleFlipX(); }, onRepeat: () => { gu.toggleFlipX(); sh.toggleFlipX(); } });
        if (dist < 0) { gu.setFlipX(true); sh.setFlipX(true); }
        this.tweens.add({ targets: [gu, sh], scaleY: 0.45 * SK, duration: R(260, 340), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.tweens.add({ targets: gu, y: y - 10, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    }
    // 설산: 천천히 내리는 눈송이
    if (w.hasSnow) {
      for (let k = 0; k < 28; k++) {
        const x = R(0, 540), y = R(w.fogY + 60, w.snowLine - 40);
        const fl = this.add.circle(x, y, R(1.6, 3.2), 0xffffff, R(0.6, 0.95));
        this.content.add(fl);
        const fall = R(90, 160);
        this.tweens.add({ targets: fl, y: y + fall, alpha: 0, duration: R(4200, 7000), repeat: -1, delay: R(0, 5000), ease: 'Linear' });
        this.tweens.add({ targets: fl, x: x + R(-18, 18), duration: R(1400, 2200), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    }
    for (let k = 0; k < 5; k++) {
      const y = R(w.fogY + 200, BASE_Y + 100), x = k % 2 ? R(-70, -10) : R(550, 610), s = R(0.55, 0.75);
      const sh = sprite(this, 'cloudShadow', x + 46, y + 120, s).setAlpha(0.1);
      const cl = sprite(this, 'cloud', x, y, s).setAlpha(0.92);
      this.content.add([sh, cl]);
      this.tweens.add({ targets: [sh, cl], x: `+=${k % 2 ? 90 : -90}`, duration: R(30000, 50000), yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    // 화면 가장자리를 살짝 어둡게 (깊이감)
    const VH = 960 + EXTRA;
    canvasTex(this, 'map_vig_' + VH, 540, VH, (ctx) => {
      ctx.fillStyle = rad(ctx, 270, VH / 2 + 20, 330 + EXTRA / 4, 640 + EXTRA / 2, ['rgba(8,24,40,0)', 'rgba(8,24,40,0.32)']);
      ctx.fillRect(0, 0, 540, VH);
    }, 1);
    this.vig = this.add.image(270, 480, 'map_vig_' + VH).setDepth(2);
  }

  // 화면 근처 바닥 조각을 칠한다 (멀어진 조각은 다시 쓴다)
  updateChunks() {
    if (!this.chunkPool) return;
    const w = this.world;
    const vt = -this.content.y + TOP - 30, vb = -this.content.y + BOT + 30;
    const i0 = Math.max(0, Math.floor((vt - w.top) / CH)), i1 = Math.floor((vb - w.top) / CH);
    const last = Math.floor((w.bottom - w.top) / CH);
    const vis = [], extra = [];
    for (let i = i0; i <= Math.min(i1, last); i++) vis.push(i);
    for (const i of [i0 - 1, i1 + 1]) if (i >= 0 && i <= last) extra.push(i);
    const keep = new Set([...vis, ...extra].slice(0, this.chunkPool.length));
    for (const sl of this.chunkPool) if (sl.idx !== null && !keep.has(sl.idx)) (sl.idx = null), sl.im.setVisible(false);
    let pre = 0;
    for (const i of [...vis, ...extra]) {
      if (!keep.has(i) || this.chunkPool.some((s) => s.idx === i)) continue;
      const isVis = vis.includes(i);
      if (!isVis && pre++ > 0) break;
      const sl = this.chunkPool.find((s) => s.idx === null);
      if (!sl) break;
      this.paintChunkSlot(sl, i);
    }
  }

  paintChunkSlot(sl, i) {
    const y0 = this.world.top + i * CH, res = this.chunkRes;
    const ctx = sl.tex.getContext();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, sl.tex.width, sl.tex.height);
    ctx.setTransform(res, 0, 0, res, -X0 * res, -y0 * res);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.world.paintChunk(ctx, y0, y0 + CH + 2);
    sl.tex.refresh();
    sl.idx = i;
    sl.im.setPosition(X0, y0).setVisible(true);
  }

  // 마지막 레벨 위: 구름 안개 + "곧 열려요" 표지판
  drawFog() {
    const n = LEVELS.length;
    const y0 = nodeY(n) - 90;
    const g = this.add.graphics();
    vGradient(g, -300, y0 - 260, 1140, 260, 0xeef2ff, 0xeef2ff, 24, (t) => t * 0.85);
    g.fillStyle(0xeef2ff, 1).fillRect(-300, y0 - 1600, 1140, 1340);
    this.content.add(g);
    const rng = new Phaser.Math.RandomDataGenerator(['fog']);
    for (let y = y0 - 40; y > y0 - 900; y -= 55) {
      for (let x = -60; x < 620; x += rng.between(80, 120)) {
        const s = rng.between(130, 200);
        this.content.add(this.add.image(x, y, 'mp_cloud').setDisplaySize(s, s * 0.85));
      }
    }
    const sy = y0 - 170;
    const c = this.add.container(270, sy);
    c.add(card(this, 0, 0, 330, 120, 0x3a4290, { border: 0xffc93c, radius: 26 }));
    c.add(icon(this, -118, 0, 'lock', 64));
    c.add(text(this, 34, -18, '다음 지역', 28, '#ffe28a', { stroke: '#1b2146', strokeThickness: 6 }));
    c.add(text(this, 34, 20, '곧 열려요!', 22, '#ffffff', { stroke: '#1b2146', strokeThickness: 5 }));
    this.content.add(c);
    this.tweens.add({ targets: c, y: sy - 6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  drawNode(lv, cleared, current) {
    const x = nodeX(lv.id), y = nodeY(lv.id);
    const c = this.add.container(x, y);
    this.content.add(c);
    const done = lv.id <= cleared;
    const isCur = lv.id === current && !done;
    const locked = lv.id > current;
    const hard = lv.difficulty === 'hard' || lv.difficulty === 'super';
    const R = isCur ? 40 : 34;
    const fillHex = done ? '#ffc93c' : isCur ? '#3fd07a' : '#5ab0ff';
    const ring = !hard || done ? '#f4f6ff' : lv.difficulty === 'super' ? '#ff3d6a' : '#ff8a3d';
    const fill = parseInt(fillHex.slice(1), 16);
    if (isCur) {
      const gl = sprite(this, 'glow', 0, 4, 1.25 / MAP_ART).setBlendMode(Phaser.BlendModes.ADD);
      c.add(gl);
      this.tweens.add({ targets: gl, alpha: { from: 0.35, to: 0.9 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    c.add(sprite(this, 'pedestal', 0, R * 0.66, ((R / 34) * 0.8) / MAP_ART));
    c.add(this.add.image(0, 2, makeNodeTex(this, fillHex, ring)).setOrigin(0.5, 46 / 96).setScale(R / 34 / ZOOM));
    if (locked) c.add(icon(this, 0, 0, 'lock', 40));
    else c.add(text(this, 0, 1, String(lv.id), isCur ? 32 : 28, '#ffffff', { stroke: '#' + shade(fill, -0.6).toString(16).padStart(6, '0'), strokeThickness: 6 }));
    if (hard && !done) {
      const label = lv.difficulty === 'super' ? '아주 어려움' : '어려움';
      c.add(card(this, 0, R + 18, label.length * 14 + 22, 24, lv.difficulty === 'super' ? 0xb0203a : 0xb04a20, { radius: 12 }));
      c.add(text(this, 0, R + 18, label, 14, '#ffffff'));
    }
    // 상자 보상 표시 (5레벨마다, 20레벨마다 큰 상자)
    const ch = E.ECO.chest;
    if (lv.id % ch.every === 0) {
      const big = lv.id % ch.chapterEvery === 0;
      const side = x > 270 ? -1 : 1;
      const chest = icon(this, side * (R + 36), -4, 'chest', big ? 62 : 46);
      if (done) chest.setAlpha(0.45).setScale(chest.scaleX * 0.8);
      c.add(chest);
      if (!done) this.tweens.add({ targets: chest, angle: { from: -6, to: 6 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    if (isCur) {
      this.tweens.add({ targets: c, scale: 1.08, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      const arrow = text(this, 0, -R - 26, '▼', 26, '#ffffff', { stroke: '#070920', strokeThickness: 5 });
      c.add(arrow);
      this.tweens.add({ targets: arrow, y: -R - 16, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    const z = this.add.zone(0, 0, R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: !locked });
    c.add(z);
    z.on('pointerup', () => {
      if (this.dragMoved || this.tab !== 'map') return;
      if (locked) {
        Sound.invalid();
        toast(this, '앞 레벨을 먼저 깨 주세요');
        return;
      }
      Sound.unlock();
      Sound.button();
      this.openLevel(lv);
    });
  }

  openLevel(lv) {
    showLevelStart(this, lv, ({ pre, gift }) => this.scene.start('game', { mode: 'level', levelId: lv.id, pre, gift }), {
      onCoins: () => this.refreshTop(),
    });
  }

  buildScroll() {
    let startY = 0, startC = 0, lastY = 0, lastT = 0, vel = 0, down = false;
    // 지도, 또는 긴 탭 화면(상점)을 민다
    const get = () => (this.tab === 'map' ? this.content.y : this.pageScroll.box.y);
    const set = (y) => (this.tab === 'map' ? this.setScroll(y) : this.setPageScroll(y));
    this.input.on('pointerdown', (p) => {
      if ((this.tab !== 'map' && !this.pageScroll) || p.worldY < TOP_H || p.worldY > TAB_Y - 54) return;
      if (this._pops?.length) return; // 창이 떠 있으면 안 밈
      down = true;
      this.dragMoved = false;
      startY = lastY = p.worldY;
      startC = get();
      lastT = p.time;
      vel = 0;
      if (this.fling) this.fling.stop();
    });
    this.input.on('pointermove', (p) => {
      if (!down) return;
      const dy = p.worldY - startY;
      if (Math.abs(dy) > 10) this.dragMoved = true;
      if (this.dragMoved) set(startC + dy);
      const dt = Math.max(1, p.time - lastT);
      vel = (p.worldY - lastY) / dt;
      lastY = p.worldY;
      lastT = p.time;
    });
    const up = () => {
      if (!down) return;
      down = false;
      if (this.dragMoved && Math.abs(vel) > 0.2) {
        const to = get() + vel * 380;
        const st = { y: get() };
        this.fling = this.tweens.add({ targets: st, y: to, duration: 600, ease: 'Cubic.Out', onUpdate: () => set(st.y) });
      }
      this.time.delayedCall(0, () => (this.dragMoved = false));
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    // 컴퓨터: 마우스 휠로도 민다
    this.input.on('wheel', (p, objs, dx, dy) => {
      if ((this.tab !== 'map' && !this.pageScroll) || this._pops?.length) return;
      set(get() - dy * 0.6);
    });
  }

  setScroll(y) {
    this.content.y = Phaser.Math.Clamp(y, this.minY, this.maxY);
    this.updateChunks();
  }
}
