// Runs the computer opponent off the main thread so animations stay smooth.
import { chooseMove } from './ai.js';

self.onmessage = ({ data: { id, fen, level, keys } }) => {
  self.postMessage({ id, move: chooseMove(fen, level, keys) });
};
