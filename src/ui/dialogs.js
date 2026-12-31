// 여러 화면에서 함께 쓰는 창: 레벨 시작, 부스터 사기, 하트 없음, 새 부스터, 광고 자리
import { boxW, text, button, popup, card, toast, UI_COLORS } from './kit.js';
import { icon, GOAL_TEX } from './icons.js';
import * as E from '../game/economy.js';
import { Sound } from '../game/sound.js';
import { Save } from '../save.js';
// 부스터 설명 글 칸: 다른 말은 길어서 폭에 맞춰 줄을 바꾼다
const DESC = isKo ? {} : { wrap: 370, maxW: 376, maxH: 96 };
import { rewardAd } from '../platform/index.js';
import { LOCALE, isKo } from '../i18n/index.js';

// 새 장애물 소개 (레벨 isNew)
const NEW_OBSTACLE = { ice: ['ice2', '얼음'], vine: ['vine', '덩굴'], stone: ['stone', '돌'], timer: ['tbomb', '시한폭탄'], snow: ['snow', '눈 더미'], lock: ['lock', '자물쇠 상자'] };
const DIFF = { hard: { label: '어려움', color: 0xff7a45 }, super: { label: '아주 어려움', color: 0xff3d6a } };

function chip(scene, P, x, y, label, color) {
  const w = boxW(label, 17, 17, 34);
  const g = scene.add.graphics();
  g.fillStyle(0x070920, 1).fillRoundedRect(x - w / 2 - 2, y - 17, w + 4, 36, 18);
  g.fillStyle(color, 1).fillRoundedRect(x - w / 2, y - 15, w, 30, 15);
  P.add([g, text(scene, x, y, label, 17, '#ffffff', { stroke: '#00000055', strokeThickness: 3 })]);
}

export function streakLabel(ws = Save.data.winStreak) {
  const top = E.ECO.winStreak.length - 1;
  return ws >= top ? `${top}연승 이상` : `${ws}연승`;
}

function giftText(gift) {
  return Object.entries(gift)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${E.BOOSTERS[id].name.replace(' 시작', '')} ${n}`)
    .join(' · ');
}

// 레벨 시작 창. 시작을 누르면 onStart({ pre, gift }) — 고른 부스터는 이때 쓴다.
export function showLevelStart(scene, level, onStart, opts = {}) {
  const d = DIFF[level.difficulty];
  const gift = E.streakGift();
  const giftStr = giftText(gift);
  const tip = level.tip;
  const W = 470;
  const fresh = NEW_OBSTACLE[level.isNew];
  const H = 530 + (d ? 34 : 0) + (tip ? 70 : 0) + (giftStr ? 50 : 0) + (fresh ? 84 : 0);
  const pop = popup(scene, W, H, 1000, { title: `레벨 ${level.id}`, onClose: opts.onCancel || (() => {}) });
  const P = pop.panel;
  let y = -H / 2 + 62;
  if (d) {
    chip(scene, P, 0, y, d.label, d.color);
    y += 40;
  }
  P.add(text(scene, 0, y, '목표', 20, '#aab3ff'));
  y += 50;
  const goals = Object.entries(level.goals);
  let x = -((goals.length - 1) * 140) / 2;
  P.add(card(scene, 0, y, Math.max(220, goals.length * 140 + 20), 78, 0x1b2150));
  for (const [k, n] of goals) {
    if (k === 'score') P.add(text(scene, 0, y, `점수 ${n.toLocaleString(LOCALE)}`, 32, '#ffd76a', { stroke: '#3b1f00', strokeThickness: 5 }));
    else {
      P.add(scene.add.image(x - 30, y, GOAL_TEX[k]).setDisplaySize(56, 56));
      P.add(text(scene, x + 18, y, `×${n}`, 32, '#ffffff', { ox: 0, stroke: '#070920', strokeThickness: 5 }));
    }
    x += 140;
  }
  y += 62;
  P.add(text(scene, 0, y, `블록 ${level.moves}개 안에`, 21, '#c9d0ff', { maxW: 420 }));
  y += 30;
  if (fresh) {
    // 다른 게임처럼: 새 장애물 그림을 크게 보여 주며 소개
    y += 14;
    P.add(card(scene, 0, y + 34, 380, 76, 0x3a2a7a));
    const im = scene.add.image(-130, y + 34, fresh[0]).setDisplaySize(62, 62);
    P.add(im);
    scene.tweens.add({ targets: im, angle: { from: -6, to: 6 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    P.add(text(scene, 30, y + 20, '새 장애물!', 20, '#ffd76a', { maxW: 250 }));
    P.add(text(scene, 30, y + 48, fresh[1], 28, '#ffffff', { stroke: '#070920', strokeThickness: 5, maxW: 250, maxH: 44 }));
    y += 84;
  }
  if (tip) {
    P.add(text(scene, 0, y + 30, tip, 19, '#ffffff', { wrap: 400, weight: 'normal', lineSpacing: 6, maxW: 410, maxH: 76 }));
    y += 70;
  }

  // 시작 부스터 3칸
  y += 26;
  P.add(text(scene, 0, y, '시작 부스터', 20, '#aab3ff'));
  y += 78;
  const sel = {};
  E.PRE_IDS.forEach((id, k) => {
    const sx = (k - 1) * 136;
    const slot = scene.add.container(sx, y);
    P.add(slot);
    const draw = () => {
      slot.removeAll(true);
      const b = E.BOOSTERS[id];
      const open = E.isUnlocked(id);
      const n = E.count(id);
      slot.add(card(scene, 0, 0, 118, 112, sel[id] ? 0x2f7a4a : 0x1b2150, { border: sel[id] ? 0x5df29a : null }));
      const ic = icon(scene, 0, -12, id, 66);
      if (!open) ic.setAlpha(0.3);
      slot.add(ic);
      if (!open) {
        slot.add(icon(scene, 0, -12, 'lock', 40));
        slot.add(text(scene, 0, 38, `레벨 ${b.unlock}`, 16, '#8d96d0', { maxW: 108 }));
      } else if (sel[id]) {
        slot.add(text(scene, 0, 38, '사용!', 18, '#5df29a', { maxW: 108 }));
      } else if (n > 0) {
        slot.add(text(scene, 0, 38, b.name, 15, '#ffffff', { maxW: 108, maxH: 32 }));
      } else {
        slot.add(icon(scene, -22, 38, 'coin', 24));
        slot.add(text(scene, -6, 39, String(b.price), 17, '#ffd76a', { ox: 0 }));
      }
      if (open && n > 0) {
        const g = scene.add.graphics();
        g.fillStyle(0x070920, 1).fillCircle(42, -42, 17);
        g.fillStyle(0xff5a6a, 1).fillCircle(42, -42, 15);
        slot.add([g, text(scene, 42, -42, String(n), 17)]);
      }
      const z = scene.add.zone(0, 0, 118, 112).setInteractive({ useHandCursor: true });
      slot.add(z);
      z.on('pointerup', () => {
        if (!open) return toast(scene, `레벨 ${b.unlock}에서 열려요`, 820, 3000);
        Sound.button();
        if (sel[id]) sel[id] = false;
        else if (n > 0) sel[id] = true;
        else
          return showBuyBooster(scene, id, () => {
            sel[id] = true;
            draw();
            opts.onCoins?.();
          });
        draw();
      });
    };
    draw();
  });
  y += 84;
  if (giftStr) {
    P.add(card(scene, 0, y + 8, 380, 40, 0x5a2a7a, { radius: 20 }));
    P.add(icon(scene, -170, y + 8, 'trophy', 34));
    P.add(text(scene, 10, y + 9, `${streakLabel()} 선물: ${giftStr}`, 18, '#ffe28a', { maxW: 310 }));
    y += 46;
  }
  P.add(button(scene, 0, H / 2 - 64, 280, 76, '시작', UI_COLORS.green, () => {
    if (E.hearts().n <= 0) return showHearts(scene, () => opts.onCoins?.());
    const pre = { rocket: gift.rocket || 0, plus3: false, small: false };
    const used = []; // 이번에 쓴 내 부스터 (하나도 안 놓고 나가면 돌려준다)
    for (const id of E.PRE_IDS) {
      if (!sel[id]) continue;
      if (!E.useBooster(id)) continue;
      used.push(id);
      if (id === 'rocket') pre.rocket++;
      else pre[id] = true;
    }
    pop.close(() => onStart({ pre, used, gift: { hammer: gift.hammer || 0 } }));
  }, { size: 34 }));
  return pop;
}

// 부스터 받기: 코인으로 사기 · 광고 보고 1개 (상점, 레벨 시작 창, 판 중에 다 떨어졌을 때 함께 씀)
export function showBuyBooster(scene, id, onBought) {
  const b = E.BOOSTERS[id];
  const pop = popup(scene, 420, 500, 1500, { title: b.name, onClose: () => {} });
  const P = pop.panel;
  P.add(card(scene, 0, -130, 150, 150, 0x1b2150));
  P.add(icon(scene, 0, -130, id, 110));
  P.add(text(scene, 0, -10, b.desc, 19, '#ffffff', { weight: 'normal', lineSpacing: 6, ...DESC }));
  P.add(button(scene, 0, 90, 290, 70, String(b.price), UI_COLORS.green, () => {
    if (!E.buyBooster(id)) {
      Sound.invalid();
      return toast(scene, '코인이 모자라요', 820, 3000);
    }
    Sound.coin(2);
    pop.close(() => onBought?.());
  }, { icon: 'coin', size: isKo ? 30 : 27, sub: `지금 코인 ${E.coins().toLocaleString(LOCALE)}개` }));
  const kind = 'item_' + id;
  const left = E.adsLeft(kind);
  P.add(button(scene, 0, 176, 290, 70, '광고 보고 1개', left ? 0x8a5cff : 0x5a628a, () => {
    if (E.adsLeft(kind) <= 0) return toast(scene, '오늘은 다 받았어요. 내일 또 받을 수 있어요', 820, 3000);
    pop.close(() => rewardAd(scene, () => {
      E.useAd(kind);
      E.addBooster(id, 1);
      showReward(scene, '광고 보상', { boosters: { [id]: 1 } }, () => onBought?.(), id);
    }));
  }, { icon: 'ad', size: 25, sub: `오늘 ${left}/${E.ECO.ads.item.perDay}` }));
  return pop;
}

// 하트가 없을 때 (또는 모자랄 때): 코인으로 가득 채우기 · 광고 보고 하트 1개
export function showHearts(scene, onChange) {
  const pop = popup(scene, 440, 560, 1500, { title: E.hearts().n > 0 ? '하트 채우기' : '하트가 없어요', onClose: () => {} });
  const P = pop.panel;
  P.add(icon(scene, 0, -150, 'heart', 130));
  const t = text(scene, 0, -150, '0', 46, '#ffffff', { stroke: '#8a1530', strokeThickness: 8 });
  P.add(t);
  const timer = text(scene, 0, -50, '', 22, '#c9d0ff');
  P.add(timer);
  const tick = () => {
    const h = E.hearts();
    t.setText(String(h.n));
    timer.setText(h.n >= h.max ? '하트가 가득 찼어요' : `다음 하트까지 ${E.fmtTime(h.msToNext)}`);
  };
  tick();
  const ev = scene.time.addEvent({ delay: 500, loop: true, callback: tick });
  pop.once('destroy', () => ev.remove());
  P.add(text(scene, 0, -4, '하트는 레벨에서 지거나 중간에 나가면 줄어요', 17, '#8d96d0', { weight: 'normal', maxW: 390, maxH: 44 }));
  P.add(button(scene, 0, 86, 300, 76, String(E.ECO.hearts.refillCost), UI_COLORS.green, () => {
    if (E.hearts().n >= E.ECO.hearts.max) return pop.close();
    if (!E.spendCoins(E.ECO.hearts.refillCost)) {
      Sound.invalid();
      return toast(scene, '코인이 모자라요', 820, 3000);
    }
    E.refillHearts();
    Sound.win();
    pop.close(() => onChange?.());
  }, { icon: 'coin', size: 30, sub: '하트 가득 채우기' }));
  const ha = E.ECO.ads.heart;
  const left = E.adsLeft('heart');
  P.add(button(scene, 0, 176, 300, 70, `하트 ${ha.hearts}개`, left ? 0x8a5cff : 0x5a628a, () => {
    if (E.hearts().n >= E.ECO.hearts.max) return pop.close();
    if (E.adsLeft('heart') <= 0) return toast(scene, '오늘 광고 하트를 다 받았어요', 820, 3000);
    pop.close(() => rewardAd(scene, () => {
      E.useAd('heart');
      E.addHearts(ha.hearts);
      showReward(scene, '광고 보상', { hearts: ha.hearts }, () => onChange?.(), 'heart');
    }));
  }, { icon: 'ad', size: 26, sub: `광고 보기 · 오늘 ${left}/${ha.perDay}` }));
  return pop;
}

// 새 부스터가 열렸어요 (여러 개면 하나씩)
export function showNewBoosters(scene, ids, onDone) {
  if (!ids.length) return onDone?.();
  const id = ids[0];
  const b = E.BOOSTERS[id];
  const pop = popup(scene, 440, 500, 1500, { title: '새 부스터!', titleColor: 0x7a5cff });
  const P = pop.panel;
  const glow = scene.add.image(0, -90, 'spark').setDisplaySize(240, 240).setAlpha(0.5);
  P.add(glow);
  scene.tweens.add({ targets: glow, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 });
  const ic = icon(scene, 0, -90, id, 130);
  P.add(ic);
  scene.tweens.add({ targets: ic, y: -100, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  P.add(text(scene, 0, 10, b.name, 34, '#ffe28a', { stroke: '#3b1f00', strokeThickness: 6, maxW: 390 }));
  P.add(text(scene, 0, 80, b.desc, 19, '#ffffff', { weight: 'normal', lineSpacing: 6, ...DESC }));
  P.add(text(scene, 0, 140, `선물로 ${E.ECO.freeOnUnlock}개를 드려요`, 19, '#5df29a', { maxW: 390 }));
  Sound.win();
  P.add(button(scene, 0, 200, 240, 66, '좋아요', UI_COLORS.green, () => pop.close(() => showNewBoosters(scene, ids.slice(1), onDone)), { size: 28 }));
}

// 광고 자리 (앱으로 만들 때 마총사의 애드몹 보상형 광고를 연결)
export function fakeAd(scene, onDone) {
  const pop = popup(scene, 400, 220, 3000);
  pop.panel.add(icon(scene, 0, -40, 'ad', 70));
  pop.panel.add(text(scene, 0, 24, '광고 자리', 26));
  pop.panel.add(text(scene, 0, 60, '(지금은 바로 넘어가요)', 17, '#aab3ff', { weight: 'normal', maxW: 350 }));
  scene.time.delayedCall(900, () => pop.close(onDone));
}

// 보상 받기 창 (상자, 광고 보상). rewards = { coins, boosters: { id: n }, infinite: 분, hearts: n }
// opts.double = { left, onAd(onFail) } → '광고 보고 2배' 단추 (상자 보상). 광고가 안 되면 onFail = 이 창을 다시 띄움
export function showReward(scene, title, rewards, onDone, iconName = 'chest', opts = {}) {
  const items = [];
  if (rewards.coins) items.push(['coin', `+${rewards.coins.toLocaleString(LOCALE)}`]);
  for (const [id, n] of Object.entries(rewards.boosters || {})) items.push([id, `+${n}`]);
  if (rewards.hearts) items.push(['heart', `+${rewards.hearts}`]);
  if (rewards.infinite) items.push(['heartInf', E.fmtMinutes(rewards.infinite)]);
  const per = items.length > 4 ? 88 : 110;
  const W = Math.max(440, items.length * per + 50);
  const dbl = opts.double;
  const pop = popup(scene, W, dbl ? 510 : 430, 2500, { title, titleColor: 0x7a5cff });
  const P = pop.panel;
  const ic = icon(scene, 0, -100, iconName, 120);
  P.add(ic);
  ic.setScale(ic.scaleX * 0.3);
  scene.tweens.add({ targets: ic, scale: ic.scaleX / 0.3, duration: 420, ease: 'Back.Out' });
  const box = per - 14;
  let x = -((items.length - 1) * per) / 2;
  for (const [name, label] of items) {
    P.add(card(scene, x, 30, box, 96, 0x1b2150));
    P.add(icon(scene, x, 18, name, 58));
    P.add(text(scene, x, 62, label, label.length > 4 ? 16 : 20, '#ffe28a', { stroke: '#070920', strokeThickness: 4 }));
    x += per;
  }
  Sound.win();
  if (dbl) {
    // 광고 보고 2배: 광고를 끝까지 보면 같은 것을 한 번 더 주고, 두 배가 된 창을 다시 띄움
    P.add(button(scene, 0, 140, 300, 70, '광고 보고 2배', 0x8a5cff, () => {
      if (dbl.left <= 0) return toast(scene, '오늘 두 배 받기를 다 썼어요', 820, 3000);
      pop.close(() => dbl.onAd(() => showReward(scene, title, rewards, onDone, iconName, opts)));
    }, { icon: 'ad', size: 26, sub: `오늘 ${dbl.left}번 남음` }));
    P.add(button(scene, 0, 222, 200, 56, '받기', UI_COLORS.green, () => pop.close(onDone), { size: 24 }));
    return pop;
  }
  P.add(button(scene, 0, 150, 220, 64, '받기', UI_COLORS.green, () => pop.close(onDone), { size: 28 }));
  return pop;
}
