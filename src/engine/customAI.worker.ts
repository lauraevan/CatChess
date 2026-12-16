// Runs the custom-piece brain off the main thread.
import { chooseCustomMove } from './customAI';
import type { CState } from './customRules';

self.onmessage = (e: MessageEvent<{ id: number; state: CState; elo: number }>) => {
  const { id, state, elo } = e.data;
  try {
    self.postMessage({ id, move: chooseCustomMove(state, elo) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
