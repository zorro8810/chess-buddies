// The computer opponents. One search, four personalities.
import { Position, VALUES, WHITE, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, allSquares, moveToText } from './engine.js';

// depth:  how many moves ahead to look
// noise:  random points added to each move, so weaker buddies misjudge moves
// silly:  chance of playing any legal move at all
export const LEVELS = {
  chick: { depth: 1, noise: 260, silly: 0.4, quiet: false },
  bunny: { depth: 1, noise: 90, silly: 0.12, quiet: true },
  fox: { depth: 2, noise: 30, silly: 0, quiet: true },
  owl: { depth: 6, noise: 0, silly: 0, quiet: true, timeMs: 1200 },
};
const HINT = { depth: 4, noise: 0, silly: 0, quiet: true, timeMs: 900 };

const MATE = 100000;
const OUT_OF_TIME = Symbol('out of time');

// Square bonuses from white's side, rank 8 first.
const TABLES = {
  [PAWN]: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [KNIGHT]: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [BISHOP]: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [ROOK]: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [QUEEN]: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [KING]: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};

const fromCentre = (sq) => Math.max(3 - (sq & 15), (sq & 15) - 4) + Math.max(3 - (sq >> 4), (sq >> 4) - 4);

// Score in hundredths of a pawn, from the side to move.
export function evaluate(pos) {
  let score = 0, heavy = 0;
  const material = { 1: 0, '-1': 0 };
  for (const sq of allSquares) {
    const p = pos.board[sq];
    if (!p) continue;
    const color = p > 0 ? 1 : -1, type = p * color;
    if (type === KING) continue;
    const rank = sq >> 4, row = color === WHITE ? 7 - rank : rank;
    score += color * (VALUES[type] + TABLES[type][row * 8 + (sq & 15)]);
    material[color] += VALUES[type];
    if (type !== PAWN) heavy += VALUES[type];
  }
  const endgame = heavy < 1800;
  for (const color of [1, -1]) {
    const sq = pos.kings[color], rank = sq >> 4, row = color === WHITE ? 7 - rank : rank;
    score += color * (endgame ? -8 * fromCentre(sq) : TABLES[KING][row * 8 + (sq & 15)]);
  }
  // When clearly winning an endgame, push the losing king to the edge and bring our king closer.
  const lead = material[1] - material[-1];
  if (endgame && Math.abs(lead) >= 400) {
    const winner = lead > 0 ? 1 : -1, a = pos.kings[1], b = pos.kings[-1];
    const gap = Math.abs((a & 15) - (b & 15)) + Math.abs((a >> 4) - (b >> 4));
    score += winner * (15 * fromCentre(pos.kings[-winner]) + 6 * (14 - gap));
  }
  return score * pos.turn;
}

const exchangeGuess = (m) => (m.captured ? 10 * VALUES[Math.abs(m.captured)] - VALUES[Math.abs(m.piece)] : 0) + VALUES[m.promo];
const bestFirst = (moves) => moves.sort((a, b) => exchangeGuess(b) - exchangeGuess(a));

function calm(pos, alpha, beta, clock) {
  tick(clock);
  const still = evaluate(pos);
  if (still >= beta) return still;
  alpha = Math.max(alpha, still);
  for (const m of bestFirst(pos.legalMoves(true))) {
    pos.make(m);
    const score = -calm(pos, -beta, -alpha, clock);
    pos.undo();
    if (score >= beta) return score;
    alpha = Math.max(alpha, score);
  }
  return alpha;
}

function search(pos, depth, alpha, beta, ply, clock, quiet) {
  tick(clock);
  const moves = pos.legalMoves();
  if (!moves.length) return pos.inCheck() ? -MATE + ply : 0;
  if (pos.half >= 100 || pos.insufficientMaterial()) return 0;
  if (depth <= 0) return quiet ? calm(pos, alpha, beta, clock) : evaluate(pos);
  for (const m of bestFirst(moves)) {
    pos.make(m);
    const score = -search(pos, depth - 1, -beta, -alpha, ply + 1, clock, quiet);
    pos.undo();
    if (score >= beta) return score;
    alpha = Math.max(alpha, score);
  }
  return alpha;
}

function tick(clock) {
  if (clock.end && (++clock.nodes & 255) === 0 && Date.now() > clock.end) throw OUT_OF_TIME;
}

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Pick a move for `level` ('chick' | 'bunny' | 'fox' | 'owl' | 'hint'). Returns text such as 'e2e4'.
// `keys` are the positions already seen in the game, used to steer away from repeating them.
export function chooseMove(fen, level, keys = [], random = Math.random) {
  const { depth, noise, silly, quiet, timeMs } = level === 'hint' ? HINT : LEVELS[level];
  const pos = new Position(fen);
  let moves = shuffle(pos.legalMoves(), random);
  if (!moves.length) return null;
  if (random() < silly) return moveToText(moves[0]);
  bestFirst(moves);

  const repeats = new Set(moves.filter((m) => {
    pos.make(m);
    const key = pos.key();
    pos.undo();
    return keys.filter((k) => k === key).length >= 2;
  }));

  const clock = { end: timeMs ? Date.now() + timeMs : 0, nodes: 0 };
  let best = moves[0];
  for (let d = timeMs ? 1 : depth; d <= depth; d++) {
    const base = pos.stack.length;
    let top = -Infinity, topMove = null;
    try {
      for (const m of moves) {
        pos.make(m);
        // Noisy levels need a true score for every move, so they search with a full window.
        const floor = noise ? -Infinity : top;
        const score = (repeats.has(m) ? 0 : -search(pos, d - 1, -Infinity, -floor, 1, clock, quiet)) + random() * noise;
        pos.undo();
        if (score > top) { top = score; topMove = m; }
      }
    } catch (err) {
      if (err !== OUT_OF_TIME) throw err;
      while (pos.stack.length > base) pos.undo();
      // The first move searched is the previous best, so a partial result is still an improvement.
      if (topMove) best = topMove;
      break;
    }
    best = topMove;
    moves = [best, ...moves.filter((m) => m !== best)];
    if (Math.abs(top) > MATE - 100) break;
  }
  return moveToText(best);
}
