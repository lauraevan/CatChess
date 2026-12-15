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
  { id: 'meadow', name: 'Meadow', light: '#f2f7d4', dark: '#5fae3c' },
  { id: 'lagoon', name: 'Lagoon', light: '#e4f2ff', dark: '#3d8bf0' },
  { id: 'candy', name: 'Candy', light: '#ffe7f2', dark: '#ee5f9b' },
  { id: 'sunset', name: 'Sunset', light: '#fff0d2', dark: '#f5803c' },
  { id: 'walnut', name: 'Walnut', light: '#f7dcae', dark: '#c9803f' },
  { id: 'ocean', name: 'Ocean', light: '#dcf0f7', dark: '#3fa0c8' },
  { id: 'rose', name: 'Rose', light: '#ffe5e2', dark: '#e07a73' },
  { id: 'slate', name: 'Slate', light: '#dfe5ee', dark: '#5f7da3' },
  { id: 'sage', name: 'Sage (calm)', light: '#efe6d2', dark: '#8fa37a' },
] as const;

export type PieceSet = (typeof PIECE_SETS)[number]['id'];
export type BoardTheme = (typeof BOARD_THEMES)[number]['id'];

const KEY = 'catchess.settings.v2';
const OLD_KEY = 'catchess.settings.v1';
const BASE: string = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

interface Settings {
  pieces: PieceSet;
  board: BoardTheme;
}

function load(): Settings {
  const d: Settings = { pieces: 'staunty', board: 'meadow' };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { pieces: JSON.parse(localStorage.getItem(OLD_KEY) ?? '{}').pieces };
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
  // The kings are cats, whatever the piece set.
  if (code.endsWith('K')) return `${BASE}pieces/cat/${code}.svg`;
  return `${BASE}pieces/${set}/${code}.svg`;
}

export function applyBoardTheme() {
  const t = BOARD_THEMES.find((b) => b.id === state.board)!;
  document.documentElement.style.setProperty('--light-sq', t.light);
  document.documentElement.style.setProperty('--dark-sq', t.dark);
}
