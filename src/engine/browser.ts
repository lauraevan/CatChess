import { UciEngine } from './uci';
import { setMaiaSource } from './brain';
import { maiaPolicy } from './maia';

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

let maia: Promise<void> | null = null;

/** Loads Maia-3 (about 25 MB, once) and hands it to the move chooser. */
export function loadMaia(): Promise<void> {
  if (maia) return maia;
  maia = (async () => {
    const base = import.meta.env.BASE_URL;
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads = 1; // no SharedArrayBuffer inside sandboxed frames
    const session = await ort.InferenceSession.create(`${base}engine/maia3-5m.fp16.onnx`, {
      graphOptimizationLevel: 'basic',
      executionProviders: ['wasm'],
    });
    const run = async (tokens: Float32Array, a: number, b: number) => {
      const out = await session.run({
        tokens: new ort.Tensor('float32', tokens, [1, 64, 12]),
        elo_self: new ort.Tensor('float32', new Float32Array([a]), [1]),
        elo_oppo: new ort.Tensor('float32', new Float32Array([b]), [1]),
      });
      return out.logits_move.data as Float32Array;
    };
    setMaiaSource((fen, elo, oppo) => maiaPolicy(fen, elo, oppo, run));
  })();
  maia.catch(() => (maia = null)); // let a later game try again
  return maia;
}
