import { UciEngine } from './uci';

let engine: UciEngine | null = null;

/** One Stockfish worker shared by every game. */
export function getEngine(): UciEngine {
  if (engine) return engine;
  const worker = new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`);
  const subs: ((l: string) => void)[] = [];
  worker.onmessage = (e: MessageEvent) => {
    const data = String(e.data);
    for (const line of data.split('\n')) if (line) subs.forEach((s) => s(line));
  };
  engine = new UciEngine({ send: (c) => worker.postMessage(c), onLine: (cb) => subs.push(cb) });
  return engine;
}
