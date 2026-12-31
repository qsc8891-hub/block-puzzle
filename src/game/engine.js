// 게임 규칙 (그림 없이 규칙만). 게임 화면(GameScene)과 자동 플레이 검사(scripts/)가 같은 규칙을 쓴다.
// 판은 8x8 = 64칸을 한 줄로 펼친 배열. 칸 번호 i = 행 * 8 + 열.
//   kind: 0 빈칸, 1 블록, 2 나무 상자, 3 얼음, 4 덩굴, 5 돌, 6 시한폭탄, 7 눈 더미, 8 잠긴 자물쇠 상자, 9 열린 자물쇠 상자
//   color: 블록 색 (1~7)
//   gem: 1이면 보석이 박힌 칸 (블록이나 나무 상자 안), 2면 열쇠가 든 블록
//   hp: 얼음이 몇 겹 남았나 (2겹 → 한 번 지우면 1겹 → 또 지우면 깨짐)
//   timer: 시한폭탄 숫자 (블록을 하나 놓을 때마다 1씩 줄고, 0이 되면 짐)
//
// 장애물 규칙
//   나무 상자: 줄과 함께 지우면 깨진다
//   얼음: 줄을 두 번 지워야 깨진다 (처음엔 금만 감)
//   덩굴: 줄과 함께 지우면 없어진다. 블록을 놓고 아무것도 못 지우면 옆 빈칸으로 한 칸 번진다
//   돌: 절대 안 깨진다. 블록은 못 놓지만 줄을 채울 땐 찬 칸으로 친다
//   시한폭탄: 줄과 함께 지우면 없어진다. 숫자가 0이 되기 전에 못 지우면 진다
//   눈 더미: 줄과 함께 지워도, 바로 옆(위아래왼오른쪽) 칸이 지워져도 녹아 없어진다
//   자물쇠 상자: 잠겨 있으면 돌처럼 안 깨진다 (줄을 채울 땐 찬 칸). 열쇠가 든 블록을 지우면 판의 자물쇠가 모두 열리고,
//               열린 자물쇠 상자는 나무 상자처럼 줄과 함께 지우면 깨진다

export const N = 8;
export const EMPTY = 0, BLOCK = 1, WOOD = 2, ICE = 3, VINE = 4, STONE = 5, TIMER = 6, SNOW = 7, LOCK = 8, OPEN = 9;
export const COLORS = 7;
// 장애물 칸 종류 → 목표 이름 (목표가 있는 장애물만)
export const GOAL_OF = { [WOOD]: 'wood', [ICE]: 'ice', [VINE]: 'vine', [TIMER]: 'timer', [SNOW]: 'snow', [OPEN]: 'lock' };
export const GOAL_KEYS = ['gem', 'wood', 'ice', 'vine', 'timer', 'snow', 'lock'];
// 시한폭탄 처음 숫자 (레벨에 timer가 없을 때)
export const TIMER_START = 10;

// 줄을 지웠을 때 점수: 20 × 줄 수 × 줄 수 × (1 + 0.5 × (연속 - 1))
//   1줄 20, 2줄 80, 3줄 180, 4줄 320. 연속이 붙으면 더 커진다.
export const SCORE = { perCell: 1, perLine: 20, streakBonus: 0.5, perBombCell: 10, perRocketCell: 10 };
// 연속: 놓은 블록 3개 안에 한 번이라도 지우면 이어진다 (MISS_LIMIT번 연속 못 지우면 끊김)
export const MISS_LIMIT = 3;
// 한 번에 이만큼 이상 줄을 지우면 폭탄 블록을 준다
export const BOMB_LINES = 3;

// ---------- 작은 도구 ----------

// 같은 씨앗(seed)이면 늘 같은 순서로 나오는 무작위 (레벨마다 블록 순서를 같게 하려고)
export class Rng {
  constructor(seed) {
    this.s = seed >>> 0 || 1;
  }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n) {
    return Math.floor(this.next() * n);
  }
  pick(arr) {
    return arr[this.int(arr.length)];
  }
}

export function parseShape(id, rows) {
  const cells = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && cells.push([r, c])));
  return { id, cells, h: rows.length, w: Math.max(...rows.map((x) => x.length)) };
}

// pieces.json → { shapes: {id: 모양}, pools: {이름: [[id, 비율], ...]} }
export function loadPieces(json) {
  const shapes = {};
  for (const [id, rows] of Object.entries(json.shapes)) shapes[id] = parseShape(id, rows);
  const pools = {};
  for (const [name, w] of Object.entries(json.pools)) pools[name] = Object.entries(w).filter(([id]) => shapes[id]);
  return { shapes, pools };
}

export const BOMB = { id: 'bomb', cells: [[0, 0]], h: 1, w: 1, bomb: true, color: 0 };

// 레벨 판 글자: . 빈칸 / b 블록 / g 보석 든 블록 / w 나무 상자 / v 보석 든 나무 상자
//              i 얼음(2겹) / n 덩굴 / s 돌 / t 시한폭탄 / o 눈 더미 / l 자물쇠 상자 / k 열쇠 든 블록
export function parseBoard(rows, rng, timerStart = TIMER_START) {
  const kind = new Int8Array(64), color = new Int8Array(64), gem = new Uint8Array(64);
  const hp = new Uint8Array(64), timer = new Int8Array(64);
  for (let r = 0; r < N; r++) {
    const row = rows?.[r] || '........';
    for (let c = 0; c < N; c++) {
      const ch = row[c] || '.';
      const i = r * N + c;
      if (ch === 'b' || ch === 'g' || ch === 'k') {
        kind[i] = BLOCK;
        color[i] = 1 + rng.int(COLORS);
        gem[i] = ch === 'g' ? 1 : ch === 'k' ? 2 : 0;
      } else if (ch === 'w' || ch === 'v') {
        kind[i] = WOOD;
        gem[i] = ch === 'v' ? 1 : 0;
      } else if (ch === 'i') {
        kind[i] = ICE;
        hp[i] = 2;
      } else if (ch === 'n') kind[i] = VINE;
      else if (ch === 's') kind[i] = STONE;
      else if (ch === 'o') kind[i] = SNOW;
      else if (ch === 'l') kind[i] = LOCK;
      else if (ch === 't') {
        kind[i] = TIMER;
        timer[i] = timerStart;
      }
    }
  }
  return { kind, color, gem, hp, timer };
}

// 지울 수 있는 칸인가 (빈칸·돌·잠긴 자물쇠는 못 지움)
export const breakable = (k) => k !== EMPTY && k !== STONE && k !== LOCK;

// 눈 더미: 지워지는 칸 바로 옆의 눈 더미도 같이 녹는다 (표시 3). 녹은 눈이 또 옆 눈을 녹이지는 않는다.
function meltSnow(k, mark) {
  const add = [];
  for (let i = 0; i < 64; i++) {
    if (!mark[i] || mark[i] === 3) continue;
    const r = Math.floor(i / N), c = i % N;
    for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
      const j = rr * N + cc;
      if (k[j] === SNOW && !mark[j]) add.push(j);
    }
  }
  for (const j of add) mark[j] = 3;
}

// 표시(mark)된 칸을 실제로 지운다. 얼음은 한 겹이 남아 있으면 금만 가고 남는다.
// k, hp는 바꾼다 (hp가 바뀌면 새 배열). 무엇이 지워졌는지 돌려준다.
function applyMark(k, gem, hp, mark) {
  meltSnow(k, mark);
  const cleared = [], cracked = [];
  const got = { wood: 0, ice: 0, vine: 0, timer: 0, snow: 0, lock: 0 };
  let gems = 0, keys = 0, extra = 0, h = hp;
  for (let i = 0; i < 64; i++) {
    if (!mark[i]) continue;
    if (k[i] === ICE && hp && hp[i] > 1) {
      if (h === hp) h = hp.slice();
      h[i]--;
      cracked.push(i);
      continue;
    }
    cleared.push(i);
    if (mark[i] === 2) extra++;
    if (gem[i] === 1) gems++;
    else if (gem[i] === 2) keys++;
    const g = GOAL_OF[k[i]];
    if (g) got[g]++;
    k[i] = EMPTY;
  }
  return { cleared, cracked, gems, keys, woods: got.wood, got, extra, hp: h };
}

export function canPlace(kind, piece, r, c) {
  if (r < 0 || c < 0 || r + piece.h > N || c + piece.w > N) return false;
  if (piece.bomb) return true; // 폭탄은 꽉 찬 칸 위에도 놓을 수 있다
  for (const [dr, dc] of piece.cells) if (kind[(r + dr) * N + c + dc] !== EMPTY) return false;
  return true;
}

export function fitsAnywhere(kind, piece) {
  for (let r = 0; r <= N - piece.h; r++) for (let c = 0; c <= N - piece.w; c++) if (canPlace(kind, piece, r, c)) return true;
  return false;
}

// 놓아 보기 (판은 바꾸지 않음). 어느 줄이 지워질지, 무엇을 얻는지 돌려준다.
// 로켓: 지워지는 칸에 로켓이 있으면 그 칸의 가로줄·세로줄도 지운다 (로켓이 또 로켓을 터뜨릴 수 있음)
// mark: 지울 칸 표시(1). 로켓으로 더 지워진 칸은 2. 터진 로켓 칸 번호 목록을 돌려준다.
export function expandRockets(k, rocket, mark) {
  const fired = [];
  if (!rocket) return fired;
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < 64; i++) {
      if (!mark[i] || !rocket[i] || fired.includes(i)) continue;
      fired.push(i);
      again = true;
      const r = Math.floor(i / N), c = i % N;
      for (let b = 0; b < N; b++) {
        for (const j of [r * N + b, b * N + c]) if (!mark[j] && breakable(k[j])) mark[j] = 2;
      }
    }
  }
  return fired;
}

export function simulate(kind, gem, piece, r, c, rocket = null, hp = null) {
  const k = kind.slice();
  const mark = new Uint8Array(64);
  const rows = [], cols = [];
  if (piece.bomb) {
    for (let rr = r - 1; rr <= r + 1; rr++)
      for (let cc = c - 1; cc <= c + 1; cc++) {
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
        const i = rr * N + cc;
        if (breakable(k[i])) mark[i] = 1;
      }
  } else {
    for (const [dr, dc] of piece.cells) k[(r + dr) * N + c + dc] = BLOCK;
    for (let a = 0; a < N; a++) {
      let fr = true, fc = true;
      for (let b = 0; b < N; b++) {
        if (k[a * N + b] === EMPTY) fr = false;
        if (k[b * N + a] === EMPTY) fc = false;
      }
      if (fr) rows.push(a);
      if (fc) cols.push(a);
    }
    for (const rr of rows) for (let b = 0; b < N; b++) if (breakable(k[rr * N + b])) mark[rr * N + b] = 1;
    for (const cc of cols) for (let b = 0; b < N; b++) if (breakable(k[b * N + cc])) mark[b * N + cc] = 1;
  }
  const fired = expandRockets(k, rocket, mark);
  const m = applyMark(k, gem, hp, mark);
  return { k, rows, cols, lines: rows.length + cols.length, fired, ...m };
}

// ---------- 한 판 ----------

export class PuzzleGame {
  // level: data/levels.json의 레벨 하나 (없으면 클래식 모드)
  constructor({ level = null, pieces, seed = 1 }) {
    this.P = pieces;
    this.classic = !level;
    this.level = level;
    this.rng = new Rng(level ? level.seed : seed);
    const b = parseBoard(level?.board, this.rng, level?.timer ?? TIMER_START);
    this.kind = b.kind;
    this.color = b.color;
    this.gem = b.gem;
    this.hp = b.hp;
    this.timer = b.timer;
    // 덩굴이 어디로 번질지 (블록 순서와 따로 굴려서, 덩굴이 있어도 블록 순서는 같게)
    this.vrng = new Rng(((level ? level.seed : seed) * 7 + 3) >>> 0);
    // 부스터(로켓·작은 조각·바꾸기)가 뽑는 것도 따로 굴린다: 부스터를 쓰든 안 쓰든 뒤에 나올 블록 순서는 같게
    this.irng = new Rng(((level ? level.seed : seed) * 11 + 5) >>> 0);
    this.smallQueue = []; // 작은 조각 부스터: 앞으로 나올 블록 몇 개를 이 모양으로 바꿔 낸다
    this.rocket = new Uint8Array(64);
    this.undoState = null;
    this.movesLeft = level ? level.moves : Infinity;
    this.goals = {};
    if (level?.goals) {
      for (const [k, need] of Object.entries(level.goals)) this.goals[k] = { need, got: 0 };
    }
    this.score = 0;
    this.streak = 0;
    this.miss = 0;
    this.placedCount = 0;
    this.continues = 0;
    this.status = 'play'; // play / won / lost
    this.reason = null; // 졌을 때: moves(블록을 다 씀) / space(놓을 곳 없음) / timer(시한폭탄이 터짐)
    this.tray = [null, null, null];
    this.firstQueue = [...(level?.firstPieces || [])];
    this.deal();
  }

  get pool() {
    if (this.level) return this.P.pools[this.level.pool || 'normal'];
    // 클래식: 점수가 오를수록 어려운 비율표
    return this.P.pools[this.score < 1500 ? 'easy' : this.score < 5000 ? 'normal' : 'hard'];
  }

  // 다음 블록 하나. 작은 조각 부스터가 있으면 원래 나올 블록을 뽑은 뒤 모양만 바꾼다 (순서가 안 밀리게)
  drawPiece() {
    const p = this.rollPiece(this.rng, this.firstQueue);
    return this.smallQueue.length ? { ...this.P.shapes[this.smallQueue.shift()], color: p.color } : p;
  }

  rollPiece(rng, queue = []) {
    let shape;
    if (queue.length) shape = this.P.shapes[queue.shift()];
    if (!shape) {
      const pool = this.pool;
      let total = 0;
      for (const [, w] of pool) total += w;
      let x = rng.next() * total;
      for (const [id, w] of pool) {
        x -= w;
        if (x < 0) {
          shape = this.P.shapes[id];
          break;
        }
      }
      shape ||= this.P.shapes[pool[0][0]];
    }
    return { ...shape, color: 1 + rng.int(COLORS) };
  }

  // 3칸이 다 비면 새 블록 3개 (레벨은 남은 블록 수만큼만)
  deal() {
    const n = Math.min(3, this.movesLeft);
    if (n <= 0) return false;
    if (this.classic) {
      // 클래식: 하나도 못 놓는 묶음은 다시 뽑는다 (20번까지). 그래도 안 되면 그대로 (게임 오버)
      let best = null;
      for (let t = 0; t < 20; t++) {
        const set = [this.drawPiece(), this.drawPiece(), this.drawPiece()];
        const fit = set.filter((p) => fitsAnywhere(this.kind, p)).length;
        if (!best || fit > best.fit) best = { set, fit };
        if (fit === 3) break;
      }
      this.tray = best.set;
    } else {
      this.tray = [0, 1, 2].map((i) => (i < n ? this.drawPiece() : null));
    }
    return true;
  }

  canPlace(piece, r, c) {
    return canPlace(this.kind, piece, r, c);
  }

  preview(piece, r, c) {
    return simulate(this.kind, this.gem, piece, r, c, this.rocket, this.hp);
  }

  goalsDone() {
    const g = this.goals;
    if (!Object.keys(g).length) return false;
    for (const [k, v] of Object.entries(g)) {
      if (k === 'score' ? this.score < v.need : v.got < v.need) return false;
    }
    return true;
  }

  // got: { wood, ice, vine, timer, snow, lock } 이번에 없앤 장애물 수
  addCollected(gems, got = {}) {
    const add = { gem: gems, ...got };
    for (const k of GOAL_KEYS) {
      const g = this.goals[k];
      if (g && add[k]) g.got = Math.min(g.need, g.got + add[k]);
    }
  }

  // 지워진 칸 정리 (보석·로켓·얼음·폭탄 숫자 지우기)
  wipe(list) {
    for (const i of list) {
      this.gem[i] = 0;
      this.color[i] = 0;
      this.rocket[i] = 0;
      this.hp[i] = 0;
      this.timer[i] = 0;
    }
  }

  // 지우기 전 칸 정보 (연출용)
  cellInfo(i, extra = false) {
    return { i, kind: this.kind[i], color: this.color[i], gem: this.gem[i] === 1, key: this.gem[i] === 2, rocket: this.rocket[i] === 1, extra };
  }

  // 열쇠를 지웠으면 판의 자물쇠를 모두 연다. 열린 칸 번호 목록
  openLocks(keys) {
    if (!keys) return [];
    const list = [];
    for (let i = 0; i < 64; i++) {
      if (this.kind[i] !== LOCK) continue;
      this.kind[i] = OPEN;
      list.push(i);
    }
    return list;
  }

  // 덩굴 번지기: 덩굴 하나가 옆 빈칸(위아래왼오른쪽)으로 한 칸. 번진 칸 번호 또는 -1
  spreadVine() {
    const cand = [];
    for (let i = 0; i < 64; i++) {
      if (this.kind[i] !== VINE) continue;
      const r = Math.floor(i / N), c = i % N;
      if (r > 0 && !this.kind[i - N]) cand.push(i - N);
      if (r < N - 1 && !this.kind[i + N]) cand.push(i + N);
      if (c > 0 && !this.kind[i - 1]) cand.push(i - 1);
      if (c < N - 1 && !this.kind[i + 1]) cand.push(i + 1);
    }
    // 그 칸을 채워서 줄이 꽉 차 버리는 곳으로는 안 번진다
    const full = (j) => {
      const r = Math.floor(j / N), c = j % N;
      let fr = true, fc = true;
      for (let b = 0; b < N; b++) {
        if (r * N + b !== j && !this.kind[r * N + b]) fr = false;
        if (b * N + c !== j && !this.kind[b * N + c]) fc = false;
      }
      return fr || fc;
    };
    const ok = [...new Set(cand)].filter((j) => !full(j));
    if (!ok.length) return -1;
    const j = ok[this.vrng.int(ok.length)];
    this.kind[j] = VINE;
    return j;
  }

  // 시한폭탄 숫자 줄이기. 0이 된 폭탄 칸 번호 목록
  tickTimers() {
    const boom = [];
    for (let i = 0; i < 64; i++) {
      if (this.kind[i] !== TIMER) continue;
      this.timer[i]--;
      if (this.timer[i] <= 0) boom.push(i);
    }
    return boom;
  }

  count(kind) {
    let n = 0;
    for (let i = 0; i < 64; i++) if (this.kind[i] === kind) n++;
    return n;
  }

  // 블록 놓기. 놓을 수 없으면 null. 결과에 화면 연출에 필요한 것을 모두 담아 돌려준다.
  place(slot, r, c) {
    const piece = this.tray[slot];
    if (this.status !== 'play' || !piece || !this.canPlace(piece, r, c)) return null;
    this.undoState = this.snapshot();
    const sim = simulate(this.kind, this.gem, piece, r, c, this.rocket, this.hp);
    const placed = piece.bomb ? [r * N + c] : piece.cells.map(([dr, dc]) => (r + dr) * N + c + dc);
    // 지워지기 전 칸 정보 (연출용)
    const clearedInfo = sim.cleared.map((i) => {
      const own = placed.includes(i) && !piece.bomb;
      return { ...this.cellInfo(i), kind: own ? BLOCK : this.kind[i], color: own ? piece.color : this.color[i] };
    });
    // 판 바꾸기
    if (!piece.bomb) for (const i of placed) this.color[i] = piece.color;
    this.hp = sim.hp;
    this.wipe(sim.cleared);
    this.kind = sim.k;
    this.tray[slot] = null;

    let points = 0;
    if (piece.bomb) {
      points = sim.cleared.length * SCORE.perBombCell;
    } else {
      this.movesLeft--;
      this.placedCount++;
      points += piece.cells.length * SCORE.perCell;
      if (sim.lines > 0) {
        this.streak++;
        this.miss = 0;
        points += Math.round(SCORE.perLine * sim.lines * sim.lines * (1 + SCORE.streakBonus * (this.streak - 1)));
      } else {
        this.miss++;
        if (this.miss >= MISS_LIMIT) this.streak = 0;
      }
    }
    points += sim.extra * SCORE.perRocketCell;
    this.score += points;
    this.addCollected(sim.gems, sim.got);
    const unlocked = this.openLocks(sim.keys);

    // 덩굴: 아무것도 못 지운 수면 한 칸 번진다
    let spread = -1;
    if (!sim.cleared.length && !sim.cracked.length && !this.goalsDone()) spread = this.spreadVine();
    // 시한폭탄: 블록을 하나 놓을 때마다 1씩 줄어든다
    let boom = [];
    if (!piece.bomb && !this.goalsDone()) boom = this.tickTimers();

    // 한 번에 3줄 이상 → 방금 비운 칸에 폭탄 블록
    let bomb = false;
    if (!piece.bomb && sim.lines >= BOMB_LINES) {
      this.tray[slot] = { ...BOMB };
      bomb = true;
    }

    let dealt = false;
    if (this.tray.every((p) => !p) && !this.goalsDone()) dealt = this.deal();
    if (boom.length) {
      this.status = 'lost';
      this.reason = 'timer';
    }
    this.checkEnd();
    return {
      piece, slot, r, c, placed,
      cleared: clearedInfo, cracked: sim.cracked, rows: sim.rows, cols: sim.cols, lines: sim.lines,
      gems: sim.gems, woods: sim.woods, got: sim.got, points, streak: this.streak, bomb, dealt,
      fired: sim.fired, spread, boom, unlocked,
      status: this.status, reason: this.reason,
    };
  }

  checkEnd() {
    if (this.status !== 'play') return;
    if (!this.classic && this.goalsDone()) {
      this.status = 'won';
      return;
    }
    const left = this.tray.filter(Boolean);
    if (!left.length) {
      this.status = 'lost';
      this.reason = 'moves';
      return;
    }
    if (!left.some((p) => fitsAnywhere(this.kind, p))) {
      this.status = 'lost';
      this.reason = 'space';
    }
  }

  // ---------- 부스터 ----------

  snapshot() {
    return {
      kind: this.kind.slice(), color: this.color.slice(), gem: this.gem.slice(), rocket: this.rocket.slice(),
      hp: this.hp.slice(), timer: this.timer.slice(), vrngS: this.vrng.s,
      movesLeft: this.movesLeft, goals: JSON.parse(JSON.stringify(this.goals)),
      score: this.score, streak: this.streak, miss: this.miss, placedCount: this.placedCount,
      tray: [...this.tray], rngS: this.rng.s, firstQueue: [...this.firstQueue],
      irngS: this.irng.s, smallQueue: [...this.smallQueue],
    };
  }

  applySnap(s) {
    Object.assign(this, {
      kind: s.kind, color: s.color, gem: s.gem, rocket: s.rocket, hp: s.hp, timer: s.timer, movesLeft: s.movesLeft, goals: s.goals,
      score: s.score, streak: s.streak, miss: s.miss, placedCount: s.placedCount, tray: s.tray, firstQueue: s.firstQueue, smallQueue: s.smallQueue,
    });
    this.rng.s = s.rngS;
    this.vrng.s = s.vrngS;
    this.irng.s = s.irngS;
  }

  // 되돌리기: 마지막으로 놓기 전으로. 할 수 없으면 false.
  undo() {
    const s = this.undoState;
    if (!s || this.status !== 'play') return false;
    this.applySnap(s);
    this.undoState = null;
    return true;
  }

  // 칸 여러 개를 직접 지우기 (망치, 한 줄 지우기). 로켓도 터진다. 줄 지우기·연속으로는 치지 않는다.
  clearCells(list) {
    if (this.status !== 'play') return null;
    const mark = new Uint8Array(64);
    for (const i of list) if (breakable(this.kind[i])) mark[i] = 1;
    if (!mark.some(Boolean)) return null;
    const fired = expandRockets(this.kind, this.rocket, mark);
    meltSnow(this.kind, mark);
    const info = [];
    for (let i = 0; i < 64; i++) if (mark[i]) info.push(this.cellInfo(i, mark[i] === 2));
    const m = applyMark(this.kind, this.gem, this.hp, mark);
    this.hp = m.hp;
    const cleared = info.filter((x) => m.cleared.includes(x.i));
    this.wipe(m.cleared);
    this.addCollected(m.gems, m.got);
    const unlocked = this.openLocks(m.keys);
    this.score += cleared.length * SCORE.perCell;
    this.undoState = null;
    this.checkEnd();
    return { cleared, cracked: m.cracked, fired, gems: m.gems, woods: m.woods, got: m.got, unlocked, status: this.status, reason: this.reason };
  }

  hammer(i) {
    return this.clearCells([i]);
  }

  // dir: 'row' 가로줄 / 'col' 세로줄, idx: 몇 번째 줄
  clearLine(dir, idx) {
    const list = [];
    for (let b = 0; b < N; b++) list.push(dir === 'row' ? idx * N + b : b * N + idx);
    return this.clearCells(list);
  }

  // 바꾸기: 손에 든 블록을 새로 뽑는다 (개수는 그대로, 폭탄은 남김). 놓을 수 있는 묶음을 우선.
  shuffle() {
    if (this.status !== 'play') return false;
    const slots = [0, 1, 2].filter((s) => this.tray[s] && !this.tray[s].bomb);
    if (!slots.length) return false;
    let best = null;
    for (let t = 0; t < 20; t++) {
      const set = slots.map(() => this.rollPiece(this.irng));
      const fit = set.filter((p) => fitsAnywhere(this.kind, p)).length;
      if (!best || fit > best.fit) best = { set, fit };
      if (fit === set.length) break;
    }
    slots.forEach((s, k) => (this.tray[s] = best.set[k]));
    this.undoState = null;
    this.checkEnd();
    return true;
  }

  // 시작 부스터. pre = { rocket: 개수, plus3: true, small: true }
  // smallIds: 작은 조각 모양 id 목록, smallCount: 몇 개를 작은 조각으로
  applyPre(pre, { smallIds = [], smallCount = 6 } = {}) {
    const rockets = [];
    if (pre.plus3) this.movesLeft += 3;
    if (pre.small && smallIds.length) {
      for (let k = 0; k < smallCount; k++) this.smallQueue.push(smallIds[this.irng.int(smallIds.length)]);
      // 지금 손에 든 3개도 작은 조각으로 바꾼다
      this.tray = this.tray.map((p) => (p ? { ...this.P.shapes[this.smallQueue.shift()], color: p.color } : p));
    }
    for (let n = 0; n < (pre.rocket || 0); n++) {
      // 가장 많이 찬 줄의 빈칸에 로켓 블록을 놓는다 (줄이 꽉 차지 않게: 빈칸이 2개 이상인 줄)
      let best = null;
      for (let r = 0; r < N; r++) {
        let filled = 0;
        const empty = [];
        for (let c = 0; c < N; c++) (this.kind[r * N + c] ? filled++ : empty.push(r * N + c));
        if (empty.length < 2) continue;
        const score = filled * 10 + r; // 같으면 아래쪽 줄
        if (!best || score > best.score) best = { score, empty };
      }
      if (!best) break;
      const i = best.empty[this.irng.int(best.empty.length)];
      this.kind[i] = BLOCK;
      this.color[i] = 1 + this.irng.int(COLORS);
      this.rocket[i] = 1;
      rockets.push(i);
    }
    this.checkEnd();
    return { rockets };
  }

  // 이어하기 (광고 보고): 블록이 모자랐으면 +5, 가장 꽉 찬 3x3을 비우고, 필요하면 새 블록
  continueRun(addMoves = 5) {
    if (this.status !== 'lost') return null;
    this.continues++;
    this.undoState = null;
    const reason = this.reason;
    this.status = 'play';
    this.reason = null;
    if (!this.classic && reason === 'moves') this.movesLeft += addMoves;
    const sum = { cleared: [], cracked: [], unlocked: [], gems: 0, woods: 0, got: {} };
    this.clearBox(sum);
    // 시한폭탄으로 졌으면 남은 폭탄 숫자를 늘려 준다
    if (reason === 'timer') for (let i = 0; i < 64; i++) if (this.kind[i] === TIMER) this.timer[i] = Math.max(this.timer[i], 0) + addMoves;
    let dealt = false;
    const fits = () => this.tray.some((p) => p && fitsAnywhere(this.kind, p));
    if (!fits()) {
      this.tray = [null, null, null];
      dealt = this.deal();
    }
    // 새 블록도 놓을 곳이 없으면 한 군데씩 더 비운다 (이어하자마자 또 지지 않게)
    for (let t = 0; t < 3 && !fits(); t++) this.clearBox(sum);
    this.checkEnd();
    return { ...sum, dealt, status: this.status, reason: this.reason };
  }

  // 가장 꽉 찬 3x3을 비우고, 비운 것을 sum에 더한다
  clearBox(sum) {
    let best = -1, br = 0, bc = 0;
    for (let r = 0; r <= N - 3; r++)
      for (let c = 0; c <= N - 3; c++) {
        let n = 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (breakable(this.kind[(r + a) * N + c + b])) n++;
        if (n > best) [best, br, bc] = [n, r, c];
      }
    const mark = new Uint8Array(64);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (breakable(this.kind[(br + a) * N + bc + b])) mark[(br + a) * N + bc + b] = 1;
    meltSnow(this.kind, mark);
    const info = [];
    for (let i = 0; i < 64; i++) if (mark[i]) info.push(this.cellInfo(i));
    const m = applyMark(this.kind, this.gem, this.hp, mark);
    this.hp = m.hp;
    sum.cleared.push(...info.filter((x) => m.cleared.includes(x.i)));
    sum.cracked.push(...m.cracked);
    this.wipe(m.cleared);
    this.addCollected(m.gems, m.got);
    sum.unlocked.push(...this.openLocks(m.keys));
    sum.gems += m.gems;
    sum.woods += m.woods;
    for (const [k, n] of Object.entries(m.got)) sum.got[k] = (sum.got[k] || 0) + n;
  }

  emptyCells() {
    let n = 0;
    for (let i = 0; i < 64; i++) if (!this.kind[i]) n++;
    return n;
  }
}
