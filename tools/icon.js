// 앱 아이콘·시작 화면을 게임과 같은 그리기 코드로 만든다 (그림 파일 없이). 개발 서버에서 /tools/icon.html
//  모양: 하늘색 바탕 + 남색 판 위에 반짝이는 블록 네 개(빨강·노랑·초록·파랑)가 2×2로, 가운데 보석
import { paintBlock, paintGem, BLOCK_HEX } from '../src/ui/icons.js';
import { rrect, fill, lin, rad, stroke, circle } from '../src/ui/paint.js';

const RES = 'android/app/src/main/res/';

function sky(ctx, w, h) {
  ctx.fillStyle = lin(ctx, 0, 0, 0, h, ['#7adcff', '#3a8cf0', '#2a62d0']);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rad(ctx, w * 0.5, h * 0.3, 0, Math.max(w, h) * 0.6, ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']);
  ctx.fillRect(0, 0, w, h);
}

// 블록 무리: 가운데 (cx, cy), 한 변 s
function mark(ctx, cx, cy, s) {
  const b = s * 0.47, gap = s * 0.06;
  const x0 = cx - b - gap / 2, y0 = cy - b - gap / 2;
  // 판
  rrect(ctx, cx - s * 0.56, cy - s * 0.54, s * 1.12, s * 1.14, s * 0.2);
  fill(ctx, 'rgba(10,30,90,0.35)');
  rrect(ctx, cx - s * 0.56, cy - s * 0.58, s * 1.12, s * 1.12, s * 0.2);
  fill(ctx, lin(ctx, 0, cy - s * 0.58, 0, cy + s * 0.54, ['#2c56bf', '#1d3e94']));
  rrect(ctx, cx - s * 0.56, cy - s * 0.58, s * 1.12, s * 1.12, s * 0.2);
  stroke(ctx, 'rgba(255,255,255,0.85)', s * 0.035);
  const cols = [1, 3, 4, 6];
  cols.forEach((c, k) => paintBlock(ctx, x0 + (k % 2) * (b + gap), y0 + Math.floor(k / 2) * (b + gap) - s * 0.02, b, BLOCK_HEX[c]));
  const g = s * 0.42;
  paintGem(ctx, cx - g / 2, cy - g / 2 - s * 0.03, g);
}

function make(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  return c;
}

const full = (w, h) => (ctx) => {
  sky(ctx, w, h);
  mark(ctx, w / 2, h / 2, w * 0.62);
};
// 둥근 아이콘(옛 폰): 동그라미 안만
const round = (s) => (ctx) => {
  circle(ctx, s / 2, s / 2, s / 2);
  ctx.save();
  ctx.clip();
  sky(ctx, s, s);
  mark(ctx, s / 2, s / 2, s * 0.6);
  ctx.restore();
};
// 적응형 아이콘 앞 그림: 가운데 66%만 늘 보임 → 무리를 그 안에
const fore = (s) => (ctx) => mark(ctx, s / 2, s / 2, s * 0.44);
// 시작 화면: 하늘색 바탕 가운데에 무리
const splash = (w, h) => (ctx) => {
  sky(ctx, w, h);
  mark(ctx, w / 2, h / 2, Math.min(w, h) * 0.34);
};

const files = [];
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  const s = 48 * k, f = 108 * k;
  files.push([`${RES}mipmap-${d}/ic_launcher.png`, make(s, s, full(s, s))]);
  files.push([`${RES}mipmap-${d}/ic_launcher_round.png`, make(s, s, round(s))]);
  files.push([`${RES}mipmap-${d}/ic_launcher_foreground.png`, make(f, f, fore(f))]);
}
const port = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
for (const [d, [w, h]] of Object.entries(port)) {
  files.push([`${RES}drawable-port-${d}/splash.png`, make(w, h, splash(w, h))]);
  files.push([`${RES}drawable-land-${d}/splash.png`, make(h, w, splash(h, w))]);
}
files.push([`${RES}drawable/splash.png`, make(480, 320, splash(480, 320))]);
files.push(['docs/store/icon_512.png', make(512, 512, full(512, 512))]);

const out = document.getElementById('out');
// 보기: 큰 아이콘·둥근·앞 그림(하늘색 위)·시작 화면
for (const c of [files.find((f) => f[0].includes('xxxhdpi/ic_launcher.png'))[1], files.find((f) => f[0].includes('xxxhdpi/ic_launcher_round'))[1], make(432, 432, (ctx) => { sky(ctx, 432, 432); fore(432)(ctx); }), files.find((f) => f[0].includes('port-hdpi'))[1]]) out.appendChild(c);

document.getElementById('save').onclick = async () => {
  const msg = document.getElementById('msg');
  let n = 0;
  for (const [file, c] of files) {
    const r = await fetch('/__save-png', { method: 'POST', body: JSON.stringify({ file, data: c.toDataURL('image/png') }) });
    if (!r.ok) return (msg.textContent = '실패: ' + (await r.text()));
    n++;
  }
  msg.textContent = `${n}개 저장했어요`;
};
window.__files = files.length;
