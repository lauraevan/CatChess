// Same-position test: in real chess.com positions, how much worse is a cat's move than the best
// move, compared with the move the human actually played there?
//   tsx scripts/elo/samepos.ts <human.pgn> <maia elo> [positions=2500] [depth=10]
// Prints mean win-% loss for the humans and for the cat, over the same contested positions.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { UciEngine } from '../../src/engine/uci';
import { MATE_SCORE } from '../../src/engine/brain';
import { maiaNodeSource } from './maia-node';

const [file, eloArg, nArg, depthArg] = process.argv.slice(2);
const elo = parseFloat(eloArg);
const want = parseInt(nArg ?? '2500', 10);
const depth = parseInt(depthArg ?? '10', 10);
const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const require = createRequire(import.meta.url);
const subs: ((l: string) => void)[] = [];
const sf = require('stockfish')('lite-single', (l: string) => subs.forEach((s) => s(l)));
const eng = new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) });
const maia = await maiaNodeSource();

async function evalOf(fen: string): Promise<number> {
  const c = new Chess(fen);
  if (c.isCheckmate()) return -MATE_SCORE;
  if (c.isGameOver()) return 0;
  const r = await eng.analyse(fen, 1, depth);
  return Math.max(-3000, Math.min(3000, r.length ? r[0].score : 0));
}

const games = readFileSync(file, 'utf8').split(/\n\s*\n(?=\[Event )/).filter((s) => s.includes('1.'));
const human: number[] = [];
const cat: number[] = [];
let same = 0;
outer: for (const pgn of games) {
  const g = new Chess();
  try {
    g.loadPgn(pgn);
  } catch {
    continue;
  }
  const hist = g.history({ verbose: true });
  const b = new Chess();
  for (let i = 0; i < hist.length; i++) {
    // every other contested position, to spread the sample over more games
    if (i >= 4 && i % 2 === human.length % 2) {
      const fen = b.fen();
      const before = await evalOf(fen);
      if (Math.abs(before) <= 500) {
        const h = new Chess(fen);
        h.move(hist[i].san);
        const hLoss = Math.max(0, winPct(before) - winPct(-(await evalOf(h.fen()))));
        const policy = await maia(fen, elo, elo);
        let r = Math.random();
        let pick = policy[policy.length - 1].move;
        for (const x of policy) if ((r -= x.p) <= 0) { pick = x.move; break; }
        let cLoss = hLoss;
        if (pick.san !== hist[i].san) {
          const c = new Chess(fen);
          c.move(pick.san);
          cLoss = Math.max(0, winPct(before) - winPct(-(await evalOf(c.fen()))));
        } else same++;
        human.push(hLoss);
        cat.push(cLoss);
        if (human.length >= want) break outer;
      }
    }
    b.move(hist[i].san);
  }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const se = (a: number[]) => Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / a.length / a.length);
const diff = human.map((h, i) => cat[i] - h);
console.log(JSON.stringify({
  file, elo, positions: human.length,
  humanLoss: +mean(human).toFixed(2), catLoss: +mean(cat).toFixed(2),
  diff: +mean(diff).toFixed(2), diffSE: +se(diff).toFixed(2),
  humanBlunder: +(100 * human.filter((x) => x >= 20).length / human.length).toFixed(1),
  catBlunder: +(100 * cat.filter((x) => x >= 20).length / cat.length).toFixed(1),
  sameMove: +(100 * same / human.length).toFixed(1),
}));
process.exit(0);
