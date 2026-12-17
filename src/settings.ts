// Look-and-feel settings, remembered in the browser.
export const PIECE_SETS = [
  { id: 'staunty', name: 'Staunty' },
  { id: 'maestro', name: 'Maestro' },
  { id: 'cardinal', name: 'Cardinal' },
  { id: 'fresca', name: 'Fresca' },
  { id: 'merida', name: 'Merida' },
  { id: 'cburnett', name: 'Classic' },
  { id: 'meme', name: 'Meme Cats' },
] as const;

export const BOARD_THEMES = [
  { id: 'meadow', name: 'Meadow', light: '#f2f7d4', dark: '#5fae3c' },
  { id: 'lagoon', name: 'Lagoon', light: '#e4f2ff', dark: '#3d8bf0' },
  { id: 'candy', name: 'Candy', light: '#ffe7f2', dark: '#ee5f9b' },
  { id: 'sunset', name: 'Sunset', light: '#fff0d2', dark: '#f5803c' },
  { id: 'walnut', name: 'Walnut', light: '#f7dcae', dark: '#c9803f' },
  { id: 'ocean', name: 'Ocean', light: '#dcf0f7', dark: '#3fa0c8' },
  { id: 'rose', name: 'Rose', light: '#ffe5e2', dark: '#e07a73' },
  { id: 'slate', name: 'Slate', light: '#dfe5ee', dark: '#5f7da3' },
  { id: 'sage', name: 'Sage (calm)', light: '#efe6d2', dark: '#8fa37a' },
  { id: 'meme', name: 'Meme (space)', light: '#ffc6e5', dark: '#1b2b63' },
] as const;

export type PieceSet = (typeof PIECE_SETS)[number]['id'];
export type BoardTheme = (typeof BOARD_THEMES)[number]['id'];

const KEY = 'catchess.settings.v2';
const OLD_KEY = 'catchess.settings.v1';
const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export type AnimSpeed = 'slow' | 'normal' | 'fast' | 'off';
export type Chatter = 'lots' | 'normal' | 'quiet' | 'off';
/** How a board shows its pieces: normally, as paw prints (colour only), or not at all. */
export type Blindfold = 'off' | 'paws' | 'hidden' | 'ghost-w' | 'ghost-b';

export interface Settings {
  pieces: PieceSet;
  board: BoardTheme;
  /** Your name, for the greeting and your side of the board. Empty means "You". */
  name: string;
  coords: boolean;
  legalDots: boolean;
  lastMove: boolean;
  anim: AnimSpeed;
  autoQueen: boolean;
  confirmResign: boolean;
  paws: boolean;
  chatter: Chatter;
  confetti: boolean;
  volume: number; // 0-100
}

export const DEFAULTS: Settings = {
  pieces: 'staunty',
  board: 'meadow',
  name: '',
  coords: true,
  legalDots: true,
  lastMove: true,
  anim: 'normal',
  autoQueen: false,
  confirmResign: true,
  paws: true,
  chatter: 'normal',
  confetti: true,
  volume: 80,
};

function load(): Settings {
  const d: Settings = { ...DEFAULTS };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { pieces: JSON.parse(localStorage.getItem(OLD_KEY) ?? '{}').pieces };
    if (PIECE_SETS.some((p) => p.id === s.pieces)) d.pieces = s.pieces;
    if (BOARD_THEMES.some((b) => b.id === s.board)) d.board = s.board;
    if (typeof s.name === 'string') d.name = s.name.slice(0, 20);
    for (const k of ['coords', 'legalDots', 'lastMove', 'autoQueen', 'confirmResign', 'paws', 'confetti'] as const) if (typeof s[k] === 'boolean') d[k] = s[k];
    if (['slow', 'normal', 'fast', 'off'].includes(s.anim)) d.anim = s.anim;
    if (['lots', 'normal', 'quiet', 'off'].includes(s.chatter)) d.chatter = s.chatter;
    if (typeof s.volume === 'number') d.volume = Math.max(0, Math.min(100, s.volume));
  } catch {
    /* defaults */
  }
  return d;
}

/** The player's name for display: their own, or "You". */
export function playerName(): string {
  return state.name.trim() || 'You';
}

/** Puts every setting back to how it started. */
export function resetSettings() {
  set({ ...DEFAULTS });
}

const state = load();
const listeners = new Set<() => void>();

export function get(): Readonly<Settings> {
  return state;
}

// ---------- Unlockable looks (the Meme board and pieces) ----------
type LockCheck = (kind: 'board' | 'pieces', id: string) => string | null;
let lockCheck: LockCheck = () => null;
/** Why a board or piece set is locked (e.g. "45 meme coins"), or null when it can be used. */
export const lockOf: LockCheck = (kind, id) => lockCheck(kind, id);
export function setLockCheck(fn: LockCheck) {
  lockCheck = fn;
  applyBoardTheme();
  listeners.forEach((l) => l());
}
/** A look forced for a while (Meme Cat games use the meme pieces). */
let forced: { pieces?: PieceSet } | null = null;
export function setForced(f: { pieces?: PieceSet } | null) {
  if (JSON.stringify(f) === JSON.stringify(forced)) return;
  forced = f;
  listeners.forEach((l) => l());
}
export const effPieces = (): PieceSet => forced?.pieces ?? (lockOf('pieces', state.pieces) ? DEFAULTS.pieces : state.pieces);
export const effBoard = (): BoardTheme => (lockOf('board', state.board) ? DEFAULTS.board : state.board);

export function set(patch: Partial<Settings>) {
  if (patch.board && lockOf('board', patch.board)) delete patch.board;
  if (patch.pieces && lockOf('pieces', patch.pieces)) delete patch.pieces;
  Object.assign(state, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage may be unavailable */
  }
  applyBoardTheme();
  listeners.forEach((l) => l());
}

export function onChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function pieceUrl(code: string, set: PieceSet = effPieces()) {
  // The kings are cats, whatever the piece set (the Meme set has recoloured ones).
  if (code.endsWith('K') && set !== 'meme') return `${BASE}pieces/cat/${code}.svg`;
  // ?v=3: the Meme set was redrawn, so browsers must not keep the old pictures.
  return `${BASE}pieces/${set}/${code}.svg${set === 'meme' ? '?v=3' : ''}`;
}

/** A piece's picture on a game board: Visualization games turn it into a paw print, or nothing ('ghost-w' hides White's). */
export function boardPieceUrl(code: string, blind: Blindfold) {
  if (blind === 'paws') return `${BASE}pieces/blind/${code[0]}.svg`;
  if (blind === 'hidden' || blind === `ghost-${code[0]}`) return `${BASE}pieces/blind/none.svg`;
  return pieceUrl(code);
}

const ANIM_MS: Record<AnimSpeed, number> = { slow: 380, normal: 240, fast: 120, off: 0 };

/** How long a piece takes to slide, in ms (0 when animations are off). */
export function animMs(): number {
  return ANIM_MS[state.anim];
}

export function applyBoardTheme() {
  const t = BOARD_THEMES.find((b) => b.id === effBoard())!;
  const root = document.documentElement;
  root.classList.toggle('board-meme', t.id === 'meme');
  root.style.setProperty('--light-sq', t.light);
  root.style.setProperty('--dark-sq', t.dark);
  root.style.setProperty('--move-ms', `${ANIM_MS[state.anim]}ms`);
  root.classList.toggle('no-coords', !state.coords);
  root.classList.toggle('no-dots', !state.legalDots);
  root.classList.toggle('no-lastmove', !state.lastMove);
  root.classList.toggle('no-anim', state.anim === 'off');
}
