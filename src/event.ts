import { EVENT_CHAIN, type CatId } from './cats';

/** The Meme Cat Event: about a month and a half, in the player's own time zone. */
export const EVENT_NAME = 'Meme Cat Event';
export const EVENT_START = new Date(2026, 11, 16); // 16 Dec 2026, 00:00
export const EVENT_END = new Date(2027, 1, 1); // 1 Feb 2027, 00:00

const now = () => {
  // A hidden override for testing: ?eventNow=2027-02-02
  const q = new URLSearchParams(location.search).get('eventNow');
  return q ? new Date(q) : new Date();
};

export const eventActive = () => {
  const t = now().getTime();
  return t >= EVENT_START.getTime() && t < EVENT_END.getTime();
};

/** Whole days left, rounded up (1 on the last day). */
export const daysLeft = () => Math.max(0, Math.ceil((EVENT_END.getTime() - now().getTime()) / 86400000));

export function timeLeftLabel() {
  const ms = EVENT_END.getTime() - now().getTime();
  if (ms <= 0) return 'ended';
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  return d >= 1 ? `${d}d ${h}h left` : `${h}h ${Math.floor((ms % 3600000) / 60000)}m left`;
}

/** The cat before this one in the event chain, or null for the first. */
export function eventPrev(id: CatId): CatId | null {
  const i = EVENT_CHAIN.indexOf(id);
  return i > 0 ? EVENT_CHAIN[i - 1] : null;
}

/** Meme coins for each win against a meme cat: harder cats pay more. */
export const MEME_COINS: Partial<Record<CatId, number>> = { polite: 5, bigeyes: 10, oiia: 15, nyan: 25, mittens: 100 };
/** Coins needed (in total, never spent) to keep the Meme looks for good. */
export const MEME_BOARD_COINS = 45;
export const MEME_PIECES_COINS = 90;
