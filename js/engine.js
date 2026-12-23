// Chess rules: board state, legal moves, make/undo, and game-end detection.
//
// The board is a 0x88 array: square = rank * 16 + file, with a1 = 0 and h8 = 119.
// A square is off the board when (square & 0x88) is not zero.
// Pieces are signed integers: positive for white, negative for black.

export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const WHITE = 1, BLACK = -1;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const VALUES = [0, 100, 320, 330, 500, 900, 20000];

const LETTERS = '.pnbrqk';
const KNIGHT_STEPS = [33, 31, 18, 14, -33, -31, -18, -14];
const DIAGONALS = [17, 15, -17, -15];
const STRAIGHTS = [16, 1, -16, -1];
const ALL_DIRS = [...DIAGONALS, ...STRAIGHTS];

// Castling right bits: 1 = K, 2 = Q, 4 = k, 8 = q.
// Any move that touches one of these squares removes the matching rights.
const RIGHTS_LOST = { 0: 2, 7: 1, 4: 3, 112: 8, 119: 4, 116: 12 };

export const squareName = (sq) => 'abcdefgh'[sq & 15] + ((sq >> 4) + 1);
export const parseSquare = (name) => 'abcdefgh'.indexOf(name[0]) + (Number(name[1]) - 1) * 16;
export const moveToText = (m) => squareName(m.from) + squareName(m.to) + (m.promo ? LETTERS[m.promo] : '');
export const allSquares = Array.from({ length: 128 }, (_, i) => i).filter((sq) => !(sq & 0x88));

export class Position {
  constructor(fen = START_FEN) {
    const [rows, turn, castling, ep, half, full] = fen.trim().split(/\s+/);
    this.board = new Int8Array(128);
    this.kings = { [WHITE]: -1, [BLACK]: -1 };
    rows.split('/').forEach((row, i) => {
      let sq = (7 - i) * 16;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { sq += Number(ch); continue; }
        const type = LETTERS.indexOf(ch.toLowerCase());
        const color = ch === ch.toLowerCase() ? BLACK : WHITE;
        this.board[sq] = type * color;
        if (type === KING) this.kings[color] = sq;
        sq++;
      }
    });
    this.turn = turn === 'b' ? BLACK : WHITE;
    this.castling = 0;
    for (const ch of castling ?? '-') this.castling |= { K: 1, Q: 2, k: 4, q: 8 }[ch] ?? 0;
    this.ep = ep && ep !== '-' ? parseSquare(ep) : -1;
    this.half = Number(half) || 0;
    this.full = Number(full) || 1;
    this.stack = [];
  }

  // Everything that must match for two positions to count as a repetition.
  key() {
    let rows = '';
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 16 + f];
        if (!p) { empty++; continue; }
        if (empty) { rows += empty; empty = 0; }
        rows += p > 0 ? LETTERS[p].toUpperCase() : LETTERS[-p];
      }
      if (empty) rows += empty;
      if (r) rows += '/';
    }
    const rights = ['K', 'Q', 'k', 'q'].filter((_, i) => this.castling & (1 << i)).join('') || '-';
    return `${rows} ${this.turn === WHITE ? 'w' : 'b'} ${rights} ${this.ep < 0 ? '-' : squareName(this.ep)}`;
  }

  fen() { return `${this.key()} ${this.half} ${this.full}`; }

  // Squares holding pieces of `color` that attack `sq`. With `first`, stop at one.
  attackers(sq, color, first = false) {
    const b = this.board, found = [];
    for (const d of [15, 17]) {
      const from = sq - d * color;
      if (!(from & 0x88) && b[from] === PAWN * color) { found.push(from); if (first) return found; }
    }
    for (const d of KNIGHT_STEPS) {
      const from = sq + d;
      if (!(from & 0x88) && b[from] === KNIGHT * color) { found.push(from); if (first) return found; }
    }
    for (let i = 0; i < 8; i++) {
      const slider = i < 4 ? BISHOP : ROOK;
      let from = sq + ALL_DIRS[i], steps = 1;
      while (!(from & 0x88)) {
        const p = b[from] * color;
        if (p) {
          if (p === slider || p === QUEEN || (p === KING && steps === 1)) { found.push(from); if (first) return found; }
          break;
        }
        from += ALL_DIRS[i];
        steps++;
      }
    }
    return found;
  }

  isAttacked(sq, color) { return this.attackers(sq, color, true).length > 0; }
  inCheck(color = this.turn) { return this.isAttacked(this.kings[color], -color); }

  // Moves that follow how pieces move, before checking king safety.
  pseudoMoves(capturesOnly = false) {
    const b = this.board, us = this.turn, moves = [];
    const add = (from, to, extra) => moves.push({ from, to, piece: b[from], captured: b[to], promo: 0, kind: '', ...extra });
    const addPawn = (from, to, extra) => {
      const rank = to >> 4;
      if (rank === 0 || rank === 7) for (const promo of [QUEEN, KNIGHT, ROOK, BISHOP]) add(from, to, { promo });
      else add(from, to, extra);
    };

    for (const from of allSquares) {
      const type = b[from] * us;
      if (type <= 0) continue;

      if (type === PAWN) {
        for (const d of [15, 17]) {
          const to = from + d * us;
          if (to & 0x88) continue;
          if (b[to] * us < 0) addPawn(from, to);
          else if (to === this.ep) add(from, to, { captured: -us * PAWN, kind: 'ep' });
        }
        const one = from + 16 * us;
        if (!b[one] && !(one & 0x88)) {
          const promotes = one >> 4 === 0 || one >> 4 === 7;
          if (!capturesOnly || promotes) addPawn(from, one);
          const two = one + 16 * us;
          if (!capturesOnly && from >> 4 === (us === WHITE ? 1 : 6) && !b[two]) add(from, two, { kind: 'double' });
        }
        continue;
      }

      const dirs = type === KNIGHT ? KNIGHT_STEPS : type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : ALL_DIRS;
      const slides = type === BISHOP || type === ROOK || type === QUEEN;
      for (const d of dirs) {
        let to = from + d;
        while (!(to & 0x88)) {
          if (b[to] * us > 0) break;
          if (b[to] || !capturesOnly) add(from, to);
          if (b[to] || !slides) break;
          to += d;
        }
      }

      if (type === KING && !capturesOnly) {
        const home = us === WHITE ? 4 : 116;
        const rights = us === WHITE ? this.castling : this.castling >> 2;
        if (from === home && rights & 3 && !this.isAttacked(home, -us)) {
          if (rights & 1 && !b[home + 1] && !b[home + 2] && !this.isAttacked(home + 1, -us)) add(from, home + 2, { kind: 'castle' });
          if (rights & 2 && !b[home - 1] && !b[home - 2] && !b[home - 3] && !this.isAttacked(home - 1, -us)) add(from, home - 2, { kind: 'castle' });
        }
      }
    }
    return moves;
  }

  legalMoves(capturesOnly = false) {
    const us = this.turn;
    return this.pseudoMoves(capturesOnly).filter((m) => {
      this.make(m);
      const safe = !this.isAttacked(this.kings[us], -us);
      this.undo();
      return safe;
    });
  }

  make(m) {
    const b = this.board, us = this.turn;
    this.stack.push({ m, castling: this.castling, ep: this.ep, half: this.half });
    b[m.from] = 0;
    b[m.to] = m.promo ? m.promo * us : m.piece;
    if (m.kind === 'ep') b[m.to - 16 * us] = 0;
    if (m.kind === 'castle') {
      const [rookFrom, rookTo] = rookSquares(m);
      b[rookTo] = b[rookFrom];
      b[rookFrom] = 0;
    }
    if (m.piece * us === KING) this.kings[us] = m.to;
    this.castling &= ~((RIGHTS_LOST[m.from] ?? 0) | (RIGHTS_LOST[m.to] ?? 0));
    this.ep = -1;
    if (m.kind === 'double') {
      // Only record en passant when an enemy pawn is actually beside the pawn.
      const beside = [m.to - 1, m.to + 1].some((sq) => !(sq & 0x88) && b[sq] === -us * PAWN);
      if (beside) this.ep = m.from + 16 * us;
    }
    this.half = m.captured || m.piece * us === PAWN ? 0 : this.half + 1;
    if (us === BLACK) this.full++;
    this.turn = -us;
  }

  undo() {
    const { m, castling, ep, half } = this.stack.pop();
    const b = this.board, us = -this.turn;
    this.turn = us;
    if (us === BLACK) this.full--;
    this.castling = castling;
    this.ep = ep;
    this.half = half;
    b[m.from] = m.piece;
    b[m.to] = m.kind === 'ep' ? 0 : m.captured;
    if (m.kind === 'ep') b[m.to - 16 * us] = m.captured;
    if (m.kind === 'castle') {
      const [rookFrom, rookTo] = rookSquares(m);
      b[rookFrom] = b[rookTo];
      b[rookTo] = 0;
    }
    if (m.piece * us === KING) this.kings[us] = m.from;
    return m;
  }

  // Neither side has enough pieces left to ever give checkmate.
  insufficientMaterial() {
    const minors = [];
    for (const sq of allSquares) {
      const type = Math.abs(this.board[sq]);
      if (!type || type === KING) continue;
      if (type !== KNIGHT && type !== BISHOP) return false;
      minors.push({ type, shade: ((sq >> 4) + (sq & 15)) & 1 });
    }
    return minors.length <= 1 || minors.every((p) => p.type === BISHOP && p.shade === minors[0].shade);
  }

  // Pieces of `color` that could be lost: attacked by something cheaper, or attacked and unprotected.
  piecesInDanger(color) {
    return allSquares.filter((sq) => {
      const type = this.board[sq] * color;
      if (type <= 0) return false;
      const attackers = this.attackers(sq, -color);
      if (!attackers.length) return false;
      if (type === KING) return true;
      const cheapest = Math.min(...attackers.map((from) => VALUES[Math.abs(this.board[from])]));
      // A king cannot take a protected piece, so it only threatens unprotected ones.
      return cheapest < VALUES[type] || !this.isAttacked(sq, color);
    });
  }
}

export const rookSquares = (m) => (m.to > m.from ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1]);

// A full game: the position plus its history, so repetition can be detected.
export class Game {
  constructor(moves = []) {
    this.pos = new Position();
    this.moves = [];
    this.keys = [this.pos.key()];
    for (const text of moves) {
      const move = this.pos.legalMoves().find((m) => moveToText(m) === text);
      if (!move) throw new Error(`Illegal move in saved game: ${text}`);
      this.play(move);
    }
  }

  get turn() { return this.pos.turn; }

  play(move) {
    this.pos.make(move);
    this.moves.push(move);
    this.keys.push(this.pos.key());
  }

  undo() {
    if (!this.moves.length) return null;
    this.keys.pop();
    this.moves.pop();
    return this.pos.undo();
  }

  // '' while the game is on, otherwise why it ended.
  result() {
    if (!this.pos.legalMoves().length) return this.pos.inCheck() ? 'checkmate' : 'stalemate';
    if (this.pos.insufficientMaterial()) return 'material';
    if (this.pos.half >= 100) return 'fifty';
    const now = this.keys.at(-1);
    if (this.keys.filter((k) => k === now).length >= 3) return 'repetition';
    return '';
  }

  toJSON() { return this.moves.map(moveToText); }
}
