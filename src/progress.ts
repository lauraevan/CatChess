import { EVENT_CATS, EVENT_CHAIN, LADDER, type CatId, type VisLevel } from './cats';
import { eventActive, eventPrev, MEME_BOARD_COINS, MEME_COINS, MEME_PIECES_COINS } from './event';

export interface Record3 {
  w: number;
  l: number;
  d: number;
}

/** Stars a cat can give: any win, a win with Black, a win in 25 moves or fewer. */
export type Star = 'win' | 'black' | 'quick';
export const STARS: { id: Star; label: string }[] = [
  { id: 'win', label: 'Win a game' },
  { id: 'black', label: 'Win with Black' },
  { id: 'quick', label: 'Win in 25 moves or fewer' },
];
export const QUICK_MOVES = 25;

interface Progress {
  beaten: CatId[];
  hydraSeen: boolean;
  records: Partial<Record<CatId, Record3>>;
  stars: Partial<Record<CatId, Star[]>>;
  streak: number;
  bestStreak: number;
  /** Meme coins earned in total (from wins against meme cats). */
  coins?: number;
}

export interface Outcome {
  /** Meme coins from this game, and looks it unlocked. */
  coins?: number;
  coinUnlocks?: ('board' | 'pieces')[];
  /** The Hydra, when this win was the last of the four cats. */
  unlocked: CatId | null;
  newStars: Star[];
  streak: number;
  bestStreak: number;
}

export interface SavedGame {
  catId: CatId;
  color: 'w' | 'b';
  moves: string[]; // UCI
  /** Robo Cat's strength for this game. */
  elo?: number;
  /** A takeback was used (the game then gives no stars). */
  tb?: boolean;
  /** Visualization: the cat's step (older saves have blind: true, meaning the blindfold). */
  vis?: VisLevel;
  blind?: boolean;
  /** Timed games: the time control and each side's time left (ms). */
  clock?: { tc: string; w: number; b: number };
}

const KEY = 'catchess.progress.v1';
const GAME_KEY = 'catchess.game.v1';

function fresh(): Progress {
  return { beaten: [], hydraSeen: false, records: {}, stars: {}, streak: 0, bestStreak: 0 };
}

function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '');
    return {
      beaten: p.beaten ?? [],
      hydraSeen: !!p.hydraSeen,
      records: p.records ?? {},
      stars: p.stars ?? Object.fromEntries((p.beaten ?? []).map((id: CatId) => [id, ['win']])),
      streak: p.streak ?? 0,
      bestStreak: p.bestStreak ?? 0,
      coins: typeof p.coins === 'number' ? p.coins : 0,
    };
  } catch {
    return fresh();
  }
}

let state = load();
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(state));
  window.dispatchEvent(new Event('catchess:progress'));
};

export function isBeaten(id: CatId) {
  return state.beaten.includes(id);
}

/** Opponents that are not needed to wake the Hydra: the warm-ups and the kittens. */
export const WARMUPS: CatId[] = ['toy', 'sleepy', 'babyeric', 'sonnyjr'];
/** The four cats that guard the Hydra. */
export const GUARDS = LADDER.filter((id) => id !== 'hydra' && !WARMUPS.includes(id));

/** Every cat is open from the start; the Hydra wakes once all four are beaten. */
export function isUnlocked(id: CatId) {
  if (EVENT_CATS.includes(id)) {
    const prev = eventPrev(id);
    return eventActive() && (!prev || isBeaten(prev));
  }
  return id !== 'hydra' || GUARDS.every(isBeaten);
}

/** Event cats beaten so far. */
export const eventBeaten = () => EVENT_CATS.filter(isBeaten).length;

export function guardsBeaten() {
  return GUARDS.filter(isBeaten).length;
}

export function stars(id: CatId): Star[] {
  return state.stars[id] ?? [];
}

export const maxStars = () => LADDER.length * 3;
export const eventStars = () => EVENT_CATS.reduce((n, id) => n + stars(id).length, 0);

export function totalStars() {
  return LADDER.reduce((n, id) => n + stars(id).length, 0);
}

export function streak() {
  return { streak: state.streak, best: state.bestStreak };
}

export function record(id: CatId): Record3 {
  return state.records[id] ?? { w: 0, l: 0, d: 0 };
}

/** Records a finished game: the result, any new stars and the win streak. */
export function recordResult(id: CatId, result: 'w' | 'l' | 'd', color: 'w' | 'b', playerMoves: number, noStars = false): Outcome {
  const r = record(id);
  r[result]++;
  state.records[id] = r;
  // Robo Cat can be set to any strength, so it gives no stars and leaves the streak alone.
  if (id === 'robo') {
    save();
    return { unlocked: null, newStars: [], streak: state.streak, bestStreak: state.bestStreak };
  }
  const wasLocked = !isUnlocked('hydra');
  const nextEvent = EVENT_CHAIN.includes(id) ? (EVENT_CHAIN[EVENT_CHAIN.indexOf(id) + 1] as CatId | undefined) : undefined;
  const eventWasLocked = !!nextEvent && !isUnlocked(nextEvent);
  const newStars: Star[] = [];
  if (result === 'w') {
    if (!isBeaten(id)) state.beaten.push(id);
    const have = stars(id);
    const earned: Star[] = ['win'];
    if (color === 'b') earned.push('black');
    if (playerMoves <= QUICK_MOVES) earned.push('quick');
    if (!noStars) for (const s of earned) if (!have.includes(s)) newStars.push(s);
    state.stars[id] = [...have, ...newStars];
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
  } else if (result === 'l') {
    state.streak = 0;
  }
  let coins = 0;
  const coinUnlocks: ('board' | 'pieces')[] = [];
  if (result === 'w' && !noStars && MEME_COINS[id]) {
    const before = memeCoins();
    coins = MEME_COINS[id]!;
    state.coins = before + coins;
    if (before < MEME_BOARD_COINS && state.coins >= MEME_BOARD_COINS) coinUnlocks.push('board');
    if (before < MEME_PIECES_COINS && state.coins >= MEME_PIECES_COINS) coinUnlocks.push('pieces');
  }
  save();
  const unlocked = wasLocked && isUnlocked('hydra') ? 'hydra' : eventWasLocked && isUnlocked(nextEvent!) ? nextEvent! : null;
  return { unlocked, newStars, streak: state.streak, bestStreak: state.bestStreak, coins, coinUnlocks };
}

export const memeCoins = () => state.coins ?? 0;

export function hydraSeen() {
  return state.hydraSeen;
}

export function markHydraSeen() {
  state.hydraSeen = true;
  save();
}

export function resetProgress() {
  state = fresh();
  save();
  clearSavedGame();
  localStorage.removeItem('catchess.history.v1');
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

// ---------- finished games, for the History and Stats pages ----------

export interface GameRecord {
  id: string;
  catId: CatId;
  color: 'w' | 'b';
  result: 'w' | 'l' | 'd';
  why: string;
  moves: string[]; // UCI
  date: number; // ms since 1970
  /** Robo Cat's strength for this game. */
  elo?: number;
  /** Visualization: the cat's step (older saves have blind: true, meaning the blindfold). */
  vis?: VisLevel;
  blind?: boolean;
  /** Time control id, for timed games. */
  tc?: string;
  /** Filled in once the game review has run. */
  accuracy?: { w: number; b: number };
  counts?: { mine: Record<string, number>; theirs: Record<string, number> };
}

const HISTORY_KEY = 'catchess.history.v1';
const HISTORY_MAX = 200;

export function gameHistory(): GameRecord[] {
  try {
    const h = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(h) ? h : [];
  } catch {
    return [];
  }
}

function saveHistory(h: GameRecord[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, HISTORY_MAX)));
  } catch {
    /* storage full or unavailable */
  }
}

/** Adds a finished game (newest first) and returns its id. */
export function addGame(g: Omit<GameRecord, 'id' | 'date'>): string {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  saveHistory([{ ...g, id, date: Date.now() }, ...gameHistory()]);
  return id;
}

export function updateGame(id: string, patch: Partial<GameRecord>) {
  saveHistory(gameHistory().map((g) => (g.id === id ? { ...g, ...patch } : g)));
}

export function gameById(id: string): GameRecord | undefined {
  return gameHistory().find((g) => g.id === id);
}

/** A saved or finished game's Visualization step, if it was one. */
export function visOf(g: { vis?: VisLevel; blind?: boolean } | null | undefined): VisLevel | null {
  return g?.vis ?? (g?.blind ? 'blind' : null);
}
