// 공통 그림·글자·버튼·창. 그림 파일 없이 전부 코드로, 캔버스 붓(paint.js)으로 칠한다.
// 색 원칙: 칙칙한 남색은 쓰지 않는다. 밝은 하늘색 바탕 + 선명한 버튼 + 하얀 테두리 + 진한 파랑 글자 테두리.
import Phaser from 'phaser';
import { ZOOM } from '../view.js';
import { Sound, buzz } from '../game/sound.js';
import { makeIcons, makeBoardArt } from './icons.js';
import { LANG, isKo, tr } from '../i18n/index.js';
import { canvasTex, lit, dim, rgba, circle, ellipse, rrect, lin, rad, fill, stroke, clipped } from './paint.js';

// 게임 글꼴 Jua (index.html에서 읽음). 굵기가 하나뿐이라 가짜 굵게(bold)는 쓰지 않는다.
export const TEXT_SCALE = 1.08; // Jua는 같은 크기에서 조금 작아 보여서 살짝 키움
// 다른 말은 Jua에 글자가 없어서(일본어·한자·é ü ñ) 비슷하게 둥근 글꼴로 (index.html PuzzleIntl = 그 말 글꼴)
export const FONT = (LANG === 'ko' ? '' : '"PuzzleIntl", ') + '"Jua", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
export const INK = '#1a4596'; // 글자 테두리 기본색 (진한 파랑)

// 블록 7색 (1~7) — 숫자 색 (효과 색칠용). 그림 색은 icons.js BLOCK_HEX
export const BLOCK_COLORS = [0, 0xff5d72, 0xff9f3a, 0xffd23a, 0x4cdc6e, 0x36c8f8, 0x5a82ff, 0xb46cff];
export const UI_COLORS = {
  bg: 0x3a8ff0,
  bgDark: 0x1d4fb8,
  board: 0x1d3e94,
  slot: 0x2c56bf,
  panel: 0x2f7ae8,
  gold: 0xffc93c,
  green: 0x3fd07a,
  red: 0xff5a6a,
  blue: 0x3fa0ff,
  white: 0xffffff,
};

export const CELL = 58;

function shade(color, amt) {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return Phaser.Display.Color.GetColor(f(c.red), f(c.green), f(c.blue));
}
const hexOf = (c) => '#' + c.toString(16).padStart(6, '0');

// 옛날 남색 바탕색들 → 밝은 유리판으로 바꿔 그린다
const GLASS = new Set([0x1b2150, 0x232a66, 0x2a3270, 0x10142e, 0x0d1030, 0x2a2470, 0x1d2358, 0x161b44, 0x1b2146, 0x121634, 0x2f7ae8, 0x1d4fb8]);

// 어둡고 탁한 색은 밝고 선명하게 끌어올린다
export function vivid(color) {
  if (color === 0x3a4290 || color === 0x4a5280 || color === 0x5a628a) return 0x3f8cf0;
  const c = Phaser.Display.Color.IntegerToColor(color);
  const { h, s, v } = Phaser.Display.Color.RGBToHSV(c.red, c.green, c.blue);
  const v2 = v < 0.78 ? 0.78 + (v / 0.78) * 0.12 : v;
  const s2 = s < 0.45 && s > 0.08 ? 0.55 : s;
  const o = Phaser.Display.Color.HSVToRGB(h, s2, v2);
  return Phaser.Display.Color.GetColor(o.r, o.g, o.b);
}

function drawSpark(g, S) {
  for (let i = 6; i >= 1; i--) g.fillStyle(0xffffff, 0.12 + (6 - i) * 0.15).fillCircle(S / 2, S / 2, (S / 2) * (i / 6));
}
function drawStar(g, S) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? S * 0.2 : S * 0.46;
    pts.push(new Phaser.Math.Vector2(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr));
  }
  g.fillStyle(0xffffff, 1).fillPoints(pts, true);
}

// 처음 한 번 모든 그림을 만든다
export function makeTextures(scene) {
  makeIcons(scene);
  makeBoardArt(scene, CELL);
  if (scene.textures.exists('spark')) return;
  const make = (key, draw, size) => {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g, size);
    g.generateTexture(key, size, size);
    g.destroy();
  };
  make('spark', drawSpark, Math.round(24 * ZOOM));
  make('star', drawStar, Math.round(40 * ZOOM));
}

// 그림을 게임 좌표 크기(size)로 놓기
export function img(scene, x, y, key, size = CELL) {
  const im = scene.add.image(x, y, key);
  im.setDisplaySize(size, size);
  return im;
}

// 옛날 흐린 보라 글자색 → 밝은 색으로
const PALE = { '#aab3ff': '#e4f3ff', '#c9d0ff': '#ffffff', '#8d96d0': '#d8ecff', '#5a66c8': '#ffffff' };
function isLight(hex) {
  const n = parseInt(hex.slice(1, 7), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 150;
}

// 글자. 밝은 글자에 테두리를 따로 안 주면 진한 파랑 테두리를 자동으로 (밝은 바탕에서도 잘 읽히게)
// opts.maxW·maxH: 다른 말이 길면 이 칸에 맞춘다 (한국어 화면은 그대로)
export function text(scene, x, y, str, size = 24, color = '#ffffff', opts = {}) {
  color = PALE[color] || color;
  const auto = !opts.stroke && !opts.noStroke && /^#[0-9a-f]{6}$/i.test(color) && isLight(color);
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT,
    fontSize: Math.round(size * TEXT_SCALE) + 'px',
    color,
    fontStyle: 'normal',
    align: opts.align || 'center',
    resolution: ZOOM,
    stroke: auto ? INK : opts.stroke || undefined,
    strokeThickness: auto ? Math.max(3, Math.round(size * 0.2)) : opts.strokeThickness || 0,
    lineSpacing: opts.lineSpacing || 4,
    wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
  });
  t.setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5);
  if (opts.maxW) fitText(t, opts.maxW, opts.maxH);
  return t;
}

// 다른 말 글을 칸에 맞춘다: 조금 길면 살짝 작게, 많이 길면 두 줄로(maxH가 있을 때) 그래도 길면 더 작게
export function fitText(t, maxW, maxH = 0) {
  if (isKo) return t;
  const size0 = (t.fullSize = parseFloat(t.style.fontSize)), st0 = t.style.strokeThickness;
  const set = (k) => {
    t.setFontSize(Math.max(8, Math.floor(size0 * k * 10) / 10) + 'px');
    if (st0) t.setStroke(t.style.stroke, Math.max(2, st0 * k));
  };
  const over = () => t.width > maxW || (maxH && t.height > maxH);
  if (!over()) return t;
  const one = Math.min(maxW / t.width, maxH ? maxH / t.height : 1);
  if (one >= 0.8 || !maxH || t.style.wordWrapWidth) {
    let k = one;
    set(k);
    for (let i = 0; i < 6 && over(); i++) set((k *= 0.94));
    return t;
  }
  // 두 줄로 나눠 보기: 한 줄로 줄이는 것보다 글씨가 클 때만
  const src = t.text;
  let best = null;
  const cuts = [...src].map((ch, i) => (ch === ' ' ? [i, i + 1] : (LANG === 'ja' || LANG === 'zh-Hant') && i > 1 && i < src.length - 1 ? [i, i] : null)).filter(Boolean);
  if (!src.includes('\n'))
    for (const [a, b] of cuts) {
      // 띄어쓰기가 없는 말은 낱말 가운데보다 부호 뒤에서 나누는 쪽을 고른다. 부호로 시작하는 줄은 안 만든다
      if (/[、。，！？：」）・ー]/.test(src[b])) continue;
      // 가타카나 낱말(コイン)이나 숫자(100) 가운데서는 안 나눈다
      if (a === b && (/[ァ-ヺー]{2}/.test(src.slice(a - 1, a + 1)) || /[\d,.+×]{2}/.test(src.slice(a - 1, a + 1)))) continue;
      const w = Math.max(textW(src.slice(0, a), 100), textW(src.slice(b), 100)) * (/[、。，！？：・]/.test(src[a - 1]) ? 0.65 : 1);
      if (!best || w < best.w) best = { w, s: src.slice(0, a) + '\n' + src.slice(b) };
    }
  if (best) {
    t.setText(best.s);
    const two = Math.min(1, maxW / t.width, maxH / t.height);
    if (two > one) {
      let k = two;
      set(k);
      for (let i = 0; i < 6 && over(); i++) set((k *= 0.94));
      return t;
    }
    t.setText(src);
  }
  let k = one;
  set(k);
  for (let i = 0; i < 6 && over(); i++) set((k *= 0.94));
  return t;
}

// 글자 폭 재기 (번역된 글로)
let ruler = null;
export function textW(str, size) {
  ruler ||= document.createElement('canvas').getContext('2d');
  ruler.font = `${Math.round(size * TEXT_SCALE)}px ${FONT}`;
  return Math.max(...tr(str).split('\n').map((l) => ruler.measureText(l).width));
}
// 글 길이에 맞춘 칸 폭: 한국어는 예전 셈(글자 수 × per) 그대로, 다른 말은 실제 폭
export const boxW = (str, size, per, pad) => (isKo ? str.length * per : textW(str, size)) + pad;

// 캔버스로 칠한 그림을 (x, y) 가운데에 놓는다 (pad: 그림자·테두리가 삐져나갈 여백)
function paintedAt(scene, key, x, y, w, h, pad, fn, extraH = 0) {
  canvasTex(scene, key, w + pad * 2, h + pad * 2 + extraH, (ctx) => {
    ctx.translate(pad, pad);
    fn(ctx);
  });
  return scene.add.image(x, y, key).setOrigin((pad + w / 2) / (w + pad * 2), (pad + h / 2) / (h + pad * 2 + extraH)).setScale(1 / ZOOM);
}

// 둥근 네모 판 (게임 화면의 목표 칸, 남은 횟수 칸)
export function roundRect(scene, x, y, w, h, color, alpha = 1, radius = 18) {
  const base = hexOf(GLASS.has(color) ? 0x2f6fd8 : vivid(color));
  w = Math.round(w);
  h = Math.round(h);
  const im = paintedAt(scene, `rr_${w}_${h}_${radius}_${base}`, x, y, w, h, 6, (ctx) => {
    rrect(ctx, -2, 1, w + 4, h + 4, radius + 2);
    fill(ctx, 'rgba(10,40,110,0.35)');
    rrect(ctx, -2, -2, w + 4, h + 4, radius + 2);
    fill(ctx, dim(base, 0.5));
    rrect(ctx, 0, 0, w, h, radius);
    fill(ctx, lin(ctx, 0, 0, 0, h, [lit(base, 0.2), base, dim(base, 0.12)]));
    rrect(ctx, 1.5, 1.5, w - 3, h - 3, radius - 1.5);
    stroke(ctx, 'rgba(255,255,255,0.55)', 2);
    rrect(ctx, 5, 4, w - 10, h * 0.42, radius * 0.7);
    fill(ctx, lin(ctx, 0, 4, 0, 4 + h * 0.42, ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.02)']));
  });
  im.setAlpha(alpha);
  return im;
}

// 눌리는 버튼 그림 (사탕처럼 반짝이는 두꺼운 버튼)
function buttonTex(scene, w, h, r, col, lip) {
  const key = `btn_${w}_${h}_${r}_${col}`;
  const pad = 8;
  canvasTex(scene, key, w + pad * 2, h + lip + pad * 2, (ctx) => {
    ctx.translate(pad, pad);
    rrect(ctx, -1, lip + 3, w + 2, h, r);
    fill(ctx, 'rgba(10,30,90,0.3)');
    rrect(ctx, -2.5, -2.5, w + 5, h + lip + 5, r + 2.5);
    fill(ctx, dim(col, 0.58));
    rrect(ctx, 0, lip, w, h, r);
    fill(ctx, dim(col, 0.28));
    rrect(ctx, 0, 0, w, h, r);
    fill(ctx, lin(ctx, 0, 0, 0, h, [lit(col, 0.32), col, dim(col, 0.06)]));
    rrect(ctx, 1.8, 1.8, w - 3.6, h - 3.6, r - 1.8);
    stroke(ctx, rgba(lit(col, 0.65), 0.75), 2.2);
    clipped(ctx, () => rrect(ctx, 3, 3, w - 6, h - 6, Math.max(1, r - 3)), () => {
      ellipse(ctx, w / 2, h, w * 0.46, h * 0.42);
      ctx.save();
      ctx.translate(w / 2, h);
      ctx.scale(1, (h * 0.5) / (w * 0.5));
      circle(ctx, 0, 0, w * 0.5);
      fill(ctx, rad(ctx, 0, 0, 0, w * 0.5, [rgba(lit(col, 0.55), 0.7), rgba(lit(col, 0.4), 0)]));
      ctx.restore();
    });
    // 위쪽 유리빛: 아래가 살짝 둥글게
    const gr = Math.max(2, r * 0.75), gh = h * 0.42;
    ctx.beginPath();
    ctx.moveTo(6 + gr, 4);
    ctx.lineTo(w - 6 - gr, 4);
    ctx.quadraticCurveTo(w - 6, 4, w - 6, 4 + gr * 0.9);
    ctx.quadraticCurveTo(w / 2, gh + h * 0.12, 6, 4 + gr * 0.9);
    ctx.quadraticCurveTo(6, 4, 6 + gr, 4);
    ctx.closePath();
    fill(ctx, lin(ctx, 0, 4, 0, 4 + h * 0.48, ['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.1)']));
    const sw = Math.min(26, w * 0.16);
    rrect(ctx, 12, 7, sw, 6, 3);
    fill(ctx, 'rgba(255,255,255,0.85)');
    circle(ctx, 12 + sw + 7, 10, 2.6);
    fill(ctx, 'rgba(255,255,255,0.8)');
  });
  return { key, ox: (pad + w / 2) / (w + pad * 2), oy: (pad + h / 2) / (h + lip + pad * 2) };
}

// 눌리는 버튼.
// opts: size 글자 크기, radius, icon 아이콘 이름(왼쪽), iconSize, sub 작은 두 번째 줄
export function button(scene, x, y, w, h, label, color, onClick, opts = {}) {
  const c = scene.add.container(x, y);
  w = Math.round(w);
  h = Math.round(h);
  const r = Math.round(opts.radius ?? Math.min(24, h / 2));
  const lip = Math.max(5, Math.round(h * 0.11));
  const hex = hexOf(vivid(color));
  const tex = buttonTex(scene, w, h, r, hex, lip);
  const g = scene.add.image(0, 0, tex.key).setOrigin(tex.ox, tex.oy).setScale(1 / ZOOM);
  const strokeCol = dim(hex, 0.6);
  const size = opts.size || 26;
  const items = [g];
  const ty = opts.sub ? -h * 0.14 : -2;
  const room = w - (w < 130 ? 12 : Math.max(20, h * 0.35));
  const t = text(scene, 0, ty, label, size, '#ffffff', { stroke: strokeCol, strokeThickness: Math.max(4, Math.round(size * 0.22)), maxW: opts.icon ? room - (opts.iconSize || h * 0.55) - 8 : room, maxH: opts.sub ? h * 0.62 : h * 0.86 });
  if (opts.icon) {
    // 아이콘 + 글자를 한 덩어리로 가운데 맞춤 (글자 폭은 실제로 재서)
    const isz = opts.iconSize || (opts.sub ? h * 0.5 : h * 0.62);
    const ic = scene.add.image(0, ty, 'ic_' + opts.icon).setDisplaySize(isz, isz);
    const tw = label ? t.width : 0;
    const total = isz + (label ? 8 + tw : 0);
    ic.x = -total / 2 + isz / 2;
    t.x = ic.x + isz / 2 + 8 + tw / 2;
    items.push(ic);
    c.icon = ic;
  }
  items.push(t);
  if (opts.sub) {
    c.sub = text(scene, 0, h * 0.24, opts.sub, Math.round(size * 0.6), '#ffffff', { stroke: strokeCol, strokeThickness: 3, maxW: room });
    items.push(c.sub);
  }
  const zone = scene.add.zone(0, lip / 2, w, h + lip).setInteractive({ useHandCursor: true });
  items.push(zone);
  c.add(items);
  c.label = t;
  c.enabled = true;
  c.zone = zone;
  zone.on('pointerdown', () => {
    if (!c.enabled) return;
    scene.tweens.add({ targets: c, scaleX: 0.95, scaleY: 0.92, duration: 60 });
  });
  zone.on('pointerout', () => scene.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 80 }));
  zone.on('pointerup', () => {
    scene.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 120, ease: 'Back.Out' });
    if (!c.enabled) return opts.onDisabled?.();
    Sound.button();
    buzz(8);
    onClick();
  });
  c.setEnabled = (on) => {
    c.enabled = on;
    c.setAlpha(on ? 1 : 0.5);
  };
  return c;
}

// 둥근 판 그림 (아이콘 버튼 바탕)
function platePaint(col, size) {
  const R = size / 2;
  return (ctx) => {
    circle(ctx, R, R + 5, R + 2);
    fill(ctx, 'rgba(10,30,90,0.3)');
    circle(ctx, R, R + 2, R + 2.5);
    fill(ctx, dim(col, 0.6));
    circle(ctx, R, R + 3, R);
    fill(ctx, dim(col, 0.25));
    circle(ctx, R, R, R);
    fill(ctx, lin(ctx, 0, 0, 0, size, [lit(col, 0.35), col, dim(col, 0.08)]));
    circle(ctx, R, R, R - 2);
    stroke(ctx, rgba(lit(col, 0.7), 0.8), 2.4);
    ellipse(ctx, R, R * 0.55, R * 0.72, R * 0.4);
    fill(ctx, lin(ctx, 0, R * 0.15, 0, R * 0.95, ['rgba(255,255,255,0.6)', 'rgba(255,255,255,0.04)']));
  };
}

// 둥근 아이콘 버튼 (설정, 부스터)
export function iconButton(scene, x, y, size, name, onClick, opts = {}) {
  const c = scene.add.container(x, y);
  let plate;
  if (opts.plate !== false) {
    const col = hexOf(vivid(opts.color ?? 0x3a4290));
    plate = paintedAt(scene, `ib_${size}_${col}`, 0, 0, size, size, 8, platePaint(col, size));
  } else plate = scene.add.container(0, 0);
  const is = size * (opts.iconScale ?? 0.72);
  const ic = scene.add.image(0, -1, 'ic_' + name).setDisplaySize(is, is);
  const zone = scene.add.zone(0, 0, size + 12, size + 12).setInteractive({ useHandCursor: true });
  c.add([plate, ic, zone]);
  c.icon = ic;
  c.plate = plate;
  zone.on('pointerdown', () => scene.tweens.add({ targets: c, scale: 0.9, duration: 60 }));
  zone.on('pointerout', () => scene.tweens.add({ targets: c, scale: 1, duration: 80 }));
  zone.on('pointerup', () => {
    scene.tweens.add({ targets: c, scale: 1, duration: 120, ease: 'Back.Out' });
    Sound.button();
    buzz(8);
    onClick();
  });
  return c;
}

// 숫자 칸 (코인·하트): 진한 파랑 알약 + 밝은 테두리 + 왼쪽에 큰 아이콘이 걸쳐 있음
export function pill(scene, x, y, w, iconName, value, opts = {}) {
  const c = scene.add.container(x, y);
  const h = opts.h || 40;
  const g = paintedAt(scene, `pill_${w}_${h}`, 0, 0, w, h, 6, (ctx) => {
    rrect(ctx, -2.5, 0, w + 5, h + 4, h / 2 + 2.5);
    fill(ctx, 'rgba(10,30,90,0.35)');
    rrect(ctx, -2.5, -2.5, w + 5, h + 5, h / 2 + 2.5);
    fill(ctx, '#0f2f78');
    const body = () => rrect(ctx, 0, 0, w, h, h / 2);
    body();
    fill(ctx, lin(ctx, 0, 0, 0, h, ['#1a3f98', '#2456c4', '#2e66d8']));
    clipped(ctx, body, () => {
      ctx.fillStyle = 'rgba(5,15,60,0.35)';
      ctx.fillRect(0, 0, w, h * 0.32);
    });
    rrect(ctx, 0.5, 0.5, w - 1, h - 1, h / 2);
    stroke(ctx, 'rgba(170,220,255,0.75)', 2.2);
  });
  const ic = scene.add.image(-w / 2 + 4, 0, 'ic_' + iconName).setDisplaySize(h * 1.3, h * 1.3);
  const t = text(scene, -w / 2 + h * 0.75 + 6, 1, String(value), opts.size || 22, opts.color || '#ffffff', { ox: 0, stroke: '#0a2060', strokeThickness: 5 });
  c.add([g, ic, t]);
  c.value = t;
  c.icon = ic;
  if (opts.sub) {
    c.sub = text(scene, w / 2 - 14, 1, '', 15, '#bfe6ff', { ox: 1, stroke: '#0a2060', strokeThickness: 3 });
    c.add(c.sub);
  }
  return c;
}

// 카드 (창 안의 칸, 상점 상품 등). 옛 남색이면 밝은 유리판, 아니면 선명한 색판
export function card(scene, x, y, w, h, color = 0x232a66, opts = {}) {
  const r = opts.radius ?? 18;
  w = Math.round(w);
  h = Math.round(h);
  const glass = GLASS.has(color);
  const base = glass ? null : hexOf(vivid(color));
  const border = opts.border != null ? hexOf(opts.border) : null;
  return paintedAt(scene, `card_${w}_${h}_${r}_${base || 'glass'}_${border || ''}`, x, y, w, h, 6, (ctx) => {
    if (glass) {
      // 파인 유리 칸: 맑고 진한 파랑 (회색으로 뿌옇게 보이지 않게 비치지 않는 색)
      rrect(ctx, -2, -2, w + 4, h + 5, r + 2);
      fill(ctx, 'rgba(12,54,150,0.55)');
      rrect(ctx, 0, 0, w, h, r);
      fill(ctx, lin(ctx, 0, 0, 0, h, ['#4aa4f8', '#2f80ea', '#2569d4']));
      const body = () => rrect(ctx, 0, 0, w, h, r);
      clipped(ctx, body, () => {
        const gh = Math.min(h * 0.45, 46);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, gh * 0.7);
        ctx.quadraticCurveTo(w / 2, gh * 1.25, 0, gh * 0.7);
        fill(ctx, lin(ctx, 0, 0, 0, gh, ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.05)']));
        ellipse(ctx, w / 2, h, w * 0.5, Math.min(h * 0.4, 60));
        fill(ctx, rad(ctx, w / 2, h, 0, w * 0.5, ['rgba(110,210,255,0.4)', 'rgba(110,210,255,0)']));
      });
      rrect(ctx, 1.2, 1.2, w - 2.4, h - 2.4, r - 1.2);
      stroke(ctx, lin(ctx, 0, 0, 0, h, ['#d4f2ff', '#8accff', '#6ab4fa']), 2.4);
    } else {
      rrect(ctx, -2, 0, w + 4, h + 5, r + 2);
      fill(ctx, 'rgba(10,30,90,0.3)');
      rrect(ctx, -2, -2, w + 4, h + 4, r + 2);
      fill(ctx, dim(base, 0.55));
      rrect(ctx, 0, 0, w, h, r);
      fill(ctx, lin(ctx, 0, 0, 0, h, [lit(base, 0.3), base, dim(base, 0.1)]));
      rrect(ctx, 1.6, 1.6, w - 3.2, h - 3.2, r - 1.6);
      stroke(ctx, rgba(lit(base, 0.65), 0.7), 2);
      rrect(ctx, 5, 4, w - 10, h * 0.42, r * 0.7);
      fill(ctx, lin(ctx, 0, 4, 0, 4 + h * 0.42, ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.03)']));
    }
    if (border) {
      rrect(ctx, 0, 0, w, h, r);
      stroke(ctx, border, 4);
      rrect(ctx, 3, 3, w - 6, h - 6, r - 3);
      stroke(ctx, rgba(lit(border, 0.6), 0.6), 1.5);
    }
  });
}

// 제목 리본 (양 끝이 접힌 띠)
export function ribbon(scene, x, y, w, label, color = 0xff5a6a, size = 30) {
  const c = scene.add.container(x, y);
  const col = hexOf(vivid(color));
  const h = 58, tail = 34;
  const W = Math.round(w);
  const g = paintedAt(scene, `rib_${W}_${col}`, 0, 0, W + tail * 2, h, 6, (ctx) => {
    ctx.translate(tail, 0);
    for (const s of [-1, 1]) {
      const ox = s < 0 ? 14 : W - 14;
      const tailPath = () => {
        ctx.beginPath();
        ctx.moveTo(ox, 12);
        ctx.lineTo(ox + s * (tail + 14), 12);
        ctx.lineTo(ox + s * (tail + 1), 12 + h / 2);
        ctx.lineTo(ox + s * (tail + 14), 12 + h);
        ctx.lineTo(ox, 12 + h);
        ctx.closePath();
      };
      tailPath();
      stroke(ctx, dim(col, 0.6), 5);
      tailPath();
      fill(ctx, lin(ctx, 0, 12, 0, 12 + h, [dim(col, 0.12), dim(col, 0.32)]));
      ctx.beginPath();
      ctx.moveTo(ox, h - 2);
      ctx.lineTo(ox + s * 12, h + 12);
      ctx.lineTo(ox + s * 12, h - 2);
      ctx.closePath();
      fill(ctx, dim(col, 0.62));
    }
    rrect(ctx, -3, -3, W + 6, h + 6, 15);
    fill(ctx, dim(col, 0.6));
    rrect(ctx, 0, 0, W, h, 12);
    fill(ctx, lin(ctx, 0, 0, 0, h, [lit(col, 0.32), col, dim(col, 0.1)]));
    rrect(ctx, 6, 4, W - 12, h * 0.4, 8);
    fill(ctx, lin(ctx, 0, 4, 0, 4 + h * 0.4, ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.05)']));
    ctx.setLineDash([5, 5]);
    rrect(ctx, 6, 6, W - 12, h - 12, 8);
    stroke(ctx, rgba(lit(col, 0.7), 0.7), 1.6);
    ctx.setLineDash([]);
  }, 16);
  const t = text(scene, 0, -2, label, size, '#ffffff', { stroke: dim(col, 0.62), strokeThickness: 7, maxW: W - 36 });
  c.add([g, t]);
  c.label = t;
  return c;
}

// 창 바탕: 진한 파랑 테두리 → 하얀 테 → 하늘색 몸 → 위쪽 빛
function panelTex(scene, w, h) {
  const R = 34;
  const pad = 14;
  const key = `panel_${w}_${h}`;
  canvasTex(scene, key, w + pad * 2, h + pad * 2 + 10, (ctx) => {
    ctx.translate(pad, pad);
    rrect(ctx, -4, 8, w + 8, h + 10, R + 4);
    fill(ctx, 'rgba(5,20,70,0.4)');
    rrect(ctx, -5, -5, w + 10, h + 12, R + 5);
    fill(ctx, '#123a8a');
    rrect(ctx, -2, -2, w + 4, h + 8, R + 2);
    fill(ctx, lin(ctx, 0, 0, 0, h, ['#ffffff', '#d6ecff', '#a8d4ff']));
    const body = () => rrect(ctx, 6, 6, w - 12, h - 12, R - 6);
    body();
    fill(ctx, lin(ctx, 0, 6, 0, h - 6, ['#6fd0ff', '#45a6f6', '#2f86ea']));
    clipped(ctx, body, () => {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 14;
      for (let x = -h; x < w + h; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
      ellipse(ctx, w / 2, 6, w * 0.6, h * 0.22);
      fill(ctx, rad(ctx, w / 2, 6, 0, w * 0.6, ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']));
      ctx.fillStyle = lin(ctx, 0, h - 60, 0, h, ['rgba(10,40,140,0)', 'rgba(10,40,140,0.25)']);
      ctx.fillRect(0, h - 60, w, 60);
    });
    body();
    stroke(ctx, 'rgba(20,70,170,0.6)', 2.5);
  });
  return { key, ox: (pad + w / 2) / (w + pad * 2), oy: (pad + h / 2) / (h + pad * 2 + 10) };
}

// 화면 전체를 어둡게 덮는 창. 반환값.close()로 닫는다.
// opts: title 리본 제목, onClose 닫기 버튼(X)을 보이고 누르면 부름
export function popup(scene, w, h, depth = 1000, opts = {}) {
  const layer = scene.add.container(0, 0).setDepth(depth);
  const dimmer = scene.add.rectangle(270, 480, 540 * 3, 960 * 3, 0x0a1a48, 0.6).setInteractive();
  const panel = scene.add.container(270, 480 + (opts.title ? 12 : 0));
  const tex = panelTex(scene, Math.round(w), Math.round(h));
  panel.add(scene.add.image(0, 0, tex.key).setOrigin(tex.ox, tex.oy).setScale(1 / ZOOM));
  if (opts.title) panel.add(ribbon(scene, 0, -h / 2 - 4, Math.min(w - 40, Math.max(isKo ? 0 : 220, boxW(opts.title, 30, 30, isKo ? 120 : 90))), opts.title, opts.titleColor));
  layer.add([dimmer, panel]);
  dimmer.setAlpha(0);
  panel.setScale(0.6).setAlpha(0);
  scene.tweens.add({ targets: dimmer, alpha: 1, duration: 160 });
  scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 280, ease: 'Back.Out' });
  layer.panel = panel;
  layer.closing = false;
  layer.close = (cb) => {
    if (layer.closing) return;
    layer.closing = true;
    scene.tweens.add({ targets: panel, scale: 0.8, alpha: 0, duration: 140 });
    scene.tweens.add({ targets: dimmer, alpha: 0, duration: 160, onComplete: () => { layer.destroy(); cb?.(); } });
  };
  if (opts.onClose) panel.add(iconButton(scene, w / 2 - 14, -h / 2 + 14, 52, 'close', () => layer.close(opts.onClose), { plate: false, iconScale: 1 }));
  // 안드로이드 뒤로 버튼: 맨 위 창의 back을 부른다 (닫기 X가 있는 창 = 닫기, opts.onBack = 그 일, 둘 다 없으면 아무 일 없음)
  const back = opts.onBack || (opts.onClose ? () => layer.close(opts.onClose) : null);
  layer.back = () => (back && !layer.closing ? (back(), true) : false);
  (scene._pops ||= []).push(layer);
  layer.once('destroy', () => {
    const k = scene._pops.indexOf(layer);
    if (k >= 0) scene._pops.splice(k, 1);
  });
  return layer;
}

// 잠깐 떴다 사라지는 안내 글
export function toast(scene, msg, y = 830, depth = 2000) {
  if (scene._toast) scene._toast.destroy();
  const c = scene.add.container(270, y + 20).setDepth(depth);
  const w = Math.round(Math.min(500, boxW(msg, 20, 18, 70)));
  c.add(paintedAt(scene, `toast_${w}`, 0, 0, w, 54, 6, (ctx) => {
    rrect(ctx, -2, 2, w + 4, 56, 29);
    fill(ctx, 'rgba(5,20,70,0.4)');
    rrect(ctx, -2.5, -2.5, w + 5, 59, 29.5);
    fill(ctx, '#ffffff');
    rrect(ctx, 0, 0, w, 54, 27);
    fill(ctx, lin(ctx, 0, 0, 0, 54, ['#3a7ae8', '#1f52c0']));
  }));
  c.add(text(scene, 0, 0, msg, 20, '#ffffff', { maxW: 456, maxH: 48 }));
  c.setAlpha(0);
  scene._toast = c;
  scene.tweens.add({ targets: c, alpha: 1, y, duration: 160 });
  scene.tweens.add({ targets: c, alpha: 0, delay: 1500, duration: 300, onComplete: () => c.destroy() });
}

// 위아래 그라데이션 (가로 띠를 여러 개 그려서. 어떤 그리기 방식에서도 같게 보이게)
export function vGradient(g, x, y, w, h, top, bottom, steps = 32, alpha = 1) {
  const a = Phaser.Display.Color.IntegerToColor(top), b = Phaser.Display.Color.IntegerToColor(bottom);
  const sh = h / steps;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const col = Phaser.Display.Color.GetColor(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t);
    g.fillStyle(col, typeof alpha === 'function' ? alpha(t) : alpha).fillRect(x, y + i * sh, w, sh + 1);
  }
}

export { shade, hexOf, paintedAt, platePaint };
