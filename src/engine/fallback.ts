// A small chess brain for sandbox positions Stockfish refuses (more than 32 pieces, or more queens,
// rooks, bishops or knights than pawn promotions could explain). It is much weaker than Stockfish,
// but it plays any position: a short alpha-beta search with captures followed to the end.
import { Chess, type Move } from 'chess.js';
import { MATE_SCORE, type Candidate } from './brain';

const VALUE: Record<string, number> = { p: 100, n: 300, b: 315, r: 500, q: 900, k: 0 };
const CENTER = [0, 1, 2, 3, 3, 2, 1, 0];

function evaluate(c: Chess): number {
  let score = 0;
  const board = c.board();
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      let v = VALUE[p.type];
      if (p.type === 'n' || p.type === 'b') v += (CENTER[r] + CENTER[f]) * 4;
      else if (p.type === 'p') v += (p.color === 'w' ? 6 - r : r - 1) * 8 + (f >= 2 && f <= 5 ? 6 : 0);
      else if (p.type === 'q') v += (CENTER[r] + CENTER[f]) * 1;
      score += p.color === 'w' ? v : -v;
    }
  return c.turn() === 'w' ? score : -score;
}

/** Captures first, biggest victim with the smallest attacker; then promotions and checks. */
function order(moves: Move[]): Move[] {
  const key = (m: Move) =>
    (m.captured ? 10000 + VALUE[m.captured] * 10 - VALUE[m.piece] / 10 : 0) + (m.promotion ? 8000 : 0) + (m.san.includes('+') ? 500 : 0);
  return moves.sort((a, b) => key(b) - key(a));
}

class Timeout extends Error {}

export class FallbackSearch {
  private nodes = 0;
  private deadline = 0;

  /** Scores for the best `multipv` moves, from the side to move's point of view. */
  analyse(fen: string, multipv: number, depth: number, budgetMs = 1200): Candidate[] {
    const c = new Chess(fen);
    const moves = order(c.moves({ verbose: true }));
    if (!moves.length) return [];
    this.deadline = Date.now() + budgetMs;
    // Iterative deepening: keep the deepest search that finished in time.
    let best: Candidate[] = moves.map((m) => ({ uci: m.lan, score: 0 }));
    const maxDepth = Math.max(1, Math.min(depth, 3));
    for (let d = 1; d <= maxDepth; d++) {
      try {
        const scored: Candidate[] = [];
        for (const m of moves) {
          c.move(m);
          const s = -this.search(c, d - 1, -Infinity, Infinity, 1);
          c.undo();
          scored.push({ uci: m.lan, score: s });
        }
        scored.sort((a, b) => b.score - a.score);
        best = scored;
        // Search the best moves first next time: alpha-beta then cuts more.
        const rank = new Map(scored.map((s, i) => [s.uci, i]));
        moves.sort((a, b) => rank.get(a.lan)! - rank.get(b.lan)!);
        if (Math.abs(scored[0].score) > MATE_SCORE / 2) break;
      } catch (e) {
        if (!(e instanceof Timeout)) throw e;
        break;
      }
    }
    return best.slice(0, Math.max(1, multipv));
  }

  private search(c: Chess, depth: number, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 255) === 0 && Date.now() > this.deadline) throw new Timeout();
    const moves = c.moves({ verbose: true });
    if (!moves.length) return c.inCheck() ? -(MATE_SCORE - Math.ceil(ply / 2) * 100) : 0;
    if (c.isDraw()) return 0;
    if (depth <= 0) return this.quiesce(c, alpha, beta, ply, 0, moves);
    for (const m of order(moves)) {
      c.move(m);
      const s = -this.search(c, depth - 1, -beta, -alpha, ply + 1);
      c.undo();
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  /** Follows captures until the position is quiet, so a hanging piece is not missed. */
  private quiesce(c: Chess, alpha: number, beta: number, ply: number, qdepth: number, moves?: Move[]): number {
    if ((++this.nodes & 255) === 0 && Date.now() > this.deadline) throw new Timeout();
    const stand = evaluate(c);
    if (stand >= beta || qdepth >= 4) return stand;
    if (stand > alpha) alpha = stand;
    const caps = order((moves ?? c.moves({ verbose: true })).filter((m) => m.captured || m.promotion));
    for (const m of caps) {
      c.move(m);
      const s = -this.quiesce(c, -beta, -alpha, ply + 1, qdepth + 1);
      c.undo();
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }
}
