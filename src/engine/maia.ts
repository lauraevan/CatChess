// Maia-3 (CSSLab, University of Toronto): a neural network trained on millions of real lichess
// games to predict the move a person of a given rating would play. This file turns a position
// into the model's input and its output into a probability for each legal move. Running the
// model is left to the caller (onnxruntime-web in the browser, the same package in Node).
import { Chess, type Move } from 'chess.js';

/** Runs the network: board tokens [64*12], ratings → move logits [4352]. */
export type MaiaRunner = (tokens: Float32Array, eloSelf: number, eloOppo: number) => Promise<Float32Array>;

const PIECES = 'pnbrqk';
const PROMOS = 'qrbn';

/** One-hot board from the side to move's point of view (mirrored when Black is to move). */
export function encode(chess: Chess): Float32Array {
  const t = new Float32Array(64 * 12);
  const black = chess.turn() === 'b';
  const board = chess.board(); // board[0] is rank 8
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      let rank = 7 - r;
      if (black) rank = 7 - rank;
      const own = p.color === chess.turn();
      t[(rank * 8 + f) * 12 + PIECES.indexOf(p.type) + (own ? 0 : 6)] = 1;
    }
  }
  return t;
}

/** Index of a legal move in Maia's 4352-move vocabulary. */
export function moveIndex(m: Move, black: boolean): number {
  const file = (sq: string) => sq.charCodeAt(0) - 97;
  const rank = (sq: string) => (black ? 8 - parseInt(sq[1], 10) : parseInt(sq[1], 10) - 1);
  if (m.promotion) return 4096 + (file(m.from) * 8 + file(m.to)) * 4 + PROMOS.indexOf(m.promotion);
  return (rank(m.from) * 8 + file(m.from)) * 64 + rank(m.to) * 8 + file(m.to);
}

/** Probability (0-1) of each legal move, as a person of `elo` facing `oppoElo` would play it. */
export async function maiaPolicy(fen: string, elo: number, oppoElo: number, run: MaiaRunner): Promise<{ move: Move; p: number }[]> {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  const logits = await run(encode(chess), elo, oppoElo);
  const black = chess.turn() === 'b';
  const ls = moves.map((m) => logits[moveIndex(m, black)]);
  const top = Math.max(...ls);
  const ws = ls.map((l) => Math.exp(l - top));
  const sum = ws.reduce((a, b) => a + b, 0);
  return moves.map((move, i) => ({ move, p: ws[i] / sum }));
}
