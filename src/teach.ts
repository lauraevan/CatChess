// The coach's teaching brain: explains WHY a move is good or bad in plain words,
// from the position itself (captures, hanging pieces, forks, checks, mate threats, development).
import { Chess, type Move, type Square } from 'chess.js';

type Color = 'w' | 'b';
type PType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export const VALUE: Record<PType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME: Record<PType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** Kinds of idea, most important first: the coach uses these to give a nudge before the answer. */
export type Motif = 'mate' | 'mateThreat' | 'promote' | 'fork' | 'free' | 'winTrade' | 'check' | 'save' | 'defend' | 'attack' | 'castle' | 'develop' | 'centre' | 'trade' | 'quiet';

export interface Reason {
  motif: Motif;
  text: string;
}

export const MOTIF_NUDGE: Partial<Record<Motif, string>> = {
  mate: 'There is a checkmate on the board!',
  mateThreat: 'You can make a mating threat.',
  promote: 'A pawn can become a queen.',
  fork: 'Look for a fork: one piece attacking two things at once.',
  free: 'Something is free: look at every capture.',
  winTrade: 'You can win material with a capture.',
  check: 'Look at your checks.',
  save: 'One of your pieces is in danger.',
  defend: 'Something of yours needs protecting.',
  attack: 'You can attack one of their pieces.',
  castle: 'Think about your king\'s safety.',
  develop: 'Get another piece into the game.',
  centre: 'Fight for the centre.',
};

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

/** Is the piece on `sq` in danger: attacked and undefended, or attacked by something cheaper? */
export function inDanger(c: Chess, sq: Square): boolean {
  const p = c.get(sq);
  if (!p || p.type === 'k') return false;
  const attackers = c.attackers(sq, other(p.color));
  if (!attackers.length) return false;
  const defenders = c.attackers(sq, p.color);
  if (!defenders.length) return true;
  return attackers.some((a) => VALUE[c.get(a)!.type as PType] < VALUE[p.type as PType]);
}

/** Pieces of `color` in danger. */
export function hangingPieces(c: Chess, color: Color): Square[] {
  const out: Square[] = [];
  for (const row of c.board()) for (const p of row) if (p && p.color === color && inDanger(c, p.square)) out.push(p.square);
  return out;
}

/** The same position with the other side to move (for "what does this threaten?"). */
function passTurn(fen: string): Chess | null {
  const f = fen.split(' ');
  f[1] = f[1] === 'w' ? 'b' : 'w';
  f[3] = '-';
  try {
    const c = new Chess(f.join(' '));
    return c;
  } catch {
    return null;
  }
}

function mateThreat(after: Chess, mover: Color): Move | null {
  if (after.inCheck()) return null;
  const p = passTurn(after.fen());
  if (!p || p.turn() !== mover) return null;
  for (const mv of p.moves({ verbose: true })) {
    p.move(mv);
    const mate = p.isCheckmate();
    p.undo();
    if (mate) return mv;
  }
  return null;
}

/** Possessives: whose pieces the move's text talks about. */
export interface Voice {
  mine: string; // "your" / "its"
  theirs: string; // "their" / "your"
}
export const YOU: Voice = { mine: 'your', theirs: 'their' };
export const THEM: Voice = { mine: 'their', theirs: 'your' };

/**
 * Why a move is good (from the mover's side). `fen` is the position before the move.
 * Returns the reasons, most important first (never empty).
 */
export function explainMove(fen: string, uci: string, v: Voice = YOU): Reason[] {
  const before = new Chess(fen);
  const after = new Chess(fen);
  let mv: Move;
  try {
    mv = after.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  } catch {
    return [{ motif: 'quiet', text: 'it is the engine\'s top choice here' }];
  }
  const me = mv.color as Color;
  const them = other(me);
  const R: Reason[] = [];
  const piece = NAME[mv.piece as PType];
  const plies = before.history().length + Number(fen.split(' ')[5] ?? 1) * 2;

  if (after.isCheckmate()) return [{ motif: 'mate', text: `${mv.san} is checkmate!` }];

  if (mv.promotion) R.push({ motif: 'promote', text: `it promotes the pawn to a ${NAME[mv.promotion as PType]}` });

  // Forks: the moved piece now attacks two or more valuable or loose targets (the king counts).
  const targets: Square[] = [];
  for (const row of after.board())
    for (const p of row) {
      if (!p || p.color !== them) continue;
      if (!after.attackers(p.square, me).includes(mv.to)) continue;
      const loose = !after.attackers(p.square, them).length;
      if (p.type === 'k' || VALUE[p.type as PType] > VALUE[mv.piece as PType] || loose) targets.push(p.square);
    }
  const movedSafe = !inDanger(after, mv.to);
  if (targets.length >= 2 && (movedSafe || after.inCheck())) {
    const names = targets.sort((a, b) => VALUE[after.get(b)!.type as PType] - VALUE[after.get(a)!.type as PType]).slice(0, 2).map((s) => NAME[after.get(s)!.type as PType]);
    R.push({ motif: 'fork', text: `${v.mine} ${piece} forks ${v.theirs} ${names[0]} and ${names[1]}` });
  }

  // Captures: free, winning trade, or even trade.
  if (mv.captured) {
    const got = NAME[mv.captured as PType];
    const recapture = after.attackers(mv.to, them).length > 0;
    if (!recapture) R.push({ motif: 'free', text: `it wins ${v.theirs} ${got} for free` });
    else if (VALUE[mv.captured as PType] > VALUE[mv.piece as PType]) R.push({ motif: 'winTrade', text: `it takes a ${got} with a ${piece}: even if they take back, you win material` });
    else if (VALUE[mv.captured as PType] === VALUE[mv.piece as PType]) R.push({ motif: 'trade', text: `it trades ${piece}s` });
    else R.push({ motif: 'trade', text: `it takes the ${got}` });
  }

  const threat = mateThreat(after, me);
  if (threat) R.push({ motif: 'mateThreat', text: `it threatens checkmate with ${threat.san}` });

  if (after.inCheck() && !R.some((r) => r.motif === 'fork')) R.push({ motif: 'check', text: 'it gives check, so they must deal with that first' });

  // Rescues: the piece was in danger and now is not; or another piece is protected now.
  if (inDanger(before, mv.from as Square) && movedSafe && !mv.captured) R.push({ motif: 'save', text: `it moves ${v.mine} ${piece} out of danger` });
  const wasLoose = hangingPieces(before, me).filter((s) => s !== mv.from);
  const nowLoose = new Set(hangingPieces(after, me));
  const saved = wasLoose.filter((s) => !nowLoose.has(s) && after.get(s));
  if (saved.length) R.push({ motif: 'defend', text: `it protects ${v.mine} ${NAME[after.get(saved[0])!.type as PType]} on ${saved[0]}` });

  // Attacks on a single valuable or loose piece.
  if (!R.some((r) => r.motif === 'fork') && targets.length === 1 && movedSafe) {
    const t = after.get(targets[0])!;
    if (t.type !== 'k') R.push({ motif: 'attack', text: `it attacks ${v.theirs} ${NAME[t.type as PType]} on ${targets[0]}` });
  }

  if (mv.isKingsideCastle() || mv.isQueensideCastle()) R.push({ motif: 'castle', text: 'it castles: the king gets safe and the rook joins the game' });

  // Opening principles.
  if (plies < 30) {
    const back = me === 'w' ? '1' : '8';
    if ((mv.piece === 'n' || mv.piece === 'b') && mv.from[1] === back) R.push({ motif: 'develop', text: `it develops ${v.mine} ${piece} toward the centre` });
    if (mv.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(mv.to)) R.push({ motif: 'centre', text: 'it grabs space in the centre' });
  }

  if (!R.length) R.push({ motif: 'quiet', text: `it improves ${v.mine} position without giving anything away` });
  const order: Motif[] = ['mate', 'mateThreat', 'promote', 'fork', 'free', 'winTrade', 'save', 'check', 'defend', 'attack', 'castle', 'trade', 'develop', 'centre', 'quiet'];
  return R.sort((a, b) => order.indexOf(a.motif) - order.indexOf(b.motif));
}

/** Join reasons into one sentence: "it forks ..., and it gives check". */
export function joinReasons(rs: Reason[], max = 2) {
  const t = rs.slice(0, max).map((r) => r.text);
  return t.length > 1 ? `${t[0]}, and ${t[1].replace(/^it /, '')}` : t[0];
}

/**
 * Why the player's move was a mistake: what the opponent's best reply does.
 * `fen` is the position before the player's move.
 */
export function explainMistake(fen: string, playerUci: string, replyUci: string | null): string | null {
  const after = new Chess(fen);
  let mv: Move;
  try {
    mv = after.move({ from: playerUci.slice(0, 2), to: playerUci.slice(2, 4), promotion: playerUci[4] || 'q' });
  } catch {
    return null;
  }
  const parts: string[] = [];
  if (replyUci) {
    const rs = explainMove(after.fen(), replyUci, THEM);
    const reply = new Chess(after.fen()).move({ from: replyUci.slice(0, 2), to: replyUci.slice(2, 4), promotion: replyUci[4] || 'q' });
    const strong = rs.filter((r) => ['mate', 'mateThreat', 'promote', 'fork', 'free', 'winTrade', 'check'].includes(r.motif));
    if (strong.length) parts.push(strong[0].motif === 'mate' ? `${reply.san} is checkmate` : `${reply.san} ${joinReasons(strong).replace(/^it /, '')}`);
  }
  if (!parts.length && inDanger(after, mv.to as Square)) parts.push(`your ${NAME[mv.piece as PType]} on ${mv.to} can be taken`);
  if (!parts.length) {
    const loose = hangingPieces(after, mv.color as Color);
    if (loose.length) parts.push(`it leaves your ${NAME[after.get(loose[0])!.type as PType]} on ${loose[0]} hanging`);
  }
  return parts[0] ?? null;
}

/** Short opening advice after the player's move, if a principle was broken. */
export function openingTip(fenBefore: string, uci: string, plyBefore: number): string | null {
  if (plyBefore > 16) return null;
  const c = new Chess(fenBefore);
  const mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const me = mv.color as Color;
  const back = me === 'w' ? '1' : '8';
  const undeveloped = (['b1', 'g1', 'c1', 'f1'] as const).map((s) => (me === 'w' ? s : (s[0] + '8') as Square)).filter((s) => {
    const p = c.get(s as Square);
    return p && p.color === me && (p.type === 'n' || p.type === 'b');
  }).length;
  if (mv.piece === 'q' && plyBefore < 8 && !mv.captured) return 'Tip: bringing the queen out early lets the opponent attack it and gain time. Develop knights and bishops first.';
  if (mv.piece === 'k' && !mv.isKingsideCastle() && !mv.isQueensideCastle() && !mv.captured && plyBefore < 20) return 'Tip: moving the king loses the right to castle. Try to castle early instead.';
  if (mv.piece === 'p' && ['a', 'h'].includes(mv.from[0]) && plyBefore < 10 && undeveloped >= 3) return 'Tip: edge pawn moves do little in the opening. Control the centre and develop pieces.';
  if ((mv.piece === 'n' || mv.piece === 'b') && mv.from[1] !== back && plyBefore < 12 && undeveloped >= 2 && !mv.captured) return 'Tip: try not to move the same piece twice in the opening. Get the other pieces out first.';
  return null;
}
