import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, Game, START_FEN, WHITE, BLACK, moveToText, parseSquare, squareName } from '../js/engine.js';

function perft(pos, depth) {
  const moves = pos.legalMoves();
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) { pos.make(m); n += perft(pos, depth - 1); pos.undo(); }
  return n;
}

// Published move counts. They cover castling, en passant, promotion, pins and checks.
const PERFT = [
  ['start', START_FEN, [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['tricky', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
];
for (const [name, fen, counts] of PERFT) {
  test(`perft: ${name}`, () => {
    const pos = new Position(fen);
    counts.forEach((n, i) => assert.equal(perft(pos, i + 1), n, `depth ${i + 1}`));
    assert.equal(pos.fen(), fen, 'undo restores the position');
  });
}

const play = (...moves) => new Game(moves);

test("fool's mate is checkmate", () => {
  assert.equal(play('f2f3', 'e7e5', 'g2g4', 'd8h4').result(), 'checkmate');
});

test('stalemate and bare kings are draws', () => {
  const game = new Game();
  game.pos = new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.equal(game.result(), 'stalemate');
  game.pos = new Position('7k/8/6K1/8/8/8/8/8 b - - 0 1');
  assert.equal(game.result(), 'material');
  game.pos = new Position('7k/8/6K1/8/8/8/8/R7 b - - 100 80');
  assert.equal(game.result(), 'fifty');
});

test('threefold repetition is a draw, and undo takes it back', () => {
  const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  const game = play(...shuffle, ...shuffle);
  assert.equal(game.result(), 'repetition');
  game.undo();
  assert.equal(game.result(), '');
});

test('saved games restore, and illegal saves are rejected', () => {
  const game = play('e2e4', 'd7d5', 'e4d5', 'd8d5');
  assert.equal(new Game(game.toJSON()).pos.fen(), game.pos.fen());
  assert.throws(() => play('e2e5'), /Illegal/);
});

test('cannot castle through check', () => {
  const castles = (fen) => new Position(fen).legalMoves().filter((m) => m.kind === 'castle').map(moveToText);
  assert.deepEqual(castles('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1').sort(), ['e1c1', 'e1g1']);
  assert.deepEqual(castles('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1'), ['e1c1']);
  assert.deepEqual(castles('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1').sort(), ['e1c1', 'e1g1'], 'b1 may be attacked');
});

test('worried pieces: attacked and unprotected, or attacked by something cheaper', () => {
  const danger = (fen, color) => new Position(fen).piecesInDanger(color).map(squareName);
  assert.deepEqual(danger(START_FEN, WHITE), []);
  assert.deepEqual(danger('4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1', WHITE), ['e4']);
  assert.deepEqual(danger('4k3/8/8/3p4/4N3/3P4/8/4K3 w - - 0 1', WHITE), ['e4'], 'protected, but worth more than a pawn');
  assert.deepEqual(danger('4k3/8/4r3/8/4P3/3P4/8/4K3 w - - 0 1', WHITE), [], 'protected pawn is calm');
  assert.deepEqual(danger('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', BLACK), ['e8'], 'king in check');
});

test('square names round-trip', () => {
  for (const name of ['a1', 'h1', 'e4', 'a8', 'h8']) assert.equal(squareName(parseSquare(name)), name);
});
