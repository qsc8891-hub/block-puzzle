// 배경음악: 소리 파일 없이 악보(data/music.json)를 읽어서 브라우저가 직접 연주한다.
// 악기: 패드(뒤에 깔리는 화음), 베이스, 마림바(통통 튀는 화음), 멜로디(플루트·실로폰), 작은 드럼.
import { Save } from '../save.js';
import { audioCtx, out } from './sound.js';
import DATA from '../../data/music.json';

const SONGS = DATA.songs;
const SEMI = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const freqCache = {};
function freq(name) {
  if (freqCache[name]) return freqCache[name];
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  const n = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return (freqCache[name] = 440 * Math.pow(2, n / 12));
}

// 멜로디 한 줄("E5 - G5 . ...")을 [음, 길이(칸)] 목록으로
function parseBar(line) {
  const cells = line.trim().split(/\s+/);
  const notes = [];
  cells.forEach((c, i) => {
    if (c === '-' || c === '.') return;
    let len = 1;
    while (cells[i + len] === '-') len++;
    notes.push({ slot: i, note: c, len });
  });
  return notes;
}

let noiseBuf = null;
function noiseBuffer(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

// 소리 하나: 발진기(osc) → (필터) → 크기 모양(env) → 곡의 출력
function osc(a, dest, t, f, dur, { type = 'sine', vol = 0.1, attack = 0.01, release = 0.1, detune = 0, lp = 0, vib = 0, decay = 0 } = {}) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.detune.value = detune;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  if (decay) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.25), t + attack + decay);
  g.gain.setValueAtTime(decay ? vol * 0.25 : vol, t + Math.max(attack + decay, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  let last = o;
  if (lp) {
    const fl = a.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = lp;
    o.connect(fl);
    last = fl;
  }
  if (vib) {
    // 살짝 떨리는 소리 (플루트 느낌). 음 시작하고 조금 뒤부터
    const l = a.createOscillator();
    const lg = a.createGain();
    l.frequency.value = 5.2;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(vib, t + 0.25);
    l.connect(lg).connect(o.detune);
    l.start(t);
    l.stop(t + dur + release + 0.05);
  }
  last.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + release + 0.05);
}

function hit(a, dest, t, { vol, type, f0, f1, dur, q = 0.8 }) {
  const s = a.createBufferSource();
  s.buffer = noiseBuffer(a);
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// ---- 악기들 ----
const INST = {
  pad(a, d, t, notes, dur, v) {
    for (const n of notes) {
      const f = freq(n);
      osc(a, d, t, f, dur, { type: 'sawtooth', vol: 0.022 * v, attack: 0.35, release: 0.7, detune: -8, lp: 1100 });
      osc(a, d, t, f, dur, { type: 'sawtooth', vol: 0.022 * v, attack: 0.35, release: 0.7, detune: 8, lp: 1100 });
      osc(a, d, t, f / 2, dur, { type: 'triangle', vol: 0.02 * v, attack: 0.4, release: 0.7 });
    }
  },
  bass(a, d, t, note, dur, v) {
    const f = freq(note);
    osc(a, d, t, f, dur, { type: 'triangle', vol: 0.16 * v, attack: 0.008, decay: 0.18, release: 0.08 });
    osc(a, d, t, f * 2, dur * 0.5, { type: 'sine', vol: 0.05 * v, attack: 0.005, decay: 0.08, release: 0.05 });
  },
  marimba(a, d, t, note, v) {
    const f = freq(note) * 2;
    osc(a, d, t, f, 0.05, { vol: 0.05 * v, attack: 0.003, decay: 0.12, release: 0.18 });
    osc(a, d, t, f * 4, 0.02, { vol: 0.012 * v, attack: 0.002, decay: 0.03, release: 0.05 });
  },
  flute(a, d, t, note, dur, v) {
    const f = freq(note);
    osc(a, d, t, f, dur * 0.92, { vol: 0.07 * v, attack: 0.05, release: 0.18, vib: 9 });
    osc(a, d, t, f * 2, dur * 0.92, { type: 'triangle', vol: 0.012 * v, attack: 0.06, release: 0.15, vib: 9 });
  },
  pluck(a, d, t, note, dur, v) {
    const f = freq(note);
    osc(a, d, t, f, Math.min(dur, 0.12), { type: 'triangle', vol: 0.09 * v, attack: 0.004, decay: 0.12, release: 0.22 });
    osc(a, d, t, f * 2, 0.04, { vol: 0.035 * v, attack: 0.003, decay: 0.06, release: 0.12 });
    osc(a, d, t, f * 4.01, 0.02, { vol: 0.01 * v, attack: 0.002, decay: 0.03, release: 0.05 });
  },
  kick(a, d, t, v) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.32 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(d);
    o.start(t);
    o.stop(t + 0.25);
  },
  snare(a, d, t, v) {
    hit(a, d, t, { vol: 0.09 * v, type: 'bandpass', f0: 2200, f1: 900, dur: 0.13, q: 0.9 });
    osc(a, d, t, 210, 0.02, { type: 'triangle', vol: 0.05 * v, attack: 0.002, decay: 0.05, release: 0.04 });
  },
  hat(a, d, t, v) {
    hit(a, d, t, { vol: 0.035 * v, type: 'highpass', f0: 7500, f1: 9000, dur: 0.045 });
  },
};

class Player {
  constructor() {
    this.cur = null;
    this.timer = null;
  }

  play(id) {
    if (!SONGS[id]) return;
    if (this.cur === id && this.timer) return;
    this.stop(0.6);
    this.cur = id;
    this.song = SONGS[id];
    this.bars = this.song.melody.map(parseBar);
    this.step = 0;
    this.next = 0;
    this.bus = null;
    this.timer = setInterval(() => this.tick(), 30);
  }

  // 지금 곡을 천천히 줄이며 멈춤
  stop(fade = 0.5) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.cur = null;
    const a = audioCtx();
    if (this.bus && a) {
      const b = this.bus;
      b.gain.cancelScheduledValues(a.currentTime);
      b.gain.setValueAtTime(b.gain.value, a.currentTime);
      b.gain.linearRampToValueAtTime(0.0001, a.currentTime + fade);
      setTimeout(() => b.disconnect(), (fade + 1.5) * 1000);
    }
    this.bus = null;
  }

  // 설정에서 켜고 끔
  refresh(id) {
    if (!Save.data.music) this.stop(0.3);
    else if (id) this.play(id);
  }

  tick() {
    if (document.hidden) return; // 다른 앱으로 나가 있는 동안엔 쉼
    const a = audioCtx();
    if (!a || !Save.data.music) return;
    if (a.state !== 'running') {
      this.next = 0; // 소리 장치가 잠든 동안엔 기다림 (깨면 그때부터)
      return;
    }
    if (!this.bus) {
      this.bus = a.createGain();
      this.bus.gain.setValueAtTime(0.0001, a.currentTime);
      this.bus.gain.linearRampToValueAtTime(this.song.volume, a.currentTime + 1.2);
      out(a, this.bus, 0.35);
    }
    if (!this.next || this.next < a.currentTime - 0.3) this.next = a.currentTime + 0.08;
    const slotDur = 60 / this.song.bpm / 2;
    while (this.next < a.currentTime + 0.25) {
      this.schedule(a, this.step, this.next, slotDur);
      this.next += slotDur;
      this.step++;
    }
  }

  schedule(a, step, t, sd) {
    const s = this.song, d = this.bus, P = s.parts;
    const nb = s.chords.length;
    const bar = Math.floor(step / 8) % nb;
    const slot = step % 8;
    const chord = s.chords[bar];
    const sw = slot % 2 ? sd * 0.08 : 0; // 살짝 튀는 박자
    const T = t + sw;
    if (slot === 0 && P.pad) INST.pad(a, d, t, chord, sd * 8, P.pad);
    if (P.bass && s.bassSlots.includes(slot)) {
      const root = s.bass[bar];
      const isFifth = slot === 6 && s.bassSlots.length <= 3;
      const note = isFifth ? chord[Math.min(2, chord.length - 1)].replace(/\d/, (n) => String(Number(n) - 2)) : root;
      INST.bass(a, d, T, note, sd * 1.6, P.bass);
    }
    if (P.arp && s.arpSlots.includes(slot)) INST.marimba(a, d, T, chord[s.arp[slot] % chord.length], P.arp);
    if (P.lead) {
      for (const n of this.bars[bar]) if (n.slot === slot) INST[s.lead](a, d, T, n.note, n.len * sd, P.lead);
    }
    if (P.drums) {
      if (s.drums.kick.includes(slot)) INST.kick(a, d, T, P.drums);
      if (s.drums.snare.includes(slot)) INST.snare(a, d, T, P.drums);
      if (s.drums.hat.includes(slot)) INST.hat(a, d, T, P.drums * (slot % 4 === 3 ? 1 : 0.7));
    }
  }
}

export const Music = new Player();
