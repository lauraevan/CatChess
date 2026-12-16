// Chess with custom pieces, for the Sandbox: pieces can take several hits, be 2x2 or 3x3 giants, and have
// extra moves. Normal check and checkmate still decide the game (kings stay normal 1x1 one-hit pieces).
// There is no castling or en passant in these games. Pure logic: shared by the game screen and the AI worker.

export type Side = 'w' | 'b';
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export const EXTRA_KINDS = ['n', 'b', 'r', 'q', 'k'] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];

export interface CPiece {
  id: number;
  color: Side;
  kind: Kind;
  /** The piece's bottom-left square: file 0-7 (a-h), rank 0-7 (1-8). A giant also covers f+1 and r+1. */
  f: number;
  r: number;
  size: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  tint?: string;
  extra: ExtraKind[];
}

export interface CState {
  pieces: CPiece[];
  turn: Side;
  ply: number;
}

export interface CMove {
  id: number;
  /** Destination of the bottom-left square. */
  f: number;
  r: number;
  /** Enemy pieces under the destination: each takes one hit. */
  hits: number[];
}

export interface Applied {
  state: CState;
  /** True when every hit piece was taken and the mover went through; false when it bounced back. */
  moved: boolean;
  killed: CPiece[];
  damaged: CPiece[];
  promoted: boolean;
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const VALUE: Record<Kind, number> = { p: 100, n: 300, b: 315, r: 500, q: 900, k: 0 };

/** Whether a piece has anything that changes the rules (colour alone does not). */
export function changesRules(p: Pick<CPiece, 'hp' | 'size' | 'extra'>): boolean {
  return p.hp > 1 || p.size > 1 || p.extra.length > 0;
}

/** For each of the 64 squares, the index into `pieces` of the piece covering it, or -1. */
export function occupancy(pieces: CPiece[]): Int16Array {
  const occ = new Int16Array(64).fill(-1);
  pieces.forEach((p, i) => {
    for (let df = 0; df < p.size; df++) for (let dr = 0; dr < p.size; dr++) occ[(p.r + dr) * 8 + p.f + df] = i;
  });
  return occ;
}

/**
 * What a piece would land on at anchor (f, r): null if off the board or a friendly piece is in the way,
 * otherwise the enemy pieces (indices) under it.
 */
function landing(pieces: CPiece[], occ: Int16Array, me: number, f: number, r: number): number[] | null {
  const p = pieces[me];
  if (f < 0 || r < 0 || f + p.size > 8 || r + p.size > 8) return null;
  const hits: number[] = [];
  for (let df = 0; df < p.size; df++)
    for (let dr = 0; dr < p.size; dr++) {
      const o = occ[(r + dr) * 8 + f + df];
      if (o === -1 || o === me) continue;
      if (pieces[o].color === p.color) return null;
      if (!hits.includes(o)) hits.push(o);
    }
  return hits;
}

/** Every move ignoring whether it leaves your own king in check. */
export function pseudoMoves(s: CState, side: Side = s.turn): CMove[] {
  const occ = occupancy(s.pieces);
  const out: CMove[] = [];
  s.pieces.forEach((p, i) => {
    if (p.color !== side) return;
    const seen = new Set<number>();
    const add = (f: number, r: number, hits: number[]) => {
      const key = r * 8 + f;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id: p.id, f, r, hits: hits.map((h) => s.pieces[h].id) });
    };
    const leap = (offs: number[][]) => {
      for (const [df, dr] of offs) {
        const h = landing(s.pieces, occ, i, p.f + df, p.r + dr);
        if (h) add(p.f + df, p.r + dr, h);
      }
    };
    const slide = (dirs: number[][]) => {
      for (const [df, dr] of dirs) {
        for (let k = 1; k < 8; k++) {
          const h = landing(s.pieces, occ, i, p.f + df * k, p.r + dr * k);
          if (!h) break;
          add(p.f + df * k, p.r + dr * k, h);
          if (h.length) break;
        }
      }
    };
    const moveAs = (kind: Kind) => {
      if (kind === 'n') leap(KNIGHT);
      else if (kind === 'k') leap(KING);
      else if (kind === 'b') slide(DIAG);
      else if (kind === 'r') slide(ORTHO);
      else if (kind === 'q') slide([...DIAG, ...ORTHO]);
      else if (kind === 'p') {
        const dir = p.color === 'w' ? 1 : -1;
        const one = landing(s.pieces, occ, i, p.f, p.r + dir);
        if (one && !one.length) {
          add(p.f, p.r + dir, []);
          const home = p.color === 'w' ? p.r === 1 : p.r + p.size - 1 === 6;
          const two = landing(s.pieces, occ, i, p.f, p.r + 2 * dir);
          if (home && two && !two.length) add(p.f, p.r + 2 * dir, []);
        }
        for (const df of [-1, 1]) {
          const h = landing(s.pieces, occ, i, p.f + df, p.r + dir);
          if (h && h.length) add(p.f + df, p.r + dir, h);
        }
      }
    };
    moveAs(p.kind);
    for (const e of p.extra) if (e !== p.kind) moveAs(e);
  });
  return out;
}

export function apply(s: CState, m: CMove): Applied {
  const pieces = s.pieces.map((p) => ({ ...p }));
  const mover = pieces.find((p) => p.id === m.id)!;
  const killed: CPiece[] = [];
  const damaged: CPiece[] = [];
  for (const hid of m.hits) {
    const t = pieces.find((p) => p.id === hid)!;
    t.hp -= 1;
    (t.hp <= 0 ? killed : damaged).push(t);
  }
  const moved = damaged.length === 0;
  let promoted = false;
  if (moved) {
    mover.f = m.f;
    mover.r = m.r;
    const lastRank = mover.color === 'w' ? mover.r + mover.size - 1 === 7 : mover.r === 0;
    if (mover.kind === 'p' && lastRank) {
      mover.kind = 'q';
      promoted = true;
    }
  }
  return {
    state: { pieces: pieces.filter((p) => p.hp > 0), turn: s.turn === 'w' ? 'b' : 'w', ply: s.ply + 1 },
    moved,
    killed,
    damaged,
    promoted,
  };
}

/** Whether `side`'s king could be taken right now. */
export function inCheck(s: CState, side: Side): boolean {
  const king = s.pieces.find((p) => p.kind === 'k' && p.color === side);
  if (!king) return true;
  const enemy = side === 'w' ? 'b' : 'w';
  return pseudoMoves(s, enemy).some((m) => m.hits.includes(king.id));
}

export function legalMoves(s: CState): CMove[] {
  return pseudoMoves(s).filter((m) => !inCheck(apply(s, m).state, s.turn));
}

export type Status = { over: false } | { over: true; winner: Side | null; why: string };

export function status(s: CState): Status {
  if (!legalMoves(s).length) {
    if (inCheck(s, s.turn)) return { over: true, winner: s.turn === 'w' ? 'b' : 'w', why: 'by checkmate' };
    return { over: true, winner: null, why: 'by stalemate' };
  }
  if (s.pieces.every((p) => p.kind === 'k')) return { over: true, winner: null, why: 'with only kings left' };
  if (s.ply >= 400) return { over: true, winner: null, why: 'by the move limit' };
  return { over: false };
}

/** Rough worth of a piece: its type, times its hits, more for a giant and for extra moves. */
export function worth(p: CPiece): number {
  const base = p.kind === 'k' ? 0 : VALUE[p.kind] + p.extra.reduce((s, e) => s + VALUE[e] * 0.35, 0);
  return base * (1 + 0.7 * (Math.min(p.hp, 30) - 1)) * (p.size === 3 ? 2.5 : p.size === 2 ? 1.8 : 1);
}

const SQ = 'abcdefgh';
export const sqName = (f: number, r: number) => SQ[f] + (r + 1);

/** A short description of a move for the move list, like "N♦ g1–f3", "Qxd7" or "R hits c4". */
export function moveText(s: CState, m: CMove, a: Applied): string {
  const p = s.pieces.find((x) => x.id === m.id)!;
  const letter = p.kind === 'p' ? '' : p.kind.toUpperCase();
  const to = sqName(m.f, m.r);
  if (!m.hits.length) return `${letter || ''}${to}`;
  if (!a.moved) return `${letter || sqName(p.f, p.r)[0]}→${to} hit`;
  const multi = a.killed.length > 1 ? `×${a.killed.length}` : '';
  return `${letter || sqName(p.f, p.r)[0]}x${to}${multi}${a.promoted ? '=Q' : ''}`;
}
