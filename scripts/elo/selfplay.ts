// Plays a cat against itself and writes the games as PGN, for analyze.ts.
//   tsx scripts/elo/selfplay.ts <cat or style name> <games> <out.pgn>
// Style names other than the cats come from the STYLES environment variable (JSON), as in calibrate.ts.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { chooseMove, type Style } from '../../src/engine/brain';
import { UciEngine } from '../../src/engine/uci';
import { CATS } from '../../src/cats';
import { loadMaiaNode } from './maia-node';

const [name, gamesArg, out] = process.argv.slice(2);
const EXTRA: Record<string, Style> = JSON.parse(process.env.STYLES ?? '{}');
const style = EXTRA[name] ?? CATS.find((c) => c.id === name)?.style;
if (!style) throw new Error(`unknown style ${name}`);
const require = createRequire(import.meta.url);
const subs: ((l: string) => void)[] = [];
const sf = require('stockfish')('lite-single', (line: string) => subs.forEach((s) => s(line)));
const eng = new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) });
await loadMaiaNode();

const pgns: string[] = [];
for (let i = 0; i < parseInt(gamesArg, 10); i++) {
  const g = new Chess();
  await eng.newGame();
  // People resign lost games, so a game ends once one side has been more than 10 pawns
  // ahead for 8 plies in a row (or after 200 plies).
  let lopsided = 0;
  while (!g.isGameOver() && g.history().length < 200 && lopsided < 8) {
    const d = await chooseMove(g.fen(), style, eng);
    g.move({ from: d.uci.slice(0, 2), to: d.uci.slice(2, 4), promotion: d.uci[4] });
    lopsided = d.bestScore !== null && Math.abs(d.bestScore) > 1000 ? lopsided + 1 : 0;
  }
  g.header('Event', `${name} self-play`, 'Round', String(i + 1));
  pgns.push(g.pgn());
}
writeFileSync(out, pgns.join('\n\n') + '\n');
process.exit(0);
