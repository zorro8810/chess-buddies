// Asks a buddy for its move. The thinking runs in a Web Worker so animations stay smooth.
// If the worker cannot start or fails (for example its file did not load), the move is
// worked out on the page instead, so the buddy never gets stuck.
import { chooseMove } from './ai.js';

const startWorker = () => new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });

export function createComputer(start = startWorker, thinkHere = chooseMove) {
  let worker = null;
  const replies = new Map(); // id -> { job, done }
  let requestId = 0;

  function giveUp() {
    worker?.terminate();
    worker = null; // the next move tries the worker again
    for (const [id, { job, done }] of replies) {
      replies.delete(id);
      try {
        done(thinkHere(...job));
      } catch {
        done(null); // no move rather than a request that never answers
      }
    }
  }

  return (fen, level, keys) => new Promise((done) => {
    const id = ++requestId;
    replies.set(id, { job: [fen, level, keys], done });
    try {
      if (!worker) {
        worker = start();
        worker.onmessage = ({ data }) => { replies.get(data.id)?.done(data.move); replies.delete(data.id); };
        worker.onerror = worker.onmessageerror = giveUp;
      }
      worker.postMessage({ id, fen, level, keys });
    } catch {
      giveUp();
    }
  });
}
