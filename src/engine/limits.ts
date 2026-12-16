// Which positions Stockfish accepts. It refuses more than 32 pieces, and more queens, rooks, bishops
// or knights than pawn promotions could explain (it then stops working). The sandbox allows both,
// so positions past these limits go to the fallback brain instead.
const START: Record<string, number> = { q: 1, r: 2, b: 2, n: 2 };

export function stockfishCanPlay(fen: string): boolean {
  const place = fen.split(' ')[0];
  const count: Record<string, number> = {};
  let total = 0;
  for (const ch of place) {
    if (!/[pnbrqkPNBRQK]/.test(ch)) continue;
    count[ch] = (count[ch] ?? 0) + 1;
    total++;
  }
  if (total > 32) return false;
  for (const side of ['w', 'b'] as const) {
    const c = (t: string) => count[side === 'w' ? t.toUpperCase() : t] ?? 0;
    const pawns = c('p');
    if (pawns > 8 || c('k') !== 1) return false;
    let extra = 0;
    for (const t of ['q', 'r', 'b', 'n']) extra += Math.max(0, c(t) - START[t]);
    if (extra > 8 - pawns) return false;
  }
  return true;
}
