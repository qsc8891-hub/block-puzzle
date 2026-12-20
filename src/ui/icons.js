// 아이콘과 판 위의 블록·보석·나무상자 — 캔버스 붓(paint.js)으로 칠한다.
// 모든 그림이 같은 규칙: 진한 같은 계열 테두리 → 위가 밝은 그라데이션 몸 → 위쪽 유리 반짝임 → 하얀 점.
// 키 이름: ic_coin, ic_heart ... (makeIcons), blk1~7, gem, wood, bomb, slot, ice2, ice1, vine, stone, tbomb, snow, lock, lockopen, key (makeBoardArt)
import { canvasTex, lit, dim, rgba, circle, ellipse, rrect, lin, rad, fill, stroke, clipped } from './paint.js';

// 블록 색과 빈칸 색은 테마가 바꾼다 (src/game/theme.js)
export const BLOCK_HEX = [null, '#ff5d72', '#ff9f3a', '#ffd23a', '#4cdc6e', '#36c8f8', '#5a82ff', '#b46cff'];
export const BOARD_LOOK = { slot: ['#1f42a2', '#2a55c0', '#3264d0'] };

// ---------- 공통 붓 ----------

// 유리처럼 반짝이는 덩어리 하나: 진한 테두리 → 그라데이션 → 윗쪽 반짝임 → 아래 그늘
function glossy(ctx, path, base, box, opts = {}) {
  const [x0, y0, x1, y1] = box;
  const line = opts.line || dim(base, 0.55);
  path();
  stroke(ctx, line, opts.lw ?? 6);
  path();
  fill(ctx, lin(ctx, 0, y0, 0, y1, [lit(base, 0.45), base, dim(base, 0.18)]));
  clipped(ctx, path, () => {
    if (opts.gloss !== false) {
      const gh = (y1 - y0) * (opts.glossH ?? 0.45);
      ellipse(ctx, (x0 + x1) / 2, y0 + gh * 0.45, (x1 - x0) * 0.42, gh * 0.55);
      fill(ctx, lin(ctx, 0, y0, 0, y0 + gh, ['rgba(255,255,255,0.75)', 'rgba(255,255,255,0.08)']));
    }
    ctx.fillStyle = lin(ctx, 0, y1 - (y1 - y0) * 0.25, 0, y1, [rgba(dim(base, 0.4), 0), rgba(dim(base, 0.4), 0.45)]);
    ctx.fillRect(x0 - 5, y1 - (y1 - y0) * 0.25, x1 - x0 + 10, (y1 - y0) * 0.25 + 5);
  });
  if (opts.spec !== false) {
    circle(ctx, x0 + (x1 - x0) * 0.26, y0 + (y1 - y0) * 0.24, Math.max(2, (x1 - x0) * 0.05));
    fill(ctx, 'rgba(255,255,255,0.95)');
  }
}

export function starPath(ctx, cx, cy, R, r, round = 0.18) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  ctx.beginPath();
  pts.forEach((p, i) => {
    const prev = pts[(i + 9) % 10], next = pts[(i + 1) % 10];
    const a = [p[0] + (prev[0] - p[0]) * round, p[1] + (prev[1] - p[1]) * round];
    const b = [p[0] + (next[0] - p[0]) * round, p[1] + (next[1] - p[1]) * round];
    if (i === 0) ctx.moveTo(a[0], a[1]);
    else ctx.lineTo(a[0], a[1]);
    ctx.quadraticCurveTo(p[0], p[1], b[0], b[1]);
  });
  ctx.closePath();
}
function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.42);
  ctx.bezierCurveTo(cx - s * 0.62, cy - s * 0.02, cx - s * 0.5, cy - s * 0.52, cx, cy - s * 0.24);
  ctx.bezierCurveTo(cx + s * 0.5, cy - s * 0.52, cx + s * 0.62, cy - s * 0.02, cx, cy + s * 0.42);
  ctx.closePath();
}
function twinkle(ctx, x, y, k, col = '#ffffff') {
  ctx.beginPath();
  ctx.moveTo(x, y - k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.quadraticCurveTo(x, y, x, y + k);
  ctx.quadraticCurveTo(x, y, x - k, y);
  ctx.quadraticCurveTo(x, y, x, y - k);
  fill(ctx, col);
}

// 사탕 젤리 블록 (판 위 블록과 아이콘 속 작은 블록이 같은 그림)
export function paintBlock(ctx, x, y, s, col) {
  const r = s * 0.24;
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, dim(col, 0.5));
  rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, r * 0.9);
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, [lit(col, 0.4), col, dim(col, 0.1)]));
  rrect(ctx, x + s * 0.08, y + s * 0.06, s * 0.84, s * 0.8, r * 0.8);
  stroke(ctx, rgba(lit(col, 0.6), 0.55), s * 0.035);
  rrect(ctx, x + s * 0.12, y + s * 0.08, s * 0.76, s * 0.36, r * 0.7);
  fill(ctx, lin(ctx, 0, y + s * 0.08, 0, y + s * 0.44, ['rgba(255,255,255,0.7)', 'rgba(255,255,255,0.06)']));
  ellipse(ctx, x + s * 0.5, y + s * 0.78, s * 0.3, s * 0.07);
  fill(ctx, rgba(lit(col, 0.5), 0.35));
  circle(ctx, x + s * 0.76, y + s * 0.2, s * 0.055);
  fill(ctx, 'rgba(255,255,255,0.95)');
  rrect(ctx, x + s * 0.2, y + s * 0.14, s * 0.22, s * 0.07, s * 0.035);
  fill(ctx, 'rgba(255,255,255,0.75)');
}

export function paintGem(ctx, x, y, s) {
  const P = (a, b) => [x + a * s, y + b * s];
  const poly = (pts, style) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    if (style) fill(ctx, style);
  };
  const outline = [P(0.27, 0.14), P(0.73, 0.14), P(0.94, 0.38), P(0.5, 0.92), P(0.06, 0.38)];
  poly(outline);
  stroke(ctx, '#0a5a9a', s * 0.08);
  poly(outline, lin(ctx, 0, y + s * 0.14, 0, y + s * 0.92, ['#8ff4ff', '#2fc4f4', '#1a7ad8']));
  poly([P(0.27, 0.14), P(0.73, 0.14), P(0.63, 0.38), P(0.37, 0.38)], lin(ctx, 0, y + s * 0.14, 0, y + s * 0.38, ['#ffffff', '#c8f8ff']));
  poly([P(0.06, 0.38), P(0.27, 0.14), P(0.37, 0.38)], '#a8f2ff');
  poly([P(0.94, 0.38), P(0.73, 0.14), P(0.63, 0.38)], '#5adcff');
  poly([P(0.06, 0.38), P(0.37, 0.38), P(0.5, 0.92)], '#4fd2fa');
  poly([P(0.37, 0.38), P(0.63, 0.38), P(0.5, 0.92)], lin(ctx, 0, y + s * 0.38, 0, y + s * 0.92, ['#6ae4ff', '#2aa6ec']));
  poly([P(0.94, 0.38), P(0.63, 0.38), P(0.5, 0.92)], '#1f8ee0');
  ctx.beginPath();
  ctx.moveTo(x + s * 0.18, y + s * 0.34);
  ctx.lineTo(x + s * 0.3, y + s * 0.2);
  stroke(ctx, 'rgba(255,255,255,0.95)', s * 0.05);
  twinkle(ctx, x + s * 0.78, y + s * 0.2, s * 0.13);
}

function paintWood(ctx, x, y, s) {
  const r = s * 0.16;
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, r * 0.9);
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, '#6a3410');
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, ['#ffc884', '#f09a4a', '#c86e2a']));
  clipped(ctx, body, () => {
    for (let k = 0; k < 3; k++) {
      const py = y + s * (0.18 + k * 0.23);
      ctx.fillStyle = k % 2 ? 'rgba(255,230,180,0.25)' : 'rgba(150,70,20,0.12)';
      ctx.fillRect(x + s * 0.15, py, s * 0.7, s * 0.2);
      ctx.beginPath();
      ctx.moveTo(x + s * 0.15, py + s * 0.2);
      ctx.lineTo(x + s * 0.85, py + s * 0.2);
      stroke(ctx, 'rgba(120,55,15,0.6)', s * 0.025);
    }
    ctx.save();
    ctx.translate(x + s * 0.5, y + s * 0.46);
    ctx.rotate(-0.78);
    rrect(ctx, -s * 0.48, -s * 0.07, s * 0.96, s * 0.14, s * 0.05);
    fill(ctx, lin(ctx, 0, -s * 0.07, 0, s * 0.07, ['#ffd49a', '#d88a44']));
    stroke(ctx, '#8a4a18', s * 0.025);
    ctx.restore();
  });
  rrect(ctx, x + s * 0.1, y + s * 0.08, s * 0.8, s * 0.76, r * 0.6);
  stroke(ctx, '#a85a20', s * 0.06);
  rrect(ctx, x + s * 0.1, y + s * 0.08, s * 0.8, s * 0.76, r * 0.6);
  stroke(ctx, 'rgba(255,220,160,0.5)', s * 0.02);
  for (const [a, b] of [[0.15, 0.13], [0.85, 0.13], [0.15, 0.79], [0.85, 0.79]]) {
    circle(ctx, x + a * s, y + b * s, s * 0.045);
    fill(ctx, rad(ctx, x + a * s - 1, y + b * s - 1, 0, s * 0.05, ['#fff2b0', '#c88a20']));
  }
  rrect(ctx, x + s * 0.16, y + s * 0.07, s * 0.4, s * 0.04, s * 0.02);
  fill(ctx, 'rgba(255,255,255,0.5)');
}

function paintBomb(ctx, x, y, s) {
  circle(ctx, x + s * 0.48, y + s * 0.58, s * 0.36);
  fill(ctx, '#1f1838');
  circle(ctx, x + s * 0.48, y + s * 0.56, s * 0.32);
  fill(ctx, rad(ctx, x + s * 0.38, y + s * 0.44, 0, s * 0.4, ['#a890ff', '#5a3ad0', '#2a1a70']));
  ellipse(ctx, x + s * 0.38, y + s * 0.42, s * 0.12, s * 0.07, -0.5);
  fill(ctx, 'rgba(255,255,255,0.7)');
  rrect(ctx, x + s * 0.55, y + s * 0.16, s * 0.14, s * 0.16, s * 0.03);
  fill(ctx, '#b89a6a');
  circle(ctx, x + s * 0.7, y + s * 0.14, s * 0.1);
  fill(ctx, rad(ctx, x + s * 0.7, y + s * 0.14, 0, s * 0.1, ['#ffffff', '#ffd23f', '#ff6a2a']));
}

function paintSlot(ctx, x, y, s) {
  const p = () => rrect(ctx, x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92, s * 0.2);
  p();
  fill(ctx, lin(ctx, 0, y, 0, y + s, BOARD_LOOK.slot));
  p();
  stroke(ctx, 'rgba(160,210,255,0.25)', s * 0.03);
  clipped(ctx, p, () => {
    ctx.fillStyle = lin(ctx, 0, y, 0, y + s * 0.3, ['rgba(5,20,70,0.45)', 'rgba(5,20,70,0)']);
    ctx.fillRect(x, y, s, s * 0.3);
  });
}

// ---------- 장애물 ----------

// 얼음: 반투명 하늘색 얼음 덩어리. layers 2 = 두꺼운 얼음, 1 = 금이 간 얼음
function paintIce(ctx, x, y, s, layers) {
  const r = s * 0.2;
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.04, s * 0.9, s * 0.86, r * 0.9);
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, layers > 1 ? '#3a8ec8' : '#5aa8d8');
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, layers > 1 ? ['#f4fdff', '#b8ecff', '#7cc8f0'] : ['#f8feff', '#d4f4ff', '#a4dcf6']));
  clipped(ctx, body, () => {
    // 비스듬한 빛줄기
    ctx.save();
    ctx.translate(x + s * 0.5, y + s * 0.45);
    ctx.rotate(-0.7);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-s * 0.6, -s * 0.2, s * 1.2, s * 0.1);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-s * 0.6, -s * 0.02, s * 1.2, s * 0.05);
    ctx.restore();
    if (layers > 1) {
      // 두꺼운 얼음: 안쪽에 한 겹 더
      rrect(ctx, x + s * 0.17, y + s * 0.15, s * 0.66, s * 0.62, r * 0.6);
      stroke(ctx, 'rgba(255,255,255,0.8)', s * 0.045);
      rrect(ctx, x + s * 0.17, y + s * 0.15, s * 0.66, s * 0.62, r * 0.6);
      fill(ctx, 'rgba(150,215,250,0.35)');
    } else {
      // 금
      ctx.beginPath();
      ctx.moveTo(x + s * 0.3, y + s * 0.1);
      ctx.lineTo(x + s * 0.44, y + s * 0.36);
      ctx.lineTo(x + s * 0.36, y + s * 0.52);
      ctx.lineTo(x + s * 0.52, y + s * 0.8);
      ctx.moveTo(x + s * 0.44, y + s * 0.36);
      ctx.lineTo(x + s * 0.7, y + s * 0.42);
      ctx.lineTo(x + s * 0.86, y + s * 0.3);
      ctx.moveTo(x + s * 0.36, y + s * 0.52);
      ctx.lineTo(x + s * 0.12, y + s * 0.6);
      stroke(ctx, 'rgba(40,120,180,0.75)', s * 0.035);
    }
  });
  rrect(ctx, x + s * 0.08, y + s * 0.06, s * 0.84, s * 0.8, r * 0.8);
  stroke(ctx, 'rgba(255,255,255,0.9)', s * 0.035);
  twinkle(ctx, x + s * 0.76, y + s * 0.2, s * 0.1);
  circle(ctx, x + s * 0.22, y + s * 0.74, s * 0.035);
  fill(ctx, 'rgba(255,255,255,0.9)');
}

// 덩굴: 진초록 덩굴 뭉치 위에 잎사귀
function paintVine(ctx, x, y, s) {
  const r = s * 0.28;
  rrect(ctx, x + s * 0.03, y + s * 0.05, s * 0.94, s * 0.92, r);
  fill(ctx, '#174d12');
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.04, s * 0.9, s * 0.86, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, ['#5ccf3a', '#2f9a24', '#1f6e18']));
  clipped(ctx, body, () => {
    // 꼬인 줄기
    for (const [a, b, w] of [[0.1, 0.75, 0.07], [0.2, 0.2, 0.06], [0.05, 0.45, 0.05]]) {
      ctx.beginPath();
      ctx.moveTo(x + s * a, y + s * b);
      ctx.bezierCurveTo(x + s * 0.4, y + s * (b - 0.35), x + s * 0.6, y + s * (b + 0.35), x + s * 0.98, y + s * (b - 0.05));
      stroke(ctx, 'rgba(20,70,15,0.6)', s * w);
    }
  });
  // 잎사귀
  const leaf = (lx, ly, ang, k) => {
    ctx.save();
    ctx.translate(x + s * lx, y + s * ly);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.2 * k);
    ctx.quadraticCurveTo(s * 0.16 * k, 0, 0, s * 0.2 * k);
    ctx.quadraticCurveTo(-s * 0.16 * k, 0, 0, -s * 0.2 * k);
    stroke(ctx, '#1a5a12', s * 0.04);
    fill(ctx, lin(ctx, 0, -s * 0.2 * k, 0, s * 0.2 * k, ['#c8ff7a', '#6ad83a', '#3aa024']));
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.15 * k);
    ctx.lineTo(0, s * 0.15 * k);
    stroke(ctx, 'rgba(30,100,20,0.7)', s * 0.02);
    ctx.restore();
  };
  leaf(0.3, 0.32, -0.7, 1);
  leaf(0.68, 0.3, 0.8, 0.9);
  leaf(0.52, 0.64, 0.2, 1.05);
  leaf(0.22, 0.7, -1.6, 0.7);
  rrect(ctx, x + s * 0.16, y + s * 0.07, s * 0.4, s * 0.05, s * 0.025);
  fill(ctx, 'rgba(255,255,255,0.45)');
}

// 돌: 회색 바위 판 (절대 안 깨짐)
function paintStone(ctx, x, y, s) {
  const r = s * 0.14;
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, '#3a3d48');
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, ['#c4c8d4', '#9095a6', '#6a6f80']));
  clipped(ctx, body, () => {
    // 울퉁불퉁한 면
    for (const [a, b, rr, c] of [[0.3, 0.35, 0.2, 'rgba(255,255,255,0.18)'], [0.7, 0.62, 0.22, 'rgba(40,45,60,0.18)'], [0.25, 0.75, 0.14, 'rgba(40,45,60,0.15)'], [0.72, 0.25, 0.12, 'rgba(255,255,255,0.15)']]) {
      circle(ctx, x + s * a, y + s * b, s * rr);
      fill(ctx, c);
    }
    ctx.beginPath();
    ctx.moveTo(x + s * 0.55, y + s * 0.05);
    ctx.lineTo(x + s * 0.5, y + s * 0.3);
    ctx.lineTo(x + s * 0.62, y + s * 0.45);
    ctx.moveTo(x + s * 0.12, y + s * 0.5);
    ctx.lineTo(x + s * 0.3, y + s * 0.55);
    stroke(ctx, 'rgba(50,55,70,0.55)', s * 0.03);
    for (const [a, b] of [[0.2, 0.25], [0.8, 0.75], [0.45, 0.8], [0.85, 0.45]]) {
      circle(ctx, x + s * a, y + s * b, s * 0.025);
      fill(ctx, 'rgba(50,55,70,0.5)');
    }
  });
  rrect(ctx, x + s * 0.09, y + s * 0.07, s * 0.82, s * 0.78, r * 0.7);
  stroke(ctx, 'rgba(255,255,255,0.35)', s * 0.03);
  rrect(ctx, x + s * 0.16, y + s * 0.08, s * 0.36, s * 0.05, s * 0.025);
  fill(ctx, 'rgba(255,255,255,0.5)');
}

// 시한폭탄: 빨간 테두리 검은 폭탄 (숫자는 게임 화면이 위에 쓴다)
function paintTimer(ctx, x, y, s) {
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, s * 0.24);
  fill(ctx, '#7a1020');
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, s * 0.22);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, ['#ff8a8a', '#ff3a4e', '#c8142a']));
  circle(ctx, x + s * 0.5, y + s * 0.5, s * 0.33);
  fill(ctx, '#1a1426');
  circle(ctx, x + s * 0.5, y + s * 0.49, s * 0.3);
  fill(ctx, rad(ctx, x + s * 0.4, y + s * 0.38, 0, s * 0.36, ['#5a5470', '#2a2438', '#14101e']));
  ellipse(ctx, x + s * 0.38, y + s * 0.32, s * 0.1, s * 0.05, -0.5);
  fill(ctx, 'rgba(255,255,255,0.55)');
  // 심지 불꽃
  circle(ctx, x + s * 0.8, y + s * 0.17, s * 0.09);
  fill(ctx, rad(ctx, x + s * 0.8, y + s * 0.17, 0, s * 0.09, ['#ffffff', '#ffd23f', '#ff6a2a']));
  rrect(ctx, x + s * 0.16, y + s * 0.07, s * 0.36, s * 0.05, s * 0.025);
  fill(ctx, 'rgba(255,255,255,0.55)');
}

// 눈 더미: 연하늘 칸 위에 몽실몽실 흰 눈 세 덩이
function paintSnow(ctx, x, y, s) {
  const r = s * 0.24;
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, '#5a8ac8');
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, ['#dff4ff', '#b4dcf8', '#8cc0ec']));
  const puff = () => {
    ctx.beginPath();
    for (const [a, b, rr] of [[0.3, 0.6, 0.24], [0.68, 0.58, 0.25], [0.5, 0.4, 0.27], [0.5, 0.7, 0.22]]) {
      ctx.moveTo(x + s * (a + rr), y + s * b);
      ctx.arc(x + s * a, y + s * b, s * rr, 0, Math.PI * 2);
    }
  };
  ctx.save();
  ctx.translate(0, s * 0.04);
  puff();
  fill(ctx, 'rgba(60,110,170,0.35)');
  ctx.restore();
  puff();
  fill(ctx, lin(ctx, 0, y + s * 0.15, 0, y + s * 0.92, ['#ffffff', '#f2faff', '#cfe6fa']));
  clipped(ctx, puff, () => {
    ellipse(ctx, x + s * 0.5, y + s * 0.92, s * 0.5, s * 0.2);
    fill(ctx, 'rgba(120,170,220,0.35)');
  });
  ellipse(ctx, x + s * 0.4, y + s * 0.26, s * 0.1, s * 0.05, -0.4);
  fill(ctx, 'rgba(255,255,255,0.95)');
  // 작은 눈꽃
  ctx.save();
  ctx.translate(x + s * 0.74, y + s * 0.22);
  for (let k = 0; k < 3; k++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, 0);
    ctx.lineTo(s * 0.08, 0);
    stroke(ctx, '#ffffff', s * 0.025);
  }
  ctx.restore();
  twinkle(ctx, x + s * 0.2, y + s * 0.3, s * 0.06);
}

// 자물쇠 상자: 보랏빛 쇠 상자 + 가운데 금색 자물쇠. open = 자물쇠 고리가 열리고 상자가 밝아짐
function paintLockBox(ctx, x, y, s, open) {
  const r = s * 0.16;
  rrect(ctx, x + s * 0.02, y + s * 0.04, s * 0.96, s * 0.94, r);
  fill(ctx, open ? '#2a5a7a' : '#2a1c5a');
  const body = () => rrect(ctx, x + s * 0.05, y + s * 0.03, s * 0.9, s * 0.86, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.9, open ? ['#c8f4ff', '#7ac8e8', '#4a94c4'] : ['#b4a4ff', '#7a62d8', '#4a34a0']));
  clipped(ctx, body, () => {
    // 쇠띠 두 줄
    for (const py of [0.28, 0.66]) {
      ctx.fillStyle = open ? 'rgba(20,70,110,0.3)' : 'rgba(25,10,70,0.35)';
      ctx.fillRect(x, y + s * py, s, s * 0.08);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x, y + s * py, s, s * 0.02);
    }
  });
  rrect(ctx, x + s * 0.1, y + s * 0.08, s * 0.8, s * 0.76, r * 0.6);
  stroke(ctx, open ? 'rgba(30,90,130,0.7)' : 'rgba(30,15,80,0.7)', s * 0.045);
  for (const [a, b] of [[0.15, 0.13], [0.85, 0.13], [0.15, 0.79], [0.85, 0.79]]) {
    circle(ctx, x + a * s, y + b * s, s * 0.04);
    fill(ctx, rad(ctx, x + a * s - 1, y + b * s - 1, 0, s * 0.05, ['#ffffff', open ? '#7ab4d4' : '#9a8ad0']));
  }
  // 자물쇠 고리
  ctx.save();
  const cx = x + s * 0.5, cy = y + s * 0.42;
  if (open) {
    ctx.translate(cx + s * 0.13, cy);
    ctx.rotate(0.55);
    ctx.translate(-cx - s * 0.13, -cy - s * 0.06);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.12, Math.PI, 0);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.08);
  ctx.moveTo(cx - s * 0.12, cy + s * 0.08);
  ctx.lineTo(cx - s * 0.12, cy);
  ctx.lineCap = 'round';
  stroke(ctx, '#5a3a00', s * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.12, Math.PI, 0);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.08);
  ctx.moveTo(cx - s * 0.12, cy + s * 0.08);
  ctx.lineTo(cx - s * 0.12, cy);
  stroke(ctx, lin(ctx, cx - s * 0.12, 0, cx + s * 0.12, 0, ['#ffffff', '#dfe6f2', '#9aa6bc']), s * 0.05);
  ctx.restore();
  // 자물쇠 몸통
  rrect(ctx, x + s * 0.3, y + s * 0.46, s * 0.4, s * 0.32, s * 0.08);
  fill(ctx, '#6a3e00');
  rrect(ctx, x + s * 0.31, y + s * 0.47, s * 0.38, s * 0.29, s * 0.07);
  fill(ctx, lin(ctx, 0, y + s * 0.47, 0, y + s * 0.76, ['#fff2a0', '#ffc93c', '#e08a10']));
  circle(ctx, x + s * 0.5, y + s * 0.58, s * 0.045);
  fill(ctx, '#6a3e00');
  rrect(ctx, x + s * 0.485, y + s * 0.6, s * 0.03, s * 0.09, s * 0.015);
  fill(ctx, '#6a3e00');
  rrect(ctx, x + s * 0.34, y + s * 0.49, s * 0.16, s * 0.04, s * 0.02);
  fill(ctx, 'rgba(255,255,255,0.7)');
  if (open) twinkle(ctx, x + s * 0.78, y + s * 0.24, s * 0.09);
  rrect(ctx, x + s * 0.16, y + s * 0.07, s * 0.4, s * 0.04, s * 0.02);
  fill(ctx, 'rgba(255,255,255,0.5)');
}

// 열쇠: 블록 위에 얹는 금색 열쇠 (보석처럼 블록 안에 들어 있음)
function paintKey(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x + s * 0.5, y + s * 0.5);
  ctx.rotate(-0.75);
  const shape = () => {
    ctx.beginPath();
    ctx.arc(-s * 0.2, 0, s * 0.17, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.06, -s * 0.055);
    ctx.lineTo(s * 0.36, -s * 0.055);
    ctx.lineTo(s * 0.36, s * 0.16);
    ctx.lineTo(s * 0.27, s * 0.16);
    ctx.lineTo(s * 0.27, s * 0.055);
    ctx.lineTo(s * 0.19, s * 0.055);
    ctx.lineTo(s * 0.19, s * 0.13);
    ctx.lineTo(s * 0.1, s * 0.13);
    ctx.lineTo(s * 0.1, s * 0.055);
    ctx.lineTo(-s * 0.06, s * 0.055);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  shape();
  stroke(ctx, '#5a3400', s * 0.08);
  shape();
  fill(ctx, lin(ctx, 0, -s * 0.17, 0, s * 0.17, ['#fff6b0', '#ffcc3a', '#e08a10']));
  circle(ctx, -s * 0.2, 0, s * 0.07);
  fill(ctx, '#7a4a00');
  ellipse(ctx, -s * 0.26, -s * 0.08, s * 0.05, s * 0.025, -0.5);
  fill(ctx, 'rgba(255,255,255,0.85)');
  ctx.restore();
}

// 목표 칸에 쓰는 그림 이름
export const GOAL_TEX = { gem: 'gem', wood: 'wood', ice: 'ice2', vine: 'vine', timer: 'tbomb', snow: 'snow', lock: 'lock' };

// 판 위의 그림 (게임 화면)
export function makeBoardArt(scene, CELL) {
  for (let i = 1; i < BLOCK_HEX.length; i++) canvasTex(scene, 'blk' + i, CELL, CELL, (ctx) => paintBlock(ctx, 0, 0, CELL, BLOCK_HEX[i]));
  canvasTex(scene, 'gem', CELL, CELL, (ctx) => paintGem(ctx, 0, 0, CELL));
  canvasTex(scene, 'wood', CELL, CELL, (ctx) => paintWood(ctx, 0, 0, CELL));
  canvasTex(scene, 'bomb', CELL, CELL, (ctx) => paintBomb(ctx, 0, 0, CELL));
  canvasTex(scene, 'slot', CELL, CELL, (ctx) => paintSlot(ctx, 0, 0, CELL));
  canvasTex(scene, 'ice2', CELL, CELL, (ctx) => paintIce(ctx, 0, 0, CELL, 2));
  canvasTex(scene, 'ice1', CELL, CELL, (ctx) => paintIce(ctx, 0, 0, CELL, 1));
  canvasTex(scene, 'vine', CELL, CELL, (ctx) => paintVine(ctx, 0, 0, CELL));
  canvasTex(scene, 'stone', CELL, CELL, (ctx) => paintStone(ctx, 0, 0, CELL));
  canvasTex(scene, 'tbomb', CELL, CELL, (ctx) => paintTimer(ctx, 0, 0, CELL));
  canvasTex(scene, 'snow', CELL, CELL, (ctx) => paintSnow(ctx, 0, 0, CELL));
  canvasTex(scene, 'lock', CELL, CELL, (ctx) => paintLockBox(ctx, 0, 0, CELL, false));
  canvasTex(scene, 'lockopen', CELL, CELL, (ctx) => paintLockBox(ctx, 0, 0, CELL, true));
  canvasTex(scene, 'key', CELL, CELL, (ctx) => paintKey(ctx, 0, 0, CELL));
}

// ---------- 아이콘 (96 × 96) ----------

function coin(ctx) {
  circle(ctx, 48, 52, 42);
  fill(ctx, '#8a4a00');
  circle(ctx, 48, 48, 41);
  fill(ctx, '#c07600');
  circle(ctx, 48, 47, 38);
  fill(ctx, rad(ctx, 36, 32, 2, 50, ['#fff6b8', '#ffd23f', '#f0a010'], 48, 48));
  circle(ctx, 48, 48, 28);
  fill(ctx, lin(ctx, 0, 20, 0, 76, ['#f0a818', '#ffd23f']));
  circle(ctx, 48, 48, 28);
  stroke(ctx, 'rgba(255,250,210,0.8)', 2.5);
  starPath(ctx, 48, 49, 18, 8);
  stroke(ctx, '#b06a00', 3);
  starPath(ctx, 48, 49, 18, 8);
  fill(ctx, lin(ctx, 0, 30, 0, 66, ['#fffbe0', '#ffe070']));
  ellipse(ctx, 36, 26, 14, 7, -0.5);
  fill(ctx, 'rgba(255,255,255,0.85)');
}
function heart(ctx) {
  heartPath(ctx, 48, 54, 90);
  stroke(ctx, '#7a0a24', 7);
  heartPath(ctx, 48, 54, 90);
  fill(ctx, lin(ctx, 0, 14, 0, 92, ['#ffa0b4', '#ff3d62', '#c8143c']));
  clipped(ctx, () => heartPath(ctx, 48, 54, 90), () => {
    ellipse(ctx, 48, 92, 46, 16);
    fill(ctx, 'rgba(120,0,30,0.3)');
  });
  ellipse(ctx, 30, 34, 12, 8, -0.6);
  fill(ctx, 'rgba(255,255,255,0.9)');
  circle(ctx, 44, 30, 3);
  fill(ctx, 'rgba(255,255,255,0.8)');
}
// 무한 하트: 하트 위에 흰 ∞
function infPath(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.bezierCurveTo(cx + w * 0.25, cy - h, cx + w * 0.5, cy - h, cx + w * 0.5, cy);
  ctx.bezierCurveTo(cx + w * 0.5, cy + h, cx + w * 0.25, cy + h, cx, cy);
  ctx.bezierCurveTo(cx - w * 0.25, cy - h, cx - w * 0.5, cy - h, cx - w * 0.5, cy);
  ctx.bezierCurveTo(cx - w * 0.5, cy + h, cx - w * 0.25, cy + h, cx, cy);
}
function heartInf(ctx) {
  heart(ctx);
  ctx.lineCap = 'round';
  infPath(ctx, 48, 52, 52, 13);
  stroke(ctx, '#8a1030', 13);
  infPath(ctx, 48, 52, 52, 13);
  stroke(ctx, '#ffffff', 6.5);
}
function star(ctx) {
  starPath(ctx, 48, 52, 44, 20);
  stroke(ctx, '#9a5200', 7);
  starPath(ctx, 48, 52, 44, 20);
  fill(ctx, lin(ctx, 0, 8, 0, 92, ['#fff6b0', '#ffd23f', '#f09a10']));
  starPath(ctx, 48, 50, 24, 11);
  fill(ctx, 'rgba(255,255,220,0.55)');
  circle(ctx, 38, 34, 4);
  fill(ctx, '#ffffff');
}
function chest(ctx) {
  circle(ctx, 48, 50, 46);
  fill(ctx, rad(ctx, 48, 50, 0, 46, ['rgba(255,240,140,0.55)', 'rgba(255,220,80,0)']));
  glossy(ctx, () => rrect(ctx, 12, 44, 72, 42, 8), '#9a5cff', [12, 44, 84, 86], { line: '#3a1490', gloss: false, spec: false });
  const lid = () => {
    ctx.beginPath();
    ctx.moveTo(10, 48);
    ctx.lineTo(10, 34);
    ctx.bezierCurveTo(10, 12, 86, 12, 86, 34);
    ctx.lineTo(86, 48);
    ctx.closePath();
  };
  glossy(ctx, lid, '#b07aff', [10, 16, 86, 48], { line: '#3a1490', spec: false });
  for (const x of [24, 72]) {
    rrect(ctx, x - 5, 18, 10, 68, 3);
    fill(ctx, lin(ctx, x - 5, 0, x + 5, 0, ['#fff2a0', '#ffc93c', '#d08a10']));
    stroke(ctx, '#8a5200', 2);
  }
  rrect(ctx, 8, 42, 80, 9, 3);
  fill(ctx, lin(ctx, 0, 42, 0, 51, ['#fff2a0', '#e0a020']));
  stroke(ctx, '#8a5200', 2);
  rrect(ctx, 38, 38, 20, 24, 6);
  fill(ctx, lin(ctx, 0, 38, 0, 62, ['#fff6c0', '#ffc93c', '#e09010']));
  stroke(ctx, '#8a5200', 2.4);
  circle(ctx, 48, 48, 3.4);
  fill(ctx, '#5a2a00');
  rrect(ctx, 46.6, 49, 2.8, 7, 1.2);
  fill(ctx, '#5a2a00');
  twinkle(ctx, 16, 16, 7);
  twinkle(ctx, 82, 22, 5);
}
function gear(ctx) {
  const path = () => {
    ctx.beginPath();
    let first = true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      for (const [da, rr] of [[-0.22, 30], [-0.13, 42], [0.13, 42], [0.22, 30]]) {
        const x = 48 + Math.cos(a + da) * rr, y = 48 + Math.sin(a + da) * rr;
        if (first) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        first = false;
      }
    }
    ctx.closePath();
  };
  glossy(ctx, path, '#e8f2ff', [6, 6, 90, 90], { line: '#2a4a8a', lw: 7 });
  circle(ctx, 48, 48, 14);
  fill(ctx, lin(ctx, 0, 34, 0, 62, ['#1a3a80', '#3a6ad0']));
  stroke(ctx, '#2a4a8a', 3);
}
function roundBtn(ctx, base, line) {
  circle(ctx, 48, 52, 42);
  fill(ctx, line);
  glossy(ctx, () => circle(ctx, 48, 48, 40), base, [8, 8, 88, 88], { line, lw: 3, spec: false });
}
function plus(ctx) {
  roundBtn(ctx, '#46dc7c', '#137a3a');
  rrect(ctx, 40, 23, 16, 52, 6);
  fill(ctx, '#137a3a');
  rrect(ctx, 22, 41, 52, 16, 6);
  fill(ctx, '#137a3a');
  rrect(ctx, 41, 21, 14, 50, 5);
  fill(ctx, '#ffffff');
  rrect(ctx, 21, 39, 54, 14, 5);
  fill(ctx, '#ffffff');
}
function close(ctx) {
  roundBtn(ctx, '#ff5a6e', '#8a0f28');
  ctx.save();
  ctx.translate(48, 48);
  for (const a of [0.785, -0.785]) {
    ctx.save();
    ctx.rotate(a);
    rrect(ctx, -7, -23, 14, 50, 6);
    fill(ctx, '#8a0f28');
    rrect(ctx, -6.5, -25, 13, 48, 6);
    fill(ctx, '#ffffff');
    ctx.restore();
  }
  ctx.restore();
}
function tri(ctx) {
  ctx.beginPath();
  ctx.moveTo(40, 34);
  ctx.lineTo(40, 64);
  ctx.lineTo(66, 49);
  ctx.closePath();
}
function ad(ctx) {
  rrect(ctx, 30, 80, 36, 8, 4);
  fill(ctx, '#3a1490');
  glossy(ctx, () => rrect(ctx, 8, 18, 80, 62, 14), '#a37aff', [8, 18, 88, 80], { line: '#3a1490' });
  tri(ctx);
  stroke(ctx, '#3a1490', 5);
  tri(ctx);
  fill(ctx, '#ffffff');
}
function shackle(ctx, style, w) {
  ctx.beginPath();
  ctx.moveTo(28, 50);
  ctx.lineTo(28, 40);
  ctx.arc(48, 40, 20, Math.PI, 0);
  ctx.lineTo(68, 50);
  stroke(ctx, style, w);
}
function lock(ctx) {
  shackle(ctx, '#2a4a8a', 15);
  shackle(ctx, lin(ctx, 20, 0, 76, 0, ['#ffffff', '#c8daf4', '#8aa4cc']), 9);
  glossy(ctx, () => rrect(ctx, 18, 44, 60, 44, 10), '#ffc93c', [18, 44, 78, 88], { line: '#8a5200' });
  circle(ctx, 48, 62, 6);
  fill(ctx, '#7a4200');
  rrect(ctx, 45.5, 63, 5, 13, 2);
  fill(ctx, '#7a4200');
}
// ---- 아래 탭 ----
function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
}
function pin(ctx) {
  ctx.beginPath();
  ctx.moveTo(66, 46);
  ctx.bezierCurveTo(50, 30, 56, 10, 66, 10);
  ctx.bezierCurveTo(76, 10, 82, 30, 66, 46);
  ctx.closePath();
}
function map(ctx) {
  poly(ctx, [[8, 24], [34, 14], [62, 22], [88, 12], [88, 74], [62, 84], [34, 76], [8, 86]]);
  stroke(ctx, '#1f5a3a', 6);
  const panel = (pts, a, b) => {
    poly(ctx, pts);
    fill(ctx, lin(ctx, 0, 12, 0, 86, [a, b]));
  };
  panel([[8, 24], [34, 14], [34, 76], [8, 86]], '#c8f89a', '#6cc84c');
  panel([[34, 14], [62, 22], [62, 84], [34, 76]], '#98e478', '#4aae3c');
  panel([[62, 22], [88, 12], [88, 74], [62, 84]], '#c8f89a', '#6cc84c');
  ctx.beginPath();
  ctx.moveTo(62, 60);
  ctx.quadraticCurveTo(74, 52, 88, 58);
  ctx.lineTo(88, 74);
  ctx.lineTo(62, 84);
  ctx.closePath();
  fill(ctx, lin(ctx, 0, 52, 0, 84, ['#8ae8ff', '#3aaaf0']));
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(16, 74);
  ctx.quadraticCurveTo(30, 44, 50, 54);
  ctx.quadraticCurveTo(62, 60, 66, 42);
  stroke(ctx, '#ffffff', 4.5);
  ctx.setLineDash([]);
  pin(ctx);
  stroke(ctx, '#7a0a24', 5);
  pin(ctx);
  fill(ctx, lin(ctx, 0, 10, 0, 46, ['#ff9ab0', '#ff3d62', '#c8143c']));
  circle(ctx, 66, 22, 5);
  fill(ctx, '#ffffff');
}
function classic(ctx) {
  paintBlock(ctx, 8, 46, 40, '#36c8f8');
  paintBlock(ctx, 48, 46, 40, '#ffd23a');
  paintBlock(ctx, 48, 6, 40, '#ff5d72');
}
function handle(ctx, s, style, w) {
  ctx.beginPath();
  ctx.arc(48 + s * 30, 34, 11, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5);
  stroke(ctx, style, w);
}
function trophy(ctx) {
  for (const s of [-1, 1]) {
    handle(ctx, s, '#8a5200', 9);
    handle(ctx, s, '#ffc93c', 4.5);
  }
  const cup = () => {
    ctx.beginPath();
    ctx.moveTo(20, 14);
    ctx.lineTo(76, 14);
    ctx.bezierCurveTo(76, 48, 66, 60, 48, 62);
    ctx.bezierCurveTo(30, 60, 20, 48, 20, 14);
    ctx.closePath();
  };
  glossy(ctx, cup, '#ffc93c', [20, 14, 76, 62], { line: '#8a5200' });
  rrect(ctx, 41, 58, 14, 16, 3);
  fill(ctx, lin(ctx, 41, 0, 55, 0, ['#ffe070', '#c88a10']));
  stroke(ctx, '#8a5200', 2.5);
  glossy(ctx, () => rrect(ctx, 24, 72, 48, 16, 5), '#ff5a6e', [24, 72, 72, 88], { line: '#7a0a24', lw: 4, spec: false });
  starPath(ctx, 48, 34, 11, 5);
  fill(ctx, '#fff6c0');
}
function bagHandle(ctx, style, w) {
  ctx.beginPath();
  ctx.arc(48, 34, 16, Math.PI, 0);
  stroke(ctx, style, w);
}
function shop(ctx) {
  bagHandle(ctx, '#7a1450', 9);
  bagHandle(ctx, '#ff9ac8', 4);
  glossy(ctx, () => rrect(ctx, 12, 32, 72, 56, 12), '#ff6fae', [12, 32, 84, 88], { line: '#7a1450' });
  for (const x of [32, 64]) {
    circle(ctx, x, 44, 4);
    fill(ctx, '#7a1450');
  }
  starPath(ctx, 48, 64, 14, 6.5);
  stroke(ctx, '#9a5200', 3);
  starPath(ctx, 48, 64, 14, 6.5);
  fill(ctx, lin(ctx, 0, 50, 0, 78, ['#fff6b0', '#ffc93c']));
}
function palette(ctx) {
  const pal = () => {
    ctx.beginPath();
    ctx.moveTo(48, 10);
    ctx.bezierCurveTo(84, 10, 94, 40, 86, 58);
    ctx.bezierCurveTo(80, 72, 64, 64, 60, 74);
    ctx.bezierCurveTo(56, 86, 40, 90, 26, 84);
    ctx.bezierCurveTo(6, 74, 4, 46, 14, 30);
    ctx.bezierCurveTo(20, 18, 34, 10, 48, 10);
    ctx.closePath();
  };
  glossy(ctx, pal, '#ffd89a', [6, 10, 90, 88], { line: '#7a4a18', spec: false });
  circle(ctx, 62, 62, 7);
  fill(ctx, '#7a4a18');
  for (const [x, y, c] of [[26, 46, '#ff5d72'], [36, 26, '#ffd23a'], [58, 24, '#4cdc6e'], [74, 40, '#36c8f8'], [32, 68, '#b46cff']]) {
    circle(ctx, x, y + 1.5, 9.5);
    fill(ctx, dim(c, 0.5));
    circle(ctx, x, y, 9);
    fill(ctx, rad(ctx, x - 3, y - 3, 0, 10, [lit(c, 0.6), c]));
  }
}
// ---- 부스터 ----
function rocket(ctx) {
  ctx.save();
  ctx.translate(48, 48);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-48, -48);
  ctx.beginPath();
  ctx.moveTo(38, 74);
  ctx.quadraticCurveTo(48, 104, 58, 74);
  fill(ctx, lin(ctx, 0, 74, 0, 98, ['#fff3a0', '#ffa030', 'rgba(255,80,30,0.2)']));
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(48 + s * 14, 50);
    ctx.quadraticCurveTo(48 + s * 30, 62, 48 + s * 28, 80);
    ctx.lineTo(48 + s * 12, 72);
    ctx.closePath();
    fill(ctx, lin(ctx, 48, 0, 48 + s * 30, 0, ['#ff7a8a', '#d81e3e']));
    stroke(ctx, '#6a0a1e', 3);
  }
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(48, 6);
    ctx.bezierCurveTo(66, 20, 66, 56, 60, 76);
    ctx.lineTo(36, 76);
    ctx.bezierCurveTo(30, 56, 30, 20, 48, 6);
    ctx.closePath();
  };
  body();
  stroke(ctx, '#2a3a78', 5);
  body();
  fill(ctx, lin(ctx, 32, 0, 64, 0, ['#ffffff', '#e8eeff', '#a8b8e0']));
  clipped(ctx, body, () => {
    ctx.fillStyle = lin(ctx, 32, 0, 64, 0, ['#ff7a8a', '#ff3d5a', '#c81a38']);
    ctx.beginPath();
    ctx.moveTo(30, 26);
    ctx.quadraticCurveTo(48, 20, 66, 26);
    ctx.lineTo(66, 0);
    ctx.lineTo(30, 0);
    ctx.fill();
    ctx.fillRect(30, 68, 36, 10);
  });
  circle(ctx, 48, 44, 9);
  fill(ctx, '#2a3a78');
  circle(ctx, 48, 44, 6.5);
  fill(ctx, lin(ctx, 0, 38, 0, 50, ['#c8f6ff', '#3aaaf0']));
  ellipse(ctx, 41, 40, 2.6, 10);
  fill(ctx, 'rgba(255,255,255,0.9)');
  ctx.restore();
}
function plus3(ctx) {
  paintBlock(ctx, 6, 46, 30, '#4cdc6e');
  paintBlock(ctx, 36, 46, 30, '#4cdc6e');
  paintBlock(ctx, 6, 16, 30, '#4cdc6e');
  paintBlock(ctx, 60, 62, 30, '#4cdc6e');
  circle(ctx, 70, 28, 20);
  fill(ctx, '#137a3a');
  glossy(ctx, () => circle(ctx, 70, 26, 18), '#46dc7c', [52, 8, 88, 44], { line: '#137a3a', lw: 2, spec: false });
  rrect(ctx, 66, 14, 8, 24, 3);
  fill(ctx, '#ffffff');
  rrect(ctx, 58, 22, 24, 8, 3);
  fill(ctx, '#ffffff');
}
function small(ctx) {
  paintBlock(ctx, 12, 50, 30, '#ffd23a');
  paintBlock(ctx, 42, 50, 30, '#ffd23a');
  paintBlock(ctx, 54, 18, 30, '#36c8f8');
  starPath(ctx, 26, 28, 14, 6);
  stroke(ctx, '#9a5200', 3);
  starPath(ctx, 26, 28, 14, 6);
  fill(ctx, lin(ctx, 0, 14, 0, 42, ['#fffbe0', '#ffd23f']));
}
function hammer(ctx) {
  ctx.save();
  ctx.translate(48, 48);
  ctx.rotate(-Math.PI / 4);
  ctx.translate(-48, -48);
  glossy(ctx, () => rrect(ctx, 41, 34, 14, 58, 6), '#e0a060', [41, 34, 55, 92], { line: '#5a2a0a', lw: 4, gloss: false, spec: false });
  ctx.beginPath();
  ctx.moveTo(45, 40);
  ctx.lineTo(45, 86);
  stroke(ctx, 'rgba(255,240,200,0.6)', 2.4);
  glossy(ctx, () => rrect(ctx, 16, 10, 64, 30, 9), '#c8daf4', [16, 10, 80, 40], { line: '#24386a' });
  for (const x of [20, 70]) {
    rrect(ctx, x, 12, 6, 26, 3);
    fill(ctx, 'rgba(40,60,110,0.35)');
  }
  ctx.restore();
}
function arrowArc(ctx, cx, cy, r, a0, a1, col, line, head) {
  const hx = cx + Math.cos(a1) * r, hy = cy + Math.sin(a1) * r, t = a1 + (a1 > a0 ? Math.PI / 2 : -Math.PI / 2);
  const tip = () => {
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(t) * head, hy + Math.sin(t) * head);
    ctx.lineTo(hx + Math.cos(t + 2.3) * head * 0.9, hy + Math.sin(t + 2.3) * head * 0.9);
    ctx.lineTo(hx + Math.cos(t - 2.3) * head * 0.9, hy + Math.sin(t - 2.3) * head * 0.9);
    ctx.closePath();
  };
  const arc = () => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1, a1 < a0);
  };
  arc();
  stroke(ctx, line, 17);
  tip();
  stroke(ctx, line, 6);
  arc();
  stroke(ctx, col, 10);
  tip();
  fill(ctx, col);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, a0 + (a1 - a0) * 0.1, a0 + (a1 - a0) * 0.5, a1 < a0);
  stroke(ctx, 'rgba(255,255,255,0.6)', 3);
}
function shuffle(ctx) {
  arrowArc(ctx, 48, 48, 28, Math.PI * 1.05, Math.PI * 1.75, '#5be37a', '#137a3a', 15);
  arrowArc(ctx, 48, 48, 28, Math.PI * 0.05, Math.PI * 0.75, '#5be37a', '#137a3a', 15);
  circle(ctx, 48, 48, 11);
  fill(ctx, '#9a5200');
  circle(ctx, 48, 47, 9);
  fill(ctx, rad(ctx, 45, 44, 0, 10, ['#fff6b0', '#ffc93c']));
}
function undo(ctx) {
  arrowArc(ctx, 52, 54, 27, Math.PI * 0.55, -Math.PI * 0.95, '#ffa040', '#8a3a00', 17);
}
function bolt(ctx) {
  poly(ctx, [[50, 12], [32, 52], [48, 50], [42, 86], [66, 42], [52, 44], [62, 12]]);
}
function line(ctx) {
  ['#ff5d72', '#36c8f8', '#4cdc6e'].forEach((c, k) => paintBlock(ctx, 4 + k * 30, 34, 30, c));
  rrect(ctx, 0, 42, 96, 14, 7);
  fill(ctx, '#9a5200');
  rrect(ctx, 2, 44, 92, 10, 5);
  fill(ctx, lin(ctx, 0, 44, 0, 54, ['#fffbe0', '#ffd23f']));
  bolt(ctx);
  stroke(ctx, '#9a5200', 5);
  bolt(ctx);
  fill(ctx, lin(ctx, 0, 12, 0, 86, ['#ffffff', '#fff3a0', '#ffc93c']));
}

const DRAW = {
  coin, heart, heartInf, star, chest, gear, plus, close, ad, lock,
  map, classic, trophy, shop, palette,
  rocket, plus3, small, hammer, shuffle, undo, line,
  rocketMark: rocket,
};

export const ICONS = Object.keys(DRAW);

export function makeIcons(scene) {
  for (const [name, fn] of Object.entries(DRAW)) canvasTex(scene, 'ic_' + name, 96, 96, fn);
}

export function icon(scene, x, y, name, size = 48) {
  const im = scene.add.image(x, y, 'ic_' + name);
  im.setDisplaySize(size, size);
  return im;
}
