// 지도 세계: 땅·길·개울·연못·바다·섬·사막·설산의 배치를 정하고, 바닥을 캔버스에 칠한다.
// 바닥은 아주 길어서 한 장으로 못 만든다 → 세로 CH씩 잘라서, 화면 근처 조각만 칠한다 (mapGround.js가 관리).
// 같은 seed를 쓰므로 몇 번을 다시 칠해도 똑같이 나온다.
import { rand, rgba, circle, ellipse, rrect, smoothClosed, blobPts, scalePts, lin, rad, fill, stroke, softSpot, clipped } from './paint.js';

export const X0 = -12;
export const X1 = 552;
export const CH = 480;
export const ROAD_R = 22;
// 레벨 버튼 자리 (화면과 mapWorker.js가 같이 쓴다)
export const GAP = 108;
export const BASE_Y = 760;
export const nodeY = (id) => BASE_Y - (id - 1) * GAP;
export const nodeX = (id) => 270 + Math.sin(id * 0.85) * 150;

// y 순서로 정렬해 두고 범위만 빠르게 꺼내는 목록
class YList {
  constructor(items, margin) {
    this.items = items.sort((a, b) => a.y - b.y);
    this.m = margin;
  }
  *range(y0, y1) {
    const it = this.items, lo = y0 - this.m;
    let a = 0, b = it.length;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (it[mid].y < lo) a = mid + 1;
      else b = mid;
    }
    for (let i = a; i < it.length && it[i].y <= y1 + this.m; i++) yield it[i];
  }
}

// 겹침 확인용 칸 나누기
class Grid {
  constructor(cell = 48) {
    this.c = cell;
    this.m = new Map();
  }
  add(o) {
    const k = `${Math.floor(o.x / this.c)},${Math.floor(o.y / this.c)}`;
    if (!this.m.has(k)) this.m.set(k, []);
    this.m.get(k).push(o);
  }
  hit(x, y, r, k = 1) {
    const span = Math.ceil((r + 70) / this.c);
    const cx = Math.floor(x / this.c), cy = Math.floor(y / this.c);
    for (let i = -span; i <= span; i++) {
      for (let j = -span; j <= span; j++) {
        const list = this.m.get(`${cx + i},${cy + j}`);
        if (!list) continue;
        for (const o of list) if ((o.x - x) ** 2 + (o.y - y) ** 2 < ((o.r + r) * k) ** 2) return true;
      }
    }
    return false;
  }
}

export class MapWorld {
  constructor({ count, cleared, chestEvery, seaFrom = 21, desertFrom = 41, snowFrom = 61, riverAt = 10 }) {
    const baseY = BASE_Y;
    Object.assign(this, { count, baseY, cleared, chestEvery, seaFrom, desertFrom, snowFrom, riverAt });
    this.nodes = Array.from({ length: count }, (_, i) => ({ id: i + 1, x: nodeX(i + 1), y: nodeY(i + 1) }));
    this.top = Math.floor(nodeY(count) - 1000);
    this.bottom = baseY + 520;
    this.fogY = nodeY(count) - 90;
    this.hasSea = count >= seaFrom;
    this.seaLine = this.hasSea ? (nodeY(seaFrom - 1) + nodeY(seaFrom)) / 2 - 6 : -1e9;
    // 바다 위쪽 끝 = 사막 바닷가
    this.hasDesert = count >= desertFrom;
    this.desertLine = this.hasDesert ? (nodeY(desertFrom - 1) + nodeY(desertFrom)) / 2 + 4 : -1e9;
    this.seaTopY = this.hasDesert ? this.desertLine + 40 : this.fogY;
    // 사막 위쪽 = 눈꽃 설산
    this.hasSnow = count >= snowFrom;
    this.snowLine = this.hasSnow ? (nodeY(snowFrom - 1) + nodeY(snowFrom)) / 2 + 4 : -1e9;
    this.buildRoad();
    this.buildRiver();
    this.buildIslands();
    this.buildLandmarks();
    this.buildPonds();
    this.buildDecor();
    this.buildGroundBits();
  }

  // ---------- 모양 ----------

  shoreY(x) {
    return this.seaLine + 13 * Math.sin(x * 0.014 + 0.6) + 7 * Math.sin(x * 0.037 + 2);
  }
  grassY(x) {
    return this.shoreY(x) + 30 + 5 * Math.sin(x * 0.09);
  }
  duneY(x) {
    return this.desertLine + 14 * Math.sin(x * 0.012 + 1.3) + 6 * Math.sin(x * 0.041);
  }
  snowY(x) {
    return this.snowLine + 16 * Math.sin(x * 0.011 + 0.4) + 7 * Math.sin(x * 0.05 + 1.1);
  }
  region(x, y) {
    if (this.hasSnow && y < this.snowY(x)) return 'snow';
    if (this.hasDesert && y < this.duneY(x)) return 'desert';
    if (!this.hasSea) return 'land';
    if (y < this.shoreY(x) - 4) return 'sea';
    if (y < this.grassY(x)) return 'beach';
    return 'land';
  }
  inIsland(x, y, k = 1) {
    return this.islands.some((is) => ((x - is.x) / (is.rx * k)) ** 2 + ((y - is.y) / (is.ry * k)) ** 2 < 1);
  }
  isOpenSea(x, y) {
    return this.region(x, y) === 'sea' && y > this.fogY && !this.inIsland(x, y, 1.6) && this.roadDist(x, y) > 60;
  }
  isMeadow(x, y) {
    return this.region(x, y) === 'land' && !this.nearRiver(x, y, 30) && !this.ponds.some((p) => Math.hypot(p.x - x, p.y - y) < p.rx + 20);
  }
  nearRiver(x, y, pad) {
    return this.river && Math.abs(y - this.river.y(x)) < this.river.hw + pad;
  }

  // ---------- 길 ----------

  buildRoad() {
    const N = this.nodes, n = N.length;
    this.house = { x: N[0].x > 270 ? N[0].x - 208 : N[0].x + 208, y: this.baseY + 128 };
    const ctrl = [[this.house.x + (N[0].x > this.house.x ? 34 : -34), this.house.y - 8], ...N.map((p) => [p.x, p.y])];
    ctrl.push([N[n - 1].x + (N[n - 1].x > 270 ? -60 : 60), N[n - 1].y - 170]);
    const dense = [];
    for (let i = 0; i < ctrl.length - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
      for (let s = 0; s < 24; s++) {
        const t = s / 24, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    dense.push(ctrl[ctrl.length - 1]);
    // 6씩 같은 간격으로 다시 찍기
    const out = [{ x: dense[0][0], y: dense[0][1] }];
    let need = 6;
    for (let i = 1; i < dense.length; i++) {
      let [ax, ay] = dense[i - 1];
      const [bx, by] = dense[i];
      let seg = Math.hypot(bx - ax, by - ay);
      while (seg >= need) {
        const t = need / seg;
        ax += (bx - ax) * t;
        ay += (by - ay) * t;
        out.push({ x: ax, y: ay });
        seg -= need;
        need = 6;
      }
      need -= seg;
    }
    out.forEach((p, i) => {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
      p.a = Math.atan2(b.y - a.y, b.x - a.x);
    });
    this.road = out;
    this.roadBands = new Map();
    out.forEach((p) => {
      const k = Math.floor(p.y / 50);
      if (!this.roadBands.has(k)) this.roadBands.set(k, []);
      this.roadBands.get(k).push(p);
    });
    this.nodeIdx = N.map((nd) => {
      let best = 0, bd = Infinity;
      out.forEach((p, i) => {
        const d = (p.x - nd.x) ** 2 + (p.y - nd.y) ** 2;
        if (d < bd) (bd = d), (best = i);
      });
      return best;
    });
  }

  roadDist(x, y, cap = 220) {
    let best = cap * cap;
    for (let k = Math.floor((y - cap) / 50); k <= Math.floor((y + cap) / 50); k++) {
      const list = this.roadBands.get(k);
      if (!list) continue;
      for (const p of list) {
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < best) best = d;
      }
    }
    return Math.sqrt(best);
  }

  // ---------- 개울 + 다리 ----------

  buildRiver() {
    this.river = null;
    if (this.count < this.riverAt + 1) return;
    const a = this.nodes[this.riverAt - 1], b = this.nodes[this.riverAt];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const s = (b.x - a.x) * (b.y - a.y) > 0 ? -1 : 1;
    this.river = { hw: 17, y: (x) => my + s * 100 * Math.tanh((x - mx) / 100) + 5 * Math.sin(x * 0.035) };
    const i0 = this.nodeIdx[this.riverAt - 1], i1 = this.nodeIdx[this.riverAt];
    this.bridge = [];
    for (let i = i0; i <= i1; i++) {
      const p = this.road[i];
      if (Math.abs(p.y - this.river.y(p.x)) < this.river.hw + 13) this.bridge.push(i);
    }
  }

  // ---------- 바다 섬 ----------

  buildIslands() {
    this.islands = [];
    if (!this.hasSea) return;
    for (const nd of this.nodes) {
      if (nd.id < this.seaFrom || (this.hasDesert && nd.id >= this.desertFrom)) continue;
      this.islands.push({ x: nd.x, y: nd.y + 6, rx: 64, ry: 50, seed: nd.id * 31 });
    }
  }

  // ---------- 큰 건물 (집, 우물, 풍차, 등대, 표지판, 가로등) ----------

  buildLandmarks() {
    const N = this.nodes;
    const L = (this.landmarks = []);
    const B = (this.blockers = new Grid());
    for (const nd of N) B.add({ x: nd.x, y: nd.y, r: 48 });
    for (const nd of N) {
      if (nd.id % this.chestEvery) continue;
      const side = nd.x > 270 ? -1 : 1;
      B.add({ x: nd.x + side * 74, y: nd.y - 4, r: 34 });
    }
    const far = (x, y, d) => this.roadDist(x, y) > d;
    const put = (key, x, y, s, blocks, extra = {}) => {
      L.push({ key, x, y, s, ...extra });
      for (const [dx, dy, r] of blocks) B.add({ x: x + dx, y: y + dy, r });
    };
    // 집 + 울타리
    put('house', this.house.x, this.house.y, 1, [[0, -50, 84], [0, -10, 70]]);
    const hs = this.house.x < 270 ? -1 : 1;
    put('fence', this.house.x + hs * 118, this.house.y + 4, 0.9, [[0, -20, 30]]);
    put('flowersPink', this.house.x + hs * 100, this.house.y + 22, 0.9, [[0, -14, 18]]);
    // 표지판 (지역 이름)
    this.signs = [];
    const s1 = { x: N[0].x > 270 ? 124 : 416, y: N[0].y - 80 };
    this.signs.push({ ...s1, label: 1 });
    B.add({ x: s1.x - 60, y: s1.y - 50, r: 50 });
    B.add({ x: s1.x + 60, y: s1.y - 50, r: 50 });
    if (this.hasSea && N[this.seaFrom - 2]) {
      const n20 = N[this.seaFrom - 2];
      const sx = n20.x > 270 ? 132 : 408;
      const sy = this.grassY(sx) + 20;
      this.signs.push({ x: sx, y: sy, label: 2 });
      B.add({ x: sx - 60, y: sy - 50, r: 50 });
      B.add({ x: sx + 60, y: sy - 50, r: 50 });
    }
    if (this.hasDesert && N[this.desertFrom - 2]) {
      const n40 = N[this.desertFrom - 2];
      const sx = n40.x > 270 ? 112 : 428;
      const sy = this.duneY(sx) - 14;
      this.signs.push({ x: sx, y: sy, label: 3 });
      B.add({ x: sx - 60, y: sy - 50, r: 50 });
      B.add({ x: sx + 60, y: sy - 50, r: 50 });
    }
    if (this.hasSnow && N[this.snowFrom - 2]) {
      const n60 = N[this.snowFrom - 2];
      const sx = n60.x > 270 ? 112 : 428;
      const sy = this.snowY(sx) - 14;
      this.signs.push({ x: sx, y: sy, label: 4 });
      B.add({ x: sx - 60, y: sy - 50, r: 50 });
      B.add({ x: sx + 60, y: sy - 50, r: 50 });
    }
    // 우물 (6레벨 근처), 풍차 (13레벨 근처), 등대 (28레벨 근처)
    const opp = (nd) => (nd.x > 270 ? 118 : 422);
    if (N[5]) {
      const x = opp(N[5]), y = N[5].y + 62;
      if (far(x, y, 80)) put('well', x, y, 0.9, [[0, -44, 52]]);
    }
    if (N[12]) {
      const x = opp(N[12]), y = N[12].y + 72;
      if (far(x, y, 90)) put('mill', x, y, 0.95, [[0, -70, 70], [0, -150, 80]], { blades: true });
    }
    if (N[27] && this.hasSea) {
      const x = N[27].x > 270 ? 106 : 434, y = N[27].y + 56;
      this.islands.push({ x, y: y - 4, rx: 70, ry: 40, seed: 777, rocks: true });
      put('lighthouse', x, y, 0.9, [[0, -60, 70], [0, -140, 50]], { glow: [0, -192] });
    }
    // 사막: 피라미드 (47레벨 근처), 오아시스 (54레벨 근처)
    this.oasis = null;
    if (this.hasDesert && N[46]) {
      const x = N[46].x > 270 ? 116 : 424, y = N[46].y + 70;
      if (far(x, y, 110)) put('pyramid', x, y, 0.85, [[0, -50, 112], [0, -100, 60], [0, 0, 96]]);
    }
    if (this.hasDesert && N[53]) {
      const x = N[53].x > 270 ? 110 : 430, y = N[53].y + 40;
      if (far(x, y, 100)) {
        this.oasis = { x, y, rx: 66, ry: 38, seed: 4242 };
        B.add({ x, y, r: 72 });
        put('palm', x - 58, y - 14, 0.78, [[0, -60, 30]], { sway: true });
        put('palm', x + 52, y - 22, 0.7, [[0, -60, 30]], { sway: true, flip: true });
        put('palm', x + 20, y + 40, 0.82, [[0, -60, 30]], { sway: true });
      }
    }
    // 설산: 이글루 (66레벨 근처), 눈사람 (73레벨 근처)
    if (this.hasSnow && N[65]) {
      const x = N[65].x > 270 ? 112 : 428, y = N[65].y + 66;
      if (far(x, y, 100)) put('igloo', x, y, 0.85, [[0, -50, 98], [0, 0, 84]]);
    }
    if (this.hasSnow && N[72]) {
      const x = N[72].x > 270 ? 120 : 420, y = N[72].y + 56;
      if (far(x, y, 60)) put('snowman', x, y, 0.95, [[0, -50, 40]]);
    }
    // 가로등: 길이 꺾이는 바깥쪽 (숲 레벨만)
    for (const nd of N) {
      if (nd.id >= this.seaFrom || nd.id % this.chestEvery === 0 || Math.abs(nd.x - 270) < 110) continue;
      const side = nd.x > 270 ? 1 : -1;
      const x = nd.x + side * 64, y = nd.y + 8;
      if (far(x, y - 20, ROAD_R + 10) && !this.nearRiver(x, y, 20)) put('lamp', x, y, 0.85, [[0, -30, 22]]);
    }
    // 장식 섬 + 배
    const r = rand('sea-extra');
    if (this.hasSea) {
      for (let t = 0, made = 0; t < 400 && made < 3; t++) {
        const x = r.range(40, 500), y = r.range(this.seaTopY + 80, this.seaLine - 140);
        if (!far(x, y, 140) || B.hit(x, y, 60) || this.inIsland(x, y, 2.6)) continue;
        this.islands.push({ x, y, rx: r.range(40, 52), ry: r.range(28, 36), seed: 900 + t, grass: true });
        B.add({ x, y: y - 20, r: 64 });
        put(r() < 0.6 ? 'palm' : 'bush', x + r.range(-10, 10), y + 4, r.range(0.75, 0.9), []);
        made++;
      }
      for (let t = 0, made = 0; t < 400 && made < 2; t++) {
        const x = r.range(50, 490), y = r.range(this.seaTopY + 120, this.seaLine - 120);
        if (!far(x, y, 130) || B.hit(x, y, 60) || this.inIsland(x, y, 2)) continue;
        put('boat', x, y, 0.9, [[0, -40, 56]], { bob: true });
        made++;
      }
      // 바다 식구들: 부표·나룻배·돌고래·고래 꼬리 (배·섬 자리는 그대로 두려고 주사위를 따로 굴린다)
      const q = rand('sea-life');
      const SEA = [['buoy', 3, 0.85, 26, 100], ['rowboat', 2, 0.9, 44, 110], ['dolphin', 3, 0.88, 46, 120], ['whaleTail', 1, 0.9, 50, 170]];
      for (const [key, n, sc, rr, away] of SEA) {
        for (let t = 0, made = 0; t < 500 && made < n; t++) {
          const x = q.range(46, 494), y = q.range(this.seaTopY + 100, this.seaLine - 110);
          if (!far(x, y, away) || B.hit(x, y, rr + 14) || this.inIsland(x, y, 2.2)) continue;
          put(key, x, y, sc, [[0, -rr * 0.5, rr]], { bob: true, flip: key === 'dolphin' ? x > 270 : q() < 0.5 });
          made++;
        }
      }
      // 장식 섬 하나에 파라솔
      const isle = this.islands.filter((i) => i.grass)[1];
      if (isle) put('parasol', isle.x + (isle.x > 270 ? -30 : 30), isle.y + 12, 0.62, []);
    }
    // 숲: 천막 + 모닥불 (17레벨 근처), 사막: 천막 (57레벨 근처), 설산: 펭귄 (이글루 옆, 77레벨 근처)
    const camp = (nd, dy, fire) => {
      if (!nd) return;
      const x = nd.x > 270 ? 104 : 436, y = nd.y + dy, d = x > 270 ? -1 : 1;
      if (!far(x, y, 96) || B.hit(x, y - 30, 50)) return;
      put('tent', x, y, 0.88, [[0, -34, 54]], { flip: x > 270 });
      if (fire) put('campfire', x + d * 62, y + 14, 0.78, [[0, -16, 24]]);
    };
    camp(N[16], 60, true);
    if (this.hasDesert) camp(N[56], 64, false);
    if (this.hasSnow) {
      // 둘씩 다닌다. 둘레에 나무가 못 들어오게 자리를 넉넉히 잡는다
      const pen = (x, y, need = 54) => {
        if (!far(x, y, need)) return;
        put('penguin', x, y, 0.78, [[10, -16, 46]]);
        put('penguin', x + 32, y + 10, 0.64, [], { flip: true });
      };
      const ig = L.find((o) => o.key === 'igloo');
      if (ig) pen(ig.x + (ig.x > 270 ? -78 : 46), ig.y + 34, 40);
      if (N[76]) {
        const x = N[76].x > 270 ? 96 : 412, y = N[76].y + 50;
        if (!B.hit(x + 10, y - 16, 30)) pen(x, y);
      }
    }
  }

  // ---------- 연못 ----------

  buildPonds() {
    this.ponds = [];
    const r = rand('ponds');
    const yTop = this.hasSea ? this.seaLine + 160 : this.fogY + 100;
    for (let t = 0; t < 600 && this.ponds.length < 3; t++) {
      const x = r.range(30, 510), y = r.range(yTop, this.baseY + 90);
      const rx = r.range(58, 76), ry = rx * r.range(0.5, 0.6);
      if (this.roadDist(x, y) < ROAD_R + rx + 24) continue;
      if (this.nearRiver(x, y, ry + 60)) continue;
      if (this.blockers.hit(x, y, rx + 10)) continue;
      if (this.ponds.some((p) => Math.hypot(p.x - x, p.y - y) < 300)) continue;
      const p = { x, y, rx, ry, seed: 100 + t };
      this.ponds.push(p);
      this.blockers.add({ x, y, r: rx + 6 });
    }
  }

  // ---------- 장식 뿌리기 (나무 숲은 길에서 먼 곳에 빽빽하게) ----------

  buildDecor() {
    const r = rand('decor-v3');
    const out = [];
    const taken = new Grid(40);
    const TREES = [['tree', 4], ['treeDeep', 4], ['pine', 5], ['treeLime', 2], ['treeApple', 0.6], ['treePink', 0.5]];
    const SMALL = [['bush', 3], ['bushFlower', 2], ['bushBerry', 1.2], ['flowersPink', 2.4], ['flowersYellow', 2.4], ['flowersBlue', 1.6],
      ['rock', 1.4], ['mushrooms', 1], ['stump', 0.8]];
    const pick = (list) => {
      let tot = 0;
      for (const [, w] of list) tot += w;
      let v = r() * tot;
      for (const [k, w] of list) if ((v -= w) < 0) return k;
      return list[0][0];
    };
    const DESERT = [['cactus', 3], ['cactusRound', 2.6], ['mesa', 1.3], ['dryBush', 3.2], ['ruin', 0.7]];
    const SNOWY = [['snowMound', 3], ['iceRock', 1.6], ['crystal', 1.3], ['snowman', 0.35]];
    const nodeHit = (x, y, rr) => this.nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < (rr + 46) ** 2);
    const yTop = this.fogY - 60, yBot = this.baseY + 330;
    for (let y = yTop; y < yBot; y += 17) {
      for (let x = -30; x < 572; x += 17) {
        const px = x + r.range(-8, 8), py = y + r.range(-8, 8);
        const reg = this.region(px, py);
        const dr = this.roadDist(px, py);
        if (reg === 'land') {
          if (this.nearRiver(px, py, 16)) continue;
          if (dr > 112 + r() * 34) {
            if (r() > 0.55) continue;
            const key = pick(TREES);
            const s = r.range(0.74, 1.0);
            const ch = key === 'pine' ? 78 : 78, rr = (key === 'pine' ? 36 : 44) * s;
            const cx = px, cy = py - ch * s;
            if (this.roadDist(cx, cy) < ROAD_R + rr + 6 || dr < ROAD_R + 14) continue;
            if (nodeHit(cx, cy, rr) || this.blockers.hit(cx, cy, rr) || this.blockers.hit(px, py, 14)) continue;
            if (this.region(cx, cy) !== 'land' || this.nearRiver(px, py, 26) || this.nearRiver(cx, cy, rr + 10)) continue;
            if (taken.hit(cx, cy, rr, 0.72)) continue;
            out.push({ key, x: px, y: py, s, flip: r() < 0.5, sway: r() < 0.3 });
            taken.add({ x: cx, y: cy, r: rr });
          } else if (dr > ROAD_R + 22) {
            if (r() > 0.085) continue;
            const key = pick(SMALL);
            const s = r.range(0.8, 1.05), rr = (key.startsWith('bush') ? 28 : 18) * s, cy = py - rr * 0.7;
            if (this.roadDist(px, cy) < ROAD_R + rr + 2 || nodeHit(px, cy, rr - 6) || this.blockers.hit(px, cy, rr)) continue;
            if (taken.hit(px, cy, rr, 0.9)) continue;
            out.push({ key, x: px, y: py, s, flip: r() < 0.5 });
            taken.add({ x: px, y: cy, r: rr });
          }
        } else if (reg === 'beach') {
          if (dr < 60 || r() > 0.1) continue;
          const key = r() < 0.55 ? 'palm' : r() < 0.5 ? 'shell' : 'starfish';
          const s = key === 'palm' ? r.range(0.7, 0.85) : 0.9;
          const rr = key === 'palm' ? 40 : 12, cy = key === 'palm' ? py - 60 * s : py;
          if (this.blockers.hit(px, cy, rr) || taken.hit(px, cy, rr) || nodeHit(px, cy, rr)) continue;
          if (key === 'palm' && this.roadDist(px, cy) < ROAD_R + rr) continue;
          out.push({ key, x: px, y: py, s, flip: r() < 0.5, sway: key === 'palm' });
          taken.add({ x: px, y: cy, r: rr });
        } else if (reg === 'desert') {
          if (dr < ROAD_R + 24 || r() > 0.06) continue;
          const key = pick(DESERT);
          const big = key === 'cactus' || key === 'mesa';
          if (big && dr < 70) continue;
          const s = r.range(0.8, 1.05);
          const rr = (key === 'cactus' ? 28 : key === 'mesa' ? 46 : key === 'cactusRound' ? 22 : key === 'ruin' ? 30 : 15) * s;
          const cy = py - (key === 'cactus' ? 44 : key === 'mesa' ? 40 : rr * 0.7) * s;
          if (this.region(px, py + 20) !== 'desert' || py < this.fogY + 30) continue;
          if (this.roadDist(px, cy) < ROAD_R + rr + 2 || nodeHit(px, cy, rr - 4) || this.blockers.hit(px, cy, rr)) continue;
          if (taken.hit(px, cy, rr, 0.9)) continue;
          out.push({ key, x: px, y: py, s, flip: r() < 0.5 });
          taken.add({ x: px, y: cy, r: rr });
        } else if (reg === 'snow') {
          if (py < this.fogY + 30) continue;
          if (dr > 112 + r() * 34) {
            // 눈 덮인 전나무 숲
            if (r() > 0.5) continue;
            const s = r.range(0.74, 1.0), rr = 36 * s, cx = px, cy = py - 78 * s;
            if (this.roadDist(cx, cy) < ROAD_R + rr + 6 || dr < ROAD_R + 14) continue;
            if (nodeHit(cx, cy, rr) || this.blockers.hit(cx, cy, rr) || this.blockers.hit(px, py, 14)) continue;
            if (this.region(px, py + 24) !== 'snow' || taken.hit(cx, cy, rr, 0.72)) continue;
            out.push({ key: 'pineSnow', x: px, y: py, s, flip: r() < 0.5, sway: r() < 0.2 });
            taken.add({ x: cx, y: cy, r: rr });
          } else if (dr > ROAD_R + 22) {
            if (r() > 0.07) continue;
            const key = pick(SNOWY);
            const s = r.range(0.8, 1.05), rr = (key === 'snowman' ? 26 : key === 'crystal' ? 34 : key === 'iceRock' ? 26 : key === 'snowMound' ? 22 : 18) * s, cy = py - rr * 0.7;
            if (this.region(px, py + 20) !== 'snow') continue;
            if (this.roadDist(px, cy) < ROAD_R + rr + 2 || nodeHit(px, cy, rr - 4) || this.blockers.hit(px, cy, rr)) continue;
            if (taken.hit(px, cy, rr, 0.9)) continue;
            out.push({ key, x: px, y: py, s, flip: r() < 0.5 });
            taken.add({ x: px, y: cy, r: rr });
          }
        } else if (reg === 'sea') {
          if (py < this.fogY + 40 || dr < 110 || r() > 0.012) continue;
          if (this.inIsland(px, py, 1.9) || this.blockers.hit(px, py, 50) || taken.hit(px, py, 40)) continue;
          out.push({ key: 'seaRock', x: px, y: py, s: r.range(0.7, 1), flip: r() < 0.5 });
          taken.add({ x: px, y: py - 10, r: 40 });
        }
      }
    }
    // 연못 가 갈대
    for (const p of this.ponds) {
      for (const a of [2.6, 0.4]) {
        const x = p.x + Math.cos(a) * p.rx * 0.95, y = p.y + Math.sin(a) * p.ry * 0.95 + 6;
        out.push({ key: 'reeds', x, y, s: 0.9, flip: a < 1 });
      }
    }
    // 섬 위 장식 (노드 섬 옆에 조개/야자수)
    for (const is of this.islands) {
      if (is.grass || is.rocks) continue;
      const side = is.x > 270 ? 1 : -1;
      if (r() < 0.5) out.push({ key: r() < 0.5 ? 'shell' : 'starfish', x: is.x + side * 44, y: is.y + 18, s: 0.8 });
    }
    this.decor = out;
    this.treeShadows = new YList(out.filter((o) => o.key.startsWith('tree') || o.key === 'pine').map((o) => ({ x: o.x, y: o.y, s: o.s })), 60);
    this.snowShadows = new YList(out.filter((o) => o.key === 'pineSnow').map((o) => ({ x: o.x, y: o.y, s: o.s })), 60);
  }

  // ---------- 바닥 무늬 미리 정하기 ----------

  buildGroundBits() {
    const r = rand('ground');
    const top = this.top, bot = this.bottom;
    const blot = [], tufts = [], specks = [], seaBlot = [], caustic = [], flowers = [], dunes = [], ripples = [], snowBlot = [], glints = [];
    const area = (X1 - X0) * (bot - top);
    for (let i = 0; i < area / 9000; i++) {
      const x = r.range(X0, X1), y = r.range(top, bot);
      const reg = this.region(x, y);
      if (reg === 'snow') snowBlot.push({ x, y, r: r.range(80, 170), c: r() < 0.55 ? '#ffffff' : '#a8c4ee', a: r.range(0.3, 0.5) });
      else if (reg === 'desert') dunes.push({ x, y, r: r.range(80, 170), c: r() < 0.55 ? '#fff2c4' : '#e89a5a', a: r.range(0.3, 0.5) });
      else if (reg === 'sea') seaBlot.push({ x, y, r: r.range(80, 180), c: r() < 0.5 ? '#6ad8f4' : '#1a64b4', a: r.range(0.18, 0.32) });
      else blot.push({ x, y, r: r.range(70, 170), c: r() < 0.55 ? '#b6ee7c' : '#4aa23c', a: r.range(0.25, 0.42) });
    }
    for (let i = 0; i < area / 420; i++) {
      const x = r.range(X0, X1), y = r.range(top, bot);
      const reg = this.region(x, y);
      if (reg === 'land') {
        if (r() < 0.55) tufts.push({ x, y, s: r.range(0.8, 1.3), c: r() < 0.7 ? '#4e9e3a' : '#a8e870' });
        else specks.push({ x, y, c: r() < 0.6 ? '#c8f59a' : '#5aa844' });
        if (r() < 0.035) flowers.push({ x, y, c: r.pick(['#ffffff', '#ffe066', '#ff9ac4', '#b8c8ff']) });
      } else if (reg === 'sea' && r() < 0.35) {
        caustic.push({ x, y, w: r.range(14, 30), a: r.range(0.25, 0.55) });
      } else if (reg === 'beach') specks.push({ x, y, c: r() < 0.5 ? '#e0c080' : '#fff4d0' });
      else if (reg === 'snow') {
        if (r() < 0.5) glints.push({ x, y, k: r.range(1.5, 3.4), a: r.range(0.5, 1) });
      } else if (reg === 'desert') {
        if (r() < 0.22) ripples.push({ x, y, w: r.range(22, 46), a: r.range(0.25, 0.5) });
        else specks.push({ x, y, c: r() < 0.5 ? '#e0a860' : '#fff4d0' });
      }
    }
    this.gBlot = new YList(blot, 180);
    this.gTufts = new YList(tufts, 10);
    this.gSpecks = new YList(specks, 4);
    this.gFlowers = new YList(flowers, 6);
    this.gSeaBlot = new YList(seaBlot, 180);
    this.gDunes = new YList(dunes, 180);
    this.gRipples = new YList(ripples, 10);
    this.gSnowBlot = new YList(snowBlot, 180);
    this.gGlints = new YList(glints, 6);
    this.gCaustic = new YList(caustic, 6);
    this.gIslands = new YList(this.islands.map((is) => ({ ...is })), 160);
    this.gPonds = new YList(this.ponds.map((p) => ({ ...p })), 120);
    // 흙길 돌
    const stones = [], edge = [];
    const isLand = (p) => this.region(p.x, p.y) !== 'sea';
    this.road.forEach((p, i) => {
      if (!isLand(p) || (this.bridge && this.bridge.includes(i))) return;
      const nx = -Math.sin(p.a), ny = Math.cos(p.a);
      if (i % 2 === 0) {
        for (let k = 0; k < 2; k++) {
          if (r() < 0.45) continue;
          const off = r.range(-ROAD_R + 6, ROAD_R - 6);
          stones.push({ x: p.x + nx * off, y: p.y + ny * off, rx: r.range(4, 7.5), ry: r.range(3, 5), a: p.a + r.range(-0.4, 0.4), c: r.pick(['#d4b078', '#e4c690', '#c8a26a', '#efd6a4']) });
        }
      }
      if (this.region(p.x, p.y) === 'land' && r() < 0.3) {
        const sd = r() < 0.5 ? -1 : 1;
        edge.push({ x: p.x + nx * sd * (ROAD_R + 2), y: p.y + ny * sd * (ROAD_R + 2), s: r.range(0.8, 1.2) });
      }
    });
    this.gStones = new YList(stones, 10);
    this.gEdge = new YList(edge, 10);
    // 바다 위 나무 다리
    const planks = [], posts = [];
    let run = 0;
    this.road.forEach((p, i) => {
      const sea = this.region(p.x, p.y) === 'sea' && !this.inIsland(p.x, p.y, 0.86);
      if (!sea) {
        run = 0;
        return;
      }
      if (i % 2) return;
      planks.push({ x: p.x, y: p.y, a: p.a, c: r.pick(['#c99052', '#b87d45', '#d6a062']) });
      if (run % 5 === 0) for (const sd of [-1, 1]) posts.push({ x: p.x - Math.sin(p.a) * sd * (ROAD_R + 2), y: p.y + Math.cos(p.a) * sd * (ROAD_R + 2), sd, i });
      run++;
    });
    this.gPlanks = new YList(planks, 30);
    this.gPosts = posts;
    // 깬 곳까지 금색 점
    const doneIdx = this.cleared > 0 ? this.nodeIdx[Math.min(this.cleared, this.count - 1)] : -1;
    const studs = [];
    for (let i = 0; i <= doneIdx; i += 3) {
      const p = this.road[i];
      if (this.nodes.some((n) => (n.x - p.x) ** 2 + (n.y - p.y) ** 2 < 40 * 40)) continue;
      studs.push({ x: p.x, y: p.y });
    }
    this.gStuds = new YList(studs, 8);
  }

  // ---------- 칠하기 ----------

  // i번째 바닥 조각을 캔버스에 칠한다 (res = 1칸을 몇 점으로)
  paintTo(ctx, i, res) {
    const y0 = this.top + i * CH;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(res, 0, 0, res, -X0 * res, -y0 * res);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.paintChunk(ctx, y0, y0 + CH + 2);
  }

  paintChunk(ctx, y0, y1) {
    const seaTop = this.hasSea ? this.seaLine + 40 : -1e9;
    if (y0 < seaTop) this.paintSea(ctx, y0, y1);
    if (y1 > this.seaLine - 40) this.paintLand(ctx, y0, y1);
    if (y0 < seaTop) this.paintSeaTop(ctx, y0, y1);
    if (this.hasDesert && y0 < this.desertLine + 60) this.paintDesert(ctx, y0, y1);
    if (this.hasSnow && y0 < this.snowLine + 60) this.paintSnow(ctx, y0, y1);
    this.paintStuds(ctx, y0, y1);
  }

  shoreLine(ctx, off, wob = 0, begin = true) {
    if (begin) ctx.beginPath();
    for (let x = X0 - 30; x <= X1 + 30; x += 8) {
      const y = this.shoreY(x) + off + (wob ? wob * Math.sin(x * 0.07 + off) : 0);
      if (x === X0 - 30 && begin) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  grassLine(ctx, begin = true) {
    if (begin) ctx.beginPath();
    for (let x = X0 - 30; x <= X1 + 30; x += 6) {
      const y = this.grassY(x);
      if (x === X0 - 30 && begin) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  below(ctx, lineFn, yb) {
    lineFn();
    ctx.lineTo(X1 + 30, yb);
    ctx.lineTo(X0 - 30, yb);
    ctx.closePath();
  }

  duneLine(ctx, off, wob = 0) {
    ctx.beginPath();
    for (let x = X0 - 30; x <= X1 + 30; x += 8) {
      const y = this.duneY(x) + off + (wob ? wob * Math.sin(x * 0.07 + off) : 0);
      if (x === X0 - 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }

  // 사막: 바닷가 위쪽 전부. 위로 갈수록 노을빛
  paintDesert(ctx, y0, y1) {
    const yt = y0 - 80;
    const above = (off = 0) => {
      this.duneLine(ctx, off);
      ctx.lineTo(X1 + 30, yt);
      ctx.lineTo(X0 - 30, yt);
      ctx.closePath();
    };
    // 바닷가 얕은 물 (밝은 띠)
    this.duneLine(ctx, 30);
    stroke(ctx, rgba('#6edcec', 0.5), 70);
    this.duneLine(ctx, 12);
    stroke(ctx, rgba('#a6f2f0', 0.75), 30);
    // 젖은 모래 + 모래
    above(7);
    fill(ctx, '#d8a868');
    above();
    fill(ctx, lin(ctx, 0, this.desertLine, 0, this.desertLine - 2200, ['#ffe6ac', '#ffd486', '#f8b874', '#f29a78']));
    clipped(ctx, () => above(), () => {
      for (const b of this.gDunes.range(y0, y1)) softSpot(ctx, b.x, b.y, b.r, b.r * 0.42, b.c, b.a);
      // 모래 물결
      ctx.lineWidth = 1.8;
      for (const w of this.gRipples.range(y0, y1)) {
        ctx.strokeStyle = `rgba(190,110,50,${w.a})`;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.quadraticCurveTo(w.x + w.w * 0.5, w.y - 6, w.x + w.w, w.y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,250,220,${w.a})`;
        ctx.beginPath();
        ctx.moveTo(w.x + 2, w.y - 2);
        ctx.quadraticCurveTo(w.x + w.w * 0.5, w.y - 8, w.x + w.w - 2, w.y - 2);
        ctx.stroke();
      }
      for (const s of this.gSpecks.range(y0, y1)) {
        if (this.region(s.x, s.y) !== 'desert') continue;
        circle(ctx, s.x, s.y, 1.4);
        fill(ctx, s.c);
      }
      if (this.oasis && y1 > this.oasis.y - 120 && y0 < this.oasis.y + 120) this.paintPond(ctx, this.oasis);
      this.paintRoad(ctx, y0, y1, '#9a5a20');
    });
    // 물거품
    this.duneLine(ctx, 3);
    stroke(ctx, 'rgba(255,255,255,0.95)', 6);
    this.duneLine(ctx, 16, 4);
    stroke(ctx, 'rgba(255,255,255,0.5)', 3);
  }

  snowEdge(ctx, off) {
    ctx.beginPath();
    for (let x = X0 - 30; x <= X1 + 30; x += 6) {
      const y = this.snowY(x) + off + 3 * Math.sin(x * 0.21);
      if (x === X0 - 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }

  // 설산: 사막 위쪽 전부. 위로 갈수록 저녁 하늘빛 눈
  paintSnow(ctx, y0, y1) {
    const yt = y0 - 80;
    const above = (off = 0) => {
      this.snowEdge(ctx, off);
      ctx.lineTo(X1 + 30, yt);
      ctx.lineTo(X0 - 30, yt);
      ctx.closePath();
    };
    // 모래 위로 드리운 눈 가장자리 그림자
    above(9);
    fill(ctx, 'rgba(120,80,90,0.3)');
    above();
    fill(ctx, lin(ctx, 0, this.snowLine, 0, this.snowLine - 2200, ['#f6fbff', '#e6f2ff', '#d4e2fa', '#cfd2f4']));
    clipped(ctx, () => above(), () => {
      for (const b of this.gSnowBlot.range(y0, y1)) softSpot(ctx, b.x, b.y, b.r, b.r * 0.42, b.c, b.a);
      // 길 둘레 파란 그늘 + 나무 그늘
      ctx.beginPath();
      this.road.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      stroke(ctx, 'rgba(150,180,230,0.25)', ROAD_R * 2 + 40);
      for (const t of this.snowShadows.range(y0, y1)) softSpot(ctx, t.x + 8, t.y - 8, 54 * t.s, 24 * t.s, '#5a7ab8', 0.35);
      // 반짝이는 눈
      for (const g of this.gGlints.range(y0, y1)) {
        if (this.region(g.x, g.y) !== 'snow') continue;
        ctx.fillStyle = `rgba(255,255,255,${g.a})`;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - g.k);
        ctx.lineTo(g.x + g.k * 0.35, g.y);
        ctx.lineTo(g.x, g.y + g.k);
        ctx.lineTo(g.x - g.k * 0.35, g.y);
        ctx.closePath();
        ctx.fill();
        circle(ctx, g.x + 6, g.y + 3, 1.1);
        fill(ctx, 'rgba(160,190,240,0.6)');
      }
      this.paintRoad(ctx, y0, y1, '#4a6aa8');
    });
    // 눈 가장자리: 몽글몽글 흰 테두리
    this.snowEdge(ctx, 2);
    stroke(ctx, '#ffffff', 9);
    this.snowEdge(ctx, 8);
    stroke(ctx, 'rgba(160,190,235,0.6)', 3);
  }

  paintSea(ctx, y0, y1) {
    const sl = this.seaLine;
    ctx.fillStyle = lin(ctx, 0, sl - 1300, 0, sl, ['#1c6ec2', '#2a92d6', '#3ab4e6']);
    ctx.fillRect(X0, y0, X1 - X0, y1 - y0);
    for (const b of this.gSeaBlot.range(y0, y1)) softSpot(ctx, b.x, b.y, b.r, b.r * 0.42, b.c, b.a);
    ctx.lineWidth = 2;
    for (const w of this.gCaustic.range(y0, y1)) {
      ctx.strokeStyle = `rgba(255,255,255,${w.a})`;
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.quadraticCurveTo(w.x + w.w * 0.25, w.y - 3, w.x + w.w * 0.5, w.y);
      ctx.quadraticCurveTo(w.x + w.w * 0.75, w.y + 3, w.x + w.w, w.y);
      ctx.stroke();
    }
    for (const is of this.gIslands.range(y0, y1)) softSpot(ctx, is.x, is.y + 6, is.rx * 1.9, is.ry * 2.1, '#8af0ee', 0.8);
    if (y1 > this.seaLine - 200) {
      this.shoreLine(ctx, -34);
      stroke(ctx, rgba('#6edcec', 0.5), 80);
      this.shoreLine(ctx, -14);
      stroke(ctx, rgba('#a6f2f0', 0.75), 34);
    }
  }

  paintLand(ctx, y0, y1) {
    const yb = y1 + 60;
    ctx.save();
    if (this.hasSea) {
      this.below(ctx, () => this.shoreLine(ctx, 0), yb);
      ctx.clip();
      ctx.fillStyle = lin(ctx, 0, this.seaLine, 0, this.seaLine + 40, ['#e6c888', '#f6e2a8']);
      ctx.fillRect(X0, y0, X1 - X0, y1 - y0 + 10);
      this.shoreLine(ctx, 5);
      stroke(ctx, rgba('#d2b070', 0.8), 10);
      for (const s of this.gSpecks.range(y0, y1)) {
        if (this.region(s.x, s.y) !== 'beach') continue;
        circle(ctx, s.x, s.y, 1.4);
        fill(ctx, s.c);
      }
    }
    const grassPath = () => {
      if (this.hasSea) this.below(ctx, () => this.grassLine(ctx), yb);
      else {
        ctx.beginPath();
        ctx.rect(X0 - 30, y0 - 30, X1 - X0 + 60, y1 - y0 + 90);
      }
    };
    if (this.hasSea) {
      // 풀 가장자리 그림자 (모래 위)
      ctx.save();
      ctx.translate(0, 5);
      grassPath();
      fill(ctx, rgba('#8a6a30', 0.35));
      ctx.restore();
    }
    grassPath();
    fill(ctx, lin(ctx, 0, this.bottom, 0, this.hasSea ? this.seaLine : this.top, ['#8edc5e', '#7ccd52', '#86d65a']));
    clipped(ctx, grassPath, () => this.paintMeadow(ctx, y0, y1));
    if (this.hasSea) {
      this.grassLine(ctx);
      stroke(ctx, '#5aaa44', 4);
      this.grassLine(ctx);
      ctx.save();
      ctx.translate(0, -2);
      stroke(ctx, rgba('#b6ee7c', 0.8), 2);
      ctx.restore();
    }
    this.paintRoad(ctx, y0, y1);
    if (this.bridge && this.bridge.length) this.paintBridge(ctx);
    ctx.restore();
    if (this.hasSea && y0 < this.seaLine + 60) {
      this.shoreLine(ctx, -2);
      stroke(ctx, 'rgba(255,255,255,0.95)', 6);
      this.shoreLine(ctx, -16, 4);
      stroke(ctx, 'rgba(255,255,255,0.5)', 3);
    }
  }

  paintMeadow(ctx, y0, y1) {
    for (const b of this.gBlot.range(y0, y1)) softSpot(ctx, b.x, b.y, b.r, b.r * 0.5, b.c, b.a);
    // 길 둘레 밝은 풀
    ctx.beginPath();
    this.road.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    stroke(ctx, rgba('#c8f28c', 0.3), ROAD_R * 2 + 44);
    // 나무 그늘
    for (const t of this.treeShadows.range(y0, y1)) softSpot(ctx, t.x + 8, t.y - 8, 56 * t.s, 26 * t.s, '#1d5418', 0.42);
    // 풀 포기
    ctx.lineWidth = 1.7;
    for (const t of this.gTufts.range(y0, y1)) {
      const s = t.s;
      ctx.strokeStyle = t.c;
      ctx.beginPath();
      ctx.moveTo(t.x - 3 * s, t.y);
      ctx.lineTo(t.x - 5.5 * s, t.y - 6 * s);
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + 0.5 * s, t.y - 8 * s);
      ctx.moveTo(t.x + 3 * s, t.y);
      ctx.lineTo(t.x + 5.5 * s, t.y - 5.5 * s);
      ctx.stroke();
    }
    for (const s of this.gSpecks.range(y0, y1)) {
      circle(ctx, s.x, s.y, 1.5);
      fill(ctx, s.c);
    }
    for (const f of this.gFlowers.range(y0, y1)) {
      for (let k = 0; k < 4; k++) {
        circle(ctx, f.x + Math.cos(k * 1.57) * 2.2, f.y + Math.sin(k * 1.57) * 2.2, 1.8);
        fill(ctx, f.c);
      }
      circle(ctx, f.x, f.y, 1.3);
      fill(ctx, '#ffb020');
    }
    if (this.river && y1 > this.river.y(270) - 260 && y0 < this.river.y(270) + 260) this.paintRiver(ctx);
    for (const p of this.gPonds.range(y0, y1)) this.paintPond(ctx, p);
  }

  paintRiver(ctx) {
    const rv = this.river;
    const line = (dy = 0) => {
      ctx.beginPath();
      for (let x = X0 - 30; x <= X1 + 30; x += 6) (x === X0 - 30 ? ctx.moveTo : ctx.lineTo).call(ctx, x, rv.y(x) + dy);
    };
    line(4);
    stroke(ctx, rgba('#2f7a28', 0.4), rv.hw * 2 + 30);
    line(2);
    stroke(ctx, '#8a6a3a', rv.hw * 2 + 12);
    line();
    stroke(ctx, '#c4a46a', rv.hw * 2 + 6);
    line();
    stroke(ctx, '#3a98d8', rv.hw * 2);
    line(-2);
    stroke(ctx, '#58bcec', rv.hw * 1.3);
    line(-4);
    stroke(ctx, rgba('#a8ecff', 0.6), rv.hw * 0.45);
    const r = rand('river');
    ctx.lineWidth = 2;
    for (let x = X0; x < X1; x += r.range(26, 44)) {
      const y = rv.y(x) + r.range(-rv.hw * 0.5, rv.hw * 0.5);
      ctx.strokeStyle = `rgba(255,255,255,${r.range(0.4, 0.75)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 6, rv.y(x + 6) - rv.y(x) + y - 2, x + 12, rv.y(x + 12) - rv.y(x) + y);
      ctx.stroke();
    }
  }

  paintPond(ctx, p) {
    const pts = blobPts(p.x, p.y, p.rx, p.ry, p.seed, 0.13, 11);
    smoothClosed(ctx, scalePts(pts, p.x, p.y, 1.2, 4));
    fill(ctx, rgba('#2f7a28', 0.4));
    smoothClosed(ctx, scalePts(pts, p.x, p.y, 1.1, 2));
    fill(ctx, '#8a6a3a');
    smoothClosed(ctx, scalePts(pts, p.x, p.y, 1.06, 0));
    fill(ctx, '#c4a46a');
    smoothClosed(ctx, pts);
    fill(ctx, rad(ctx, p.x, p.y + p.ry * 0.1, 0, p.rx, ['#2a80c8', '#3aa0dc', '#6ccff0']));
    clipped(ctx, () => smoothClosed(ctx, pts), () => {
      smoothClosed(ctx, scalePts(pts, p.x, p.y, 1, 8));
      stroke(ctx, rgba('#14508e', 0.4), 12);
      const r = rand(p.seed);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      for (const [dx, dy, w] of [[-0.45, -0.1, 0.26], [-0.2, 0.25, 0.16], [0.25, -0.2, 0.12]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + dx * p.rx, p.y + dy * p.ry);
        ctx.lineTo(p.x + (dx + w) * p.rx, p.y + dy * p.ry);
        ctx.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const a = r.range(0, Math.PI * 2), d = r.range(0.3, 0.7);
        const x = p.x + Math.cos(a) * p.rx * d, y = p.y + Math.sin(a) * p.ry * d, rr = r.range(7, 10), cut = r.range(0, 6.28);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, rr, cut + 0.35, cut + Math.PI * 2 - 0.35);
        ctx.closePath();
        fill(ctx, '#2a6a2a');
        ctx.beginPath();
        ctx.moveTo(x, y - 1);
        ctx.arc(x, y - 1, rr - 1.2, cut + 0.4, cut + Math.PI * 2 - 0.4);
        ctx.closePath();
        fill(ctx, rad(ctx, x - 2, y - 3, 0, rr, ['#8ade6a', '#4cb04a']));
        if (k === 0) {
          circle(ctx, x + 2, y - 2, 3.4);
          fill(ctx, '#ff8ac0');
          circle(ctx, x + 2, y - 2, 1.4);
          fill(ctx, '#ffe066');
        }
      }
    });
  }

  roadPath(ctx, dy = 0) {
    ctx.beginPath();
    this.road.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
  }

  paintRoad(ctx, y0, y1, shadow = '#2a5a1a') {
    this.roadPath(ctx, 5);
    stroke(ctx, rgba(shadow, 0.35), ROAD_R * 2 + 8);
    this.roadPath(ctx);
    stroke(ctx, '#7a5630', ROAD_R * 2 + 6);
    this.roadPath(ctx);
    stroke(ctx, '#d6b078', ROAD_R * 2);
    this.roadPath(ctx, -1.5);
    stroke(ctx, '#e8cc94', ROAD_R * 2 - 12);
    for (const s of this.gStones.range(y0, y1)) {
      ellipse(ctx, s.x, s.y + 0.8, s.rx + 0.8, s.ry + 0.8, s.a);
      fill(ctx, 'rgba(120,80,30,0.45)');
      ellipse(ctx, s.x, s.y, s.rx, s.ry, s.a);
      fill(ctx, s.c);
      ellipse(ctx, s.x - s.rx * 0.2, s.y - s.ry * 0.3, s.rx * 0.5, s.ry * 0.4, s.a);
      fill(ctx, 'rgba(255,255,240,0.45)');
    }
    ctx.lineWidth = 1.8;
    for (const t of this.gEdge.range(y0, y1)) {
      const s = t.s;
      ctx.strokeStyle = '#4e9e3a';
      ctx.beginPath();
      ctx.moveTo(t.x - 3 * s, t.y + 2);
      ctx.lineTo(t.x - 5 * s, t.y - 5 * s);
      ctx.moveTo(t.x, t.y + 2);
      ctx.lineTo(t.x + 0.5 * s, t.y - 7 * s);
      ctx.moveTo(t.x + 3 * s, t.y + 2);
      ctx.lineTo(t.x + 5 * s, t.y - 5 * s);
      ctx.stroke();
    }
  }

  plank(ctx, p, c, R = ROAD_R) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    rrect(ctx, -4.6, -R, 9.2, R * 2, 2);
    fill(ctx, c);
    stroke(ctx, '#5a3418', 1.4);
    ctx.beginPath();
    ctx.moveTo(-1, -R + 3);
    ctx.lineTo(-1, R - 3);
    stroke(ctx, 'rgba(255,240,200,0.3)', 1.4);
    ctx.restore();
  }
  plankShadow(ctx, p, R = ROAD_R) {
    ctx.save();
    ctx.translate(p.x, p.y + 8);
    ctx.rotate(p.a);
    rrect(ctx, -5, -R, 10, R * 2, 2);
    fill(ctx, 'rgba(8,40,80,0.28)');
    ctx.restore();
  }

  paintBridge(ctx) {
    const pts = this.bridge.map((i) => this.road[i]);
    const ext = [];
    const a0 = this.road[Math.max(0, this.bridge[0] - 3)], a1 = this.road[Math.min(this.road.length - 1, this.bridge[this.bridge.length - 1] + 3)];
    for (const p of pts) this.plankShadow(ctx, p, ROAD_R + 2);
    pts.forEach((p, k) => this.plank(ctx, p, k % 2 ? '#b87d45' : '#c99052', ROAD_R + 2));
    for (const sd of [-1, 1]) {
      const side = [a0, ...pts, a1].map((p) => ({ x: p.x - Math.sin(p.a) * sd * (ROAD_R + 4), y: p.y + Math.cos(p.a) * sd * (ROAD_R + 4) }));
      ctx.beginPath();
      side.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      stroke(ctx, '#3e220e', 6);
      ctx.beginPath();
      side.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y - 1) : ctx.moveTo(p.x, p.y - 1)));
      stroke(ctx, '#a86a38', 3);
      for (const p of [side[0], side[Math.floor(side.length / 2)], side[side.length - 1]]) {
        ext.push(p);
        circle(ctx, p.x, p.y, 5);
        fill(ctx, '#3e220e');
        circle(ctx, p.x - 0.5, p.y - 1, 3.4);
        fill(ctx, '#d79a5c');
      }
    }
  }

  paintSeaTop(ctx, y0, y1) {
    for (const is of this.gIslands.range(y0, y1)) this.paintIsland(ctx, is);
    const pl = [...this.gPlanks.range(y0, y1)];
    for (const p of pl) this.plankShadow(ctx, p);
    for (const p of pl) this.plank(ctx, p, p.c);
    // 밧줄 난간
    for (const sd of [-1, 1]) {
      const posts = this.gPosts.filter((p) => p.sd === sd && p.y > y0 - 80 && p.y < y1 + 80);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ead6a4';
      for (let k = 1; k < posts.length; k++) {
        const a = posts[k - 1], b = posts[k];
        if (b.i - a.i > 12) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 3);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2, b.x, b.y - 3);
        ctx.stroke();
      }
      for (const p of posts) {
        ellipse(ctx, p.x, p.y + 6, 5, 2.5);
        fill(ctx, 'rgba(8,40,80,0.3)');
        rrect(ctx, p.x - 3.4, p.y - 7, 6.8, 11, 2.4);
        fill(ctx, '#7a4a26');
        stroke(ctx, '#3e220e', 1.4);
        ellipse(ctx, p.x, p.y - 7, 3.4, 1.8);
        fill(ctx, '#d79a5c');
      }
    }
  }

  paintIsland(ctx, is) {
    const pts = blobPts(is.x, is.y, is.rx, is.ry, is.seed, 0.12, 12);
    smoothClosed(ctx, scalePts(pts, is.x, is.y, 1.14));
    fill(ctx, 'rgba(255,255,255,0.35)');
    smoothClosed(ctx, scalePts(pts, is.x, is.y, 1.1));
    stroke(ctx, 'rgba(255,255,255,0.9)', 3);
    smoothClosed(ctx, scalePts(pts, is.x, is.y, 1.03, 3));
    fill(ctx, '#d2b070');
    smoothClosed(ctx, pts);
    fill(ctx, rad(ctx, is.x - is.rx * 0.3, is.y - is.ry * 0.4, 0, is.rx * 1.3, ['#fff4cc', '#f6dea4', '#e6c482']));
    if (is.grass) {
      const g = blobPts(is.x, is.y - is.ry * 0.12, is.rx * 0.62, is.ry * 0.56, is.seed + 1, 0.15, 10);
      smoothClosed(ctx, scalePts(g, is.x, is.y, 1, 3));
      fill(ctx, rgba('#8a6a30', 0.35));
      smoothClosed(ctx, g);
      fill(ctx, rad(ctx, is.x - 10, is.y - 14, 0, is.rx, ['#a8e870', '#6cc44c']));
      smoothClosed(ctx, g);
      stroke(ctx, '#4f9e3a', 2.4);
    }
    const r = rand(is.seed + 5);
    for (let k = 0; k < 14; k++) {
      const a = r() * 6.28, d = r() * 0.85;
      circle(ctx, is.x + Math.cos(a) * is.rx * d, is.y + Math.sin(a) * is.ry * d, 1.3);
      fill(ctx, r() < 0.5 ? '#e0c080' : '#fffae6');
    }
  }

  paintStuds(ctx, y0, y1) {
    for (const p of this.gStuds.range(y0, y1)) {
      circle(ctx, p.x, p.y + 1, 5.6);
      fill(ctx, '#8a5200');
      circle(ctx, p.x, p.y, 4.4);
      fill(ctx, rad(ctx, p.x - 1.4, p.y - 1.6, 0, 5, ['#fff3a0', '#ffd23f', '#e0a010']));
    }
  }
}
