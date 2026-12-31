// 아이콘과 판 위의 블록·보석·나무상자 — 캔버스 붓(paint.js)으로 칠한다.
// 모든 그림이 같은 규칙: 진한 같은 계열 테두리 → 위가 밝은 그라데이션 몸 → 위쪽 유리 반짝임 → 하얀 점.
// 키 이름: ic_coin, ic_heart ... (makeIcons), blk1~7, gem, wood, bomb, slot, ice2, ice1, vine, stone, tbomb, snow, lock, lockopen, key (makeBoardArt)
import { canvasTex, lit, dim, rgba, circle, ellipse, rrect, lin, rad, fill, stroke, clipped, softSpot } from './paint.js';

// 블록 색과 빈칸 색은 테마가 바꾼다 (src/game/theme.js)
export const BLOCK_HEX = [null, '#ff5d72', '#ff9f3a', '#ffd23a', '#4cdc6e', '#36c8f8', '#5a82ff', '#b46cff'];
export const BOARD_LOOK = { slot: ['#1f42a2', '#2a55c0', '#3264d0'] };

// ---------- 공통 붓 ----------

// 유리처럼 반짝이는 덩어리 하나: 진한 테두리 → 그라데이션 → 윗쪽 반짝임 → 아래 그늘
function glossy(ctx, path, base, box, opts = {}) {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  const line = opts.line || dim(base, 0.6);
  path();
  stroke(ctx, line, opts.lw ?? 6);
  path();
  fill(ctx, lin(ctx, 0, y0, 0, y1, [[0, lit(base, 0.36)], [0.5, base], [1, dim(base, 0.28)]]));
  clipped(ctx, path, () => {
    // 테두리 안쪽: 위는 밝은 빛, 아래는 짙은 그늘
    path();
    stroke(ctx, lin(ctx, 0, y0, 0, y1, [[0, rgba(lit(base, 0.8), 0.95)], [0.45, rgba(lit(base, 0.5), 0.25)], [0.7, rgba(dim(base, 0.3), 0.15)], [1, rgba(dim(base, 0.45), 0.7)]]), Math.max(4, w * 0.075));
    // 아래쪽 안에서 비치는 빛
    ctx.save();
    ctx.translate((x0 + x1) / 2, y1 - h * 0.2);
    ctx.scale(1, Math.min(1, (h * 0.3) / (w * 0.4)));
    circle(ctx, 0, 0, w * 0.4);
    fill(ctx, glowFill(ctx, 0, 0, w * 0.4, lit(base, 0.5), 0.55));
    ctx.restore();
    if (opts.gloss !== false) {
      const gh = h * (opts.glossH ?? 0.45);
      ellipse(ctx, (x0 + x1) / 2, y0 + gh * 0.42, w * 0.41, gh * 0.5);
      fill(ctx, lin(ctx, 0, y0, 0, y0 + gh, ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.06)']));
    }
  });
  if (opts.spec !== false) {
    ellipse(ctx, x0 + w * 0.25, y0 + h * 0.22, Math.max(2, w * 0.065), Math.max(1.6, w * 0.042), -0.6);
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
  ctx.moveTo(cx, cy + s * 0.44);
  ctx.bezierCurveTo(cx - s * 0.16, cy + s * 0.34, cx - s * 0.5, cy + s * 0.12, cx - s * 0.5, cy - s * 0.17);
  ctx.bezierCurveTo(cx - s * 0.5, cy - s * 0.42, cx - s * 0.17, cy - s * 0.52, cx, cy - s * 0.27);
  ctx.bezierCurveTo(cx + s * 0.17, cy - s * 0.52, cx + s * 0.5, cy - s * 0.42, cx + s * 0.5, cy - s * 0.17);
  ctx.bezierCurveTo(cx + s * 0.5, cy + s * 0.12, cx + s * 0.16, cy + s * 0.34, cx, cy + s * 0.44);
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
// 아래에서부터: 진한 같은 색 테두리 → 두께(아랫입술) → 윗면 → 안에서 비치는 빛 → 모서리 빛 → 유리 반짝임
export function paintBlock(ctx, x, y, s, col) {
  const r = s * 0.23;
  // 테두리 겸 바닥: 블록 색을 진하게
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, [dim(col, 0.4), dim(col, 0.66)]));
  // 두께(아랫입술): 윗면보다 확실히 어둡다
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.92);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, [dim(col, 0.3), dim(col, 0.48)]));
  // 아랫입술에 비친 바닥 빛: 가늘고 부드러운 띠
  rrect(ctx, x + s * 0.2, y + s * 0.902, s * 0.6, s * 0.03, s * 0.015);
  fill(ctx, lin(ctx, x + s * 0.2, 0, x + s * 0.8, 0, [rgba(lit(col, 0.2), 0), rgba(lit(col, 0.2), 0.42), rgba(lit(col, 0.2), 0.42), rgba(lit(col, 0.2), 0)]));
  // 윗면
  const fx = x + s * 0.038, fy = y + s * 0.042, fw = s * 0.924, fh = s * 0.8;
  const face = () => rrect(ctx, fx, fy, fw, fh, r * 0.92);
  face();
  // 빛이 왼쪽 위에서 오므로 살짝 비스듬히: 왼쪽 위는 밝고 오른쪽 아래는 짙다
  fill(ctx, lin(ctx, fx + fw * 0.3, fy, fx + fw * 0.62, fy + fh, [[0, lit(col, 0.3)], [0.48, col], [1, dim(col, 0.14)]]));
  clipped(ctx, face, () => {
    // 오른쪽·아래 가장자리는 살짝 짙게 (볼록한 느낌)
    face();
    stroke(ctx, lin(ctx, fx + fw * 0.3, fy + fh * 0.25, fx + fw, fy + fh, [rgba(dim(col, 0.3), 0), rgba(dim(col, 0.3), 0.5)]), s * 0.11);
    // 젤리 속: 아래쪽 안에 고인 빛. 가장자리에서 조금 떨어져 있어서 둘레가 짙은 띠로 남는다
    const k = s * 0.05;
    clipped(ctx, () => rrect(ctx, fx + k, fy + k, fw - k * 2, fh - k * 2, r * 0.92 - k), () => {
      ctx.fillStyle = lin(ctx, 0, fy + fh * 0.52, 0, fy + fh - k, [rgba(lit(col, 0.5), 0), rgba(lit(col, 0.5), 0.3), rgba(lit(col, 0.55), 0.62)]);
      ctx.fillRect(x, fy + fh * 0.5, s, fh * 0.5);
      softSpot(ctx, x + s * 0.5, y + s * 0.78, s * 0.36, s * 0.13, lit(col, 0.6), 0.4);
    });
    // 윗모서리 깎임: 위는 밝게, 내려가면서 사라진다
    face();
    stroke(ctx, lin(ctx, 0, fy, 0, fy + fh * 0.45, [rgba(lit(col, 0.8), 0.95), rgba(lit(col, 0.6), 0.2), rgba(lit(col, 0.6), 0)]), s * 0.09);
    // 왼쪽 위 모서리를 따라 도는 또렷한 흰 빛
    face();
    stroke(ctx, lin(ctx, fx, fy, fx + fw * 0.5, fy + fh * 0.36, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]), s * 0.04);
  });
  // 유리 반짝임: 아래가 둥글게 처진 윗쪽 띠
  const gx = x + s * 0.115, gy = y + s * 0.095, gw = s * 0.77, gh = s * 0.27, gr = s * 0.14;
  ctx.beginPath();
  ctx.moveTo(gx + gr, gy);
  ctx.lineTo(gx + gw - gr, gy);
  ctx.quadraticCurveTo(gx + gw, gy, gx + gw, gy + gr);
  ctx.lineTo(gx + gw, gy + gh * 0.78);
  ctx.quadraticCurveTo(x + s * 0.5, gy + gh * 1.4, gx, gy + gh * 0.78);
  ctx.lineTo(gx, gy + gr);
  ctx.quadraticCurveTo(gx, gy, gx + gr, gy);
  ctx.closePath();
  fill(ctx, lin(ctx, 0, gy, 0, gy + gh * 1.15, ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.1)']));
  // 하얀 알약 빛과 점
  rrect(ctx, x + s * 0.17, y + s * 0.135, s * 0.25, s * 0.082, s * 0.041);
  fill(ctx, 'rgba(255,255,255,0.96)');
  circle(ctx, x + s * 0.5, y + s * 0.176, s * 0.038);
  fill(ctx, 'rgba(255,255,255,0.9)');
}
// 가운데가 밝고 가로로 퍼지는 빛
function glowFill(ctx, x, y, r, col, a) {
  return rad(ctx, x, y, 0, r, [rgba(col, a), rgba(col, a * 0.55), rgba(col, 0)]);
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

// 심지 끝 불꽃: 뾰족한 여덟 갈래 불똥
function sparkBurst(ctx, cx, cy, R) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2, rr = i % 2 ? R * 0.46 : i % 4 ? R * 0.74 : R;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  stroke(ctx, '#d8420a', R * 0.34);
  fill(ctx, rad(ctx, cx, cy, 0, R, ['#ffffff', '#fff2a0', '#ffb62a', '#ff7a2a']));
  circle(ctx, cx, cy, R * 0.3);
  fill(ctx, '#ffffff');
}
// 못 머리
function nail(ctx, cx, cy, r, rim, light, dark) {
  circle(ctx, cx, cy + r * 0.25, r * 1.2);
  fill(ctx, rim);
  circle(ctx, cx, cy, r);
  fill(ctx, rad(ctx, cx - r * 0.35, cy - r * 0.4, 0, r * 1.3, [light, dark]));
  circle(ctx, cx - r * 0.3, cy - r * 0.35, r * 0.32);
  fill(ctx, 'rgba(255,255,255,0.9)');
}

// 나무 상자: 테두리 널 네 장 + 안쪽에 들어간 널빤지 + 비스듬한 버팀목 + 못
function paintWood(ctx, x, y, s) {
  const r = s * 0.15;
  const L = (pts, style, w) => {
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(x + s * a, y + s * b) : ctx.moveTo(x + s * a, y + s * b)));
    stroke(ctx, style, s * w);
  };
  // 테두리 겸 바닥
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, ['#7a3a10', '#4a1e06']));
  // 옆면(두께)
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.9);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, ['#b0601f', '#86420f']));
  clipped(ctx, lip, () => {
    for (const a of [0.2, 0.8]) L([[a, 0.84], [a, 0.97]], 'rgba(84,36,6,0.6)', 0.022);
    L([[0.24, 0.915], [0.76, 0.915]], 'rgba(255,196,128,0.4)', 0.026);
  });
  // 윗면
  const fx = 0.038, fy = 0.042, fw = 0.924, fh = 0.8;
  const body = () => rrect(ctx, x + s * fx, y + s * fy, s * fw, s * fh, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y + s * fy, 0, y + s * (fy + fh), ['#ffd596', '#f5a857', '#dd8638']));
  const px = 0.185, py = 0.18, pw = 0.63, ph = 0.525; // 안쪽 널빤지
  const panel = () => {
    ctx.beginPath();
    ctx.rect(x + s * px, y + s * py, s * pw, s * ph);
  };
  clipped(ctx, body, () => {
    ctx.lineCap = 'butt';
    // 테두리 널의 나뭇결
    L([[0.1, 0.1], [0.3, 0.085], [0.52, 0.1]], 'rgba(176,96,34,0.5)', 0.016);
    L([[0.62, 0.12], [0.76, 0.108], [0.9, 0.12]], 'rgba(176,96,34,0.45)', 0.016);
    L([[0.1, 0.775], [0.34, 0.79], [0.5, 0.772]], 'rgba(150,76,22,0.5)', 0.016);
    L([[0.6, 0.795], [0.78, 0.778], [0.9, 0.792]], 'rgba(150,76,22,0.45)', 0.016);
    L([[0.105, 0.26], [0.118, 0.44], [0.102, 0.62]], 'rgba(170,90,30,0.45)', 0.016);
    L([[0.895, 0.25], [0.88, 0.46], [0.898, 0.64]], 'rgba(150,76,22,0.45)', 0.016);
    // 위·아래 널과 옆 널이 만나는 이음매
    for (const b of [py, py + ph]) for (const [a0, a1] of [[fx, px], [px + pw, fx + fw]]) {
      L([[a0, b], [a1, b]], 'rgba(132,66,18,0.75)', 0.02);
      L([[a0, b + 0.018], [a1, b + 0.018]], 'rgba(255,226,170,0.45)', 0.012);
    }
    // 안쪽 널빤지: 테두리보다 한 단 들어가서 짙다
    panel();
    fill(ctx, lin(ctx, 0, y + s * py, 0, y + s * (py + ph), ['#c87430', '#de8e40', '#e69a4a']));
    clipped(ctx, panel, () => {
      for (const k of [1, 2]) {
        const b = py + (ph * k) / 3;
        L([[px, b], [px + pw, b]], 'rgba(120,56,14,0.8)', 0.022);
        L([[px, b + 0.019], [px + pw, b + 0.019]], 'rgba(255,214,150,0.4)', 0.012);
      }
      L([[0.24, 0.27], [0.38, 0.262], [0.5, 0.275]], 'rgba(130,62,16,0.4)', 0.014);
      L([[0.56, 0.62], [0.68, 0.61], [0.78, 0.622]], 'rgba(130,62,16,0.4)', 0.014);
      // 테두리 널이 드리운 그늘
      ctx.fillStyle = lin(ctx, 0, y + s * py, 0, y + s * (py + 0.1), ['rgba(96,40,6,0.6)', 'rgba(96,40,6,0)']);
      ctx.fillRect(x + s * px, y + s * py, s * pw, s * 0.1);
      ctx.fillStyle = lin(ctx, x + s * px, 0, x + s * (px + 0.07), 0, ['rgba(96,40,6,0.4)', 'rgba(96,40,6,0)']);
      ctx.fillRect(x + s * px, y + s * py, s * 0.07, s * ph);
      // 비스듬한 버팀목 (왼쪽 아래 → 오른쪽 위): 그림자 → 테두리 → 널 → 결
      const A = [px - 0.04, py + ph + 0.035], B = [px + pw + 0.04, py - 0.035];
      L([[A[0] + 0.012, A[1] + 0.04], [B[0] + 0.012, B[1] + 0.04]], 'rgba(92,38,6,0.42)', 0.17);
      L([A, B], '#8a4614', 0.185);
      L([A, B], lin(ctx, x + s * 0.4, y + s * 0.36, x + s * 0.6, y + s * 0.56, ['#ffdca6', '#f6b062', '#e2903e']), 0.14);
      L([[A[0] - 0.034, A[1] - 0.034], [B[0] - 0.034, B[1] - 0.034]], 'rgba(255,246,222,0.7)', 0.018);
      L([[A[0] + 0.02, A[1] + 0.02], [B[0] + 0.02, B[1] + 0.02]], 'rgba(170,90,30,0.45)', 0.014);
    });
    // 테두리 널 안쪽 모서리: 위·왼쪽은 그늘진 턱, 아래·오른쪽은 빛 받는 턱
    panel();
    stroke(ctx, '#8a4614', s * 0.026);
    L([[px + pw + 0.02, py], [px + pw + 0.02, py + ph + 0.02], [px, py + ph + 0.02]], 'rgba(255,232,180,0.6)', 0.014);
    ctx.lineCap = 'round';
    // 윗모서리 빛
    body();
    stroke(ctx, lin(ctx, 0, y + s * fy, 0, y + s * (fy + fh * 0.4), ['rgba(255,244,214,0.95)', 'rgba(255,236,190,0)']), s * 0.07);
    body();
    stroke(ctx, lin(ctx, 0, y + s * (fy + fh * 0.6), 0, y + s * (fy + fh), ['rgba(150,70,16,0)', 'rgba(150,70,16,0.55)']), s * 0.06);
  });
  for (const [a, b] of [[0.112, 0.112], [0.888, 0.112], [0.112, 0.772], [0.888, 0.772]]) nail(ctx, x + s * a, y + s * b, s * 0.036, '#7a3c0e', '#fff6cc', '#c8902a');
  rrect(ctx, x + s * 0.2, y + s * 0.066, s * 0.3, s * 0.034, s * 0.017);
  fill(ctx, 'rgba(255,255,255,0.6)');
}

// 폭탄 블록: 보랏빛 둥근 폭탄 + 쇠 꼭지 + 심지 + 불똥
function paintBomb(ctx, x, y, s) {
  const cx = x + s * 0.47, cy = y + s * 0.585, R = s * 0.335;
  // 심지
  ctx.beginPath();
  ctx.moveTo(x + s * 0.6, y + s * 0.26);
  ctx.quadraticCurveTo(x + s * 0.63, y + s * 0.13, x + s * 0.74, y + s * 0.15);
  stroke(ctx, '#5a3410', s * 0.085);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.6, y + s * 0.26);
  ctx.quadraticCurveTo(x + s * 0.63, y + s * 0.13, x + s * 0.74, y + s * 0.15);
  stroke(ctx, '#d8b47a', s * 0.045);
  // 몸통
  circle(ctx, cx, cy + s * 0.025, R + s * 0.035);
  fill(ctx, '#1c1240');
  circle(ctx, cx, cy, R);
  fill(ctx, rad(ctx, cx - R * 0.35, cy - R * 0.4, R * 0.05, R * 1.35, ['#b8a2ff', '#6a48e0', '#3a22a0', '#241464']));
  clipped(ctx, () => circle(ctx, cx, cy, R), () => {
    // 아래·오른쪽 가장자리에 도는 되비친 빛
    circle(ctx, cx - R * 0.12, cy - R * 0.14, R * 1.02);
    stroke(ctx, 'rgba(160,140,255,0.55)', s * 0.045);
  });
  // 쇠 꼭지
  ctx.save();
  ctx.translate(x + s * 0.6, y + s * 0.29);
  ctx.rotate(0.5);
  rrect(ctx, -s * 0.105, -s * 0.07, s * 0.21, s * 0.13, s * 0.03);
  fill(ctx, '#1c1240');
  rrect(ctx, -s * 0.085, -s * 0.055, s * 0.17, s * 0.095, s * 0.022);
  fill(ctx, lin(ctx, -s * 0.085, 0, s * 0.085, 0, ['#e4dcff', '#9a86e0', '#5a44b0']));
  ctx.restore();
  // 반짝임
  ellipse(ctx, cx - R * 0.42, cy - R * 0.5, R * 0.3, R * 0.17, -0.6);
  fill(ctx, 'rgba(255,255,255,0.88)');
  circle(ctx, cx - R * 0.7, cy - R * 0.08, R * 0.07);
  fill(ctx, 'rgba(255,255,255,0.75)');
  sparkBurst(ctx, x + s * 0.77, y + s * 0.15, s * 0.115);
}

// 빈칸: 판을 파낸 자리. 위·왼쪽 벽이 그늘지고 아래 턱에 빛이 걸린다. 블록이 돋보이게 조용하게.
function paintSlot(ctx, x, y, s) {
  const [c0, c1, c2] = BOARD_LOOK.slot;
  const a = s * 0.035, w = s * 0.93, r = s * 0.2;
  const p = () => rrect(ctx, x + a, y + a, w, w, r);
  // 아래·오른쪽 턱에 걸린 빛
  rrect(ctx, x + a, y + a + s * 0.022, w, w, r);
  fill(ctx, lin(ctx, 0, y + s * 0.6, 0, y + s, [rgba(lit(c2, 0.5), 0), rgba(lit(c2, 0.5), 0.6)]));
  // 파인 벽 (그늘)
  p();
  fill(ctx, dim(c0, 0.42));
  clipped(ctx, p, () => {
    // 바닥: 벽보다 아래·오른쪽으로 밀려 있어서 위·왼쪽에 벽이 초승달처럼 보인다
    rrect(ctx, x + a + s * 0.022, y + a + s * 0.05, w, w, r * 0.92);
    fill(ctx, lin(ctx, 0, y, 0, y + s, [dim(c0, 0.1), c1, lit(c2, 0.06)]));
    // 벽이 바닥에 드리운 부드러운 그늘
    ctx.fillStyle = lin(ctx, 0, y + s * 0.07, 0, y + s * 0.4, [rgba(dim(c0, 0.55), 0.6), rgba(dim(c0, 0.55), 0)]);
    ctx.fillRect(x, y, s, s * 0.4);
    ctx.fillStyle = lin(ctx, x + s * 0.05, 0, x + s * 0.2, 0, [rgba(dim(c0, 0.55), 0.32), rgba(dim(c0, 0.55), 0)]);
    ctx.fillRect(x, y, s * 0.2, s);
    // 바닥 아래쪽에 고인 빛
    softSpot(ctx, x + s * 0.55, y + s * 0.84, s * 0.55, s * 0.3, lit(c2, 0.4), 0.36);
  });
}

// ---------- 장애물 ----------

// 얼음: 반투명 하늘색 얼음 덩어리. layers 2 = 두꺼운 얼음, 1 = 금이 간 얼음
// 얼음: 둥근 블록과 헷갈리지 않게 모서리가 깎인 얼음덩이. 2겹 = 눈꽃 무늬가 든 단단한 얼음, 1겹 = 금이 가고 귀퉁이가 떨어진 얼음
function paintIce(ctx, x, y, s, layers) {
  const P = (a, b) => [x + s * a, y + s * b];
  const path = (pts) => {
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(...P(a, b)) : ctx.moveTo(...P(a, b))));
    ctx.closePath();
  };
  // 바깥 여덟 모서리와 안쪽 윗면
  const O = [[0.24, 0.03], [0.76, 0.03], [0.97, 0.23], [0.97, 0.69], [0.77, 0.89], [0.23, 0.89], [0.03, 0.69], [0.03, 0.23]];
  const I = [[0.31, 0.17], [0.69, 0.17], [0.82, 0.3], [0.82, 0.62], [0.69, 0.75], [0.31, 0.75], [0.18, 0.62], [0.18, 0.3]];
  if (layers < 2) return paintBrokenIce(ctx, x, y, s, path);
  // 두께
  ctx.lineJoin = 'round';
  path(O.map(([a, b]) => [a, b + 0.085]));
  fill(ctx, '#1f6fae');
  stroke(ctx, '#1f6fae', s * 0.03);
  path(O);
  fill(ctx, '#8fd4f6');
  stroke(ctx, '#1f6fae', s * 0.045);
  // 깎인 면: 위는 하얗고 아래로 갈수록 푸르게
  const F = ['#ffffff', '#d2f3ff', '#7fcbf2', '#4aa2dc', '#3a8fce', '#56aee4', '#b4e6fc', '#f2fcff'];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    path([O[i], O[j], I[j], I[i]]);
    fill(ctx, F[i]);
  }
  path(I);
  fill(ctx, lin(ctx, x, y + s * 0.17, x + s * 0.3, y + s * 0.75, ['#8fdcfb', '#4db4ec', '#2f93d8']));
  path(I);
  stroke(ctx, 'rgba(255,255,255,0.9)', s * 0.025);
  // 하얀 눈꽃
  const cx = x + s * 0.5, cy = y + s * 0.46, R = s * 0.25;
  const flake = () => {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const t = (Math.PI / 3) * k + Math.PI / 6, ux = Math.cos(t), uy = Math.sin(t);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + ux * R, cy + uy * R);
      for (const e of [-1, 1]) {
        const q = t + e * 0.85;
        ctx.moveTo(cx + ux * R * 0.55, cy + uy * R * 0.55);
        ctx.lineTo(cx + ux * R * 0.55 + Math.cos(q) * R * 0.36, cy + uy * R * 0.55 + Math.sin(q) * R * 0.36);
      }
    }
  };
  ctx.lineCap = 'round';
  flake();
  stroke(ctx, 'rgba(16,84,150,0.55)', s * 0.105);
  flake();
  stroke(ctx, '#ffffff', s * 0.056);
  twinkle(ctx, x + s * 0.8, y + s * 0.14, s * 0.1);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
}

// 한 번 깨진 얼음: 한 점에서 갈라진 얼음 조각들. 조각마다 두께와 밝기가 달라서 틈이 벌어진 것처럼 보인다
function paintBrokenIce(ctx, x, y, s, path) {
  const C = [0.46, 0.5]; // 맞아서 갈라진 곳
  // 조각들: 바깥 모서리를 따라 도는 점 (마지막은 C 쪽 끝). move = 밀려난 만큼, col = [윗면 밝은 색, 어두운 색]
  const S = [
    { p: [[0.23, 0.03], [0.62, 0.03], [0.56, 0.24], C, [0.33, 0.3]], m: [-0.01, -0.02], c: ['#ffffff', '#c4ebfc'] },
    { p: [[0.62, 0.03], [0.78, 0.04], [0.96, 0.24], [0.72, 0.36], C, [0.56, 0.24]], m: [0.035, -0.015], c: ['#e6f8ff', '#8fd2f4'] },
    { p: [[0.96, 0.24], [0.96, 0.62], [0.7, 0.56], C, [0.72, 0.36]], m: [0.03, 0.015], c: ['#b4e4fa', '#62b4e4'] },
    { p: [[0.96, 0.62], [0.96, 0.7], [0.77, 0.88], [0.5, 0.88], [0.56, 0.7], C, [0.7, 0.56]], m: [0.02, 0.035], c: ['#94d2f4', '#4a9ed8'] },
    { p: [[0.5, 0.88], [0.24, 0.88], [0.16, 0.79], [0.32, 0.62], C, [0.56, 0.7]], m: [-0.015, 0.035], c: ['#c2eafb', '#74c0ea'] },
    { p: [[0.16, 0.79], [0.04, 0.68], [0.04, 0.24], [0.23, 0.03], [0.33, 0.3], C, [0.32, 0.62]], m: [-0.035, 0.005], c: ['#f4fcff', '#a8dcf6'] },
  ];
  ctx.lineJoin = 'round';
  // 틈 사이로 보이는 어두운 속
  path([[0.24, 0.08], [0.76, 0.08], [0.93, 0.26], [0.93, 0.7], [0.76, 0.92], [0.24, 0.92], [0.07, 0.7], [0.07, 0.26]]);
  fill(ctx, '#0f4a86');
  for (const { p, m, c } of S) {
    // 조각의 가운데로 조금 줄여서 틈을 벌린다
    const mx = p.reduce((t, q) => t + q[0], 0) / p.length, my = p.reduce((t, q) => t + q[1], 0) / p.length;
    const k = 0.86;
    const q = p.map(([a, b]) => [mx + (a - mx) * k + m[0], my + (b - my) * k + m[1]]);
    path(q.map(([a, b]) => [a, b + 0.075]));
    fill(ctx, '#2a7cba');
    path(q);
    fill(ctx, lin(ctx, x + s * (mx - 0.2), y + s * (my - 0.2), x + s * (mx + 0.2), y + s * (my + 0.2), c));
    clipped(ctx, () => path(q), () => {
      // 깨진 단면: 위·왼쪽 모서리는 하얗게, 아래·오른쪽은 푸르게
      path(q.map(([a, b]) => [a + 0.012, b + 0.014]));
      stroke(ctx, 'rgba(40,120,185,0.35)', s * 0.03);
      path(q.map(([a, b]) => [a + 0.008, b + 0.01]));
      stroke(ctx, 'rgba(255,255,255,0.95)', s * 0.034);
    });
  }
  // 튄 부스러기
  for (const t of [[[0.86, 0.03], [0.97, 0.06], [0.92, 0.15]], [[0.03, 0.85], [0.13, 0.88], [0.07, 0.96]], [[0.42, 0.44], [0.51, 0.45], [0.47, 0.54]]]) {
    path(t.map(([a, b]) => [a, b + 0.03]));
    fill(ctx, '#2a7cba');
    path(t);
    fill(ctx, '#ffffff');
  }
  ctx.lineJoin = 'miter';
}

// 덩굴: 진초록 덩굴 뭉치 위에 잎사귀
function paintVine(ctx, x, y, s) {
  const r = s * 0.28;
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, ['#1c5a14', '#0e3a10']));
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.92);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, ['#237a1c', '#175a16']));
  const body = () => rrect(ctx, x + s * 0.038, y + s * 0.042, s * 0.924, s * 0.82, r * 0.92);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.87, ['#66d840', '#34a428', '#22781c']));
  clipped(ctx, body, () => {
    // 꼬인 줄기: 짙은 줄 + 그 위에 밝은 줄
    for (const [a, b, w] of [[0.02, 0.8, 0.085], [0.14, 0.2, 0.07], [0.0, 0.48, 0.06]]) {
      const stem = (dy) => {
        ctx.beginPath();
        ctx.moveTo(x + s * a, y + s * (b + dy));
        ctx.bezierCurveTo(x + s * 0.4, y + s * (b - 0.35 + dy), x + s * 0.6, y + s * (b + 0.35 + dy), x + s * 1.0, y + s * (b - 0.05 + dy));
      };
      stem(0);
      stroke(ctx, 'rgba(16,66,14,0.75)', s * w);
      stem(-0.012);
      stroke(ctx, 'rgba(120,220,80,0.4)', s * w * 0.3);
    }
    softSpot(ctx, x + s * 0.5, y + s * 0.82, s * 0.4, s * 0.12, '#7ae04a', 0.35);
    body();
    stroke(ctx, lin(ctx, 0, y + s * 0.04, 0, y + s * 0.4, ['rgba(210,255,150,0.85)', 'rgba(210,255,150,0)']), s * 0.07);
    body();
    stroke(ctx, lin(ctx, 0, y + s * 0.55, 0, y + s * 0.86, ['rgba(12,60,14,0)', 'rgba(12,60,14,0.55)']), s * 0.08);
  });
  // 잎사귀: 그림자 → 테두리 → 밝은 반쪽·짙은 반쪽 → 잎맥
  const leaf = (lx, ly, ang, k) => {
    const h = s * 0.215 * k, w = s * 0.165 * k;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.bezierCurveTo(w * 1.1, -h * 0.45, w * 0.9, h * 0.5, 0, h);
      ctx.bezierCurveTo(-w * 0.9, h * 0.5, -w * 1.1, -h * 0.45, 0, -h);
    };
    ctx.save();
    ctx.translate(x + s * lx, y + s * ly + s * 0.035);
    ctx.rotate(ang);
    shape();
    fill(ctx, 'rgba(10,50,12,0.45)');
    ctx.restore();
    ctx.save();
    ctx.translate(x + s * lx, y + s * ly);
    ctx.rotate(ang);
    shape();
    stroke(ctx, '#17540f', s * 0.045);
    shape();
    fill(ctx, lin(ctx, -w, -h, w, h, ['#d8ff8a', '#86e044', '#3ea626']));
    clipped(ctx, shape, () => {
      ctx.fillStyle = 'rgba(30,120,24,0.3)';
      ctx.fillRect(0, -h, w * 1.2, h * 2);
      ctx.beginPath();
      for (const t of [-0.45, -0.05, 0.35]) for (const e of [-1, 1]) {
        ctx.moveTo(0, h * (t + 0.22));
        ctx.lineTo(e * w * 0.62, h * (t - 0.08));
      }
      stroke(ctx, 'rgba(28,104,20,0.45)', s * 0.014);
    });
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.8);
    ctx.lineTo(0, h * 0.9);
    stroke(ctx, 'rgba(24,96,18,0.8)', s * 0.022);
    ellipse(ctx, -w * 0.36, -h * 0.3, w * 0.13, h * 0.26, 0.25);
    fill(ctx, 'rgba(255,255,255,0.55)');
    ctx.restore();
  };
  leaf(0.22, 0.7, -1.6, 0.72);
  leaf(0.3, 0.31, -0.7, 1);
  leaf(0.69, 0.3, 0.8, 0.92);
  leaf(0.53, 0.63, 0.2, 1.06);
  // 돌돌 말린 덩굴손
  ctx.beginPath();
  ctx.moveTo(x + s * 0.72, y + s * 0.62);
  ctx.bezierCurveTo(x + s * 0.9, y + s * 0.6, x + s * 0.9, y + s * 0.8, x + s * 0.79, y + s * 0.77);
  ctx.bezierCurveTo(x + s * 0.73, y + s * 0.75, x + s * 0.77, y + s * 0.68, x + s * 0.81, y + s * 0.71);
  stroke(ctx, '#17540f', s * 0.06);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.72, y + s * 0.62);
  ctx.bezierCurveTo(x + s * 0.9, y + s * 0.6, x + s * 0.9, y + s * 0.8, x + s * 0.79, y + s * 0.77);
  ctx.bezierCurveTo(x + s * 0.73, y + s * 0.75, x + s * 0.77, y + s * 0.68, x + s * 0.81, y + s * 0.71);
  stroke(ctx, '#a4ec5a', s * 0.028);
}

// 돌: 깎인 면이 뚜렷한 바위 덩어리 (절대 안 깨짐). 회색이 죽지 않게 그늘은 푸른 보랏빛
function paintStone(ctx, x, y, s) {
  const r = s * 0.17;
  const P = (a, b) => [x + s * a, y + s * b];
  const poly = (pts, style) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(...P(...p)) : ctx.moveTo(...P(...p))));
    ctx.closePath();
    fill(ctx, style);
  };
  const line = (pts, style, w) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(...P(...p)) : ctx.moveTo(...P(...p))));
    stroke(ctx, style, s * w);
  };
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, ['#3c4062', '#23253e']));
  // 옆면(두께): 면마다 밝기가 다르다
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.92);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, ['#5c6184', '#42466a']));
  clipped(ctx, lip, () => {
    poly([[0.34, 0.8], [0.72, 0.8], [0.68, 1], [0.38, 1]], 'rgba(134,140,176,0.38)');
  });
  const body = () => rrect(ctx, x + s * 0.038, y + s * 0.042, s * 0.924, s * 0.8, r * 0.92);
  body();
  fill(ctx, '#a9aec6');
  // 가운데 평평한 윗면
  const T = [[0.21, 0.2], [0.5, 0.135], [0.74, 0.2], [0.81, 0.45], [0.67, 0.64], [0.36, 0.68], [0.14, 0.47]];
  clipped(ctx, body, () => {
    // 깎인 면: 위·왼쪽은 밝고 아래·오른쪽은 어둡게
    poly([[0, 0], [1, 0], T[2], T[1], T[0]], lin(ctx, 0, y, 0, y + s * 0.24, ['#f8f9fd', '#dfe3f0']));
    poly([[0, 0], T[0], T[6], [0, 0.52]], '#dadeec');
    poly([[0, 0.52], T[6], T[5], [0, 1]], '#a9aec8');
    poly([[1, 0], [1, 0.5], T[3], T[2]], '#878dae');
    poly([[1, 0.5], [1, 1], T[4], T[3]], '#6c7196');
    poly([[0, 1], T[5], T[4], [1, 1]], '#5f6489');
    poly(T, lin(ctx, x + s * 0.2, y + s * 0.15, x + s * 0.8, y + s * 0.75, ['#d0d4e4', '#b4b9d0', '#9da2bc']));
    // 윗면 안의 작은 면
    poly([T[0], T[1], [0.46, 0.34], [0.28, 0.38]], 'rgba(255,255,255,0.4)');
    poly([T[3], T[4], [0.58, 0.47]], 'rgba(86,90,128,0.3)');
    poly([T[5], [0.48, 0.54], T[4]], 'rgba(86,90,128,0.16)');
    // 면 사이 모서리: 빛 받는 쪽은 흰 줄, 그늘 쪽은 짙은 줄
    line([T[6], T[0], T[1], T[2]], 'rgba(255,255,255,0.8)', 0.02);
    line([T[2], T[3], T[4], T[5], T[6]], 'rgba(72,76,112,0.35)', 0.018);
    line([[0.04, 0.04], T[0]], 'rgba(255,255,255,0.6)', 0.014);
    // 금: 짙은 줄 옆에 밝은 줄을 붙여서 파인 것처럼
    const c1 = [[0.6, 0.03], [0.55, 0.16], [0.64, 0.28], [0.58, 0.39], [0.62, 0.47]], c2 = [[0.64, 0.28], [0.73, 0.32]], c3 = [[0.27, 0.86], [0.31, 0.72], [0.24, 0.62], [0.28, 0.54]];
    line(c1.map(([a, b]) => [a + 0.018, b + 0.012]), 'rgba(255,255,255,0.55)', 0.016);
    line(c1, '#474b70', 0.034);
    line(c2, '#474b70', 0.024);
    line(c3, '#50547a', 0.028);
    // 작은 흠
    for (const [a, b, k] of [[0.42, 0.52, 0.016], [0.86, 0.66, 0.014]]) {
      circle(ctx, ...P(a, b), s * k);
      fill(ctx, 'rgba(70,74,110,0.55)');
    }
    body();
    stroke(ctx, lin(ctx, 0, y + s * 0.6, 0, y + s * 0.84, ['rgba(52,56,90,0)', 'rgba(52,56,90,0.5)']), s * 0.05);
  });
  body();
  stroke(ctx, lin(ctx, x, y, x + s * 0.5, y + s * 0.4, ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']), s * 0.022);
  rrect(ctx, x + s * 0.17, y + s * 0.075, s * 0.22, s * 0.045, s * 0.022);
  fill(ctx, 'rgba(255,255,255,0.9)');
}

// 시한폭탄: 빨간 틀 안에 검은 폭탄. 가운데 둥근 자리에 게임 화면이 숫자를 쓴다 (가운데보다 3 아래)
function paintTimer(ctx, x, y, s) {
  const col = '#ff3f52', r = s * 0.24;
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, ['#8a0f24', '#5a0416']));
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.92);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, ['#c2162e', '#94091f']));
  rrect(ctx, x + s * 0.22, y + s * 0.905, s * 0.56, s * 0.028, s * 0.014);
  fill(ctx, 'rgba(255,120,120,0.32)');
  const body = () => rrect(ctx, x + s * 0.038, y + s * 0.042, s * 0.924, s * 0.8, r * 0.92);
  body();
  fill(ctx, lin(ctx, 0, y + s * 0.04, 0, y + s * 0.84, ['#ff9a94', col, '#d81c34']));
  clipped(ctx, body, () => {
    softSpot(ctx, x + s * 0.5, y + s * 0.8, s * 0.42, s * 0.13, '#ff9a8a', 0.6);
    body();
    stroke(ctx, lin(ctx, 0, y + s * 0.04, 0, y + s * 0.4, ['rgba(255,226,220,0.95)', 'rgba(255,200,190,0)']), s * 0.08);
    body();
    stroke(ctx, lin(ctx, x + s * 0.4, y + s * 0.3, x + s, y + s * 0.84, ['rgba(150,6,30,0)', 'rgba(150,6,30,0.5)']), s * 0.09);
  });
  // 폭탄: 숫자가 잘 보이게 가운데는 고르게 어둡다
  const cx = x + s * 0.5, cy = y + s * 0.5, R = s * 0.31;
  circle(ctx, cx, cy + s * 0.022, R + s * 0.03);
  fill(ctx, 'rgba(110,0,24,0.55)');
  circle(ctx, cx, cy, R + s * 0.022);
  fill(ctx, '#1a0f24');
  circle(ctx, cx, cy, R);
  fill(ctx, rad(ctx, cx - R * 0.4, cy - R * 0.5, 0, R * 1.5, ['#5c5478', '#2e2740', '#1a1428']));
  clipped(ctx, () => circle(ctx, cx, cy, R), () => {
    // 가장자리 빛: 위·왼쪽은 흰 빛, 아래·오른쪽은 빨간 틀이 되비친 빛
    circle(ctx, cx + R * 0.06, cy + R * 0.08, R);
    stroke(ctx, 'rgba(206,198,236,0.75)', s * 0.03);
    circle(ctx, cx - R * 0.07, cy - R * 0.09, R);
    stroke(ctx, 'rgba(255,84,100,0.7)', s * 0.034);
  });
  ellipse(ctx, cx - R * 0.5, cy - R * 0.62, R * 0.24, R * 0.11, -0.65);
  fill(ctx, 'rgba(255,255,255,0.8)');
  // 심지와 불똥
  for (const [c, w] of [['#5a2a10', 0.075], ['#e0b87a', 0.036]]) {
    ctx.beginPath();
    ctx.moveTo(x + s * 0.7, y + s * 0.27);
    ctx.quadraticCurveTo(x + s * 0.72, y + s * 0.17, x + s * 0.8, y + s * 0.16);
    stroke(ctx, c, s * w);
  }
  sparkBurst(ctx, x + s * 0.815, y + s * 0.155, s * 0.105);
  rrect(ctx, x + s * 0.17, y + s * 0.075, s * 0.24, s * 0.05, s * 0.025);
  fill(ctx, 'rgba(255,255,255,0.8)');
}

// 눈 더미: 얼음 칸 위에 소복이 쌓인 눈 (아래로 방울방울 흘러내림)
function paintSnow(ctx, x, y, s) {
  const r = s * 0.23;
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, ['#7fb4ea', '#24539a']));
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.92);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, ['#4a8ed6', '#3470b8']));
  rrect(ctx, x + s * 0.22, y + s * 0.905, s * 0.56, s * 0.028, s * 0.014);
  fill(ctx, 'rgba(190,226,255,0.32)');
  const body = () => rrect(ctx, x + s * 0.038, y + s * 0.042, s * 0.924, s * 0.815, r * 0.92);
  body();
  fill(ctx, lin(ctx, 0, y, 0, y + s * 0.86, ['#bfe4ff', '#84c2f4', '#5a9ee0']));
  const drift = (dy) => {
    const P = (a, b) => [x + s * a, y + s * (b + dy)];
    ctx.beginPath();
    ctx.moveTo(...P(0, -0.1));
    ctx.lineTo(...P(1, -0.1));
    ctx.lineTo(...P(1, 0.4));
    ctx.bezierCurveTo(...P(0.99, 0.6), ...P(0.79, 0.6), ...P(0.76, 0.48));
    ctx.bezierCurveTo(...P(0.74, 0.42), ...P(0.67, 0.42), ...P(0.65, 0.5));
    ctx.bezierCurveTo(...P(0.63, 0.75), ...P(0.4, 0.75), ...P(0.38, 0.54));
    ctx.bezierCurveTo(...P(0.36, 0.46), ...P(0.29, 0.46), ...P(0.26, 0.52));
    ctx.bezierCurveTo(...P(0.21, 0.66), ...P(0.02, 0.64), ...P(0, 0.44));
    ctx.closePath();
  };
  clipped(ctx, body, () => {
    // 얼음 속 빛과 비스듬한 반짝임 두 줄
    softSpot(ctx, x + s * 0.5, y + s * 0.82, s * 0.45, s * 0.15, '#e4f6ff', 0.75);
    for (const a of [0.14, 0.22]) {
      ctx.beginPath();
      ctx.moveTo(x + s * (a + 0.1), y + s * 0.6);
      ctx.lineTo(x + s * (a - 0.02), y + s * 0.84);
      stroke(ctx, 'rgba(255,255,255,0.4)', s * (a < 0.2 ? 0.035 : 0.018));
    }
    drift(0.055);
    fill(ctx, 'rgba(24,74,150,0.4)');
    drift(0);
    fill(ctx, lin(ctx, 0, y, 0, y + s * 0.72, [[0, '#ffffff'], [0.5, '#fbfdff'], [1, '#c4dcf6']]));
    clipped(ctx, () => drift(0), () => {
      // 아래 가장자리에 도는 푸른 그늘
      drift(0);
      stroke(ctx, 'rgba(112,164,226,0.6)', s * 0.075);
      drift(-0.035);
      fill(ctx, 'rgba(255,255,255,0.92)');
      // 눈 둔덕의 옅은 그늘
      softSpot(ctx, x + s * 0.64, y + s * 0.3, s * 0.24, s * 0.09, '#b4d2f2', 0.6);
      softSpot(ctx, x + s * 0.3, y + s * 0.42, s * 0.14, s * 0.05, '#c4dcf6', 0.5);
      softSpot(ctx, x + s * 0.88, y + s * 0.2, s * 0.14, s * 0.3, '#b4d2f2', 0.4);
    });
  });
  body();
  stroke(ctx, lin(ctx, 0, y + s * 0.5, 0, y + s * 0.86, ['rgba(255,255,255,0.75)', 'rgba(255,255,255,0.3)']), s * 0.022);
  twinkle(ctx, x + s * 0.24, y + s * 0.25, s * 0.1, '#6aaeee');
  twinkle(ctx, x + s * 0.8, y + s * 0.73, s * 0.075);
  twinkle(ctx, x + s * 0.5, y + s * 0.16, s * 0.045, '#8cc2f2');
}

// 자물쇠 고리 (U 모양). 열쇠 그림과 자물쇠 상자가 같이 쓴다
function shacklePath(ctx, cx, cy, hw, leg) {
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy + leg);
  ctx.lineTo(cx - hw, cy);
  ctx.arc(cx, cy, hw, Math.PI, 0);
  ctx.lineTo(cx + hw, cy + leg);
}

// 자물쇠 상자: 보랏빛 쇠 상자 + 가운데 금색 자물쇠. open = 자물쇠 고리가 열리고 상자가 밝아짐
function paintLockBox(ctx, x, y, s, open) {
  const r = s * 0.16;
  const C = open
    ? { edge: ['#2c6c92', '#1a4468'], lip: ['#4a9cc6', '#32789f'], face: ['#d4f6ff', '#82cdea', '#52a0cc'], band: '#3a86b4', bandHi: 'rgba(230,250,255,0.7)', deep: 'rgba(24,78,120,0.5)', riv: '#8cc4e0', rim: '#1f5a80' }
    : { edge: ['#3a2478', '#1e1048'], lip: ['#5a40b4', '#40288c'], face: ['#c2b2ff', '#8068e0', '#5a40b8'], band: '#4a32a2', bandHi: 'rgba(214,200,255,0.65)', deep: 'rgba(30,14,84,0.55)', riv: '#a898e0', rim: '#2a1666' };
  rrect(ctx, x + s * 0.02, y + s * 0.03, s * 0.96, s * 0.95, r);
  fill(ctx, lin(ctx, 0, y, 0, y + s, C.edge));
  const lip = () => rrect(ctx, x + s * 0.038, y + s * 0.3, s * 0.924, s * 0.662, r * 0.9);
  lip();
  fill(ctx, lin(ctx, 0, y + s * 0.82, 0, y + s * 0.965, C.lip));
  rrect(ctx, x + s * 0.22, y + s * 0.905, s * 0.56, s * 0.028, s * 0.014);
  fill(ctx, C.bandHi.replace(/[\d.]+\)$/, '0.25)'));
  const body = () => rrect(ctx, x + s * 0.038, y + s * 0.042, s * 0.924, s * 0.8, r * 0.9);
  body();
  fill(ctx, lin(ctx, 0, y + s * 0.04, 0, y + s * 0.84, C.face));
  clipped(ctx, body, () => {
    // 쇠띠 두 줄: 위는 빛 받은 모서리, 아래는 그림자
    for (const py of [0.2, 0.62]) {
      ctx.fillStyle = C.deep;
      ctx.fillRect(x, y + s * (py + 0.1), s, s * 0.03);
      ctx.fillStyle = C.band;
      ctx.fillRect(x, y + s * py, s, s * 0.1);
      ctx.fillStyle = C.bandHi;
      ctx.fillRect(x, y + s * py, s, s * 0.022);
    }
    // 띠 위의 못
    for (const py of [0.25, 0.67]) for (const a of [0.13, 0.87]) nail(ctx, x + s * a, y + s * py, s * 0.032, C.rim, '#ffffff', C.riv);
    softSpot(ctx, x + s * 0.5, y + s * 0.84, s * 0.4, s * 0.1, '#ffffff', 0.3);
    body();
    stroke(ctx, lin(ctx, 0, y + s * 0.04, 0, y + s * 0.4, ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']), s * 0.07);
    body();
    stroke(ctx, lin(ctx, x + s * 0.4, y + s * 0.3, x + s, y + s * 0.84, [C.deep.replace(/[\d.]+\)$/, '0)'), C.deep]), s * 0.08);
  });
  // 자물쇠 고리
  ctx.save();
  const cx = x + s * 0.5, cy = y + s * 0.37, hw = s * 0.125;
  if (open) {
    ctx.translate(cx + hw, cy + s * 0.1);
    ctx.rotate(0.6);
    ctx.translate(-cx - hw, -cy - s * 0.17);
  }
  ctx.lineCap = 'butt';
  shacklePath(ctx, cx, cy, hw, s * 0.14);
  stroke(ctx, '#3a2a4a', s * 0.105);
  shacklePath(ctx, cx, cy, hw, s * 0.14);
  stroke(ctx, lin(ctx, cx - hw - s * 0.03, 0, cx + hw + s * 0.03, 0, ['#ffffff', '#dde4f2', '#8e9ab6']), s * 0.062);
  shacklePath(ctx, cx - s * 0.012, cy - s * 0.004, hw, s * 0.05);
  stroke(ctx, 'rgba(255,255,255,0.85)', s * 0.016);
  ctx.lineCap = 'round';
  ctx.restore();
  // 자물쇠 몸통
  const bx = x + s * 0.275, by = y + s * 0.43, bw = s * 0.45, bh = s * 0.35;
  rrect(ctx, bx + s * 0.01, by + s * 0.03, bw - s * 0.02, bh, s * 0.09);
  fill(ctx, C.deep);
  rrect(ctx, bx, by, bw, bh, s * 0.09);
  fill(ctx, '#7a4400');
  const lockBody = () => rrect(ctx, bx + s * 0.022, by + s * 0.02, bw - s * 0.044, bh - s * 0.05, s * 0.07);
  lockBody();
  fill(ctx, lin(ctx, 0, by, 0, by + bh, ['#fff6a8', '#ffcf3e', '#f09a14']));
  clipped(ctx, lockBody, () => {
    softSpot(ctx, x + s * 0.5, by + bh * 0.86, s * 0.2, s * 0.07, '#ffe88a', 0.75);
    lockBody();
    stroke(ctx, lin(ctx, 0, by, 0, by + bh * 0.5, ['rgba(255,255,236,0.95)', 'rgba(255,255,236,0)']), s * 0.04);
  });
  circle(ctx, x + s * 0.5, by + bh * 0.4, s * 0.05);
  fill(ctx, '#6a3a00');
  rrect(ctx, x + s * 0.482, by + bh * 0.44, s * 0.036, s * 0.105, s * 0.018);
  fill(ctx, '#6a3a00');
  rrect(ctx, bx + s * 0.06, by + s * 0.05, s * 0.15, s * 0.04, s * 0.02);
  fill(ctx, 'rgba(255,255,255,0.85)');
  if (open) {
    twinkle(ctx, x + s * 0.8, y + s * 0.42, s * 0.1);
    twinkle(ctx, x + s * 0.2, y + s * 0.5, s * 0.06);
  }
  rrect(ctx, x + s * 0.17, y + s * 0.075, s * 0.24, s * 0.045, s * 0.022);
  fill(ctx, 'rgba(255,255,255,0.75)');
}

// 열쇠: 블록 위에 얹는 금색 열쇠 (보석처럼 블록 안에 들어 있음)
function paintKey(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x + s * 0.5, y + s * 0.5);
  ctx.rotate(-0.75);
  const shape = () => {
    ctx.beginPath();
    ctx.arc(-s * 0.2, 0, s * 0.18, 0, Math.PI * 2);
    ctx.moveTo(-s * 0.06, -s * 0.058);
    ctx.lineTo(s * 0.37, -s * 0.058);
    ctx.lineTo(s * 0.37, s * 0.17);
    ctx.lineTo(s * 0.275, s * 0.17);
    ctx.lineTo(s * 0.275, s * 0.058);
    ctx.lineTo(s * 0.2, s * 0.058);
    ctx.lineTo(s * 0.2, s * 0.135);
    ctx.lineTo(s * 0.105, s * 0.135);
    ctx.lineTo(s * 0.105, s * 0.058);
    ctx.lineTo(-s * 0.06, s * 0.058);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  // 블록 위에 떨어진 그림자
  ctx.save();
  ctx.translate(s * 0.01, s * 0.045);
  shape();
  fill(ctx, 'rgba(90,40,0,0.3)');
  ctx.restore();
  shape();
  stroke(ctx, '#5a3000', s * 0.085);
  shape();
  fill(ctx, lin(ctx, 0, -s * 0.18, 0, s * 0.18, ['#fff8b8', '#ffd23e', '#ee9612']));
  clipped(ctx, shape, () => {
    // 위쪽 모서리 빛, 아래쪽 모서리 그늘
    shape();
    stroke(ctx, lin(ctx, 0, -s * 0.18, 0, s * 0.18, ['rgba(255,255,240,0.95)', 'rgba(255,255,240,0)', 'rgba(190,96,0,0)', 'rgba(190,96,0,0.75)']), s * 0.05);
  });
  // 손잡이 구멍
  circle(ctx, -s * 0.2, 0, s * 0.082);
  fill(ctx, '#5a3000');
  circle(ctx, -s * 0.2, s * 0.008, s * 0.06);
  fill(ctx, '#9a5c08');
  // 자루를 따라 흐르는 빛
  rrect(ctx, -s * 0.03, -s * 0.036, s * 0.34, s * 0.026, s * 0.013);
  fill(ctx, 'rgba(255,255,255,0.75)');
  ellipse(ctx, -s * 0.28, -s * 0.1, s * 0.06, s * 0.028, -0.6);
  fill(ctx, 'rgba(255,255,255,0.95)');
  ctx.restore();
  twinkle(ctx, x + s * 0.77, y + s * 0.2, s * 0.09);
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
  const path = () => heartPath(ctx, 48, 51, 84);
  path();
  stroke(ctx, '#8a0a34', 7);
  path();
  fill(ctx, rad(ctx, 34, 28, 4, 76, [[0, '#ff93a8'], [0.4, '#ff3f66'], [1, '#c50f45']], 46, 46));
  clipped(ctx, path, () => {
    path();
    stroke(ctx, lin(ctx, 0, 14, 0, 88, ['rgba(255,220,228,0.95)', 'rgba(255,120,150,0.2)', 'rgba(130,0,60,0.6)']), 7);
    circle(ctx, 50, 68, 26);
    fill(ctx, glowFill(ctx, 50, 68, 26, '#ff8aa4', 0.65));
  });
  ellipse(ctx, 29, 32, 12, 7.5, -0.65);
  fill(ctx, 'rgba(255,255,255,0.95)');
  circle(ctx, 18.5, 45, 3.2);
  fill(ctx, 'rgba(255,255,255,0.85)');
  ellipse(ctx, 67, 28, 10, 4.5, 0.4);
  fill(ctx, 'rgba(255,255,255,0.4)');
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
  const path = () => starPath(ctx, 48, 52, 44, 22, 0.3);
  path();
  stroke(ctx, '#a24a00', 7);
  path();
  fill(ctx, rad(ctx, 36, 32, 3, 70, [[0, '#fff8c0'], [0.45, '#ffd23f'], [1, '#f58a0c']], 48, 48));
  clipped(ctx, path, () => {
    path();
    stroke(ctx, lin(ctx, 0, 8, 0, 92, ['rgba(255,255,235,0.95)', 'rgba(255,230,120,0.2)', 'rgba(190,80,0,0.55)']), 7);
    circle(ctx, 48, 64, 24);
    fill(ctx, glowFill(ctx, 48, 64, 24, '#fff0a0', 0.6));
  });
  ellipse(ctx, 40, 30, 4, 9, 0.45);
  fill(ctx, 'rgba(255,255,255,0.95)');
  circle(ctx, 25, 43, 3);
  fill(ctx, 'rgba(255,255,255,0.8)');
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
  ctx.scale(0.96, 0.96);
  ctx.translate(-48, -54);
  // 불꽃: 바깥 주황 → 안쪽 노랑
  for (const [w, L, c] of [[13, 34, ['#ffb02a', '#ff5a1e']], [7.5, 21, ['#fffbd0', '#ffd23f']]]) {
    ctx.beginPath();
    ctx.moveTo(48 - w, 73);
    ctx.bezierCurveTo(48 - w * 1.25, 73 + L * 0.45, 48 - w * 0.3, 73 + L * 0.6, 48, 73 + L);
    ctx.bezierCurveTo(48 + w * 0.3, 73 + L * 0.6, 48 + w * 1.25, 73 + L * 0.45, 48 + w, 73);
    ctx.closePath();
    if (w > 10) stroke(ctx, '#a02a00', 4);
    fill(ctx, lin(ctx, 0, 73, 0, 73 + L, c));
  }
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
// 작은 조각: 한 칸짜리와 두 칸짜리 조각 + 반짝이는 별
function small(ctx) {
  paintBlock(ctx, 9, 52, 33, '#ffd23a');
  paintBlock(ctx, 42, 52, 33, '#ffd23a');
  paintBlock(ctx, 54, 14, 33, '#36c8f8');
  const st = () => starPath(ctx, 28, 31, 20, 9.5, 0.26);
  st();
  stroke(ctx, '#a24a00', 5);
  st();
  fill(ctx, rad(ctx, 23, 23, 1, 30, [[0, '#fffbd8'], [0.5, '#ffd83f'], [1, '#f79a10']], 28, 31));
  clipped(ctx, st, () => {
    st();
    stroke(ctx, lin(ctx, 0, 11, 0, 51, ['rgba(255,255,236,0.95)', 'rgba(255,236,130,0.1)', 'rgba(200,90,0,0.5)']), 4);
  });
  ellipse(ctx, 24.5, 23, 2, 4.6, 0.5);
  fill(ctx, 'rgba(255,255,255,0.95)');
  twinkle(ctx, 84, 62, 7);
  twinkle(ctx, 46, 12, 4.5);
}
// 언어 고르기: 지구본
function globe(ctx) {
  glossy(ctx, () => circle(ctx, 48, 48, 36), '#4fc3ff', [12, 12, 84, 84], { line: '#12407a' });
  ctx.save();
  circle(ctx, 48, 48, 34);
  ctx.clip();
  const lines = () => {
    ctx.beginPath();
    ctx.ellipse(48, 48, 15, 36, 0, 0, Math.PI * 2);
    ctx.moveTo(10, 48);
    ctx.lineTo(86, 48);
    ctx.moveTo(14, 30);
    ctx.quadraticCurveTo(48, 40, 82, 30);
    ctx.moveTo(14, 66);
    ctx.quadraticCurveTo(48, 56, 82, 66);
  };
  lines();
  stroke(ctx, 'rgba(255,255,255,0.9)', 4);
  ctx.restore();
}
// 손가락 안내용 손: 집게손가락 끝이 왼쪽 위 (0.36, 0.06)
function hand(ctx) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(26, 14);
    ctx.bezierCurveTo(26, 3, 43, 3, 43, 14);
    ctx.lineTo(43, 38);
    ctx.bezierCurveTo(45, 32, 57, 33, 57, 42);
    ctx.bezierCurveTo(60, 36, 71, 38, 71, 47);
    ctx.bezierCurveTo(75, 42, 85, 45, 85, 54);
    ctx.lineTo(85, 66);
    ctx.bezierCurveTo(85, 82, 74, 92, 58, 92);
    ctx.lineTo(50, 92);
    ctx.bezierCurveTo(38, 92, 32, 86, 26, 77);
    ctx.lineTo(11, 57);
    ctx.bezierCurveTo(6, 49, 15, 41, 22, 48);
    ctx.lineTo(26, 53);
    ctx.closePath();
  };
  path();
  stroke(ctx, '#7a3f1c', 7);
  path();
  fill(ctx, lin(ctx, 0, 4, 0, 92, ['#fff6e6', '#ffe0ba', '#fbc390']));
  clipped(ctx, path, () => {
    // 오른쪽·아래로 도는 살구빛 그늘, 왼쪽 위 모서리 빛
    path();
    stroke(ctx, lin(ctx, 30, 30, 90, 92, ['rgba(226,130,80,0)', 'rgba(226,130,80,0.6)']), 13);
    softSpot(ctx, 60, 90, 30, 10, '#f0a06a', 0.5);
    path();
    stroke(ctx, lin(ctx, 6, 0, 50, 50, ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0)']), 5);
    // 접힌 손가락 마디마다 동그란 빛
    for (const [x, y] of [[50, 38.5], [64, 43], [78, 50.5]]) {
      ellipse(ctx, x, y, 4.2, 2.4, 0.15);
      fill(ctx, 'rgba(255,255,255,0.7)');
    }
  });
  ctx.lineCap = 'round';
  for (const [x, y] of [[43, 40], [57, 45], [71, 50]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 15);
    stroke(ctx, 'rgba(160,84,40,0.6)', 3);
  }
  // 엄지 쪽 주름과 손톱
  ctx.beginPath();
  ctx.moveTo(27, 55);
  ctx.quadraticCurveTo(31, 63, 30, 70);
  stroke(ctx, 'rgba(160,84,40,0.4)', 2.4);
  rrect(ctx, 29.5, 7.5, 10, 11, 4.5);
  fill(ctx, 'rgba(255,255,255,0.75)');
  rrect(ctx, 30, 22, 4.5, 15, 2.2);
  fill(ctx, 'rgba(255,255,255,0.8)');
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
  const arc = (dr = 0, f0 = 0, f1 = 1) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r + dr, a0 + (a1 - a0) * f0, a0 + (a1 - a0) * f1, a1 < a0);
  };
  // 위는 밝고 아래는 짙은 몸통 색
  const body = lin(ctx, 0, cy - r - 6, 0, cy + r + 6, [lit(col, 0.38), col, dim(col, 0.24)]);
  ctx.lineCap = 'round';
  arc();
  stroke(ctx, line, 18);
  tip();
  stroke(ctx, line, 7);
  ctx.lineCap = 'butt';
  arc(0, 0.04, 1);
  stroke(ctx, body, 11);
  ctx.lineCap = 'round';
  arc(0, 0.04, 0.06);
  stroke(ctx, body, 11);
  tip();
  fill(ctx, body);
  // 위를 보는 모서리에는 빛, 아래를 보는 모서리에는 그늘 (화살이 가운데보다 위에 있으면 바깥쪽이 위)
  const up = Math.sin((a0 + a1) / 2) < 0 ? 1 : -1;
  arc(-3.6 * up, 0.06, 0.96);
  stroke(ctx, rgba(dim(col, 0.4), 0.35), 2.4);
  arc(2.7 * up, 0.1, 0.66);
  stroke(ctx, 'rgba(255,255,255,0.75)', 2.8);
}
function shuffle(ctx) {
  arrowArc(ctx, 48, 48, 29, Math.PI * 1.05, Math.PI * 1.75, '#5be37a', '#137a3a', 15);
  arrowArc(ctx, 48, 48, 29, Math.PI * 0.05, Math.PI * 0.75, '#5be37a', '#137a3a', 15);
  paintBlock(ctx, 34.5, 34, 27, '#ffd23a');
}
function undo(ctx) {
  arrowArc(ctx, 52, 54, 27, Math.PI * 0.55, -Math.PI * 0.95, '#ffa040', '#8a3a00', 17);
}
function bolt(ctx) {
  poly(ctx, [[55, 8], [29, 52], [46.5, 50], [38.5, 89], [70, 40], [52.5, 43], [66, 8]]);
}
// 한 줄 지우기: 블록 한 줄에 번개가 내리꽂힌다
function line(ctx) {
  ['#ff5d72', '#36c8f8', '#4cdc6e'].forEach((c, k) => paintBlock(ctx, k * 32, 32, 32, c));
  // 번개가 닿은 자리의 빛
  circle(ctx, 48, 48, 30);
  fill(ctx, rad(ctx, 48, 48, 0, 30, ['rgba(255,252,210,0.95)', 'rgba(255,240,150,0.5)', 'rgba(255,236,130,0)']));
  ctx.lineJoin = 'round';
  bolt(ctx);
  stroke(ctx, '#ffffff', 11);
  bolt(ctx);
  stroke(ctx, '#a04e00', 6);
  bolt(ctx);
  fill(ctx, lin(ctx, 0, 8, 0, 89, ['#fffde6', '#ffe45a', '#ffb21e']));
  clipped(ctx, () => bolt(ctx), () => {
    // 왼쪽 모서리를 따라 흰 빛
    poly(ctx, [[55, 8], [29, 52], [46.5, 50], [38.5, 89], [42, 60], [37.5, 47], [60, 10]]);
    fill(ctx, 'rgba(255,255,255,0.55)');
  });
  twinkle(ctx, 14, 20, 7);
  twinkle(ctx, 84, 80, 6);
}

const DRAW = {
  coin, heart, heartInf, star, chest, gear, plus, close, ad, lock,
  map, classic, trophy, shop, palette,
  rocket, plus3, small, hammer, shuffle, undo, line,
  rocketMark: rocket,
  hand,
  globe,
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
