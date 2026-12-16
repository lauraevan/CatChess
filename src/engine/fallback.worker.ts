// Runs the fallback brain off the main thread, so the page stays smooth while it thinks.
import { FallbackSearch } from './fallback';

const search = new FallbackSearch();
self.onmessage = (e: MessageEvent<{ id: number; fen: string; multipv: number; depth: number; budget: number }>) => {
  const { id, fen, multipv, depth, budget } = e.data;
  try {
    self.postMessage({ id, cands: search.analyse(fen, multipv, depth, budget) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
