// The cats' brain for custom-piece games: a short alpha-beta search. Lower-rated cats look less deep,
// pick among "good enough" moves more loosely, and sometimes just play something.
import { apply, inCheck, legalMoves, pseudoMoves, worth, type CMove, type CState, type Side } from './customRules';

const WIN = 1_000_000;

function evaluate(s: CState, side: Side): number {
  let v = 0;
  for (const p of s.pieces) {
    let w = worth(p);
    // A little for central pieces and advanced pawns.
    const cf = p.f + (p.size - 1) / 2;
    const cr = p.r + (p.size - 1) / 2;
    w += (3.5 - Math.abs(cf - 3.5) + 3.5 - Math.abs(cr - 3.5)) * (p.kind === 'k' ? 0 : 4);
    if (p.kind === 'p') w += (p.color === 'w' ? p.r : 7 - p.r) * 6;
    v += p.color === side ? w : -w;
  }
  return v;
}

class Timeout extends Error {}

export function chooseCustomMove(s: CState, elo: number, rng: () => number = Math.random, budgetMs = 1500): CMove | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  if (moves.length === 1) return moves[0];
  // Very low ratings sometimes play any old move.
  const randomChance = Math.max(0, (650 - elo) / 1300);
  if (rng() < randomChance) return moves[Math.floor(rng() * moves.length)];

  const maxDepth = elo < 450 ? 1 : elo < 1000 ? 2 : 3;
  const deadline = Date.now() + budgetMs;
  let nodes = 0;
  const side = s.turn;

  const ordered = (st: CState, ms: CMove[]) => {
    const val = (m: CMove) => m.hits.reduce((t, id) => t + worth(st.pieces.find((p) => p.id === id)!), 0);
    return ms.map((m) => [m, val(m)] as const).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  };

  // Pseudo-legal search: taking the king ends the line, which stands in for checkmate.
  const search = (st: CState, depth: number, alpha: number, beta: number, ply: number): number => {
    if ((++nodes & 127) === 0 && Date.now() > deadline) throw new Timeout();
    const me = st.turn;
    const king = st.pieces.find((p) => p.kind === 'k' && p.color === me);
    if (!king) return -WIN + ply;
    if (depth === 0) return evaluate(st, me);
    const ms = pseudoMoves(st);
    if (!ms.length) return inCheck(st, me) ? -WIN + ply : 0;
    for (const m of ordered(st, ms)) {
      const v = -search(apply(st, m).state, depth - 1, -beta, -alpha, ply + 1);
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  };

  let scored: { m: CMove; v: number }[] = moves.map((m) => ({ m, v: 0 }));
  for (let d = 1; d <= maxDepth; d++) {
    try {
      const next = ordered(s, moves).map((m) => ({ m, v: -search(apply(s, m).state, d - 1, -Infinity, Infinity, 1) }));
      scored = next;
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;
    }
  }
  scored.sort((a, b) => b.v - a.v);
  // Pick among moves close to the best: the lower the rating, the wider the margin.
  const margin = Math.max(15, (1500 - elo) / 3);
  const best = scored[0].v;
  const pool = scored.filter((x) => x.v >= best - margin && (best < WIN / 2 || x.v >= best));
  void side;
  return pool[Math.floor(rng() * pool.length)].m;
}
