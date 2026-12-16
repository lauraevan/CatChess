import { UciEngine } from './uci';
import { setMaiaSource, type Analyser, type Candidate } from './brain';
import { stockfishCanPlay } from './limits';
import { maiaPolicy } from './maia';

let engine: UciEngine | null = null;

/** One Stockfish worker shared by every game. */
function stockfish(): UciEngine {
  if (engine) return engine;
  const worker = new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`);
  const subs: ((l: string) => void)[] = [];
  worker.onmessage = (e: MessageEvent) => {
    const data = String(e.data);
    for (const line of data.split('\n')) if (line) subs.forEach((s) => s(line));
  };
  const eng = new UciEngine({ send: (c) => worker.postMessage(c), onLine: (cb) => subs.push(cb) });
  // If Stockfish crashes, drop this worker: the next call starts a fresh one.
  worker.onerror = (e) => {
    e.preventDefault();
    console.warn('Stockfish stopped; starting a new one next time', e.message);
    worker.terminate();
    if (engine === eng) engine = null;
    eng.kill();
  };
  engine = eng;
  return engine;
}

let maia: Promise<void> | null = null;

/** The model file, or its JavaScript-module copy where .onnx files are not served. */
async function modelBytes(base: string): Promise<Uint8Array> {
  try {
    const res = await fetch(`${base}engine/maia3-5m.fp16.onnx`);
    if (res.ok && !(res.headers.get('content-type') ?? '').includes('html')) return new Uint8Array(await res.arrayBuffer());
  } catch {
    /* fall through */
  }
  // import() resolves relative paths against this script, not the page, so make it absolute.
  const mod = await import(/* @vite-ignore */ new URL(`${base}engine/maia3-5m.fp16.js`, document.baseURI).href);
  const bin = atob(mod.default as string);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Loads Maia-3 (about 25 MB, once) and hands it to the move chooser. */
export function loadMaia(): Promise<void> {
  if (maia) return maia;
  maia = (async () => {
    const base = import.meta.env.BASE_URL;
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads = 1; // no SharedArrayBuffer inside sandboxed frames
    const session = await ort.InferenceSession.create(await modelBytes(base), {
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

// ---------- the fallback brain, for sandbox positions Stockfish refuses ----------

let fbWorker: Worker | null = null;
let fbId = 0;
const fbWaiting = new Map<number, { resolve: (c: Candidate[]) => void; reject: (e: Error) => void }>();

function fallbackAnalyse(fen: string, multipv: number, depth: number): Promise<Candidate[]> {
  if (!fbWorker) {
    fbWorker = new Worker(new URL('./fallback.worker.ts', import.meta.url), { type: 'module' });
    fbWorker.onmessage = (e: MessageEvent<{ id: number; cands?: Candidate[]; error?: string }>) => {
      const w = fbWaiting.get(e.data.id);
      if (!w) return;
      fbWaiting.delete(e.data.id);
      if (e.data.cands) w.resolve(e.data.cands);
      else w.reject(new Error(e.data.error ?? 'fallback failed'));
    };
  }
  const id = ++fbId;
  // Deep requests come from the game review, which asks once per move: keep those quick.
  const budget = depth >= 11 ? 350 : 900;
  return new Promise((resolve, reject) => {
    fbWaiting.set(id, { resolve, reject });
    fbWorker!.postMessage({ id, fen, multipv, depth, budget });
  });
}

/** Stockfish for every position it accepts, the fallback brain for the rest. */
class Engine implements Analyser {
  analyse(fen: string, multipv: number, depth: number): Promise<Candidate[]> {
    return stockfishCanPlay(fen) ? stockfish().analyse(fen, multipv, depth) : fallbackAnalyse(fen, multipv, depth);
  }

  async limitedMove(fen: string, elo: number, movetimeMs: number): Promise<string> {
    if (stockfishCanPlay(fen)) return stockfish().limitedMove(fen, elo, movetimeMs);
    const [best] = await fallbackAnalyse(fen, 1, 3);
    return best?.uci ?? '(none)';
  }

  async evaluate(fen: string, depth: number): Promise<number | null> {
    const c = await this.analyse(fen, 1, depth);
    return c.length ? c[0].score : null;
  }

  newGame(): Promise<void> {
    return stockfish().newGame();
  }
}

const router = new Engine();

export function getEngine(): Engine {
  return router;
}
