// 캔버스 붓: 그라데이션·곡선·반투명을 써서 '그림'처럼 칠할 때 쓰는 도우미.
// (kit.js / icons.js 의 도형 그리기보다 손이 많이 가지만 훨씬 부드럽게 나온다)
import { ZOOM } from '../view.js';

// 게임 단위(w × h) 크기의 그림을 화면 해상도로 칠해서 텍스처로 만든다
export function canvasTex(scene, key, w, h, fn, res = ZOOM) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res));
  const ctx = t.getContext();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn(ctx, w, h);
  t.refresh();
}

// 항상 같은 결과가 나오는 난수
export function rand(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashStr(String(seed));
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---- 색 ----
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export const lit = (c, t) => mix(c, '#ffffff', t);
// 그늘 색: 검정을 섞으면 탁해지므로(노랑 → 흙색) 색을 살리면서 어둡게 한다.
// 노랑·주황·빨강은 붉은 쪽으로, 초록·파랑·보라는 남보라 쪽으로 살짝 돌리고 더 진하게. 회색 계열은 그대로 어둡게.
const DIM = new Map();
export function dim(c, t) {
  const k = c + t;
  let v = DIM.get(k);
  if (!v) DIM.set(k, (v = deepen(c, t)));
  return v;
}
function deepen(c, t) {
  const [r, g, b] = hex(c).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.1) return mix(c, '#000000', t);
  let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  const aim = h < 75 ? 8 : h > 320 ? 340 : 245; // 그늘이 향하는 색
  const h2 = h + (aim - h) * (h < 75 ? 0.42 : 0.2) * t;
  const s2 = Math.min(1, (d / mx) * (1 + 0.45 * t)), v2 = mx * (1 - 0.88 * t);
  const f = (n) => {
    const q = (n + h2 / 60) % 6;
    return 255 * v2 * (1 - s2 * Math.max(0, Math.min(q, 4 - q, 1)));
  };
  return toHex(f(5), f(3), f(1));
}
export function rgba(c, a) {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
}

// ---- 모양 ----
export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
}
export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}
export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// 점들을 부드럽게 잇는 닫힌 곡선
export function smoothClosed(ctx, pts, begin = true) {
  const n = pts.length;
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (begin) ctx.beginPath();
  const s = m(pts[n - 1], pts[0]);
  ctx.moveTo(s[0], s[1]);
  for (let k = 0; k < n; k++) {
    const p = pts[k], q = m(p, pts[(k + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], q[0], q[1]);
  }
  ctx.closePath();
}
// 울퉁불퉁한 동그라미 (연못, 섬). 같은 seed면 같은 모양 → 크기만 바꿔 겹겹이 칠할 수 있다
export function blobPts(cx, cy, rx, ry, seed, amp = 0.12, n = 12) {
  const r = rand(seed);
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const f = 1 + (r() - 0.5) * 2 * amp;
    out.push([cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f]);
  }
  return out;
}
export function blob(ctx, cx, cy, rx, ry, seed, amp, n) {
  smoothClosed(ctx, blobPts(cx, cy, rx, ry, seed, amp, n));
}
export function scalePts(pts, cx, cy, s, dy = 0) {
  return pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s + dy]);
}

// ---- 칠하기 ----
export function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (stops.length - 1), c)));
  return g;
}
export function rad(ctx, x, y, r0, r1, stops, x1 = x, y1 = y) {
  const g = ctx.createRadialGradient(x, y, r0, x1, y1, r1);
  stops.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (stops.length - 1), c)));
  return g;
}
export function fill(ctx, style) {
  ctx.fillStyle = style;
  ctx.fill();
}
export function stroke(ctx, style, w) {
  ctx.strokeStyle = style;
  ctx.lineWidth = w;
  ctx.stroke();
}
// 부드러운 그림자/빛 얼룩
export function softSpot(ctx, x, y, rx, ry, color, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  circle(ctx, 0, 0, rx);
  fill(ctx, rad(ctx, 0, 0, 0, rx, [rgba(color, a), rgba(color, a * 0.6), rgba(color, 0)]));
  ctx.restore();
}
export function clipped(ctx, pathFn, fn) {
  ctx.save();
  pathFn();
  ctx.clip();
  fn();
  ctx.restore();
}
