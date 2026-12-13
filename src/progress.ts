import { LADDER, type CatId } from './cats';

export interface Record3 {
  w: number;
  l: number;
  d: number;
}

interface Progress {
  beaten: CatId[];
  hydraSeen: boolean;
  records: Partial<Record<CatId, Record3>>;
}

export interface SavedGame {
  catId: CatId;
  color: 'w' | 'b';
  moves: string[]; // UCI
}

const KEY = 'catchess.progress.v1';
const GAME_KEY = 'catchess.game.v1';

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '');
    return { beaten: p.beaten ?? [], hydraSeen: !!p.hydraSeen, records: p.records ?? {} };
  } catch {
    return { beaten: [], hydraSeen: false, records: {} };
  }
}

let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

export function isBeaten(id: CatId) {
  return state.beaten.includes(id);
}

export function isUnlocked(id: CatId) {
  const i = LADDER.indexOf(id);
  return i === 0 || isBeaten(LADDER[i - 1]);
}

export function record(id: CatId): Record3 {
  return state.records[id] ?? { w: 0, l: 0, d: 0 };
}

/** Records a finished game. Returns the cat that just got unlocked, if any. */
export function recordResult(id: CatId, result: 'w' | 'l' | 'd'): CatId | null {
  const r = record(id);
  r[result]++;
  state.records[id] = r;
  let unlocked: CatId | null = null;
  if (result === 'w' && !isBeaten(id)) {
    state.beaten.push(id);
    const next = LADDER[LADDER.indexOf(id) + 1];
    if (next) unlocked = next;
  }
  save();
  return unlocked;
}

export function hydraSeen() {
  return state.hydraSeen;
}

export function markHydraSeen() {
  state.hydraSeen = true;
  save();
}

export function resetProgress() {
  state = { beaten: [], hydraSeen: false, records: {} };
  save();
  clearSavedGame();
}

export function saveGame(g: SavedGame) {
  localStorage.setItem(GAME_KEY, JSON.stringify(g));
}

export function loadGame(): SavedGame | null {
  try {
    const g = JSON.parse(localStorage.getItem(GAME_KEY) ?? '');
    return g && g.catId && Array.isArray(g.moves) ? g : null;
  } catch {
    return null;
  }
}

export function clearSavedGame() {
  localStorage.removeItem(GAME_KEY);
}
