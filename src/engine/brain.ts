// The "brain" turns Stockfish's analysis into a move a cat of a given rating would play.
// It is pure logic so the browser game and the Node calibration script share it.
import { Chess, type Color, type Move, type Square } from 'chess.js';

/** One engine candidate: a UCI move and its score in centipawns from the mover's point of view. */
export interface Candidate {
  uci: string;
  score: number;
}

export interface Analyser {
  /** Top `multipv` moves searched to `depth`. */
  analyse(fen: string, multipv: number, depth: number): Promise<Candidate[]>;
  /** Stockfish's own strength limiter (UCI_Elo, minimum 1320). */
  limitedMove(fen: string, elo: number, movetimeMs: number): Promise<string>;
}

/** A cat that plays "human" moves sampled around the engine's top choices. */
export interface HumanStyle {
  kind: 'human';
  /** Search depth for the candidate list. */
  depth: number;
  /** How many candidate moves the engine ranks. */
  multipv: number;
  /** Softmax temperature in centipawns: higher means sloppier choices. */
  temperature: number;
  /** Chance per move of ignoring the engine entirely ("ooh, shiny"). */
  randomRate: number;
  /** Bonus in centipawns for any capture, good or bad. Low-rated players love grabbing material. */
  captureLove: number;
  /** Bonus in centipawns for giving check. */
  checkLove: number;
}

export interface EloStyle {
  kind: 'elo';
  /** Stockfish's own strength limit (1320 to 3190); 3200 or more means no limit at all. */
  elo: number;
  movetimeMs: number;
}

/**
 * A cat that plays like a person scanning the board: each turn it only notices some of its
 * legal moves, then picks a good one among those. Captures, checks and moving a piece that is
 * under attack catch the eye more often. This is how low-rated people really lose games: they
 * miss the piece you left hanging, and they miss your threat against theirs.
 */
export interface AttentionStyle {
  kind: 'attention';
  /** Search depth used to judge each noticed move. */
  depth: number;
  /** Chance of noticing an ordinary move. */
  notice: number;
  /** Chance of noticing a capture, a check, or a move of a piece that is under attack. */
  noticeSalient: number;
  /** Softmax temperature in centipawns among the noticed moves. */
  temperature: number;
}

/**
 * A true beginner: never looks at the opponent's replies. Each move is judged by what it does
 * right now: grabbing a piece, giving check, mating, promoting. Only sometimes does it check
 * whether the square it lands on is attacked, or notice that one of its own pieces is hanging.
 * So it takes defended pieces, leaves pieces en prise and walks into one-move tricks.
 */
export interface BeginnerStyle {
  kind: 'beginner';
  /** Chance of noticing that a move captures something. */
  grab: number;
  /** Chance, per move considered, of checking whether the piece will be safe (and whether it is attacked now). */
  look: number;
  /** Chance of seeing a mate in one. */
  mateSeen: number;
  /** Random noise (centipawns, standard deviation) added to every move's value. */
  noise: number;
}

/**
 * Maia-3, a network trained on real games: it plays the move a person of `elo` would play,
 * sampled from how often such people play each move (so it blunders as often as they do).
 */
export interface MaiaStyle {
  kind: 'maia';
  /** Rating passed to the network (its own lichess-blitz scale; see README for chess.com). */
  elo: number;
  /** 1 = sample exactly as people do; lower = stick to the most popular move more often. */
  temperature: number;
  /**
   * Chance per move of a bot-style slip: instead of Maia's move, a move that throws away
   * material (as chess.com's bots do, which play far below people of the same rating).
   */
  slip?: number;
}

export type Style = HumanStyle | EloStyle | AttentionStyle | BeginnerStyle | MaiaStyle;

/** Probability of each legal move from Maia; set by whoever can run the network. */
export type MaiaSource = (fen: string, elo: number, oppoElo: number) => Promise<{ move: Move; p: number }[]>;
let maiaSource: MaiaSource | null = null;
export function setMaiaSource(src: MaiaSource): void {
  maiaSource = src;
}

export interface Decision {
  uci: string;
  /** Engine's best score for the side to move before the move (cat's point of view), if known. */
  bestScore: number | null;
  /** How many centipawns worse the chosen move is than the best one, if known. */
  loss: number | null;
  /** True when the cat ignored the engine and played on instinct. */
  impulsive: boolean;
  /** The engine's best move here, if known (the coach uses it to show what a blunder allowed). */
  bestUci?: string;
}

export type Rng = () => number;

export const MATE_SCORE = 100000;

export function uciOf(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return m.from + m.to + (m.promotion ?? '');
}

function pickWeighted<T>(items: T[], weights: number[], rng: Rng): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** An instinctive move: anything legal, with a soft spot for captures and checks. */
function impulsiveMove(moves: Move[], rng: Rng): Move {
  const weights = moves.map((m) => (m.captured ? 3 : 1) * (m.san.includes('+') ? 2 : 1) * (m.promotion && m.promotion !== 'q' ? 0.1 : 1));
  return pickWeighted(moves, weights, rng);
}

export async function chooseMove(fen: string, style: Style, analyser: Analyser, rng: Rng = Math.random): Promise<Decision> {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) throw new Error('No legal moves');

  if (style.kind === 'attention') return attentionMove(chess, moves, style, analyser, rng);
  if (style.kind === 'beginner') return beginnerMove(chess, moves, style, analyser, rng);
  if (style.kind === 'maia') return maiaMove(chess, style, analyser, rng);

  if (style.kind === 'elo') {
    // A quick look first, so the game can still tell blunders and the coach can comment.
    const candidates = await analyser.analyse(fen, moves.length, 6);
    const uci = await analyser.limitedMove(fen, style.elo, style.movetimeMs);
    const best = candidates.length ? Math.max(...candidates.map((c) => c.score)) : null;
    const raw = candidates.find((c) => c.uci === uci)?.score;
    const top = candidates.reduce<Candidate | null>((a, c) => (!a || c.score > a.score ? c : a), null);
    return { uci, bestScore: best, loss: best !== null && raw !== undefined ? best - raw : null, impulsive: false, bestUci: top?.uci };
  }

  // Always analyse, even for impulsive moves, so the game knows the evaluation (used for the cat's chatter).
  const candidates = await analyser.analyse(fen, Math.min(style.multipv, moves.length), style.depth);
  const best = candidates.length ? Math.max(...candidates.map((c) => c.score)) : null;

  if (moves.length === 1) {
    const only = uciOf(moves[0]);
    return { uci: only, bestScore: best, loss: 0, impulsive: false };
  }

  if (rng() < style.randomRate || candidates.length === 0) {
    const m = impulsiveMove(moves, rng);
    const uci = uciOf(m);
    const known = candidates.find((c) => c.uci === uci);
    return { uci, bestScore: best, loss: known && best !== null ? best - known.score : null, impulsive: true };
  }

  const byUci = new Map(moves.map((m) => [uciOf(m), m]));
  const scored = candidates
    .filter((c) => byUci.has(c.uci))
    .map((c) => {
      const m = byUci.get(c.uci)!;
      let s = c.score;
      // Squash mate scores to just beyond any normal eval (shorter mates rank higher) so the softmax stays sane.
      if (Math.abs(s) > MATE_SCORE / 2) {
        const n = (MATE_SCORE - Math.abs(s)) / 100;
        s = Math.sign(s) * (3000 + Math.max(0, 50 - n) * 10);
      } else s = Math.max(-2900, Math.min(2900, s));
      if (m.captured) s += style.captureLove;
      if (m.san.includes('+')) s += style.checkLove;
      return { c, s };
    });
  const top = Math.max(...scored.map((x) => x.s));
  const weights = scored.map((x) => Math.exp((x.s - top) / style.temperature));
  const chosen = pickWeighted(scored, weights, rng).c;
  return { uci: chosen.uci, bestScore: best, loss: best === null ? null : best - chosen.score, impulsive: false };
}

const VALUE: Record<string, number> = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 };

/** What a piece on `square` stands to lose there: all of it if undefended, else the trade's difference. */
function risk(chess: Chess, square: Square, piece: string, us: Color): number {
  const them: Color = us === 'w' ? 'b' : 'w';
  const attackers = chess.attackers(square, them);
  if (attackers.length === 0) return 0;
  const cheapest = Math.min(...attackers.map((sq) => VALUE[chess.get(sq)!.type]));
  const defended = chess.attackers(square, us).length > 0;
  return defended ? Math.max(0, VALUE[piece] - cheapest) : VALUE[piece];
}

/** What a beginner has been told: get the center pawns out, bring out knights and bishops, castle. */
function habit(chess: Chess, m: Move): number {
  const opening = chess.moveNumber() <= 10;
  if (m.san.startsWith('O-O')) return 60;
  if (m.piece === 'k') return -40;
  if (!opening) return m.piece === 'p' ? 10 : 0; // later on, pawns get pushed for no reason
  const home = m.color === 'w' ? '1' : '8';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === home) return 45;
  if (m.piece === 'p' && 'de'.includes(m.from[0]) && chess.moveNumber() <= 4) return 50;
  if (m.piece === 'r') return -25;
  return 0;
}

async function beginnerMove(chess: Chess, moves: Move[], style: BeginnerStyle, analyser: Analyser, rng: Rng): Promise<Decision> {
  const us = chess.turn();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  let bestMove = moves[0];
  let bestValue = -Infinity;
  for (const m of moves) {
    let v = gauss() * style.noise;
    if (m.san.endsWith('#') && rng() < style.mateSeen) v += 10000;
    if (m.captured && rng() < style.grab) v += VALUE[m.captured];
    if (m.promotion) v += VALUE[m.promotion] - 100;
    if (m.san.includes('+')) v += 40;
    v += habit(chess, m);
    if (rng() < style.look) {
      v += risk(chess, m.from, m.piece, us); // rescuing a piece that is attacked now
      const after = new Chess(chess.fen());
      after.move(m);
      v -= risk(after, m.to, m.promotion ?? m.piece, us);
    }
    if (v > bestValue) {
      bestValue = v;
      bestMove = m;
    }
  }
  // The engine is asked only so the game can tell when the cat blundered.
  const candidates = await analyser.analyse(chess.fen(), moves.length, 6);
  const best = candidates.length ? Math.max(...candidates.map((c) => c.score)) : null;
  const uci = uciOf(bestMove);
  const raw = candidates.find((c) => c.uci === uci)?.score;
  return { uci, bestScore: best, loss: best !== null && raw !== undefined ? best - raw : null, impulsive: false };
}

async function maiaMove(chess: Chess, style: MaiaStyle, analyser: Analyser, rng: Rng): Promise<Decision> {
  if (!maiaSource) throw new Error('Maia is not loaded');
  const fen = chess.fen();
  // The engine runs alongside, only so the game can tell when the cat blundered.
  const [policy, candidates] = await Promise.all([
    maiaSource(fen, style.elo, style.elo),
    analyser.analyse(fen, chess.moves().length, 6),
  ]);
  const weights = policy.map((x) => Math.pow(x.p, 1 / style.temperature));
  let uci = uciOf(pickWeighted(policy, weights, rng).move);
  const best = candidates.length ? Math.max(...candidates.map((c) => c.score)) : null;
  if (style.slip && best !== null && rng() < style.slip) {
    // Something that drops between a pawn and a half and a rook; else any worse move.
    const drops = candidates.filter((c) => best - c.score >= 150 && best - c.score <= 600);
    const worse = drops.length ? drops : candidates.filter((c) => best - c.score >= 50 && best - c.score < 3000);
    if (worse.length) uci = worse[Math.floor(rng() * worse.length)].uci;
  }
  const raw = candidates.find((c) => c.uci === uci)?.score;
  const top = candidates.reduce<(typeof candidates)[number] | null>((a, c) => (!a || c.score > a.score ? c : a), null);
  return { uci, bestScore: best, loss: best !== null && raw !== undefined ? best - raw : null, impulsive: false, bestUci: top?.uci };
}

/** Mate scores squashed to just beyond any normal eval (shorter mates rank higher). */
function squash(s: number): number {
  if (Math.abs(s) > MATE_SCORE / 2) {
    const n = (MATE_SCORE - Math.abs(s)) / 100;
    return Math.sign(s) * (3000 + Math.max(0, 50 - n) * 10);
  }
  return Math.max(-2900, Math.min(2900, s));
}

async function attentionMove(chess: Chess, moves: Move[], style: AttentionStyle, analyser: Analyser, rng: Rng): Promise<Decision> {
  const candidates = await analyser.analyse(chess.fen(), moves.length, style.depth);
  const score = new Map(candidates.map((c) => [c.uci, c.score]));
  const best = candidates.length ? Math.max(...candidates.map((c) => c.score)) : null;
  const them = chess.turn() === 'w' ? 'b' : 'w';
  const salient = (m: Move) => !!m.captured || m.san.includes('+') || chess.isAttacked(m.from, them);
  let noticed = moves.filter((m) => rng() < (salient(m) ? style.noticeSalient : style.notice));
  if (noticed.length === 0) noticed = [moves[Math.floor(rng() * moves.length)]];
  // A move the engine did not score (rare) is judged as the worst scored move.
  const worst = candidates.length ? Math.min(...candidates.map((c) => c.score)) : 0;
  const scored = noticed.map((m) => ({ m, s: squash(score.get(uciOf(m)) ?? worst) }));
  const top = Math.max(...scored.map((x) => x.s));
  const chosen = pickWeighted(scored, scored.map((x) => Math.exp((x.s - top) / style.temperature)), rng);
  const uci = uciOf(chosen.m);
  const raw = score.get(uci);
  return { uci, bestScore: best, loss: best !== null && raw !== undefined ? best - raw : null, impulsive: false };
}

/** Parses a UCI "info" line into a candidate, or null. Mate scores become huge centipawn values. */
export function parseInfo(line: string): { multipv: number; depth: number; cand: Candidate } | null {
  if (!line.startsWith('info') || !line.includes(' pv ')) return null;
  const depth = /\bdepth (\d+)/.exec(line);
  const mpv = /\bmultipv (\d+)/.exec(line);
  const cp = /\bscore cp (-?\d+)/.exec(line);
  const mate = /\bscore mate (-?\d+)/.exec(line);
  const pv = / pv (\S+)/.exec(line);
  if (!depth || !pv || (!cp && !mate)) return null;
  if (/\b(lowerbound|upperbound)\b/.test(line)) return null;
  let score: number;
  if (cp) score = parseInt(cp[1], 10);
  else {
    const n = parseInt(mate![1], 10);
    score = n > 0 ? MATE_SCORE - n * 100 : -MATE_SCORE - n * 100;
  }
  return { multipv: mpv ? parseInt(mpv[1], 10) : 1, depth: parseInt(depth[1], 10), cand: { uci: pv[1], score } };
}
