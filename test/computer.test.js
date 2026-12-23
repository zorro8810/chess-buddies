import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createComputer } from '../js/computer.js';
import { Position, START_FEN, moveToText } from '../js/engine.js';

const legal = new Position(START_FEN).legalMoves().map(moveToText);

// A pretend Web Worker. `behave` decides what happens after each message.
function fakeWorker(behave) {
  const worker = { started: 0, ended: 0 };
  const start = () => {
    worker.started++;
    const w = {
      terminate: () => { worker.ended++; },
      postMessage: (data) => setTimeout(() => behave(w, data)),
    };
    return w;
  };
  return { worker, start };
}

test('the buddy answers through the worker', async () => {
  const { start } = fakeWorker((w, { id }) => w.onmessage({ data: { id, move: 'e2e4' } }));
  assert.equal(await createComputer(start)(START_FEN, 'chick', []), 'e2e4');
});

test('the buddy still moves when the worker fails to load', async () => {
  const { worker, start } = fakeWorker((w) => w.onerror(new Event('error')));
  const ask = createComputer(start);
  assert.ok(legal.includes(await ask(START_FEN, 'chick', [])));
  assert.ok(legal.includes(await ask(START_FEN, 'fox', [])));
  assert.equal(worker.started, 2, 'tries the worker again on the next move');
  assert.equal(worker.ended, 2);
});

test('the buddy still moves when workers are not available', async () => {
  const ask = createComputer(() => { throw new ReferenceError('Worker is not defined'); });
  assert.ok(legal.includes(await ask(START_FEN, 'bunny', [])));
});
test('a hint comes back through the worker and without it', async () => {
  const { start } = fakeWorker((w, { id, level }) => w.onmessage({ data: { id, move: level === 'hint' ? 'd2d4' : null } }));
  assert.equal(await createComputer(start)(START_FEN, 'hint', []), 'd2d4');
  const noWorker = createComputer(() => { throw new ReferenceError('Worker is not defined'); });
  assert.ok(legal.includes(await noWorker(START_FEN, 'hint', [])));
});
test('a request still answers when the page cannot work out a move either', async () => {
  const { start } = fakeWorker((w) => w.onerror(new Event('error')));
  const ask = createComputer(start, () => { throw new TypeError('bad level'); });
  assert.equal(await ask(START_FEN, 'nope', []), null);
});
test('every call in main.js passes the position, the level and the seen positions', () => {
  const main = readFileSync(fileURLToPath(new URL('../js/main.js', import.meta.url)), 'utf8');
  const calls = [...main.matchAll(/askComputer\(((?:[^()]|\([^()]*\))*)\)/g)].map((m) => m[1]);
  assert.ok(calls.length >= 2, 'finds the buddy move and the hint');
  for (const args of calls) assert.match(args, /^game\.pos\.fen\(\), [^,]+, game\.keys$/, `askComputer(${args})`);
});
