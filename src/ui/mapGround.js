// 지도 바닥 관리: 화면 근처 조각만 또렷하게 가지고 있는다.
//  - 칠하는 일은 뒤에서(mapWorker.js) 한다 → 스크롤이 안 끊긴다.
//  - 아주 빨리 밀어서 아직 못 칠한 곳은 흐린 조각(작은 그림)을 먼저 보여 준다.
//  - 뒤에서 칠하기가 안 되는 기기에서는 예전처럼 그 자리에서 칠한다.
import Phaser from 'phaser';
import { ZOOM } from '../view.js';
import { CH, X0, X1 } from './mapWorld.js';

const POOL = 8; // 또렷한 조각 수 (화면에 최대 4 + 위아래 2씩)
const AHEAD = 2;
const LOW = 0.3; // 흐린 조각의 선명도

let worker; // 게임 내내 하나만 쓴다 (null = 못 쓰는 기기)
let gen = 0, live = null;
function getWorker() {
  if (worker !== undefined) return worker;
  worker = null;
  try {
    if (typeof OffscreenCanvas === 'undefined' || !OffscreenCanvas.prototype.transferToImageBitmap) return worker;
    if (!new OffscreenCanvas(1, 1).getContext('2d')) return worker;
    worker = new Worker(new URL('./mapWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => (live && data.gen === live.gen ? live.arrived(data) : data.bmp?.close());
    worker.onerror = () => {
      worker = null;
      if (live) live.busy = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

export class MapGround {
  constructor(scene, layer, world) {
    this.scene = scene;
    this.world = world;
    this.gl = scene.game.renderer.type === Phaser.WEBGL ? scene.game.renderer : null;
    this.res = Math.min(ZOOM, 2);
    this.last = Math.floor((world.bottom - world.top) / CH);
    this.busy = null; // 지금 칠하고 있는 것
    this.gen = ++gen;
    live = this;
    // 뒤에서 칠하기는 WebGL일 때만 (그림을 바로 그래픽 칩에 올린다)
    if (this.gl) getWorker()?.postMessage({ gen, init: { count: world.count, cleared: world.cleared, chestEvery: world.chestEvery } });

    const slot = (key, res) => {
      const im = scene.add.image(X0, 0, this.texture(key, res)).setOrigin(0, 0).setDisplaySize(X1 - X0, CH + 2).setVisible(false);
      layer.add(im);
      return { im, res, idx: null };
    };
    this.lows = this.gl && worker ? Array.from({ length: this.last + 1 }, (_, i) => slot('maplo' + i, LOW)) : [];
    this.pool = Array.from({ length: POOL }, (_, k) => slot('mapch' + k, this.res));

    // 앱이 뒤로 갔다 와서 그래픽 칩의 그림이 지워지면 다시 칠한다
    const redo = () => {
      for (const s of [...this.pool, ...this.lows]) (s.idx = null), s.im.setVisible(false);
    };
    this.gl?.on('restorewebgl', redo);
    scene.events.once('shutdown', () => {
      this.gl?.off('restorewebgl', redo);
      if (live === this) live = null;
    });
  }

  texture(key, res) {
    const T = this.scene.textures, w = Math.ceil((X1 - X0) * res), h = Math.ceil((CH + 2) * res);
    if (T.exists(key)) return key;
    if (!this.gl) T.createCanvas(key, w, h);
    else {
      const g = this.gl.gl;
      T.addGLTexture(key, this.gl.createTexture2D(0, g.LINEAR, g.LINEAR, g.CLAMP_TO_EDGE, g.CLAMP_TO_EDGE, g.RGBA, null, w, h, true, true, false));
    }
    return key;
  }

  // 그림(캔버스나 비트맵)을 조각에 올리고 보이게 한다
  put(s, i, src) {
    const t = s.im.texture.source[0].glTexture;
    t.update(src, src.width, src.height, false, t.wrapS, t.wrapT, t.minFilter, t.magFilter, t.format);
    t.pixels = null; // 원본은 안 들고 있는다 (메모리)
    this.place(s, i);
  }
  place(s, i) {
    s.idx = i;
    s.im.setPosition(X0, this.world.top + i * CH);
  }

  // 그 자리에서 바로 칠하기 (지도를 처음 열 때, 또는 뒤에서 못 칠하는 기기)
  paintNow(s, i) {
    if (!this.gl) {
      const tex = s.im.texture;
      this.world.paintTo(tex.getContext(), i, s.res);
      tex.refresh();
      return this.place(s, i);
    }
    const cv = (this.scratch ||= Object.assign(document.createElement('canvas'), { width: s.im.texture.source[0].width, height: s.im.texture.source[0].height }));
    this.world.paintTo(cv.getContext('2d'), i, s.res);
    this.put(s, i, cv);
  }

  arrived({ i, low, bmp, fail }) {
    this.busy = null;
    if (fail) {
      worker = null;
      return;
    }
    if (low) this.put(this.lows[i], i, bmp);
    else if (!this.pool.some((s) => s.idx === i)) {
      const s = this.free();
      if (s) this.put(s, i, bmp);
    }
    bmp.close();
  }

  // 빈 조각, 없으면 화면에서 가장 먼 조각
  free() {
    const empty = this.pool.find((s) => s.idx === null);
    if (empty) return empty;
    const far = (s) => Math.max(this.i0 - s.idx, s.idx - this.i1);
    const s = this.pool.reduce((a, b) => (far(b) > far(a) ? b : a));
    return far(s) > AHEAD ? s : null;
  }

  // 매 장면: 보이는 조각만 켜고, 모자란 것을 하나씩 칠한다 (vt~vb = 화면에 보이는 세로 범위)
  update(vt, vb) {
    const { world: w, last } = this;
    const lim = (i) => Math.max(0, Math.min(last, i));
    const i0 = (this.i0 = lim(Math.floor((vt - w.top) / CH))), i1 = (this.i1 = lim(Math.floor((vb - w.top) / CH)));
    const has = (i) => this.pool.some((s) => s.idx === i);
    const first = !this.opened;
    this.opened = true;

    // 칠할 순서: 보이는 것 → 바로 위아래 → 흐린 조각(가까운 것부터) → 조금 더 위아래
    const want = [];
    for (let i = i0; i <= i1; i++) {
      if (has(i)) continue;
      // 처음 열 때, 또는 흐린 조각도 없을 때는 바로 칠한다 (빈 바닥이 보이면 안 되니까)
      if (first || !worker || !this.gl || this.lows[i]?.idx == null) {
        const s = this.free();
        if (s) this.paintNow(s, i);
      } else want.push(i);
    }
    const near = (d) => [i0 - d, i1 + d].filter((i) => i >= 0 && i <= last && !has(i));
    if (worker && this.gl) {
      if (!this.busy) {
        let job = [...want, ...near(1)].map((i) => ({ i, low: false }))[0];
        if (!job) {
          let best = null;
          for (let i = 0; i <= last; i++) {
            const d = Math.max(i0 - i, i - i1);
            if (this.lows[i] && this.lows[i].idx === null && (best === null || d < best.d)) best = { i, d };
          }
          if (best) job = { i: best.i, low: true };
          else if (near(2).length) job = { i: near(2)[0], low: false };
        }
        if (job) {
          this.busy = job;
          worker.postMessage({ gen: this.gen, res: job.low ? LOW : this.res, ...job });
        }
      }
    } else if (!first && near(1).length) {
      const s = this.free();
      if (s) this.paintNow(s, near(1)[0]);
    }

    for (const s of this.pool) s.im.setVisible(s.idx !== null && s.idx >= i0 && s.idx <= i1);
    this.lows.forEach((s, i) => s.im.setVisible(s.idx !== null && i >= i0 && i <= i1 && !has(i)));
  }
}
