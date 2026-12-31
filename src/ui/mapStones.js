// 지도 장식 중 돌·얼음으로 된 것 — 바위, 사막 절벽, 피라미드, 옛 기둥, 눈 언덕, 얼음 수정, 이글루.
// 모두 "깎인 면"으로 그린다: 윗면이 가장 밝고, 왼쪽 앞면이 중간, 오른쪽 면이 가장 어둡다 (빛은 왼쪽 위에서).
// 지도에서는 작게 보이므로 가는 선 여러 개보다 굵은 덩어리 몇 개로 그린다.
import { rand, lit, dim, mix, rgba, circle, ellipse, rrect, smoothClosed, lin, rad, fill, stroke, softSpot, clipped } from './paint.js';

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}
function line(ctx, pts, style, w) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  stroke(ctx, style, w);
  ctx.lineCap = 'butt';
}
// 네 갈래 반짝임 (halo = 둘레에 번지는 빛 색)
function glint(ctx, x, y, r, col = '#ffffff', halo = null) {
  if (halo) softSpot(ctx, x, y, r * 1.5, r * 1.5, halo, 0.75);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.24 : r;
    ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
  }
  ctx.closePath();
  fill(ctx, col);
}
// 네모난 돌덩이: (x, y) = 앞 모서리 바닥, w = 왼쪽 면 폭, d = 오른쪽 면 폭, h = 높이
function block3(ctx, x, y, w, d, h, col, lc) {
  const F = [x, y], L = [x - w, y - w * 0.26], R = [x + d, y - d * 0.34], up = ([px, py]) => [px, py - h];
  const B = [x - w + d, y - w * 0.26 - d * 0.34 - h];
  ctx.lineJoin = 'round';
  poly(ctx, [F, L, up(L), B, up(R), R]);
  stroke(ctx, lc, 4);
  poly(ctx, [F, L, up(L), up(F)]);
  fill(ctx, lin(ctx, 0, y - h - w * 0.26, 0, y, [lit(col, 0.3), col]));
  poly(ctx, [F, R, up(R), up(F)]);
  fill(ctx, lin(ctx, 0, y - h - d * 0.34, 0, y, [dim(col, 0.16), dim(col, 0.36)]));
  poly(ctx, [up(F), up(L), B, up(R)]);
  fill(ctx, lit(col, 0.62));
  line(ctx, [up(L), up(F), up(R)], rgba(lit(col, 0.95), 0.9), 1.3);
  line(ctx, [up(F), [x, y - 1]], rgba(lit(col, 0.9), 0.5), 1.1);
}
// 풀 한 포기 (짧은 잎 셋)
function tuft(ctx, x, y, s, dark, light) {
  for (const [c, w] of [[dark, 3.4], [light, 1.7]]) {
    for (const [dx, h] of [[-3.4, 5], [0, 7.5], [3.6, 5.4]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.3 * s, y);
      ctx.quadraticCurveTo(x + dx * 0.5 * s, y - h * 0.6 * s, x + dx * s, y - h * s);
      ctx.lineCap = 'round';
      stroke(ctx, c, w * Math.min(1, s));
    }
  }
  ctx.lineCap = 'butt';
}

// ---------- 바위 ----------

// 깎인 바위 하나. cx = 가운데, base = 바닥, w·h = 크기, flip = 좌우 뒤집기 (빛은 늘 왼쪽 위)
// wet = 물에 젖은 아랫부분 높이(0~1), ice = 얼음처럼 속이 비쳐 보이게
function boulder(ctx, cx, base, w, h, col, { flip = false, line: lc = '#2a3050', cap = null, wet = 0, ice = false } = {}) {
  const P = (x, y) => [cx + (flip ? -x : x) * w, base - y * h];
  const L0 = P(-0.47, 0.02), L1 = P(-0.5, 0.36), T1 = P(-0.28, 0.84), T2 = P(0.07, 1), T3 = P(0.35, 0.76), R1 = P(0.5, 0.34), R0 = P(0.45, 0.01);
  const A = P(-0.2, 0.58), B = P(0.16, 0.66), C = P(0.2, -0.04), D = P(-0.26, -0.04);
  const hull = [L0, L1, T1, T2, T3, R1, R0, C, D];
  ctx.lineJoin = 'round';
  poly(ctx, hull);
  stroke(ctx, lc, Math.max(3.6, Math.min(6, w * 0.16)));
  poly(ctx, hull);
  fill(ctx, col);
  const face = (pts, c0, c1) => {
    const ys = pts.map((p) => p[1]);
    poly(ctx, pts);
    fill(ctx, lin(ctx, 0, Math.min(...ys), 0, Math.max(...ys), [c0, c1]));
  };
  // 빛 받는 쪽 / 그늘진 쪽 색 (뒤집으면 서로 바뀐다)
  const LIT = [[lit(col, 0.5), lit(col, 0.28)], [lit(col, 0.24), dim(col, 0.06)]];
  const SHD = [[dim(col, 0.08), dim(col, 0.24)], [dim(col, 0.26), dim(col, 0.5)]];
  const [aSet, bSet] = flip ? [SHD, LIT] : [LIT, SHD];
  face([L0, L1, A, D], aSet[1][0], aSet[1][1]);
  face([L1, T1, A], aSet[0][0], aSet[0][1]);
  face([D, A, B, C], lit(col, 0.1), dim(col, 0.22));
  face([C, B, R1, R0], bSet[1][0], bSet[1][1]);
  face([B, T3, R1], bSet[0][0], bSet[0][1]);
  face([T1, T2, T3, B, A], lit(col, 0.76), lit(col, 0.46));
  clipped(ctx, () => poly(ctx, hull), () => {
    // 그늘진 면 아래쪽에 땅에서 되비친 빛
    const q = P(flip ? -0.44 : 0.44, 0.04);
    softSpot(ctx, q[0], q[1], w * 0.24, h * 0.3, lit(col, 0.4), 0.5);
    if (ice) {
      softSpot(ctx, cx, base, w * 0.46, h * 0.46, '#dcfcff', 0.7);
      const s = flip ? -1 : 1;
      for (const [x0, ww] of [[-0.17, 0.07], [-0.06, 0.03]]) {
        poly(ctx, [P(s * x0, 0.5), P(s * (x0 + ww), 0.52), P(s * (x0 + ww - 0.07), 0.1), P(s * (x0 - 0.07), 0.08)]);
        fill(ctx, 'rgba(255,255,255,0.5)');
      }
    }
    if (wet) {
      const y = base - wet * h;
      ctx.fillStyle = rgba(dim(col, 0.55), 0.5);
      ctx.fillRect(cx - w, y, w * 2, h);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.6, y);
      ctx.bezierCurveTo(cx - w * 0.2, y + 2.4, cx + w * 0.2, y - 2.4, cx + w * 0.6, y);
      stroke(ctx, 'rgba(255,255,255,0.5)', 1.3);
    }
  });
  // 모서리에 걸린 빛
  line(ctx, [T1, A, B, T3], rgba(lit(col, 0.95), 0.85), 1.6);
  line(ctx, [L1, A], rgba(lit(col, 0.9), flip ? 0.25 : 0.55), 1.2);
  line(ctx, [A, D], rgba(lit(col, 0.85), 0.4), 1.2);
  line(ctx, [B, C], rgba(lit(col, 0.85), 0.32), 1.2);
  line(ctx, [B, R1], rgba(lit(col, 0.85), flip ? 0.55 : 0.22), 1.1);
  // 윗면 반짝임
  const sp = P(flip ? 0.12 : -0.1, 0.83);
  ellipse(ctx, sp[0], sp[1], w * 0.1, h * 0.045, -0.3);
  fill(ctx, 'rgba(255,255,255,0.6)');
  // 금 + 패인 자국
  line(ctx, [P(-0.05, 0.6), P(-0.1, 0.45), P(-0.02, 0.35), P(-0.07, 0.22)], rgba(dim(col, 0.6), 0.6), 1.5);
  if (w > 30) {
    for (const [x, y, q] of [[-0.37, 0.3, 0.032], [-0.3, 0.16, 0.022], [0.33, 0.24, 0.026]]) {
      const p = P(x, y);
      ellipse(ctx, p[0], p[1], w * q, w * q * 0.7);
      fill(ctx, rgba(dim(col, 0.5), 0.4));
    }
  }
  if (cap) cap(P, { T1, T2, T3, A, B, L1, R1 });
  return P;
}

const GREY = '#a9b1d8';
function mossCap(ctx, P) {
  const p = [P(-0.33, 0.7), P(-0.28, 0.9), P(0.05, 1.07), P(0.3, 0.9), P(0.2, 0.78), P(0.14, 0.56), P(0.04, 0.76), P(-0.08, 0.62), P(-0.14, 0.78), P(-0.24, 0.46)];
  smoothClosed(ctx, p);
  stroke(ctx, '#1f5220', 2.6);
  smoothClosed(ctx, p);
  fill(ctx, lin(ctx, 0, P(0, 1.05)[1], 0, P(0, 0.5)[1], ['#d0f888', '#74d24c', '#379a3c']));
  for (const [x, y, q] of [[-0.12, 0.92, 2.6], [0.03, 0.98, 2], [-0.21, 0.82, 1.6]]) {
    const c = P(x, y);
    ellipse(ctx, c[0], c[1], q, q * 0.6, -0.3);
    fill(ctx, 'rgba(240,255,190,0.8)');
  }
}
export function rock(ctx) {
  softSpot(ctx, 40, 48, 38, 6, '#0a2a10', 0.45);
  boulder(ctx, 32, 47, 50, 40, GREY, { cap: (P) => mossCap(ctx, P) });
  const P = boulder(ctx, 62, 50, 25, 18, dim(GREY, 0.05), { flip: true });
  // 작은 바위 위 이끼 한 점
  const m = [P(0.3, 0.7), P(0.1, 0.98), P(-0.2, 0.92), P(-0.3, 0.72), P(-0.12, 0.66), P(0.02, 0.76), P(0.14, 0.62)];
  smoothClosed(ctx, m);
  stroke(ctx, '#1f5220', 2.2);
  smoothClosed(ctx, m);
  fill(ctx, lin(ctx, 0, 32, 0, 40, ['#c4f480', '#4eb244']));
  tuft(ctx, 9, 50, 0.9, '#1f5a24', '#8be05a');
  tuft(ctx, 47, 52, 0.8, '#1f5a24', '#8be05a');
  tuft(ctx, 75, 52, 0.7, '#1f5a24', '#8be05a');
  // 풀꽃 하나
  for (let i = 0; i < 5; i++) {
    circle(ctx, 15.5 + Math.cos(i * 1.257) * 2.3, 47 + Math.sin(i * 1.257) * 2.3, 1.7);
    fill(ctx, '#ffffff');
  }
  circle(ctx, 15.5, 47, 1.5);
  fill(ctx, '#ffd23f');
}

// 바위 밑에 부서지는 물거품
function foam(ctx, x0, x1, y, sag, seed) {
  const r = rand(seed), n = Math.max(3, Math.round((x1 - x0) / 4.6)), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, big = r() < 0.3;
    pts.push([x0 + (x1 - x0) * t + r.range(-1, 1), y + Math.sin(t * Math.PI) * sag + r.range(-1.2, 1.2) - (big ? 1 : 0), big ? r.range(4.2, 5.4) : r.range(2.2, 3.6)]);
  }
  for (const [dy, col] of [[1.7, '#9ddcf6'], [0, '#ffffff']]) {
    ctx.beginPath();
    for (const [x, yy, q] of pts) {
      ctx.moveTo(x + q, yy + dy);
      ctx.arc(x, yy + dy, q, 0, Math.PI * 2);
    }
    fill(ctx, col);
  }
}
function barnacles(ctx, list) {
  for (const [x, y, q] of list) {
    circle(ctx, x, y, q);
    fill(ctx, '#fff2d6');
    stroke(ctx, '#5a6088', 1);
    circle(ctx, x, y, q * 0.36);
    fill(ctx, '#5a6088');
  }
}
function algae(ctx, pts) {
  smoothClosed(ctx, pts);
  stroke(ctx, '#1c5a3a', 2.2);
  smoothClosed(ctx, pts);
  const ys = pts.map((q) => q[1]);
  fill(ctx, lin(ctx, 0, Math.min(...ys), 0, Math.max(...ys), ['#a6f47e', '#4cc060', '#2a9258']));
  ellipse(ctx, pts[1][0] + 3, pts[1][1] + 2.2, 2.4, 1.2, -0.4);
  fill(ctx, 'rgba(232,255,190,0.85)');
}
const SEA = '#929fd2';
export function seaRock(ctx) {
  softSpot(ctx, 46, 50, 45, 10, '#ffffff', 0.5);
  boulder(ctx, 63, 46, 32, 26, SEA, { flip: true, wet: 0.34 });
  boulder(ctx, 36, 49, 48, 42, SEA, { wet: 0.3 });
  algae(ctx, [[13, 33.5], [19.5, 27.5], [26.5, 25], [27, 31.5], [23.5, 29.5], [22.5, 37], [19.5, 32.5], [17, 39.5], [14.5, 35]]);
  barnacles(ctx, [[33, 41, 2.3], [38, 43.5, 1.8], [42, 40.5, 1.5], [66, 42, 1.7]]);
  // 물거품: 바위 밑동을 덮는다
  foam(ctx, 9, 82, 49, 3.2, 3);
  for (const [x, y, r] of [[5, 46, 2], [87, 47, 2.2], [20, 56.5, 1.6], [70, 56.5, 1.8]]) {
    circle(ctx, x, y, r);
    fill(ctx, 'rgba(255,255,255,0.95)');
  }
  for (const [x, w] of [[34, 17], [62, 10]]) line(ctx, [[x - w, 57], [x, 58.2], [x + w, 57]], 'rgba(255,255,255,0.7)', 1.4);
}
// 등대 밑 바위섬
export function lighthouseRock(ctx) {
  boulder(ctx, 86, 200, 42, 30, SEA, { flip: true, wet: 0.36 });
  boulder(ctx, 24, 200, 42, 32, SEA, { wet: 0.34 });
  boulder(ctx, 56, 204, 68, 38, lit(SEA, 0.05), { wet: 0.3 });
  algae(ctx, [[67.5, 185], [69, 179.5], [78, 183.5], [88, 189.5], [87, 195.5], [82.5, 191.5], [79.5, 197.5], [75.5, 190], [71.5, 193.5]]);
  barnacles(ctx, [[36, 196, 2.2], [42, 198, 1.7], [12, 194, 1.6], [98, 195, 1.7]]);
  foam(ctx, 6, 106, 202.5, 2, 8);
}

// ---------- 사막 ----------

const MESA_LINE = '#7a2e1c';
// 층층이 쌓인 사막 절벽: 평평한 윗면 + 빛 받는 왼쪽 벽 + 그늘진 오른쪽 벽
function butte(ctx, x0, x1, top, base, seed) {
  const w = x1 - x0, H = base - top, r = rand(seed);
  const X = (f) => x0 + w * f, Y = (f) => top + H * f;
  const tl = [X(0.15), top + 5], tb1 = [X(0.3), top], tb2 = [X(0.72), top + 0.5], tr = [X(0.87), top + 5], tf2 = [X(0.6), top + 10], tf1 = [X(0.3), top + 9];
  const rm = [X(0.6), Y(0.66)], rb = [X(0.58), base + 2];
  const lw = [[x0, base], [X(0.05), Y(0.74)], [X(0.13), Y(0.62)]], rw = [[X(0.89), Y(0.6)], [X(0.96), Y(0.74)], [x1, base - 1]];
  const hull = [...lw, tl, tb1, tb2, tr, ...rw, rb];
  const left = [...lw, tl, tf1, tf2, rm, rb], right = [rb, rm, tf2, tr, ...rw];
  ctx.lineJoin = 'round';
  poly(ctx, hull);
  stroke(ctx, MESA_LINE, 6);
  poly(ctx, hull);
  fill(ctx, '#f08c54');
  // 지층: 굵은 띠 몇 줄. 모서리(xr)에서 꺾여 양쪽으로 살짝 올라간다
  const cols = ['#ffd49a', '#f8985a', '#e4684a', '#ffb878', '#d85844', '#f08a54', '#c84c48'];
  const bands = [];
  for (let y = top + 8, k = r() < 0.5 ? 0 : 3; y < base + 6; k++) {
    const h = r.range(5.5, 10.5);
    bands.push([y, h, cols[k % cols.length]]);
    y += h;
  }
  const xr = rm[0];
  for (const side of [0, 1]) {
    clipped(ctx, () => poly(ctx, side ? right : left), () => {
      for (const [y, h, c] of bands) {
        if (side) poly(ctx, [[xr, y], [x1 + 3, y - 4], [x1 + 3, y + h - 3], [xr, y + h + 1]]);
        else poly(ctx, [[x0 - 3, y - 6], [xr, y], [xr, y + h + 1], [x0 - 3, y + h - 5]]);
        fill(ctx, side ? dim(c, 0.3) : c);
      }
      // 세로로 패인 골 (위에서 아래로 좁아짐) + 그 옆에 선 빛
      for (const [f, d, ww] of side ? [[0.72, 0.5, 0.06], [0.84, 0.36, 0.04]] : [[0.24, 0.5, 0.07], [0.42, 0.72, 0.06]]) {
        const x = X(f), y0 = top + (side ? 5 : 8), yb = Y(d);
        poly(ctx, [[x, y0], [x + w * ww, y0], [x + w * ww * 0.75, y0 + (yb - y0) * 0.5], [x + w * ww * 0.6, yb], [x + w * ww * 0.15, y0 + (yb - y0) * 0.6]]);
        fill(ctx, side ? 'rgba(96,26,50,0.42)' : 'rgba(168,56,40,0.5)');
        if (!side) line(ctx, [[x - 1.4, y0 + 2], [x + w * ww * 0.15 - 1.4, y0 + (yb - y0) * 0.6]], 'rgba(255,238,200,0.75)', 1.4);
      }
      // 윗면 턱 바로 아래 그늘, 바닥에 되비친 모래 빛
      line(ctx, side ? [tf2, tr].map(([x, y]) => [x, y + 2.2]) : [tl, tf1, tf2].map(([x, y]) => [x, y + 2.2]), side ? 'rgba(96,26,50,0.4)' : 'rgba(190,70,40,0.4)', 2.4);
      ctx.fillStyle = lin(ctx, 0, base - 11, 0, base + 2, ['rgba(255,214,150,0)', side ? 'rgba(255,196,140,0.5)' : 'rgba(255,224,160,0.75)']);
      ctx.fillRect(x0 - 3, base - 11, w + 6, 14);
      if (side) {
        ctx.fillStyle = lin(ctx, xr, 0, x1, 0, ['rgba(110,30,60,0)', 'rgba(110,30,60,0.3)']);
        ctx.fillRect(xr, top, x1 - xr + 3, H + 4);
      }
    });
  }
  // 두 벽이 만나는 모서리
  line(ctx, [[tf2[0], tf2[1] + 2], rm, [rb[0], rb[1] - 3]], 'rgba(255,236,200,0.7)', 1.5);
  // 평평한 윗면
  const topP = [tl, tb1, tb2, tr, tf2, tf1];
  poly(ctx, topP);
  fill(ctx, lin(ctx, x0, top, x1, top + 10, ['#fff6d6', '#ffe0a8', '#ffc88c']));
  line(ctx, [tl, tf1, tf2, tr], '#fffbea', 1.7);
  return { X, Y, tf1, tf2, tb1 };
}
// 마른 풀 한 포기
function dryTuft(ctx, x, y, s) {
  for (const [c, w] of [['#7a5020', 3.2], ['#ecc060', 1.6]]) {
    for (const [dx, h, b] of [[-5, 6, -2], [-2, 9, -1], [1.5, 10, 1], [5, 6.5, 3]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 0.25 * s, y);
      ctx.quadraticCurveTo(x + dx * 0.6 * s, y - h * 0.6 * s, x + (dx + b) * s, y - h * s);
      ctx.lineCap = 'round';
      stroke(ctx, c, w);
    }
  }
  ctx.lineCap = 'butt';
}
export function mesa(ctx) {
  softSpot(ctx, 52, 73, 46, 8, '#8a4a18', 0.45);
  butte(ctx, 52, 95, 39, 71, 5);
  const b = butte(ctx, 5, 66, 9, 73, 9);
  // 윗면에 자란 덤불
  for (const [x, y, q] of [[b.X(0.4), 13, 4.2], [b.X(0.54), 13.4, 3.8], [b.X(0.47), 10, 4.6]]) {
    circle(ctx, x, y, q);
    stroke(ctx, '#4a6a1c', 2.6);
  }
  for (const [x, y, q] of [[b.X(0.4), 13, 4.2], [b.X(0.54), 13.4, 3.8], [b.X(0.47), 10, 4.6]]) {
    circle(ctx, x, y, q);
    fill(ctx, rad(ctx, x - 1.4, y - 1.6, 0.4, q * 1.3, ['#e6f884', '#a8d048', '#7aa834']));
  }
  // 굴러떨어진 돌 + 마른 풀
  boulder(ctx, 73, 77, 16, 11, '#f6a068', { line: '#8a3a20' });
  boulder(ctx, 18, 78, 14, 9.5, '#f6a068', { line: '#8a3a20', flip: true });
  dryTuft(ctx, 89, 78, 0.8);
  dryTuft(ctx, 33, 79, 0.65);
}

const HAZE = '#ffe4b0';
// 굵은 단으로 쌓은 피라미드. (cx, base) = 바닥 가운데, W = 반쪽 폭, n = 단 수, th = 단 높이, capH = 금 꼭대기 높이
// lb·rb = 단마다 돌덩이 수 (왼쪽 면·오른쪽 면), chips = 이 빠진 자리 [단, 면, 위치(0~1), 크기]
function pyramidBody(ctx, cx, base, W, n, th, capH, seed, { pale = 0, lw = 5.5, lb = [], rb = [], chips = [] } = {}) {
  const tone = (c) => (pale ? mix(c, HAZE, pale) : c);
  const LC = tone('#8a4418');
  // 바닥 모서리: 왼쪽, 앞, 오른쪽
  const Q = [[-1, -0.13], [0.24, 0.17], [1, -0.08]].map(([x, y]) => [x * W, y * W]);
  const bat = 0.035, d = (1 - bat - 0.23) / (n - 1);
  const pt = (i, s, up) => [cx + Q[i][0] * s, base + Q[i][1] * s - up];
  const bs = (k) => 1 - k * d, ts = (k) => 1 - k * d - bat, cs = ts(n - 1) - 0.03;
  const tip = [cx + W * 0.02, base - n * th - capH];
  const hull = [];
  for (let k = 0; k < n; k++) hull.push(pt(0, bs(k), k * th), pt(0, ts(k), (k + 1) * th));
  hull.push(pt(0, cs, n * th), tip, pt(2, cs, n * th));
  for (let k = n - 1; k >= 0; k--) hull.push(pt(2, ts(k), (k + 1) * th), pt(2, bs(k), k * th));
  hull.push(pt(1, 1, 0));
  ctx.lineJoin = 'round';
  poly(ctx, hull);
  stroke(ctx, LC, lw);
  poly(ctx, hull);
  fill(ctx, tone('#f4b860'));
  const r = rand(seed);
  for (let k = 0; k < n; k++) {
    const y0 = k * th, y1 = (k + 1) * th, f = k / (n - 1);
    for (const side of [0, 1]) {
      const A0 = pt(side, bs(k), y0), B0 = pt(side + 1, bs(k), y0), B1 = pt(side + 1, ts(k), y1), A1 = pt(side, ts(k), y1);
      const on = (t, u) => {
        const xb = A0[0] + (B0[0] - A0[0]) * t, yb = A0[1] + (B0[1] - A0[1]) * t;
        const xt = A1[0] + (B1[0] - A1[0]) * t, yt = A1[1] + (B1[1] - A1[1]) * t;
        return [xb + (xt - xb) * u, yb + (yt - yb) * u];
      };
      poly(ctx, [A0, B0, B1, A1]);
      if (side) {
        const c = mix('#e88c4c', '#f6ac68', f);
        fill(ctx, lin(ctx, A0[0], 0, B0[0], 0, [tone(c), tone(dim(c, 0.2))]));
      } else fill(ctx, lin(ctx, 0, A1[1], 0, B0[1], [tone(mix('#ffe588', '#fff2ac', f)), tone(mix('#ffc24e', '#ffd470', f))]));
      // 돌덩이 하나하나: 밝기를 조금씩 다르게 + 굵은 이음매
      const m = (side ? rb : lb)[k] || 1, cut = [0];
      for (let j = 1; j < m; j++) cut.push((j + r.range(-0.2, 0.2)) / m);
      cut.push(1);
      for (let j = 0; j < m; j++) {
        const v = r();
        if (v < 0.3 || v > 0.68) {
          poly(ctx, [on(cut[j], 0), on(cut[j + 1], 0), on(cut[j + 1], 1), on(cut[j], 1)]);
          fill(ctx, v < 0.3 ? 'rgba(255,255,255,0.24)' : side ? 'rgba(150,50,40,0.2)' : 'rgba(240,140,40,0.22)');
        }
      }
      // 단 아래쪽 그늘 (덩어리가 둥글게 보이게)
      poly(ctx, [A0, B0, on(1, 0.3), on(0, 0.3)]);
      fill(ctx, rgba(tone(side ? '#a04428' : '#e8963c'), 0.3));
      for (let j = 1; j < m; j++) {
        const p0 = on(cut[j], 0.03), p1 = on(cut[j], 0.9);
        line(ctx, [p0, p1], rgba(tone(side ? '#9a4a26' : '#c8842c'), side ? 0.75 : 0.85), 1.8);
        line(ctx, [[p0[0] + 1.5, p0[1]], [p1[0] + 1.5, p1[1]]], rgba('#fffbe0', side ? 0.28 : 0.7), 1.1);
      }
      for (const [ck, cside, ct, cz] of chips) {
        if (ck !== k || cside !== side) continue;
        const e = cz / Math.hypot(B0[0] - A0[0], B0[1] - A0[1]);
        const bite = [on(ct + e * 0.8, 0.76), on(ct + e * 0.25, 0.62), on(ct - e * 0.45, 0.66), on(ct - e * 0.85, 0.84)];
        poly(ctx, [on(ct - e, 1.14), on(ct + e, 1.14), ...bite]);
        fill(ctx, tone(side ? '#b05a34' : '#e39c42'));
        line(ctx, bite, rgba('#fff6d0', side ? 0.4 : 0.8), 1.1);
      }
    }
    // 단 윗면 (빛 받는 턱): 왼쪽은 환하고 오른쪽은 윗단 그림자가 져 덜 밝다
    const inner = k < n - 1 ? bs(k + 1) : cs, s = ts(k);
    poly(ctx, [pt(0, s, y1), pt(1, s, y1), pt(1, inner, y1), pt(0, inner, y1)]);
    fill(ctx, tone('#fffbd8'));
    poly(ctx, [pt(1, s, y1), pt(2, s, y1), pt(2, inner, y1), pt(1, inner, y1)]);
    fill(ctx, tone('#ffd698'));
    const e0 = pt(0, s, y1), e1 = pt(1, s, y1), e2 = pt(2, s, y1);
    line(ctx, [[e0[0] + 2, e0[1] + 0.8], [e1[0], e1[1] + 0.4]], tone('#fffbd8'), 2.2);
    line(ctx, [[e1[0], e1[1] + 0.4], [e2[0] - 2, e2[1] + 0.6]], tone('#ffdca4'), 1.8);
    // 앞 모서리에 걸린 빛, 오른쪽 끝의 따뜻한 테두리 빛
    line(ctx, [pt(1, bs(k), y0 + 1), pt(1, s, y1 - 1)], rgba('#fffbe0', 0.85), 1.4);
    const q0 = pt(2, bs(k), y0 + 2), q1 = pt(2, s, y1 - 1.5);
    line(ctx, [[q0[0] - 2.4, q0[1]], [q1[0] - 2.4, q1[1]]], rgba(tone('#ffd08a'), 0.75), 1.5);
  }
  // 금 꼭대기 (매끈한 뿔)
  const a = pt(0, cs, n * th), b = pt(1, cs, n * th), c = pt(2, cs, n * th);
  poly(ctx, [a, b, tip]);
  fill(ctx, lin(ctx, a[0], tip[1], b[0], b[1], [tone('#fffbd0'), tone('#ffe14a'), tone('#ffc21e')]));
  poly(ctx, [b, c, tip]);
  fill(ctx, lin(ctx, b[0], 0, c[0], 0, [tone('#f4a516'), tone('#c9720c')]));
  line(ctx, [a, b, c], tone('#a85c0c'), 1.8);
  line(ctx, [[b[0], b[1] - 1.5], [tip[0], tip[1] + 2]], rgba('#fffbe0', 0.9), 1.3);
  const g = (t, u) => [a[0] + (b[0] - a[0]) * t + (tip[0] - a[0] - (b[0] - a[0]) * t) * u, a[1] + (b[1] - a[1]) * t + (tip[1] - a[1] - (b[1] - a[1]) * t) * u];
  poly(ctx, [g(0.2, 0.12), g(0.36, 0.12), g(0.3, 0.74), g(0.22, 0.74)]);
  fill(ctx, 'rgba(255,255,255,0.6)');
  return { pt, tip, tone };
}

// 바닥에 쌓인 모래 더미 (선인장 밑에서도 쓴다)
export function sandDrift(ctx, x, y, w, h) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.bezierCurveTo(x - w * 0.25, y - h * 0.4, x - w * 0.16, y - h, x, y - h);
    ctx.bezierCurveTo(x + w * 0.2, y - h, x + w * 0.24, y - h * 0.3, x + w / 2, y);
    ctx.quadraticCurveTo(x, y + h * 0.35, x - w / 2, y);
  };
  p();
  fill(ctx, lin(ctx, 0, y - h, 0, y + 2, ['#fff0c0', '#f9d594', '#f2c480']));
  clipped(ctx, p, () => {
    // 바람 반대쪽(오른쪽) 그늘
    ctx.beginPath();
    ctx.moveTo(x + w * 0.02, y - h * 1.1);
    ctx.bezierCurveTo(x + w * 0.16, y - h * 0.6, x + w * 0.06, y - h * 0.2, x - w * 0.06, y + h * 0.4);
    ctx.lineTo(x + w * 0.6, y + h * 0.4);
    ctx.lineTo(x + w * 0.6, y - h * 1.1);
    ctx.closePath();
    fill(ctx, 'rgba(226,150,82,0.4)');
  });
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - h * 0.42);
  ctx.bezierCurveTo(x - w * 0.18, y - h * 0.95, x - w * 0.08, y - h, x, y - h);
  ctx.bezierCurveTo(x + w * 0.2, y - h, x + w * 0.24, y - h * 0.3, x + w * 0.4, y - h * 0.12);
  stroke(ctx, 'rgba(190,116,48,0.55)', 1.4);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.27, y - h * 0.36);
  ctx.bezierCurveTo(x - w * 0.17, y - h * 0.8, x - w * 0.08, y - h * 0.86, x - w * 0.01, y - h * 0.86);
  stroke(ctx, 'rgba(255,252,232,0.9)', 1.3);
}

// 돌 받침 위 화로
function torch(ctx, x, y) {
  softSpot(ctx, x, y - 19, 19, 19, '#ffb43c', 0.8);
  poly(ctx, [[x - 4.6, y], [x - 3.4, y - 10], [x + 3.4, y - 10], [x + 4.6, y]]);
  stroke(ctx, '#7a3c14', 3.2);
  fill(ctx, lin(ctx, x - 5, 0, x + 5, 0, ['#fff0c0', '#eab070', '#c07a44']));
  poly(ctx, [[x - 6.4, y - 15], [x + 6.4, y - 15], [x + 4, y - 9.5], [x - 4, y - 9.5]]);
  stroke(ctx, '#7a3c14', 3);
  fill(ctx, lin(ctx, x - 6, 0, x + 6, 0, ['#fff2a0', '#ffc62e', '#e08a10']));
  for (const [w, h, c] of [[6.4, 16, '#ff5a1e'], [4.6, 12, '#ff9a1e'], [2.8, 7.5, '#fff08a']]) {
    ctx.beginPath();
    ctx.moveTo(x - 0.6, y - 15 - h);
    ctx.bezierCurveTo(x + w * 0.5, y - 15 - h * 0.6, x + w, y - 15 - h * 0.4, x + w * 0.6, y - 15);
    ctx.lineTo(x - w * 0.6, y - 15);
    ctx.bezierCurveTo(x - w, y - 15 - h * 0.4, x - w * 0.5, y - 15 - h * 0.55, x - 0.6, y - 15 - h);
    fill(ctx, c);
  }
}

export function pyramid(ctx) {
  softSpot(ctx, 124, 163, 116, 17, '#8a5218', 0.5);
  softSpot(ctx, 104, 62, 78, 56, '#fff8d0', 0.5);
  pyramidBody(ctx, 198, 144, 35, 4, 10.5, 15, 4, { pale: 0.3, lw: 4, lb: [3, 2, 2, 1], rb: [2, 2, 1, 1] }); // 뒤쪽 작은 것
  const cx = 104, base = 152, W = 94, LC = '#8a4418';
  const { pt, tip } = pyramidBody(ctx, cx, base, W, 6, 17, 27, 11, {
    lb: [5, 4, 4, 3, 2, 2], rb: [3, 3, 2, 2, 1, 1],
    chips: [[1, 0, 0.14, 5], [3, 0, 0.5, 4.5], [2, 1, 0.62, 4.5], [0, 1, 0.8, 5]],
  });
  sandDrift(ctx, 27, 148, 50, 13);
  sandDrift(ctx, 176, 160, 82, 15);
  // 들어가는 문: 왼쪽 앞면에서 앞으로 튀어나온 문루 (면의 기울기만큼 눕힘)
  const a = pt(0, 1, 0), b = pt(1, 1, 0), t = 0.57, G = 0.86, m = (b[1] - a[1]) / (b[0] - a[0]);
  const gx = a[0] + (b[0] - a[0]) * t - 9, gy = a[1] + (b[1] - a[1]) * t + 3;
  const S = (x, y) => [gx + x * G, gy + (y + m * x) * G];
  const gw = 24, gt = 20.5, gh = 40, bx = 9, by = -5.2; // bx·by = 뒤로 들어가는 방향
  ctx.lineJoin = 'round';
  poly(ctx, [S(-gw, 0), S(-gt, -gh), S(-gt - 4, -gh - 9), S(-gt - 4 + bx, -gh - 9 + by), S(gt + 4 + bx, -gh - 9 + by), S(gt + bx, -gh + by), S(gw + bx, by), S(gw, 0)]);
  stroke(ctx, LC, 5);
  poly(ctx, [S(gw, 0), S(gw + bx, by), S(gt + bx, -gh + by), S(gt, -gh)]);
  fill(ctx, lin(ctx, 0, gy - gh, 0, gy, ['#e89850', '#c26c3c']));
  // 문루가 피라미드 면에 드리운 그림자
  poly(ctx, [S(gw + bx + 1.5, by), S(gt + bx + 1.5, -gh + by - 6), S(gt + bx + 9, -gh + by + 6), S(gw + bx + 12, by + 1)]);
  fill(ctx, 'rgba(206,116,40,0.38)');
  poly(ctx, [S(-gw, 0), S(-gt, -gh), S(gt, -gh), S(gw, 0)]);
  fill(ctx, lin(ctx, gx - gw, 0, gx + gw, 0, ['#fff6c8', '#ffe29a', '#ffd07a']));
  // 문틀 + 캄캄한 문 안 (안쪽에서 불빛이 올라온다)
  poly(ctx, [S(-15.5, 0), S(-14, -31), S(14, -31), S(15.5, 0)]);
  fill(ctx, '#fff8d8');
  stroke(ctx, '#c08238', 1.5);
  const door = [S(-11, 0), S(-10, -27), S(10, -27), S(11, 0)];
  poly(ctx, door);
  fill(ctx, lin(ctx, 0, gy - 27, 0, gy + 2, ['#3c1630', '#7a2c28', '#e2702a', '#ffc24a']));
  poly(ctx, [S(-11, 0), S(-10, -27), S(-6, -25), S(-6.6, 0)]);
  fill(ctx, 'rgba(255,170,80,0.55)');
  poly(ctx, door);
  stroke(ctx, '#6a2c12', 2.2);
  // 날개 달린 해
  for (const s of [-1, 1]) {
    poly(ctx, [S(s * 3, -37.4), S(s * 17, -38.4), S(s * 14.5, -35.4), S(s * 3, -33.6)]);
    fill(ctx, '#ffc21e');
    stroke(ctx, '#a8640c', 1.1);
  }
  const sun = S(0, -35.6);
  circle(ctx, sun[0], sun[1], 3.3);
  fill(ctx, rad(ctx, sun[0] - 1, sun[1] - 1, 0.5, 4, ['#a8f6f0', '#22b8cc']));
  stroke(ctx, '#0c6a8a', 1.3);
  // 처마: 색 띠를 두른 넓은 돌
  const cor = [S(-gt, -gh), S(-gt - 4, -gh - 9), S(gt + 4, -gh - 9), S(gt, -gh)];
  poly(ctx, [S(gt, -gh), S(gt + 4, -gh - 9), S(gt + 4 + bx, -gh - 9 + by), S(gt + bx, -gh + by)]);
  fill(ctx, '#c8703c');
  poly(ctx, [S(-gt - 4, -gh - 9), S(gt + 4, -gh - 9), S(gt + 4 + bx, -gh - 9 + by), S(-gt - 4 + bx, -gh - 9 + by)]);
  fill(ctx, '#fffbe0');
  poly(ctx, cor);
  fill(ctx, lin(ctx, 0, gy - gh - 9, 0, gy - gh, ['#fffbe0', '#ffd98c']));
  clipped(ctx, () => poly(ctx, cor), () => {
    const cs = ['#22b8cc', '#ffc21e', '#f0603c'];
    for (let i = 0; i < 9; i++) {
      const x = -gt - 4 + i * 5.6 + 1.6;
      poly(ctx, [S(x, -gh - 7.4), S(x + 3.6, -gh - 7.4), S(x + 3.6, -gh - 1.6), S(x, -gh - 1.6)]);
      fill(ctx, cs[i % 3]);
    }
  });
  poly(ctx, cor);
  stroke(ctx, LC, 2.2);
  line(ctx, [S(-gt - 3, -gh - 9), S(gt + 3, -gh - 9)], 'rgba(255,255,240,0.9)', 1.2);
  // 계단: 아래로 갈수록 넓어지는 돌판 셋
  for (let i = 0; i < 3; i++) {
    const x0 = -13.5 - i * 4 - i * 1.6, x1 = 13.5 + i * 4 - i * 1.6, y = 0.6 + i * 3.6;
    poly(ctx, [S(x0, y), S(x1, y), S(x1 + 2.6, y - 1.5), S(x1 + 2.6, y + 2.3), S(x1, y + 3.8), S(x0, y + 3.8)]);
    stroke(ctx, LC, 2.6);
    poly(ctx, [S(x1, y), S(x1 + 2.6, y - 1.5), S(x1 + 2.6, y + 2.3), S(x1, y + 3.8)]);
    fill(ctx, '#c8783e');
    poly(ctx, [S(x0, y), S(x1, y), S(x1, y + 3.8), S(x0, y + 3.8)]);
    fill(ctx, lin(ctx, 0, gy + y, 0, gy + y + 5, ['#fff8d4', '#f6c880']));
    line(ctx, [S(x0 + 1, y + 0.4), S(x1 - 1, y + 0.4)], '#fffdf0', 1.1);
  }
  const tL = S(-36, 7), tR = S(35, 11);
  torch(ctx, tL[0], tL[1]);
  torch(ctx, tR[0], tR[1]);
  // 앞 모서리 모래 + 굴러떨어진 돌덩이
  sandDrift(ctx, 130, 173, 40, 8);
  block3(ctx, 214, 169, 10, 7, 8, '#ffcf7a', LC);
  block3(ctx, 229, 173, 6, 5, 5, '#f6bc6a', LC);
  // 금 꼭대기 반짝임
  glint(ctx, tip[0] - 5, tip[1] + 7, 10, '#ffffff', '#fff6b0');
  glint(ctx, tip[0] + 9, tip[1] + 17, 3.6, '#ffffff');
}

// 무너진 옛 기둥
export function ruin(ctx) {
  softSpot(ctx, 42, 74, 40, 7, '#8a5218', 0.45);
  const LC = '#7a4418';
  const stone = (x0, x1) => lin(ctx, x0, 0, x1, 0, [[0, '#fff8dc'], [0.3, '#ffe4ac'], [0.68, '#eeb272'], [0.88, '#c8844c'], [1, '#e2a468']]);
  // 받침(넓은 판 + 둥근 테)과 기둥 몸통
  const column = (x, base, top, w, broken) => {
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(x - w / 2, base - 8);
      ctx.lineTo(x - w * 0.46, top + 3);
      if (broken) {
        ctx.lineTo(x - w * 0.26, top - 4);
        ctx.lineTo(x - w * 0.04, top + 4);
        ctx.lineTo(x + w * 0.22, top - 1);
        ctx.lineTo(x + w * 0.46, top + 9);
      } else ctx.lineTo(x + w * 0.46, top + 3);
      ctx.lineTo(x + w / 2, base - 8);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    body();
    stroke(ctx, LC, 5);
    body();
    fill(ctx, stone(x - w / 2, x + w / 2));
    clipped(ctx, body, () => {
      // 세로 홈: 어두운 골 + 그 왼쪽에 선 빛
      for (const f of [-0.27, -0.02, 0.24]) {
        rrect(ctx, x + w * f - 1.5, top + (broken ? 11 : 9), 3, base - top - 20, 1.5);
        fill(ctx, 'rgba(160,84,34,0.5)');
      }
      // 돌 토막 이음매
      for (const f of broken ? [0.56] : [0.52]) {
        const y = top + (base - 8 - top) * f;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y);
        ctx.quadraticCurveTo(x, y + 3.4, x + w / 2, y);
        stroke(ctx, 'rgba(140,72,28,0.75)', 1.8);
      }
      if (broken) {
        // 부러진 자리의 밝은 단면
        poly(ctx, [[x - w * 0.5, top + 4], [x - w * 0.26, top - 4], [x - w * 0.04, top + 4], [x + w * 0.22, top - 1], [x + w * 0.5, top + 10], [x + w * 0.2, top + 8.5], [x - w * 0.06, top + 10.5], [x - w * 0.28, top + 5.5]]);
        fill(ctx, 'rgba(255,253,236,0.85)');
      } else {
        // 옛 칠이 남은 띠
        for (const [dy, c] of [[5, '#22b8cc'], [9, '#f0603c']]) {
          ctx.beginPath();
          ctx.moveTo(x - w / 2, top + dy);
          ctx.quadraticCurveTo(x, top + dy + 3, x + w / 2, top + dy);
          stroke(ctx, c, 2.8);
        }
        ctx.fillStyle = lin(ctx, x, 0, x + w / 2, 0, ['rgba(150,60,40,0)', 'rgba(150,60,40,0.4)']);
        ctx.fillRect(x, top + 2, w / 2, 12);
      }
    });
    rrect(ctx, x - w * 0.62, base - 11, w * 1.24, 6, 3);
    stroke(ctx, LC, 3.2);
    fill(ctx, stone(x - w * 0.62, x + w * 0.62));
    rrect(ctx, x - w * 0.76, base - 6, w * 1.52, 8.5, 2);
    stroke(ctx, LC, 3.2);
    fill(ctx, stone(x - w * 0.76, x + w * 0.76));
    line(ctx, [[x - w * 0.68, base - 4.6], [x + w * 0.3, base - 4.6]], 'rgba(255,255,244,0.9)', 1.2);
    if (broken) return;
    // 기둥머리: 위로 벌어지는 받침 + 넓은 판
    const cap = [[x - w * 0.48, top + 4], [x - w * 0.7, top - 3], [x + w * 0.7, top - 3], [x + w * 0.48, top + 4]];
    poly(ctx, cap);
    stroke(ctx, LC, 3.2);
    fill(ctx, stone(x - w * 0.7, x + w * 0.7));
    rrect(ctx, x - w * 0.8, top - 10, w * 1.6, 8, 2);
    stroke(ctx, LC, 3.2);
    fill(ctx, stone(x - w * 0.8, x + w * 0.8));
    line(ctx, [[x - w * 0.72, top - 8.4], [x + w * 0.36, top - 8.4]], 'rgba(255,255,244,0.95)', 1.3);
  };
  column(21, 70, 18, 21, false);
  column(52, 72, 44, 21, true);
  // 넘어진 기둥 토막 (끝 단면이 보인다)
  ctx.save();
  ctx.translate(71, 73);
  ctx.rotate(0.14);
  rrect(ctx, -10, -13, 19, 14, 3.5);
  stroke(ctx, LC, 4);
  fill(ctx, lin(ctx, 0, -13, 0, 1, ['#fff4cc', '#f0bc7c', '#c8844c']));
  for (const y of [-8.6, -4.2]) line(ctx, [[-8, y], [3, y]], 'rgba(160,84,34,0.5)', 1.6);
  ellipse(ctx, 8, -6, 4.2, 7);
  fill(ctx, lin(ctx, 4, -13, 12, 1, ['#fffbe6', '#f4cc90']));
  stroke(ctx, LC, 2.2);
  ellipse(ctx, 8, -6, 1.8, 3.2);
  stroke(ctx, 'rgba(160,84,34,0.6)', 1.2);
  ctx.restore();
  // 무늬를 새긴 돌 + 모래
  block3(ctx, 40, 79, 9, 7, 7, '#ffd688', LC);
  circle(ctx, 35.8, 73.2, 2.1);
  fill(ctx, '#22b8cc');
  stroke(ctx, '#0c6a8a', 1);
  sandDrift(ctx, 22, 79, 34, 6);
  sandDrift(ctx, 62, 80, 30, 5);
}

// ---------- 설산 ----------

const ICE = '#84cff4', ICE_LINE = '#1f4a8e';
function snowCap(ctx, P) {
  const p = [P(-0.35, 0.62), P(-0.29, 0.92), P(0.06, 1.1), P(0.39, 0.82), P(0.42, 0.54), P(0.31, 0.7), P(0.2, 0.5), P(0.1, 0.72), P(-0.03, 0.54), P(-0.12, 0.7), P(-0.24, 0.48)];
  smoothClosed(ctx, p);
  stroke(ctx, '#3f70b4', 2.6);
  smoothClosed(ctx, p);
  fill(ctx, lin(ctx, 0, P(0, 1.1)[1], 0, P(0, 0.5)[1], ['#ffffff', '#f6fbff', '#b8d6f8']));
  const a = P(-0.2, 0.9), b = P(0.02, 1.02);
  line(ctx, [a, b], 'rgba(255,255,255,0.95)', 2);
}
export function iceRock(ctx) {
  softSpot(ctx, 42, 48, 38, 6, '#3a66b8', 0.4);
  boulder(ctx, 32, 47, 50, 40, ICE, { line: ICE_LINE, ice: true, cap: (P) => snowCap(ctx, P) });
  boulder(ctx, 62, 50, 25, 18, ICE, { line: ICE_LINE, ice: true, flip: true, cap: (P) => snowCap(ctx, P) });
  glint(ctx, 13, 30, 4.4, '#ffffff', '#bfeaff');
  glint(ctx, 50, 41, 2.6, '#ffffff');
  // 발치에 쌓인 눈
  for (const p of [[[1, 50], [5, 45], [13, 46], [18, 50], [9, 52]], [[40, 52], [45, 48], [52, 50], [47, 53]]]) {
    smoothClosed(ctx, p);
    stroke(ctx, '#5f8acc', 2.2);
    smoothClosed(ctx, p);
    fill(ctx, lin(ctx, 0, 45, 0, 53, ['#ffffff', '#cfe2fa']));
  }
}

// 바람에 쓸린 눈 언덕
export function snowMound(ctx) {
  softSpot(ctx, 40, 42, 35, 6, '#4a72b8', 0.38);
  const hill = (x0, x1, top, base, lean) => {
    const w = x1 - x0, hh = base - top, px = x0 + w * lean;
    const p = () => {
      ctx.beginPath();
      ctx.moveTo(x0, base);
      ctx.bezierCurveTo(x0 + w * 0.06, base - hh * 0.55, px - w * 0.3, top, px, top);
      ctx.bezierCurveTo(px + w * 0.3, top, x1 - w * 0.02, base - hh * 0.5, x1, base);
      ctx.quadraticCurveTo((x0 + x1) / 2, base + 4, x0, base);
      ctx.closePath();
    };
    p();
    stroke(ctx, '#5a86cc', 4);
    p();
    fill(ctx, rad(ctx, px - w * 0.2, top + hh * 0.25, 1, w * 0.9, ['#ffffff', '#f8fcff', '#dcebfc', '#b4cef4']));
    clipped(ctx, p, () => {
      // 그늘진 뒷면: 부드럽게 두 겹
      for (const [dx, c] of [[0, 'rgba(150,186,240,0.6)'], [w * 0.14, 'rgba(118,152,232,0.45)']]) {
        ctx.beginPath();
        ctx.moveTo(px + w * 0.1 + dx, top - 2);
        ctx.bezierCurveTo(px + w * 0.34 + dx, top + hh * 0.4, px + w * 0.2 + dx, base - hh * 0.3, px - w * 0.1 + dx, base + 6);
        ctx.lineTo(x1 + 6, base + 6);
        ctx.lineTo(x1 + 6, top - 4);
        ctx.closePath();
        fill(ctx, c);
      }
      // 바닥 쪽 푸른 기운 + 왼쪽 위 윤곽에 걸린 빛
      ctx.fillStyle = lin(ctx, 0, base - hh * 0.3, 0, base + 3, ['rgba(140,176,236,0)', 'rgba(140,176,236,0.45)']);
      ctx.fillRect(x0, base - hh * 0.3, w, hh * 0.3 + 4);
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.1, base - hh * 0.5);
      ctx.bezierCurveTo(x0 + w * 0.16, top + hh * 0.3, px - w * 0.24, top + 3.2, px, top + 3.2);
      ctx.lineCap = 'round';
      stroke(ctx, '#ffffff', 2.6);
      ctx.lineCap = 'butt';
    });
  };
  hill(35, 71, 23, 40, 0.5);
  hill(3, 53, 13, 42, 0.46);
  // 굴러 내려온 눈덩이
  for (const [x, y, q] of [[58, 43.5, 4], [66, 44.5, 2.6]]) {
    circle(ctx, x, y, q);
    stroke(ctx, '#5a86cc', 2.6);
    fill(ctx, rad(ctx, x - q * 0.35, y - q * 0.4, 0.3, q * 1.3, ['#ffffff', '#eef6ff', '#b4cef4']));
  }
  glint(ctx, 39, 24, 4.6, '#ffffff', '#ffffff');
  glint(ctx, 16, 27, 3.4, '#8cc4ff');
  glint(ctx, 61, 31, 2.8, '#ffffff');
  glint(ctx, 25, 36, 2, '#a8d4ff');
}

// 얼음 수정 (땅에서 솟은 뾰족한 얼음)
export function crystal(ctx) {
  softSpot(ctx, 38, 65, 34, 7, '#2a5ab0', 0.42);
  softSpot(ctx, 36, 38, 36, 36, '#9aeaff', 0.5);
  const LC = '#2444a8';
  const shard = (x, base, h, w, tilt) => {
    ctx.save();
    ctx.translate(x, base);
    ctx.rotate(tilt);
    const bl = [-w * 0.38, 0], l = [-w / 2, -h * 0.7], tip = [-w * 0.05, -h], r = [w / 2, -h * 0.76], br = [w * 0.38, 0];
    const sa = [-w * 0.13, -h * 0.64], sb = [w * 0.2, -h * 0.72], ba = [-w * 0.1, 0], bb = [w * 0.18, 0];
    ctx.lineJoin = 'round';
    poly(ctx, [bl, l, tip, r, br]);
    stroke(ctx, LC, 5);
    const f = (pts, cols) => {
      poly(ctx, pts);
      fill(ctx, lin(ctx, 0, Math.min(...pts.map((p) => p[1])), 0, Math.max(...pts.map((p) => p[1])), cols));
    };
    f([bl, l, sa, ba], ['#f6feff', '#a8ecff', '#6cc8fa']);
    f([ba, sa, sb, bb], ['#aeeeff', '#4eb0f8', '#3c84ea']);
    f([bb, sb, r, br], ['#62b6f8', '#3472e0', '#4458d2']);
    f([l, tip, sa], ['#ffffff', '#e2faff']);
    f([sa, tip, sb], ['#e4faff', '#96e0ff']);
    f([sb, tip, r], ['#a4dcff', '#5ca6f0']);
    clipped(ctx, () => poly(ctx, [bl, l, tip, r, br]), () => {
      // 속에서 비치는 빛 줄기 + 바닥의 보랏빛
      poly(ctx, [[-w * 0.06, -h * 0.5], [w * 0.1, -h * 0.56], [w * 0.02, -h * 0.14], [-w * 0.1, -h * 0.1]]);
      fill(ctx, 'rgba(255,255,255,0.38)');
      ctx.fillStyle = lin(ctx, 0, -h * 0.34, 0, 0, ['rgba(214,180,255,0)', 'rgba(214,180,255,0.6)']);
      ctx.fillRect(-w, -h * 0.34, w * 2, h * 0.34);
    });
    line(ctx, [tip, sa, ba], 'rgba(255,255,255,0.95)', 1.5);
    line(ctx, [l, sa], 'rgba(255,255,255,0.8)', 1.2);
    line(ctx, [tip, sb, bb], 'rgba(255,255,255,0.6)', 1.2);
    line(ctx, [sb, r], 'rgba(255,255,255,0.45)', 1.1);
    line(ctx, [[w * 0.4, -h * 0.66], [w * 0.31, -h * 0.16]], 'rgba(190,236,255,0.6)', 1.3);
    line(ctx, [[-w * 0.34, -h * 0.6], [-w * 0.28, -h * 0.22]], 'rgba(255,255,255,0.95)', 2);
    ctx.restore();
  };
  shard(23, 58, 33, 16, -0.44);
  shard(51, 58, 37, 16, 0.42);
  shard(36, 62, 57, 21, -0.03);
  shard(26, 63, 20, 11, -0.2);
  shard(48, 63, 18, 11, 0.2);
  // 바닥 눈
  const p = [[7, 66], [13, 59], [24, 62.5], [34, 59], [46, 62.5], [58, 59], [67, 66], [38, 71]];
  smoothClosed(ctx, p);
  stroke(ctx, '#5a86cc', 2.6);
  smoothClosed(ctx, p);
  fill(ctx, lin(ctx, 0, 59, 0, 70, ['#ffffff', '#f2f8ff', '#c4dafa']));
  glint(ctx, 31, 9, 6.4, '#ffffff', '#d8f8ff');
  glint(ctx, 64, 28, 4, '#ffffff', '#d8f8ff');
  glint(ctx, 12, 36, 3, '#ffffff');
}

function archPath(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x - w, y - h * 0.45);
  ctx.bezierCurveTo(x - w, y - h * 1.12, x + w, y - h * 1.12, x + w, y - h * 0.45);
  ctx.lineTo(x + w, y);
  ctx.closePath();
}
// 아치 윗선 위의 한 점 (t = 0 왼쪽 ~ 1 오른쪽)
function archPt(x, y, w, h, t) {
  const u = 1 - t, k = 3 * u * t;
  return [x - w * (u * u * u + k * u) + w * (k * t + t * t * t), y - h * 0.45 * (u * u * u + t * t * t) - h * 1.12 * k];
}
function icicle(ctx, x, y, w, h) {
  poly(ctx, [[x - w / 2, y], [x + w / 2, y], [x + w * 0.1, y + h]]);
  stroke(ctx, '#4f7cc4', 2);
  fill(ctx, lin(ctx, 0, y, 0, y + h, ['#ffffff', '#bfe6ff']));
  line(ctx, [[x - w * 0.14, y + 1], [x, y + h * 0.6]], 'rgba(255,255,255,0.9)', 0.9);
}

export function igloo(ctx) {
  softSpot(ctx, 94, 121, 88, 14, '#3a5a9a', 0.42);
  const LC = '#3560ac', cx = 80, by = 114, RX = 72, RY = 88;
  const dome = () => {
    ctx.beginPath();
    ctx.ellipse(cx, by, RX, RY, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx, by + 14, cx - RX, by);
    ctx.closePath();
  };
  dome();
  stroke(ctx, LC, 6);
  dome();
  fill(ctx, rad(ctx, 50, 46, 6, 130, ['#ffffff', '#e6f3ff', '#a9cdf8', '#6c9ae2']));
  // 얼음 벽돌: 위로 갈수록 좁아지는 둥근 줄. 덩어리마다 왼쪽 위에 빛
  clipped(ctx, dome, () => {
    const rows = 5, r = rand(5);
    const pt = (row, t) => {
      const e = (row / rows) * (Math.PI / 2) * 0.92, a = Math.PI * t;
      return [cx - Math.cos(a) * RX * Math.cos(e), by - Math.sin(e) * RY + Math.sin(a) * 13 * Math.cos(e)];
    };
    for (let k = 0; k < rows; k++) {
      const m = 7 - k, off = k % 2 ? 0.5 : 0;
      for (let j = -1; j < m; j++) {
        const t0 = Math.max(0, (j + off) / m), t1 = Math.min(1, (j + 1 + off) / m);
        if (t1 <= t0) continue;
        const seg = [];
        for (let q = 0; q <= 4; q++) seg.push(pt(k, t0 + ((t1 - t0) * q) / 4));
        for (let q = 4; q >= 0; q--) seg.push(pt(k + 1, t0 + ((t1 - t0) * q) / 4));
        const v = r();
        poly(ctx, seg);
        fill(ctx, v < 0.32 ? 'rgba(255,255,255,0.5)' : v > 0.66 ? 'rgba(96,156,240,0.3)' : 'rgba(0,0,0,0)');
        ctx.lineJoin = 'round';
        stroke(ctx, 'rgba(62,108,196,0.9)', 2.4);
        // 덩어리 위·왼쪽 모서리 빛
        line(ctx, [seg[0], ...seg.slice(5, 10).reverse()].map(([x, y], i) => [x + 2, y + (i ? 2.2 : -1)]).slice(0, 5), 'rgba(255,255,255,0.85)', 1.4);
      }
    }
    softSpot(ctx, 46, 46, 36, 22, '#ffffff', 0.75);
    ctx.fillStyle = lin(ctx, 92, 0, 156, 0, ['rgba(60,96,196,0)', 'rgba(60,96,196,0.5)']);
    ctx.fillRect(90, 10, 80, 124);
    ctx.fillStyle = lin(ctx, 0, 88, 0, 124, ['rgba(86,124,214,0)', 'rgba(86,124,214,0.4)']);
    ctx.fillRect(0, 92, 174, 34);
  });
  // 꼭대기에 쌓인 눈
  const cap = [[32, 50], [45, 32], [66, 22], [92, 22], [115, 34], [127, 52], [116, 49], [106, 60], [95, 45], [81, 54], [70, 43], [58, 58], [47, 46]];
  smoothClosed(ctx, cap);
  stroke(ctx, '#6f9cdc', 3);
  smoothClosed(ctx, cap);
  fill(ctx, lin(ctx, 0, 20, 0, 60, ['#ffffff', '#f8fcff', '#cfe4fb']));
  ctx.beginPath();
  ctx.moveTo(46, 39);
  ctx.quadraticCurveTo(58, 27, 78, 26.5);
  ctx.lineCap = 'round';
  stroke(ctx, '#ffffff', 3);
  ctx.lineCap = 'butt';
  icicle(ctx, 58, 55, 4.6, 9);
  icicle(ctx, 106, 57, 4.2, 8);
  // 앞으로 튀어나온 입구: 뒤쪽 굴 + 앞쪽 아치
  archPath(ctx, 106, 118, 27, 54);
  stroke(ctx, LC, 5.5);
  archPath(ctx, 106, 118, 27, 54);
  fill(ctx, lin(ctx, 79, 70, 133, 118, ['#ffffff', '#d4e8ff', '#98bcf0']));
  archPath(ctx, 114, 124, 28, 56);
  stroke(ctx, LC, 5.5);
  archPath(ctx, 114, 124, 28, 56);
  fill(ctx, lin(ctx, 86, 70, 142, 124, ['#ffffff', '#dcecff', '#9cc0f2']));
  // 아치 돌 이음매
  for (const t of [0.14, 0.32, 0.5, 0.68, 0.86]) {
    const p0 = archPt(114, 124, 18, 42, t), p1 = archPt(114, 124, 28, 56, t);
    line(ctx, [p0, p1], 'rgba(62,108,196,0.9)', 2.2);
    line(ctx, [[p0[0] + 1.6, p0[1] + 0.6], [p1[0] + 1.6, p1[1] + 0.6]], 'rgba(255,255,255,0.8)', 1.1);
  }
  for (const s of [-1, 1]) line(ctx, [[114 + s * 18, 108], [114 + s * 28, 108]], 'rgba(62,108,196,0.9)', 2.2);
  // 문 안: 따뜻한 불빛
  archPath(ctx, 114, 124, 18, 42);
  fill(ctx, rad(ctx, 114, 122, 2, 44, ['#fffbc0', '#ffd65a', '#ff9a34', '#c8504c', '#5c2c62']));
  clipped(ctx, () => archPath(ctx, 114, 124, 18, 42), () => {
    archPath(ctx, 114, 124, 18, 42);
    stroke(ctx, 'rgba(255,226,140,0.75)', 5);
  });
  archPath(ctx, 114, 124, 18, 42);
  stroke(ctx, LC, 2.8);
  // 입구 위에 쌓인 눈 + 고드름
  const lip = [];
  for (let i = 0; i <= 8; i++) {
    const [x, y] = archPt(114, 124, 29.5, 58, 0.1 + i * 0.1);
    lip.push([x, y - 5]);
  }
  for (let i = 8; i >= 0; i--) {
    const [x, y] = archPt(114, 124, 26, 52.5, 0.1 + i * 0.1);
    lip.push([x, y + (i % 2 ? 1.6 : -0.6)]);
  }
  smoothClosed(ctx, lip);
  stroke(ctx, '#6f9cdc', 2.8);
  smoothClosed(ctx, lip);
  fill(ctx, lin(ctx, 0, 62, 0, 86, ['#ffffff', '#f4faff', '#cfe4fb']));
  softSpot(ctx, 114, 128, 36, 7, '#ffb648', 0.75);
  softSpot(ctx, 114, 126.5, 17, 3.6, '#fff4b0', 0.85);
  // 바닥 눈
  for (const p of [[[3, 118], [13, 105], [30, 110], [45, 106], [61, 117], [32, 125]], [[133, 127], [141, 114], [155, 109], [169, 120], [155, 128]]]) {
    smoothClosed(ctx, p);
    stroke(ctx, '#6f9cdc', 2.8);
    smoothClosed(ctx, p);
    fill(ctx, lin(ctx, 0, 105, 0, 127, ['#ffffff', '#f4faff', '#c4dafa']));
  }
  line(ctx, [[12, 112], [24, 110.5]], '#ffffff', 2.4);
  glint(ctx, 37, 113, 3.6, '#8cc4ff');
  glint(ctx, 153, 116, 3, '#8cc4ff');
  glint(ctx, 40, 34, 6, '#ffffff', '#ffffff');
}
