// Prints the review of two well-known trap games, to check the move ratings by eye.
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { UciEngine } from '../src/engine/uci';
import { reviewGame, CLASS_INFO } from '../src/review';

const require = createRequire(import.meta.url);
const subs: ((l: string) => void)[] = [];
const sf = require('stockfish')('lite-single', (l: string) => subs.forEach((s) => s(l)));
const eng = new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) });
const GAMES = [
  "1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#",
  "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#",
];
for (const pgn of GAMES) {
  const g = new Chess();
  g.loadPgn(pgn);
  const t = Date.now();
  const r = (await reviewGame(g.history({ verbose: true }), eng, { depth: 11 }))!;
  console.log(r.moves.map((m) => `${m.ply % 2 ? Math.ceil(m.ply / 2) + '.' : ''}${m.san} ${CLASS_INFO[m.cls].symbol}${m.bestSan ? ` (best ${m.bestSan})` : ''}`).join('  '));
  console.log(`accuracy W ${r.accuracy.w.toFixed(1)} B ${r.accuracy.b.toFixed(1)}  ${Date.now() - t} ms`);
}
process.exit(0);
