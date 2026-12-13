// Plays the cats against each other (and against Stockfish's own 1320 limiter) to check
// that every rung of the ladder is clearly stronger than the one below.
//   npm run calibrate -- [games per pairing, default 20] [filter like "nora-lance"]
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { chooseMove, type Style } from '../src/engine/brain';
import { UciEngine } from '../src/engine/uci';
import { CATS } from '../src/cats';
import { loadMaiaNode } from './elo/maia-node';

const require = createRequire(import.meta.url);
const sfFactory = require('stockfish');

function makeEngine(): Promise<UciEngine> {
  return new Promise((resolve) => {
    const subs: ((l: string) => void)[] = [];
    const sf = sfFactory('lite-single', (line: string) => subs.forEach((s) => s(line)));
    resolve(new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) }));
  });
}

// Extra styles to try, by name, as JSON in the STYLES environment variable: STYLES='{"x":{...}}' npm run calibrate -- 20 x-nora
const EXTRA: Record<string, Style> = JSON.parse(process.env.STYLES ?? '{}');
const styleOf = (id: string): Style => EXTRA[id] ?? CATS.find((c) => c.id === id)!.style;

async function play(white: Style, black: Style, eng: UciEngine): Promise<number> {
  const g = new Chess();
  await eng.newGame();
  while (!g.isGameOver() && g.history().length < 300) {
    const st = g.turn() === 'w' ? white : black;
    const d = await chooseMove(g.fen(), st, eng);
    g.move({ from: d.uci.slice(0, 2), to: d.uci.slice(2, 4), promotion: d.uci[4] });
  }
  if (g.isCheckmate()) return g.turn() === 'w' ? 0 : 1;
  return 0.5;
}

const games = parseInt(process.argv[2] ?? '20', 10);
const filter = process.argv[3];
const pairs: [string, string][] = filter && filter.includes('-') && !filter.startsWith('-')
  ? [filter.split('-') as [string, string]]
  : [['nora', 'lance'], ['lance', 'sonny'], ['sonny', 'eric'], ['eric', 'hydra']];
await loadMaiaNode();
const eng = await makeEngine();
for (const [a, b] of pairs) {
  if (filter && filter !== `${a}-${b}`) continue;
  let scoreA = 0;
  for (let i = 0; i < games; i++) {
    const aWhite = i % 2 === 0;
    const r = await play(aWhite ? styleOf(a) : styleOf(b), aWhite ? styleOf(b) : styleOf(a), eng);
    scoreA += aWhite ? r : 1 - r;
  }
  const pct = scoreA / games;
  const diff = pct <= 0 ? -800 : pct >= 1 ? 800 : Math.round(-400 * Math.log10(1 / pct - 1));
  console.log(`${a} vs ${b}: ${scoreA}/${games} (${(pct * 100).toFixed(0)}%)  implied gap ${diff}`);
}
process.exit(0);
