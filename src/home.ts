import { get as getSettings } from './settings';
// The home page: a welcome with the next cat to play, a daily mate-in-one puzzle on a small board,
// progress, Coach Sonny's tip of the day, recent games, Robo Cat and a word from the Hydra.
import { Chess, type Square as CSquare } from 'chess.js';
import { CATS, catById, eloLabel, LADDER, roboCat, toLine, visCat, type CatId } from './cats';
import * as progress from './progress';
import { Board, type Square } from './board';
import { ICONS } from './icons';
import { play as sound } from './sound';
import { confetti } from './confetti';
import * as achievements from './achievements';
import { coachSettings } from './coach';
import PUZZLES from './puzzles.json';

export interface HomeHandlers {
  /** Go to a hash route. */
  go(hash: string): void;
  /** Continue the saved game. */
  resume(): void;
}

const DAY = 86_400_000;
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / DAY);
const pick = <T,>(xs: T[], n: number) => xs[((n % xs.length) + xs.length) % xs.length];

const TIPS = [
  'Before every move, ask: what did their last move attack? Cats forget this. You should not.',
  'Knights on the rim are dim. Bring them toward the middle, where they can reach eight squares.',
  'Castle early. A king in the middle is a king in danger. Ask Eric, he never leaves the middle of the sofa.',
  'Count attackers and defenders before you take. Two cats on one sock: someone loses the sock.',
  'If you see a good move, sit on your paws and look for a better one.',
  'Checks, captures, threats: look at those first, for both sides, every move.',
  'Do not move the same piece twice in the opening unless you have to. Get everyone out of bed.',
  'A piece that is not defended is a piece that can be pounced on. Keep your pieces protecting each other.',
  'Ahead in material? Trade pieces, not pawns. A simple position is easier to win.',
  'Behind? Keep pieces on the board and make things messy. Cats love a mess.',
  'Rooks love open files. Put them where nothing stands in front of them.',
  'In the endgame the king is a fighter. Walk it to the middle.',
  'A pawn on the seventh rank is worth watching. Very closely. Like a laser dot.',
  'When you are winning, check that you are not about to stalemate. A draw from a win is a sad meow.',
  'Two bishops together are strong in open positions. Keep them both if you can.',
  'Pin a piece to the king and it cannot move. Then hit it again.',
  'Look for forks: one piece attacking two things at once. Knights are the best at this.',
  'Play the clock in your head: take time on hard moves, move quickly on easy ones.',
  'Lost a game? Run the Game Review. Every blunder is a lesson that only costs one game.',
  'Control the centre with pawns early: e4, d4, e5, d5. The middle is where the treats are.',
];

/** The day's puzzle number, and puzzle progress kept between visits. */
interface PuzzleState {
  day: number;
  solved: boolean;
  tries: number;
  lastSolved: number;
  streak: number;
}
const PKEY = 'catchess.puzzle.v1';
function loadPuzzle(): PuzzleState {
  let s: PuzzleState = { day: today(), solved: false, tries: 0, lastSolved: -9, streak: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(PKEY) ?? 'null');
    if (raw && typeof raw.day === 'number') s = { ...s, ...raw };
  } catch {
    /* fresh */
  }
  if (s.day !== today()) s = { ...s, day: today(), solved: false, tries: 0 };
  if (s.lastSolved < today() - 1) s.streak = 0;
  return s;
}
const savePuzzle = (s: PuzzleState) => localStorage.setItem(PKEY, JSON.stringify(s));

/** "Good evening" + name → "Good evening, Sam"; "Up late?" → "Up late, Sam?" */
function greeting(greet: string, name: string): string {
  if (!name) return greet;
  const n = escapeHtml(name);
  return greet.endsWith('?') ? `${greet.slice(0, -1)}, ${n}?` : `${greet}, ${n}`;
}

export function renderHome(h: HomeHandlers): { el: HTMLElement; cleanup: () => void } {
  const el = document.createElement('div');
  el.className = 'screen home';
  const saved = progress.loadGame();
  const next: CatId =
    LADDER.find((id) => id !== 'hydra' && !progress.isBeaten(id)) ?? (progress.isBeaten('hydra') ? 'robo' : 'hydra');
  const nc = next === 'robo' ? roboCat() : catById(next);
  const beatable = [...progress.WARMUPS, ...progress.GUARDS];
  const beaten = beatable.filter((id) => progress.isBeaten(id)).length;
  const games = progress.gameHistory();
  const st = progress.streak();
  const hydra = catById('hydra');
  const wisdom = toLine(pick([...hydra.lines.start, ...hydra.lines.idle, ...hydra.lines.catCapture, ...hydra.lines.playerCapture], today() * 7 + 3));
  const allDone = progress.isBeaten('hydra');
  const heroLine = toLine(pick(nc.lines.intro, Math.floor(Date.now() / 60_000))).text;

  const ladder = LADDER.map((id) => {
    const c = catById(id);
    const unlocked = progress.isUnlocked(id);
    const hidden = id === 'hydra' && !unlocked;
    const cls = `${id} ${progress.isBeaten(id) ? 'beaten' : ''} ${unlocked ? '' : 'locked'} ${id === next ? 'next' : ''}`;
    return `<a class="lad ${cls}" href="#${id}" title="${hidden ? '???' : `${c.name} (${c.elo})`}">
      <span class="lad-av"><img src="${c.avatar}" alt="">${progress.isBeaten(id) ? '<i class="tick">✓</i>' : ''}${unlocked ? '' : `<i class="lk">${ICONS.lock}</i>`}</span>
      <small>${hidden ? '????' : c.elo}</small></a>`;
  }).join('');

  const rows = games
    .slice(0, 6)
    .map((g) => {
      const gv = progress.visOf(g);
      const c = gv ? visCat(g.catId, gv) : CATS.find((x) => x.id === g.catId)!;
      const word = g.result === 'w' ? 'Won' : g.result === 'l' ? 'Lost' : 'Draw';
      const when = new Date(g.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const acc = g.accuracy ? g.accuracy[g.color].toFixed(1) : '–';
      return `<a class="gt-row ${g.result} ${g.catId}" href="#replay-${g.id}">
        <span class="gt-opp"><img src="${c.avatar}" alt=""><span><b>${c.name}</b><small>${eloLabel(g.elo ?? c.elo)}</small></span></span>
        <span class="gt-res"><i></i>${word}</span>
        <span class="gt-acc">${acc}</span>
        <span class="gt-mv">${Math.ceil(g.moves.length / 2)}</span>
        <span class="gt-date">${when}</span>
        <span class="gt-go">Review</span></a>`;
    })
    .join('');

  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Up late?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const pz = loadPuzzle();
  const coach = coachSettings();
  const coachName = coach.nickname.trim() || catById(coach.who).name;
  const last = games[0];
  const lastCat = last ? CATS.find((x) => x.id === last.catId)! : null;
  const savedName = saved ? (saved.catId === 'robo' ? 'Robo Cat' : (progress.visOf(saved) ? visCat(saved.catId, progress.visOf(saved)!) : catById(saved.catId)).name) : '';

  el.innerHTML = `
    <div class="h2-wrap">
      <header class="h2-top">
        <div class="h2-me">
          <div class="h2-av">${ICONS.you}</div>
          <div><small>${greeting(greet, getSettings().name.trim())}</small><b>Welcome back to Cat Chess</b></div>
        </div>
        <div class="h2-chips">
          <a href="#stats" class="chip" title="Stars">${ICONS.star}<b>${progress.totalStars()}</b><small>/ ${progress.maxStars()}</small></a>
          <a href="#stats" class="chip fire" title="Win streak">${ICONS.fire}<b>${st.streak}</b><small>streak</small></a>
          <a href="#awards" class="chip gold" title="Awards">${ICONS.trophy}<b>${Object.keys(achievements.unlocked()).length}</b><small>/ ${achievements.ACHIEVEMENTS.length}</small></a>
        </div>
      </header>

      <div class="h2-main">
        <div class="h2-left">
          <section class="h2-next ${saved ? saved.catId : next}">
            <div class="h2-lamp" aria-hidden="true"></div>
            <div class="h2-photo"><img src="${saved ? (saved.catId === 'robo' ? roboCat().avatar : (progress.visOf(saved) ? visCat(saved.catId, progress.visOf(saved)!) : catById(saved.catId)).avatar) : nc.avatar}" alt=""></div>
            <div class="h2-info">
              <div class="h2-kicker">${saved ? 'Game in progress' : allDone ? 'You beat everyone' : 'Next up'}</div>
              <h1>${saved ? savedName : nc.name} <span>${saved ? '' : eloLabel(nc.elo)}</span></h1>
              <div class="h2-bubble">${escapeHtml(saved ? '...where were we?' : heroLine)}</div>
              <div class="h2-cta">
                ${
                  saved
                    ? `<button class="primary big resume">${ICONS.play}<span>Continue game</span></button>`
                    : `<button class="primary big go-next">${ICONS.play}<span>Play ${allDone ? 'Robo Cat' : nc.name}</span></button>`
                }
                <button class="ghost big choose">All cats</button>
              </div>
            </div>
          </section>

          <div class="h2-tiles">
            <a class="tile2 t-play" href="#cats"><span class="t-ic">${ICONS.paw}</span><span><b>Play Cats</b><small>${beaten} of ${beatable.length} beaten</small></span></a>
            <a class="tile2 t-puzzle" href="#" data-jump="puzzle"><span class="t-ic">${ICONS.target}</span><span><b>Daily Puzzle</b><small>${pz.solved ? 'Solved today ✓' : 'Unsolved today'}</small></span></a>
            <a class="tile2 t-robo" href="#robo"><span class="t-ic"><img src="${catById('robo').avatar}" alt=""></span><span><b>Robo Cat</b><small>Any rating, 0 – MAX</small></span></a>
            ${
              last && lastCat
                ? `<a class="tile2 t-review" href="#replay-${last.id}"><span class="t-ic">${ICONS.star}</span><span><b>Review last game</b><small>vs ${lastCat.name} · ${last.result === 'w' ? 'Won' : last.result === 'l' ? 'Lost' : 'Draw'}</small></span></a>`
                : `<a class="tile2 t-review" href="#coach"><span class="t-ic">${ICONS.bulb}</span><span><b>Your Coach</b><small>Coach ${escapeHtml(coachName)}</small></span></a>`
            }
          </div>

          <section class="card2 h2-games">
            <header><h2>${ICONS.history}Recent Games</h2>${games.length ? '<a href="#history" class="more">View all ›</a>' : ''}</header>
            ${
              rows
                ? `<div class="gt"><div class="gt-head"><span>Opponent</span><span>Result</span><span>Accuracy</span><span>Moves</span><span>Date</span><span></span></div>${rows}</div>`
                : `<div class="gt-empty">${ICONS.paw}<div><b>No games yet.</b> Your first one is waiting. ${escapeHtml(nc.name)} is ready when you are.</div></div>`
            }
          </section>
        </div>

        <aside class="h2-right">
          <section class="card2 puzzle" id="puzzle">
            <header><h2>${ICONS.target}Daily Puzzle</h2><span class="pz-streak" title="Days in a row">${ICONS.fire}<b></b></span></header>
            <div class="pz-board"></div>
            <div class="pz-info">
              <div><span class="pz-title">Mate in 1</span><span class="pz-turn"></span></div>
              <div class="pz-msg"></div>
              <div class="pz-acts">
                <button class="ghost pz-answer" hidden>Show answer</button>
                <button class="primary pz-next" hidden>Another one</button>
              </div>
            </div>
          </section>

          <section class="card2 prog">
            <header><h2>${ICONS.trophy}Cat Ladder</h2><a href="#stats" class="more">Stats ›</a></header>
            <div class="lad-grid">${ladder}</div>
          </section>

          <section class="card2 tip2 ${coach.who}">
            <img src="${catById(coach.who).avatar}" alt="">
            <div><h3>Coach ${escapeHtml(coachName)}'s tip</h3><p>${pick(TIPS, today())}</p></div>
          </section>

          <section class="card2 wisdom2 ${progress.isUnlocked('hydra') ? '' : 'veiled'}">
            <img src="${hydra.avatar}" alt="">
            <div><blockquote>“${escapeHtml(wisdom.text)}”</blockquote>
            <cite>${progress.isUnlocked('hydra') ? '— the Hydra' : '— something on the windowsill'}</cite></div>
          </section>
        </aside>
      </div>
    </div>`;

  el.querySelector('[data-jump="puzzle"]')!.addEventListener('click', (e) => {
    e.preventDefault();
    el.querySelector('#puzzle')!.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  $('.choose').addEventListener('click', () => h.go('cats'));
  el.querySelector('.resume')?.addEventListener('click', () => h.resume());
  el.querySelector('.go-next')?.addEventListener('click', () => h.go(allDone ? 'robo' : next));

  const cleanup = puzzle(el);
  return { el, cleanup };
}

/** The daily mate-in-one on a small board. Any checkmating move counts. */
function puzzle(root: HTMLElement): () => void {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const state = loadPuzzle();
  let extra = 0; // 0 = today's puzzle; more = practice ones after it
  let chess = new Chess();
  let done = false;
  let tries = 0;
  const msg = q('.pz-msg');
  const board = new Board(q('.pz-board'), {
    destinations: (from) => (done ? [] : chess.moves({ square: from as CSquare, verbose: true }).map((m) => m.to)),
    isPromotion: (from, to) => chess.moves({ square: from as CSquare, verbose: true }).some((m) => m.to === to && !!m.promotion),
    onMove: (from, to, promo) => tryMove(from, to, promo),
  });
  const kingSq = (c: Chess) => {
    if (!c.inCheck()) return null;
    for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === c.turn()) return p.square as Square;
    return null;
  };
  const say = (text: string, cls = '') => {
    msg.textContent = text;
    msg.className = `pz-msg ${cls}`;
  };
  const showStreak = () => {
    q('.pz-streak b').textContent = String(state.streak);
    q('.pz-streak').classList.toggle('on', state.streak > 0);
  };

  function load() {
    const [fen] = PUZZLES[(state.day + extra) % PUZZLES.length] as [string, string];
    chess = new Chess(fen);
    done = false;
    tries = 0;
    const side = chess.turn();
    board.setOrientation(side);
    board.setPosition(fen, { animate: false });
    board.setInteractive(side);
    q('.pz-turn').innerHTML = `<i class="dot ${side}"></i>${side === 'w' ? 'White' : 'Black'} to move`;
    q('.pz-title').textContent = extra ? `Mate in 1 · bonus ${extra}` : 'Mate in 1';
    q('.pz-answer').hidden = true;
    q('.pz-next').hidden = true;
    if (!extra && state.solved) solvedView(true);
    else say('Find the move that wins on the spot.');
  }

  function solvedView(already: boolean) {
    done = true;
    board.setInteractive(null);
    if (already) {
      const [, san] = PUZZLES[state.day % PUZZLES.length] as [string, string];
      const m = chess.move(san);
      board.setPosition(chess.fen(), { lastMove: [m.from, m.to], check: kingSq(chess), animate: false });
      say(`Solved today: ${san.replace("#", "")}, checkmate.`, 'good');
    }
    q('.pz-next').hidden = false;
    q('.pz-answer').hidden = true;
  }

  function tryMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (done) return;
    const before = chess.fen();
    let m;
    try {
      m = chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return;
    }
    board.setPosition(chess.fen(), { lastMove: [m.from, m.to], check: kingSq(chess) });
    if (chess.isCheckmate()) {
      sound('win');
      say(`${m.san.replace("#", "")}! Checkmate.${tries ? '' : ' First try.'}`, 'good');
      if (!extra) {
        if (!state.solved) {
          state.streak = state.lastSolved === state.day - 1 ? state.streak + 1 : 1;
          state.lastSolved = state.day;
        }
        state.solved = true;
        state.tries = tries + 1;
        savePuzzle(state);
        showStreak();
        confetti(70);
        achievements.onPuzzle(state.streak);
      }
      solvedView(false);
      return;
    }
    tries++;
    sound('illegal');
    say(tries === 1 ? `${m.san} is not mate. Try again.` : `${m.san}? Still not mate. Look for checks.`, 'bad');
    root.querySelector('.pz-board')!.classList.remove('shake');
    void (root.querySelector('.pz-board') as HTMLElement).offsetWidth;
    root.querySelector('.pz-board')!.classList.add('shake');
    if (tries >= 2) q('.pz-answer').hidden = false;
    const t = setTimeout(() => {
      if (done || !root.isConnected) return;
      chess = new Chess(before);
      board.setPosition(before);
      board.setInteractive(chess.turn());
    }, 650);
    timers.push(t);
  }

  const timers: ReturnType<typeof setTimeout>[] = [];
  q('.pz-answer').addEventListener('click', () => {
    const [fen, san] = PUZZLES[(state.day + extra) % PUZZLES.length] as [string, string];
    chess = new Chess(fen);
    const m = chess.move(san);
    board.setPosition(chess.fen(), { lastMove: [m.from, m.to], check: kingSq(chess) });
    say(`The answer was ${san.replace("#", "")}.`, '');
    done = true;
    board.setInteractive(null);
    q('.pz-next').hidden = false;
    q('.pz-answer').hidden = true;
  });
  q('.pz-next').addEventListener('click', () => {
    extra++;
    load();
  });
  showStreak();
  load();
  return () => {
    timers.forEach(clearTimeout);
    board.destroy();
  };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
