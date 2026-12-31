// 지도 장식 그림 — 캔버스 붓(paint.js)으로 칠한다.
// 규칙: 진한 테두리(그 물건 색의 어두운 색) → 그라데이션 몸 (왼쪽 위가 밝음) → 덩어리마다 밝은 면 → 아래 그림자 → 바닥 그림자.
// SPRITES[key] = { w, h, ox, oy }  (ox, oy: 바닥에 닿는 점, 그림 크기에 대한 비율)
import { canvasTex, rand, lit, dim, rgba, circle, ellipse, rrect, smoothClosed, lin, rad, fill, stroke, softSpot, clipped } from './paint.js';
import { rock, seaRock, lighthouseRock, mesa, pyramid, ruin, iceRock, snowMound, crystal, igloo, sandDrift } from './mapStones.js';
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
const RED = { line: '#5c1418', light: '#ff9c7c', mid: '#ee4a40', dark: '#ae282c' }; // 지붕
const IRON = { line: '#141a30', light: '#8a92b6', mid: '#454c72', dark: '#252a46' }; // 쇠
const TEAL = { line: '#0f3f5a', light: '#8fe0ea', mid: '#35a9c4', dark: '#1c7396' }; // 문·덧문
const STONE = { line: '#2a2f48', light: '#eef0fa', mid: '#b4bad2', dark: '#767c9e' };
const WARM = ['#fffde8', '#ffe680', '#ffb238']; // 불 켜진 창
const GOLD = ['#fff2a8', '#ffc93c', '#c88a10'];

// ---------- 같이 쓰는 붓 ----------

// 둥근 나무 기둥 색 (왼쪽 끝 살짝 어둡게 → 밝은 띠 → 오른쪽 그늘)
const woodX = (ctx, x0, x1) => lin(ctx, x0, 0, x1, 0, [[0, WOOD.mid], [0.22, WOOD.light], [0.6, WOOD.mid], [1, WOOD.dark]]);
const woodY = (ctx, y0, y1) => lin(ctx, 0, y0, 0, y1, [lit(WOOD.light, 0.25), WOOD.light, WOOD.mid, WOOD.dark]);
const stoneX = (ctx, x0, x1) => lin(ctx, x0, 0, x1, 0, [[0, '#c9cee4'], [0.2, STONE.light], [0.55, STONE.mid], [1, STONE.dark]]);

// 바닥 그림자: 넓고 옅은 그림자 + 발밑의 진한 그림자 (바닥에 딱 붙어 보이게)
function ground(ctx, x, y, rx, ry, col = '#0a2a10', a = 0.45) {
  softSpot(ctx, x, y, rx, ry, col, a * 0.8);
  softSpot(ctx, x, y, rx * 0.6, ry * 0.62, col, a * 0.8);
}
function seg(ctx, x0, y0, x1, y1, style, w) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  stroke(ctx, style, w);
}
function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
function dot(ctx, x, y, r, style) {
  circle(ctx, x, y, r);
  fill(ctx, style);
}
// 윤이 나는 작은 구슬 (열매·단추·금 장식)
function bead(ctx, x, y, r, stops, line, lw = 1.2) {
  circle(ctx, x, y, r);
  fill(ctx, rad(ctx, x - r * 0.35, y - r * 0.4, 0, r * 1.25, stops));
  if (line) stroke(ctx, line, lw);
  dot(ctx, x - r * 0.35, y - r * 0.38, r * 0.26, 'rgba(255,255,255,0.9)');
}
// 풀 한 포기
function tuft(ctx, x, y, s = 1, col = '#4cb04a') {
  for (const [dx, h, lean] of [[-3, 6, -3], [3, 6.5, 3], [0, 9, 0.6]]) {
    ctx.beginPath();
    ctx.moveTo(x + (dx - 1.3) * s, y);
    ctx.quadraticCurveTo(x + (dx - 0.4) * s, y - h * s * 0.6, x + (dx + lean) * s, y - h * s);
    ctx.quadraticCurveTo(x + (dx + 1) * s, y - h * s * 0.5, x + (dx + 1.5) * s, y);
    ctx.closePath();
    fill(ctx, lin(ctx, 0, y - h * s, 0, y, [lit(col, 0.35), col]));
    stroke(ctx, dim(col, 0.5), 1);
  }
}
// 비늘 기와 줄 (clip 안에서 부른다)
function tiles(ctx, x0, x1, y0, y1, step, rowH, col, a = 0.42) {
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba(col, a);
  for (let row = 0, y = y0; y < y1; y += rowH, row++) {
    for (let x = x0 + (row % 2) * (step / 2); x < x1 + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, step / 2, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
    }
  }
}
// 굽은 띠: 가운데 선(2차 곡선 b → c → e)을 따라 양쪽으로 폭을 준 점들. 가는 방향의 오른손 쪽이 A, 왼손 쪽이 B, 가운데가 S
function ribbon(b, c, e, wA, wB, n = 28) {
  const A = [], B = [], S = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const px = u * u * b[0] + 2 * u * t * c[0] + t * t * e[0], py = u * u * b[1] + 2 * u * t * c[1] + t * t * e[1];
    const dx = 2 * u * (c[0] - b[0]) + 2 * t * (e[0] - c[0]), dy = 2 * u * (c[1] - b[1]) + 2 * t * (e[1] - c[1]);
    const m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
    S.push([px, py, nx, ny]);
    A.push([px + nx * wA(t), py + ny * wA(t)]);
    B.push([px - nx * wB(t), py - ny * wB(t)]);
  }
  return [A, B, S];
}
function ribbonPath(ctx, A, B) {
  ctx.beginPath();
  A.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = B.length - 1; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]);
  ctx.closePath();
}

// ---------- 나무 ----------

function circlesPath(ctx, C, grow = 0) {
  ctx.beginPath();
  for (const [x, y, r] of C) {
    ctx.moveTo(x + r + grow, y);
    ctx.arc(x, y, r + grow, 0, Math.PI * 2);
  }
}

// 동그란 잎 덩어리 여러 개로 된 나무 윗부분
function canopy(ctx, C, pal, seed, lx, ly, R, marks = 16, line = 3.2) {
  circlesPath(ctx, C, line);
  fill(ctx, pal.line);
  const body = rad(ctx, lx, ly, 3, R * 1.7, [[0, pal.light], [0.42, pal.mid], [1, pal.dark]], lx + R * 0.35, ly + R * 0.45);
  const sorted = [...C].sort((a, b) => a[1] - b[1]);
  const rim = rgba(lit(pal.light, 0.45), 0.9);
  for (const [x, y, r] of sorted) {
    circle(ctx, x, y, r + 1.4);
    fill(ctx, rgba(pal.dark, 0.95));
    circle(ctx, x, y, r);
    fill(ctx, body);
    ellipse(ctx, x - r * 0.22, y - r * 0.34, r * 0.6, r * 0.4);
    fill(ctx, rad(ctx, x - r * 0.22, y - r * 0.34, 0, r * 0.6, [rgba(pal.light, 0.75), rgba(pal.light, 0)]));
    // 가장자리 빛: 덩어리 왼쪽 위 테두리를 따라 밝은 선
    if (y < ly + R * 1.05) {
      ctx.beginPath();
      ctx.arc(x, y, r - 1.7, Math.PI * 1.1, Math.PI * 1.56);
      stroke(ctx, rim, Math.min(2, r * 0.09 + 0.4));
    }
  }
  clipped(ctx, () => circlesPath(ctx, C), () => {
    const by = Math.max(...C.map((c) => c[1] + c[2]));
    ellipse(ctx, lx + R * 0.6, by, R * 1.3, R * 0.55);
    fill(ctx, rad(ctx, lx + R * 0.6, by, 0, R * 1.3, [rgba(pal.dark, 0.55), rgba(pal.dark, 0)]));
    // 잎 결 (작은 초승달)
    const r = rand(seed);
    ctx.lineWidth = 1.6;
    for (let k = 0; k < marks; k++) {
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
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.95, yBot);
    ctx.quadraticCurveTo(x - w * 0.45, yBot - 8, x - w * 0.45, yTop);
    ctx.lineTo(x + w * 0.45, yTop);
    ctx.quadraticCurveTo(x + w * 0.45, yBot - 8, x + w * 0.95, yBot);
    ctx.quadraticCurveTo(x, yBot + 3, x - w * 0.95, yBot);
  };
  p();
  fill(ctx, woodX(ctx, x - w * 0.7, x + w * 0.7));
  clipped(ctx, p, () => {
    // 잎 그늘이 줄기 위쪽에 드리운다
    const h = yBot - yTop;
    ctx.fillStyle = lin(ctx, 0, yTop, 0, yTop + h * 0.7, [rgba(WOOD.line, 0.7), rgba(WOOD.line, 0)]);
    ctx.fillRect(x - w, yTop, w * 2, h * 0.7);
    seg(ctx, x + w * 0.12, yBot - h * 0.42, x + w * 0.2, yBot - 4, rgba(WOOD.dark, 0.7), 1.3);
  });
  p();
  stroke(ctx, WOOD.line, 2.4);
}

function roundTree(pal, seed, extra) {
  return (ctx) => {
    ground(ctx, 64, 131, 44, 12, '#0a2a10', 0.5);
    trunk(ctx, 60, 132, 92, 13);
    const C = [[60, 40, 30], [34, 60, 24], [86, 60, 24], [46, 82, 25], [76, 84, 25], [60, 64, 30]];
    canopy(ctx, C, pal, seed, 44, 30, 56);
    if (extra) extra(ctx, rand(seed + 7), C);
  };
}

function apples(ctx) {
  for (const [x, y] of [[40, 56], [74, 48], [66, 84], [32, 80], [86, 72], [54, 30]]) {
    dot(ctx, x, y + 1, 6, '#6a0f1a');
    bead(ctx, x, y, 5, ['#ff9a8a', '#ee2f3c', '#a8141f']);
    seg(ctx, x + 0.4, y - 4.4, x + 1.6, y - 6.6, '#3e220e', 1.3);
  }
}
function blossoms(ctx, r) {
  for (let k = 0; k < 13; k++) {
    const x = r.range(26, 94), y = r.range(22, 94);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      dot(ctx, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 2.2, '#ffffff');
    }
    dot(ctx, x, y, 1.3, '#ffc93c');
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
const PINE_TIERS = [[60, 124, 46, 6], [34, 92, 37, 5], [10, 60, 27, 4]];
// snow: 층마다 위쪽에 흰 눈
function pineTree(pal, shadow, snow) {
  return (ctx) => {
    ground(ctx, 54, 142, 36, 10, shadow, snow ? 0.4 : 0.5);
    trunk(ctx, 50, 144, 116, 10);
    for (const [top, bot, hw, n] of PINE_TIERS) {
      tierPath(ctx, 50, top, bot, hw, n);
      stroke(ctx, pal.line, 6);
    }
    for (const [top, bot, hw, n] of PINE_TIERS) {
      const h = bot - top;
      tierPath(ctx, 50, top, bot, hw, n);
      fill(ctx, lin(ctx, 50 - hw, top, 50 + hw, bot, [pal.light, pal.mid, pal.dark]));
      clipped(ctx, () => tierPath(ctx, 50, top, bot, hw, n), () => {
        // 오른쪽 면 그늘
        ctx.beginPath();
        ctx.moveTo(50 + 2, top);
        ctx.quadraticCurveTo(50 + hw * 0.2, top + h * 0.6, 50 + hw * 0.34, bot + 10);
        ctx.lineTo(50 + hw + 4, bot + 10);
        ctx.lineTo(50 + hw + 4, top);
        ctx.closePath();
        fill(ctx, rgba(pal.dark, 0.3));
        if (snow) {
          // 위쪽 눈 덮개 (아래 끝이 물결)
          const sh = h * 0.5;
          ctx.beginPath();
          ctx.moveTo(0, top - 4);
          ctx.lineTo(100, top - 4);
          ctx.lineTo(100, top + sh);
          for (let x = 100; x >= 0; x -= 10) ctx.quadraticCurveTo(x - 5, top + sh + (x % 20 ? 7 : -2), x - 10, top + sh);
          ctx.closePath();
          fill(ctx, lin(ctx, 20, top, 80, top + sh, ['#ffffff', '#f2f9ff', '#cfe2f8']));
        } else {
          // 잎 뭉치 (짧은 물결 줄)
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = rgba(pal.dark, 0.5);
          for (const f of [-0.42, 0.02, 0.44]) {
            ctx.beginPath();
            ctx.arc(50 + hw * f, top + h * 0.62, hw * 0.16, 0.12 * Math.PI, 0.88 * Math.PI);
            ctx.stroke();
          }
        }
        ctx.fillStyle = lin(ctx, 0, bot - 14, 0, bot + 8, [rgba(pal.dark, 0), rgba(pal.dark, 0.75)]);
        ctx.fillRect(0, bot - 14, 100, 24);
        if (!snow) {
          ctx.beginPath();
          ctx.moveTo(50 - 3, top + 6);
          ctx.quadraticCurveTo(50 - hw * 0.45, top + h * 0.6, 50 - hw * 0.7, bot - 4);
          stroke(ctx, rgba(pal.light, 0.7), 3);
        }
      });
      tierPath(ctx, 50, top, bot, hw, n);
      stroke(ctx, rgba(pal.line, 0.9), 1.6);
    }
    dot(ctx, 46, snow ? 18 : 20, snow ? 2.4 : 2.2, snow ? '#ffffff' : 'rgba(255,255,255,0.85)');
  };
}

function bush(pal, seed, dots) {
  return (ctx) => {
    ground(ctx, 42, 54, 36, 8, '#0a2a10', 0.45);
    const C = [[22, 38, 15], [58, 38, 15], [40, 26, 18], [38, 42, 17]];
    canopy(ctx, C, pal, seed, 26, 16, 34);
    if (dots) {
      const r = rand(seed + 3);
      const white = dots === '#ffffff';
      for (let k = 0; k < 7; k++) {
        const x = r.range(14, 66), y = r.range(16, 48);
        if (white) {
          // 작은 흰 꽃
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2 + 0.3;
            dot(ctx, x + Math.cos(a) * 2.3, y + Math.sin(a) * 2.3, 2, '#ffffff');
          }
          dot(ctx, x, y, 1.3, '#ffc93c');
        } else {
          dot(ctx, x, y + 0.8, 3.6, dim(dots, 0.5));
          bead(ctx, x, y, 3, [lit(dots, 0.6), dots, dim(dots, 0.25)]);
        }
      }
    }
  };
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
    softSpot(ctx, 30, 52, 24, 5, '#0a2a10', 0.4);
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
  fill(ctx, 'rgba(10,40,10,0.38)');
  rrect(ctx, x - 5 * s, base - 16 * s, 10 * s, 16 * s, 4 * s);
  fill(ctx, lin(ctx, x - 5 * s, 0, x + 5 * s, 0, ['#fffaf0', '#f0e2c8', '#c8b090']));
  stroke(ctx, '#6a4a3a', 1.6);
  // 갓 밑 그늘
  clipped(ctx, () => rrect(ctx, x - 5 * s, base - 16 * s, 10 * s, 16 * s, 4 * s), () => {
    ctx.fillStyle = lin(ctx, 0, base - 13 * s, 0, base - 7 * s, ['rgba(140,96,70,0.55)', 'rgba(140,96,70,0)']);
    ctx.fillRect(x - 6 * s, base - 14 * s, 12 * s, 8 * s);
  });
  const cap = () => {
    ctx.beginPath();
    ctx.moveTo(x - 15 * s, base - 14 * s);
    ctx.bezierCurveTo(x - 15 * s, base - 34 * s, x + 15 * s, base - 34 * s, x + 15 * s, base - 14 * s);
    ctx.quadraticCurveTo(x, base - 10 * s, x - 15 * s, base - 14 * s);
  };
  cap();
  fill(ctx, rad(ctx, x - 5 * s, base - 26 * s, 0, 20 * s, ['#ff9a8a', '#f2363e', '#a8121e']));
  clipped(ctx, cap, () => {
    for (const [dx, dy, r] of [[-7, -22, 3], [3, -27, 3.6], [9, -18, 2.4], [-1, -17, 2], [-13, -15, 2.2], [13, -24, 1.8]]) {
      dot(ctx, x + dx * s, base + (dy + 0.7) * s, r * s, 'rgba(160,20,40,0.45)');
      dot(ctx, x + dx * s, base + dy * s, r * s, '#ffffff');
    }
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, base - 18 * s);
    ctx.quadraticCurveTo(x - 10 * s, base - 27 * s, x - 2 * s, base - 28.2 * s);
    stroke(ctx, 'rgba(255,255,255,0.45)', 1.8 * s);
  });
  cap();
  stroke(ctx, '#5a0a12', 2);
}
function mushrooms(ctx) {
  mushroom(ctx, 22, 48, 1.15);
  mushroom(ctx, 44, 50, 0.75);
}

function stump(ctx) {
  ground(ctx, 34, 48, 31, 7, '#0a2a10', 0.5);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(11, 22);
    ctx.quadraticCurveTo(11, 38, 8, 43);
    ctx.quadraticCurveTo(2.5, 47, 6, 49.5);
    ctx.quadraticCurveTo(13, 51.5, 19, 48.5);
    ctx.quadraticCurveTo(26, 52, 33, 51.5);
    ctx.quadraticCurveTo(41, 52, 47, 48.5);
    ctx.quadraticCurveTo(53, 51.5, 60, 49.5);
    ctx.quadraticCurveTo(63.5, 47, 58, 43);
    ctx.quadraticCurveTo(55, 38, 55, 22);
    ctx.closePath();
  };
  body();
  fill(ctx, woodX(ctx, 8, 60));
  clipped(ctx, body, () => {
    // 나무껍질 골 (어두운 줄 + 옆에 밝은 줄)
    for (const [x, dx] of [[19, -2], [27, -0.6], [36, 0.6], [44, 1.6], [50.5, 2.6]]) {
      seg(ctx, x, 30, x + dx, 49, rgba(WOOD.line, 0.55), 1.5);
      seg(ctx, x - 1.6, 31, x + dx - 1.6, 47, rgba('#f6c890', 0.4), 1.1);
    }
    // 윗면 밑 그늘
    ctx.fillStyle = lin(ctx, 0, 24, 0, 36, [rgba(WOOD.line, 0.6), rgba(WOOD.line, 0)]);
    ctx.fillRect(8, 24, 50, 12);
  });
  body();
  stroke(ctx, WOOD.line, 2.4);
  // 윗면 + 나이테
  ellipse(ctx, 33, 22, 23, 9.5);
  fill(ctx, lin(ctx, 12, 14, 54, 30, ['#ffe6b8', '#f4c488', '#d89c5e']));
  stroke(ctx, WOOD.line, 2.4);
  for (const r of [17, 11, 5]) {
    ellipse(ctx, 32, 22.3, r, r * 0.4);
    stroke(ctx, '#c4874a', 1.3);
  }
  dot(ctx, 32, 22.3, 1.3, '#b06a34');
  seg(ctx, 34, 22.8, 47, 25.6, rgba(WOOD.line, 0.5), 1.2);
  ctx.beginPath();
  ctx.ellipse(33, 22, 20.6, 7.4, 0, Math.PI * 1.06, Math.PI * 1.55);
  stroke(ctx, 'rgba(255,250,230,0.85)', 1.4);
  // 이끼 (윗면 왼쪽에서 껍질로 흘러내림)
  ctx.beginPath();
  ctx.moveTo(10.5, 22);
  ctx.quadraticCurveTo(13, 17.5, 20, 18.5);
  ctx.quadraticCurveTo(25, 21, 21, 24.5);
  ctx.quadraticCurveTo(19, 27, 17, 31);
  ctx.quadraticCurveTo(15.5, 27, 13, 30);
  ctx.quadraticCurveTo(11.5, 26, 10.5, 22);
  fill(ctx, lin(ctx, 10, 18, 22, 30, ['#a6ec78', '#5cc04a', '#2f9038']));
  stroke(ctx, '#1f5a22', 1.3);
  // 새싹
  seg(ctx, 44.5, 20.5, 45.5, 11, '#2f7a32', 2);
  leaf(ctx, 45.5, 12, -2.5, 9.5, '#7ad85c');
  leaf(ctx, 45.5, 11.5, -0.55, 10.5, '#62c64c');
  // 밑동의 작은 버섯
  mushroom(ctx, 54.5, 50.5, 0.42);
}

function fence(ctx) {
  ground(ctx, 46, 45, 45, 5.5, '#0a2a10', 0.42);
  // 가로대
  for (const y of [18, 30]) {
    rrect(ctx, 3, y, 86, 7.6, 3);
    fill(ctx, woodY(ctx, y, y + 7.6));
    stroke(ctx, WOOD.line, 2);
    seg(ctx, 20, y + 4.6, 36, y + 5, rgba(WOOD.dark, 0.55), 1);
    seg(ctx, 56, y + 3.2, 70, y + 3.5, rgba(WOOD.dark, 0.55), 1);
  }
  for (const x of [12, 46, 80]) {
    // 기둥 그림자가 가로대에 떨어진다
    ctx.fillStyle = rgba(WOOD.line, 0.3);
    ctx.fillRect(x + 6, 19, 4, 5.6);
    ctx.fillRect(x + 6, 31, 4, 5.6);
    const post = () => {
      ctx.beginPath();
      ctx.moveTo(x - 6, 45);
      ctx.lineTo(x - 6, 13);
      ctx.lineTo(x, 5);
      ctx.lineTo(x + 6, 13);
      ctx.lineTo(x + 6, 45);
      ctx.quadraticCurveTo(x, 47.5, x - 6, 45);
      ctx.closePath();
    };
    post();
    fill(ctx, woodX(ctx, x - 6, x + 6));
    clipped(ctx, post, () => {
      poly(ctx, [[x - 6, 13.5], [x, 5], [x, 13.5]]);
      fill(ctx, 'rgba(255,240,204,0.5)');
      poly(ctx, [[x, 5], [x + 6, 13.5], [x, 13.5]]);
      fill(ctx, rgba(WOOD.dark, 0.4));
      seg(ctx, x - 2, 17, x - 2.4, 27, rgba(WOOD.dark, 0.5), 1);
      seg(ctx, x + 2.4, 25, x + 2.6, 41, rgba(WOOD.dark, 0.5), 1);
      ctx.fillStyle = lin(ctx, 0, 36, 0, 47, [rgba(WOOD.line, 0), rgba(WOOD.line, 0.45)]);
      ctx.fillRect(x - 7, 36, 14, 12);
    });
    post();
    stroke(ctx, WOOD.line, 2);
    for (const y of [21.8, 33.8]) {
      dot(ctx, x, y, 1.6, '#4a2a14');
      dot(ctx, x - 0.5, y - 0.5, 0.6, '#f0c890');
    }
  }
  // 덩굴 (가운데 기둥을 감고 올라가는 꽃)
  ctx.beginPath();
  ctx.moveTo(53, 45);
  ctx.bezierCurveTo(60, 38, 38, 34, 44, 27);
  ctx.bezierCurveTo(50, 21, 60, 24, 66, 19);
  stroke(ctx, '#2f7a32', 1.8);
  leaf(ctx, 55, 39, -0.5, 7, '#62c64c');
  leaf(ctx, 43, 31, -2.6, 7, '#62c64c');
  leaf(ctx, 55, 23, -1.2, 7, '#7ad85c');
  flowerHead(ctx, 66.5, 18.5, '#ff7ab0', 3.2);
  flowerHead(ctx, 41.5, 26.5, '#ffe066', 2.6);
  tuft(ctx, 4.5, 46, 0.9);
  tuft(ctx, 29, 46.5, 0.8, '#62c64c');
  tuft(ctx, 87, 46, 0.9);
}

function lamp(ctx) {
  // 불빛
  circle(ctx, 22, 29, 22);
  fill(ctx, rad(ctx, 22, 29, 0, 22, [rgba('#fff4b0', 0.7), rgba('#ffd060', 0.28), rgba('#ffd060', 0)]));
  ground(ctx, 22, 96, 15, 4, '#0a2a10', 0.5);
  const iron = (x0, x1) => lin(ctx, x0, 0, x1, 0, [[0, IRON.mid], [0.25, IRON.light], [0.6, IRON.mid], [1, IRON.dark]]);
  // 받침 (두 단)
  rrect(ctx, 12, 90, 20, 7, 3);
  fill(ctx, iron(12, 32));
  stroke(ctx, IRON.line, 1.8);
  rrect(ctx, 15, 84, 14, 8, 3);
  fill(ctx, iron(15, 29));
  stroke(ctx, IRON.line, 1.8);
  // 기둥 (위로 갈수록 가늘게)
  poly(ctx, [[18.6, 86], [19.8, 43], [24.2, 43], [25.4, 86]]);
  fill(ctx, iron(18.6, 25.4));
  stroke(ctx, IRON.line, 1.8);
  seg(ctx, 20.8, 49, 20.5, 60, 'rgba(206,214,246,0.75)', 1.2);
  seg(ctx, 20.4, 68, 20.1, 82, 'rgba(206,214,246,0.75)', 1.2);
  for (const [x, y, w, h] of [[17, 62, 10, 4.6], [16.4, 40.4, 11.2, 5]]) {
    rrect(ctx, x, y, w, h, 2.2);
    fill(ctx, iron(x, x + w));
    stroke(ctx, IRON.line, 1.5);
  }
  // 등 (유리 세 면: 왼쪽이 밝고 오른쪽이 짙다)
  const glass = () => poly(ctx, [[12.5, 19], [31.5, 19], [28, 39], [16, 39]]);
  glass();
  fill(ctx, rad(ctx, 22, 29, 1, 15, WARM));
  clipped(ctx, glass, () => {
    poly(ctx, [[12, 19], [18.6, 19], [19.8, 39], [15, 39]]);
    fill(ctx, 'rgba(255,255,255,0.3)');
    poly(ctx, [[25.4, 19], [32, 19], [29, 39], [24.2, 39]]);
    fill(ctx, 'rgba(226,116,16,0.3)');
    circle(ctx, 22, 30, 5.5);
    fill(ctx, rad(ctx, 22, 30, 0, 5.5, ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0)']));
  });
  glass();
  stroke(ctx, IRON.line, 2.2);
  seg(ctx, 18.7, 19.5, 19.8, 38.5, IRON.dark, 1.3);
  seg(ctx, 25.3, 19.5, 24.2, 38.5, IRON.dark, 1.3);
  // 지붕
  ctx.beginPath();
  ctx.moveTo(8, 20);
  ctx.lineTo(22, 8.5);
  ctx.lineTo(36, 20);
  ctx.quadraticCurveTo(22, 23, 8, 20);
  ctx.closePath();
  fill(ctx, lin(ctx, 8, 8, 34, 22, [IRON.light, IRON.mid, IRON.dark]));
  stroke(ctx, IRON.line, 2);
  seg(ctx, 12, 18.2, 21.4, 10.4, 'rgba(214,222,255,0.8)', 1.3);
  bead(ctx, 22, 5.6, 2.9, [IRON.light, IRON.mid, IRON.dark], IRON.line);
}

// ---------- 집 · 풍차 · 우물 ----------

// 박공 지붕 한쪽 (기와 끝이 둥글둥글). 꼭대기에서 처마로 내려가며 그린다. flip: 왼쪽 면
function gableSide(ctx, ax, ay, ang, len, T, n, flip) {
  ctx.save();
  ctx.translate(ax, ay);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(ang);
  const st = len / n, r = st / 2, yb = T - r * 0.4, tn = Math.tan(ang);
  // 꼭대기에서는 두 면이 세로선으로 맞닿는다 (그 선 바깥은 잘라 낸다)
  poly(ctx, [[-6 * tn, -6], [len + 10, -6], [len + 10, T * 2.4], [T * 2.4 * tn, T * 2.4]]);
  ctx.clip();
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(len - 2, 0);
    ctx.quadraticCurveTo(len + 2.5, 0, len + 2, 4.5);
    ctx.lineTo(len, yb);
    for (let i = n - 1; i >= 0; i--) ctx.arc(i * st + r, yb, r, 0, Math.PI);
    ctx.lineTo(-8, yb);
    ctx.closePath();
  };
  path();
  fill(ctx, lin(ctx, 0, 0, 0, T + r, flip ? [lit(RED.light, 0.12), RED.mid, RED.dark] : [RED.mid, dim(RED.mid, 0.1), RED.dark]));
  for (let i = 1; i < n; i++) seg(ctx, i * st, 3, i * st, yb - 0.5, rgba(RED.line, 0.42), 1.4);
  seg(ctx, 5, 2.6, len - 4, 2.6, `rgba(255,255,255,${flip ? 0.6 : 0.3})`, 2);
  path();
  stroke(ctx, RED.line, 2.8);
  ctx.restore();
}
// 벽 아래 돌 받침
function stoneBase(ctx, x0, x1, y, h) {
  rrect(ctx, x0, y, x1 - x0, h, 2);
  fill(ctx, lin(ctx, 0, y, 0, y + h, ['#e2e5f4', '#9ea4c2']));
  stroke(ctx, STONE.line, 1.8);
  for (let x = x0 + 9; x < x1 - 4; x += 12.5) seg(ctx, x, y + 1.5, x, y + h - 1.5, rgba(STONE.line, 0.45), 1.2);
  seg(ctx, x0 + 2.5, y + 2, x1 - 2.5, y + 2, 'rgba(255,255,255,0.7)', 1.1);
}
function smallBush(ctx, C, pal, seed, dots) {
  canopy(ctx, C, pal, seed, C[0][0] - 4, C[0][1] - 8, 16, 4, 2.4);
  for (const [x, y] of dots || []) {
    dot(ctx, x, y, 2.3, '#b83a6a');
    dot(ctx, x, y - 0.3, 1.7, '#ff9ac4');
  }
}

// 오두막: 왼쪽 박공 채(큰 창) + 오른쪽 옆채(문·굴뚝). 굴뚝 입구는 (114, 36) — MapScene이 거기서 연기를 피운다
function house(ctx) {
  const BLINE = '#4a2414', BEAM = '#8a5630', SHADE = '#9a6a3c';
  ground(ctx, 88, 150, 80, 13, '#0a2a10', 0.5);

  // 굴뚝
  rrect(ctx, 105, 38, 18, 30, 2);
  fill(ctx, stoneX(ctx, 105, 123));
  for (const [x0, x1, y] of [[105, 123, 46], [105, 123, 52]]) seg(ctx, x0 + 1.5, y, x1 - 1.5, y, rgba(STONE.line, 0.4), 1.1);
  seg(ctx, 113, 41, 113, 46, rgba(STONE.line, 0.4), 1.1);
  seg(ctx, 117, 46, 117, 52, rgba(STONE.line, 0.4), 1.1);
  rrect(ctx, 105, 38, 18, 30, 2);
  stroke(ctx, STONE.line, 2.2);
  rrect(ctx, 101.5, 33, 25, 8, 3);
  fill(ctx, lin(ctx, 0, 33, 0, 41, ['#f4f6fc', '#a8aec8']));
  stroke(ctx, STONE.line, 2);
  ellipse(ctx, 114, 35.6, 8, 1.8);
  fill(ctx, '#3a3f5e');

  // ---- 옆채 ----
  rrect(ctx, 96, 92, 57, 57, 3);
  fill(ctx, lin(ctx, 96, 0, 153, 0, ['#f8e8c8', '#eed8b0', '#d0b286']));
  stroke(ctx, BLINE, 2.6);
  ctx.fillStyle = lin(ctx, 0, 100, 0, 116, [rgba(SHADE, 0.55), rgba(SHADE, 0)]);
  ctx.fillRect(97.4, 100, 54.2, 16);
  ctx.fillStyle = BEAM;
  ctx.fillRect(147.2, 100, 4.4, 42);
  stoneBase(ctx, 96, 153, 141, 8.5);
  // 문 옆 등불
  circle(ctx, 143, 117, 11);
  fill(ctx, rad(ctx, 143, 117, 0, 11, [rgba('#fff4b0', 0.75), rgba('#ffd060', 0)]));
  seg(ctx, 143, 109, 143, 112, IRON.line, 1.6);
  rrect(ctx, 140.2, 112, 5.6, 8.4, 1.6);
  fill(ctx, lin(ctx, 0, 112, 0, 120.4, ['#fffde8', '#ffc640']));
  stroke(ctx, IRON.line, 1.3);
  poly(ctx, [[139, 112.6], [143, 109.4], [147, 112.6]]);
  fill(ctx, IRON.mid);
  stroke(ctx, IRON.line, 1);
  // 문 (돌 틀 → 나무 틀 → 문짝)
  const door = () => {
    ctx.beginPath();
    ctx.moveTo(111, 148);
    ctx.lineTo(111, 118);
    ctx.arc(122, 118, 11, Math.PI, 0);
    ctx.lineTo(133, 148);
    ctx.closePath();
  };
  door();
  stroke(ctx, BLINE, 6.6);
  door();
  stroke(ctx, '#dca868', 3.6);
  door();
  fill(ctx, lin(ctx, 111, 0, 133, 0, [TEAL.light, TEAL.mid, TEAL.dark]));
  clipped(ctx, door, () => {
    seg(ctx, 118.3, 106, 118.3, 149, rgba(TEAL.line, 0.4), 1.2);
    seg(ctx, 125.7, 106, 125.7, 149, rgba(TEAL.line, 0.4), 1.2);
    ctx.fillStyle = lin(ctx, 0, 134, 0, 149, [rgba(TEAL.line, 0), rgba(TEAL.line, 0.4)]);
    ctx.fillRect(110, 134, 24, 15);
  });
  door();
  stroke(ctx, TEAL.line, 1.6);
  dot(ctx, 122, 118, 4.8, TEAL.line);
  dot(ctx, 122, 118, 3.4, rad(ctx, 121, 117, 0, 4, WARM));
  bead(ctx, 129.2, 132, 2, GOLD, '#8a5a00', 0.9);
  rrect(ctx, 105, 145.5, 34, 6, 2.6);
  fill(ctx, lin(ctx, 0, 145.5, 0, 151.5, ['#f4f6fc', '#aab0cc']));
  stroke(ctx, STONE.line, 1.8);
  // 옆채 지붕
  const wroof = () => poly(ctx, [[90, 57], [147, 57], [165, 99], [84, 99]]);
  wroof();
  fill(ctx, lin(ctx, 0, 55, 0, 100, [RED.light, RED.mid, RED.dark]));
  clipped(ctx, wroof, () => {
    tiles(ctx, 80, 170, 64, 104, 13, 9, RED.line, 0.4);
    ctx.fillStyle = lin(ctx, 134, 0, 166, 0, [rgba(RED.line, 0), rgba(RED.line, 0.32)]);
    ctx.fillRect(134, 55, 34, 46);
    ctx.fillStyle = lin(ctx, 100, 0, 126, 0, [rgba(RED.line, 0.5), rgba(RED.line, 0)]);
    ctx.fillRect(84, 55, 42, 46);
  });
  wroof();
  stroke(ctx, RED.line, 2.8);
  rrect(ctx, 88, 53, 62, 7.5, 3.7);
  fill(ctx, lin(ctx, 0, 53, 0, 60.5, [lit(RED.light, 0.35), RED.mid]));
  stroke(ctx, RED.line, 2);
  rrect(ctx, 82, 95.5, 85, 7.2, 3.6);
  fill(ctx, lin(ctx, 0, 95.5, 0, 102.7, ['#d8403a', '#96202a']));
  stroke(ctx, RED.line, 2);
  seg(ctx, 118, 97.7, 162, 97.7, 'rgba(255,255,255,0.4)', 1.3);

  // ---- 박공 채 ----
  const gwall = () => poly(ctx, [[20, 149], [20, 75], [59, 21], [98, 75], [98, 149]]);
  gwall();
  fill(ctx, lin(ctx, 20, 0, 98, 0, ['#fffaea', '#f9eacb', '#e0c69c']));
  clipped(ctx, gwall, () => {
    // 지붕 그늘
    ctx.beginPath();
    ctx.moveTo(16, 91);
    ctx.lineTo(59, 31.5);
    ctx.lineTo(102, 91);
    stroke(ctx, rgba(SHADE, 0.42), 16);
  });
  gwall();
  stroke(ctx, BLINE, 2.6);
  // 나무 뼈대
  ctx.fillStyle = BEAM;
  ctx.fillRect(21.3, 88, 75.4, 4.8);
  ctx.fillRect(21.3, 92, 4.4, 50);
  ctx.fillRect(92.3, 92, 4.4, 50);
  seg(ctx, 22, 88.9, 96, 88.9, 'rgba(240,190,130,0.7)', 1.1);
  seg(ctx, 26, 93.2, 92, 93.2, rgba(BLINE, 0.45), 1);
  stoneBase(ctx, 20, 98, 141, 8.5);
  // 다락 둥근 창
  circle(ctx, 59, 66, 15);
  fill(ctx, rad(ctx, 59, 66, 6, 15, [rgba('#fff0a0', 0.5), rgba('#fff0a0', 0)]));
  dot(ctx, 59, 66, 10.2, BLINE);
  dot(ctx, 59, 66, 8.3, '#b87440');
  dot(ctx, 59, 66, 6.3, rad(ctx, 57, 64, 0, 8, WARM));
  ctx.fillStyle = BLINE;
  ctx.fillRect(58.1, 59.7, 1.8, 12.6);
  ctx.fillRect(52.7, 65.1, 12.6, 1.8);
  // 덧문
  for (const x of [30.2, 78.8]) {
    rrect(ctx, x, 99, 10, 29, 2);
    fill(ctx, lin(ctx, x, 0, x + 10, 0, [TEAL.light, TEAL.mid, TEAL.dark]));
    stroke(ctx, TEAL.line, 1.6);
    for (const y of [105, 111, 117, 123]) seg(ctx, x + 2.4, y, x + 7.6, y, rgba(TEAL.line, 0.55), 1.1);
  }
  // 큰 창 (불이 켜져 있다)
  rrect(ctx, 39.5, 97.5, 40, 32, 4);
  fill(ctx, BLINE);
  const glass = () => rrect(ctx, 42, 100, 35, 27, 2.5);
  glass();
  fill(ctx, rad(ctx, 57, 111, 2, 27, WARM));
  clipped(ctx, glass, () => {
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(59.5 + d * 17.5, 100);
      ctx.lineTo(59.5 + d * 5, 100);
      ctx.quadraticCurveTo(59.5 + d * 8, 112, 59.5 + d * 17.5, 119);
      ctx.closePath();
      fill(ctx, 'rgba(255,255,255,0.62)');
    }
  });
  ctx.fillStyle = BLINE;
  ctx.fillRect(58.3, 100, 2.4, 27);
  ctx.fillRect(42, 112.2, 35, 2.2);
  seg(ctx, 45.5, 109, 49.5, 103, 'rgba(255,255,255,0.85)', 1.8);
  // 꽃 상자
  for (const x of [41, 48, 55.5, 63, 70.5, 78]) {
    ellipse(ctx, x, 131.5, 3.6, 2.6, 0.4);
    fill(ctx, '#3f9c40');
  }
  rrect(ctx, 37, 131, 45, 8.6, 3);
  fill(ctx, woodY(ctx, 131, 139.6));
  stroke(ctx, WOOD.line, 1.8);
  ['#ff6aa8', '#ffe060', '#ffffff', '#ff6aa8', '#ffe060', '#ff8ac0'].forEach((c, k) => {
    const x = 41.5 + k * 7.2, y = 128.6 - (k % 2) * 1.6;
    dot(ctx, x, y, 3.5, dim(c === '#ffffff' ? '#ffc0d8' : c, 0.5));
    dot(ctx, x, y, 2.7, c);
    dot(ctx, x, y, 1, c === '#ffe060' ? '#ff8a1a' : '#ffd23f');
  });
  // 박공 지붕 (오른쪽 그늘진 면 → 왼쪽 밝은 면)
  const ang = Math.atan2(76, 55), len = Math.hypot(76, 55);
  gableSide(ctx, 59, 7, ang, len, 15, 8, false);
  gableSide(ctx, 59, 7, ang, len, 15, 8, true);
  seg(ctx, 59, 9, 59, 27.5, RED.line, 1.8);
  bead(ctx, 59, 6.6, 4.3, GOLD, '#6a4a00', 1.4);

  // 덤불과 꽃
  smallBush(ctx, [[19, 137, 8.5], [10, 144, 7.5], [27, 145, 6.5]], PAL.deep, 71, [[14, 141], [23, 139], [27, 146]]);
  smallBush(ctx, [[157, 142, 8], [165, 146, 5]], PAL.green, 73, [[155, 140], [162, 145]]);
  flowerHead(ctx, 101, 146, '#ffe066', 3);
  tuft(ctx, 143, 151, 0.8);
  tuft(ctx, 36, 151.5, 0.8, '#62c64c');
}

// 풍차 몸. 날개 축은 (65, 86) — MapScene이 거기에 millBlades를 얹어 돌린다
function windmill(ctx) {
  ground(ctx, 68, 182, 58, 12, '#0a2a10', 0.5);
  const tower = () => {
    ctx.beginPath();
    ctx.moveTo(26, 181);
    ctx.lineTo(44, 74);
    ctx.lineTo(86, 74);
    ctx.lineTo(104, 181);
    ctx.quadraticCurveTo(65, 188, 26, 181);
    ctx.closePath();
  };
  tower();
  fill(ctx, lin(ctx, 28, 0, 104, 0, [[0, '#f3e4c4'], [0.2, '#fffaf0'], [0.62, '#f4e6c8'], [1, '#c8ac84']]));
  clipped(ctx, tower, () => {
    // 팔각 탑: 왼쪽 면은 밝고 오른쪽 면은 그늘
    poly(ctx, [[44, 74], [56, 74], [48, 188], [24, 188]]);
    fill(ctx, 'rgba(255,255,255,0.4)');
    poly(ctx, [[74, 74], [86, 74], [106, 188], [82, 188]]);
    fill(ctx, rgba('#b0885a', 0.3));
    // 드문드문 보이는 벽돌
    for (const [x, y] of [[34, 154], [42, 161], [33, 172], [86, 152], [78, 160], [90, 168], [80, 175], [47, 100], [77, 99], [83, 110], [50, 177], [40, 114]]) {
      rrect(ctx, x, y, 10, 5.4, 1.6);
      fill(ctx, rgba('#e0c498', 0.75));
      stroke(ctx, rgba('#a8845a', 0.6), 1.1);
    }
    ctx.fillStyle = lin(ctx, 0, 79, 0, 98, [rgba('#8a6238', 0.5), rgba('#8a6238', 0)]);
    ctx.fillRect(30, 79, 70, 19);
  });
  tower();
  stroke(ctx, '#4a3018', 3);
  // 창
  const win = (x, y, w, h) => {
    rrect(ctx, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, w / 2 + 1.5);
    fill(ctx, '#4a3018');
    rrect(ctx, x - w / 2, y - h / 2, w, h, w / 2);
    fill(ctx, lin(ctx, 0, y - h / 2, 0, y + h / 2, ['#fff6c0', '#ffb848']));
    seg(ctx, x, y - h / 2, x, y + h / 2, '#4a3018', 1.3);
  };
  win(65, 111, 9, 12);
  win(42.5, 163, 8, 11);
  win(87.5, 163, 8, 11);
  // 문
  const door = () => {
    ctx.beginPath();
    ctx.moveTo(55, 183);
    ctx.lineTo(55, 164);
    ctx.arc(65, 164, 10, Math.PI, 0);
    ctx.lineTo(75, 183);
  };
  door();
  stroke(ctx, '#4a3018', 6);
  door();
  stroke(ctx, '#d8b888', 3.2);
  door();
  fill(ctx, lin(ctx, 55, 0, 75, 0, ['#d08c4e', '#a05e2c', '#74401c']));
  seg(ctx, 61.7, 156, 61.7, 183, 'rgba(60,30,10,0.45)', 1.1);
  seg(ctx, 68.3, 156, 68.3, 183, 'rgba(60,30,10,0.45)', 1.1);
  door();
  stroke(ctx, '#3a1a0a', 1.6);
  bead(ctx, 71.4, 171, 1.8, GOLD, '#8a5a00', 0.8);
  // 난간 (발코니)
  for (const x of [34, 96]) {
    poly(ctx, [[x - 3, 143], [x + 3, 143], [x + (x < 65 ? 4 : -4), 151]]);
    fill(ctx, WOOD.dark);
    stroke(ctx, WOOD.line, 1.4);
  }
  for (let x = 32; x <= 98.5; x += 8.25) {
    rrect(ctx, x - 1.7, 128.5, 3.4, 11, 1.5);
    fill(ctx, WOOD.mid);
    stroke(ctx, WOOD.line, 1.2);
  }
  rrect(ctx, 27, 126, 76, 4.6, 2.3);
  fill(ctx, woodY(ctx, 126, 130.6));
  stroke(ctx, WOOD.line, 1.6);
  rrect(ctx, 27.5, 138, 75, 6.4, 3);
  fill(ctx, woodY(ctx, 138, 144.4));
  stroke(ctx, WOOD.line, 2);
  // 지붕 (둥근 모자)
  const cap = () => {
    ctx.beginPath();
    ctx.moveTo(34, 78);
    ctx.quadraticCurveTo(34, 44, 65, 28);
    ctx.quadraticCurveTo(96, 44, 96, 78);
    ctx.quadraticCurveTo(65, 85, 34, 78);
    ctx.closePath();
  };
  cap();
  fill(ctx, rad(ctx, 50, 44, 2, 54, [RED.light, RED.mid, RED.dark]));
  clipped(ctx, cap, () => {
    tiles(ctx, 28, 102, 43, 84, 12, 9, RED.line, 0.36);
    ctx.fillStyle = lin(ctx, 72, 0, 98, 0, [rgba(RED.line, 0), rgba(RED.line, 0.34)]);
    ctx.fillRect(72, 26, 28, 62);
    ctx.beginPath();
    ctx.moveTo(39.5, 71);
    ctx.quadraticCurveTo(40, 49, 62, 33.5);
    stroke(ctx, 'rgba(255,255,255,0.55)', 3);
  });
  cap();
  stroke(ctx, RED.line, 3);
  rrect(ctx, 31, 74.5, 68, 7.4, 3.7);
  fill(ctx, lin(ctx, 0, 74.5, 0, 82, ['#d8403a', '#96202a']));
  stroke(ctx, RED.line, 2);
  seg(ctx, 36, 76.7, 80, 76.7, 'rgba(255,255,255,0.4)', 1.3);
  seg(ctx, 65, 28, 65, 19.5, '#6a4a00', 2.2);
  bead(ctx, 65, 17, 4, GOLD, '#6a4a00', 1.4);
  // 날개 축 받침
  rrect(ctx, 56.5, 80, 17, 14, 4);
  fill(ctx, woodX(ctx, 56.5, 73.5));
  stroke(ctx, WOOD.line, 1.8);
  // 밑동의 풀과 꽃
  tuft(ctx, 22, 184, 1);
  tuft(ctx, 108, 184, 1, '#62c64c');
  flowerHead(ctx, 30.5, 181, '#ff7ab0', 3);
  flowerHead(ctx, 100, 182, '#ffe066', 2.8);
}
// 풍차 날개 (돌아가므로 빛 방향 없이 네 개가 똑같다)
function millBlades(ctx) {
  const c = 90;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((k * Math.PI) / 2);
    const sail = () => {
      ctx.beginPath();
      ctx.moveTo(3.4, -85);
      ctx.lineTo(33, -83.5);
      ctx.quadraticCurveTo(35.6, -83, 35.2, -79.5);
      ctx.quadraticCurveTo(34, -46, 28.5, -20.5);
      ctx.quadraticCurveTo(28, -18, 25.4, -18.2);
      ctx.lineTo(3.4, -20);
      ctx.closePath();
    };
    sail();
    fill(ctx, lin(ctx, 3, 0, 35, 0, ['#fffdf4', '#f8ecd2', '#e2cea6']));
    clipped(ctx, sail, () => {
      ctx.fillStyle = RED.mid;
      ctx.fillRect(0, -87, 38, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, -87, 38, 4.4);
      ctx.strokeStyle = 'rgba(138,90,48,0.55)';
      ctx.lineWidth = 1.3;
      for (const y of [-62, -49, -36]) {
        ctx.beginPath();
        ctx.moveTo(3, y);
        ctx.lineTo(36, y + 0.8);
        ctx.stroke();
      }
      for (const [x0, x1] of [[14.6, 13], [25.6, 22.2]]) {
        ctx.beginPath();
        ctx.moveTo(x0, -75);
        ctx.lineTo(x1, -18);
        ctx.stroke();
      }
      seg(ctx, 3, -75, 36, -75, RED.line, 1.5);
    });
    sail();
    stroke(ctx, '#5a3418', 2.3);
    rrect(ctx, -3.3, -87, 6.6, 87, 2.6);
    fill(ctx, lin(ctx, -3.3, 0, 3.3, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
    stroke(ctx, WOOD.line, 1.8);
    ctx.restore();
  }
  dot(ctx, c, c, 12, '#3a1a0a');
  dot(ctx, c, c, 10.2, rad(ctx, c - 3, c - 3, 0, 12, ['#f0b878', '#a86a38', '#6e4220']));
  bead(ctx, c, c, 4.4, GOLD, '#6a4a00', 1.3);
}

function well(ctx) {
  ground(ctx, 46, 102, 43, 9, '#0a2a10', 0.5);
  // 기둥
  for (const x of [17, 75]) {
    rrect(ctx, x - 4, 24, 8, 50, 2.5);
    fill(ctx, woodX(ctx, x - 4, x + 4));
    stroke(ctx, WOOD.line, 1.8);
    // 지붕 그늘
    ctx.fillStyle = lin(ctx, 0, 30, 0, 44, [rgba(WOOD.line, 0.6), rgba(WOOD.line, 0)]);
    ctx.fillRect(x - 3, 30, 6, 14);
  }
  // 손잡이
  ctx.beginPath();
  ctx.moveTo(78, 41);
  ctx.lineTo(86, 41);
  ctx.lineTo(86, 51);
  stroke(ctx, IRON.line, 4);
  stroke(ctx, IRON.light, 1.6);
  bead(ctx, 86, 52.5, 2.6, [WOOD.light, WOOD.mid, WOOD.dark], WOOD.line, 1);
  // 축과 감긴 밧줄
  rrect(ctx, 14, 38.2, 64, 5.6, 2.8);
  fill(ctx, woodY(ctx, 38.2, 43.8));
  stroke(ctx, WOOD.line, 1.6);
  rrect(ctx, 37.5, 36.6, 17, 8.8, 3);
  fill(ctx, lin(ctx, 0, 36.6, 0, 45.4, ['#fff0c4', '#e2c488', '#b8945a']));
  stroke(ctx, '#7a5a2c', 1.3);
  for (const x of [41.6, 46, 50.4]) seg(ctx, x, 37.6, x, 44.4, 'rgba(122,90,44,0.6)', 1);
  // 돌 몸통
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(10, 70);
    ctx.lineTo(10, 94);
    ctx.ellipse(46, 94, 36, 10, 0, Math.PI, 0, true);
    ctx.lineTo(82, 70);
    ctx.closePath();
  };
  body();
  fill(ctx, stoneX(ctx, 10, 82));
  clipped(ctx, body, () => {
    // 색이 조금씩 다른 돌
    for (const [x, y, w, c] of [[18, 85.6, 13, 'rgba(255,255,255,0.3)'], [50, 87.8, 14, 'rgba(70,78,130,0.14)'], [26, 95.6, 14, 'rgba(70,78,130,0.14)'], [58, 96.4, 14, 'rgba(255,255,255,0.2)']]) {
      rrect(ctx, x, y, w, 7.4, 2.4);
      fill(ctx, c);
    }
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
    ctx.fillStyle = lin(ctx, 0, 74, 0, 88, ['rgba(52,58,104,0.5)', 'rgba(52,58,104,0)']);
    ctx.fillRect(8, 74, 76, 14);
    // 이끼
    ellipse(ctx, 21, 102, 11, 5);
    fill(ctx, '#5cc04a');
    ellipse(ctx, 19, 100.4, 6, 2.4);
    fill(ctx, 'rgba(190,246,140,0.8)');
  });
  body();
  stroke(ctx, STONE.line, 2.6);
  // 테두리 돌
  ellipse(ctx, 46, 70, 37, 11.6);
  fill(ctx, lin(ctx, 12, 60, 80, 82, ['#ffffff', '#e2e6f6', '#b2b8d2']));
  stroke(ctx, STONE.line, 2.6);
  for (const a of [0.25, 0.75, 1.25, 1.75, 0.5, 1.5, 1, 0]) {
    const ca = Math.cos(a * Math.PI), sa = Math.sin(a * Math.PI);
    seg(ctx, 46 + ca * 28.5, 71 + sa * 8, 46 + ca * 35, 70 + sa * 10.4, 'rgba(40,46,80,0.4)', 1.2);
  }
  // 물
  const hole = () => ellipse(ctx, 46, 71, 27, 7.2);
  hole();
  fill(ctx, '#17284e');
  clipped(ctx, hole, () => {
    ellipse(ctx, 46, 75, 27, 6.4);
    fill(ctx, lin(ctx, 0, 69, 0, 80, ['#2a74c8', '#62c8f4']));
    ctx.beginPath();
    ctx.ellipse(40, 75.4, 9, 2, 0, Math.PI * 1.05, Math.PI * 1.9);
    stroke(ctx, 'rgba(255,255,255,0.8)', 1.3);
  });
  hole();
  stroke(ctx, STONE.line, 2);
  // 두레박
  seg(ctx, 46, 45, 46, 55, '#b8945a', 2.2);
  ctx.beginPath();
  ctx.arc(46, 59.5, 6.4, Math.PI * 1.08, Math.PI * 1.92);
  stroke(ctx, IRON.line, 1.6);
  const bucket = () => poly(ctx, [[38.6, 57], [53.4, 57], [51.8, 69], [40.2, 69]]);
  bucket();
  fill(ctx, woodX(ctx, 38.6, 53.4));
  clipped(ctx, bucket, () => {
    ctx.fillStyle = IRON.mid;
    ctx.fillRect(38, 59.4, 16, 2.2);
    ctx.fillRect(38, 65, 16, 2.2);
    seg(ctx, 43.4, 57, 43.8, 69, rgba(WOOD.line, 0.45), 1);
    seg(ctx, 48.6, 57, 48.2, 69, rgba(WOOD.line, 0.45), 1);
  });
  bucket();
  stroke(ctx, WOOD.line, 1.7);
  // 지붕
  const roof = () => {
    ctx.beginPath();
    ctx.moveTo(2, 31);
    ctx.lineTo(46, 5);
    ctx.lineTo(90, 31);
    ctx.quadraticCurveTo(46, 36.5, 2, 31);
    ctx.closePath();
  };
  roof();
  fill(ctx, lin(ctx, 0, 5, 0, 35, [RED.light, RED.mid, RED.dark]));
  clipped(ctx, roof, () => {
    tiles(ctx, 0, 92, 15, 40, 11, 7.5, RED.line, 0.36);
    poly(ctx, [[46, 5], [92, 32], [92, 40], [46, 40]]);
    fill(ctx, rgba(RED.line, 0.22));
    ctx.fillStyle = lin(ctx, 0, 27, 0, 36, [rgba(RED.line, 0), rgba(RED.line, 0.45)]);
    ctx.fillRect(0, 27, 92, 10);
  });
  roof();
  stroke(ctx, RED.line, 2.6);
  seg(ctx, 9.5, 28.6, 44.5, 8, 'rgba(255,255,255,0.6)', 1.7);
  bead(ctx, 46, 5.2, 3.2, GOLD, '#6a4a00', 1.2);
  // 풀·꽃
  tuft(ctx, 6, 103, 0.9);
  tuft(ctx, 86, 102, 0.9, '#62c64c');
  flowerHead(ctx, 79, 100, '#ffe066', 2.8);
}

function reeds(ctx) {
  softSpot(ctx, 26, 64, 20, 5, '#0a2a10', 0.4);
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
    const cx = x + lean * 10;
    seg(ctx, cx, top - 4, cx, top + 1, '#2f7a32', 1.6);
    rrect(ctx, cx - 3.4, top, 6.8, 16, 3.4);
    fill(ctx, lin(ctx, cx - 3.4, 0, cx + 3.4, 0, ['#d89858', '#a05e2c', '#6a3818']));
    stroke(ctx, '#3a1a0a', 1.3);
    seg(ctx, cx - 1.3, top + 3, cx - 1.3, top + 11, 'rgba(255,220,170,0.7)', 1.1);
  }
}

// ---------- 바다 ----------

// 야자 잎: 위쪽은 매끈하고 아래쪽은 깊게 갈라진 잎. back: 뒤쪽(어두운) 잎
function frond(ctx, bx, by, ang, len, droop, wid, pal, back) {
  const e = [bx + Math.cos(ang) * len, by + Math.sin(ang) * len + droop];
  const c = [bx + Math.cos(ang) * len * 0.5, by + Math.sin(ang) * len * 0.5 - len * 0.26];
  const right = Math.cos(ang) >= 0;
  const shape = (t) => Math.sin(Math.PI * Math.min(1, t * 1.03) ** 0.72) ** 0.6;
  const up = (t) => wid * 0.5 * shape(t);
  const low = (t) => wid * shape(t) * (0.5 + 0.5 * Math.abs(Math.cos(t * Math.PI * 5)));
  const [A, B, S] = ribbon([bx, by], c, e, right ? low : up, right ? up : low, 40);
  ribbonPath(ctx, A, B);
  stroke(ctx, pal.line, 3);
  ribbonPath(ctx, A, B);
  fill(ctx, lin(ctx, bx, by, e[0], e[1], back ? [pal.mid, pal.dark, dim(pal.dark, 0.2)] : [pal.light, pal.mid, pal.dark]));
  // 잎 아래쪽 절반은 그늘
  ribbonPath(ctx, S, right ? A : B);
  fill(ctx, rgba(pal.dark, back ? 0.3 : 0.38));
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]);
  stroke(ctx, back ? rgba(pal.line, 0.6) : rgba(lit(pal.light, 0.4), 0.85), 1.5);
}
function palm(ctx) {
  ground(ctx, 68, 162, 44, 10, '#4a3010', 0.42);
  const P = (t) => [62 + Math.sin(t * 1.6) * 12, 160 - t * 102];
  // 밑동 (모래에 묻힌 뿌리 쪽이 퍼진다)
  ellipse(ctx, 62, 160, 17, 7);
  fill(ctx, '#3e220e');
  const seg9 = 10;
  for (let k = 0; k < seg9; k++) {
    const t = k / (seg9 - 1);
    const [x, y] = P(t);
    const w = 13.5 - t * 4.5;
    // 위가 넓은 마디 (컵을 쌓은 모양)
    const cup = (g) => {
      ctx.beginPath();
      ctx.moveTo(x - w - g, y - 5 - g);
      ctx.quadraticCurveTo(x, y - 9 - g, x + w + g, y - 5 - g);
      ctx.quadraticCurveTo(x + w * 0.86 + g, y + 4 + g, x + w * 0.55, y + 6.5 + g);
      ctx.quadraticCurveTo(x, y + 9 + g, x - w * 0.55, y + 6.5 + g);
      ctx.quadraticCurveTo(x - w * 0.86 - g, y + 4 + g, x - w - g, y - 5 - g);
      ctx.closePath();
    };
    cup(1.8);
    fill(ctx, '#3e220e');
    cup(0);
    fill(ctx, lin(ctx, x - w, 0, x + w, 0, [[0, '#c88a4c'], [0.25, '#f2c080'], [0.6, '#b27440'], [1, '#6e4220']]));
    ctx.beginPath();
    ctx.moveTo(x - w * 0.8, y - 3.6);
    ctx.quadraticCurveTo(x - w * 0.3, y - 6, x + w * 0.2, y - 5.6);
    stroke(ctx, 'rgba(255,236,196,0.7)', 1.4);
  }
  const [cx, cy] = [P(1)[0], 58];
  const pal = PAL.palm;
  for (const [a, l, d] of [[-2.72, 56, 10], [-0.42, 56, 10], [-1.62, 44, -2]]) frond(ctx, cx, cy, a, l, d, 15, pal, true);
  for (const [a, l, d] of [[-2.05, 48, 6], [-1.12, 48, 6]]) frond(ctx, cx, cy, a, l, d, 14, pal);
  for (const [a, l, d] of [[-3.2, 62, 30], [0.06, 60, 30], [-2.4, 58, 34], [-0.76, 58, 34]]) frond(ctx, cx, cy, a, l, d, 16, pal);
  for (const [x, y] of [[cx - 7, cy + 7], [cx + 6, cy + 8], [cx - 0.5, cy + 2]]) {
    dot(ctx, x, y, 6.8, '#3a200e');
    bead(ctx, x, y, 5.6, ['#c88a4c', '#8a5428', '#5a3418']);
  }
  frond(ctx, cx, cy - 1, 1.25, 30, 22, 13, pal);
}

function boat(ctx) {
  // 물그림자
  ellipse(ctx, 50, 89, 46, 8.5);
  fill(ctx, 'rgba(10,40,90,0.3)');
  const gun = (dy) => {
    ctx.beginPath();
    ctx.moveTo(4, 62.5 + dy);
    ctx.quadraticCurveTo(48, 71.5 + dy, 98, 58 + dy);
  };
  // 돛대
  rrect(ctx, 46.4, 7, 4.8, 60, 2);
  fill(ctx, lin(ctx, 46.4, 0, 51.2, 0, [WOOD.light, WOOD.mid, WOOD.dark]));
  stroke(ctx, WOOD.line, 1.6);
  // 밧줄
  seg(ctx, 49, 9, 94, 59, 'rgba(74,48,24,0.75)', 1);
  seg(ctx, 48.6, 9, 8, 62, 'rgba(74,48,24,0.75)', 1);
  // 큰 돛 (바람을 받아 볼록하다)
  const main = () => {
    ctx.beginPath();
    ctx.moveTo(45, 12);
    ctx.quadraticCurveTo(21, 29, 9, 57);
    ctx.quadraticCurveTo(28, 62, 45, 58);
    ctx.closePath();
  };
  main();
  fill(ctx, lin(ctx, 14, 22, 46, 58, ['#ffffff', '#fff8ea', '#e4d6b8']));
  clipped(ctx, main, () => {
    // 빨간 줄무늬
    for (const y of [36, 48]) {
      ctx.beginPath();
      ctx.moveTo(0, y + 3);
      ctx.quadraticCurveTo(26, y + 6, 48, y);
      stroke(ctx, RED.mid, 4.6);
    }
    // 돛대 쪽 그늘
    ctx.fillStyle = lin(ctx, 34, 0, 46, 0, ['rgba(150,120,80,0)', 'rgba(150,120,80,0.3)']);
    ctx.fillRect(34, 10, 12, 52);
    // 기운 자국
    ctx.save();
    ctx.translate(23.5, 54);
    ctx.rotate(-0.25);
    rrect(ctx, -3.4, -3.2, 6.8, 6.4, 1);
    fill(ctx, '#ffd070');
    ctx.setLineDash([1.6, 1.4]);
    stroke(ctx, '#8a5a1c', 1);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(42, 17);
    ctx.quadraticCurveTo(24, 31, 14, 53);
    stroke(ctx, 'rgba(255,255,255,0.9)', 2.2);
  });
  main();
  stroke(ctx, '#6a563e', 2);
  // 앞 돛
  const jib = () => {
    ctx.beginPath();
    ctx.moveTo(53, 15);
    ctx.quadraticCurveTo(74, 34, 91, 56.5);
    ctx.quadraticCurveTo(70, 61, 53, 57);
    ctx.closePath();
  };
  jib();
  fill(ctx, lin(ctx, 54, 20, 86, 60, ['#fff0a0', '#ffc840', '#f09a1c']));
  clipped(ctx, jib, () => {
    ctx.beginPath();
    ctx.moveTo(56.5, 22);
    ctx.quadraticCurveTo(57, 42, 57.5, 55);
    stroke(ctx, 'rgba(255,255,255,0.7)', 2.4);
    ctx.fillStyle = lin(ctx, 0, 48, 0, 60, ['rgba(200,100,10,0)', 'rgba(200,100,10,0.35)']);
    ctx.fillRect(52, 48, 40, 13);
  });
  jib();
  stroke(ctx, '#8a5200', 2);
  // 깃발
  ctx.beginPath();
  ctx.moveTo(51, 5.5);
  ctx.quadraticCurveTo(58, 3.5, 67, 8.5);
  ctx.quadraticCurveTo(58, 9.5, 51, 13.5);
  ctx.closePath();
  fill(ctx, lin(ctx, 51, 0, 67, 0, ['#ff7a8e', '#ee2f52']));
  stroke(ctx, '#8a1430', 1.3);
  // 배 몸통
  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(6, 62.5);
    ctx.quadraticCurveTo(48, 71, 96, 58.5);
    ctx.quadraticCurveTo(89, 80, 72, 88);
    ctx.lineTo(24, 88);
    ctx.quadraticCurveTo(10, 86, 6, 62.5);
    ctx.closePath();
  };
  hull();
  fill(ctx, lin(ctx, 0, 62, 0, 90, [[0, '#eaa868'], [0.5, '#b47040'], [1, '#6e4220']]));
  clipped(ctx, hull, () => {
    gun(3.6);
    stroke(ctx, '#fff6e4', 7.4);
    gun(9.4);
    stroke(ctx, RED.mid, 3.4);
    gun(16);
    stroke(ctx, rgba(WOOD.line, 0.4), 1.2);
    gun(21);
    stroke(ctx, rgba(WOOD.line, 0.4), 1.2);
    softSpot(ctx, 24, 76, 16, 6, '#ffe0b0', 0.45);
    // 뱃머리 쪽 그늘 + 물빛
    ctx.fillStyle = lin(ctx, 70, 0, 98, 0, [rgba(WOOD.line, 0), rgba(WOOD.line, 0.35)]);
    ctx.fillRect(70, 56, 30, 34);
    ctx.fillStyle = lin(ctx, 0, 80, 0, 89, ['rgba(40,110,200,0)', 'rgba(40,110,200,0.4)']);
    ctx.fillRect(0, 80, 100, 10);
  });
  hull();
  stroke(ctx, WOOD.line, 2.6);
  // 구명 튜브
  dot(ctx, 33, 78.5, 5.6, '#7a1422');
  dot(ctx, 33, 78.5, 4.5, '#ffffff');
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#ee3a4a';
  for (const a of [0, 0.5, 1, 1.5]) {
    ctx.beginPath();
    ctx.arc(33, 78.5, 3.2, (a + 0.07) * Math.PI, (a + 0.32) * Math.PI);
    ctx.stroke();
  }
  dot(ctx, 33, 78.5, 1.7, '#8a5630');
  // 물거품
  ctx.beginPath();
  ctx.ellipse(50, 89.5, 42, 5.5, 0, 0.08, Math.PI - 0.08);
  stroke(ctx, 'rgba(255,255,255,0.92)', 2.6);
  for (const [x, y, r] of [[84, 88, 3], [90, 85.5, 2.2], [16, 89, 2.6], [78, 91, 2]]) dot(ctx, x, y, r, 'rgba(255,255,255,0.95)');
}

function lighthouse(ctx) {
  ellipse(ctx, 56, 200, 54, 12);
  fill(ctx, 'rgba(255,255,255,0.5)');
  lighthouseRock(ctx);
  // 등불 빛무리
  circle(ctx, 56, 45, 36);
  fill(ctx, rad(ctx, 56, 45, 4, 36, [rgba('#fff6b0', 0.6), rgba('#ffe070', 0.22), rgba('#ffe070', 0)]));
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
  fill(ctx, lin(ctx, 32, 0, 80, 0, [[0, '#dfe4f4'], [0.22, '#ffffff'], [0.6, '#eef0f8'], [1, '#a2aaca']]));
  clipped(ctx, tower, () => {
    for (const y of [150, 110]) {
      ctx.fillStyle = lin(ctx, 30, 0, 82, 0, [[0, '#ee4a44'], [0.22, '#ff927e'], [0.6, '#ee3a3a'], [1, '#9e141e']]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(56, y + 5, 112, y);
      ctx.lineTo(112, y - 20);
      ctx.quadraticCurveTo(56, y - 15, 0, y - 20);
      ctx.fill();
    }
    // 난간 밑 그늘
    ctx.fillStyle = lin(ctx, 0, 66, 0, 84, ['rgba(70,80,130,0.5)', 'rgba(70,80,130,0)']);
    ctx.fillRect(30, 66, 52, 18);
    seg(ctx, 43.4, 84, 37.4, 172, 'rgba(255,255,255,0.55)', 2);
  });
  tower();
  stroke(ctx, STONE.line, 3);
  // 문
  const door = () => {
    ctx.beginPath();
    ctx.moveTo(49.5, 179);
    ctx.lineTo(49.5, 165);
    ctx.arc(56, 165, 6.5, Math.PI, 0);
    ctx.lineTo(62.5, 179);
  };
  door();
  stroke(ctx, STONE.line, 4.6);
  door();
  fill(ctx, lin(ctx, 49.5, 0, 62.5, 0, ['#d08c4e', '#a05e2c', '#74401c']));
  seg(ctx, 56, 159, 56, 179, 'rgba(60,30,10,0.45)', 1.1);
  bead(ctx, 59.6, 170, 1.4, GOLD);
  // 창
  for (const y of [122, 90]) {
    rrect(ctx, 50.6, y - 7, 10.8, 14, 5);
    fill(ctx, STONE.line);
    rrect(ctx, 52.6, y - 5, 6.8, 10, 3.2);
    fill(ctx, lin(ctx, 0, y - 5, 0, y + 5, ['#a6dcff', '#2f6ab8']));
    seg(ctx, 54.2, y + 1.5, 55.6, y - 2.6, 'rgba(255,255,255,0.85)', 1.2);
  }
  // 난간 바닥
  poly(ctx, [[33, 66], [41, 66], [41, 74]]);
  fill(ctx, IRON.dark);
  poly(ctx, [[79, 66], [71, 66], [71, 74]]);
  fill(ctx, IRON.dark);
  rrect(ctx, 28, 58, 56, 9, 3.5);
  fill(ctx, lin(ctx, 0, 58, 0, 67, [IRON.light, IRON.mid, IRON.dark]));
  stroke(ctx, IRON.line, 2);
  // 등실
  const room = () => rrect(ctx, 42, 33, 28, 25.5, 3);
  room();
  fill(ctx, rad(ctx, 56, 46, 2, 20, ['#ffffff', '#fff3a8', '#ffc640']));
  room();
  stroke(ctx, STONE.line, 2.4);
  seg(ctx, 51.3, 34, 51.3, 58, STONE.line, 1.5);
  seg(ctx, 60.7, 34, 60.7, 58, STONE.line, 1.5);
  seg(ctx, 45, 46, 48.4, 37.5, 'rgba(255,255,255,0.9)', 1.6);
  // 난간
  for (let x = 31; x < 82; x += 8.33) seg(ctx, x, 58, x, 50, IRON.line, 1.8);
  seg(ctx, 29.5, 49.6, 82.5, 49.6, IRON.line, 2.8);
  seg(ctx, 31, 49, 60, 49, IRON.light, 1);
  // 지붕
  ctx.beginPath();
  ctx.moveTo(35, 35);
  ctx.lineTo(56, 13);
  ctx.lineTo(77, 35);
  ctx.quadraticCurveTo(56, 38.5, 35, 35);
  ctx.closePath();
  fill(ctx, lin(ctx, 36, 14, 76, 36, [RED.light, RED.mid, RED.dark]));
  stroke(ctx, RED.line, 2.4);
  seg(ctx, 41, 32.4, 55, 17.4, 'rgba(255,255,255,0.6)', 1.6);
  bead(ctx, 56, 11.2, 4, GOLD, '#6a4a00', 1.4);
}

function starfish(ctx) {
  softSpot(ctx, 17, 19, 15, 11, '#7a4a14', 0.3);
  const star = (ro, ri) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro;
      pts.push([16 + Math.cos(a) * r, 16.4 + Math.sin(a) * r]);
    }
    smoothClosed(ctx, pts);
  };
  star(15, 6.4);
  stroke(ctx, '#96340a', 2.6);
  star(15, 6.4);
  fill(ctx, rad(ctx, 12, 10, 0, 19, ['#ffe2a4', '#ff9838', '#de521a']));
  star(8, 3.6);
  fill(ctx, 'rgba(255,236,176,0.4)');
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    dot(ctx, 16 + Math.cos(a) * 5.4, 16.4 + Math.sin(a) * 5.4, 1.25, '#fff4cc');
    dot(ctx, 16 + Math.cos(a) * 9.4, 16.4 + Math.sin(a) * 9.4, 0.95, '#fff4cc');
  }
  dot(ctx, 16, 16.4, 1.4, '#fff4cc');
}
// 가리비 조개
function shell(ctx) {
  softSpot(ctx, 16.5, 27.5, 14, 3.6, '#7a4a14', 0.35);
  const SH = { line: '#9a3862', light: '#fff4f8', mid: '#ffb6d0', dark: '#ea78a2' };
  // 귀
  rrect(ctx, 10, 23.5, 12, 5.4, 2);
  fill(ctx, lin(ctx, 0, 23.5, 0, 29, [SH.mid, SH.dark]));
  stroke(ctx, SH.line, 1.8);
  const hx = 16, hy = 26, n = 5, a0 = -Math.PI * 0.85, a1 = -Math.PI * 0.15;
  const at = (a, r) => [hx + Math.cos(a) * r, hy + Math.sin(a) * r];
  const fan = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 3, hy);
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const [x, y] = at(a, 14.6);
      if (i === 0) ctx.lineTo(x, y);
      else {
        const [mx, my] = at(a - (a1 - a0) / n / 2, 21.6);
        ctx.quadraticCurveTo(mx, my, x, y);
      }
    }
    ctx.lineTo(hx + 3, hy);
    ctx.closePath();
  };
  fan();
  stroke(ctx, SH.line, 2.4);
  fan();
  fill(ctx, rad(ctx, 11, 9, 0, 24, [SH.light, SH.mid, SH.dark]));
  clipped(ctx, fan, () => {
    for (let i = 1; i < n; i++) {
      const [x, y] = at(a0 + ((a1 - a0) * i) / n, 15.2);
      seg(ctx, hx, hy - 1, x, y, 'rgba(204,84,130,0.7)', 1.3);
    }
    ctx.beginPath();
    ctx.arc(hx, hy, 9.6, a0, a1);
    stroke(ctx, 'rgba(255,255,255,0.45)', 2);
    ctx.beginPath();
    ctx.arc(hx, hy, 15.4, a0 + 0.15, a0 + 1.1);
    stroke(ctx, 'rgba(255,255,255,0.7)', 1.6);
  });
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

// 갈매기 (오른쪽으로 난다. MapScene이 위아래로 눌러 날갯짓을 만든다)
function gullWing(ctx, d) {
  ctx.beginPath();
  ctx.moveTo(22, 11.5);
  ctx.quadraticCurveTo(22 + d * 7, 0.5, 22 + d * 21, 6);
  ctx.quadraticCurveTo(22 + d * 12, 6.5, 22 + d * 3, 15.5);
  ctx.closePath();
}
function gull(ctx) {
  // 꼬리
  poly(ctx, [[19, 12.5], [12.5, 15.5], [19.5, 16.5]]);
  fill(ctx, '#e4e8f6');
  stroke(ctx, '#3a3f5e', 1.2);
  for (const d of [-1, 1]) {
    gullWing(ctx, d);
    fill(ctx, lin(ctx, 22, 0, 22 + d * 21, 0, [[0, '#ffffff'], [0.55, '#eef0fa'], [0.7, '#b8bed6'], [0.74, '#3a4060'], [1, '#2a2f48']]));
    stroke(ctx, '#3a3f5e', 1.4);
    ctx.beginPath();
    ctx.moveTo(22 + d * 3, 10);
    ctx.quadraticCurveTo(22 + d * 8, 3.6, 22 + d * 14, 4.6);
    stroke(ctx, 'rgba(255,255,255,0.95)', 1.2);
  }
  ellipse(ctx, 22, 13.6, 5, 3.5);
  fill(ctx, lin(ctx, 0, 10, 0, 17, ['#ffffff', '#dfe4f6']));
  stroke(ctx, '#3a3f5e', 1.3);
  dot(ctx, 26, 11.4, 3.3, '#3a3f5e');
  dot(ctx, 26, 11.4, 2.4, '#ffffff');
  poly(ctx, [[28, 10.6], [32.4, 12.4], [28, 13.4]]);
  fill(ctx, '#ffb020');
  stroke(ctx, '#a85a00', 0.9);
  dot(ctx, 26.6, 10.9, 0.8, '#1a1a2a');
}
function gullShadow(ctx) {
  for (const d of [-1, 1]) {
    gullWing(ctx, d);
    fill(ctx, 'rgba(10,40,80,1)');
  }
}

// 나비 (위에서 본 모습. MapScene이 좌우로 눌러 날갯짓을 만든다)
function butterfly(c1, c2) {
  return (ctx) => {
    const line = dim(c2, 0.62);
    for (const d of [-1, 1]) {
      const X = (v) => 14 + d * v;
      const fore = () => {
        ctx.beginPath();
        ctx.moveTo(X(0.8), 10.4);
        ctx.bezierCurveTo(X(3), 2, X(11.5), -0.6, X(12.8), 3.6);
        ctx.bezierCurveTo(X(13.6), 7.4, X(8.5), 11.6, X(0.8), 11.6);
        ctx.closePath();
      };
      const hind = () => {
        ctx.beginPath();
        ctx.moveTo(X(0.8), 11);
        ctx.bezierCurveTo(X(7.5), 10.4, X(11.6), 13, X(10.2), 17);
        ctx.bezierCurveTo(X(8.8), 20.6, X(3.4), 19.6, X(0.8), 13.4);
        ctx.closePath();
      };
      for (const [p, fx, fy, rx, ry] of [[hind, 5.6, 14.6, 3.6, 3.3], [fore, 6.4, 6.4, 5, 3.5]]) {
        p();
        stroke(ctx, line, 2.2);
        p();
        fill(ctx, c2);
        clipped(ctx, p, () => {
          ellipse(ctx, X(fx), fy, rx, ry, -d * 0.4);
          fill(ctx, rad(ctx, X(fx - 1), fy - 1, 0, rx * 1.1, [lit(c1, 0.6), c1]));
        });
      }
      dot(ctx, X(10.6), 3.9, 1.15, '#ffffff');
      dot(ctx, X(8.2), 16.6, 0.9, '#ffffff');
    }
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(14, 4.6);
      ctx.quadraticCurveTo(14 + d * 1.6, 1.8, 14 + d * 3.4, 0.9);
      stroke(ctx, '#3a2a40', 0.9);
    }
    rrect(ctx, 12.9, 5, 2.2, 13, 1.1);
    fill(ctx, '#3a2a40');
    dot(ctx, 14, 4.8, 1.6, '#3a2a40');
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

// 지역 팻말 (글자는 MapScene이 판 가운데에 쓴다)
function sign(ctx) {
  for (const x of [44, 166]) {
    ground(ctx, x + 2, 114, 17, 5, '#0a2a10', 0.5);
    rrect(ctx, x - 6, 54, 12, 60, 3);
    fill(ctx, woodX(ctx, x - 6, x + 6));
    stroke(ctx, WOOD.line, 2);
    // 판 그림자
    ctx.fillStyle = lin(ctx, 0, 68, 0, 82, [rgba(WOOD.line, 0.6), rgba(WOOD.line, 0)]);
    ctx.fillRect(x - 5, 68, 10, 14);
    seg(ctx, x - 2.6, 86, x - 2.8, 108, 'rgba(255,224,176,0.5)', 1.3);
  }
  const board = () => rrect(ctx, 8, 12, 194, 54, 11);
  rrect(ctx, 5, 9, 200, 60.5, 13.5);
  fill(ctx, WOOD.line);
  board();
  fill(ctx, lin(ctx, 0, 12, 0, 66, ['#f4bc7c', '#d4945c', '#a86c3c']));
  clipped(ctx, board, () => {
    // 널빤지 세 장
    for (const y of [30.5, 48.5]) {
      seg(ctx, 8, y, 202, y, 'rgba(96,52,16,0.42)', 1.4);
      seg(ctx, 8, y + 1.5, 202, y + 1.5, 'rgba(255,226,170,0.35)', 1.1);
    }
    // 나뭇결과 옹이
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(110,60,20,0.3)';
    for (const [x0, x1, y] of [[30, 92, 22], [112, 176, 40], [38, 88, 58], [126, 186, 23], [26, 70, 41]]) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.bezierCurveTo(x0 + 20, y - 2.5, x1 - 20, y + 2.5, x1, y);
      ctx.stroke();
    }
    for (const [x, y] of [[152, 57.5], [74, 21]]) {
      ellipse(ctx, x, y, 5, 2.6);
      stroke(ctx, 'rgba(110,60,20,0.38)', 1.1);
      ellipse(ctx, x, y, 2, 1);
      fill(ctx, 'rgba(110,60,20,0.38)');
    }
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(8, 12, 194, 5.5);
    ctx.fillStyle = lin(ctx, 0, 56, 0, 66, ['rgba(96,52,16,0)', 'rgba(96,52,16,0.42)']);
    ctx.fillRect(8, 56, 194, 10);
    ctx.fillStyle = lin(ctx, 150, 0, 202, 0, ['rgba(96,52,16,0)', 'rgba(96,52,16,0.22)']);
    ctx.fillRect(150, 12, 52, 54);
  });
  // 쇠 띠와 못
  for (const x of [20, 190]) {
    rrect(ctx, x - 5.5, 14.5, 11, 49, 4);
    fill(ctx, lin(ctx, x - 5.5, 0, x + 5.5, 0, ['#c88448', '#96592a', '#70401c']));
    stroke(ctx, WOOD.line, 1.6);
    seg(ctx, x - 2.8, 19, x - 2.8, 59, 'rgba(255,214,160,0.5)', 1.2);
    for (const y of [23, 55]) bead(ctx, x, y, 2.6, GOLD, '#6a4a00', 0.9);
  }
}

// ---------- 레벨 버튼 ----------

function pedestal(ctx) {
  ellipse(ctx, 60, 35, 53, 18);
  fill(ctx, 'rgba(10,30,20,0.38)');
  ellipse(ctx, 60, 30.5, 48, 17);
  fill(ctx, lin(ctx, 12, 0, 108, 0, [[0, '#8088ac'], [0.25, '#a4aace'], [1, '#4e5478']]));
  stroke(ctx, STONE.line, 2.4);
  ellipse(ctx, 60, 25, 48, 15);
  fill(ctx, lin(ctx, 12, 10, 108, 40, ['#ffffff', '#d6daee', '#a2a8c8']));
  stroke(ctx, STONE.line, 2.4);
  ellipse(ctx, 60, 25.9, 38.5, 11.2);
  stroke(ctx, 'rgba(96,104,150,0.4)', 1.4);
  ellipse(ctx, 60, 25, 38.5, 11.2);
  stroke(ctx, 'rgba(255,255,255,0.75)', 1.6);
}

// 흰색에 가까운 색은 푸른 그늘, 나머지는 dim()
function shade(c, t) {
  const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return Math.max(...v) - Math.min(...v) < 40 ? rgbMix(v, [92, 104, 180], t) : dim(c, t);
}
function rgbMix(a, b, t) {
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// 레벨 버튼: 두툼한 고리(테두리) 안에 볼록한 유리 단추. 숫자·자물쇠는 MapScene이 위에 그린다
export function makeNodeTex(scene, fillC, ringC) {
  const key = `nd_${fillC.slice(1)}_${ringC.slice(1)}`;
  canvasTex(scene, key, 96, 96, (ctx) => {
    const cx = 48, cy = 46, R = 34;
    // 바깥 테두리
    circle(ctx, cx, cy + 2.6, R + 6.2);
    fill(ctx, '#151a3c');
    // 고리: 옆면(두께) → 윗면
    circle(ctx, cx, cy + 2.4, R + 4);
    fill(ctx, shade(ringC, 0.5));
    circle(ctx, cx, cy - 0.6, R + 4);
    fill(ctx, lin(ctx, cx - R * 0.7, cy - R, cx + R * 0.7, cy + R, [lit(ringC, 0.8), lit(ringC, 0.25), ringC, shade(ringC, 0.22)]));
    ctx.beginPath();
    ctx.arc(cx, cy - 0.6, R + 2.1, Math.PI * 1.05, Math.PI * 1.62);
    stroke(ctx, 'rgba(255,255,255,0.95)', 1.7);
    // 고리 안쪽 홈
    circle(ctx, cx, cy - 0.6, R + 0.2);
    fill(ctx, dim(fillC, 0.62));
    // 단추 옆면 → 얼굴
    circle(ctx, cx, cy + 0.5, R - 1.6);
    fill(ctx, dim(fillC, 0.4));
    const face = () => circle(ctx, cx, cy - 1.8, R - 2.4);
    face();
    fill(ctx, rad(ctx, cx - R * 0.3, cy - R * 0.5, 1, R * 1.5, [[0, lit(fillC, 0.5)], [0.42, fillC], [1, dim(fillC, 0.3)]], cx, cy));
    clipped(ctx, face, () => {
      // 아래쪽 반사광
      softSpot(ctx, cx, cy + R * 0.66, R * 0.84, R * 0.36, lit(fillC, 0.7), 0.8);
      // 가장자리 안쪽 어두운 띠 (볼록해 보이게)
      circle(ctx, cx, cy - 1.8, R - 3.2);
      stroke(ctx, rgba(dim(fillC, 0.45), 0.35), 2.4);
      // 위쪽 유리 윤 (숫자가 놓이는 가운데는 비워 둔다)
      ellipse(ctx, cx, cy - R * 0.6, R * 0.76, R * 0.34);
      fill(ctx, lin(ctx, 0, cy - R * 0.94, 0, cy - R * 0.26, ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.08)']));
    });
    dot(ctx, cx - R * 0.56, cy - R * 0.42, 3.1, 'rgba(255,255,255,0.95)');
    dot(ctx, cx - R * 0.7, cy - R * 0.16, 1.5, 'rgba(255,255,255,0.8)');
  });
  return key;
}


// ---------- 사막 (41~60) ----------
const CACT = { line: '#1d4a22', light: '#c2f08e', mid: '#5cbf5a', dark: '#2a8240' };
// 둥근 통 모양 줄기: 굵은 선을 겹쳐 칠해 오른쪽·아래는 그늘, 왼쪽 위는 빛
function tubes(ctx, parts, pal) {
  for (const [p, w] of parts) {
    p();
    stroke(ctx, pal.line, w + 5.2);
  }
  for (const [p, w] of parts) {
    p();
    stroke(ctx, pal.dark, w);
    for (const [k, off, c] of [[0.78, 0.1, pal.mid], [0.36, 0.2, lit(pal.mid, 0.3)], [0.13, 0.26, pal.light]]) {
      ctx.save();
      ctx.translate(-w * off, -w * off * 0.7);
      p();
      stroke(ctx, c, w * k);
      ctx.restore();
    }
  }
}
function spine(ctx, x, y) {
  dot(ctx, x, y + 0.5, 1.5, rgba(CACT.line, 0.45));
  dot(ctx, x, y, 1.15, '#fff8dc');
}
function cactus(ctx) {
  ground(ctx, 37, 106, 30, 7, '#7a4a14', 0.45);
  const armL = () => {
    ctx.beginPath();
    ctx.moveTo(34, 72);
    ctx.lineTo(23, 72);
    ctx.quadraticCurveTo(16.5, 72, 16.5, 65.5);
    ctx.lineTo(16.5, 46);
  };
  const armR = () => {
    ctx.beginPath();
    ctx.moveTo(40, 60);
    ctx.lineTo(51, 60);
    ctx.quadraticCurveTo(57.5, 60, 57.5, 53.5);
    ctx.lineTo(57.5, 34);
  };
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(37, 96);
    ctx.lineTo(37, 30);
  };
  tubes(ctx, [[armL, 13], [armR, 13], [body, 20]], CACT);
  // 팔이 몸에 붙는 곳의 그늘
  seg(ctx, 48.2, 55, 48.2, 65, rgba(CACT.line, 0.35), 2);
  seg(ctx, 26.4, 67, 26.4, 77, rgba(CACT.line, 0.3), 1.6);
  // 세로 골
  for (const x of [33.4, 41.2]) {
    seg(ctx, x, 30, x, 96, rgba(CACT.dark, 0.6), 1.3);
    seg(ctx, x - 1.4, 32, x - 1.4, 95, rgba(CACT.light, 0.3), 1);
  }
  seg(ctx, 16.5, 46, 16.5, 64, rgba(CACT.dark, 0.5), 1.1);
  seg(ctx, 57.5, 34, 57.5, 52, rgba(CACT.dark, 0.5), 1.1);
  // 가시
  for (let y = 38; y < 98; y += 13) {
    spine(ctx, 29.6, y);
    spine(ctx, 44.8, y + 6);
    spine(ctx, 37.4, y + 3);
  }
  for (const y of [50, 61]) spine(ctx, 13.2, y);
  for (const y of [38, 49]) spine(ctx, 60.6, y);
  sandDrift(ctx, 37, 109, 40, 7);
  flowerHead(ctx, 37, 20.5, '#ff7ab0', 5.4);
  flowerHead(ctx, 57.5, 28.5, '#ffd23f', 3.2);
}
function cactusRound(ctx) {
  ground(ctx, 30, 50, 27, 6, '#7a4a14', 0.45);
  for (const [x, y, rx, ry] of [[22, 34, 17, 16], [44, 40, 11, 10]]) {
    ellipse(ctx, x, y, rx + 2.6, ry + 2.6);
    fill(ctx, CACT.line);
    ellipse(ctx, x, y, rx, ry);
    fill(ctx, rad(ctx, x - rx * 0.35, y - ry * 0.45, 0, rx * 1.35, [CACT.light, CACT.mid, CACT.dark]));
    clipped(ctx, () => ellipse(ctx, x, y, rx, ry), () => {
      // 세로 골 (가운데 한 줄 + 양옆 반달) — 골 옆에 밝은 줄
      for (const [f, dx] of [[0, 0], [0.55, -1], [0.55, 1], [0.92, -1], [0.92, 1]]) {
        for (const [off, c, w] of [[0, rgba(CACT.dark, 0.65), 1.3], [-1.4, rgba(CACT.light, 0.35), 1]]) {
          ctx.beginPath();
          if (f === 0) {
            ctx.moveTo(x + off, y - ry);
            ctx.lineTo(x + off, y + ry);
          } else ctx.ellipse(x + off, y, rx * f, ry + 1, 0, -Math.PI / 2, Math.PI / 2, dx < 0);
          stroke(ctx, c, w);
        }
      }
      softSpot(ctx, x + rx * 0.5, y + ry * 0.7, rx, ry * 0.7, CACT.line, 0.4);
    });
    ellipse(ctx, x - rx * 0.38, y - ry * 0.5, rx * 0.3, ry * 0.2, -0.5);
    fill(ctx, 'rgba(255,255,255,0.55)');
    for (const [fx, fy] of [[-0.55, 0.1], [0.3, -0.35], [0.28, 0.4], [-0.2, 0.55], [0.72, 0.05]]) spine(ctx, x + rx * fx, y + ry * fy);
  }
  sandDrift(ctx, 30, 52.5, 44, 4.5);
  flowerHead(ctx, 22, 19, '#ffd23f', 4.6);
  flowerHead(ctx, 45, 30, '#ff7a5a', 3.5);
}
// 마른 풀 포기: 잎을 두 겹으로 (뒤는 짙게, 앞은 밝게), 이삭 두 개
function dryBush(ctx) {
  softSpot(ctx, 26, 36, 22, 4.6, '#7a4a14', 0.42);
  const blade = (dx, h, bend, wd, col) => {
    const bx = 26 + dx * 0.3, tx = 26 + dx + bend, ty = 36 - h;
    const mx = 26 + dx * 0.62, my = 36 - h * 0.6;
    ctx.beginPath();
    ctx.moveTo(bx - wd, 36.5);
    ctx.quadraticCurveTo(mx - wd * 0.8, my, tx, ty);
    ctx.quadraticCurveTo(mx + wd * 0.9, my + 1, bx + wd, 36.5);
    ctx.closePath();
    fill(ctx, lin(ctx, 0, ty, 0, 37, [lit(col, 0.4), col, dim(col, 0.28)]));
    stroke(ctx, '#8a561a', 1.3);
    return [tx, ty];
  };
  for (const [dx, h, bend] of [[-17, 14, -5], [-9, 24, -5], [3, 30, 2], [11, 22, 6], [17, 13, 6]]) blade(dx, h, bend, 2.5, '#c8923a');
  const tips = [];
  for (const [dx, h, bend] of [[-13, 17, -7], [-4, 27, -3], [7, 25, 5], [14, 16, 8], [1, 18, 0]]) tips.push(blade(dx, h, bend, 2.7, '#f4cc66'));
  for (const [i, a] of [[1, -0.5], [2, 0.5]]) {
    const [x, y] = tips[i];
    ellipse(ctx, x, y - 1, 2.2, 4, a);
    fill(ctx, lin(ctx, 0, y - 5, 0, y + 3, ['#fff6cc', '#eec060']));
    stroke(ctx, '#8a561a', 1.1);
  }
  ellipse(ctx, 26, 36.6, 9, 2.4);
  fill(ctx, lin(ctx, 0, 34, 0, 39, ['#ffe6ae', '#efbf78']));
}

// ---------- 눈꽃 설산 ----------

const SNOW_PINE = { line: '#123a3a', light: '#7ad0b0', mid: '#2a8a74', dark: '#145448' };

// 눈사람: 몸 두 덩이 + 모자 + 줄무늬 목도리 + 당근 코
function snowman(ctx) {
  const SL = '#46669a';
  ground(ctx, 40, 104, 31, 7, '#3a5a8a', 0.42);
  // 나뭇가지 팔
  for (const [w, c] of [[4.6, WOOD.line], [2.4, '#9a6234']]) {
    ctx.beginPath();
    ctx.moveTo(21, 68);
    ctx.lineTo(5, 55);
    ctx.moveTo(10.5, 59.5);
    ctx.lineTo(8, 50.5);
    ctx.moveTo(12.5, 61);
    ctx.lineTo(3.5, 63);
    ctx.moveTo(59, 68);
    ctx.lineTo(75, 56);
    ctx.moveTo(70, 59.8);
    ctx.lineTo(74.5, 51);
    stroke(ctx, c, w);
  }
  for (const [y, r] of [[78, 26], [43, 19]]) {
    dot(ctx, 40, y, r + 2.6, SL);
    circle(ctx, 40, y, r);
    fill(ctx, rad(ctx, 40 - r * 0.4, y - r * 0.5, 0, r * 1.5, ['#ffffff', '#f2f8ff', '#bcd2f0']));
    clipped(ctx, () => circle(ctx, 40, y, r), () => {
      softSpot(ctx, 40 + r * 0.45, y + r * 0.7, r * 1.05, r * 0.6, '#7a9ad6', 0.5);
      ctx.beginPath();
      ctx.arc(40, y, r - 2, Math.PI * 1.08, Math.PI * 1.5);
      stroke(ctx, 'rgba(255,255,255,0.95)', 2.2);
    });
  }
  // 발밑 눈
  ellipse(ctx, 40, 103.5, 24, 4.2);
  fill(ctx, lin(ctx, 0, 100, 0, 108, ['#ffffff', '#d2e2f8']));
  // 단추
  for (const y of [72, 84.5]) bead(ctx, 40, y, 2.9, ['#6a6a96', '#2a2a48', '#14142a']);
  // 목도리
  const SC = { line: '#7a1030', light: '#ff8a9c', mid: '#ee3a5a', dark: '#b81e44' };
  const tail = () => poly(ctx, [[44.5, 61], [54, 62.5], [52.5, 83], [43.5, 81.5]]);
  tail();
  fill(ctx, lin(ctx, 44, 0, 54, 0, [SC.mid, SC.dark]));
  clipped(ctx, tail, () => {
    ctx.fillStyle = '#ffd6de';
    ctx.fillRect(42, 70.5, 14, 3);
    ctx.fillRect(42, 76.5, 14, 3);
  });
  tail();
  stroke(ctx, SC.line, 1.7);
  for (const x of [45.5, 48.4, 51.2]) seg(ctx, x, 82.4, x - 0.3, 85.6, SC.line, 1.3);
  const wrap = () => {
    ctx.beginPath();
    ctx.moveTo(21.5, 55);
    ctx.quadraticCurveTo(40, 63.5, 58.5, 55);
    ctx.lineTo(59.5, 62.5);
    ctx.quadraticCurveTo(40, 71.5, 20.5, 62.5);
    ctx.closePath();
  };
  wrap();
  fill(ctx, lin(ctx, 0, 55, 0, 70, [SC.light, SC.mid, SC.dark]));
  clipped(ctx, wrap, () => {
    for (const x of [27, 37, 47, 57]) seg(ctx, x + 2, 52, x - 2.5, 72, '#ffd6de', 2.8);
  });
  wrap();
  stroke(ctx, SC.line, 1.8);
  // 모자 (살짝 기울어짐)
  ctx.save();
  ctx.translate(40, 25);
  ctx.rotate(-0.1);
  rrect(ctx, -11.5, -22, 23, 21, 4);
  fill(ctx, lin(ctx, -11.5, 0, 11.5, 0, [[0, '#4a4a74'], [0.25, '#7a7aa8'], [0.6, '#38385e'], [1, '#1e1e3a']]));
  stroke(ctx, '#14142a', 1.8);
  ctx.fillStyle = '#ee3a5a';
  ctx.fillRect(-10.6, -8.6, 21.2, 4.6);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-10.6, -8.6, 21.2, 1.5);
  rrect(ctx, -17.5, -3.6, 35, 6.8, 3.2);
  fill(ctx, lin(ctx, 0, -3.6, 0, 3.2, ['#5a5a86', '#24243e']));
  stroke(ctx, '#14142a', 1.8);
  ctx.restore();
  // 볼
  for (const [x, y] of [[29.5, 46], [50, 47]]) {
    ellipse(ctx, x, y, 3.6, 2.4);
    fill(ctx, 'rgba(255,130,160,0.4)');
  }
  // 눈·입
  for (const x of [33.5, 46.5]) {
    dot(ctx, x, 39.5, 2.6, '#1a1a2a');
    dot(ctx, x - 0.8, 38.7, 0.9, '#ffffff');
  }
  for (const [x, y] of [[33, 49.6], [36.4, 51.6], [40.2, 52.3], [44, 51.6]]) dot(ctx, x, y, 1.15, '#1a1a2a');
  // 당근 코
  poly(ctx, [[39.5, 42], [55.5, 46], [39.8, 47.4]]);
  fill(ctx, lin(ctx, 0, 42, 0, 47.4, ['#ffb850', '#ff7a1a']));
  stroke(ctx, '#a84a08', 1.3);
}

// ---------- 새로 넣은 것 ----------

// 물 위의 거품 덩이
function foam(ctx, list) {
  for (const [x, y, r] of list) dot(ctx, x, y + 0.8, r + 1, 'rgba(120,180,240,0.7)');
  for (const [x, y, r] of list) dot(ctx, x, y, r, '#ffffff');
}

// 부표 (바다에 띄우는 빨간 등)
function buoy(ctx) {
  ellipse(ctx, 26, 65, 22, 6);
  fill(ctx, 'rgba(10,40,90,0.3)');
  circle(ctx, 30, 12, 12);
  fill(ctx, rad(ctx, 30, 12, 1, 12, [rgba('#fff4b0', 0.8), rgba('#ffd060', 0)]));
  ctx.save();
  ctx.translate(26, 63);
  ctx.rotate(0.1);
  // 등 받침대
  for (const d of [-1, 1]) seg(ctx, d * 5, -31, d * 2.6, -45, IRON.line, 2.4);
  seg(ctx, -3.8, -38, 3.8, -38, IRON.line, 1.8);
  rrect(ctx, -4.6, -49, 9.2, 4.4, 1.6);
  fill(ctx, IRON.mid);
  stroke(ctx, IRON.line, 1.3);
  bead(ctx, 0, -52.6, 4.6, ['#ffffff', '#ffe680', '#ffa820'], '#8a5a00', 1.3);
  // 몸
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-15, -1);
    ctx.lineTo(-6.5, -31);
    ctx.lineTo(6.5, -31);
    ctx.lineTo(15, -1);
    ctx.quadraticCurveTo(0, 4, -15, -1);
    ctx.closePath();
  };
  body();
  fill(ctx, lin(ctx, -15, 0, 15, 0, [[0, '#f0504a'], [0.25, '#ff9886'], [0.6, '#ee3a3a'], [1, '#a2161e']]));
  clipped(ctx, body, () => {
    ctx.fillStyle = lin(ctx, -15, 0, 15, 0, [[0, '#e8ecf8'], [0.25, '#ffffff'], [0.6, '#eef0f8'], [1, '#a8b0cc']]);
    ctx.beginPath();
    ctx.moveTo(-20, -11);
    ctx.quadraticCurveTo(0, -8, 20, -11);
    ctx.lineTo(20, -21);
    ctx.quadraticCurveTo(0, -18, -20, -21);
    ctx.fill();
  });
  body();
  stroke(ctx, RED.line, 2.4);
  rrect(ctx, -8.5, -34, 17, 5, 2.4);
  fill(ctx, lin(ctx, 0, -34, 0, -29, [IRON.light, IRON.dark]));
  stroke(ctx, IRON.line, 1.4);
  // 뜨는 고리
  rrect(ctx, -18, -5.5, 36, 9, 4.5);
  fill(ctx, lin(ctx, 0, -5.5, 0, 3.5, ['#fff0a0', '#ffc02a', '#d88a10']));
  stroke(ctx, '#7a4a00', 2);
  seg(ctx, -13, -3.2, 8, -3.2, 'rgba(255,255,255,0.7)', 1.3);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(26, 66, 20, 4.6, 0, 0.1, Math.PI - 0.1);
  stroke(ctx, 'rgba(255,255,255,0.92)', 2.4);
  foam(ctx, [[8, 66, 2.2], [45, 65, 2]]);
}

// 노 젓는 작은 배 (노 두 개, 안에 물고기 양동이)
function rowboat(ctx) {
  ellipse(ctx, 46, 45, 42, 7.5);
  fill(ctx, 'rgba(10,40,90,0.3)');
  // 뒤쪽 노
  const oar = (x0, y0, x1, y1) => {
    seg(ctx, x0, y0, x1, y1, WOOD.line, 4.2);
    seg(ctx, x0, y0, x1, y1, '#e2b070', 2.2);
    const a = Math.atan2(y1 - y0, x1 - x0);
    ellipse(ctx, x1 + Math.cos(a) * 5, y1 + Math.sin(a) * 5, 7.5, 3.6, a);
    fill(ctx, lin(ctx, 0, y1 - 6, 0, y1 + 6, ['#f4c888', '#b87440']));
    stroke(ctx, WOOD.line, 1.6);
  };
  oar(54, 24, 80, 8);
  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(5, 21);
    ctx.quadraticCurveTo(46, 31, 87, 19);
    ctx.quadraticCurveTo(82, 37, 66, 44);
    ctx.lineTo(24, 44);
    ctx.quadraticCurveTo(9, 40, 5, 21);
    ctx.closePath();
  };
  const rim = () => {
    ctx.beginPath();
    ctx.moveTo(5, 21);
    ctx.quadraticCurveTo(46, 12.5, 87, 19);
    ctx.quadraticCurveTo(46, 31, 5, 21);
    ctx.closePath();
  };
  hull();
  fill(ctx, lin(ctx, 0, 22, 0, 46, [[0, '#f0b070'], [0.5, '#b87440'], [1, '#6e4220']]));
  clipped(ctx, hull, () => {
    const band = (dy) => {
      ctx.beginPath();
      ctx.moveTo(3, 21 + dy);
      ctx.quadraticCurveTo(46, 31 + dy, 89, 19 + dy);
    };
    band(4);
    stroke(ctx, TEAL.mid, 5);
    band(1.8);
    stroke(ctx, TEAL.light, 1.4);
    band(11.5);
    stroke(ctx, rgba(WOOD.line, 0.4), 1.2);
    band(16.5);
    stroke(ctx, rgba(WOOD.line, 0.4), 1.2);
    ctx.fillStyle = lin(ctx, 62, 0, 90, 0, [rgba(WOOD.line, 0), rgba(WOOD.line, 0.35)]);
    ctx.fillRect(62, 16, 28, 30);
    ctx.fillStyle = lin(ctx, 0, 37, 0, 45, ['rgba(40,110,200,0)', 'rgba(40,110,200,0.4)']);
    ctx.fillRect(0, 37, 92, 9);
  });
  hull();
  stroke(ctx, WOOD.line, 2.6);
  // 배 안쪽
  rim();
  fill(ctx, lin(ctx, 0, 13, 0, 30, ['#6a3c1c', '#96602e']));
  clipped(ctx, rim, () => {
    // 앉는 널
    poly(ctx, [[36, 10], [50, 10], [52, 32], [38, 32]]);
    fill(ctx, lin(ctx, 36, 0, 52, 0, ['#f4c888', '#d09a5a']));
    stroke(ctx, WOOD.line, 1.4);
    // 양동이
    rrect(ctx, 62, 15, 10, 9, 2);
    fill(ctx, lin(ctx, 62, 0, 72, 0, ['#c8d4f0', '#7a86b0']));
    stroke(ctx, IRON.line, 1.2);
    ellipse(ctx, 67, 15.4, 4.2, 1.6);
    fill(ctx, '#5cc0f0');
  });
  rim();
  stroke(ctx, WOOD.line, 4.6);
  rim();
  stroke(ctx, '#f6cc8e', 2.2);
  oar(36, 25, 10, 9);
  ctx.beginPath();
  ctx.ellipse(46, 45.5, 39, 5, 0, 0.08, Math.PI - 0.08);
  stroke(ctx, 'rgba(255,255,255,0.92)', 2.4);
  foam(ctx, [[82, 43.5, 2.2], [11, 44.5, 2]]);
}

// 고래 꼬리 (물 위로 솟은 꼬리와 물보라)
function whaleTail(ctx) {
  const W = { line: '#12305e', light: '#8ecbff', mid: '#3a86de', dark: '#1e4ea4' };
  ellipse(ctx, 46, 61, 34, 7.5);
  fill(ctx, 'rgba(10,40,90,0.3)');
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(37, 62);
    ctx.quadraticCurveTo(40, 44, 42.5, 35);
    ctx.quadraticCurveTo(29, 35.5, 17, 27);
    ctx.quadraticCurveTo(7, 19.5, 5, 8);
    ctx.quadraticCurveTo(22, 9.5, 34, 16);
    ctx.quadraticCurveTo(42, 20, 46, 27.5);
    ctx.quadraticCurveTo(50, 20, 58, 16);
    ctx.quadraticCurveTo(70, 9.5, 87, 8);
    ctx.quadraticCurveTo(85, 19.5, 75, 27);
    ctx.quadraticCurveTo(63, 35.5, 49.5, 35);
    ctx.quadraticCurveTo(52, 44, 55, 62);
    ctx.closePath();
  };
  tail();
  fill(ctx, lin(ctx, 12, 6, 70, 62, [W.light, W.mid, W.dark]));
  clipped(ctx, tail, () => {
    // 오른쪽 꼬리날개는 그늘
    poly(ctx, [[46, 24], [92, 0], [92, 70], [48, 70]]);
    fill(ctx, rgba(W.dark, 0.4));
    // 아래쪽(배 쪽)의 밝은 무늬
    ctx.beginPath();
    ctx.moveTo(41, 64);
    ctx.quadraticCurveTo(43, 48, 46, 38);
    ctx.quadraticCurveTo(49, 48, 51, 64);
    fill(ctx, 'rgba(214,238,255,0.5)');
    ctx.beginPath();
    ctx.moveTo(9, 11);
    ctx.quadraticCurveTo(22, 12.5, 33, 18.5);
    ctx.quadraticCurveTo(39, 21.5, 43, 27);
    stroke(ctx, 'rgba(255,255,255,0.65)', 2.2);
    ctx.fillStyle = lin(ctx, 0, 48, 0, 62, ['rgba(18,48,94,0)', 'rgba(18,48,94,0.4)']);
    ctx.fillRect(30, 48, 32, 16);
  });
  tail();
  stroke(ctx, W.line, 2.6);
  // 물보라
  foam(ctx, [[33, 60, 5], [46, 62.5, 6.2], [59, 60, 5], [39.5, 57, 3.8], [52.5, 57, 3.8], [24, 63, 3.2], [68, 63, 3.2]]);
  for (const [x, y, r] of [[20, 44, 2.2], [72, 42, 2], [27, 36, 1.5], [66, 50, 1.6], [14, 54, 1.6], [78, 53, 1.5]]) {
    dot(ctx, x, y + 0.5, r + 0.9, 'rgba(60,130,220,0.7)');
    dot(ctx, x, y, r, '#ffffff');
  }
  ctx.beginPath();
  ctx.ellipse(46, 63.5, 36, 6, 0, 0.1, Math.PI - 0.1);
  stroke(ctx, 'rgba(255,255,255,0.9)', 2.2);
}

// 뛰어오른 돌고래 (오른쪽을 본다)
function dolphin(ctx) {
  const D = { line: '#143a6a', light: '#a6e2ff', mid: '#4aa8ec', dark: '#2472c6' };
  ellipse(ctx, 54, 63, 34, 5.5);
  fill(ctx, 'rgba(10,40,90,0.28)');
  // 몸 굵기: 꼬리 자루 → 통통한 몸 → 둥근 머리 → 짧은 부리
  const KEY = [[0, 2.8], [0.1, 4.6], [0.3, 9.4], [0.5, 11.6], [0.7, 11], [0.8, 9.6], [0.87, 7], [0.91, 4], [0.95, 3], [1, 2.4]];
  const w = (t) => {
    for (let k = 1; k < KEY.length; k++) {
      if (t <= KEY[k][0]) {
        const u = (t - KEY[k - 1][0]) / (KEY[k][0] - KEY[k - 1][0]), s = u * u * (3 - 2 * u);
        return KEY[k - 1][1] + (KEY[k][1] - KEY[k - 1][1]) * s;
      }
    }
    return 2.4;
  };
  const N = 44;
  const [A, B, S] = ribbon([19, 50], [44, -9], [87, 41], w, w, N);
  const I = (t) => Math.round(t * N);
  const at = (i, k) => [S[i][0] - S[i][2] * k, S[i][1] - S[i][3] * k]; // k > 0: 등 쪽
  const tan = (i) => [S[i][3], -S[i][2]];
  const fin = (base, pts, style) => {
    // pts: [앞뒤(몸 방향), 바깥쪽] 으로 적은 점 4개 (시작, 조절점, 끝, 조절점)
    const [x, y, tx, ty, nx, ny] = base;
    const P = ([a, b]) => [x + tx * a + nx * b, y + ty * a + ny * b];
    const [p0, c0, p1, c1, p2] = pts.map(P);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(c0[0], c0[1], p1[0], p1[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], p2[0], p2[1]);
    ctx.closePath();
    fill(ctx, style);
    stroke(ctx, D.line, 2.3);
  };
  // 꼬리지느러미
  {
    const [x, y] = S[0], [nx, ny] = [S[0][2], S[0][3]], [tx, ty] = tan(0);
    ctx.beginPath();
    ctx.moveTo(x + tx * 5, y + ty * 5);
    ctx.quadraticCurveTo(x - nx * 6 - tx * 1, y - ny * 6 - ty * 1, x - nx * 13 - tx * 7, y - ny * 13 - ty * 7);
    ctx.quadraticCurveTo(x - nx * 4 - tx * 5, y - ny * 4 - ty * 5, x - tx * 2, y - ty * 2);
    ctx.quadraticCurveTo(x + nx * 4 - tx * 5, y + ny * 4 - ty * 5, x + nx * 13 - tx * 7, y + ny * 13 - ty * 7);
    ctx.quadraticCurveTo(x + nx * 6 - tx * 1, y + ny * 6 - ty * 1, x + tx * 5, y + ty * 5);
    ctx.closePath();
    fill(ctx, lin(ctx, 6, 42, 30, 62, [D.mid, D.dark]));
    stroke(ctx, D.line, 2.3);
  }
  // 등지느러미
  {
    const i = I(0.44), [x, y] = at(i, w(0.44) - 1.5), [tx, ty] = tan(i);
    fin([x, y, tx, ty, -S[i][2], -S[i][3]], [[-8, 0], [-3, 8], [-9, 13], [4, 6], [8, 0]], lin(ctx, x - 8, y - 12, x + 8, y, [D.mid, D.dark]));
  }
  // 몸
  ribbonPath(ctx, A, B);
  stroke(ctx, D.line, 5);
  ribbonPath(ctx, A, B);
  fill(ctx, lin(ctx, 30, 6, 62, 58, [D.light, D.mid, D.dark]));
  clipped(ctx, () => ribbonPath(ctx, A, B), () => {
    // 흰 배: 꼬리 쪽과 턱 쪽으로 갈수록 가늘어진다
    const belly = S.map((s, i) => {
      const t = i / N, u = Math.max(0, Math.min(1, (t - 0.1) / 0.84)), k = w(t) * (1 - 0.72 * Math.sin(Math.PI * u) ** 0.7);
      return [s[0] + s[2] * k, s[1] + s[3] * k];
    });
    ribbonPath(ctx, A, belly);
    fill(ctx, '#f6fcff');
    // 등의 윤
    ctx.beginPath();
    for (let i = I(0.22); i <= I(0.74); i++) {
      const [x, y] = at(i, w(i / N) * 0.56);
      if (i === I(0.22)) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    stroke(ctx, 'rgba(255,255,255,0.65)', 2.2);
  });
  // 가슴지느러미
  {
    const i = I(0.66), [x, y] = at(i, -w(0.66) * 0.42), [tx, ty] = tan(i);
    fin([x, y, tx, ty, S[i][2], S[i][3]], [[5, 0], [1, 8], [-9, 11], [-4, 3], [-5, 0]], lin(ctx, x - 8, y, x + 6, y + 12, [D.mid, D.dark]));
  }
  // 눈·볼·입
  {
    const [x, y] = at(I(0.81), 2.6);
    dot(ctx, x, y, 2.4, '#0c1c3c');
    dot(ctx, x - 0.8, y - 0.8, 0.85, '#ffffff');
    const [cx, cy] = at(I(0.8), -3.4);
    ellipse(ctx, cx, cy, 2.8, 1.9);
    fill(ctx, 'rgba(255,130,165,0.55)');
    const [m0x, m0y] = at(I(0.985), -0.4), [m1x, m1y] = at(I(0.9), -1.6), [m2x, m2y] = at(I(0.86), -4.4);
    ctx.beginPath();
    ctx.moveTo(m0x, m0y);
    ctx.quadraticCurveTo(m1x, m1y, m2x, m2y);
    stroke(ctx, D.line, 1.3);
  }
  // 물보라 (뛰어오른 자리)
  foam(ctx, [[13, 62, 4.6], [23, 63.5, 5.2], [5.5, 64, 3.2], [32, 64, 3.6], [38.5, 65, 2.4]]);
  for (const [x, y, r] of [[4, 50, 1.8], [31, 53, 1.6], [9, 41, 1.4], [37, 59, 1.4]]) {
    dot(ctx, x, y + 0.5, r + 0.9, 'rgba(60,130,220,0.7)');
    dot(ctx, x, y, r, '#ffffff');
  }
  ctx.beginPath();
  ctx.ellipse(20, 65.5, 21, 4, 0, 0.1, Math.PI - 0.1);
  stroke(ctx, 'rgba(255,255,255,0.9)', 2);
}

// 파라솔과 비치볼 (모래섬에 놓는다)
function parasol(ctx) {
  softSpot(ctx, 50, 80, 34, 7, '#7a4a14', 0.38);
  // 수건
  const towel = () => poly(ctx, [[5, 77], [27, 71.5], [35, 76.5], [13, 82.5]]);
  towel();
  fill(ctx, lin(ctx, 5, 72, 35, 82, ['#8fe6f0', '#3fb6d8']));
  clipped(ctx, towel, () => {
    for (const k of [0, 1, 2]) seg(ctx, 10 + k * 8, 84 - k * 2, 2 + k * 8, 72 - k * 2, 'rgba(255,255,255,0.85)', 2.4);
  });
  towel();
  stroke(ctx, TEAL.line, 1.6);
  ctx.save();
  ctx.translate(40, 80);
  ctx.rotate(0.14);
  rrect(ctx, -1.9, -62, 3.8, 62, 1.6);
  fill(ctx, lin(ctx, -1.9, 0, 1.9, 0, ['#ffffff', '#b8bed8']));
  stroke(ctx, '#4a5070', 1.4);
  const xs = [-36, -21.5, -7.2, 7.2, 21.5, 36];
  const dome = () => {
    ctx.beginPath();
    ctx.moveTo(-36, -44);
    ctx.bezierCurveTo(-34, -60, -17, -68.5, 0, -68.5);
    ctx.bezierCurveTo(17, -68.5, 34, -60, 36, -44);
    for (let i = 4; i >= 0; i--) ctx.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, -49.5, xs[i], -44);
    ctx.closePath();
  };
  dome();
  fill(ctx, lin(ctx, -36, 0, 36, 0, [[0, '#ff7a6a'], [0.3, '#ff5a50'], [1, '#c8242c']]));
  clipped(ctx, dome, () => {
    // 흰 조각 (하나 걸러 하나)
    for (const i of [1, 3]) {
      ctx.beginPath();
      ctx.moveTo(0, -69);
      ctx.quadraticCurveTo(xs[i] * 0.9, -64, xs[i], -43);
      ctx.lineTo(xs[i + 1], -43);
      ctx.quadraticCurveTo(xs[i + 1] * 0.9, -64, 0, -69);
      fill(ctx, lin(ctx, -36, 0, 36, 0, ['#ffffff', '#fff6ee', '#d8ccd4']));
    }
    for (const i of [1, 2, 3, 4]) {
      ctx.beginPath();
      ctx.moveTo(0, -69);
      ctx.quadraticCurveTo(xs[i] * 0.9, -64, xs[i], -43);
      stroke(ctx, rgba(RED.line, 0.35), 1.1);
    }
    ctx.beginPath();
    ctx.moveTo(-31, -47);
    ctx.bezierCurveTo(-28, -58, -16, -64.5, -3, -65.5);
    stroke(ctx, 'rgba(255,255,255,0.6)', 2.2);
    ctx.fillStyle = lin(ctx, 0, -52, 0, -43, [rgba(RED.line, 0), rgba(RED.line, 0.3)]);
    ctx.fillRect(-37, -52, 74, 10);
  });
  dome();
  stroke(ctx, RED.line, 2.4);
  bead(ctx, 0, -70.4, 2.6, GOLD, '#6a4a00', 1.1);
  ctx.restore();
  // 비치볼
  softSpot(ctx, 65, 79.5, 10, 3, '#7a4a14', 0.4);
  const ball = () => circle(ctx, 64, 71, 8.4);
  dot(ctx, 64, 71, 9.8, '#1c4a8a');
  ball();
  fill(ctx, '#ffffff');
  clipped(ctx, ball, () => {
    for (const [a, c] of [[-2.2, '#ff5a6a'], [-0.1, '#ffd23f'], [2, '#3fa8f0']]) {
      ctx.beginPath();
      ctx.moveTo(61.5, 68);
      ctx.arc(61.5, 68, 20, a, a + 1.05);
      ctx.closePath();
      fill(ctx, c);
    }
    softSpot(ctx, 68, 76, 9, 6, '#1c4a8a', 0.35);
    ellipse(ctx, 60, 66.5, 3.4, 2.2, -0.6);
    fill(ctx, 'rgba(255,255,255,0.8)');
  });
  dot(ctx, 61.5, 68, 1.6, '#ffffff');
}

// 야영 천막
function tent(ctx) {
  const T1 = { line: '#7a2a10', light: '#ffd08a', mid: '#ff8f3c', dark: '#d2541e' };
  ground(ctx, 55, 75, 50, 9, '#0a2a10', 0.45);
  // 밧줄과 말뚝
  for (const [x0, y0, x1, y1] of [[80, 22, 101, 76], [11, 72, 3, 78]]) {
    seg(ctx, x0, y0, x1, y1, 'rgba(74,48,24,0.8)', 1.2);
    seg(ctx, x1 - 1.4, y1 - 5, x1 + 0.6, y1 + 1.6, WOOD.line, 3.6);
    seg(ctx, x1 - 1.4, y1 - 5, x1 + 0.6, y1 + 1.6, WOOD.light, 1.6);
  }
  // 옆면 (그늘)
  const side = () => poly(ctx, [[40, 13], [80, 22], [96, 67], [68, 73]]);
  side();
  fill(ctx, lin(ctx, 44, 16, 94, 70, [T1.mid, T1.dark, dim(T1.dark, 0.15)]));
  clipped(ctx, side, () => {
    // 아랫단 줄무늬 + 지붕 이음선
    seg(ctx, 40 + 28 * 0.78, 13 + 60 * 0.78, 80 + 16 * 0.78, 22 + 45 * 0.78, 'rgba(255,240,208,0.8)', 4.4);
    seg(ctx, 56, 16.5, 82.5, 70, rgba(T1.line, 0.3), 1.2);
    seg(ctx, 42, 15, 79, 23.4, 'rgba(255,255,255,0.4)', 2);
  });
  side();
  stroke(ctx, T1.line, 2.6);
  // 앞면
  const front = () => poly(ctx, [[40, 13], [11, 73], [68, 73]]);
  front();
  fill(ctx, lin(ctx, 14, 24, 62, 73, [T1.light, T1.mid]));
  clipped(ctx, front, () => {
    seg(ctx, 40, 13, 11, 73, '#fff0d0', 7);
    seg(ctx, 40, 13, 68, 73, '#fff0d0', 7);
  });
  // 입구 (어두운 안쪽) + 걷어 올린 자락
  poly(ctx, [[40, 31], [27.5, 73], [52.5, 73]]);
  fill(ctx, lin(ctx, 0, 31, 0, 73, ['#6a2a3a', '#2c1428']));
  stroke(ctx, T1.line, 2);
  ctx.beginPath();
  ctx.moveTo(40, 31);
  ctx.quadraticCurveTo(35, 50, 27.5, 73);
  ctx.lineTo(21.5, 73);
  ctx.quadraticCurveTo(31, 52, 37, 35);
  ctx.closePath();
  fill(ctx, lin(ctx, 22, 0, 40, 0, ['#fff6e0', '#f2d8a8']));
  stroke(ctx, T1.line, 1.6);
  bead(ctx, 30.5, 56, 1.7, GOLD, '#6a4a00', 0.8);
  front();
  stroke(ctx, T1.line, 2.6);
  // 깃대와 깃발
  seg(ctx, 40, 14, 40, 3, WOOD.line, 3);
  seg(ctx, 40, 13, 40, 3.6, WOOD.light, 1.3);
  ctx.beginPath();
  ctx.moveTo(41, 2.6);
  ctx.quadraticCurveTo(47, 1.4, 54, 5.6);
  ctx.quadraticCurveTo(47, 6.4, 41, 9.6);
  ctx.closePath();
  fill(ctx, lin(ctx, 41, 0, 54, 0, [TEAL.light, TEAL.mid]));
  stroke(ctx, TEAL.line, 1.3);
}

// 모닥불
function campfire(ctx) {
  circle(ctx, 32, 38, 30);
  fill(ctx, rad(ctx, 32, 38, 2, 30, [rgba('#ffd070', 0.6), rgba('#ff9a30', 0.22), rgba('#ff9a30', 0)]));
  ground(ctx, 32, 59, 27, 6, '#0a2a10', 0.45);
  const stone = (x, y, rx, ry, glowTop) => {
    ellipse(ctx, x, y, rx + 1.5, ry + 1.5);
    fill(ctx, STONE.line);
    ellipse(ctx, x, y, rx, ry);
    fill(ctx, rad(ctx, x - rx * 0.35, y - ry * 0.45, 0, rx * 1.4, ['#f0f2fc', '#b4bad2', '#767c9e']));
    if (glowTop) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx - 1.2, ry - 1.2, 0, Math.PI * 1.15, Math.PI * 1.85);
      stroke(ctx, 'rgba(255,190,90,0.85)', 1.5);
    }
  };
  for (const [x, y] of [[13, 53.5], [24, 50.5], [40, 50.5], [51, 53.5]]) stone(x, y, 6, 4.4);
  // 장작
  for (const a of [0.34, -0.34]) {
    ctx.save();
    ctx.translate(32, 54);
    ctx.rotate(a);
    rrect(ctx, -19, -4.4, 38, 8.8, 4.4);
    fill(ctx, woodY(ctx, -4.4, 4.4));
    stroke(ctx, WOOD.line, 1.8);
    seg(ctx, -10, 0.6, 6, 1, rgba(WOOD.dark, 0.6), 1);
    const ex = a > 0 ? -16.4 : 16.4;
    ellipse(ctx, ex, 0, 2.6, 3.4);
    fill(ctx, '#f4c888');
    stroke(ctx, WOOD.line, 1.1);
    ctx.restore();
  }
  // 불꽃 세 겹
  ctx.beginPath();
  ctx.moveTo(32, 55);
  ctx.bezierCurveTo(15, 55, 13, 40, 21.5, 32);
  ctx.bezierCurveTo(22.5, 38, 26, 38.5, 27, 34);
  ctx.bezierCurveTo(27, 24, 31, 17, 34.5, 9);
  ctx.bezierCurveTo(36, 20, 44.5, 24, 45, 36);
  ctx.bezierCurveTo(47.5, 33.5, 47.5, 31, 46.5, 28.5);
  ctx.bezierCurveTo(54, 38, 50, 55, 32, 55);
  fill(ctx, lin(ctx, 0, 9, 0, 55, ['#ffb42a', '#ff6a1a', '#e8361a']));
  stroke(ctx, '#a8200c', 2);
  ctx.beginPath();
  ctx.moveTo(32, 54);
  ctx.bezierCurveTo(21, 54, 19.5, 43, 26, 37);
  ctx.bezierCurveTo(27, 41, 29, 40.5, 30, 37);
  ctx.bezierCurveTo(30, 30, 33, 26, 34.5, 21);
  ctx.bezierCurveTo(36, 30, 41.5, 33, 41.5, 41);
  ctx.bezierCurveTo(44, 46, 41, 54, 32, 54);
  fill(ctx, lin(ctx, 0, 21, 0, 54, ['#fff08a', '#ffc42a', '#ff8a1a']));
  ctx.beginPath();
  ctx.moveTo(32, 53);
  ctx.bezierCurveTo(26.5, 53, 25.5, 46.5, 29.5, 42.5);
  ctx.bezierCurveTo(30.5, 40, 32, 38, 33, 35);
  ctx.bezierCurveTo(34, 40.5, 38, 42.5, 37.5, 47.5);
  ctx.bezierCurveTo(37.5, 51.5, 35.5, 53, 32, 53);
  fill(ctx, '#fffbe0');
  for (const [x, y] of [[8.5, 58.5], [19.5, 61.5], [32, 63], [44.5, 61.5], [55.5, 58.5]]) stone(x, y, 6.6, 4.8, true);
  for (const [x, y, r] of [[21, 20, 1.3], [43, 14, 1.5], [47, 24, 1.1], [17, 29, 1], [38, 5, 1.1]]) dot(ctx, x, y, r, '#ffd868');
}

// 펭귄 (노란 목도리)
function penguin(ctx) {
  const N = { line: '#141c3c', light: '#7084d0', mid: '#34447e', dark: '#1c2650' };
  ground(ctx, 28, 62, 21, 5, '#3a5a8a', 0.42);
  for (const d of [-1, 1]) {
    ellipse(ctx, 28 + d * 8.5, 61, 6.8, 3.4);
    fill(ctx, lin(ctx, 0, 57.6, 0, 64.4, ['#ffc85a', '#ff8a1a']));
    stroke(ctx, '#a84a08', 1.5);
  }
  // 날개
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(28 + d * 14, 31);
    ctx.quadraticCurveTo(28 + d * 27, 38, 28 + d * 23, 51);
    ctx.quadraticCurveTo(28 + d * 17, 47, 28 + d * 14, 43);
    ctx.closePath();
    fill(ctx, d < 0 ? N.mid : N.dark);
    stroke(ctx, N.line, 2.2);
  }
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(28, 6);
    ctx.bezierCurveTo(44, 6, 48, 30, 46, 46);
    ctx.bezierCurveTo(45, 58, 36, 61, 28, 61);
    ctx.bezierCurveTo(20, 61, 11, 58, 10, 46);
    ctx.bezierCurveTo(8, 30, 12, 6, 28, 6);
    ctx.closePath();
  };
  body();
  fill(ctx, rad(ctx, 20, 16, 2, 52, [N.light, N.mid, N.dark]));
  clipped(ctx, body, () => {
    // 흰 배와 얼굴
    ctx.beginPath();
    ctx.moveTo(28, 27);
    ctx.bezierCurveTo(39, 27, 42, 37, 41, 47);
    ctx.bezierCurveTo(40, 56, 34, 58.5, 28, 58.5);
    ctx.bezierCurveTo(22, 58.5, 16, 56, 15, 47);
    ctx.bezierCurveTo(14, 37, 17, 27, 28, 27);
    fill(ctx, rad(ctx, 24, 36, 2, 30, ['#ffffff', '#f0f6ff', '#c2d4f0']));
    for (const d of [-1, 1]) dot(ctx, 28 + d * 5.6, 19.6, 7.4, '#ffffff');
    ellipse(ctx, 28, 24, 10, 6);
    fill(ctx, '#ffffff');
    ellipse(ctx, 20, 11, 6, 3, -0.6);
    fill(ctx, 'rgba(255,255,255,0.35)');
  });
  body();
  stroke(ctx, N.line, 2.6);
  // 눈·부리·볼
  for (const d of [-1, 1]) {
    dot(ctx, 28 + d * 5.4, 18.6, 2.4, '#141c3c');
    dot(ctx, 28 + d * 5.4 - 0.8, 17.8, 0.85, '#ffffff');
    ellipse(ctx, 28 + d * 10, 23.6, 3, 2);
    fill(ctx, 'rgba(255,130,160,0.5)');
  }
  ctx.beginPath();
  ctx.moveTo(24, 22.4);
  ctx.quadraticCurveTo(28, 20.4, 32, 22.4);
  ctx.quadraticCurveTo(28, 28.6, 24, 22.4);
  fill(ctx, lin(ctx, 0, 21, 0, 27, ['#ffc85a', '#ff8a1a']));
  stroke(ctx, '#a84a08', 1.2);
  // 목도리
  const Y = { line: '#8a5200', light: '#fff0a0', mid: '#ffc42a', dark: '#e89a10' };
  poly(ctx, [[34, 33], [42, 34.5], [40.5, 47], [33, 45.5]]);
  fill(ctx, lin(ctx, 33, 0, 42, 0, [Y.mid, Y.dark]));
  stroke(ctx, Y.line, 1.5);
  const wrap = () => {
    ctx.beginPath();
    ctx.moveTo(12.5, 28.5);
    ctx.quadraticCurveTo(28, 35, 43.5, 28.5);
    ctx.lineTo(44.5, 34.5);
    ctx.quadraticCurveTo(28, 41.5, 11.5, 34.5);
    ctx.closePath();
  };
  wrap();
  fill(ctx, lin(ctx, 0, 28, 0, 40, [Y.light, Y.mid, Y.dark]));
  clipped(ctx, wrap, () => {
    for (const x of [18, 27, 36]) seg(ctx, x + 2, 26, x - 2, 42, '#ff7a5a', 2.6);
  });
  wrap();
  stroke(ctx, Y.line, 1.6);
}

// ---------- 목록: [폭, 높이, 바닥 x, 바닥 y, 그리기] ----------

const LIST = {
  tree: [120, 140, 60, 132, roundTree(PAL.green, 11)],
  treeDeep: [120, 140, 60, 132, roundTree(PAL.deep, 23)],
  treeLime: [120, 140, 60, 132, roundTree(PAL.lime, 37)],
  treeApple: [120, 140, 60, 132, roundTree(PAL.green, 41, apples)],
  treePink: [120, 140, 60, 132, roundTree(PAL.pink, 53, blossoms)],
  pine: [100, 150, 50, 144, pineTree(PAL.pine, '#0a2a10')],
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
  mesa: [100, 82, 48, 72, mesa],
  dryBush: [52, 40, 26, 36, dryBush],
  pyramid: [240, 180, 112, 160, pyramid],
  ruin: [84, 82, 40, 73, ruin],
  pineSnow: [100, 150, 50, 144, pineTree(SNOW_PINE, '#3a5a8a', true)],
  snowman: [80, 110, 40, 104, snowman],
  iceRock: [80, 54, 36, 48, iceRock],
  snowMound: [74, 50, 36, 41, snowMound],
  crystal: [74, 76, 37, 65, crystal],
  igloo: [174, 136, 86, 118, igloo],
  // 새로 넣은 것 (아직 지도에 놓지 않았다 — mapWorld.js에서 놓으면 보인다)
  buoy: [52, 76, 26, 64, buoy],
  rowboat: [92, 56, 46, 45, rowboat],
  whaleTail: [92, 72, 46, 62, whaleTail],
  dolphin: [96, 72, 48, 62, dolphin],
  parasol: [88, 88, 44, 80, parasol],
  tent: [104, 84, 54, 74, tent],
  campfire: [64, 68, 32, 59, campfire],
  penguin: [56, 68, 28, 62, penguin],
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
