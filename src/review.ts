// Game review: rates every move of a finished game, the way chess sites do.
// Each position is analysed by Stockfish. A move's rating comes from how much of the mover's
// chance of winning (0-100%, the lichess scale) it gave away compared with the best move, with
// three special cases: a sound piece sacrifice (brilliant), the only good move (great), and
// failing to punish the opponent's mistake (miss).
import { Chess, type Move, type Square } from 'chess.js';
import type { Candidate } from './engine/brain';
import { MATE_SCORE } from './engine/brain';

export type MoveClass = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';

export const CLASS_INFO: Record<MoveClass, { label: string; symbol: string }> = {
  brilliant: { label: 'Brilliant', symbol: '!!' },
  great: { label: 'Great', symbol: '!' },
  best: { label: 'Best', symbol: '★' },
  excellent: { label: 'Excellent', symbol: '✓' },
  good: { label: 'Good', symbol: '✓' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!' },
  mistake: { label: 'Mistake', symbol: '?' },
  miss: { label: 'Miss', symbol: '✗' },
  blunder: { label: 'Blunder', symbol: '??' },
};
export const CLASS_ORDER: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder'];

export interface ReviewedMove {
  ply: number; // 1-based
  san: string;
  color: 'w' | 'b';
  from: Square;
  to: Square;
  cls: MoveClass;
  /** Winning chance given away, in percentage points. */
  loss: number;
  /** The engine's choice, when it differs from the move played. */
  bestSan: string | null;
  bestFrom: Square | null;
  bestTo: Square | null;
}

export interface Review {
  moves: ReviewedMove[];
  /** The engine's score of each position (index = ply), in centipawns from White's side. */
  evals: number[];
  accuracy: { w: number; b: number };
}

interface Analyser {
  analyse(fen: string, multipv: number, depth: number): Promise<Candidate[]>;
}

const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const moveAccuracy = (loss: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Is this move a sacrifice? The piece that moved (not a pawn) stands where the opponent can take
 * it for less than it is worth, net of anything it captured.
 */
function isSacrifice(before: Chess, m: Move): boolean {
  if (m.piece === 'p' || m.piece === 'k') return false;
  const after = new Chess(before.fen());
  after.move(m);
  const piece = m.promotion ?? m.piece;
  const them = m.color === 'w' ? 'b' : 'w';
  const attackers = after.attackers(m.to, them);
  if (attackers.length === 0) return false;
  const cheapest = Math.min(...attackers.map((sq) => VALUE[after.get(sq)!.type]));
  const defended = after.attackers(m.to, m.color).length > 0;
  const atRisk = defended ? Math.max(0, VALUE[piece] - cheapest) : VALUE[piece];
  return atRisk - (m.captured ? VALUE[m.captured] : 0) >= 2;
}

export async function reviewGame(
  history: Move[],
  engine: Analyser,
  opts: { depth?: number; onProgress?: (done: number, total: number) => void; cancelled?: () => boolean } = {},
): Promise<Review | null> {
  const depth = opts.depth ?? 11;
  const game = new Chess(history[0]?.before);
  const fens = [game.fen()];
  for (const m of history) {
    game.move(m.san);
    fens.push(game.fen());
  }
  // Evaluation of every position from the side to move's view, plus the top two moves.
  const evals: number[] = [];
  const tops: Candidate[][] = [];
  for (let i = 0; i < fens.length; i++) {
    if (opts.cancelled?.()) return null;
    const c = new Chess(fens[i]);
    if (c.isCheckmate()) {
      evals.push(-MATE_SCORE);
      tops.push([]);
    } else if (c.isGameOver()) {
      evals.push(0);
      tops.push([]);
    } else {
      const cands = await engine.analyse(fens[i], 2, depth);
      evals.push(cands.length ? cands[0].score : 0);
      tops.push(cands);
    }
    opts.onProgress?.(i + 1, fens.length);
  }

  const moves: ReviewedMove[] = [];
  const accSum = { w: 0, b: 0 };
  const accN = { w: 0, b: 0 };
  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    const before = new Chess(fens[i]);
    const best = tops[i][0];
    const playedUci = m.from + m.to + (m.promotion ?? '');
    const isBest = best?.uci === playedUci;
    const winBefore = winPct(evals[i]);
    const winAfter = winPct(-evals[i + 1]);
    const loss = isBest ? 0 : Math.max(0, winBefore - winAfter);
    // How much worse the second-best move was: a big gap means this was the only good move.
    const gap = tops[i].length > 1 ? winPct(tops[i][0].score) - winPct(tops[i][1].score) : 0;
    // The opponent's previous move, if it handed this player a chance.
    const prev = moves[i - 1];
    const gift = prev && (prev.cls === 'mistake' || prev.cls === 'blunder' || prev.cls === 'miss') ? prev.loss : 0;

    let cls: MoveClass;
    if (loss < 2 && isSacrifice(before, m) && winAfter >= 50 && winBefore < 97) cls = 'brilliant';
    else if (isBest && gap >= 15 && winBefore < 95 && winBefore > 20) cls = 'great';
    else if (gift >= 15 && loss >= 10) cls = 'miss';
    else if (isBest || loss < 0.5) cls = 'best';
    else if (loss < 2) cls = 'excellent';
    else if (loss < 5) cls = 'good';
    else if (loss < 10) cls = 'inaccuracy';
    else if (loss < 20) cls = 'mistake';
    else cls = 'blunder';

    let bestSan: string | null = null;
    let bestFrom: Square | null = null;
    let bestTo: Square | null = null;
    if (best && !isBest) {
      try {
        const bm = new Chess(fens[i]).move({ from: best.uci.slice(0, 2), to: best.uci.slice(2, 4), promotion: best.uci[4] });
        bestSan = bm.san;
        bestFrom = bm.from;
        bestTo = bm.to;
      } catch {
        /* the engine's move could not be read; leave it out */
      }
    }
    moves.push({ ply: i + 1, san: m.san, color: m.color, from: m.from, to: m.to, cls, loss, bestSan, bestFrom, bestTo });
    accSum[m.color] += moveAccuracy(loss);
    accN[m.color]++;
  }
  const whiteEvals = evals.map((e, i) => (new Chess(fens[i]).turn() === 'w' ? e : -e));
  return {
    moves,
    evals: whiteEvals,
    accuracy: {
      w: accN.w ? accSum.w / accN.w : 100,
      b: accN.b ? accSum.b / accN.b : 100,
    },
  };
}

/** How many moves of each kind one side played. */
export function countClasses(r: Review, color: 'w' | 'b'): Record<MoveClass, number> {
  const out = Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<MoveClass, number>;
  for (const m of r.moves) if (m.color === color) out[m.cls]++;
  return out;
}
