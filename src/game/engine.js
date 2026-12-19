// 게임 규칙 (그림 없이 규칙만). 게임 화면(GameScene)과 자동 플레이 검사(scripts/)가 같은 규칙을 쓴다.
// 판은 8x8 = 64칸을 한 줄로 펼친 배열. 칸 번호 i = 행 * 8 + 열.
//   kind: 0 빈칸, 1 블록, 2 나무 상자
//   color: 블록 색 (1~7)
//   gem: 1이면 보석이 박힌 칸 (블록이나 나무 상자 안)

export const N = 8;
export const EMPTY = 0, BLOCK = 1, WOOD = 2;
export const COLORS = 7;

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
export function parseBoard(rows, rng) {
  const kind = new Int8Array(64), color = new Int8Array(64), gem = new Uint8Array(64);
  for (let r = 0; r < N; r++) {
    const row = rows?.[r] || '........';
    for (let c = 0; c < N; c++) {
      const ch = row[c] || '.';
      const i = r * N + c;
      if (ch === 'b' || ch === 'g') {
        kind[i] = BLOCK;
        color[i] = 1 + rng.int(COLORS);
        gem[i] = ch === 'g' ? 1 : 0;
      } else if (ch === 'w' || ch === 'v') {
        kind[i] = WOOD;
        gem[i] = ch === 'v' ? 1 : 0;
      }
    }
  }
  return { kind, color, gem };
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
        for (const j of [r * N + b, b * N + c]) if (!mark[j] && k[j] !== EMPTY) mark[j] = 2;
      }
    }
  }
  return fired;
}

export function simulate(kind, gem, piece, r, c, rocket = null) {
  const k = kind.slice();
  if (piece.bomb) {
    const mark = new Uint8Array(64);
    for (let rr = r - 1; rr <= r + 1; rr++)
      for (let cc = c - 1; cc <= c + 1; cc++) {
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
        const i = rr * N + cc;
        if (k[i] !== EMPTY) mark[i] = 1;
      }
    const fired = expandRockets(k, rocket, mark);
    const cleared = [];
    let gems = 0, woods = 0, extra = 0;
    for (let i = 0; i < 64; i++) {
      if (!mark[i]) continue;
      cleared.push(i);
      if (mark[i] === 2) extra++;
      if (gem[i]) gems++;
      if (k[i] === WOOD) woods++;
      k[i] = EMPTY;
    }
    return { k, rows: [], cols: [], cleared, gems, woods, lines: 0, fired, extra };
  }
  for (const [dr, dc] of piece.cells) k[(r + dr) * N + c + dc] = BLOCK;
  const rows = [], cols = [];
  for (let a = 0; a < N; a++) {
    let fr = true, fc = true;
    for (let b = 0; b < N; b++) {
      if (k[a * N + b] === EMPTY) fr = false;
      if (k[b * N + a] === EMPTY) fc = false;
    }
    if (fr) rows.push(a);
    if (fc) cols.push(a);
  }
  const mark = new Uint8Array(64);
  for (const rr of rows) for (let b = 0; b < N; b++) mark[rr * N + b] = 1;
  for (const cc of cols) for (let b = 0; b < N; b++) mark[b * N + cc] = 1;
  const fired = expandRockets(k, rocket, mark);
  const cleared = [];
  let gems = 0, woods = 0, extra = 0;
  for (let i = 0; i < 64; i++) {
    if (!mark[i]) continue;
    cleared.push(i);
    if (mark[i] === 2) extra++;
    if (gem[i]) gems++;
    if (k[i] === WOOD) woods++;
    k[i] = EMPTY;
  }
  return { k, rows, cols, cleared, gems, woods, lines: rows.length + cols.length, fired, extra };
}

// ---------- 한 판 ----------

export class PuzzleGame {
  // level: data/levels.json의 레벨 하나 (없으면 클래식 모드)
  constructor({ level = null, pieces, seed = 1 }) {
    this.P = pieces;
    this.classic = !level;
    this.level = level;
    this.rng = new Rng(level ? level.seed : seed);
    const b = parseBoard(level?.board, this.rng);
    this.kind = b.kind;
    this.color = b.color;
    this.gem = b.gem;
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
    this.reason = null; // 졌을 때: moves(블록을 다 씀) / space(놓을 곳 없음)
    this.tray = [null, null, null];
    this.firstQueue = [...(level?.firstPieces || [])];
    this.deal();
  }

  get pool() {
    if (this.level) return this.P.pools[this.level.pool || 'normal'];
    // 클래식: 점수가 오를수록 어려운 비율표
    return this.P.pools[this.score < 1500 ? 'easy' : this.score < 5000 ? 'normal' : 'hard'];
  }

  drawPiece() {
    let shape;
    if (this.firstQueue.length) shape = this.P.shapes[this.firstQueue.shift()];
    if (!shape) {
      const pool = this.pool;
      let total = 0;
      for (const [, w] of pool) total += w;
      let x = this.rng.next() * total;
      for (const [id, w] of pool) {
        x -= w;
        if (x < 0) {
          shape = this.P.shapes[id];
          break;
        }
      }
      shape ||= this.P.shapes[pool[0][0]];
    }
    return { ...shape, color: 1 + this.rng.int(COLORS) };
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
    return simulate(this.kind, this.gem, piece, r, c, this.rocket);
  }

  goalsDone() {
    const g = this.goals;
    if (!Object.keys(g).length) return false;
    for (const [k, v] of Object.entries(g)) {
      if (k === 'score' ? this.score < v.need : v.got < v.need) return false;
    }
    return true;
  }

  addCollected(gems, woods) {
    if (this.goals.gem) this.goals.gem.got = Math.min(this.goals.gem.need, this.goals.gem.got + gems);
    if (this.goals.wood) this.goals.wood.got = Math.min(this.goals.wood.need, this.goals.wood.got + woods);
  }

  // 블록 놓기. 놓을 수 없으면 null. 결과에 화면 연출에 필요한 것을 모두 담아 돌려준다.
  place(slot, r, c) {
    const piece = this.tray[slot];
    if (this.status !== 'play' || !piece || !this.canPlace(piece, r, c)) return null;
    this.undoState = this.snapshot();
    const sim = simulate(this.kind, this.gem, piece, r, c, this.rocket);
    const placed = piece.bomb ? [r * N + c] : piece.cells.map(([dr, dc]) => (r + dr) * N + c + dc);
    // 지워지기 전 칸 정보 (연출용)
    const clearedInfo = sim.cleared.map((i) => ({
      i,
      kind: placed.includes(i) && !piece.bomb ? BLOCK : this.kind[i],
      color: placed.includes(i) && !piece.bomb ? piece.color : this.color[i],
      gem: this.gem[i] === 1,
      rocket: this.rocket[i] === 1,
      extra: false,
    }));
    // 판 바꾸기
    if (!piece.bomb) for (const i of placed) this.color[i] = piece.color;
    for (const i of sim.cleared) {
      this.gem[i] = 0;
      this.color[i] = 0;
      this.rocket[i] = 0;
    }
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
    this.addCollected(sim.gems, sim.woods);

    // 한 번에 3줄 이상 → 방금 비운 칸에 폭탄 블록
    let bomb = false;
    if (!piece.bomb && sim.lines >= BOMB_LINES) {
      this.tray[slot] = { ...BOMB };
      bomb = true;
    }

    let dealt = false;
    if (this.tray.every((p) => !p) && !this.goalsDone()) dealt = this.deal();
    this.checkEnd();
    return {
      piece, slot, r, c, placed,
      cleared: clearedInfo, rows: sim.rows, cols: sim.cols, lines: sim.lines,
      gems: sim.gems, woods: sim.woods, points, streak: this.streak, bomb, dealt,
      fired: sim.fired,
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
      movesLeft: this.movesLeft, goals: JSON.parse(JSON.stringify(this.goals)),
      score: this.score, streak: this.streak, miss: this.miss, placedCount: this.placedCount,
      tray: [...this.tray], rngS: this.rng.s, firstQueue: [...this.firstQueue],
    };
  }

  applySnap(s) {
    Object.assign(this, {
      kind: s.kind, color: s.color, gem: s.gem, rocket: s.rocket, movesLeft: s.movesLeft, goals: s.goals,
      score: s.score, streak: s.streak, miss: s.miss, placedCount: s.placedCount, tray: s.tray, firstQueue: s.firstQueue,
    });
    this.rng.s = s.rngS;
  }

  // 되돌리기: 마지막으로 놓기 전으로. 할 수 없으면 false.
  undo() {
    const s = this.undoState;
    if (!s || this.status !== 'play') return false;
    this.applySnap(s);
    this.undoState = null;
    return true;
  }

  // ---------- 하던 판 저장 (폰이 게임을 꺼 버려도 그대로 이어서 하려고) ----------

  toSave() {
    const pack = (s) => ({
      ...s, kind: Array.from(s.kind), color: Array.from(s.color), gem: Array.from(s.gem), rocket: Array.from(s.rocket),
      movesLeft: s.movesLeft === Infinity ? null : s.movesLeft,
    });
    return {
      ...pack(this.snapshot()), undo: this.undoState ? pack(this.undoState) : null,
      continues: this.continues, status: this.status, reason: this.reason,
    };
  }

  loadSave(d) {
    const unpack = (s) => ({
      ...s, kind: Int8Array.from(s.kind), color: Int8Array.from(s.color), gem: Uint8Array.from(s.gem), rocket: Uint8Array.from(s.rocket),
      movesLeft: s.movesLeft ?? Infinity,
    });
    this.applySnap(unpack(d));
    this.undoState = d.undo ? unpack(d.undo) : null;
    this.continues = d.continues || 0;
    this.status = d.status || 'play';
    this.reason = d.reason || null;
  }

  // 칸 여러 개를 직접 지우기 (망치, 한 줄 지우기). 로켓도 터진다. 줄 지우기·연속으로는 치지 않는다.
  clearCells(list) {
    if (this.status !== 'play') return null;
    const mark = new Uint8Array(64);
    for (const i of list) if (this.kind[i] !== EMPTY) mark[i] = 1;
    if (!mark.some(Boolean)) return null;
    const fired = expandRockets(this.kind, this.rocket, mark);
    const cleared = [];
    let gems = 0, woods = 0;
    for (let i = 0; i < 64; i++) {
      if (!mark[i]) continue;
      cleared.push({ i, kind: this.kind[i], color: this.color[i], gem: this.gem[i] === 1, rocket: this.rocket[i] === 1, extra: mark[i] === 2 });
      if (this.gem[i]) gems++;
      if (this.kind[i] === WOOD) woods++;
      this.kind[i] = EMPTY;
      this.gem[i] = 0;
      this.color[i] = 0;
      this.rocket[i] = 0;
    }
    this.addCollected(gems, woods);
    this.score += cleared.length * SCORE.perCell;
    this.undoState = null;
    this.checkEnd();
    return { cleared, fired, gems, woods, status: this.status, reason: this.reason };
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
      const set = slots.map(() => this.drawPiece());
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
      const q = [];
      for (let k = 0; k < smallCount; k++) q.push(smallIds[this.rng.int(smallIds.length)]);
      // 지금 손에 든 3개도 작은 조각으로 다시 뽑는다
      this.firstQueue = q;
      this.tray = this.tray.map((p) => (p ? this.drawPiece() : p));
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
      const i = best.empty[this.rng.int(best.empty.length)];
      this.kind[i] = BLOCK;
      this.color[i] = 1 + this.rng.int(COLORS);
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
    let best = -1, br = 0, bc = 0;
    for (let r = 0; r <= N - 3; r++)
      for (let c = 0; c <= N - 3; c++) {
        let n = 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (this.kind[(r + a) * N + c + b]) n++;
        if (n > best) [best, br, bc] = [n, r, c];
      }
    const cleared = [];
    let gems = 0, woods = 0;
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const i = (br + a) * N + bc + b;
        if (!this.kind[i]) continue;
        cleared.push({ i, kind: this.kind[i], color: this.color[i], gem: this.gem[i] === 1, rocket: false });
        if (this.gem[i]) gems++;
        if (this.kind[i] === WOOD) woods++;
        this.kind[i] = EMPTY;
        this.gem[i] = 0;
        this.color[i] = 0;
        this.rocket[i] = 0;
      }
    this.addCollected(gems, woods);
    let dealt = false;
    const left = this.tray.filter(Boolean);
    if (!left.length || !left.some((p) => fitsAnywhere(this.kind, p))) {
      this.tray = [null, null, null];
      dealt = this.deal();
    }
    this.checkEnd();
    return { cleared, gems, woods, dealt, status: this.status, reason: this.reason };
  }

  emptyCells() {
    let n = 0;
    for (let i = 0; i < 64; i++) if (!this.kind[i]) n++;
    return n;
  }
}
