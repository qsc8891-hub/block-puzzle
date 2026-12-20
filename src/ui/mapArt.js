// 지도 장식 그림 — 캔버스 붓(paint.js)으로 칠한다.
// 규칙: 진한 테두리 → 그라데이션 몸 (왼쪽 위가 밝음) → 덩어리마다 밝은 면 → 아래 그림자 → 바닥 그림자.
// SPRITES[key] = { w, h, ox, oy }  (ox, oy: 바닥에 닿는 점, 그림 크기에 대한 비율)
import { canvasTex, rand, lit, dim, rgba, circle, ellipse, rrect, smoothClosed, lin, rad, fill, stroke, softSpot, clipped } from './paint.js';
import { ZOOM } from '../view.js';

const PAL = {
  green: { line: '#1f4a1c', light: '#c4f584', mid: '#62c64c', dark: '#2a7f36' },
  deep: { line: '#163a20', light: '#9ee68a', mid: '#3fa85a', dark: '#1d6a3c' },
  lime: { line: '#2e4a12', light: '#eaff9e', mid: '#a2d84c', dark: '#5f9a2a' },
  pink: { line: '#7a2a4a', light: '#fff0f6', mid: '#ffa6cf', dark: '#dc6aa0' },
  pine: { line: '#12382a', light: '#86dc8e', mid: '#2f9c5c', dark: '#155e3c' },
  palm: { line: '#1d4a1e', light: '#c8f27e', mid: '#5cbf48', dark: '#2a8236' },
};
const WOOD = { line: '#3e220e', light: '#d79a5c', mid: '#a86a38', dark: '#6e4220' };

// ---------- 나무 ----------

function circlesPath(ctx, C, grow = 0) {
  ctx.beginPath();
  for (const [x, y, r] of C) {
    ctx.moveTo(x + r + grow, y);
    ctx.arc(x, y, r + grow, 0, Math.PI * 2);
  }
}

// 동그란 잎 덩어리 여러 개로 된 나무 윗부분
function canopy(ctx, C, pal, seed, lx, ly, R) {
  circlesPath(ctx, C, 3.2);
  fill(ctx, pal.line);
  const body = rad(ctx, lx, ly, 3, R * 1.7, [[0, pal.light], [0.42, pal.mid], [1, pal.dark]], lx + R * 0.35, ly + R * 0.45);
  const sorted = [...C].sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of sorted) {
    circle(ctx, x, y, r + 1.4);
    fill(ctx, rgba(pal.dark, 0.95));
    circle(ctx, x, y, r);
    fill(ctx, body);
    ellipse(ctx, x - r * 0.22, y - r * 0.34, r * 0.6, r * 0.4);
    fill(ctx, rad(ctx, x - r * 0.22, y - r * 0.34, 0, r * 0.6, [rgba(pal.light, 0.75), rgba(pal.light, 0)]));
  }
  clipped(ctx, () => circlesPath(ctx, C), () => {
    const by = Math.max(...C.map((c) => c[1] + c[2]));
    ellipse(ctx, lx + R * 0.6, by, R * 1.3, R * 0.55);
    fill(ctx, rad(ctx, lx + R * 0.6, by, 0, R * 1.3, [rgba(pal.dark, 0.55), rgba(pal.dark, 0)]));
    // 잎 결 (작은 초승달)
    const r = rand(seed);
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 16; k++) {
      const [cx, cy, cr] = r.pick(C);
      const a = r() * Math.PI * 2, d = r() * cr * 0.8;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const up = y < ly + R * 0.4;
      ctx.strokeStyle = up ? rgba(pal.light, 0.7) : rgba(pal.dark, 0.6);
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  });
}

function trunk(ctx, x, yBot, yTop, w) {
  ctx.beginPath();
  ctx.moveTo(x - w * 0.9, yBot);
  ctx.quadraticCurveTo(x - w * 0.45, yBot - 8, x - w * 0.45, yTop);
  ctx.lineTo(x + w * 0.45, yTop);
  ctx.quadraticCurveTo(x + w * 0.45, yBot - 8, x + w * 0.9, yBot);
  ctx.quadraticCurveTo(x, yBot + 3, x - w * 0.9, yBot);
  fill(ctx, lin(ctx, x - w, 0, x + w, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
  stroke(ctx, WOOD.line, 2.4);
}

function roundTree(pal, seed, extra) {
  return (ctx) => {
    softSpot(ctx, 64, 131, 44, 12, '#0a2a10', 0.5);
    trunk(ctx, 60, 132, 92, 13);
    const C = [[60, 40, 30], [34, 60, 24], [86, 60, 24], [46, 82, 25], [76, 84, 25], [60, 64, 30]];
    canopy(ctx, C, pal, seed, 44, 30, 56);
    if (extra) extra(ctx, rand(seed + 7), C);
  };
}

function apples(ctx) {
  for (const [x, y] of [[40, 56], [74, 48], [66, 84], [32, 80], [86, 72], [54, 30]]) {
    circle(ctx, x, y + 1, 5.6);
    fill(ctx, '#6a0f1a');
    circle(ctx, x, y, 4.6);
    fill(ctx, rad(ctx, x - 1.5, y - 1.8, 0, 5, ['#ff8a8a', '#ee2f3c', '#a8141f']));
    circle(ctx, x - 1.6, y - 1.8, 1.3);
    fill(ctx, 'rgba(255,255,255,0.9)');
  }
}
function blossoms(ctx, r) {
  for (let k = 0; k < 14; k++) {
    const x = r.range(26, 94), y = r.range(22, 94);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 2);
      fill(ctx, '#ffffff');
    }
    circle(ctx, x, y, 1.2);
    fill(ctx, '#ffc93c');
  }
}

// 소나무 한 층 (아래가 물결 모양)
function tierPath(ctx, cx, top, bot, hw, n) {
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.quadraticCurveTo(cx + hw * 0.3, top + (bot - top) * 0.6, cx + hw, bot);
  const step = (2 * hw) / n;
  for (let i = 0; i < n; i++) {
    const x0 = cx + hw - i * step, x1 = x0 - step;
    ctx.quadraticCurveTo((x0 + x1) / 2, bot + 8, x1, bot);
  }
  ctx.quadraticCurveTo(cx - hw * 0.3, top + (bot - top) * 0.6, cx, top);
  ctx.closePath();
}
function pine(ctx) {
  const pal = PAL.pine;
  softSpot(ctx, 54, 142, 36, 10, '#0a2a10', 0.5);
  trunk(ctx, 50, 144, 116, 10);
  const tiers = [[60, 124, 46, 6], [34, 92, 37, 5], [10, 60, 27, 4]];
  for (const [top, bot, hw, n] of tiers) {
    tierPath(ctx, 50, top, bot, hw, n);
    stroke(ctx, pal.line, 6);
  }
  for (const [top, bot, hw, n] of tiers) {
    tierPath(ctx, 50, top, bot, hw, n);
    fill(ctx, lin(ctx, 50 - hw, top, 50 + hw, bot, [pal.light, pal.mid, pal.dark]));
    clipped(ctx, () => tierPath(ctx, 50, top, bot, hw, n), () => {
      ctx.fillStyle = lin(ctx, 0, bot - 14, 0, bot + 8, [rgba(pal.dark, 0), rgba(pal.dark, 0.75)]);
      ctx.fillRect(0, bot - 14, 100, 24);
      ctx.beginPath();
      ctx.moveTo(50 - 3, top + 6);
      ctx.quadraticCurveTo(50 - hw * 0.45, top + (bot - top) * 0.6, 50 - hw * 0.7, bot - 4);
      stroke(ctx, rgba(pal.light, 0.65), 3);
    });
    tierPath(ctx, 50, top, bot, hw, n);
    stroke(ctx, rgba(pal.line, 0.9), 1.6);
  }
  circle(ctx, 46, 20, 2.2);
  fill(ctx, 'rgba(255,255,255,0.85)');
}

function bush(pal, seed, dots) {
  return (ctx) => {
    softSpot(ctx, 42, 54, 36, 8, '#0a2a10', 0.45);
    const C = [[22, 38, 15], [58, 38, 15], [40, 26, 18], [38, 42, 17]];
    canopy(ctx, C, pal, seed, 26, 16, 34);
    if (dots) {
      const r = rand(seed + 3);
      for (let k = 0; k < 7; k++) {
        const x = r.range(14, 66), y = r.range(16, 48);
        circle(ctx, x, y + 0.8, 3.4);
        fill(ctx, dim(dots, 0.45));
        circle(ctx, x, y, 2.8);
        fill(ctx, rad(ctx, x - 1, y - 1, 0, 3, [lit(dots, 0.6), dots]));
      }
    }
  };
}

function rockShape(ctx, pts, base, moss, seed) {
  smoothClosed(ctx, pts);
  stroke(ctx, '#2a3050', 5);
  smoothClosed(ctx, pts);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  fill(ctx, lin(ctx, x0, y0, x1, y1, [lit(base, 0.5), base, dim(base, 0.35)]));
  clipped(ctx, () => smoothClosed(ctx, pts), () => {
    const cx = (x0 + x1) / 2;
    ellipse(ctx, cx - 4, y0 + (y1 - y0) * 0.25, (x1 - x0) * 0.42, (y1 - y0) * 0.3);
    fill(ctx, rgba(lit(base, 0.65), 0.7));
    ctx.fillStyle = lin(ctx, 0, y1 - 10, 0, y1, [rgba(dim(base, 0.5), 0), rgba(dim(base, 0.5), 0.6)]);
    ctx.fillRect(x0, y1 - 10, x1 - x0, 10);
    if (moss) {
      const r = rand(seed);
      for (let k = 0; k < 5; k++) {
        circle(ctx, r.range(x0 + 6, cx + 6), y0 + r.range(0, 8), r.range(4, 7));
        fill(ctx, k % 2 ? '#6fcf5a' : '#4fae44');
      }
    }
  });
  ctx.beginPath();
  ctx.moveTo(x0 + (x1 - x0) * 0.6, y0 + 10);
  ctx.lineTo(x0 + (x1 - x0) * 0.66, y0 + 18);
  ctx.lineTo(x0 + (x1 - x0) * 0.6, y0 + 24);
  stroke(ctx, rgba(dim(base, 0.5), 0.6), 1.5);
}
function rock(ctx) {
  softSpot(ctx, 36, 48, 34, 8, '#0a2a10', 0.45);
  rockShape(ctx, [[8, 46], [6, 30], [18, 14], [38, 8], [56, 14], [66, 30], [64, 46]], '#a8b0cc', true, 3);
  rockShape(ctx, [[58, 48], [58, 40], [64, 36], [72, 38], [74, 48]], '#98a0c0', false, 1);
}

function flowerHead(ctx, x, y, petal, r = 5) {
  for (let p = 0; p < 5; p++) {
    const a = -Math.PI / 2 + (p / 5) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * 0.75 + 1);
    fill(ctx, dim(petal, 0.45));
  }
  for (let p = 0; p < 5; p++) {
    const a = -Math.PI / 2 + (p / 5) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.9, py = y + Math.sin(a) * r * 0.9;
    circle(ctx, px, py, r * 0.75);
    fill(ctx, rad(ctx, px - 1, py - 1, 0, r, [lit(petal, 0.6), petal]));
  }
  circle(ctx, x, y, r * 0.45);
  fill(ctx, rad(ctx, x - 0.8, y - 0.8, 0, r * 0.5, ['#fff3a0', '#ffb020']));
}
function leaf(ctx, x, y, ang, len, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  fill(ctx, lin(ctx, 0, -4, 0, 4, [lit(col, 0.35), col, dim(col, 0.3)]));
  stroke(ctx, dim(col, 0.55), 1.2);
  ctx.restore();
}
function flowers(colors) {
  return (ctx) => {
    softSpot(ctx, 30, 52, 24, 5, '#0a2a10', 0.35);
    const st = [[16, 26], [30, 14], [44, 24]];
    st.forEach(([x, top], i) => {
      ctx.beginPath();
      ctx.moveTo(x + (i - 1) * 3, 52);
      ctx.quadraticCurveTo(x + (i - 1) * 6, (52 + top) / 2, x, top);
      stroke(ctx, '#2f7a32', 2.6);
    });
    leaf(ctx, 26, 48, -2.5, 16, '#4cb04a');
    leaf(ctx, 34, 48, -0.6, 16, '#4cb04a');
    leaf(ctx, 22, 40, -2.9, 11, '#5cc456');
    st.forEach(([x, top], i) => flowerHead(ctx, x, top, colors[i], i === 1 ? 6.4 : 5.4));
  };
}

function mushroom(ctx, x, base, s) {
  ellipse(ctx, x + 2, base, 10 * s, 3 * s);
  fill(ctx, 'rgba(10,40,10,0.35)');
  rrect(ctx, x - 5 * s, base - 16 * s, 10 * s, 16 * s, 4 * s);
  fill(ctx, lin(ctx, x - 5 * s, 0, x + 5 * s, 0, ['#fffaf0', '#f0e2c8', '#c8b090']));
  stroke(ctx, '#6a4a3a', 1.6);
  ctx.beginPath();
  ctx.moveTo(x - 15 * s, base - 14 * s);
  ctx.bezierCurveTo(x - 15 * s, base - 34 * s, x + 15 * s, base - 34 * s, x + 15 * s, base - 14 * s);
  ctx.quadraticCurveTo(x, base - 10 * s, x - 15 * s, base - 14 * s);
  fill(ctx, rad(ctx, x - 5 * s, base - 26 * s, 0, 20 * s, ['#ff9a8a', '#f2363e', '#a8121e']));
  stroke(ctx, '#5a0a12', 2);
  for (const [dx, dy, r] of [[-7, -22, 3], [3, -27, 3.6], [9, -18, 2.4], [-1, -17, 2]]) {
    circle(ctx, x + dx * s, base + dy * s, r * s);
    fill(ctx, '#ffffff');
  }
}
function mushrooms(ctx) {
  mushroom(ctx, 22, 48, 1.15);
  mushroom(ctx, 44, 50, 0.75);
}

function stump(ctx) {
  softSpot(ctx, 34, 48, 32, 8, '#0a2a10', 0.45);
  ctx.beginPath();
  ctx.moveTo(10, 24);
  ctx.lineTo(10, 42);
  ctx.quadraticCurveTo(4, 50, 12, 48);
  ctx.quadraticCurveTo(32, 54, 52, 48);
  ctx.quadraticCurveTo(62, 50, 56, 42);
  ctx.lineTo(56, 24);
  fill(ctx, lin(ctx, 8, 0, 58, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
  stroke(ctx, WOOD.line, 2.4);
  for (const x of [20, 30, 42, 50]) {
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 1, 46);
    stroke(ctx, rgba(WOOD.dark, 0.7), 1.4);
  }
  ellipse(ctx, 33, 24, 23, 9);
  fill(ctx, '#f0c48a');
  stroke(ctx, WOOD.line, 2.4);
  for (const r of [16, 10, 4]) {
    ellipse(ctx, 33, 24, r, r * 0.4);
    stroke(ctx, '#c4874a', 1.3);
  }
  ellipse(ctx, 18, 22, 6, 3);
  fill(ctx, '#5cc04a');
}

function fence(ctx) {
  ellipse(ctx, 46, 45, 44, 5);
  fill(ctx, 'rgba(10,40,10,0.3)');
  for (const y of [20, 32]) {
    rrect(ctx, 6, y, 80, 7, 3);
    fill(ctx, lin(ctx, 0, y, 0, y + 7, [WOOD.light, WOOD.mid]));
    stroke(ctx, WOOD.line, 1.8);
  }
  for (const x of [10, 46, 82]) {
    ctx.beginPath();
    ctx.moveTo(x - 5, 44);
    ctx.lineTo(x - 5, 12);
    ctx.lineTo(x, 6);
    ctx.lineTo(x + 5, 12);
    ctx.lineTo(x + 5, 44);
    ctx.closePath();
    fill(ctx, lin(ctx, x - 5, 0, x + 5, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
    stroke(ctx, WOOD.line, 1.8);
  }
}

function lamp(ctx) {
  circle(ctx, 22, 30, 22);
  fill(ctx, rad(ctx, 22, 30, 0, 22, [rgba('#fff0a0', 0.65), rgba('#ffd060', 0.25), rgba('#ffd060', 0)]));
  softSpot(ctx, 22, 96, 14, 4, '#0a2a10', 0.45);
  rrect(ctx, 14, 88, 16, 9, 3);
  fill(ctx, '#3a3f5e');
  rrect(ctx, 18, 40, 8, 52, 3);
  fill(ctx, lin(ctx, 18, 0, 26, 0, ['#6a7090', '#3a3f5e', '#22263c']));
  stroke(ctx, '#151a2c', 1.6);
  ctx.beginPath();
  ctx.moveTo(12, 18);
  ctx.lineTo(32, 18);
  ctx.lineTo(28, 40);
  ctx.lineTo(16, 40);
  ctx.closePath();
  fill(ctx, rad(ctx, 22, 28, 0, 14, ['#fffbe0', '#ffe070', '#ffaa30']));
  stroke(ctx, '#22263c', 2.2);
  ctx.beginPath();
  ctx.moveTo(22, 18);
  ctx.lineTo(22, 40);
  stroke(ctx, '#22263c', 1.4);
  ctx.beginPath();
  ctx.moveTo(8, 19);
  ctx.lineTo(22, 8);
  ctx.lineTo(36, 19);
  ctx.closePath();
  fill(ctx, lin(ctx, 0, 8, 0, 19, ['#6a7090', '#2a2f48']));
  stroke(ctx, '#151a2c', 1.8);
  circle(ctx, 22, 7, 2.6);
  fill(ctx, '#6a7090');
}

// ---------- 집 · 풍차 · 우물 ----------

function house(ctx) {
  softSpot(ctx, 88, 150, 74, 14, '#0a2a10', 0.5);
  rrect(ctx, 26, 80, 120, 68, 4);
  fill(ctx, lin(ctx, 26, 0, 146, 0, ['#fff8e6', '#f6e4c0', '#d8bf96']));
  stroke(ctx, '#4a2414', 3);
  ctx.fillStyle = '#7a4a26';
  for (const x of [28, 84, 142]) ctx.fillRect(x - 2.5, 82, 5, 64);
  ctx.fillRect(28, 112, 116, 4);
  // 문
  ctx.beginPath();
  ctx.moveTo(72, 148);
  ctx.lineTo(72, 112);
  ctx.arc(84, 112, 12, Math.PI, 0);
  ctx.lineTo(96, 148);
  ctx.closePath();
  fill(ctx, lin(ctx, 72, 0, 96, 0, ['#c88448', '#9a5a2a', '#6e3c18']));
  stroke(ctx, '#3a1a0a', 2.4);
  for (const x of [80, 88]) {
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x, 146);
    stroke(ctx, 'rgba(60,30,10,0.5)', 1.2);
  }
  circle(ctx, 91, 130, 1.8);
  fill(ctx, '#ffd23f');
  // 창문 + 꽃 상자
  for (const x of [38, 108]) {
    rrect(ctx, x, 94, 26, 24, 4);
    fill(ctx, '#4a2414');
    rrect(ctx, x + 3, 97, 20, 18, 3);
    fill(ctx, lin(ctx, 0, 97, 0, 115, ['#d8f6ff', '#7fd2f6', '#3a9ad8']));
    ctx.fillStyle = '#4a2414';
    ctx.fillRect(x + 12, 97, 2.5, 18);
    ctx.fillRect(x + 3, 105, 20, 2.5);
    ctx.beginPath();
    ctx.moveTo(x + 6, 112);
    ctx.lineTo(x + 11, 100);
    stroke(ctx, 'rgba(255,255,255,0.7)', 2);
    rrect(ctx, x - 3, 118, 32, 8, 3);
    fill(ctx, '#9a5a2a');
    stroke(ctx, '#4a2414', 1.6);
    for (let k = 0; k < 5; k++) {
      circle(ctx, x + 1 + k * 6, 117, 3.2);
      fill(ctx, k % 2 ? '#ff6aa8' : '#ffe060');
    }
  }
  // 굴뚝
  rrect(ctx, 112, 14, 18, 40, 3);
  fill(ctx, lin(ctx, 112, 0, 130, 0, ['#c8ccdc', '#9aa0b8', '#6a708a']));
  stroke(ctx, '#2a2f48', 2.2);
  rrect(ctx, 108, 10, 26, 8, 3);
  fill(ctx, '#6a708a');
  stroke(ctx, '#2a2f48', 2);
  // 지붕
  const roof = () => {
    ctx.beginPath();
    ctx.moveTo(12, 86);
    ctx.lineTo(40, 26);
    ctx.quadraticCurveTo(86, 18, 132, 26);
    ctx.lineTo(160, 86);
    ctx.quadraticCurveTo(86, 92, 12, 86);
    ctx.closePath();
  };
  roof();
  fill(ctx, lin(ctx, 0, 22, 0, 90, ['#ff9a7a', '#f2554a', '#b8302c']));
  clipped(ctx, roof, () => {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(120,20,20,0.45)';
    for (let row = 0, y = 32; y < 92; y += 9, row++) {
      for (let x = (row % 2) * 7; x < 172; x += 14) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0.05 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.fillStyle = lin(ctx, 0, 22, 0, 40, ['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']);
    ctx.fillRect(0, 20, 172, 20);
  });
  roof();
  stroke(ctx, '#5a1414', 3);
  circle(ctx, 86, 52, 11);
  fill(ctx, '#5a1414');
  circle(ctx, 86, 52, 8);
  fill(ctx, lin(ctx, 0, 44, 0, 60, ['#fff6c0', '#ffc850']));
  ctx.fillStyle = '#5a1414';
  ctx.fillRect(85, 44, 2, 16);
  ctx.fillRect(78, 51, 16, 2);
  rrect(ctx, 10, 82, 152, 8, 4);
  fill(ctx, '#8a2a22');
  stroke(ctx, '#4a1010', 2);
}

function windmill(ctx) {
  softSpot(ctx, 68, 182, 56, 12, '#0a2a10', 0.5);
  const tower = () => {
    ctx.beginPath();
    ctx.moveTo(28, 182);
    ctx.lineTo(44, 70);
    ctx.lineTo(86, 70);
    ctx.lineTo(102, 182);
    ctx.quadraticCurveTo(65, 188, 28, 182);
    ctx.closePath();
  };
  tower();
  fill(ctx, lin(ctx, 28, 0, 102, 0, ['#fffaf0', '#f0e0c0', '#c8b08a']));
  clipped(ctx, tower, () => {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(140,110,70,0.45)';
    for (let y = 84, row = 0; y < 184; y += 12, row++) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(130, y);
      ctx.stroke();
      for (let x = 30 + (row % 2) * 9; x < 104; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
    }
  });
  tower();
  stroke(ctx, '#4a3018', 3);
  ctx.beginPath();
  ctx.moveTo(56, 183);
  ctx.lineTo(56, 158);
  ctx.arc(65, 158, 9, Math.PI, 0);
  ctx.lineTo(74, 183);
  fill(ctx, lin(ctx, 56, 0, 74, 0, ['#c88448', '#7a4420']));
  stroke(ctx, '#3a1a0a', 2.2);
  for (const [x, y] of [[65, 110], [54, 134], [77, 134]]) {
    rrect(ctx, x - 6, y - 8, 12, 15, 5);
    fill(ctx, '#4a3018');
    rrect(ctx, x - 4, y - 6, 8, 11, 4);
    fill(ctx, lin(ctx, 0, y - 6, 0, y + 5, ['#fff2b0', '#ffb848']));
  }
  ctx.beginPath();
  ctx.moveTo(36, 76);
  ctx.quadraticCurveTo(38, 34, 65, 28);
  ctx.quadraticCurveTo(92, 34, 94, 76);
  ctx.quadraticCurveTo(65, 82, 36, 76);
  fill(ctx, lin(ctx, 36, 28, 94, 80, ['#ff9a7a', '#e0463e', '#9a2420']));
  stroke(ctx, '#4a1010', 3);
  ctx.beginPath();
  ctx.moveTo(48, 50);
  ctx.quadraticCurveTo(52, 38, 64, 34);
  stroke(ctx, 'rgba(255,255,255,0.5)', 3);
  circle(ctx, 65, 26, 4);
  fill(ctx, '#ffc93c');
  stroke(ctx, '#6a4a00', 1.5);
}
function millBlades(ctx) {
  const c = 90;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((k * Math.PI) / 2);
    rrect(ctx, -2.5, -84, 5, 84, 2);
    fill(ctx, '#6e4220');
    stroke(ctx, '#3a1a0a', 1.5);
    rrect(ctx, 3, -82, 22, 64, 3);
    fill(ctx, lin(ctx, 3, 0, 25, 0, ['#fffaf0', '#f0e2c8']));
    stroke(ctx, '#5a3418', 2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#8a6a48';
    for (let y = -72; y < -18; y += 11) {
      ctx.beginPath();
      ctx.moveTo(3, y);
      ctx.lineTo(25, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(14, -82);
    ctx.lineTo(14, -18);
    ctx.stroke();
    ctx.restore();
  }
  circle(ctx, c, c, 10);
  fill(ctx, rad(ctx, c - 3, c - 3, 0, 10, ['#d79a5c', '#6e4220']));
  stroke(ctx, '#3a1a0a', 2);
}

function well(ctx) {
  softSpot(ctx, 46, 102, 42, 9, '#0a2a10', 0.5);
  for (const x of [16, 76]) {
    rrect(ctx, x - 3.5, 22, 7, 50, 2);
    fill(ctx, lin(ctx, x - 3, 0, x + 3, 0, [WOOD.light, WOOD.dark]));
    stroke(ctx, WOOD.line, 1.6);
  }
  ctx.beginPath();
  ctx.moveTo(16, 34);
  ctx.lineTo(76, 34);
  stroke(ctx, WOOD.dark, 3.5);
  ctx.beginPath();
  ctx.moveTo(46, 34);
  ctx.lineTo(46, 50);
  stroke(ctx, '#e8d3a0', 1.6);
  rrect(ctx, 40, 48, 12, 11, 2);
  fill(ctx, lin(ctx, 40, 0, 52, 0, ['#b8bcd0', '#6a708a']));
  stroke(ctx, '#2a2f48', 1.5);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(10, 70);
    ctx.lineTo(10, 94);
    ctx.ellipse(46, 94, 36, 10, 0, Math.PI, 0, true);
    ctx.lineTo(82, 70);
    ctx.closePath();
  };
  body();
  fill(ctx, lin(ctx, 10, 0, 82, 0, ['#d8dcec', '#a8aec8', '#6e7494']));
  clipped(ctx, body, () => {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(40,46,80,0.45)';
    for (let y = 78, row = 0; y < 106; y += 9, row++) {
      ctx.beginPath();
      ctx.ellipse(46, y, 36, 10, 0, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
      for (let x = 16 + (row % 2) * 8; x < 82; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      }
    }
  });
  body();
  stroke(ctx, '#2a2f48', 2.6);
  ellipse(ctx, 46, 70, 36, 11);
  fill(ctx, '#e8ecf8');
  stroke(ctx, '#2a2f48', 2.6);
  ellipse(ctx, 46, 71, 27, 7);
  fill(ctx, lin(ctx, 0, 64, 0, 78, ['#1a3a6a', '#3a8ad0']));
  ctx.beginPath();
  ctx.moveTo(4, 30);
  ctx.lineTo(46, 6);
  ctx.lineTo(88, 30);
  ctx.quadraticCurveTo(46, 34, 4, 30);
  fill(ctx, lin(ctx, 0, 6, 0, 32, ['#ff9a7a', '#c8382e']));
  stroke(ctx, '#4a1010', 2.6);
}

function reeds(ctx) {
  softSpot(ctx, 26, 64, 20, 5, '#0a2a10', 0.35);
  const st = [[14, 22, -0.2], [24, 10, 0.05], [34, 18, 0.2], [42, 30, 0.35]];
  for (const [x, top, lean] of st) {
    ctx.beginPath();
    ctx.moveTo(26 + (x - 26) * 0.3, 64);
    ctx.quadraticCurveTo(x, (64 + top) / 2, x + lean * 10, top);
    stroke(ctx, '#2f7a32', 2.2);
  }
  leaf(ctx, 24, 62, -2.2, 22, '#4cb04a');
  leaf(ctx, 28, 62, -0.9, 22, '#5cc456');
  for (const [x, top, lean] of st.slice(0, 3)) {
    rrect(ctx, x + lean * 10 - 3.2, top, 6.4, 16, 3.2);
    fill(ctx, lin(ctx, x - 3, 0, x + 3, 0, ['#c88448', '#7a4420']));
    stroke(ctx, '#3a1a0a', 1.2);
  }
}

// ---------- 바다 ----------

// 끝으로 갈수록 처지는 야자 잎
function frondPath(ctx, bx, by, L, R) {
  ctx.beginPath();
  ctx.moveTo(bx, by);
  for (const p of L) ctx.lineTo(p[0], p[1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
}
function frond(ctx, bx, by, ang, len, droop, wid, pal) {
  const tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len + droop;
  const cx = bx + Math.cos(ang) * len * 0.5, cy = by + Math.sin(ang) * len * 0.5 - len * 0.22;
  const P = (t) => [(1 - t) ** 2 * bx + 2 * (1 - t) * t * cx + t * t * tx, (1 - t) ** 2 * by + 2 * (1 - t) * t * cy + t * t * ty];
  const D = (t) => [2 * (1 - t) * (cx - bx) + 2 * t * (tx - cx), 2 * (1 - t) * (cy - by) + 2 * t * (ty - cy)];
  const L = [], R = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, [px, py] = P(t), [dx, dy] = D(t);
    const m = Math.hypot(dx, dy) || 1;
    const nx = -dy / m, ny = dx / m;
    const w = wid * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7 * (0.5 + 0.5 * Math.abs(Math.cos(t * Math.PI * 7)));
    L.push([px + nx * w, py + ny * w]);
    R.push([px - nx * w * 0.8, py - ny * w * 0.8]);
  }
  frondPath(ctx, bx, by, L, R);
  stroke(ctx, pal.line, 3);
  frondPath(ctx, bx, by, L, R);
  fill(ctx, lin(ctx, bx, by - 10, tx, ty + 10, [pal.light, pal.mid, pal.dark]));
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(cx, cy, tx, ty);
  stroke(ctx, rgba(pal.dark, 0.9), 1.6);
}
function palm(ctx) {
  softSpot(ctx, 70, 162, 46, 11, '#4a3010', 0.4);
  const seg = 9;
  for (let k = 0; k < seg; k++) {
    const t = k / (seg - 1);
    const x = 62 + Math.sin(t * 1.6) * 20, y = 160 - t * 100;
    const w = 11 - t * 3;
    ellipse(ctx, x, y, w + 2, 8);
    fill(ctx, '#4a2a10');
    ellipse(ctx, x, y - 1, w, 6.5);
    fill(ctx, lin(ctx, x - w, 0, x + w, 0, ['#e0a868', '#a86a38', '#6e4220']));
  }
  const cx = 62 + Math.sin(1.6) * 20, cy = 58;
  const pal = PAL.palm;
  for (const [a, l, d] of [[-2.5, 52, 6], [-0.6, 52, 6], [-1.6, 40, -4]]) frond(ctx, cx, cy, a, l, d, 10, pal);
  for (const [x, y] of [[cx - 6, cy + 6], [cx + 5, cy + 7], [cx - 1, cy + 1]]) {
    circle(ctx, x, y, 6.5);
    fill(ctx, '#3a200e');
    circle(ctx, x, y, 5.5);
    fill(ctx, rad(ctx, x - 2, y - 2, 0, 6, ['#a86a38', '#5a3418']));
  }
  for (const [a, l, d] of [[-3.1, 60, 26], [0.1, 60, 26], [-2.2, 56, 30], [-0.9, 56, 30], [1.4, 34, 22]]) frond(ctx, cx, cy, a, l, d, 11, pal);
}

function seaRock(ctx) {
  ellipse(ctx, 46, 48, 44, 11);
  fill(ctx, 'rgba(255,255,255,0.35)');
  ellipse(ctx, 46, 48, 38, 8);
  stroke(ctx, 'rgba(255,255,255,0.9)', 3);
  rockShape(ctx, [[12, 48], [12, 32], [26, 14], [46, 8], [64, 16], [76, 32], [78, 48]], '#8a96bc', false, 5);
  rockShape(ctx, [[68, 50], [70, 40], [78, 36], [86, 42], [86, 50]], '#7a86ac', false, 2);
  ctx.beginPath();
  ctx.ellipse(46, 50, 36, 6, 0, 0.1, Math.PI - 0.1);
  stroke(ctx, 'rgba(255,255,255,0.95)', 3);
}

function boat(ctx) {
  ellipse(ctx, 50, 88, 44, 9);
  fill(ctx, 'rgba(10,40,90,0.3)');
  ctx.beginPath();
  ctx.ellipse(50, 90, 40, 6, 0, 0.05, Math.PI - 0.05);
  stroke(ctx, 'rgba(255,255,255,0.85)', 2.5);
  ctx.beginPath();
  ctx.moveTo(8, 66);
  ctx.lineTo(92, 66);
  ctx.quadraticCurveTo(84, 88, 70, 88);
  ctx.lineTo(30, 88);
  ctx.quadraticCurveTo(16, 88, 8, 66);
  fill(ctx, lin(ctx, 0, 66, 0, 88, ['#d79a5c', '#a86a38', '#6e4220']));
  stroke(ctx, WOOD.line, 2.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(12, 70, 76, 4);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(14, 74, 72, 3);
  rrect(ctx, 47, 10, 5, 58, 2);
  fill(ctx, WOOD.dark);
  ctx.beginPath();
  ctx.moveTo(53, 12);
  ctx.quadraticCurveTo(74, 34, 86, 60);
  ctx.lineTo(53, 60);
  ctx.closePath();
  fill(ctx, lin(ctx, 53, 0, 86, 0, ['#ffffff', '#efe6d4']));
  stroke(ctx, '#5a4a3a', 2);
  ctx.beginPath();
  ctx.moveTo(46, 18);
  ctx.quadraticCurveTo(30, 38, 18, 60);
  ctx.lineTo(46, 60);
  ctx.closePath();
  fill(ctx, lin(ctx, 18, 0, 46, 0, ['#ffd860', '#ffb030']));
  stroke(ctx, '#7a4a00', 2);
  ctx.beginPath();
  ctx.moveTo(52, 10);
  ctx.lineTo(66, 14);
  ctx.lineTo(52, 18);
  fill(ctx, '#ff4d6a');
}

function lighthouse(ctx) {
  ellipse(ctx, 56, 200, 54, 12);
  fill(ctx, 'rgba(255,255,255,0.5)');
  rockShape(ctx, [[8, 202], [10, 182], [30, 168], [56, 164], [84, 170], [102, 186], [102, 202]], '#8a96bc', false, 8);
  const tower = () => {
    ctx.beginPath();
    ctx.moveTo(32, 178);
    ctx.lineTo(40, 66);
    ctx.lineTo(72, 66);
    ctx.lineTo(80, 178);
    ctx.quadraticCurveTo(56, 184, 32, 178);
    ctx.closePath();
  };
  tower();
  fill(ctx, lin(ctx, 32, 0, 80, 0, ['#ffffff', '#eef0f8', '#b8bed4']));
  clipped(ctx, tower, () => {
    for (const y of [150, 110]) {
      ctx.fillStyle = lin(ctx, 30, 0, 82, 0, ['#ff8a7a', '#ee3a3a', '#a8181e']);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(56, y + 5, 112, y);
      ctx.lineTo(112, y - 20);
      ctx.quadraticCurveTo(56, y - 15, 0, y - 20);
      ctx.fill();
    }
  });
  tower();
  stroke(ctx, '#2a2f48', 3);
  rrect(ctx, 50, 158, 12, 20, 5);
  fill(ctx, '#4a3018');
  rrect(ctx, 51, 116, 10, 12, 4);
  fill(ctx, '#2a3a6a');
  rrect(ctx, 30, 58, 52, 9, 3);
  fill(ctx, '#3a3f5e');
  stroke(ctx, '#151a2c', 2);
  rrect(ctx, 42, 34, 28, 24, 3);
  fill(ctx, lin(ctx, 0, 34, 0, 58, ['#fffbe0', '#ffd860']));
  stroke(ctx, '#2a2f48', 2.4);
  ctx.beginPath();
  ctx.moveTo(56, 34);
  ctx.lineTo(56, 58);
  stroke(ctx, '#2a2f48', 1.6);
  ctx.beginPath();
  ctx.moveTo(36, 36);
  ctx.lineTo(56, 14);
  ctx.lineTo(76, 36);
  ctx.closePath();
  fill(ctx, lin(ctx, 36, 0, 76, 0, ['#ff8a7a', '#c8282c']));
  stroke(ctx, '#4a1010', 2.4);
  circle(ctx, 56, 12, 4);
  fill(ctx, '#ffc93c');
  stroke(ctx, '#6a4a00', 1.4);
}

function starfish(ctx) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 14;
    pts.push([16 + Math.cos(a) * r, 16 + Math.sin(a) * r]);
  }
  smoothClosed(ctx, pts);
  stroke(ctx, '#8a2a08', 3);
  smoothClosed(ctx, pts);
  fill(ctx, rad(ctx, 13, 12, 0, 16, ['#ffd08a', '#ff8a30', '#d8501a']));
  for (const [x, y] of [[16, 9], [11, 15], [21, 15], [13, 21], [19, 21], [16, 16]]) {
    circle(ctx, x, y, 1.2);
    fill(ctx, '#fff0c0');
  }
}
function shell(ctx) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(16, 28);
    ctx.bezierCurveTo(-2, 22, 2, 2, 16, 2);
    ctx.bezierCurveTo(30, 2, 34, 22, 16, 28);
  };
  p();
  stroke(ctx, '#8a3a5a', 3);
  p();
  fill(ctx, rad(ctx, 12, 8, 0, 22, ['#fff0f6', '#ffb4cc', '#e07aa0']));
  for (const a of [-0.55, -0.27, 0, 0.27, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(16, 27);
    ctx.lineTo(16 + Math.sin(a) * 15, 27 - Math.cos(a) * 22);
    stroke(ctx, 'rgba(200,90,130,0.6)', 1.3);
  }
}

function wave(ctx) {
  ctx.beginPath();
  ctx.moveTo(6, 16);
  ctx.quadraticCurveTo(16, 6, 26, 14);
  ctx.quadraticCurveTo(34, 20, 42, 12);
  stroke(ctx, 'rgba(255,255,255,0.9)', 3.2);
  ctx.beginPath();
  ctx.moveTo(30, 22);
  ctx.quadraticCurveTo(40, 15, 52, 20);
  stroke(ctx, 'rgba(255,255,255,0.55)', 2.4);
}

// ---------- 하늘 · 작은 것 ----------

const CLOUD = [[46, 74, 30], [80, 56, 38], [120, 52, 34], [152, 70, 28], [100, 80, 34], [64, 84, 24], [136, 86, 22]];
function cloud(ctx) {
  circlesPath(ctx, CLOUD, 3);
  fill(ctx, rgba('#9aa8e0', 0.55));
  const g = lin(ctx, 0, 20, 0, 110, ['#ffffff', '#ffffff', '#dfe6ff']);
  for (const [x, y, r] of [...CLOUD].sort((a, b) => a[1] - b[1])) {
    circle(ctx, x, y, r + 1);
    fill(ctx, rgba('#c8d2f6', 0.9));
    circle(ctx, x, y, r);
    fill(ctx, g);
  }
  for (const [x, y, r] of CLOUD) {
    ellipse(ctx, x - r * 0.2, y - r * 0.35, r * 0.55, r * 0.35);
    fill(ctx, 'rgba(255,255,255,0.9)');
  }
}
function cloudShadow(ctx) {
  circlesPath(ctx, CLOUD);
  fill(ctx, 'rgba(20,40,60,1)');
}

function gullWing(ctx, d) {
  ctx.beginPath();
  ctx.moveTo(22, 12);
  ctx.quadraticCurveTo(22 + d * 8, 2, 22 + d * 20, 6);
  ctx.quadraticCurveTo(22 + d * 10, 8, 22, 15);
  ctx.closePath();
}
function gull(ctx) {
  for (const d of [-1, 1]) {
    gullWing(ctx, d);
    fill(ctx, lin(ctx, 22, 0, 22 + d * 20, 0, ['#ffffff', '#e8ecf8', '#8a90a8']));
    stroke(ctx, '#3a3f5e', 1.4);
  }
  ellipse(ctx, 22, 13, 4, 3);
  fill(ctx, '#ffffff');
  stroke(ctx, '#3a3f5e', 1.2);
  circle(ctx, 22, 16, 1.4);
  fill(ctx, '#ffb020');
}
function gullShadow(ctx) {
  for (const d of [-1, 1]) {
    gullWing(ctx, d);
    fill(ctx, 'rgba(10,40,80,1)');
  }
}

function butterfly(c1, c2) {
  return (ctx) => {
    for (const d of [-1, 1]) {
      ellipse(ctx, 14 + d * 6.5, 8, 6.5, 5.5, d * 0.5);
      fill(ctx, rad(ctx, 14 + d * 6, 7, 0, 7, [lit(c1, 0.5), c1, c2]));
      stroke(ctx, dim(c2, 0.5), 1.2);
      ellipse(ctx, 14 + d * 5, 15, 4.5, 4, -d * 0.4);
      fill(ctx, rad(ctx, 14 + d * 5, 15, 0, 5, [lit(c1, 0.3), c2]));
      stroke(ctx, dim(c2, 0.5), 1.2);
      circle(ctx, 14 + d * 7, 7, 1.6);
      fill(ctx, '#ffffff');
    }
    rrect(ctx, 12.8, 4, 2.4, 14, 1.2);
    fill(ctx, '#2a2030');
  };
}

function sparkle(ctx) {
  circle(ctx, 12, 12, 12);
  fill(ctx, rad(ctx, 12, 12, 0, 12, ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0)']));
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.quadraticCurveTo(13, 11, 23, 12);
  ctx.quadraticCurveTo(13, 13, 12, 23);
  ctx.quadraticCurveTo(11, 13, 1, 12);
  ctx.quadraticCurveTo(11, 11, 12, 1);
  fill(ctx, '#ffffff');
}
function smoke(ctx) {
  circle(ctx, 20, 20, 19);
  fill(ctx, rad(ctx, 16, 15, 0, 20, ['rgba(255,255,255,0.95)', 'rgba(236,240,255,0.7)', 'rgba(220,226,250,0)']));
}
function glow(ctx) {
  circle(ctx, 60, 60, 60);
  fill(ctx, rad(ctx, 60, 60, 0, 60, ['rgba(255,255,220,0.9)', 'rgba(255,240,150,0.45)', 'rgba(255,220,100,0)']));
}

function sign(ctx) {
  softSpot(ctx, 105, 114, 70, 8, '#0a2a10', 0.45);
  for (const x of [44, 166]) {
    rrect(ctx, x - 5, 56, 10, 58, 3);
    fill(ctx, lin(ctx, x - 5, 0, x + 5, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
    stroke(ctx, WOOD.line, 2);
  }
  rrect(ctx, 6, 10, 198, 58, 12);
  fill(ctx, WOOD.line);
  rrect(ctx, 9, 13, 192, 52, 10);
  fill(ctx, lin(ctx, 0, 13, 0, 65, ['#e6aa6a', '#c4874a', '#9a6438']));
  clipped(ctx, () => rrect(ctx, 9, 13, 192, 52, 10), () => {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(110,60,20,0.35)';
    for (const y of [24, 38, 52]) {
      ctx.beginPath();
      ctx.moveTo(9, y);
      ctx.bezierCurveTo(60, y - 3, 140, y + 3, 201, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(9, 13, 192, 9);
  });
  for (const x of [20, 190]) {
    circle(ctx, x, 39, 3.4);
    fill(ctx, '#5a3418');
    circle(ctx, x - 0.8, 38.2, 1.2);
    fill(ctx, '#e6aa6a');
  }
}

// ---------- 레벨 버튼 ----------

function pedestal(ctx) {
  ellipse(ctx, 60, 34, 52, 18);
  fill(ctx, 'rgba(10,30,20,0.35)');
  ellipse(ctx, 60, 30, 48, 17);
  fill(ctx, lin(ctx, 0, 14, 0, 47, ['#8a8fae', '#5a5f80']));
  stroke(ctx, '#2a2f48', 2.4);
  ellipse(ctx, 60, 25, 48, 15);
  fill(ctx, lin(ctx, 12, 10, 108, 40, ['#f0f2fc', '#c8cce0', '#a0a6c4']));
  stroke(ctx, '#2a2f48', 2.4);
  ellipse(ctx, 60, 25, 38, 11);
  stroke(ctx, 'rgba(255,255,255,0.6)', 1.6);
}

export function makeNodeTex(scene, fillC, ringC) {
  const key = `nd_${fillC.slice(1)}_${ringC.slice(1)}`;
  canvasTex(scene, key, 96, 96, (ctx) => {
    const cx = 48, cy = 46, R = 34;
    circle(ctx, cx, cy + 2.5, R + 6);
    fill(ctx, '#151a3c');
    circle(ctx, cx, cy, R + 4);
    fill(ctx, lin(ctx, 0, cy - R, 0, cy + R, [lit(ringC, 0.4), ringC, dim(ringC, 0.3)]));
    circle(ctx, cx, cy, R - 0.5);
    fill(ctx, dim(fillC, 0.55));
    circle(ctx, cx, cy - 1.2, R - 2.5);
    fill(ctx, rad(ctx, cx - R * 0.32, cy - R * 0.45, 1, R * 1.45, [[0, lit(fillC, 0.6)], [0.45, fillC], [1, dim(fillC, 0.32)]], cx, cy));
    ellipse(ctx, cx, cy + R * 0.58, R * 0.55, R * 0.18);
    fill(ctx, rgba(lit(fillC, 0.5), 0.45));
    ellipse(ctx, cx - R * 0.06, cy - R * 0.48, R * 0.66, R * 0.32);
    fill(ctx, lin(ctx, 0, cy - R * 0.8, 0, cy - R * 0.16, ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.05)']));
    circle(ctx, cx - R * 0.5, cy - R * 0.36, 3.2);
    fill(ctx, 'rgba(255,255,255,0.95)');
  });
  return key;
}


// ---------- 사막 (41~60) ----------
const CACT = { line: '#1d4a22', light: '#c2f08e', mid: '#5cbf5a', dark: '#2a8240' };
// 둥근 막대들을 하나로 붙여 그린 선인장 몸. parts: [x, y, w, h]
function cactusBody(ctx, parts) {
  for (const [x, y, w, h] of parts) {
    rrect(ctx, x - 2.6, y - 2.6, w + 5.2, h + 5.2, Math.min(w, h) / 2 + 2.6);
    fill(ctx, CACT.line);
  }
  for (const [x, y, w, h] of parts) {
    rrect(ctx, x, y, w, h, Math.min(w, h) / 2);
    fill(ctx, h >= w ? lin(ctx, x, 0, x + w, 0, [CACT.light, CACT.mid, CACT.dark]) : lin(ctx, 0, y, 0, y + h, [CACT.light, CACT.mid, CACT.dark]));
  }
  for (const [x, y, w, h] of parts) {
    if (h < w) continue;
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(CACT.dark, 0.6);
    for (const f of [0.34, 0.68]) {
      ctx.beginPath();
      ctx.moveTo(x + w * f, y + w * 0.45);
      ctx.lineTo(x + w * f, y + h - 4);
      ctx.stroke();
    }
    rrect(ctx, x + w * 0.14, y + w * 0.3, w * 0.18, h * 0.55, w * 0.09);
    fill(ctx, 'rgba(255,255,255,0.4)');
    // 가시
    ctx.fillStyle = '#fff6d8';
    for (let yy = y + 8; yy < y + h - 6; yy += 9) {
      ctx.fillRect(x - 1.5, yy, 2.4, 1.2);
      ctx.fillRect(x + w - 1, yy + 4, 2.4, 1.2);
    }
  }
}
function cactus(ctx) {
  softSpot(ctx, 37, 106, 30, 7, '#7a4a14', 0.45);
  cactusBody(ctx, [[28, 22, 18, 86], [12, 62, 22, 12], [10, 38, 13, 34], [40, 52, 22, 12], [49, 26, 13, 36]]);
  flowerHead(ctx, 37, 22, '#ff7ab0', 5);
}
function cactusRound(ctx) {
  softSpot(ctx, 30, 50, 26, 6, '#7a4a14', 0.45);
  for (const [x, y, rx, ry] of [[22, 34, 17, 16], [44, 40, 11, 10]]) {
    ellipse(ctx, x, y, rx + 2.6, ry + 2.6);
    fill(ctx, CACT.line);
    ellipse(ctx, x, y, rx, ry);
    fill(ctx, rad(ctx, x - rx * 0.35, y - ry * 0.45, 0, rx * 1.3, [CACT.light, CACT.mid, CACT.dark]));
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(CACT.dark, 0.6);
    // 세로 골 (가운데 한 줄 + 양옆 반달)
    ctx.beginPath();
    ctx.moveTo(x, y - ry + 2);
    ctx.lineTo(x, y + ry - 2);
    ctx.stroke();
    for (const left of [true, false]) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 0.55, ry - 1.5, 0, -Math.PI / 2, Math.PI / 2, left);
      ctx.stroke();
    }
    ellipse(ctx, x - rx * 0.35, y - ry * 0.45, rx * 0.3, ry * 0.22, -0.5);
    fill(ctx, 'rgba(255,255,255,0.5)');
  }
  flowerHead(ctx, 22, 19, '#ffd23f', 4.5);
  flowerHead(ctx, 45, 30, '#ff7a5a', 3.5);
}
function mesa(ctx) {
  softSpot(ctx, 46, 56, 42, 8, '#7a4a14', 0.45);
  rockShape(ctx, [[8, 56], [10, 34], [22, 18], [44, 12], [66, 16], [80, 32], [82, 56]], '#f0945a', false, 7);
  // 지층 줄무늬
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(180,70,30,0.45)';
  for (const y of [32, 44]) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.bezierCurveTo(30, y - 3, 60, y + 3, 80, y);
    ctx.stroke();
  }
  rockShape(ctx, [[70, 58], [72, 46], [80, 42], [88, 46], [88, 58]], '#e07e48', false, 2);
}
function dryBush(ctx) {
  softSpot(ctx, 26, 36, 20, 4, '#7a4a14', 0.35);
  ctx.lineCap = 'round';
  for (const [c, w] of [['#7a5020', 4.2], ['#d8a850', 2.2]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    for (const [dx, h, bend] of [[-12, 18, -8], [-6, 26, -4], [0, 30, 1], [6, 25, 5], [12, 17, 9]]) {
      ctx.beginPath();
      ctx.moveTo(26 + dx * 0.3, 36);
      ctx.quadraticCurveTo(26 + dx * 0.6, 36 - h * 0.6, 26 + dx + bend, 36 - h);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
}
function pyramid(ctx) {
  softSpot(ctx, 104, 142, 96, 12, '#7a4a14', 0.45);
  const T = [100, 14], L = [8, 140], R = [196, 140], M = [124, 140];
  const tri = (a, b, c) => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
  };
  tri(T, L, R);
  ctx.lineJoin = 'round';
  stroke(ctx, '#6a3a14', 6);
  tri(T, L, M);
  fill(ctx, lin(ctx, 8, 0, 124, 0, ['#fff0c0', '#ffd88a', '#f4c070']));
  tri(T, M, R);
  fill(ctx, lin(ctx, 124, 0, 196, 0, ['#e8a860', '#d08a48']));
  // 돌 줄
  clipped(ctx, () => tri(T, L, R), () => {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(140,80,30,0.45)';
    for (let y = 34; y < 140; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(200, y);
      ctx.stroke();
      for (let x = (y / 14) % 2 ? 4 : 18; x < 200; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    tri(T, [60, 140], [72, 140]);
    ctx.fill();
  });
  // 금 꼭대기
  tri([100, 12], [88, 32], [112, 32]);
  stroke(ctx, '#6a3a14', 3);
  tri([100, 12], [88, 32], [112, 32]);
  fill(ctx, lin(ctx, 88, 0, 112, 0, ['#fff6a0', '#ffd23f', '#e0a010']));
  // 문
  rrect(ctx, 112, 114, 20, 26, 9);
  fill(ctx, '#6a3a14');
  rrect(ctx, 115, 117, 14, 23, 7);
  fill(ctx, '#3a1e0a');
}

// ---------- 눈꽃 설산 ----------

// 눈 덮인 전나무: 전나무 층마다 위쪽에 흰 눈
const SNOW_PINE = { line: '#123a3a', light: '#7ad0b0', mid: '#2a8a74', dark: '#145448' };
function pineSnow(ctx) {
  const pal = SNOW_PINE;
  softSpot(ctx, 54, 142, 36, 10, '#3a5a8a', 0.4);
  trunk(ctx, 50, 144, 116, 10);
  const tiers = [[60, 124, 46, 6], [34, 92, 37, 5], [10, 60, 27, 4]];
  for (const [top, bot, hw, n] of tiers) {
    tierPath(ctx, 50, top, bot, hw, n);
    stroke(ctx, pal.line, 6);
  }
  for (const [top, bot, hw, n] of tiers) {
    tierPath(ctx, 50, top, bot, hw, n);
    fill(ctx, lin(ctx, 50 - hw, top, 50 + hw, bot, [pal.light, pal.mid, pal.dark]));
    clipped(ctx, () => tierPath(ctx, 50, top, bot, hw, n), () => {
      // 위쪽 눈 덮개 (아래 끝이 물결)
      const h = (bot - top) * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, top - 4);
      ctx.lineTo(100, top - 4);
      ctx.lineTo(100, top + h);
      for (let x = 100; x >= 0; x -= 10) ctx.quadraticCurveTo(x - 5, top + h + (x % 20 ? 7 : -2), x - 10, top + h);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, top, 0, top + h, ['#ffffff', '#e6f4ff']));
      ctx.fillStyle = lin(ctx, 0, bot - 12, 0, bot + 8, [rgba(pal.dark, 0), rgba(pal.dark, 0.7)]);
      ctx.fillRect(0, bot - 12, 100, 22);
    });
    tierPath(ctx, 50, top, bot, hw, n);
    stroke(ctx, rgba(pal.line, 0.9), 1.6);
  }
  circle(ctx, 46, 18, 2.4);
  fill(ctx, '#ffffff');
}

// 눈사람: 몸 두 덩이 + 모자 + 목도리 + 당근 코
function snowman(ctx) {
  softSpot(ctx, 40, 104, 30, 7, '#3a5a8a', 0.4);
  for (const [y, r] of [[78, 26], [42, 19]]) {
    circle(ctx, 40, y, r + 2.6);
    fill(ctx, '#4a6a9a');
    circle(ctx, 40, y, r);
    fill(ctx, rad(ctx, 32, y - r * 0.5, 0, r * 1.4, ['#ffffff', '#eef6ff', '#bcd4f0']));
  }
  // 목도리
  rrect(ctx, 22, 56, 36, 9, 4);
  fill(ctx, '#ff4d6a');
  rrect(ctx, 44, 60, 9, 20, 4);
  fill(ctx, '#e0304e');
  // 모자
  rrect(ctx, 24, 22, 32, 6, 3);
  fill(ctx, '#2a2a48');
  rrect(ctx, 29, 4, 22, 20, 4);
  fill(ctx, lin(ctx, 29, 0, 51, 0, ['#5a5a80', '#2a2a48']));
  rrect(ctx, 29, 16, 22, 4, 1);
  fill(ctx, '#ff4d6a');
  // 눈·코·단추
  for (const [x, y] of [[34, 38], [46, 38]]) {
    circle(ctx, x, y, 2.4);
    fill(ctx, '#1a1a2a');
  }
  ctx.beginPath();
  ctx.moveTo(40, 43);
  ctx.lineTo(54, 46);
  ctx.lineTo(40, 47);
  ctx.closePath();
  fill(ctx, '#ff8a2a');
  for (const y of [72, 84]) {
    circle(ctx, 40, y, 2.6);
    fill(ctx, '#1a1a2a');
  }
  // 나뭇가지 팔
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, 70);
  ctx.lineTo(4, 58);
  ctx.moveTo(9, 63);
  ctx.lineTo(6, 54);
  ctx.moveTo(62, 70);
  ctx.lineTo(76, 60);
  stroke(ctx, '#6e4220', 3);
  ctx.lineCap = 'butt';
}

// 얼음 바위
function iceRock(ctx) {
  softSpot(ctx, 36, 48, 34, 8, '#3a5a8a', 0.4);
  rockShape(ctx, [[8, 46], [6, 30], [18, 14], [38, 8], [56, 14], [66, 30], [64, 46]], '#9ad8f4', false, 3);
  rockShape(ctx, [[58, 48], [58, 40], [64, 36], [72, 38], [74, 48]], '#7ac0ea', false, 1);
  // 꼭대기 눈
  ctx.beginPath();
  ctx.moveTo(16, 18);
  ctx.quadraticCurveTo(36, 2, 58, 16);
  ctx.quadraticCurveTo(48, 22, 38, 18);
  ctx.quadraticCurveTo(26, 24, 16, 18);
  fill(ctx, '#ffffff');
}

// 작은 눈 더미
function snowMound(ctx) {
  softSpot(ctx, 30, 34, 28, 6, '#4a6a9a', 0.35);
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(4, 34);
    ctx.quadraticCurveTo(10, 14, 24, 16);
    ctx.quadraticCurveTo(34, 6, 46, 16);
    ctx.quadraticCurveTo(58, 18, 58, 34);
    ctx.closePath();
  };
  p();
  stroke(ctx, '#7a9acc', 3);
  p();
  fill(ctx, lin(ctx, 0, 8, 0, 34, ['#ffffff', '#e8f4ff', '#c4dcf6']));
  ellipse(ctx, 26, 18, 7, 3, -0.3);
  fill(ctx, 'rgba(255,255,255,0.95)');
}

// 이글루 (66레벨 근처 큰 장식)
function igloo(ctx) {
  softSpot(ctx, 80, 104, 76, 12, '#3a5a8a', 0.45);
  const dome = () => {
    ctx.beginPath();
    ctx.moveTo(8, 102);
    ctx.bezierCurveTo(8, 20, 152, 20, 152, 102);
    ctx.closePath();
  };
  dome();
  stroke(ctx, '#4a6a9a', 6);
  dome();
  fill(ctx, lin(ctx, 20, 30, 140, 102, ['#ffffff', '#e6f2ff', '#b4cff0']));
  clipped(ctx, dome, () => {
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(90,130,190,0.55)';
    for (let y = 46, row = 0; y < 102; y += 14, row++) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(160, y);
      ctx.stroke();
      for (let x = row % 2 ? 10 : 28; x < 160; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      }
    }
    ellipse(ctx, 56, 44, 30, 14, -0.3);
    fill(ctx, 'rgba(255,255,255,0.7)');
  });
  // 입구
  const door = () => {
    ctx.beginPath();
    ctx.moveTo(100, 102);
    ctx.lineTo(100, 78);
    ctx.bezierCurveTo(100, 58, 136, 58, 136, 78);
    ctx.lineTo(136, 102);
    ctx.closePath();
  };
  door();
  stroke(ctx, '#4a6a9a', 5);
  door();
  fill(ctx, lin(ctx, 0, 62, 0, 102, ['#eaf4ff', '#bcd4f0']));
  ctx.beginPath();
  ctx.moveTo(108, 102);
  ctx.lineTo(108, 82);
  ctx.bezierCurveTo(108, 70, 128, 70, 128, 82);
  ctx.lineTo(128, 102);
  ctx.closePath();
  fill(ctx, '#2a3a6a');
}

// ---------- 목록: [폭, 높이, 바닥 x, 바닥 y, 그리기] ----------

const LIST = {
  tree: [120, 140, 60, 132, roundTree(PAL.green, 11)],
  treeDeep: [120, 140, 60, 132, roundTree(PAL.deep, 23)],
  treeLime: [120, 140, 60, 132, roundTree(PAL.lime, 37)],
  treeApple: [120, 140, 60, 132, roundTree(PAL.green, 41, apples)],
  treePink: [120, 140, 60, 132, roundTree(PAL.pink, 53, blossoms)],
  pine: [100, 150, 50, 144, pine],
  bush: [84, 60, 42, 54, bush(PAL.deep, 5)],
  bushFlower: [84, 60, 42, 54, bush(PAL.green, 9, '#ffffff')],
  bushBerry: [84, 60, 42, 54, bush(PAL.deep, 13, '#ff4d6a')],
  rock: [80, 54, 36, 48, rock],
  flowersPink: [60, 56, 30, 52, flowers(['#ff7ab0', '#ffffff', '#ff9ac4'])],
  flowersYellow: [60, 56, 30, 52, flowers(['#ffd23f', '#ff9a3c', '#ffe066'])],
  flowersBlue: [60, 56, 30, 52, flowers(['#7a9aff', '#ffffff', '#b07aff'])],
  mushrooms: [60, 54, 30, 50, mushrooms],
  stump: [66, 54, 33, 49, stump],
  fence: [92, 50, 46, 45, fence],
  lamp: [44, 100, 22, 96, lamp],
  house: [172, 158, 86, 150, house],
  mill: [130, 190, 65, 182, windmill],
  millBlades: [180, 180, 90, 90, millBlades],
  well: [92, 110, 46, 102, well],
  reeds: [52, 70, 26, 64, reeds],
  palm: [140, 170, 66, 162, palm],
  seaRock: [92, 60, 46, 50, seaRock],
  boat: [100, 100, 50, 88, boat],
  lighthouse: [112, 212, 56, 200, lighthouse],
  starfish: [32, 32, 16, 18, starfish],
  shell: [32, 32, 16, 18, shell],
  wave: [58, 28, 29, 14, wave],
  cloud: [200, 120, 100, 60, cloud],
  cloudShadow: [200, 120, 100, 60, cloudShadow],
  gull: [44, 22, 22, 11, gull],
  gullShadow: [44, 22, 22, 11, gullShadow],
  bflyO: [28, 22, 14, 11, butterfly('#ffb030', '#e0601a')],
  bflyB: [28, 22, 14, 11, butterfly('#7ad0ff', '#3a6ae0')],
  sparkle: [24, 24, 12, 12, sparkle],
  smoke: [40, 40, 20, 20, smoke],
  glow: [120, 120, 60, 60, glow],
  sign: [210, 120, 105, 114, sign],
  pedestal: [120, 56, 60, 26, pedestal],
  cactus: [74, 112, 37, 106, cactus],
  cactusRound: [62, 56, 30, 50, cactusRound],
  mesa: [94, 64, 46, 56, mesa],
  dryBush: [52, 40, 26, 36, dryBush],
  pyramid: [206, 150, 104, 142, pyramid],
  pineSnow: [100, 150, 50, 144, pineSnow],
  snowman: [80, 110, 40, 104, snowman],
  iceRock: [80, 54, 36, 48, iceRock],
  snowMound: [62, 40, 30, 34, snowMound],
  igloo: [160, 112, 80, 104, igloo],
};

export const SPRITES = {};
for (const [k, [w, h, bx, by]] of Object.entries(LIST)) SPRITES[k] = { w, h, ox: bx / w, oy: by / h };

export function makeMapArt(scene) {
  for (const [k, [w, h, , , fn]] of Object.entries(LIST)) canvasTex(scene, 'mp_' + k, w, h, fn);
}

// 그림 하나 놓기 (바닥 점 기준, s = 크기 배율)
// 그림은 화면 선명도(ZOOM)배로 크게 칠해 두므로 놓을 때 ZOOM으로 나눠야 기기마다 같은 크기가 된다.
// MAP_ART: 지도 그림 전체 크기 배율 (처음에 보고 정한 크기)
export const MAP_ART = 1.25;
export function sprite(scene, key, x, y, s = 1) {
  const m = SPRITES[key];
  return scene.add.image(x, y, 'mp_' + key).setOrigin(m.ox, m.oy).setScale((s * MAP_ART) / ZOOM);
}
