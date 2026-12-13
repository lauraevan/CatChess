// Look-and-feel settings, remembered in the browser.
export const PIECE_SETS = [
  { id: 'staunty', name: 'Staunty' },
  { id: 'maestro', name: 'Maestro' },
  { id: 'cardinal', name: 'Cardinal' },
  { id: 'fresca', name: 'Fresca' },
  { id: 'merida', name: 'Merida' },
  { id: 'cburnett', name: 'Classic' },
] as const;

export const BOARD_THEMES = [
  { id: 'meadow', name: 'Meadow', light: '#f1f6d8', dark: '#64b04a' },
  { id: 'lagoon', name: 'Lagoon', light: '#e6f3ff', dark: '#4a8fe0' },
  { id: 'candy', name: 'Candy', light: '#ffeaf3', dark: '#e9699d' },
  { id: 'sunset', name: 'Sunset', light: '#fff0d6', dark: '#f0874a' },
  { id: 'sage', name: 'Sage', light: '#efe6d2', dark: '#8fa37a' },
  { id: 'walnut', name: 'Walnut', light: '#f0d9b5', dark: '#b58863' },
  { id: 'ocean', name: 'Ocean', light: '#dee3e6', dark: '#8ca2ad' },
  { id: 'slate', name: 'Slate', light: '#d9d9d9', dark: '#6f7a86' },
  { id: 'rose', name: 'Rose', light: '#f4e4e1', dark: '#c58f8a' },
] as const;

export type PieceSet = (typeof PIECE_SETS)[number]['id'];
export type BoardTheme = (typeof BOARD_THEMES)[number]['id'];

const KEY = 'catchess.settings.v1';
const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

interface Settings {
  pieces: PieceSet;
  board: BoardTheme;
}

function load(): Settings {
  const d: Settings = { pieces: 'staunty', board: 'meadow' };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (PIECE_SETS.some((p) => p.id === s.pieces)) d.pieces = s.pieces;
    if (BOARD_THEMES.some((b) => b.id === s.board)) d.board = s.board;
  } catch {
    /* defaults */
  }
  return d;
}

const state = load();
const listeners = new Set<() => void>();

export function get(): Readonly<Settings> {
  return state;
}

export function set(patch: Partial<Settings>) {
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

export function pieceUrl(code: string, set: PieceSet = state.pieces) {
  return `${BASE}pieces/${set}/${code}.svg`;
}

export function applyBoardTheme() {
  const t = BOARD_THEMES.find((b) => b.id === state.board)!;
  document.documentElement.style.setProperty('--light-sq', t.light);
  document.documentElement.style.setProperty('--dark-sq', t.dark);
}
