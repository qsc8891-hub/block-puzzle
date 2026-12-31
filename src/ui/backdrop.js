// 배경 풍경: 게임 화면과 로비 탭 뒤에 깔리는 그림. 테마마다 다른 곳 (data/themes.json의 scene · sky 색).
// 규칙: 판과 블록이 주인공이므로 글자·단추 뒤는 잔잔하게, 볼거리는 안 가려지는 곳에 둔다.
//  - 위 띠(레벨 이름 아래 ~ 목표 칸 위): 먼 풍경 (해·달·산·숲). 긴 폰일수록 넓게 보인다.
//  - 아래 띠(블록 받침 아래 ~ 부스터 줄): 가까운 풍경 (풀밭·모래 언덕·사탕·오두막).
//  - 뒤로 갈수록 하늘색에 가깝게(멀리 있는 느낌), 빛은 왼쪽 위에서. 테두리 선 대신 빛 받은 가장자리로 모양을 살린다.
import { W, H, TOP, BOT, ZOOM } from '../view.js';
import { canvasTex, rand, mix, lit, dim, rgba, circle, ellipse, rrect, lin, rad, fill, stroke, clipped, softSpot } from './paint.js';

const M = 20; // 화면이 흔들릴 때를 위한 여백
const TAU = Math.PI * 2;

// ---------- 공통 ----------
// 길에 둥근 막대를 보탠다 (beginPath 없이)
function rrect0(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
}
function disc0(ctx, x, y, r) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
}
function glow(ctx, x, y, r, col, a) {
  circle(ctx, x, y, r);
  fill(ctx, rad(ctx, x, y, 0, r, [rgba(col, a), rgba(col, a * 0.45), rgba(col, 0)]));
}
// 빛 받은 모양: 밝은 색으로 한 번 칠하고, 살짝 오른쪽 아래로 밀어 몸 색을 덮는다 → 왼쪽 위 가장자리에만 빛이 남는다
function tone(ctx, path, body, light, dx = 2, dy = 3) {
  path();
  fill(ctx, light);
  ctx.save();
  path();
  ctx.clip();
  ctx.translate(dx, dy);
  path();
  fill(ctx, body);
  ctx.restore();
}
// 비스듬히 내려오는 빛줄기 (dir = 가운데 줄기의 방향)
function rays(ctx, x, y, col, a, seed, n = 7, spread = 1.1, dir = Math.PI / 2) {
  const r = rand(seed);
  ctx.save();
  ctx.translate(x, y);
  for (let k = 0; k < n; k++) {
    const an = dir + (k / (n - 1) - 0.5) * spread + r.range(-0.05, 0.05), w = r.range(0.025, 0.07), L = r.range(700, 1100);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(an - w) * L, Math.sin(an - w) * L);
    ctx.lineTo(Math.cos(an + w) * L, Math.sin(an + w) * L);
    ctx.closePath();
    fill(ctx, rad(ctx, 0, 0, 0, L, [rgba(col, a), rgba(col, a * 0.5), rgba(col, 0)]));
  }
  ctx.restore();
}
// 물결치는 언덕선 f(x)
function wave(y, amp, seed, k = 1) {
  const r = rand(seed), p1 = r() * 6, p2 = r() * 6, p3 = r() * 6, k1 = r.range(0.006, 0.01) * k, k2 = r.range(0.015, 0.022) * k, k3 = r.range(0.034, 0.046) * k;
  return (x) => y + Math.sin(x * k1 + p1) * amp + Math.sin(x * k2 + p2) * amp * 0.35 + Math.sin(x * k3 + p3) * amp * 0.1;
}
// 언덕 한 겹 (선 f 아래를 칠함). rim = 빛 받은 가장자리 색 (왼쪽 위에서 비추므로 왼쪽 비탈이 조금 더 두껍다)
// deep = 칠하는 깊이 (다음 겹에 덮이는 곳까지만 칠해서 덧칠을 줄인다. 0이면 화면 끝까지)
function land(ctx, f, body, rim, rw = 4, deep = 0) {
  const yb = deep ? f(W / 2) + deep : BOT + 60;
  ctx.beginPath();
  ctx.moveTo(-60, yb);
  for (let x = -60; x <= W + 60; x += 10) ctx.lineTo(x, f(x));
  ctx.lineTo(W + 60, yb);
  ctx.closePath();
  fill(ctx, body);
  if (!rim) return;
  const dx = rw * 0.6;
  ctx.beginPath();
  for (let x = -60; x <= W + 60; x += 10) ctx.lineTo(x, f(x) - 0.5);
  for (let x = W + 60; x >= -60; x -= 10) ctx.lineTo(x, Math.max(f(x), f(x - dx) + rw));
  ctx.closePath();
  fill(ctx, rim);
}
// 겹 사이 옅은 안개 (멀리 있는 느낌)
function mist(ctx, y, h, col, a) {
  ctx.fillStyle = lin(ctx, 0, y - h, 0, y + h, [rgba(col, 0), rgba(col, a), rgba(col, 0)]);
  ctx.fillRect(-M, y - h, W + M * 2, h * 2);
}
// 구름 봉오리들: 왼쪽 것부터 그려서, 봉오리마다 뒤쪽 봉오리에 옅은 그늘을 드리우고 왼쪽 위 볼을 밝힌다
function puffs(ctx, C, body, shade, dx, dy, hl = 0.5, sa = 0.3) {
  for (const [cx, cy, cr] of C) {
    const e = Math.max(6, cr * 0.32), t = (cr * 0.4) / (cr * 0.4 + e);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, cr + e, Math.PI * 0.75, Math.PI * 2.25);
    ctx.closePath();
    fill(ctx, rad(ctx, cx, cy, cr * 0.6, cr + e, [[0, rgba(shade, 0)], [t, rgba(shade, sa)], [1, rgba(shade, 0)]]));
    circle(ctx, cx + dx, cy + dy, cr);
    fill(ctx, body);
    glow(ctx, cx - cr * 0.14, cy - cr * 0.18, cr * 0.8, '#ffffff', hl);
  }
}
// 몽실몽실한 구름: 왼쪽 위는 빛, 바닥은 평평하게 그늘
function cumulus(ctx, x, y, w, seed, top, shade, rim = '#ffffff', sa = 0.3, hl = 1) {
  const r = rand(seed), h = w * 0.36, n = 6, C = [], F = [];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), rr = h * (0.32 + 0.44 * Math.sin(Math.PI * (0.1 + t * 0.8))) * r.range(0.86, 1.14);
    C.push([x + (t - 0.5) * w * 0.8, y - rr * 0.62, rr]);
  }
  for (let k = 0; k < 3; k++) {
    const cr = h * r.range(0.28, 0.38);
    F.push([x + (k - 1) * w * 0.27 + r.range(-0.04, 0.04) * w, y - cr * 0.42, cr]);
  }
  const path = () => {
    ctx.beginPath();
    for (const [cx, cy, cr] of C) disc0(ctx, cx, cy, cr);
    rrect0(ctx, x - w * 0.47, y - h * 0.24, w * 0.94, h * 0.46, h * 0.23);
  };
  const body = lin(ctx, 0, y - h, 0, y + h * 0.22, [[0, top], [0.5, top], [1, mix(top, shade, 0.8)]]);
  const dx = Math.max(1, w * 0.01), dy = Math.max(1.6, w * 0.02);
  tone(ctx, path, body, rim, dx, dy);
  clipped(ctx, path, () => {
    puffs(ctx, C, body, shade, dx, dy, 0.5 * hl, sa);
    puffs(ctx, F, body, shade, dx, dy, 0.6 * hl, sa);
    ctx.fillStyle = lin(ctx, 0, y - h * 0.16, 0, y + h * 0.24, [rgba(shade, 0), rgba(shade, 0.8)]);
    ctx.fillRect(x - w, y - h * 0.16, w * 2, h * 0.5);
  });
}
// 구름바다 한 겹 (선 y 아래를 화면 끝까지)
function cloudBank(ctx, y, seed, top, shade, rim, size = 46) {
  const r = rand(seed), C = [];
  for (let x = -50; x < W + 70; ) {
    const cr = size * (r() < 0.3 ? r.range(1.05, 1.35) : r.range(0.5, 0.9));
    C.push([x, y + size * 0.55 - cr * r.range(0.55, 0.8), cr]);
    x += cr * r.range(1.0, 1.35);
  }
  const path = () => {
    ctx.beginPath();
    for (const [cx, cy, cr] of C) disc0(ctx, cx, cy, cr);
    ctx.rect(-60, y + size * 0.3, W + 120, BOT + 80 - y);
  };
  const body = lin(ctx, 0, y - size, 0, y + size * 2.8, [top, shade]);
  tone(ctx, path, body, rim, 2, 4);
  clipped(ctx, path, () => puffs(ctx, C, body, shade, 2, 4, 0.36, 0.26));
}
// 반짝이 (네 갈래 별)
function star4(ctx, x, y, r, col, a = 1) {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * TAU - Math.PI / 2, q = k % 2 ? r * 0.2 : r;
    k ? ctx.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q) : ctx.moveTo(x + Math.cos(an) * q, y + Math.sin(an) * q);
  }
  ctx.closePath();
  fill(ctx, rgba(col, a));
}
function bird(ctx, x, y, s, col) {
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 0.25);
  ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.85, x, y);
  ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.8, x + s * 1.05, y - s * 0.15);
  stroke(ctx, col, Math.max(1.2, s * 0.24));
}

// ---------- 푸른 하늘 ----------
// 열기구. hz 색으로 haze만큼 흐리게 (멀리 있는 것)
function balloon(ctx, x, y, r, cA, cB, hz, haze) {
  const C = (c) => mix(c, hz, haze);
  const env = () => {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.24, y + r * 1.42);
    ctx.bezierCurveTo(x - r * 0.5, y + r * 1.02, x - r, y + r * 0.62, x - r, y);
    ctx.arc(x, y, r, Math.PI, 0);
    ctx.bezierCurveTo(x + r, y + r * 0.62, x + r * 0.5, y + r * 1.02, x + r * 0.24, y + r * 1.42);
    ctx.closePath();
  };
  ctx.beginPath();
  ctx.moveTo(x - r * 0.22, y + r * 1.4);
  ctx.lineTo(x - r * 0.17, y + r * 1.8);
  ctx.moveTo(x + r * 0.22, y + r * 1.4);
  ctx.lineTo(x + r * 0.17, y + r * 1.8);
  stroke(ctx, C(dim(cA, 0.4)), Math.max(1, r * 0.06));
  rrect(ctx, x - r * 0.24, y + r * 1.74, r * 0.48, r * 0.36, r * 0.09);
  fill(ctx, lin(ctx, 0, y + r * 1.74, 0, y + r * 2.1, [C('#e0a868'), C('#a8683e')]));
  tone(ctx, env, C(cA), C(lit(cA, 0.5)), r * 0.07, r * 0.09);
  clipped(ctx, env, () => {
    for (const [k, c] of [[0.74, cB], [0.46, cA], [0.17, cB]]) {
      ellipse(ctx, x, y + r * 0.25, r * k, r * 1.34);
      fill(ctx, C(c));
    }
    ctx.fillStyle = C(dim(cA, 0.22));
    ctx.fillRect(x - r, y + r * 1.2, r * 2, r * 0.3);
    env();
    fill(ctx, rad(ctx, x - r * 0.4, y - r * 0.45, 0, r * 1.9, [[0, 'rgba(255,255,255,0.55)'], [0.4, 'rgba(255,255,255,0)'], [1, rgba(C(dim(cA, 0.5)), 0.5)]]));
  });
}
// 떠 있는 풀섬: (x, y) = 풀밭 가운데
function isle(ctx, x, y, s, hz, haze, o = {}) {
  const C = (c) => mix(c, hz, haze);
  const rockC = C('#b89ad0');
  const rock = () => {
    ctx.beginPath();
    ctx.moveTo(x - 60 * s, y - 2 * s);
    ctx.bezierCurveTo(x - 56 * s, y + 26 * s, x - 34 * s, y + 30 * s, x - 26 * s, y + 54 * s);
    ctx.quadraticCurveTo(x - 20 * s, y + 38 * s, x - 11 * s, y + 42 * s);
    ctx.bezierCurveTo(x - 4 * s, y + 56 * s, x, y + 68 * s, x + 5 * s, y + 86 * s);
    ctx.bezierCurveTo(x + 10 * s, y + 60 * s, x + 22 * s, y + 52 * s, x + 26 * s, y + 38 * s);
    ctx.quadraticCurveTo(x + 33 * s, y + 46 * s, x + 37 * s, y + 60 * s);
    ctx.bezierCurveTo(x + 42 * s, y + 36 * s, x + 56 * s, y + 26 * s, x + 60 * s, y - 2 * s);
    ctx.closePath();
  };
  // 폭포
  if (o.fall) {
    ctx.fillStyle = lin(ctx, 0, y, 0, y + 92 * s, [rgba('#ffffff', 0.85), rgba('#dff4ff', 0.5), rgba('#ffffff', 0)]);
    ctx.fillRect(x + 40 * s, y + 2 * s, 7 * s, 90 * s);
  }
  rock();
  fill(ctx, lin(ctx, x - 60 * s, 0, x + 60 * s, 0, [lit(rockC, 0.22), rockC, dim(rockC, 0.2)]));
  clipped(ctx, rock, () => {
    ctx.fillStyle = lin(ctx, 0, y + 10 * s, 0, y + 86 * s, [rgba(hz, 0), rgba(dim(rockC, 0.3), 0.45)]);
    ctx.fillRect(x - 70 * s, y, 140 * s, 90 * s);
    ctx.beginPath();
    for (const [a, b, c2] of [[-50, 18, 30], [-6, 30, 26], [14, 22, 30]]) {
      ctx.moveTo(x + a * s, y + b * s);
      ctx.quadraticCurveTo(x + (a + c2 * 0.5) * s, y + (b + 7) * s, x + (a + c2) * s, y + (b - 2) * s);
    }
    stroke(ctx, rgba(lit(rockC, 0.5), 0.5), 1.6 * s);
    // 풀 그림자
    ellipse(ctx, x, y + 6 * s, 62 * s, 13 * s);
    fill(ctx, rgba(dim(rockC, 0.35), 0.5));
  });
  // 풀밭: 가장자리가 살짝 늘어진다
  const gA = C('#a6ee7c'), gB = C('#4cc46c');
  const grass = () => {
    ctx.beginPath();
    ctx.ellipse(x, y, 64 * s, 13 * s, 0, 0, TAU);
    for (let k = -3; k <= 3; k++) disc0(ctx, x + k * 17.5 * s, y + (8.5 - Math.abs(k) * 1.6) * s, 8 * s);
  };
  tone(ctx, grass, lin(ctx, 0, y - 13 * s, 0, y + 16 * s, [gA, gB]), C('#e4ffb0'), 1.2 * s, 2.4 * s);
  // 나무
  const tree = (tx, ty, q) => {
    ctx.fillStyle = C('#9a6a4a');
    ctx.fillRect(tx - 2 * q, ty - 10 * q, 4 * q, 12 * q);
    const crown = () => {
      ctx.beginPath();
      disc0(ctx, tx - 7 * q, ty - 14 * q, 8.5 * q);
      disc0(ctx, tx + 7 * q, ty - 14 * q, 8 * q);
      disc0(ctx, tx, ty - 22 * q, 10 * q);
    };
    tone(ctx, crown, lin(ctx, 0, ty - 32 * q, 0, ty - 6 * q, [C('#7ee08a'), C('#3aae6c')]), C('#d8ffa8'), 1.4 * q, 2 * q);
  };
  tree(x - 30 * s, y - 2 * s, s * 1.05);
  tree(x + 34 * s, y - 1 * s, s * 0.78);
  if (o.house) {
    // 작은 집
    const hx = x + 2 * s, hy = y - 1 * s;
    ctx.fillStyle = lin(ctx, hx - 9 * s, 0, hx + 9 * s, 0, [C('#fff6e0'), C('#ecd6b6')]);
    ctx.fillRect(hx - 9 * s, hy - 13 * s, 18 * s, 14 * s);
    ctx.beginPath();
    ctx.moveTo(hx - 13 * s, hy - 12 * s);
    ctx.lineTo(hx, hy - 25 * s);
    ctx.lineTo(hx + 13 * s, hy - 12 * s);
    ctx.closePath();
    fill(ctx, lin(ctx, hx - 13 * s, 0, hx + 13 * s, 0, [C('#ff8a7a'), C('#e85a6a')]));
    ctx.fillStyle = C('#a86a4a');
    ctx.fillRect(hx - 2.5 * s, hy - 7 * s, 5 * s, 8 * s);
  }
}

// ---------- 초록 숲 ----------
// 나무 한 그루의 길 (beginPath 없이)
function tree0(ctx, x, yy, h, w, isPine) {
  if (isPine) {
    for (let k = 0; k < 3; k++) {
      const t0 = yy - h + (h * k) / 3.6, hw = w * (0.5 + k * 0.27), bb = t0 + h * 0.46;
      ctx.moveTo(x, t0);
      ctx.quadraticCurveTo(x + hw * 0.35, t0 + h * 0.3, x + hw, bb);
      ctx.quadraticCurveTo(x, bb + h * 0.07, x - hw, bb);
      ctx.quadraticCurveTo(x - hw * 0.35, t0 + h * 0.3, x, t0);
    }
    ctx.rect(x - w * 0.1, yy - h * 0.3, w * 0.2, h * 0.4);
  } else {
    for (const [dx, dy, q] of [[-0.5, -0.5, 0.62], [0.52, -0.46, 0.6], [0, -0.76, 0.82]]) disc0(ctx, x + dx * w, yy + dy * h, w * q);
    ctx.rect(x - w * 0.11, yy - h * 0.45, w * 0.22, h * 0.55);
  }
}
// 나무 한 줄 (뾰족나무·둥근 나무가 섞임) + 그 아래 땅.
// solo = 가까운 줄: 한 그루씩 따로 칠한다 (큰 나무 먼저 = 뒤, 작은 나무 나중 = 앞). 먼 줄은 한 덩어리로 칠한다
function treeRow(ctx, y, s, body, light, ground, seed, pine = 0.5, solo = false) {
  const r = rand(seed), T = [];
  for (let x = -30; x < W + 50; x += r.range(23, 37) * s) {
    const isPine = r() < pine;
    T.push([x, y + r.range(-4, 8) * s, r.range(70, 128) * s * (isPine ? 1 : 0.8), r.range(26, 35) * s, isPine]);
  }
  const paint = (path, top) => tone(ctx, path, lin(ctx, 0, top, 0, y + 8 * s, [[0, lit(body, 0.14)], [0.55, body], [1, mix(body, ground, 0.8)]]), light, 2.2 * s, 2.6 * s);
  if (solo) {
    T.sort((a, b) => b[2] - a[2]);
    for (const [x, yy, h, w, isPine] of T) {
      const p = () => {
        ctx.beginPath();
        tree0(ctx, x, yy, h, w, isPine);
      };
      paint(p, yy - h);
      if (!isPine) clipped(ctx, p, () => glow(ctx, x - w * 0.25, yy - h * 0.84, w * 0.7, light, 0.4));
    }
  } else
    paint(() => {
      ctx.beginPath();
      for (const [x, yy, h, w, isPine] of T) tree0(ctx, x, yy, h, w, isPine);
    }, y - 128 * s);
  land(ctx, wave(y - 14 * s, 5 * s, seed + 'g', 2), ground, rgba(light, 0.55), 3, 160);
}
function tuft(ctx, x, y, s, col, w = 1.8) {
  ctx.beginPath();
  for (const d of [-1, -0.35, 0.3, 1]) {
    ctx.moveTo(x + d * s * 0.5, y);
    ctx.quadraticCurveTo(x + d * s * 0.7, y - s * 0.8, x + d * s * 1.5, y - s * (1.6 - Math.abs(d) * 0.5));
  }
  stroke(ctx, col, w);
}
function flower(ctx, x, y, s, petal, core, stem) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 0.6, y + s * 1.6, x + s * 0.1, y + s * 3.2);
  stroke(ctx, stem, Math.max(1.3, s * 0.34));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU - 1.57;
    ellipse(ctx, x + Math.cos(a) * s * 0.82, y + Math.sin(a) * s * 0.82, s * 0.66, s * 0.48, a);
    fill(ctx, petal);
  }
  circle(ctx, x, y, s * 0.5);
  fill(ctx, core);
}
function tulip(ctx, x, y, s, col, stem) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - s * 0.5, y + s * 1.8, x, y + s * 3.4);
  stroke(ctx, stem, Math.max(1.3, s * 0.34));
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.8, y - s * 1.1);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y - s * 1.25);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s * 0.8, y - s * 1.1);
    ctx.bezierCurveTo(x + s * 1.0, y + s * 0.3, x - s * 1.0, y + s * 0.3, x - s * 0.8, y - s * 1.1);
    ctx.closePath();
  };
  tone(ctx, p, col, lit(col, 0.5), s * 0.22, s * 0.2);
}
function mushroom(ctx, x, y, s, cap) {
  rrect(ctx, x - s * 0.34, y - s * 0.95, s * 0.68, s * 1.05, s * 0.26);
  fill(ctx, lin(ctx, x - s * 0.34, 0, x + s * 0.34, 0, ['#fffaea', '#ecd8bc']));
  const capP = () => {
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * 0.78);
    ctx.bezierCurveTo(x - s, y - s * 2.05, x + s, y - s * 2.05, x + s, y - s * 0.78);
    ctx.quadraticCurveTo(x, y - s * 0.52, x - s, y - s * 0.78);
    ctx.closePath();
  };
  tone(ctx, capP, lin(ctx, 0, y - s * 1.8, 0, y - s * 0.6, [cap, dim(cap, 0.22)]), lit(cap, 0.5), s * 0.1, s * 0.15);
  for (const [dx, dy, q] of [[-0.45, -1.15, 0.17], [0.12, -1.42, 0.2], [0.56, -1.02, 0.13]]) {
    circle(ctx, x + dx * s, y + dy * s, q * s);
    fill(ctx, 'rgba(255,255,255,0.92)');
  }
}
function bush(ctx, x, y, w, body, shade, light, seed) {
  const r = rand(seed), C = [];
  for (let k = 0; k < 5; k++) {
    const t = k / 4, rr = w * (0.19 + 0.15 * Math.sin(Math.PI * t)) * r.range(0.9, 1.15);
    C.push([x + (t - 0.5) * w * 0.72, y - rr * 0.85, rr]);
  }
  const path = () => {
    ctx.beginPath();
    for (const [cx, cy, cr] of C) disc0(ctx, cx, cy, cr);
    ctx.moveTo(x + w * 0.47, y - w * 0.1);
    ctx.ellipse(x, y - w * 0.1, w * 0.47, w * 0.12, 0, 0, TAU);
  };
  const g = lin(ctx, 0, y - w * 0.62, 0, y, [lit(body, 0.1), body, shade]);
  const dx = w * 0.02, dy = w * 0.035;
  tone(ctx, path, g, light, dx, dy);
  clipped(ctx, path, () => puffs(ctx, C, g, shade, dx, dy, 0.2, 0.34));
}

// ---------- 노을 사막 ----------
const MESA = [[-0.64, 0], [-0.52, -0.28], [-0.43, -0.34], [-0.39, -0.7], [-0.31, -0.75], [-0.28, -1], [0.26, -0.98], [0.3, -0.7], [0.4, -0.64], [0.44, -0.3], [0.54, -0.24], [0.66, 0]];
const BUTTE = [[-0.7, 0], [-0.4, -0.3], [-0.3, -0.36], [-0.2, -0.8], [-0.14, -1], [0.12, -0.98], [0.18, -0.74], [0.3, -0.4], [0.42, -0.3], [0.72, 0]];
// 바위산: 왼쪽(해 쪽)은 빛, 오른쪽은 그늘, 가로 지층
function mesa(ctx, x, y, w, h, c, rim, P = MESA) {
  const path = () => {
    ctx.beginPath();
    P.forEach(([a, b], k) => (k ? ctx.lineTo(x + a * w, y + b * h) : ctx.moveTo(x + a * w, y + b * h)));
    ctx.closePath();
  };
  tone(ctx, path, lin(ctx, x - w * 0.6, 0, x + w * 0.6, 0, [lit(c, 0.12), c, dim(c, 0.16)]), rim, 3, 2.5);
  clipped(ctx, path, () => {
    for (const t of [0.2, 0.47, 0.74]) {
      ctx.fillStyle = rgba(dim(c, 0.3), 0.18);
      ctx.fillRect(x - w, y - h * t, w * 2, h * 0.06);
      ctx.fillStyle = rgba(lit(c, 0.5), 0.16);
      ctx.fillRect(x - w, y - h * t - h * 0.035, w * 2, h * 0.035);
    }
    // 오른쪽 그늘면
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y - h * 1.05);
    ctx.lineTo(x + w * 0.14, y - h * 0.66);
    ctx.lineTo(x + w * 0.06, y - h * 0.6);
    ctx.lineTo(x + w * 0.16, y - h * 0.28);
    ctx.lineTo(x + w * 0.1, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y - h * 1.05);
    ctx.closePath();
    fill(ctx, rgba(dim(c, 0.3), 0.3));
    ctx.fillStyle = lin(ctx, 0, y - h * 0.35, 0, y, [rgba(c, 0), rgba(lit(c, 0.25), 0.4)]);
    ctx.fillRect(x - w, y - h * 0.35, w * 2, h * 0.35);
  });
}
// 선인장: 둥근 기둥 + 팔. rim = 빛 받는 왼쪽 줄
function cactus(ctx, x, y, s, c, rim, flower) {
  const arms = [[[0, -4], [0, 78], 17], [[0, 26], [-23, 28], [-23, 52], 11], [[0, 40], [22, 42], [22, 66], 11]];
  const draw = (dx, k, col) => {
    for (const a of arms) {
      const w = a[a.length - 1];
      ctx.beginPath();
      a.slice(0, -1).forEach(([px, py], i) => (i ? ctx.lineTo(x + px * s + dx * w * s, y - py * s) : ctx.moveTo(x + px * s + dx * w * s, y - py * s)));
      stroke(ctx, col, w * s * k);
    }
  };
  draw(0, 1, c);
  draw(-0.24, 0.2, rim);
  if (flower) {
    for (const [fx, fy] of [[0, 86], [-23, 60], [22, 73]]) {
      circle(ctx, x + fx * s, y - fy * s, 3.6 * s);
      fill(ctx, flower);
    }
  }
}
// 부채선인장: 넓적한 잎 여러 장 + 꽃
function pear(ctx, x, y, s, c, rim, flower) {
  for (const [px, py, rx, ry, rot, f] of [[0, -11, 9, 12, 0, 0], [-10, -25, 7, 9.5, -0.5, 1], [9, -27, 7.5, 10.5, 0.45, 1], [-1, -40, 5.5, 7, 0.1, 1]]) {
    const p = () => ellipse(ctx, x + px * s, y + py * s, rx * s, ry * s, rot);
    tone(ctx, p, c, rim, 1.1 * s, 0.9 * s);
    if (f) {
      circle(ctx, x + (px + Math.sin(rot) * ry) * s, y + (py - Math.cos(rot) * ry) * s, 2.8 * s);
      fill(ctx, flower);
    }
  }
}
// 공 선인장: 세로 골 + 꼭대기 꽃
function barrel(ctx, x, y, s, c, rim, flower) {
  const p = () => ellipse(ctx, x, y - 10 * s, 12 * s, 11 * s);
  tone(ctx, p, c, rim, 1.8 * s, 1.4 * s);
  clipped(ctx, p, () => {
    for (const k of [0.3, 0.68]) {
      ellipse(ctx, x, y - 10 * s, 12 * s * k, 11 * s);
      stroke(ctx, rim, 1.1 * s);
    }
  });
  circle(ctx, x, y - 21 * s, 3.4 * s);
  fill(ctx, flower);
}
// 모래 물결: 언덕선을 따라가는 옅은 줄
function ripples(ctx, f, offs, col, x0 = -20, x1 = W + 20) {
  for (const [o, a, b] of offs) {
    ctx.beginPath();
    for (let x = x0 + (x1 - x0) * a; x <= x0 + (x1 - x0) * b; x += 12) ctx.lineTo(x, f(x) + o + Math.sin(x * 0.02 + o) * 2.5);
    stroke(ctx, col, 2);
  }
}
// 낙타 (왼쪽을 봄). (x, y) = 발 밑 가운데
function camel(ctx, x, y, s, c) {
  ctx.fillStyle = c;
  ellipse(ctx, x, y - 15 * s, 11 * s, 5.6 * s);
  ctx.fill();
  circle(ctx, x + 1.5 * s, y - 20 * s, 5.4 * s);
  ctx.fill();
  ellipse(ctx, x - 17.5 * s, y - 27 * s, 4.2 * s, 2.5 * s, 0.25);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, y - 15 * s);
  ctx.quadraticCurveTo(x - 13 * s, y - 16 * s, x - 15 * s, y - 26 * s);
  stroke(ctx, c, 3.6 * s);
  ctx.beginPath();
  for (const lx of [-7, -3.5, 5, 8.5]) {
    ctx.moveTo(x + lx * s, y - 12 * s);
    ctx.lineTo(x + (lx + (lx < 0 ? -0.6 : 0.6)) * s, y);
  }
  ctx.moveTo(x + 10.5 * s, y - 16 * s);
  ctx.lineTo(x + 12.5 * s, y - 10 * s);
  stroke(ctx, c, 2 * s);
}

// ---------- 사탕 가게 ----------
// 언덕선 f를 따라 흘러내리는 크림 (x0~x1). thick = 크림 두께, L = 흘러내린 길이 범위
function icing(ctx, f, x0, x1, thick, seed, body, light, L = [6, 22]) {
  const r = rand(seed);
  const D = [];
  for (let x = x1; x > x0; ) {
    const w = r.range(15, 24), g = r.range(7, 13);
    D.push([x, w, r.range(L[0], L[1]), g]);
    x -= w + g;
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x0, f(x0) - 2);
    for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, f(x) - 2);
    ctx.lineTo(x1, f(x1) - 2);
    for (const [x, w, len, g] of D) {
      const y = f(x - w / 2) + thick;
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + len - w / 2);
      ctx.arc(x - w / 2, y + len - w / 2, w / 2, 0, Math.PI);
      ctx.lineTo(x - w, y);
      ctx.arc(x - w - g / 2, y, g / 2, 0, Math.PI, true);
    }
    ctx.closePath();
  };
  tone(ctx, path, body, light, 1.5, 3);
}
// 막대사탕 (소용돌이)
function lolly(ctx, x, y, R, c, h, hz, haze = 0) {
  const C = (q) => mix(q, hz, haze);
  rrect(ctx, x - R * 0.09, y, R * 0.18, h, R * 0.09);
  fill(ctx, lin(ctx, x - R * 0.09, 0, x + R * 0.09, 0, [C('#ffffff'), C('#ffd0e4')]));
  const d = () => circle(ctx, x, y, R);
  circle(ctx, x, y, R + Math.max(1.2, R * 0.07));
  fill(ctx, C(dim(c, 0.22)));
  d();
  fill(ctx, C(c));
  clipped(ctx, d, () => {
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) {
      const a = t * TAU * 2.6, q = t * R * 1.02;
      t ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x, y);
    }
    stroke(ctx, C('#ffffff'), R * 0.2);
    d();
    fill(ctx, rad(ctx, x - R * 0.4, y - R * 0.45, 0, R * 1.7, [[0, 'rgba(255,255,255,0.6)'], [0.4, 'rgba(255,255,255,0)'], [1, rgba(C(dim(c, 0.45)), 0.5)]]));
  });
  ellipse(ctx, x - R * 0.42, y - R * 0.5, R * 0.24, R * 0.13, -0.7);
  fill(ctx, rgba('#ffffff', 0.8 * (1 - haze)));
}
// 젤리 (둥근 지붕 모양, 설탕 가루)
function gumdrop(ctx, x, y, w, h, c, seed) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.bezierCurveTo(x - w * 0.52, y - h * 1.3, x + w * 0.52, y - h * 1.3, x + w / 2, y);
    ctx.quadraticCurveTo(x, y + h * 0.16, x - w / 2, y);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(0, 1.5);
  p();
  fill(ctx, dim(c, 0.26));
  ctx.restore();
  tone(ctx, p, lin(ctx, 0, y - h, 0, y, [lit(c, 0.12), c, dim(c, 0.14)]), lit(c, 0.6), w * 0.05, h * 0.09);
  clipped(ctx, p, () => {
    const r = rand(seed);
    for (let k = 0; k < 9; k++) {
      circle(ctx, x + r.range(-0.4, 0.4) * w, y - r.range(0.08, 0.8) * h, r.range(0.7, 1.3));
      fill(ctx, 'rgba(255,255,255,0.7)');
    }
  });
  ellipse(ctx, x - w * 0.17, y - h * 0.68, w * 0.12, h * 0.1, -0.6);
  fill(ctx, 'rgba(255,255,255,0.75)');
}
// 지팡이 사탕
function cane(ctx, x, y, s, rot, c) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -62 * s);
    ctx.arc(13 * s, -62 * s, 13 * s, Math.PI, 0);
    ctx.lineTo(26 * s, -52 * s);
  };
  p();
  stroke(ctx, dim(c, 0.2), 11.5 * s);
  p();
  stroke(ctx, '#ffffff', 9 * s);
  ctx.lineCap = 'butt';
  ctx.setLineDash([7 * s, 8 * s]);
  p();
  stroke(ctx, c, 9 * s);
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  ctx.translate(-2.4 * s, 0);
  p();
  stroke(ctx, 'rgba(255,255,255,0.45)', 2 * s);
  ctx.restore();
}
// 아이스크림 산: 둥근 봉우리 + 흘러내린 크림
function scoop(ctx, x, y, rx, ry, c, cream, seed, cherry) {
  const dome = () => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0);
    ctx.lineTo(x + rx, y + 300);
    ctx.lineTo(x - rx, y + 300);
    ctx.closePath();
  };
  tone(ctx, dome, lin(ctx, x - rx, 0, x + rx, 0, [lit(c, 0.16), c, dim(c, 0.1)]), lit(c, 0.55), 3, 3);
  clipped(ctx, dome, () => {
    icing(ctx, () => y - ry - 6, x - rx - 20, x + rx + 20, ry * 0.36, seed, lin(ctx, 0, y - ry, 0, y - ry * 0.3, [cream, dim(cream, 0.07)]), '#ffffff', [ry * 0.08, ry * 0.36]);
  });
  if (cherry) {
    ctx.beginPath();
    ctx.moveTo(x + 1, y - ry - 6);
    ctx.quadraticCurveTo(x + 4, y - ry - 20, x + 12, y - ry - 24);
    stroke(ctx, cherry.stem, 1.8);
    circle(ctx, x, y - ry - 3, 8.5);
    fill(ctx, rad(ctx, x - 3, y - ry - 6, 0, 11, [lit(cherry.c, 0.45), cherry.c, dim(cherry.c, 0.2)]));
  }
}

// ---------- 밤하늘 ----------
// 뾰족한 눈산: 왼쪽 면은 달빛, 오른쪽 면은 그늘, 꼭대기에 눈
function peaks(ctx, y, amp, step, seed, body, shade, snow, snowSh) {
  const q = rand(seed), P = [];
  for (let x = -70; x <= W + 110; x += step) P.push([x + q.range(-0.16, 0.16) * step, y - (P.length % 2 ? q.range(0.55, 1) : q.range(0, 0.16)) * amp]);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-90, BOT + 60);
    P.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(W + 130, BOT + 60);
    ctx.closePath();
  };
  path();
  fill(ctx, lin(ctx, 0, y - amp, 0, y + 90, [body, mix(body, shade, 0.6)]));
  clipped(ctx, path, () => {
    P.forEach(([x, py], k) => {
      if (k % 2 === 0 || !P[k + 1]) return;
      const a = P[k - 1], b = P[k + 1], dx = b[0] - x, dy = b[1] - py, hh = Math.max(dy, a[1] - py);
      // 그늘면: 꼭대기에서 지그재그로 내려오는 능선의 오른쪽
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + dx * 0.1, py + hh * 0.3);
      ctx.lineTo(x - dx * 0.02, py + hh * 0.5);
      ctx.lineTo(x + dx * 0.16, py + hh * 0.85);
      ctx.lineTo(x + dx * 0.1, py + hh + 140);
      ctx.lineTo(b[0] + 10, py + hh + 140);
      ctx.lineTo(b[0] + 10, b[1]);
      ctx.closePath();
      fill(ctx, lin(ctx, 0, py, 0, py + hh + 60, [rgba(shade, 0.75), rgba(shade, 0.15)]));
      // 눈 (빛 받는 쪽 / 그늘 쪽)
      const t = 0.4, L = [x + (a[0] - x) * t, py + (a[1] - py) * t], R = [x + dx * t, py + dy * t], m = (L[1] + R[1]) / 2 - py;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(L[0], L[1]);
      ctx.lineTo(x + (L[0] - x) * 0.62, L[1] - m * 0.3);
      ctx.lineTo(x + (L[0] - x) * 0.34, L[1] + m * 0.06);
      ctx.lineTo(x + dx * 0.045, py + m * 0.74);
      ctx.lineTo(x + dx * 0.1, py + hh * 0.3);
      ctx.closePath();
      fill(ctx, snow);
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + dx * 0.1, py + hh * 0.3);
      ctx.lineTo(x + dx * 0.045, py + m * 0.74);
      ctx.lineTo(x + dx * 0.2, py + m * 1.12);
      ctx.lineTo(x + dx * 0.3, py + m * 0.84);
      ctx.lineTo(R[0], R[1]);
      ctx.closePath();
      fill(ctx, snowSh);
    });
  });
}
// 전나무의 길 (beginPath 없이)
function pine0(ctx, x, y, h, w) {
  for (let k = 0; k < 4; k++) {
    const t0 = y - h + (h * k) / 5, hw = w * (0.34 + k * 0.22), bb = t0 + h * 0.4;
    ctx.moveTo(x, t0);
    ctx.quadraticCurveTo(x + hw * 0.3, t0 + h * 0.26, x + hw, bb);
    ctx.quadraticCurveTo(x, bb + h * 0.05, x - hw, bb);
    ctx.quadraticCurveTo(x - hw * 0.3, t0 + h * 0.26, x, t0);
  }
  ctx.rect(x - w * 0.09, y - h * 0.2, w * 0.18, h * 0.22);
}
// 전나무 그림자 (달빛 테)
function pine(ctx, x, y, h, w, body, light) {
  const p = () => {
    ctx.beginPath();
    pine0(ctx, x, y, h, w);
  };
  tone(ctx, p, body, light, w * 0.07, w * 0.06);
}
// 불 켜진 오두막. (x, y) = 바닥 가운데
function cabin(ctx, x, y, s, wall, roof, snow) {
  glow(ctx, x, y - 10 * s, 70 * s, '#ffd27a', 0.3);
  // 굴뚝 연기
  for (const [dx, dy, q, a] of [[15, -46, 5, 0.3], [19, -57, 7, 0.22], [26, -70, 9, 0.14]]) softSpot(ctx, x + dx * s, y + dy * s, q * s * 1.3, q * s, '#c8d0ff', a * 2);
  ctx.fillStyle = dim(wall, 0.1);
  ctx.fillRect(x + 11 * s, y - 42 * s, 7 * s, 14 * s);
  ctx.fillStyle = lin(ctx, x - 22 * s, 0, x + 22 * s, 0, [lit(wall, 0.1), wall, dim(wall, 0.14)]);
  ctx.fillRect(x - 21 * s, y - 24 * s, 42 * s, 25 * s);
  const rf = () => {
    ctx.beginPath();
    ctx.moveTo(x - 28 * s, y - 22 * s);
    ctx.lineTo(x - 3 * s, y - 45 * s);
    ctx.lineTo(x + 3 * s, y - 45 * s);
    ctx.lineTo(x + 28 * s, y - 22 * s);
    ctx.closePath();
  };
  tone(ctx, rf, roof, snow, 0, 9 * s);
  // 창문·문
  for (const wx of [-13, 7]) {
    glow(ctx, x + (wx + 3.5) * s, y - 12 * s, 15 * s, '#ffe08a', 0.5);
    rrect(ctx, x + wx * s, y - 17 * s, 8 * s, 9 * s, 1.5 * s);
    fill(ctx, lin(ctx, 0, y - 17 * s, 0, y - 8 * s, ['#fff6c0', '#ffc84a']));
  }
  rrect(ctx, x - 3.5 * s, y - 14 * s, 7 * s, 15 * s, 2 * s);
  fill(ctx, dim(wall, 0.3));
}
// 눈사람. (x, y) = 바닥 가운데
function snowman(ctx, x, y, s, snow, shade) {
  softSpot(ctx, x + 3 * s, y, 15 * s, 4 * s, shade, 0.6);
  for (const [cy, r] of [[-9.5, 10.5], [-25, 7.4]]) {
    const p = () => circle(ctx, x, y + cy * s, r * s);
    tone(ctx, p, lin(ctx, x - r * s, 0, x + r * s, 0, [snow, mix(snow, shade, 0.55)]), '#ffffff', 1.4 * s, 1.4 * s);
  }
  rrect(ctx, x - 7 * s, y - 20.5 * s, 14 * s, 4.2 * s, 2 * s);
  fill(ctx, '#ff6a8a');
  rrect(ctx, x + 2.5 * s, y - 19 * s, 4 * s, 9 * s, 1.6 * s);
  fill(ctx, '#ff6a8a');
  ctx.fillStyle = '#2a2a6a';
  for (const dx of [-2.6, 2.6]) {
    circle(ctx, x + dx * s, y - 26.5 * s, 1.1 * s);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x, y - 24.6 * s);
  ctx.lineTo(x + 6.5 * s, y - 23.4 * s);
  ctx.lineTo(x, y - 22.4 * s);
  ctx.closePath();
  fill(ctx, '#ffa04a');
}
// 오로라: 물결선 f 위로 솟는 빛 장막
function aurora(ctx, f, x0, x1, h, cA, cB, a, seed) {
  const r = rand(seed), p1 = r() * 6, p2 = r() * 6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let x = x0; x < x1; x += 8) {
    const y = f(x), hh = h * (0.6 + 0.4 * Math.sin(x * 0.05 + p1) * Math.sin(x * 0.017 + p2)), al = a * (0.55 + 0.45 * Math.sin(x * 0.033 + p2)) * Math.min(1, (x - x0) / 60, (x1 - x) / 60);
    ctx.fillStyle = lin(ctx, 0, y - hh, 0, y + 8, [[0, rgba(cB, 0)], [0.45, rgba(cB, al * 0.45)], [0.85, rgba(cA, al)], [1, rgba(cA, 0)]]);
    ctx.fillRect(x, y - hh, 8, hh + 8);
  }
  ctx.restore();
}

// ---------- 풍경 ----------
// 하늘 그라데이션에서 높이 y의 색 (멀리 있는 것을 그 색에 섞어 흐리게 한다)
function skyAt(c, y) {
  const t = Math.max(0, Math.min(0.999, (y - TOP) / (BOT - TOP))) * (c.length - 1), k = Math.floor(t);
  return mix(c[k], c[k + 1], t - k);
}
// A = { st: 위 칸(레벨 이름) 아래 끝, hy: 먼 지평선, y1·y2: 아래 띠의 언덕 두 겹 (긴 폰이면 내려감) }
const SCENES = {
  // 푸른 하늘: 햇살 + 뭉게구름 + 열기구 + 떠 있는 풀섬 + 구름바다
  sky(ctx, c, { st }) {
    const b = BOT;
    glow(ctx, 40, TOP, 400, '#fffbe0', 0.55);
    rays(ctx, 30, TOP - 70, '#ffffff', 0.24, 'skyray', 7, 1.25, Math.PI / 2 - 0.45);
    // 멀리 옅은 새털구름과 작은 구름
    const r = rand('cirrus');
    for (let k = 0; k < 8; k++) softSpot(ctx, r.range(-40, W + 40), r.range(st + 190, 820), r.range(150, 300), r.range(5, 11), '#ffffff', 0.2);
    const ct = '#f2faff', cs = mix(c[1], '#ffffff', 0.42);
    for (const [x, y, w, hz] of [[26, 372, 120, 0.5], [522, 476, 140, 0.56], [6, 548, 90, 0.64], [548, 306, 100, 0.6]]) {
      const k = skyAt(c, y);
      cumulus(ctx, x, y, w, 'far' + x, mix(ct, k, hz), mix(cs, k, hz), mix('#ffffff', k, hz * 0.8), 0.22, 0.3);
    }
    // 위 띠: 뭉게구름 · 열기구 · 새
    cumulus(ctx, 92, st + 98, 250, 'c1', ct, cs);
    cumulus(ctx, 470, st + 148, 215, 'c2', ct, cs);
    balloon(ctx, 492, Math.min(st + 62, 122), 23, '#ff6a7c', '#fff2d2', c[1], 0.08);
    bird(ctx, 262, st + 44, 7, rgba('#ffffff', 0.9));
    bird(ctx, 286, st + 56, 5, rgba('#ffffff', 0.8));
    bird(ctx, 240, st + 60, 4.4, rgba('#ffffff', 0.7));
    // 떠 있는 섬 (멀리 · 가운데)
    isle(ctx, 40, 612, 0.55, c[2], 0.42);
    balloon(ctx, 76, 520, 10, '#ffc84a', '#fff2d2', c[2], 0.4);
    isle(ctx, 500, 748, 0.8, c[2], 0.22, { fall: true });
    // 구름바다 (아래) + 가까운 섬
    cloudBank(ctx, b - 192, 'sea0', mix(c[2], '#ffffff', 0.5), mix(c[2], '#ffffff', 0.14), mix(c[2], '#ffffff', 0.78), 40);
    isle(ctx, 86, b - 136, 0.9, c[2], 0.05, { fall: true, house: true });
    balloon(ctx, 452, b - 156, 12, '#b48aff', '#fff2d2', c[2], 0.25);
    cloudBank(ctx, b - 90, 'sea1', mix(c[1], '#ffffff', 0.66), mix(c[2], '#ffffff', 0.3), '#ffffff', 48);
    cloudBank(ctx, b - 36, 'sea2', mix(c[0], '#ffffff', 0.7), mix(c[1], '#ffffff', 0.36), '#ffffff', 56);
  },
  // 초록 숲: 햇살 드는 먼 숲 + 꽃 핀 풀밭
  forest(ctx, c, { st, hy, y1, y2 }) {
    glow(ctx, 70, TOP + 10, 460, '#fffde0', 0.8);
    // 먼 산 → 숲 두 줄 (빛줄기는 앞줄 나무 뒤로 떨어진다)
    land(ctx, wave(hy - 62, 30, 'fm0', 0.9), lin(ctx, 0, hy - 100, 0, hy + 20, [mix(c[0], '#86d8a8', 0.5), mix(c[0], c[1], 0.3)]), rgba('#ffffff', 0.45), 3, 200);
    mist(ctx, hy - 30, 30, '#f8ffd8', 0.4);
    treeRow(ctx, hy - 14, 0.68, mix(c[0], c[1], 0.7), mix(c[0], '#ffffff', 0.5), mix(c[0], c[1], 0.85), 'f1', 0.6);
    mist(ctx, hy - 10, 30, '#f4ffd0', 0.3);
    rays(ctx, 20, TOP - 90, '#ffffe0', 0.3, 'forestray', 7, 1.0, Math.PI / 2 - 0.5);
    softSpot(ctx, 270, hy - 4, 170, 56, '#f6ffd0', 0.3); // 가운데는 옅은 안개 (클래식 점수 글자 뒤)
    treeRow(ctx, hy + 32, 1.05, mix(c[1], c[2], 0.75), mix(c[0], '#ffffa8', 0.4), mix(c[1], c[2], 0.55), 'f2', 0.45, true);
    // 판 뒤: 겹겹이 내려오는 언덕
    land(ctx, wave(hy + 150, 16, 'fh0'), lin(ctx, 0, hy + 130, 0, hy + 400, [mix(c[1], c[2], 0.3), mix(c[1], c[2], 0.75)]), rgba('#e8ffb0', 0.4), 4, 480);
    land(ctx, wave(520, 18, 'fh1'), lin(ctx, 0, 500, 0, 760, [mix(c[1], c[2], 0.6), c[2]]), rgba('#e0ffa0', 0.36), 4, 260);
    land(ctx, wave(700, 14, 'fh2'), lin(ctx, 0, 690, 0, 900, [mix(c[1], c[2], 0.82), mix(c[2], c[3], 0.3)]), rgba('#dcff9c', 0.36), 4, 420);
    // 아래 띠: 풀밭 두 겹
    const m1 = wave(y1, 8, 'fm1', 1.2), m2 = wave(y2, 10, 'fm2', 1.4);
    land(ctx, m1, lin(ctx, 0, y1 - 10, 0, y1 + 110, [mix(c[1], '#d4ff7a', 0.5), mix(c[1], c[2], 0.75)]), rgba('#f8ffc8', 0.9), 4, 140);
    const r = rand('meadow');
    for (let k = 0; k < 12; k++) {
      const x = r.range(10, W - 10);
      tuft(ctx, x, m1(x) + r.range(12, 30), 6, rgba('#eaffb0', 0.6));
    }
    const g1 = mix(c[2], '#5ad05a', 0.55), g1s = mix(c[2], c[3], 0.35);
    for (const [x, dy, w, sd] of [[132, 44, 78, 'b1'], [436, 46, 96, 'b2'], [300, 40, 54, 'b3']]) {
      const y = m1(x) + dy;
      softSpot(ctx, x + 4, y - 2, w * 0.56, w * 0.1, g1s, 0.5);
      bush(ctx, x, y, w, g1, g1s, '#e0ff98', sd);
      // 작은 꽃
      for (let k = 0; k < 4; k++) {
        circle(ctx, x + r.range(-0.32, 0.32) * w, y - r.range(0.14, 0.4) * w, 2.3);
        fill(ctx, k % 2 ? '#ffffff' : '#ffb0cc');
      }
    }
    land(ctx, m2, lin(ctx, 0, y2 - 12, 0, BOT, [mix(c[2], '#8fe04a', 0.5), mix(c[2], c[3], 0.75)]), rgba('#eaffa8', 0.9), 4);
    // 풀·꽃·버섯
    for (let k = 0; k < 44; k++) {
      const x = r.range(0, W), y = m2(x) + r.range(10, BOT - y2), s = 6 + r() * 5;
      tuft(ctx, x, y, s, rgba('#c8f48a', 0.42));
    }
    const stem = mix(c[3], '#1f7a3a', 0.4);
    const F = [[20, 10, 5.4, 0], [50, 24, 4.6, 1], [72, 58, 5.6, 2], [134, 18, 4.8, 2], [164, 30, 5.6, 0], [214, 12, 4.4, 1], [262, 24, 5.2, 3], [304, 10, 4.4, 0], [352, 22, 5, 2], [386, 34, 5.6, 1], [468, 12, 4.8, 0], [500, 26, 5.6, 3], [526, 60, 5.2, 0], [12, 80, 5.6, 3], [504, 92, 5.4, 1], [38, 104, 5, 0]];
    for (const [x, dy, s, kind] of F) {
      const y = m2(x) + dy;
      if (kind === 0) flower(ctx, x, y, s, '#ffffff', '#ffd84a', stem);
      else if (kind === 1) tulip(ctx, x, y, s * 1.1, '#ff7a9a', stem);
      else if (kind === 2) flower(ctx, x, y, s, '#fff2a0', '#ff9a3a', stem);
      else flower(ctx, x, y, s, '#d8b4ff', '#fff2a0', stem);
    }
    mushroom(ctx, 96, m2(96) + 36, 11, '#ff6a6a');
    mushroom(ctx, 114, m2(114) + 40, 7, '#ff8a5a');
    mushroom(ctx, 428, m2(428) + 38, 9, '#ff6a6a');
    // 빛 알갱이
    for (let k = 0; k < 12; k++) glow(ctx, r.range(10, W - 10), r.range(y1 - 14, BOT - 30), r.range(3, 7), '#fbffc0', 0.7);
    for (let k = 0; k < 8; k++) glow(ctx, r.range(10, W - 10), r.range(st, hy + 60), r.range(3, 7), '#fbffc0', 0.6);
  },
  // 노을 사막: 지는 해 + 바위산 + 모래 언덕 + 선인장
  sunset(ctx, c, { hy, y1, y2 }) {
    const sx = 132, sy = hy - 32;
    glow(ctx, sx, sy, 420, '#fff6c0', 0.7);
    // 가로로 긴 노을 구름
    const band = (x, y, w, h, col, a) => softSpot(ctx, x, y, w, h, col, a);
    band(390, hy - 96, 210, 9, '#fff6d8', 0.8);
    band(470, hy - 70, 150, 7, '#ffd0b0', 0.75);
    band(20, hy - 108, 130, 7, '#fff6d8', 0.65);
    band(300, hy - 50, 120, 5, '#fff0c8', 0.5);
    // 해
    glow(ctx, sx, sy, 150, '#ffb060', 0.5);
    glow(ctx, sx, sy, 96, '#fffbe0', 0.9);
    circle(ctx, sx, sy, 50);
    fill(ctx, lin(ctx, 0, sy - 50, 0, sy + 50, ['#fffff4', '#fff2a8', '#ffc468']));
    circle(ctx, sx, sy, 50);
    stroke(ctx, rgba('#fffbe0', 0.7), 2);
    band(sx + 28, sy + 14, 86, 5, '#ff9a7a', 0.85);
    band(sx - 38, sy + 30, 70, 4.5, '#ff9a7a', 0.8);
    bird(ctx, 232, hy - 76, 5.5, rgba(mix(c[2], c[3], 0.6), 0.75));
    bird(ctx, 252, hy - 88, 4.2, rgba(mix(c[2], c[3], 0.6), 0.65));
    bird(ctx, 214, hy - 92, 3.6, rgba(mix(c[2], c[3], 0.6), 0.55));
    // 먼 바위산 (안개) → 가까운 바위산
    const far = mix(c[1], c[2], 0.42), mid = mix(c[2], c[3], 0.3), rim = '#ffe6b0';
    mesa(ctx, 300, hy + 2, 120, 40, mix(far, c[1], 0.35), rgba(rim, 0.7), BUTTE);
    mesa(ctx, 218, hy + 2, 70, 26, mix(far, c[1], 0.35), rgba(rim, 0.7));
    mesa(ctx, 32, hy + 6, 150, 70, far, rgba(rim, 0.85));
    mesa(ctx, 398, hy + 6, 80, 58, far, rgba(rim, 0.85), BUTTE);
    land(ctx, wave(hy + 4, 4, 'sd0'), lin(ctx, 0, hy, 0, hy + 220, [mix(far, c[1], 0.25), mix(c[1], c[2], 0.75)]), rgba(rim, 0.7), 3, 140);
    mesa(ctx, 486, hy + 30, 200, 112, mid, rgba('#ffd49a', 0.95));
    mesa(ctx, 6, hy + 34, 90, 62, mid, rgba('#ffd49a', 0.95), BUTTE);
    // 판 뒤: 겹겹이 모래 언덕
    land(ctx, wave(hy + 44, 9, 'sd1'), lin(ctx, 0, hy + 30, 0, hy + 300, [mix(c[1], c[2], 0.5), mix(c[1], c[2], 0.95)]), rgba('#ffe0a8', 0.6), 4, 520);
    land(ctx, wave(430, 20, 'sd2'), lin(ctx, 0, 410, 0, 700, [mix(c[1], c[2], 0.85), mix(c[2], c[3], 0.3)]), rgba('#ffd8a0', 0.45), 5, 300);
    land(ctx, wave(640, 22, 'sd3'), lin(ctx, 0, 620, 0, 900, [mix(c[2], c[3], 0.12), mix(c[2], c[3], 0.5)]), rgba('#ffc890', 0.45), 5, 480);
    // 아래 띠: 모래 언덕 두 겹 + 낙타 행렬 + 선인장
    const d1 = wave(y1 + 16, 8, 'sd4', 1.1), d2 = wave(y2 + 10, 12, 'sd5', 1.3);
    const sil = mix(c[3], '#6a2a7a', 0.5);
    for (const [x, s] of [[286, 0.7], [320, 0.78], [356, 0.7]]) camel(ctx, x, d1(x) + 2, s, sil);
    land(ctx, d1, lin(ctx, 0, y1 + 4, 0, y1 + 120, [mix(c[1], c[2], 0.62), mix(c[2], c[3], 0.5)]), rgba('#ffe8b4', 0.95), 5, 140);
    ripples(ctx, d1, [[14, 0, 0.42], [24, 0.2, 0.7], [16, 0.62, 1]], rgba('#ffd8a8', 0.3));
    const cc = mix(c[2], c[3], 0.72), cr = '#ffbe8a';
    cactus(ctx, 470, d1(470) + 34, 0.52, cc, rgba(cr, 0.9), '#ffd24a');
    pear(ctx, 148, d1(148) + 36, 0.9, cc, rgba(cr, 0.9), '#ff8ab0');
    barrel(ctx, 232, d1(232) + 34, 0.8, cc, rgba(cr, 0.9), '#ffd24a');
    land(ctx, d2, lin(ctx, 0, y2 - 6, 0, BOT, [mix(c[2], c[3], 0.26), mix(c[2], c[3], 0.85)]), rgba('#ffc890', 0.95), 5);
    ripples(ctx, d2, [[16, 0.1, 0.5], [28, 0.3, 0.9], [44, 0, 0.6], [58, 0.4, 1]], rgba('#ffb48a', 0.26));
    const near = dim(mix(c[2], c[3], 0.8), 0.12);
    cactus(ctx, 30, BOT + 6, 1.05, near, rgba('#ffb07a', 0.9), '#ffd24a');
    cactus(ctx, 512, BOT + 8, 0.82, near, rgba('#ffb07a', 0.9), '#ff8ab0');
    for (const [x, dy] of [[110, 22], [330, 18], [430, 30], [70, 46], [262, 40]]) tuft(ctx, x, d2(x) + dy, 7, rgba('#ffc890', 0.75), 1.6);
    // 돌멩이
    const rock = mix(c[2], c[3], 0.55);
    for (const [x, dy, w] of [[392, 26, 12], [408, 30, 7], [196, 30, 9]]) {
      softSpot(ctx, x + 3, d2(x) + dy + w * 0.45, w * 1.3, w * 0.35, near, 0.5);
      const p = () => ellipse(ctx, x, d2(x) + dy, w, w * 0.62);
      tone(ctx, p, lin(ctx, 0, d2(x) + dy - w * 0.6, 0, d2(x) + dy + w * 0.6, [rock, near]), rgba('#ffd0a0', 0.95), 1.5, 2);
    }
  },
  // 사탕 가게: 솜사탕 구름 + 아이스크림 산 + 크림 언덕 + 막대사탕·젤리
  candy(ctx, c, { st, hy, y1, y2 }) {
    glow(ctx, 60, TOP + 10, 420, '#ffffff', 0.6);
    cumulus(ctx, 172, st + 46, 150, 'k1', '#ffffff', '#ffb8dc', '#ffffff', 0.42);
    cumulus(ctx, 452, st + 54, 150, 'k2', '#ffffff', '#c4d0ff', '#ffffff', 0.42);
    cumulus(ctx, 296, st + 34, 90, 'k3', '#fffaf4', '#ffd8b4', '#ffffff', 0.42);
    // 먼 아이스크림 산
    const hz = c[1];
    scoop(ctx, 214, hy + 30, 86, 52, mix('#ffe9a8', hz, 0.5), mix('#ffffff', hz, 0.25), 's0');
    scoop(ctx, 336, hy + 34, 78, 46, mix('#c8b8ff', hz, 0.5), mix('#ffffff', hz, 0.25), 's1');
    mist(ctx, hy + 10, 30, '#ffffff', 0.35);
    scoop(ctx, 70, hy + 46, 112, 92, mix('#ff9cc4', hz, 0.2), '#fff8fb', 's2', { c: '#ff4a6a', stem: '#c84a6a' });
    scoop(ctx, 472, hy + 48, 124, 84, mix('#8fe6d0', hz, 0.28), '#fff8fb', 's3');
    for (const [x, R, col] of [[168, 10, '#ff8ab8'], [204, 12, '#8ab4ff'], [338, 8, '#ffd07a'], [374, 11, '#8fe0b0']]) lolly(ctx, x, hy - 8 - R, R, col, R * 3.2, hz, 0.3);
    // 판 뒤: 크림 언덕
    land(ctx, wave(hy + 40, 8, 'kh0'), lin(ctx, 0, hy + 30, 0, hy + 300, [mix(c[1], '#ffffff', 0.45), c[1]]), '#ffffff', 5, 520);
    land(ctx, wave(430, 18, 'kh1'), lin(ctx, 0, 410, 0, 700, [mix(c[1], '#ffffff', 0.2), mix(c[1], c[2], 0.6)]), rgba('#ffffff', 0.8), 5, 320);
    land(ctx, wave(650, 18, 'kh2'), lin(ctx, 0, 630, 0, 900, [mix(c[1], c[2], 0.5), c[2]]), rgba('#ffffff', 0.7), 5, 480);
    // 아래 띠: 크림 얹은 언덕 + 막대사탕 · 지팡이 사탕 · 젤리
    const k1 = wave(y1, 8, 'kh3', 1.1), k2 = wave(y2 + 6, 10, 'kh4', 1.3);
    land(ctx, k1, lin(ctx, 0, y1, 0, y1 + 120, [mix(c[1], c[2], 0.45), mix(c[2], c[3], 0.3)]), null, 4, 140);
    icing(ctx, k1, -30, W + 30, 8, 'ic1', lin(ctx, 0, y1 - 12, 0, y1 + 30, ['#ffffff', '#ffe4f2']), '#ffffff', [5, 16]);
    lolly(ctx, 500, y1 + 15, 21, '#8ab4ff', 60, c[2], 0.04);
    lolly(ctx, 152, y1 + 18, 14, '#ffd07a', 40, c[2], 0.08);
    gumdrop(ctx, 244, k1(244) + 44, 40, 28, '#8fe6c8', 'g1');
    gumdrop(ctx, 284, k1(284) + 48, 30, 21, '#ffe27a', 'g2');
    gumdrop(ctx, 394, k1(394) + 46, 34, 24, '#c4a8ff', 'g3');
    cane(ctx, 74, k2(74) + 16, 0.78, -0.2, '#ff5a8a');
    lolly(ctx, 34, y1 + 22, 22, '#ff7ab0', 70, c[2], 0);
    land(ctx, k2, lin(ctx, 0, y2, 0, BOT, [mix(c[2], c[3], 0.25), mix(c[2], c[3], 0.9)]), null);
    icing(ctx, k2, -30, W + 30, 9, 'ic2', lin(ctx, 0, y2 - 12, 0, y2 + 34, ['#ffffff', '#ffd8ec']), '#ffffff', [7, 22]);
    // 뿌린 설탕
    const r = rand('sprinkle');
    for (let k = 0; k < 40; k++) {
      const x = r.range(0, W);
      ctx.save();
      ctx.translate(x, k2(x) + r.range(40, BOT - y2));
      ctx.rotate(r() * 3.1);
      rrect(ctx, -5.5, -2, 11, 4, 2);
      fill(ctx, rgba(r.pick(['#ffffff', '#fff0a8', '#b8ecff', '#d8c8ff', '#b8f4d0']), 0.75));
      ctx.restore();
    }
    for (const [x, y, q] of [[168, st + 22, 7], [396, st + 96, 6], [520, st + 110, 5], [30, st + 118, 5], [206, y1 - 2, 5], [440, y1 + 2, 6]]) star4(ctx, x, y, q, '#ffffff', 0.9);
  },
  // 밤하늘: 달 + 별 + 은하수 + 오로라 + 눈산 + 불 켜진 오두막
  night(ctx, c, { st, hy, y1, y2 }) {
    // 은하수
    ctx.save();
    ctx.translate(300, TOP + 250);
    ctx.rotate(-0.5);
    ctx.scale(1, 0.24);
    glow(ctx, 0, 0, 520, '#8a7aff', 0.42);
    glow(ctx, 90, 20, 340, '#ff8ad8', 0.18);
    ctx.restore();
    const r = rand('stars');
    for (let k = 0; k < 150; k++) {
      const x = r.range(0, W), y = r.range(TOP, hy + 20), s = r() < 0.14 ? r.range(1.5, 2.3) : r.range(0.5, 1.3);
      circle(ctx, x, y, s);
      fill(ctx, rgba(r.pick(['#ffffff', '#d0dcff', '#ffe8c0']), r.range(0.35, 0.95)));
      if (s > 1.9) glow(ctx, x, y, s * 6, '#c8d4ff', 0.4);
    }
    for (const [x, dy, q] of [[196, 26, 7], [352, 58, 9], [508, 30, 6], [420, 96, 5], [36, 96, 5]]) {
      glow(ctx, x, st + dy, q * 2.4, '#c8d4ff', 0.45);
      star4(ctx, x, st + dy, q, '#ffffff', 0.95);
    }
    // 별똥별
    ctx.beginPath();
    ctx.moveTo(404, st + 14);
    ctx.lineTo(452, st + 34);
    stroke(ctx, lin(ctx, 404, st + 14, 452, st + 34, [rgba('#ffffff', 0), rgba('#ffffff', 0.9)]), 2);
    star4(ctx, 453, st + 34.5, 4.5, '#ffffff', 1);
    // 오로라
    aurora(ctx, (x) => hy - 36 - Math.sin(x * 0.011 + 0.6) * 20 - x * 0.03, 150, W + 30, 96, '#4affc0', '#8a6aff', 0.32, 'au1');
    aurora(ctx, (x) => hy - 16 + Math.sin(x * 0.014 + 2) * 12, 240, W + 30, 60, '#5ae0ff', '#c46aff', 0.16, 'au2');
    // 달
    const mx = 112, my = Math.min(st + 54, 122);
    glow(ctx, mx, my, 170, '#fff4c8', 0.36);
    glow(ctx, mx, my, 64, '#fffbe0', 0.5);
    circle(ctx, mx, my, 37);
    fill(ctx, rad(ctx, mx - 12, my - 14, 4, 58, ['#fffef4', '#fff0b8', '#f2cc80']));
    for (const [dx, dy, q] of [[12, -9, 7], [-9, 12, 9], [17, 15, 4.5], [-14, -12, 3.5]]) {
      circle(ctx, mx + dx, my + dy, q);
      fill(ctx, 'rgba(214,170,90,0.26)');
    }
    // 먼 눈산 두 겹
    peaks(ctx, hy + 6, 84, 62, 'p1', mix(c[0], '#7a7ae0', 0.5), c[1], '#eef0ff', '#aab4f4');
    mist(ctx, hy + 14, 26, '#8a8aff', 0.22);
    peaks(ctx, hy + 44, 70, 84, 'p2', mix(c[1], '#5a5ac8', 0.45), c[2], '#d4dcff', '#8e9ae4');
    // 판 뒤: 어두운 언덕
    land(ctx, wave(hy + 76, 10, 'nh0'), lin(ctx, 0, hy + 60, 0, hy + 320, [mix(c[1], '#4a4ab8', 0.3), c[2]]), rgba('#a8b4ff', 0.45), 3, 520);
    land(ctx, wave(460, 18, 'nh1'), lin(ctx, 0, 440, 0, 720, [mix(c[2], '#3a3aa0', 0.35), mix(c[2], c[3], 0.5)]), rgba('#96a4ff', 0.3), 4, 300);
    land(ctx, wave(660, 16, 'nh2'), lin(ctx, 0, 640, 0, 900, [mix(c[2], '#34349a', 0.3), mix(c[2], c[3], 0.7)]), rgba('#8e9cff', 0.3), 4, 480);
    // 아래 띠: 전나무 언덕 + 오두막
    const n1 = wave(y1 - 4, 8, 'nh3', 1.1), n2 = wave(y2 + 8, 10, 'nh4', 1.3);
    const t1 = mix(c[2], '#3838a0', 0.4), t2 = mix(c[3], '#26267a', 0.45), ml = '#a8b8ff';
    const q = rand('pines');
    const far = [];
    for (let x = -10; x < W + 20; x += q.range(15, 30)) far.push([x, q.range(16, 30)]);
    tone(ctx, () => {
      ctx.beginPath();
      for (const [x, h] of far) pine0(ctx, x, n1(x) + 5, h, h * 0.52);
    }, t1, rgba(ml, 0.7), 1.2, 1);
    land(ctx, n1, lin(ctx, 0, y1 - 12, 0, y1 + 120, [mix(c[1], '#5a5ad0', 0.4), mix(c[2], c[3], 0.4)]), rgba('#c8d2ff', 0.85), 4, 140);
    softSpot(ctx, 414, n2(414) + 2, 60, 12, '#ffd27a', 0.34);
    cabin(ctx, 414, n2(414) + 4, 0.92, '#6a4a7a', '#4a3a78', '#dfe6ff');
    pine(ctx, 366, n2(366) + 6, 40, 20, t2, rgba(ml, 0.75));
    pine(ctx, 462, n2(462) + 8, 48, 24, t2, rgba(ml, 0.75));
    pine(ctx, 484, n2(484) + 8, 30, 16, t2, rgba(ml, 0.75));
    pine(ctx, 118, n2(118) + 8, 44, 22, t2, rgba(ml, 0.75));
    pine(ctx, 142, n2(142) + 8, 30, 16, t2, rgba(ml, 0.75));
    snowman(ctx, 250, n2(250) + 5, 1, '#e4eaff', '#7a86d8');
    land(ctx, n2, lin(ctx, 0, y2 - 12, 0, BOT, [mix(c[2], '#4444b4', 0.45), dim(c[3], 0.1)]), rgba('#b4c0ff', 0.8), 4);
    for (const [x, h] of [[14, 104], [52, 70], [498, 84], [534, 112]]) pine(ctx, x, BOT + 10, h, h * 0.5, t2, rgba(ml, 0.75));
    // 반딧불
    for (let k = 0; k < 16; k++) {
      const x = q.range(10, W - 10), y = q.range(y1 - 6, BOT - 20), s = q.range(1.2, 2.2);
      glow(ctx, x, y, s * 6, '#ffe88a', 0.5);
      circle(ctx, x, y, s);
      fill(ctx, '#fffbd0');
    }
  },
};

// 배경 한 장을 화면 크기로 그려 놓는다. theme = data/themes.json의 테마 하나
export function backdrop(scene, theme) {
  const key = 'bd_' + theme.id;
  const w = W + M * 2, h = BOT - TOP + M * 2;
  canvasTex(scene, key, w, h, (ctx) => {
    ctx.translate(M, M - TOP);
    ctx.fillStyle = lin(ctx, 0, TOP, 0, BOT, theme.sky);
    ctx.fillRect(-M, TOP - M, w, h);
    const A = {
      st: TOP + 100,
      // 먼 지평선: 짧은 폰은 판 뒤에 숨고, 긴 폰은 레벨 이름과 목표 칸 사이 띠에 걸린다
      hy: TOP > -110 ? TOP + 215 : 105 + (TOP + 110) * 0.5,
      // 아래 띠(블록 받침 아래 ~ 부스터 줄 위)의 언덕 두 겹: 긴 폰이면 따라 내려간다
      y1: 858 + 0.45 * (BOT - H),
      y2: 886 + 0.62 * (BOT - H),
    };
    SCENES[theme.scene]?.(ctx, theme.sky, A);
    // 맨 위는 살짝 진하게: 레벨 이름과 하트·코인 글자가 또렷하게
    ctx.fillStyle = lin(ctx, 0, TOP - M, 0, TOP + 150, [rgba(mix(theme.edge, theme.sky[2], 0.7), 0.45), rgba(theme.sky[2], 0)]);
    ctx.fillRect(-M, TOP - M, w, 170);
  }, Math.min(ZOOM, 1.6));
  return scene.add.image(W / 2, H / 2, key).setDisplaySize(w, h);
}
