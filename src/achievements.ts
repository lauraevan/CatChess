// Achievements: small goals across games, puzzles and reviews. Unlocked ones are kept with their date.
import type { CatId } from './cats';
import * as progress from './progress';
import { play as sound } from './sound';

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  /** A short symbol shown on the badge. */
  icon: string;
  tier: 'bronze' | 'silver' | 'gold';
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-game', name: 'First Steps', desc: 'Finish your first game.', icon: '🐾', tier: 'bronze' },
  { id: 'first-win', name: 'First Win', desc: 'Beat any cat.', icon: '🏆', tier: 'bronze' },
  { id: 'toy', name: 'Toy Story', desc: 'Beat Cat Toy.', icon: '🥝', tier: 'bronze' },
  { id: 'sleepy', name: 'Lights Out', desc: 'Beat Sleepy Nora.', icon: '💤', tier: 'bronze' },
  { id: 'kittens', name: 'Kitten Wrangler', desc: 'Beat Baby Eric and Sonny Jr.', icon: '🍼', tier: 'silver' },
  { id: 'guards', name: 'Guard Duty', desc: 'Beat all four Hydra guards.', icon: '🛡️', tier: 'silver' },
  { id: 'polite', name: 'Pardon Me', desc: 'Beat Beluga in the Meme Cat Event.', icon: '🙂', tier: 'bronze' },
  { id: 'mittens', name: 'Rated 1', desc: 'Beat Mittens. He is rated 1. How hard can it be?', icon: '🧤', tier: 'gold' },
  { id: 'meme-lord', name: 'Meme Lord', desc: 'Beat Nyan Cat, the Meme Cat Event boss.', icon: '😹', tier: 'gold' },
  { id: 'hydra', name: 'Hydra Slayer', desc: 'Beat the Hydra.', icon: '🐉', tier: 'gold' },
  { id: 'robo-1500', name: 'Robot Uprising', desc: 'Beat Robo Cat set to 1500 or more.', icon: '🤖', tier: 'silver' },
  { id: 'robo-2000', name: 'Machine Breaker', desc: 'Beat Robo Cat set to 2000 or more.', icon: '⚡', tier: 'gold' },
  { id: 'black', name: 'Dark Side', desc: 'Win a game with Black.', icon: '♚', tier: 'bronze' },
  { id: 'quick', name: 'Speedrun', desc: 'Win in 20 moves or fewer.', icon: '⏱️', tier: 'silver' },
  { id: 'knight-mate', name: 'Knightmare', desc: 'Checkmate with a knight.', icon: '♞', tier: 'silver' },
  { id: 'pawn-mate', name: 'Pawn Star', desc: 'Checkmate with a pawn.', icon: '♟', tier: 'gold' },
  { id: 'promote', name: 'Glow Up', desc: 'Promote a pawn in a game you win.', icon: '👑', tier: 'bronze' },
  { id: 'no-takeback', name: 'No Take-Backs', desc: 'Beat a Hydra guard without using a takeback.', icon: '✋', tier: 'bronze' },
  { id: 'accuracy-90', name: 'Sharp Claws', desc: 'Win with 90% accuracy or better.', icon: '🎯', tier: 'gold' },
  { id: 'brilliant', name: 'Brilliant!', desc: 'Play a brilliant move.', icon: '‼️', tier: 'gold' },
  { id: 'streak-3', name: 'On Fire', desc: 'Win 3 games in a row.', icon: '🔥', tier: 'silver' },
  { id: 'streak-5', name: 'Unstoppable', desc: 'Win 5 games in a row.', icon: '☄️', tier: 'gold' },
  { id: 'stars-10', name: 'Star Collector', desc: 'Earn 10 stars.', icon: '⭐', tier: 'silver' },
  { id: 'stars-all', name: 'All the Stars', desc: 'Earn every star.', icon: '🌟', tier: 'gold' },
  { id: 'puzzle', name: 'Puzzle Paw', desc: 'Solve a daily puzzle.', icon: '🧩', tier: 'bronze' },
  { id: 'puzzle-7', name: 'Puzzle Week', desc: 'Solve the daily puzzle 7 days in a row.', icon: '📅', tier: 'gold' },
  { id: 'student', name: 'Star Student', desc: 'Finish a teaching session with your coach.', icon: '🎓', tier: 'bronze' },
  { id: 'graduate', name: 'Graduate', desc: 'Finish every teaching session in the Learn course.', icon: '📜', tier: 'gold' },
  { id: 'games-25', name: 'Regular', desc: 'Play 25 games.', icon: '🎮', tier: 'silver' },
];

const KEY = 'catchess.achievements.v1';

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export function unlocked(): Record<string, number> {
  return load();
}

/** Marks achievements as earned and shows a toast for each new one. */
export function award(ids: string[]) {
  const have = load();
  const fresh = ids.filter((id) => !have[id] && ACHIEVEMENTS.some((a) => a.id === id));
  if (!fresh.length) return;
  for (const id of fresh) have[id] = Date.now();
  localStorage.setItem(KEY, JSON.stringify(have));
  fresh.forEach((id, i) => setTimeout(() => toast(ACHIEVEMENTS.find((a) => a.id === id)!), 1400 + i * 2600));
}

export interface GameFacts {
  catId: CatId;
  result: 'w' | 'l' | 'd';
  color: 'w' | 'b';
  playerMoves: number;
  roboElo?: number;
  /** The piece that gave checkmate, if the player mated. */
  matePiece?: string;
  promoted: boolean;
  tookBack: boolean;
  streak: number;
}

export function onGameEnd(f: GameFacts) {
  const ids = ['first-game'];
  const games = progress.gameHistory().length;
  if (games >= 25) ids.push('games-25');
  if (f.result === 'w') {
    ids.push('first-win');
    if (f.catId === 'toy') ids.push('toy');
    if (f.catId === 'sleepy') ids.push('sleepy');
    if (progress.isBeaten('babyeric') && progress.isBeaten('sonnyjr')) ids.push('kittens');
    if (progress.GUARDS.every(progress.isBeaten)) ids.push('guards');
    if (f.catId === 'hydra') ids.push('hydra');
    if (f.catId === 'polite') ids.push('polite');
    if (f.catId === 'nyan') ids.push('meme-lord');
    if (f.catId === 'mittens') ids.push('mittens');
    if (f.catId === 'robo' && (f.roboElo ?? 0) >= 1500) ids.push('robo-1500');
    if (f.catId === 'robo' && (f.roboElo ?? 0) >= 2000) ids.push('robo-2000');
    if (f.color === 'b') ids.push('black');
    if (f.playerMoves <= 20) ids.push('quick');
    if (f.matePiece === 'n') ids.push('knight-mate');
    if (f.matePiece === 'p') ids.push('pawn-mate');
    if (f.promoted) ids.push('promote');
    if (!f.tookBack && progress.GUARDS.includes(f.catId)) ids.push('no-takeback');
    if (f.streak >= 3) ids.push('streak-3');
    if (f.streak >= 5) ids.push('streak-5');
  }
  const stars = progress.totalStars();
  if (stars >= 10) ids.push('stars-10');
  if (stars >= progress.maxStars()) ids.push('stars-all');
  award(ids);
}

export function onReview(won: boolean, accuracy: number, brilliant: boolean) {
  const ids: string[] = [];
  if (won && accuracy >= 90) ids.push('accuracy-90');
  if (brilliant) ids.push('brilliant');
  award(ids);
}

export function onPuzzle(streak: number) {
  award(streak >= 7 ? ['puzzle', 'puzzle-7'] : ['puzzle']);
}

function toast(a: Achievement) {
  let host = document.querySelector<HTMLElement>('.toasts');
  if (!host) {
    host = document.createElement('div');
    host.className = 'toasts';
    document.body.append(host);
  }
  const t = document.createElement('a');
  t.className = `toast ${a.tier}`;
  t.href = '#awards';
  t.innerHTML = `<span class="t-badge"></span><span><small>Achievement unlocked</small><b></b></span>`;
  t.querySelector('.t-badge')!.textContent = a.icon;
  t.querySelector('b')!.textContent = a.name;
  host.append(t);
  sound('unlock');
  setTimeout(() => t.classList.add('out'), 4200);
  setTimeout(() => t.remove(), 4800);
}
