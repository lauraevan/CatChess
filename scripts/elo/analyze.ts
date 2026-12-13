// Scores every move of a PGN file with Stockfish, the same way for humans and cats.
//   tsx scripts/elo/analyze.ts <file.pgn> [depth=10] [workers=4]  → prints a JSON summary
// For each move: how much winning chance (0-100%) the mover gave away. From that:
// mean loss per move, lichess-style accuracy, and how often a move is a blunder (≥ 20% lost)
// or a mistake (≥ 10%). The first 4 plies are skipped, and so are moves in positions that are
// already decided (one side up more than CONTESTED centipawns), because people resign those games
// and cats play them out: counting them would make the cats look more accurate than they are.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Chess } from 'chess.js';
import { UciEngine } from '../../src/engine/uci';
import { MATE_SCORE } from '../../src/engine/brain';

const CONTESTED = 500;
const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const accuracy = (loss: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

function engine(): UciEngine {
  const require = createRequire(import.meta.url);
  const subs: ((l: string) => void)[] = [];
  const sf = require('stockfish')('lite-single', (line: string) => subs.forEach((s) => s(line)));
  return new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) });
}

function splitPgn(text: string): string[] {
  return text.split(/\n\s*\n(?=\[Event )/).map((s) => s.trim()).filter((s) => s.includes('1.'));
}

interface Scores {
  losses: number[];
  /** Number of scored moves in each game, in order, so errors can be measured per game. */
  perGame: number[];
  /** For each chance to punish an opponent's blunder: did the player take it (1) or not (0)? */
  punished: number[];
}

async function scoreGames(pgns: string[], depth: number): Promise<Scores> {
  const eng = engine();
  const losses: number[] = [];
  const punished: number[] = [];
  const perGame: number[] = [];
  for (const pgn of pgns) {
    const start = losses.length;
    const g = new Chess();
    try {
      g.loadPgn(pgn);
    } catch {
      continue;
    }
    const moves = g.history();
    const b = new Chess();
    await eng.newGame();
    let prev: number | null = null; // eval from the side to move's view
    let before: number | null = null; // eval one ply earlier, from the opponent's view
    for (let i = 0; i < moves.length; i++) {
      if (prev === null) prev = await evalOf(eng, b.fen(), depth);
      b.move(moves[i]);
      const after = b.isCheckmate() ? -MATE_SCORE : b.isGameOver() ? 0 : await evalOf(eng, b.fen(), depth);
      const loss = Math.max(0, winPct(prev) - winPct(-after));
      if (i >= 4 && Math.abs(prev) <= CONTESTED) losses.push(loss);
      // The opponent's last move handed this player at least 20% more winning chances from a
      // contested position: a blunder to punish. Taking it means giving back under 5%.
      if (i >= 4 && before !== null && Math.abs(before) <= CONTESTED && winPct(prev) - winPct(-before) >= 20)
        punished.push(loss < 5 ? 1 : 0);
      before = prev;
      prev = after;
    }
    perGame.push(losses.length - start);
  }
  return { losses, punished, perGame };
}

async function evalOf(eng: UciEngine, fen: string, depth: number): Promise<number> {
  const c = await eng.analyse(fen, 1, depth);
  const s = c.length ? c[0].score : 0;
  return Math.max(-3000, Math.min(3000, s));
}

function summary({ losses, punished, perGame }: Scores) {
  const n = losses.length;
  const mean = losses.reduce((a, b) => a + b, 0) / n;
  // Moves in one game are not independent, so the standard error is a cluster (per-game) one.
  let k = 0, ss = 0;
  for (const m of perGame) {
    const part = losses.slice(k, k + m);
    k += m;
    ss += (part.reduce((a, b) => a + b, 0) - m * mean) ** 2;
  }
  const g = perGame.filter((m) => m > 0).length;
  const se = Math.sqrt((g / (g - 1)) * ss) / n;
  return {
    moves: n,
    meanLoss: +mean.toFixed(2),
    meanLossSE: +se.toFixed(2),
    accuracy: +(losses.reduce((a, b) => a + accuracy(b), 0) / n).toFixed(1),
    blunderPct: +((100 * losses.filter((l) => l >= 20).length) / n).toFixed(1),
    mistakePct: +((100 * losses.filter((l) => l >= 10).length) / n).toFixed(1),
    punishChances: punished.length,
    punishPct: +((100 * punished.reduce((a, b) => a + b, 0)) / punished.length).toFixed(1),
  };
}

if (isMainThread) {
  const [file, depthArg, workersArg] = process.argv.slice(2);
  const depth = parseInt(depthArg ?? '10', 10);
  const workers = parseInt(workersArg ?? '4', 10);
  const games = splitPgn(readFileSync(file, 'utf8'));
  const chunks: string[][] = Array.from({ length: workers }, () => []);
  games.forEach((g, i) => chunks[i % workers].push(g));
  const results = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<Scores>((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { chunk, depth }, execArgv: process.execArgv });
          w.on('message', resolve);
          w.on('error', reject);
        }),
    ),
  );
  const all = {
    losses: results.flatMap((r) => r.losses),
    punished: results.flatMap((r) => r.punished),
    perGame: results.flatMap((r) => r.perGame),
  };
  console.log(JSON.stringify({ file, games: games.length, depth, ...summary(all) }));
  process.exit(0);
} else {
  const { chunk, depth } = workerData as { chunk: string[]; depth: number };
  parentPort!.postMessage(await scoreGames(chunk, depth));
}
