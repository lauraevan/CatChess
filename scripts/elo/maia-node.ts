// Loads Maia-3 in Node (onnxruntime-web's Node build) for the calibration scripts.
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-web'; // resolves to its Node build here
import { setMaiaSource } from '../../src/engine/brain';
import { maiaPolicy } from '../../src/engine/maia';

const MODEL = fileURLToPath(new URL('../../public/engine/maia3-5m.fp16.onnx', import.meta.url));

export async function loadMaiaNode(): Promise<void> {
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(MODEL, { graphOptimizationLevel: 'basic', executionProviders: ['wasm'] });
  const run = async (tokens: Float32Array, a: number, b: number) => {
    const out = await session.run({
      tokens: new ort.Tensor('float32', tokens, [1, 64, 12]),
      elo_self: new ort.Tensor('float32', new Float32Array([a]), [1]),
      elo_oppo: new ort.Tensor('float32', new Float32Array([b]), [1]),
    });
    return out.logits_move.data as Float32Array;
  };
  setMaiaSource((fen, elo, oppo) => maiaPolicy(fen, elo, oppo, run));
}
