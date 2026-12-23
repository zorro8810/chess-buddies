import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseMove, LEVELS } from '../js/ai.js';
import { Game, Position, START_FEN, WHITE, moveToText } from '../js/engine.js';

// Repeatable random numbers, so a failure can be reproduced.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('every buddy plays legal moves', () => {
  const fens = [START_FEN, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', '8/P6k/8/8/8/8/8/K7 w - - 0 1'];
  for (const fen of fens) {
    const legal = new Position(fen).legalMoves().map(moveToText);
    for (const level of [...Object.keys(LEVELS), 'hint']) assert.ok(legal.includes(chooseMove(fen, level)), `${level} in ${fen}`);
  }
});

test('no move when the game is over', () => {
  assert.equal(chooseMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'owl'), null);
});

test('strong buddies and hints find mate in one', () => {
  for (const level of ['fox', 'owl', 'hint']) assert.equal(chooseMove('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', level), 'a1a8', level);
});

test('strong buddies and hints do not take a protected pawn with the queen', () => {
  const fen = '4k3/2p5/3p4/8/8/8/3Q4/4K3 w - - 0 1';
  for (const level of ['fox', 'owl', 'hint']) assert.notEqual(chooseMove(fen, level), 'd2d6', level);
});

test('each buddy is stronger than the one before it', () => {
  const pairs = [['chick', 'bunny'], ['bunny', 'fox']];
  for (const [weak, strong] of pairs) {
    const random = seeded(7);
    let points = 0;
    const games = 12;
    for (let g = 0; g < games; g++) {
      const game = new Game();
      const strongSide = g % 2 ? WHITE : -WHITE;
      while (!game.result() && game.moves.length < 160) {
        const text = chooseMove(game.pos.fen(), game.turn === strongSide ? strong : weak, game.keys, random);
        game.play(game.pos.legalMoves().find((m) => moveToText(m) === text));
      }
      if (game.result() === 'checkmate') points += game.turn === strongSide ? 0 : 1;
      else points += 0.5;
    }
    assert.ok(points >= games * 0.7, `${strong} scored ${points}/${games} against ${weak}`);
  }
});
