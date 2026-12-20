// 효과음: 소리 파일 없이 브라우저가 직접 만든다 (Web Audio). 나중에 진짜 소리 파일로 바꿔도 된다.
// 모든 소리가 '울림(잔향) → 소리 크기 맞춤(컴프레서) → 스피커'를 거쳐서 한 공간에서 나는 것처럼 들린다.
import { Save } from '../save.js';

let ctx = null;
let noiseBuf = null;
let master = null; // 마른 소리
let wet = null; // 울림으로 보내는 소리
let hold = false; // holdSound: 광고 보는 동안 멈춤

function makeImpulse(a, sec = 1.4) {
  const len = Math.floor(a.sampleRate * sec);
  const buf = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

// 소리 장치 (효과음·배경음악이 같이 씀). 처음 부를 때 만든다
export function audioCtx() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    const rev = ctx.createConvolver();
    rev.buffer = makeImpulse(ctx);
    const rg = ctx.createGain();
    rg.gain.value = 0.32;
    rev.connect(rg).connect(master);
    wet = rev;
  }
  // 화면이 뒤로 가 있으면 깨우지 않는다 (배경음악 시계가 계속 불러도 소리가 다시 나면 안 됨)
  // 아이폰은 전화가 오면 'interrupted'(끊김) 상태가 되므로 'running'이 아니면 다 깨운다
  if (ctx.state !== 'running' && !document.hidden && !hold) ctx.resume().catch(() => {});
  return ctx;
}

// 효과음용: 소리를 꺼 두면 아무것도 안 함
function ac() {
  if (!Save.data.sound) return null;
  return audioCtx();
}

// 브라우저는 화면을 한 번 눌러야 소리가 난다 → 첫 터치 때 소리 장치를 깨운다
if (typeof window !== 'undefined') {
  const wake = () => {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) audioCtx();
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake);
  // 다른 앱으로 나가면 소리 멈춤, 돌아오면 다시
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (ctx.state !== 'running' && !hold) ctx.resume().catch(() => {});
  });
}

// 광고를 보는 동안 등: 게임 소리·배경음악을 통째로 멈춤 (앱 화면이 안 숨겨져도)
export function holdSound(on) {
  hold = on;
  if (!ctx) return;
  if (on) ctx.suspend().catch(() => {});
  else if (!document.hidden) ctx.resume().catch(() => {});
}

// 출력 연결: 마른 소리 + (선택) 울림. 배경음악도 이걸로 내보낸다
export function out(a, node, send = 0) {
  node.connect(master);
  if (send > 0) {
    const s = a.createGain();
    s.gain.value = send;
    node.connect(s).connect(wet);
  }
}

// 음 하나. slide: 끝 음까지 미끄러짐(Hz), lp: 소리를 부드럽게 깎는 필터
function tone(freq, dur, { type = 'sine', vol = 0.15, slide = 0, delay = 0, attack = 0.004, send = 0.15, lp = 0, detune = 0 } = {}) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.detune.value = detune;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(25, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let last = o;
  if (lp) {
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f);
    last = f;
  }
  last.connect(g);
  out(a, g, send);
  o.start(t);
  o.stop(t + dur + 0.03);
}

// 종소리 (맑은 '띵'): 기본음 + 배음 두 개
function bell(freq, dur = 0.5, vol = 0.1, delay = 0, send = 0.45) {
  tone(freq, dur, { vol, delay, send, attack: 0.002 });
  tone(freq * 2.01, dur * 0.6, { vol: vol * 0.35, delay, send, attack: 0.002 });
  tone(freq * 3.98, dur * 0.3, { vol: vol * 0.12, delay, send, attack: 0.002 });
}

// 바람·부서짐 소리. type: lowpass(퍽)·bandpass(쉭)·highpass(치익), f0 → f1로 필터가 움직임
function noise(dur, { vol = 0.2, delay = 0, type = 'lowpass', f0 = 1200, f1 = 120, q = 0.8, send = 0.1, attack = 0.002 } = {}) {
  const a = ac();
  if (!a) return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 1, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + delay;
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.9 + Math.random() * 0.2;
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g);
  out(a, g, send);
  s.start(t, Math.random() * 0.3);
  s.stop(t + dur + 0.02);
}

const jit = (f, p = 0.04) => f * (1 + (Math.random() * 2 - 1) * p);

// 밝은 5음 음계 (도레미솔라) — 아무 순서로 쳐도 예쁘게 들림
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093, 2349.3, 2637, 3136, 3520];

let lastPop = 0;

export const Sound = {
  unlock() {
    ac();
  },
  // 블록 집기: 뽁
  pick() {
    tone(jit(520), 0.08, { vol: 0.09, slide: 380, send: 0.05 });
    noise(0.025, { vol: 0.05, type: 'highpass', f0: 3000, f1: 5000 });
  },
  // 블록 놓기: 통! (젤리를 판에 놓는 느낌)
  place() {
    const f = jit(250, 0.05);
    tone(f, 0.14, { vol: 0.34, slide: -160, send: 0.08 });
    tone(f * 2, 0.07, { type: 'triangle', vol: 0.08, slide: -260, send: 0.05 });
    noise(0.05, { vol: 0.12, type: 'bandpass', f0: 2400, f1: 900, q: 1.2 });
    tone(jit(1900), 0.04, { vol: 0.025, send: 0.1 });
  },
  invalid() {
    tone(220, 0.09, { type: 'square', vol: 0.05, slide: -30, lp: 900, send: 0.05 });
    tone(175, 0.12, { type: 'square', vol: 0.05, slide: -30, lp: 900, delay: 0.09, send: 0.05 });
  },
  // 블록 하나가 터질 때 (k번째): 띠링띠링 올라가는 구슬 소리
  pop(k = 0) {
    const a = ac();
    if (!a) return;
    if (a.currentTime - lastPop < 0.028) return; // 너무 겹치면 생략
    lastPop = a.currentTime;
    const f = PENTA[Math.min(PENTA.length - 1, 3 + Math.floor(k / 2))];
    tone(f, 0.1, { vol: 0.045, send: 0.3, attack: 0.001 });
    noise(0.04, { vol: 0.035, type: 'highpass', f0: 5000, f1: 7000 });
  },
  // 줄 지우기: 쉬익(바람) + 반짝 화음 + (여러 줄이면) 쿵
  clear(lines, streak) {
    const base = Math.min(6, Math.max(0, streak - 1));
    noise(0.32, { vol: 0.1 + lines * 0.03, type: 'bandpass', f0: 500, f1: 6000, q: 0.7, send: 0.2, attack: 0.03 });
    const n = Math.min(6, lines + 2);
    for (let i = 0; i < n; i++) bell(PENTA[Math.min(PENTA.length - 1, base + i * 2)], 0.45, 0.085, i * 0.045);
    tone(PENTA[base] / 2, 0.35, { type: 'triangle', vol: 0.12, send: 0.2 });
    if (lines >= 2) {
      tone(120, 0.45, { vol: 0.35, slide: -80, send: 0.15 });
      noise(0.3, { vol: 0.16, f0: 900, f1: 60 });
    }
    if (lines >= 3 || streak >= 4) for (let i = 0; i < 10; i++) bell(PENTA[8 + Math.floor(Math.random() * 7)], 0.25, 0.03, 0.2 + i * 0.035, 0.6);
  },
  // 칭찬 글자 나올 때: 쭈욱 올라가서 화음
  praise(level = 2) {
    tone(300, 0.32, { type: 'sawtooth', vol: 0.05, slide: 900 + level * 200, lp: 2600, send: 0.3, attack: 0.02 });
    const top = Math.min(PENTA.length - 5, 4 + level);
    [0, 2, 4].forEach((d, i) => bell(PENTA[top + d], 0.8, 0.07, 0.28 + i * 0.02, 0.6));
  },
  gem() {
    bell(1760, 0.5, 0.09, 0, 0.5);
    bell(2637, 0.6, 0.07, 0.06, 0.6);
    noise(0.15, { vol: 0.04, type: 'highpass', f0: 6000, f1: 9000, delay: 0.04, send: 0.4 });
  },
  // 나무상자 부서짐: 빠각
  wood() {
    noise(0.09, { vol: 0.32, type: 'bandpass', f0: 1600, f1: 700, q: 1.4 });
    noise(0.07, { vol: 0.2, type: 'bandpass', f0: 2600, f1: 1200, q: 2, delay: 0.035 });
    tone(jit(160), 0.14, { vol: 0.22, slide: -90, send: 0.05 });
  },
  // 얼음 금 감: 짱 (짧고 높은 유리 소리)
  iceCrack() {
    bell(jit(2349), 0.18, 0.06, 0, 0.3);
    noise(0.06, { vol: 0.18, type: 'highpass', f0: 4000, f1: 2500 });
    tone(jit(900), 0.06, { type: 'triangle', vol: 0.06, slide: -300 });
  },
  // 얼음 깨짐: 쨍그랑
  iceBreak() {
    noise(0.2, { vol: 0.26, type: 'highpass', f0: 6000, f1: 2000, send: 0.2 });
    for (let i = 0; i < 4; i++) bell(PENTA[9 + Math.floor(Math.random() * 6)], 0.25, 0.045, i * 0.03, 0.4);
    tone(jit(420), 0.1, { vol: 0.12, slide: -200 });
  },
  // 덩굴 걷힘: 사각
  vine() {
    noise(0.12, { vol: 0.2, type: 'bandpass', f0: 3000, f1: 1500, q: 1.2 });
    tone(jit(330), 0.08, { type: 'triangle', vol: 0.08, slide: 120 });
  },
  // 덩굴이 번짐: 스르륵 (낮게)
  grow() {
    noise(0.28, { vol: 0.12, type: 'bandpass', f0: 400, f1: 1200, q: 2, attack: 0.05 });
    tone(140, 0.25, { type: 'triangle', vol: 0.1, slide: 60 });
  },
  // 시한폭탄 숫자가 작을 때: 똑딱
  tick() {
    tone(1500, 0.03, { type: 'square', vol: 0.05, lp: 3000 });
    tone(1100, 0.03, { type: 'square', vol: 0.04, lp: 3000, delay: 0.12 });
  },
  // 폭탄·망치: 콰광
  bomb() {
    noise(0.75, { vol: 0.5, f0: 3500, f1: 60, send: 0.25 });
    tone(150, 0.6, { vol: 0.5, slide: -120, send: 0.2 });
    tone(75, 0.7, { type: 'triangle', vol: 0.25, slide: -40 });
    for (let i = 0; i < 6; i++) noise(0.05, { vol: 0.1, type: 'bandpass', f0: 2000 + Math.random() * 3000, f1: 800, q: 2, delay: 0.08 + Math.random() * 0.3 });
  },
  // 로켓 날아감: 슈웅
  rocket() {
    noise(0.4, { vol: 0.16, type: 'bandpass', f0: 600, f1: 5000, q: 1.5, send: 0.3, attack: 0.03 });
    tone(320, 0.35, { type: 'sawtooth', vol: 0.05, slide: 1300, lp: 3000, send: 0.2 });
  },
  coin(i = 0) {
    const up = Math.min(i, 8) * 0.03;
    bell(1318.5 * (1 + up), 0.12, 0.07, 0, 0.2);
    bell(1975.5 * (1 + up), 0.35, 0.08, 0.06, 0.4);
  },
  // 이김: 빠밤빠밤~ + 반짝이 + 쿵
  win() {
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    arp.forEach((f, i) => {
      tone(f, 0.25, { type: 'triangle', vol: 0.12, delay: i * 0.075, send: 0.3 });
      bell(f * 2, 0.3, 0.03, i * 0.075);
    });
    const t = arp.length * 0.075 + 0.05;
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 1.2, { type: 'triangle', vol: 0.09, delay: t, attack: 0.02, send: 0.5 }));
    [261.63, 130.81].forEach((f) => tone(f, 1.2, { vol: 0.14, delay: t, attack: 0.02, send: 0.3 }));
    tone(110, 0.5, { vol: 0.3, slide: -60, delay: t });
    for (let i = 0; i < 14; i++) bell(PENTA[6 + Math.floor(Math.random() * 9)], 0.3, 0.03, t + 0.05 + i * 0.05, 0.6);
  },
  lose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, 0.38, { type: 'triangle', vol: 0.11, delay: i * 0.16, lp: 1800, send: 0.35 }));
    tone(130.81, 0.9, { vol: 0.12, delay: 0.5, send: 0.3 });
  },
  // 버튼: 뽕
  button() {
    tone(jit(620), 0.07, { vol: 0.1, slide: 500, send: 0.08 });
  },
};

export function buzz(ms = 10) {
  if (Save.data.vibrate && navigator.vibrate) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* 진동 없는 기기 */
    }
  }
}
